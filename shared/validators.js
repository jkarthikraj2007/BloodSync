export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const USER_ROLES = ['staff', 'hospital', 'donor'];

// Whole blood donors must wait 90 days between donations so red blood cell counts recover safely
export const DONOR_COOLDOWN_DAYS = 90;

// Packed red blood cells (PRBC) typically expire 35-42 days after collection
export const DEFAULT_BAG_SHELF_LIFE_DAYS = 35;

export function isValidBloodGroup(group) {
  return BLOOD_GROUPS.includes(group);
}

export function isValidUserRole(role) {
  return USER_ROLES.includes(role);
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Validates and normalizes a user signup payload shared between Express routes and local fallback.
 */
export function validateSignupPayload(body = {}) {
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const role = String(body.role || 'donor').trim().toLowerCase();
  const rawOrg = String(body.organization || '').trim();

  if (name.length < 2) {
    return { error: 'Full name must be at least 2 characters.' };
  }
  if (!isValidEmail(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }
  if (!isValidUserRole(role)) {
    return { error: 'Select a valid account role (staff, hospital, or donor).' };
  }
  if (role !== 'donor' && rawOrg.length < 2) {
    return { error: role === 'hospital' ? 'Hospital name is required.' : 'Blood bank / branch name is required.' };
  }

  const organization = rawOrg || 'Registered Voluntary Donor';
  return {
    data: { name, email, password, role, organization },
  };
}

export function isValidDateString(dateStr) {
  return typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

export function isPositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0;
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function localDateTimeString() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${todayISO()} ${hh}:${mm}:${ss}`;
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
