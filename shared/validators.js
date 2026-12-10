export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// Whole blood donors must wait 90 days between donations so red blood cell counts recover safely
export const DONOR_COOLDOWN_DAYS = 90;

// Packed red blood cells (PRBC) typically expire 35-42 days after collection
export const DEFAULT_BAG_SHELF_LIFE_DAYS = 35;

export function isValidBloodGroup(group) {
  return BLOOD_GROUPS.includes(group);
}

export function isValidDateString(dateStr) {
  return typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

export function isPositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(daysOffset, baseDateStr = todayISO()) {
  const date = new Date(`${baseDateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(fromDateStr, toDateStr) {
  const from = new Date(`${fromDateStr}T00:00:00Z`);
  const to = new Date(`${toDateStr}T00:00:00Z`);
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

/**
 * Computes whether a donor has completed the mandatory 90-day cooldown period.
 */
export function calculateDonorEligibility(lastDonationDate) {
  if (!lastDonationDate) {
    return {
      eligible: true,
      daysSince: null,
      daysRemaining: 0,
      nextEligibleDate: null,
    };
  }

  const daysSince = daysBetween(lastDonationDate, todayISO());
  const daysRemaining = Math.max(0, DONOR_COOLDOWN_DAYS - daysSince);

  return {
    eligible: daysSince >= DONOR_COOLDOWN_DAYS,
    daysSince,
    daysRemaining,
    nextEligibleDate: addDaysISO(DONOR_COOLDOWN_DAYS, lastDonationDate),
  };
}
