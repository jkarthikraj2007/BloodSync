import { Router } from 'express';
import { db, logActivity } from '../shared/db.js';
import {
  DEFAULT_BAG_SHELF_LIFE_DAYS,
  addDaysISO,
  calculateDonorEligibility,
  isPositiveInt,
  isValidBloodGroup,
  isValidDateString,
  todayISO,
} from '../shared/validators.js';

export const campsRouter = Router();

function getActor(req) {
  return {
    name: req.headers['x-user-name'] || 'Staff Member',
    role: req.headers['x-user-role'] || 'staff',
  };
}

/**
 * GET /api/camps
 * Returns donation camps with their registered donor lists.
 */
campsRouter.get('/', (_req, res) => {
  const camps = db.prepare('SELECT * FROM donation_camps ORDER BY camp_date ASC, id DESC').all();
  const regs = db.prepare('SELECT * FROM camp_registrations ORDER BY id DESC').all();

  const enriched = camps.map((camp) => {
    const campRegs = regs.filter((r) => r.camp_id === camp.id);
    return {
      ...camp,
      registeredCount: campRegs.length,
      registrations: campRegs,
    };
  });

  res.json({ camps: enriched });
});

/**
 * POST /api/camps
 * Creates a new donation camp (Staff only).
 */
campsRouter.post('/', (req, res) => {
  const actor = getActor(req);
  if (actor.role !== 'staff') {
    return res.status(403).json({ error: 'Only Blood Bank Staff can schedule new camps.' });
  }

  const { title, organizer, location, campDate, startTime = '09:30', endTime = '16:00', targetUnits = 50 } =
    req.body || {};

  if (!title || !organizer || !location || !isValidDateString(campDate) || !isPositiveInt(targetUnits)) {
    return res.status(400).json({ error: 'Title, organizer, location, valid date, and target units are required.' });
  }

  const status = campDate === todayISO() ? 'Active' : 'Upcoming';
  const result = db
    .prepare(
      `INSERT INTO donation_camps (title, organizer, location, camp_date, start_time, end_time, target_units, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(title.trim(), organizer.trim(), location.trim(), campDate, startTime, endTime, Number(targetUnits), status);

  logActivity(actor.name, actor.role, 'Scheduled Camp', `${title.trim()} at ${location.trim()} on ${campDate}`);
  res.status(201).json({ id: result.lastInsertRowid });
});

/**
 * POST /api/camps/:id/register
 * Registers a donor for a camp drive.
 */
campsRouter.post('/:id/register', (req, res) => {
  const actor = getActor(req);
  const camp = db.prepare('SELECT * FROM donation_camps WHERE id = ?').get(req.params.id);
  if (!camp) {
    return res.status(404).json({ error: 'Donation camp not found.' });
  }

  const { donorName, bloodGroup, phone, donorId = null } = req.body || {};
  if (!donorName || !isValidBloodGroup(bloodGroup) || !phone) {
    return res.status(400).json({ error: 'Donor name, blood group, and phone are required.' });
  }

  const result = db
    .prepare(
      `INSERT INTO camp_registrations (camp_id, donor_id, donor_name, blood_group, phone, status)
       VALUES (?, ?, ?, ?, ?, 'Registered')`
    )
    .run(camp.id, donorId, donorName.trim(), bloodGroup, phone.trim());

  logActivity(
    actor.name,
    actor.role,
    'Camp Sign-Up',
    `${donorName.trim()} (${bloodGroup}) registered for ${camp.title}`
  );

  res.status(201).json({ id: result.lastInsertRowid });
});

/**
 * POST /api/camps/:id/collect
 * Logs collected blood units from a camp directly into cold-storage blood_bags inventory.
 */
campsRouter.post('/:id/collect', (req, res) => {
  const actor = getActor(req);
  if (actor.role !== 'staff') {
    return res.status(403).json({ error: 'Only Blood Bank Staff can log collected units into inventory.' });
  }

  const camp = db.prepare('SELECT * FROM donation_camps WHERE id = ?').get(req.params.id);
  if (!camp) {
    return res.status(404).json({ error: 'Donation camp not found.' });
  }

  const { bloodGroup, unitsCount = 1, donorId = null } = req.body || {};
  const count = Number(unitsCount);
  if (!isValidBloodGroup(bloodGroup) || !Number.isInteger(count) || count < 1 || count > 20) {
    return res.status(400).json({ error: 'Provide a valid blood group and unit count (1–20).' });
  }

  // If a registered donor is linked, verify they are not within the 90-day cooldown window
  if (donorId) {
    const donor = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId);
    if (donor) {
      const elig = calculateDonorEligibility(donor.last_donation_date);
      if (!elig.eligible) {
        return res.status(400).json({
          error: `${donor.full_name} is in 90-day cooldown (${elig.daysRemaining} day(s) remaining).`,
        });
      }
    }
  }

  const today = todayISO();
  const expiryDate = addDaysISO(DEFAULT_BAG_SHELF_LIFE_DAYS, today);

  db.exec('BEGIN IMMEDIATE');
  try {
    const maxRow = db.prepare('SELECT COALESCE(MAX(id), 1000) AS maxId FROM blood_bags').get();
    let seq = maxRow.maxId + 1;
    const createdCodes = [];

    const insertBag = db.prepare(`
      INSERT INTO blood_bags (bag_code, blood_group, volume_ml, collection_date, expiry_date, donor_id, camp_id, status)
      VALUES (?, ?, 450, ?, ?, ?, ?, 'Available')
    `);

    for (let i = 0; i < count; i += 1) {
      const bagCode = `BAG-${1000 + seq + i}`;
      insertBag.run(bagCode, bloodGroup, today, expiryDate, donorId || null, camp.id);
      createdCodes.push(bagCode);
    }

    db.prepare(`UPDATE donation_camps SET collected_units = collected_units + ? WHERE id = ?`).run(count, camp.id);

    if (donorId) {
      db.prepare(`UPDATE donors SET last_donation_date = ? WHERE id = ?`).run(today, donorId);
    }

    logActivity(
      actor.name,
      actor.role,
      'Logged Camp Units',
      `Added ${count} unit(s) of ${bloodGroup} (${createdCodes.join(', ')}) from ${camp.title}`
    );

    db.exec('COMMIT');
    res.status(201).json({ ok: true, createdCodes });
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Failed to log collected camp units.' });
  }
});
