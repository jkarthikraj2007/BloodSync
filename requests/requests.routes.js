import { Router } from 'express';
import { db, logActivity } from '../shared/db.js';
import { isPositiveInt, isValidBloodGroup, todayISO } from '../shared/validators.js';
import { getCompatibleDonorGroups, isCompatible } from './compatibility.js';

export const requestsRouter = Router();

function getActor(req) {
  return {
    name: req.headers['x-user-name'] || 'Staff Member',
    role: req.headers['x-user-role'] || 'staff',
  };
}

/**
 * GET /api/requests
 * Lists all hospital requests along with live compatible stock options for pending requests.
 */
requestsRouter.get('/', (_req, res) => {
  const today = todayISO();
  const requests = db
    .prepare('SELECT * FROM hospital_requests ORDER BY CASE status WHEN "Pending" THEN 0 ELSE 1 END, id DESC')
    .all();

  const usableCounts = db
    .prepare(
      `SELECT blood_group, COUNT(*) AS units
       FROM blood_bags
       WHERE status = 'Available' AND expiry_date >= ?
       GROUP BY blood_group`
    )
    .all(today);

  const stockMap = Object.fromEntries(usableCounts.map((row) => [row.blood_group, row.units]));

  const enriched = requests.map((reqItem) => {
    const compatibleGroups = getCompatibleDonorGroups(reqItem.patient_blood_group).map((group) => ({
      group,
      availableUnits: stockMap[group] || 0,
    }));
    const totalCompatibleUnits = compatibleGroups.reduce((sum, g) => sum + g.availableUnits, 0);
    return {
      ...reqItem,
      compatibleGroups,
      totalCompatibleUnits,
    };
  });

  res.json({ requests: enriched });
});

/**
 * POST /api/requests
 * Creates a new hospital blood request. Allowed for Hospital and Staff users.
 */
requestsRouter.post('/', (req, res) => {
  const actor = getActor(req);
  if (actor.role !== 'staff' && actor.role !== 'hospital') {
    return res.status(403).json({ error: 'Only Hospital or Staff accounts can submit blood requests.' });
  }

  const { hospitalName, patientName, patientBloodGroup, unitsRequested, urgency = 'Normal' } = req.body || {};

  if (!hospitalName || !patientName || !isValidBloodGroup(patientBloodGroup) || !isPositiveInt(unitsRequested)) {
    return res.status(400).json({ error: 'Valid hospital name, patient name, blood group, and units are required.' });
  }

  const nextRow = db.prepare('SELECT COALESCE(MAX(id), 0) + 2001 AS nextNum FROM hospital_requests').get();
  const requestCode = `REQ-${nextRow.nextNum}`;

  const result = db
    .prepare(
      `INSERT INTO hospital_requests (request_code, hospital_name, patient_name, patient_blood_group, units_requested, urgency, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
    )
    .run(requestCode, hospitalName.trim(), patientName.trim(), patientBloodGroup, Number(unitsRequested), urgency);

  logActivity(
    actor.name,
    actor.role,
    'Submitted Request',
    `${requestCode}: ${unitsRequested} unit(s) of ${patientBloodGroup} for ${hospitalName.trim()} (${urgency})`
  );

  res.status(201).json({ id: result.lastInsertRowid, requestCode });
});

/**
 * POST /api/requests/:id/issue
 * Verifies compatibility + stock, deducts oldest non-expired bags (FIFO), and records audit log.
 */
requestsRouter.post('/:id/issue', (req, res) => {
  const actor = getActor(req);
  if (actor.role !== 'staff') {
    return res.status(403).json({ error: 'Only Blood Bank Staff can approve and issue blood units.' });
  }

  const requestRow = db.prepare('SELECT * FROM hospital_requests WHERE id = ?').get(req.params.id);
  if (!requestRow) {
    return res.status(404).json({ error: 'Blood request not found.' });
  }
  if (requestRow.status !== 'Pending') {
    return res.status(400).json({ error: `Request ${requestRow.request_code} is already ${requestRow.status}.` });
  }

  const { preferredDonorGroup } = req.body || {};
  const today = todayISO();

  // If staff selected a specific donor group, verify clinical compatibility first
  let candidateGroups = getCompatibleDonorGroups(requestRow.patient_blood_group);
  if (preferredDonorGroup && preferredDonorGroup !== 'AUTO') {
    if (!isCompatible(preferredDonorGroup, requestRow.patient_blood_group)) {
      return res.status(400).json({
        error: `Incompatible blood group: ${preferredDonorGroup} cannot be issued to a ${requestRow.patient_blood_group} patient.`,
      });
    }
    candidateGroups = [preferredDonorGroup];
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const selectedBags = [];

    // FIFO selection: pick bags with the earliest expiry date first across prioritized compatible groups
    for (const group of candidateGroups) {
      const needed = requestRow.units_requested - selectedBags.length;
      if (needed <= 0) break;

      const bags = db
        .prepare(
          `SELECT * FROM blood_bags
           WHERE status = 'Available' AND expiry_date >= ? AND blood_group = ?
           ORDER BY expiry_date ASC, id ASC
           LIMIT ?`
        )
        .all(today, group, needed);

      selectedBags.push(...bags);
    }

    if (selectedBags.length < requestRow.units_requested) {
      db.exec('ROLLBACK');
      return res.status(400).json({
        error: `Insufficient compatible stock: needed ${requestRow.units_requested} unit(s), found ${selectedBags.length}.`,
      });
    }

    const updateBag = db.prepare(
      `UPDATE blood_bags SET status = 'Issued', issued_to_request_id = ? WHERE id = ?`
    );
    for (const bag of selectedBags) {
      updateBag.run(requestRow.id, bag.id);
    }

    const bagCodes = selectedBags.map((b) => `${b.bag_code} (${b.blood_group})`).join(', ');
    db.prepare(
      `UPDATE hospital_requests
       SET status = 'Issued', issued_bag_codes = ?, issued_by = ?, resolved_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(bagCodes, actor.name, requestRow.id);

    logActivity(
      actor.name,
      actor.role,
      'Issued Blood Units (FIFO)',
      `Issued ${bagCodes} to ${requestRow.hospital_name} for ${requestRow.request_code} (${requestRow.patient_name})`
    );

    db.exec('COMMIT');
    res.json({ ok: true, issuedBags: bagCodes });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Failed to issue blood units.' });
  }
});

/**
 * PATCH /api/requests/:id/reject
 * Marks a pending request as Rejected when it cannot be fulfilled or is cancelled.
 */
requestsRouter.patch('/:id/reject', (req, res) => {
  const actor = getActor(req);
  if (actor.role !== 'staff') {
    return res.status(403).json({ error: 'Only Blood Bank Staff can reject requests.' });
  }

  const requestRow = db.prepare('SELECT * FROM hospital_requests WHERE id = ?').get(req.params.id);
  if (!requestRow || requestRow.status !== 'Pending') {
    return res.status(400).json({ error: 'Only pending requests can be rejected.' });
  }

  db.prepare(
    `UPDATE hospital_requests SET status = 'Rejected', issued_by = ?, resolved_at = datetime('now', 'localtime') WHERE id = ?`
  ).run(actor.name, requestRow.id);

  logActivity(
    actor.name,
    actor.role,
    'Rejected Request',
    `Rejected ${requestRow.request_code} from ${requestRow.hospital_name}`
  );

  res.json({ ok: true });
});
