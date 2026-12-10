import { Router } from 'express';
import { db, logActivity } from '../shared/db.js';
import {
  BLOOD_GROUPS,
  DEFAULT_BAG_SHELF_LIFE_DAYS,
  addDaysISO,
  daysBetween,
  isValidBloodGroup,
  isValidDateString,
  todayISO,
} from '../shared/validators.js';

export const inventoryRouter = Router();

function getActor(req) {
  return {
    name: req.headers['x-user-name'] || 'Staff Member',
    role: req.headers['x-user-role'] || 'staff',
  };
}

/**
 * GET /api/inventory
 * Returns 8 blood-group summary cards + individual bags sorted FIFO (earliest expiry first).
 */
inventoryRouter.get('/', (req, res) => {
  const { bloodGroup, status } = req.query;
  const today = todayISO();

  const allBags = db
    .prepare(
      `SELECT b.*, d.full_name AS donor_name, c.title AS camp_title
       FROM blood_bags b
       LEFT JOIN donors d ON b.donor_id = d.id
       LEFT JOIN donation_camps c ON b.camp_id = c.id
       ORDER BY b.expiry_date ASC, b.id ASC`
    )
    .all();

  const enrichedBags = allBags.map((bag) => {
    const daysLeft = daysBetween(today, bag.expiry_date);
    let computedStatus = bag.status;
    if (bag.status === 'Available') {
      if (daysLeft < 0) computedStatus = 'Expired';
      else if (daysLeft <= 7) computedStatus = 'Expiring Soon';
    }
    return { ...bag, daysLeft, computedStatus };
  });

  // Group summary counts only usable (non-expired Available) bags
  const summary = BLOOD_GROUPS.map((group) => {
    const usable = enrichedBags.filter(
      (b) => b.blood_group === group && b.status === 'Available' && b.daysLeft >= 0
    );
    const expiringSoonUnits = usable.filter((b) => b.daysLeft <= 7).length;
    return {
      bloodGroup: group,
      availableUnits: usable.length,
      expiringSoonUnits,
      lowStock: usable.length <= 2,
    };
  });

  const filteredBags = enrichedBags.filter((bag) => {
    if (bloodGroup && bloodGroup !== 'ALL' && bag.blood_group !== bloodGroup) return false;
    if (status && status !== 'ALL' && bag.computedStatus !== status) return false;
    return true;
  });

  res.json({ summary, bags: filteredBags });
});

/**
 * POST /api/inventory/bags
 * Adds a new blood bag to cold storage and records an audit log entry.
 */
inventoryRouter.post('/bags', (req, res) => {
  const actor = getActor(req);
  if (actor.role !== 'staff') {
    return res.status(403).json({ error: 'Only Blood Bank Staff can add inventory bags.' });
  }

  const { bloodGroup, volumeMl = 450, collectionDate, expiryDate, bagCode } = req.body || {};

  if (!isValidBloodGroup(bloodGroup)) {
    return res.status(400).json({ error: 'Select a valid blood group.' });
  }

  const colDate = isValidDateString(collectionDate) ? collectionDate : todayISO();
  const expDate = isValidDateString(expiryDate)
    ? expiryDate
    : addDaysISO(DEFAULT_BAG_SHELF_LIFE_DAYS, colDate);

  if (expDate <= colDate) {
    return res.status(400).json({ error: 'Expiry date must be after collection date.' });
  }

  const nextIdRow = db.prepare('SELECT COALESCE(MAX(id), 1000) + 1 AS nextNum FROM blood_bags').get();
  const finalBagCode =
    bagCode && String(bagCode).trim()
      ? String(bagCode).trim().toUpperCase()
      : `BAG-${1000 + nextIdRow.nextNum}`;

  try {
    const insert = db.prepare(`
      INSERT INTO blood_bags (bag_code, blood_group, volume_ml, collection_date, expiry_date, status)
      VALUES (?, ?, ?, ?, ?, 'Available')
    `);
    const result = insert.run(finalBagCode, bloodGroup, Number(volumeMl) || 450, colDate, expDate);
    logActivity(
      actor.name,
      actor.role,
      'Added Blood Bag',
      `Added ${finalBagCode} (${bloodGroup}, ${Number(volumeMl) || 450} ml, exp ${expDate})`
    );
    return res.status(201).json({ id: result.lastInsertRowid, bagCode: finalBagCode });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(400).json({ error: `Bag code ${finalBagCode} already exists.` });
    }
    return res.status(500).json({ error: 'Failed to save blood bag.' });
  }
});

/**
 * PATCH /api/inventory/bags/:id/discard
 * Flags an expired or compromised bag as Discarded so it is excluded from FIFO issue.
 */
inventoryRouter.patch('/bags/:id/discard', (req, res) => {
  const actor = getActor(req);
  if (actor.role !== 'staff') {
    return res.status(403).json({ error: 'Only Blood Bank Staff can discard blood bags.' });
  }

  const bag = db.prepare('SELECT * FROM blood_bags WHERE id = ?').get(req.params.id);
  if (!bag) {
    return res.status(404).json({ error: 'Blood bag not found.' });
  }
  if (bag.status !== 'Available') {
    return res.status(400).json({ error: `Bag ${bag.bag_code} is already ${bag.status}.` });
  }

  db.prepare(`UPDATE blood_bags SET status = 'Discarded' WHERE id = ?`).run(bag.id);
  logActivity(
    actor.name,
    actor.role,
    'Discarded Expired/Flagged Bag',
    `Discarded ${bag.bag_code} (${bag.blood_group}, expired ${bag.expiry_date})`
  );

  res.json({ ok: true, bagCode: bag.bag_code });
});
