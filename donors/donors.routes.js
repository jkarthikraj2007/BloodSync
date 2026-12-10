import { Router } from 'express';
import { db, logActivity } from '../shared/db.js';
import {
  calculateDonorEligibility,
  isValidBloodGroup,
  isValidDateString,
  todayISO,
} from '../shared/validators.js';

export const donorsRouter = Router();

function getActor(req) {
  return {
    name: req.headers['x-user-name'] || 'Staff Member',
    role: req.headers['x-user-role'] || 'staff',
  };
}

/**
 * GET /api/donors
 * Returns donors enriched with 90-day cooldown eligibility status, filtered by query params.
 */
donorsRouter.get('/', (req, res) => {
  const { search = '', bloodGroup = 'ALL', eligibility = 'ALL' } = req.query;
  const rows = db.prepare('SELECT * FROM donors ORDER BY id DESC').all();

  const enriched = rows
    .map((donor) => ({
      ...donor,
      eligibility: calculateDonorEligibility(donor.last_donation_date),
    }))
    .filter((donor) => {
      if (bloodGroup !== 'ALL' && donor.blood_group !== bloodGroup) return false;
      if (eligibility === 'ELIGIBLE' && !donor.eligibility.eligible) return false;
      if (eligibility === 'COOLDOWN' && donor.eligibility.eligible) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matches =
          donor.full_name.toLowerCase().includes(q) ||
          donor.city.toLowerCase().includes(q) ||
          donor.phone.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

  res.json({ donors: enriched });
});

/**
 * POST /api/donors
 * Registers a new voluntary blood donor.
 */
donorsRouter.post('/', (req, res) => {
  const actor = getActor(req);
  const { fullName, bloodGroup, phone, email, age, city, lastDonationDate } = req.body || {};

  if (!fullName || !isValidBloodGroup(bloodGroup) || !phone || !email || !city) {
    return res.status(400).json({ error: 'All required donor fields must be filled.' });
  }

  const numericAge = Number(age);
  if (!Number.isInteger(numericAge) || numericAge < 18 || numericAge > 65) {
    return res.status(400).json({ error: 'Donor age must be between 18 and 65 years.' });
  }

  let cleanLastDate = null;
  if (lastDonationDate && String(lastDonationDate).trim()) {
    if (!isValidDateString(lastDonationDate) || lastDonationDate > todayISO()) {
      return res.status(400).json({ error: 'Last donation date cannot be in the future.' });
    }
    cleanLastDate = lastDonationDate;
  }

  const result = db
    .prepare(
      `INSERT INTO donors (full_name, blood_group, phone, email, age, city, last_donation_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(fullName.trim(), bloodGroup, phone.trim(), email.trim(), numericAge, city.trim(), cleanLastDate);

  logActivity(
    actor.name,
    actor.role,
    'Registered Donor',
    `Added donor ${fullName.trim()} (${bloodGroup}, ${city.trim()})`
  );

  res.status(201).json({ id: result.lastInsertRowid });
});
