import { Router } from 'express';
import { db } from '../shared/db.js';
import { BLOOD_GROUPS, calculateDonorEligibility, todayISO, addDaysISO } from '../shared/validators.js';

export const dashboardRouter = Router();

/**
 * GET /api/dashboard/summary
 * Returns 4 KPI counters, 8-group stock counts, and recent audit activity.
 */
dashboardRouter.get('/summary', (_req, res) => {
  const today = todayISO();
  const soonLimit = addDaysISO(7, today);

  const validBags = db
    .prepare(
      `SELECT blood_group, expiry_date
       FROM blood_bags
       WHERE status = 'Available' AND expiry_date >= ?`
    )
    .all(today);

  const expiredCountRow = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM blood_bags
       WHERE status = 'Available' AND expiry_date < ?`
    )
    .get(today);

  const pendingReqRow = db
    .prepare(`SELECT COUNT(*) AS count FROM hospital_requests WHERE status = 'Pending'`)
    .get();

  const donors = db.prepare('SELECT last_donation_date FROM donors').all();
  const eligibleDonors = donors.filter((d) => calculateDonorEligibility(d.last_donation_date).eligible).length;

  const expiringSoon = validBags.filter((b) => b.expiry_date <= soonLimit).length;

  const countsMap = Object.fromEntries(BLOOD_GROUPS.map((g) => [g, 0]));
  for (const bag of validBags) {
    if (countsMap[bag.blood_group] !== undefined) {
      countsMap[bag.blood_group] += 1;
    }
  }

  const stockByGroup = BLOOD_GROUPS.map((bloodGroup) => ({
    bloodGroup,
    units: countsMap[bloodGroup],
  }));

  const recentActivity = db
    .prepare(
      `SELECT id, actor_name, actor_role, action, details, created_at
       FROM activity_logs
       ORDER BY id DESC
       LIMIT 8`
    )
    .all();

  res.json({
    stats: {
      totalUnits: validBags.length,
      pendingRequests: pendingReqRow.count,
      eligibleDonors,
      expiringSoon,
      expiredUnitsFlagged: expiredCountRow.count,
    },
    stockByGroup,
    recentActivity,
  });
});
