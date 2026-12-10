import {
  BLOOD_GROUPS,
  DEFAULT_BAG_SHELF_LIFE_DAYS,
  addDaysISO,
  calculateDonorEligibility,
  daysBetween,
  isPositiveInt,
  isValidBloodGroup,
  todayISO,
  validateSignupPayload,
} from './validators.js';
import { getCompatibleDonorGroups, isCompatible } from '../requests/compatibility.js';

const STORAGE_KEY = 'bloodsync_static_db_v1';

function createStarterState() {
  return {
    users: [
      { id: 1, name: 'Dr. Ananya Rao', email: 'staff@bloodsync.org', password: 'staff123', role: 'staff', organization: 'BloodSync Central Bank, Yelahanka' },
      { id: 2, name: 'Columbia Asia Desk', email: 'hospital@bloodsync.org', password: 'hosp123', role: 'hospital', organization: 'Columbia Asia Hospital, Hebbal' },
      { id: 3, name: 'Rohan Kulkarni', email: 'donor@bloodsync.org', password: 'donor123', role: 'donor', organization: 'Registered Voluntary Donor' },
    ],
    donors: [
      { id: 1, full_name: 'Rohan Kulkarni', blood_group: 'O+', phone: '9845011223', email: 'donor@bloodsync.org', age: 22, city: 'Yelahanka, Bangalore', last_donation_date: addDaysISO(-115) },
      { id: 2, full_name: 'Sneha Deshmukh', blood_group: 'A+', phone: '9880122334', email: 'sneha.d@example.com', age: 24, city: 'Hebbal, Bangalore', last_donation_date: addDaysISO(-28) },
      { id: 3, full_name: 'Vikram Nair', blood_group: 'O-', phone: '9900233445', email: 'vikram.n@example.com', age: 29, city: 'Sahakara Nagar, Bangalore', last_donation_date: addDaysISO(-102) },
      { id: 4, full_name: 'Meera Iyer', blood_group: 'B+', phone: '9741344556', email: 'meera.i@example.com', age: 21, city: 'Jakkur, Bangalore', last_donation_date: null },
      { id: 5, full_name: 'Arjun Gowda', blood_group: 'AB+', phone: '9844455667', email: 'arjun.g@example.com', age: 26, city: 'RT Nagar, Bangalore', last_donation_date: addDaysISO(-45) },
      { id: 6, full_name: 'Priya Shetty', blood_group: 'A-', phone: '9611566778', email: 'priya.s@example.com', age: 25, city: 'Malleshwaram, Bangalore', last_donation_date: addDaysISO(-130) },
      { id: 7, full_name: 'Karan Malhotra', blood_group: 'B-', phone: '9739677889', email: 'karan.m@example.com', age: 31, city: 'Indiranagar, Bangalore', last_donation_date: addDaysISO(-15) },
      { id: 8, full_name: 'Divya Krishnan', blood_group: 'AB-', phone: '9986788990', email: 'divya.k@example.com', age: 23, city: 'Kalyan Nagar, Bangalore', last_donation_date: null },
    ],
    camps: [
      { id: 1, title: 'REVA University Annual Blood Drive', organizer: 'REVA NSS & Red Cross', location: 'REVA Campus, C.V. Raman Block', camp_date: addDaysISO(4), start_time: '09:30', end_time: '16:00', target_units: 80, collected_units: 0, status: 'Upcoming' },
      { id: 2, title: 'Yelahanka Tech Park Mega Camp', organizer: 'Rotary Bangalore North', location: 'Embassy Manyata Courtyard', camp_date: addDaysISO(0), start_time: '09:00', end_time: '15:30', target_units: 60, collected_units: 18, status: 'Active' },
      { id: 3, title: 'Hebbal Community Health Drive', organizer: 'Lions Club Hebbal', location: 'Hebbal Community Hall', camp_date: addDaysISO(12), start_time: '10:00', end_time: '16:30', target_units: 50, collected_units: 0, status: 'Upcoming' },
    ],
    bags: [
      { id: 1, bag_code: 'BAG-1001', blood_group: 'O+', volume_ml: 450, collection_date: addDaysISO(-32), expiry_date: addDaysISO(3), donor_id: 1, camp_id: 2, status: 'Available' },
      { id: 2, bag_code: 'BAG-1002', blood_group: 'O+', volume_ml: 450, collection_date: addDaysISO(-12), expiry_date: addDaysISO(23), donor_id: 1, camp_id: null, status: 'Available' },
      { id: 3, bag_code: 'BAG-1003', blood_group: 'O+', volume_ml: 450, collection_date: addDaysISO(-4), expiry_date: addDaysISO(31), donor_id: 1, camp_id: 2, status: 'Available' },
      { id: 4, bag_code: 'BAG-1006', blood_group: 'A+', volume_ml: 450, collection_date: addDaysISO(-33), expiry_date: addDaysISO(2), donor_id: 2, camp_id: null, status: 'Available' },
      { id: 5, bag_code: 'BAG-1007', blood_group: 'A+', volume_ml: 450, collection_date: addDaysISO(-20), expiry_date: addDaysISO(15), donor_id: 2, camp_id: 2, status: 'Available' },
      { id: 6, bag_code: 'BAG-1010', blood_group: 'B+', volume_ml: 450, collection_date: addDaysISO(-30), expiry_date: addDaysISO(5), donor_id: 4, camp_id: null, status: 'Available' },
      { id: 7, bag_code: 'BAG-1011', blood_group: 'B+', volume_ml: 450, collection_date: addDaysISO(-10), expiry_date: addDaysISO(25), donor_id: 4, camp_id: 2, status: 'Available' },
      { id: 8, bag_code: 'BAG-1014', blood_group: 'AB+', volume_ml: 450, collection_date: addDaysISO(-22), expiry_date: addDaysISO(13), donor_id: 5, camp_id: null, status: 'Available' },
      { id: 9, bag_code: 'BAG-1017', blood_group: 'O-', volume_ml: 450, collection_date: addDaysISO(-29), expiry_date: addDaysISO(6), donor_id: 3, camp_id: null, status: 'Available' },
      { id: 10, bag_code: 'BAG-1018', blood_group: 'O-', volume_ml: 450, collection_date: addDaysISO(-11), expiry_date: addDaysISO(24), donor_id: 3, camp_id: 2, status: 'Available' },
      { id: 11, bag_code: 'BAG-1019', blood_group: 'A-', volume_ml: 450, collection_date: addDaysISO(-16), expiry_date: addDaysISO(19), donor_id: 6, camp_id: null, status: 'Available' },
      { id: 12, bag_code: 'BAG-1021', blood_group: 'B-', volume_ml: 450, collection_date: addDaysISO(-15), expiry_date: addDaysISO(20), donor_id: 7, camp_id: null, status: 'Available' },
      { id: 13, bag_code: 'BAG-1022', blood_group: 'AB-', volume_ml: 450, collection_date: addDaysISO(-31), expiry_date: addDaysISO(4), donor_id: 8, camp_id: null, status: 'Available' },
      { id: 14, bag_code: 'BAG-1023', blood_group: 'A+', volume_ml: 450, collection_date: addDaysISO(-40), expiry_date: addDaysISO(-5), donor_id: 2, camp_id: null, status: 'Available' },
    ],
    requests: [
      { id: 1, request_code: 'REQ-2001', hospital_name: 'Columbia Asia Hospital, Hebbal', patient_name: 'Suresh Menon', patient_blood_group: 'A+', units_requested: 2, urgency: 'Urgent', status: 'Pending', issued_bag_codes: null },
      { id: 2, request_code: 'REQ-2002', hospital_name: 'MS Ramaiah Memorial Hospital', patient_name: 'Kavitha Rao', patient_blood_group: 'AB-', units_requested: 1, urgency: 'Emergency', status: 'Pending', issued_bag_codes: null },
      { id: 3, request_code: 'REQ-2004', hospital_name: 'Aster CMI Hospital', patient_name: 'Lakshmi Narayanan', patient_blood_group: 'B+', units_requested: 1, urgency: 'Normal', status: 'Issued', issued_bag_codes: 'BAG-0998 (B+)' },
    ],
    campRegs: [
      { id: 1, camp_id: 1, donor_name: 'Rohan Kulkarni', blood_group: 'O+', phone: '9845011223', status: 'Registered' },
      { id: 2, camp_id: 2, donor_name: 'Meera Iyer', blood_group: 'B+', phone: '9741344556', status: 'Donated' },
    ],
    logs: [
      { id: 1, actor_name: 'Dr. Ananya Rao', actor_role: 'staff', action: 'Issued Blood Units', details: 'Issued BAG-0998 (B+) to Aster CMI Hospital for REQ-2004', created_at: `${addDaysISO(-1)} 16:40` },
      { id: 2, actor_name: 'Columbia Asia Desk', actor_role: 'hospital', action: 'Submitted Request', details: 'REQ-2001: 2 units of A+ requested (Urgent)', created_at: `${addDaysISO(0)} 08:30` },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const seed = createStarterState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function addLog(state, actor, action, details) {
  const nextId = state.logs.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  state.logs.unshift({
    id: nextId,
    actor_name: actor.name || 'Staff',
    actor_role: actor.role || 'staff',
    action,
    details,
    created_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
  });
}

function fail(message) {
  throw new Error(message);
}

/**
 * Browser localStorage fallback so BloodSync runs cleanly on static hosts (GitHub Pages / Vercel).
 */
export function handleLocalApi(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const headers = options.headers || {};
  const actor = { name: headers['x-user-name'] || 'Staff Member', role: headers['x-user-role'] || 'staff' };
  const parsed = new URL(url, window.location.origin);
  const path = parsed.pathname;
  const state = loadState();
  const today = todayISO();

  if (path === '/api/auth/demo-accounts') {
    const demoEmails = ['staff@bloodsync.org', 'hospital@bloodsync.org', 'donor@bloodsync.org'];
    return { accounts: state.users.filter((u) => demoEmails.includes(u.email)) };
  }
  if (path === '/api/auth/login' && method === 'POST') {
    const u = state.users.find((x) => x.email === String(body.email || '').trim().toLowerCase() && x.password === String(body.password || ''));
    if (!u) fail('Invalid email or password.');
    return { user: { id: u.id, name: u.name, email: u.email, role: u.role, organization: u.organization } };
  }
  if (path === '/api/auth/signup' && method === 'POST') {
    const parsedSignup = validateSignupPayload(body);
    if (parsedSignup.error) fail(parsedSignup.error);
    const { name, email, password, role, organization } = parsedSignup.data;
    if (state.users.some((x) => x.email === email)) {
      fail('An account with this email already exists.');
    }
    const nextId = state.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    const newUser = { id: nextId, name, email, password, role, organization };
    state.users.push(newUser);
    addLog(state, { name, role }, 'Account Created', `${name} signed up as ${role} (${organization})`);
    saveState(state);
    return { user: { id: newUser.id, name, email, role, organization } };
  }

  if (path === '/api/dashboard/summary') {
    const usable = state.bags.filter((b) => b.status === 'Available' && b.expiry_date >= today);
    const soonLimit = addDaysISO(7, today);
    const counts = Object.fromEntries(BLOOD_GROUPS.map((g) => [g, 0]));
    usable.forEach((b) => { if (counts[b.blood_group] !== undefined) counts[b.blood_group] += 1; });
    return {
      stats: {
        totalUnits: usable.length,
        pendingRequests: state.requests.filter((r) => r.status === 'Pending').length,
        eligibleDonors: state.donors.filter((d) => calculateDonorEligibility(d.last_donation_date).eligible).length,
        expiringSoon: usable.filter((b) => b.expiry_date <= soonLimit).length,
        expiredUnitsFlagged: state.bags.filter((b) => b.status === 'Available' && b.expiry_date < today).length,
      },
      stockByGroup: BLOOD_GROUPS.map((bloodGroup) => ({ bloodGroup, units: counts[bloodGroup] })),
      recentActivity: state.logs.slice(0, 8),
    };
  }

  if (path === '/api/inventory' && method === 'GET') {
    const bg = parsed.searchParams.get('bloodGroup') || 'ALL';
    const st = parsed.searchParams.get('status') || 'ALL';
    const enriched = [...state.bags]
      .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
      .map((bag) => {
        const daysLeft = daysBetween(today, bag.expiry_date);
        let computedStatus = bag.status;
        if (bag.status === 'Available') computedStatus = daysLeft < 0 ? 'Expired' : daysLeft <= 7 ? 'Expiring Soon' : 'Available';
        const donor = state.donors.find((d) => d.id === bag.donor_id);
        const camp = state.camps.find((c) => c.id === bag.camp_id);
        return { ...bag, daysLeft, computedStatus, donor_name: donor?.full_name || null, camp_title: camp?.title || null };
      });
    const summary = BLOOD_GROUPS.map((group) => {
      const usable = enriched.filter((b) => b.blood_group === group && b.status === 'Available' && b.daysLeft >= 0);
      return { bloodGroup: group, availableUnits: usable.length, expiringSoonUnits: usable.filter((b) => b.daysLeft <= 7).length, lowStock: usable.length <= 2 };
    });
    const bags = enriched.filter((b) => (bg === 'ALL' || b.blood_group === bg) && (st === 'ALL' || b.computedStatus === st));
    return { summary, bags };
  }

  if (path === '/api/inventory/bags' && method === 'POST') {
    if (actor.role !== 'staff') fail('Only Blood Bank Staff can add inventory bags.');
    if (!isValidBloodGroup(body.bloodGroup)) fail('Select a valid blood group.');
    const nextId = state.bags.reduce((m, b) => Math.max(m, b.id), 0) + 1;
    const bagCode = body.bagCode?.trim() ? body.bagCode.trim().toUpperCase() : `BAG-${2000 + nextId}`;
    const colDate = body.collectionDate || today;
    const expDate = body.expiryDate || addDaysISO(DEFAULT_BAG_SHELF_LIFE_DAYS, colDate);
    state.bags.push({ id: nextId, bag_code: bagCode, blood_group: body.bloodGroup, volume_ml: Number(body.volumeMl) || 450, collection_date: colDate, expiry_date: expDate, donor_id: null, camp_id: null, status: 'Available' });
    addLog(state, actor, 'Added Blood Bag', `Added ${bagCode} (${body.bloodGroup})`);
    saveState(state);
    return { id: nextId, bagCode };
  }

  if (path.startsWith('/api/inventory/bags/') && path.endsWith('/discard') && method === 'PATCH') {
    if (actor.role !== 'staff') fail('Only Blood Bank Staff can discard blood bags.');
    const id = Number(path.split('/')[4]);
    const bag = state.bags.find((b) => b.id === id);
    if (!bag || bag.status !== 'Available') fail('Bag cannot be discarded.');
    bag.status = 'Discarded';
    addLog(state, actor, 'Discarded Bag', `Discarded ${bag.bag_code} (${bag.blood_group})`);
    saveState(state);
    return { ok: true, bagCode: bag.bag_code };
  }

  if (path === '/api/requests' && method === 'GET') {
    const usable = state.bags.filter((b) => b.status === 'Available' && b.expiry_date >= today);
    const map = {};
    usable.forEach((b) => { map[b.blood_group] = (map[b.blood_group] || 0) + 1; });
    const sorted = [...state.requests].sort((a, b) => (a.status === 'Pending' ? -1 : 1) - (b.status === 'Pending' ? -1 : 1) || b.id - a.id);
    return {
      requests: sorted.map((r) => {
        const compatibleGroups = getCompatibleDonorGroups(r.patient_blood_group).map((g) => ({ group: g, availableUnits: map[g] || 0 }));
        return { ...r, compatibleGroups, totalCompatibleUnits: compatibleGroups.reduce((s, c) => s + c.availableUnits, 0) };
      }),
    };
  }

  if (path === '/api/requests' && method === 'POST') {
    if (actor.role === 'donor') fail('Only Hospital or Staff accounts can submit blood requests.');
    const nextId = state.requests.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    const requestCode = `REQ-${2000 + nextId}`;
    state.requests.push({ id: nextId, request_code: requestCode, hospital_name: body.hospitalName, patient_name: body.patientName, patient_blood_group: body.patientBloodGroup, units_requested: Number(body.unitsRequested), urgency: body.urgency || 'Normal', status: 'Pending', issued_bag_codes: null });
    addLog(state, actor, 'Submitted Request', `${requestCode}: ${body.unitsRequested} unit(s) of ${body.patientBloodGroup}`);
    saveState(state);
    return { id: nextId, requestCode };
  }

  if (path.startsWith('/api/requests/') && path.endsWith('/issue') && method === 'POST') {
    if (actor.role !== 'staff') fail('Only Blood Bank Staff can approve and issue blood units.');
    const id = Number(path.split('/')[3]);
    const reqItem = state.requests.find((r) => r.id === id);
    if (!reqItem || reqItem.status !== 'Pending') fail('Request is not pending.');
    let groups = getCompatibleDonorGroups(reqItem.patient_blood_group);
    if (body.preferredDonorGroup && body.preferredDonorGroup !== 'AUTO') {
      if (!isCompatible(body.preferredDonorGroup, reqItem.patient_blood_group)) fail('Incompatible blood group selected.');
      groups = [body.preferredDonorGroup];
    }
    const chosen = [];
    for (const g of groups) {
      const avail = state.bags.filter((b) => b.status === 'Available' && b.expiry_date >= today && b.blood_group === g).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
      for (const b of avail) {
        if (chosen.length < reqItem.units_requested) chosen.push(b);
      }
    }
    if (chosen.length < reqItem.units_requested) fail('Insufficient compatible stock.');
    chosen.forEach((b) => { b.status = 'Issued'; });
    const issuedBags = chosen.map((b) => `${b.bag_code} (${b.blood_group})`).join(', ');
    reqItem.status = 'Issued';
    reqItem.issued_bag_codes = issuedBags;
    addLog(state, actor, 'Issued Blood Units (FIFO)', `Issued ${issuedBags} for ${reqItem.request_code}`);
    saveState(state);
    return { ok: true, issuedBags };
  }

  if (path.startsWith('/api/requests/') && path.endsWith('/reject') && method === 'PATCH') {
    if (actor.role !== 'staff') fail('Only Blood Bank Staff can reject requests.');
    const id = Number(path.split('/')[3]);
    const reqItem = state.requests.find((r) => r.id === id);
    if (!reqItem || reqItem.status !== 'Pending') fail('Request is not pending.');
    reqItem.status = 'Rejected';
    addLog(state, actor, 'Rejected Request', `Rejected ${reqItem.request_code}`);
    saveState(state);
    return { ok: true };
  }

  if (path === '/api/donors/me' && method === 'GET') {
    const email = (parsed.searchParams.get('email') || '').trim().toLowerCase();
    const name = (parsed.searchParams.get('name') || '').trim().toLowerCase();
    const donor = state.donors.find((d) => d.email.toLowerCase() === email) || state.donors.find((d) => d.full_name.toLowerCase() === name) || null;
    const enrichedDonor = donor ? { ...donor, eligibility: calculateDonorEligibility(donor.last_donation_date) } : null;
    const camps = [...state.camps].sort((a, b) => a.camp_date.localeCompare(b.camp_date));
    const myRegistrations = state.campRegs
      .filter((r) => (donor && r.donor_id === donor.id) || r.donor_name.toLowerCase() === (donor ? donor.full_name.toLowerCase() : name))
      .map((r) => {
        const camp = state.camps.find((c) => c.id === r.camp_id);
        return { ...r, camp_title: camp?.title || 'Blood Camp', camp_date: camp?.camp_date || '', location: camp?.location || '' };
      });
    return { donor: enrichedDonor, camps, myRegistrations };
  }

  if (path === '/api/donors' && method === 'GET') {
    const q = (parsed.searchParams.get('search') || '').trim().toLowerCase();
    const bg = parsed.searchParams.get('bloodGroup') || 'ALL';
    const eligFilter = parsed.searchParams.get('eligibility') || 'ALL';
    const donors = [...state.donors].reverse().map((d) => ({ ...d, eligibility: calculateDonorEligibility(d.last_donation_date) })).filter((d) => {
      if (bg !== 'ALL' && d.blood_group !== bg) return false;
      if (eligFilter === 'ELIGIBLE' && !d.eligibility.eligible) return false;
      if (eligFilter === 'COOLDOWN' && d.eligibility.eligible) return false;
      if (q && !d.full_name.toLowerCase().includes(q) && !d.city.toLowerCase().includes(q) && !d.phone.includes(q)) return false;
      return true;
    });
    return { donors };
  }

  if (path === '/api/donors' && method === 'POST') {
    const nextId = state.donors.reduce((m, d) => Math.max(m, d.id), 0) + 1;
    state.donors.push({ id: nextId, full_name: body.fullName, blood_group: body.bloodGroup, phone: body.phone, email: body.email, age: Number(body.age), city: body.city, last_donation_date: body.lastDonationDate || null });
    addLog(state, actor, 'Registered Donor', `Added donor ${body.fullName} (${body.bloodGroup})`);
    saveState(state);
    return { id: nextId };
  }

  if (path === '/api/camps' && method === 'GET') {
    const camps = [...state.camps].sort((a, b) => a.camp_date.localeCompare(b.camp_date)).map((c) => {
      const registrations = state.campRegs.filter((r) => r.camp_id === c.id);
      return { ...c, registeredCount: registrations.length, registrations };
    });
    return { camps };
  }

  if (path === '/api/camps' && method === 'POST') {
    if (actor.role !== 'staff') fail('Only Blood Bank Staff can schedule camps.');
    const nextId = state.camps.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    state.camps.push({ id: nextId, title: body.title, organizer: body.organizer, location: body.location, camp_date: body.campDate, start_time: '09:30', end_time: '16:00', target_units: Number(body.targetUnits) || 50, collected_units: 0, status: body.campDate === today ? 'Active' : 'Upcoming' });
    addLog(state, actor, 'Scheduled Camp', `${body.title} on ${body.campDate}`);
    saveState(state);
    return { id: nextId };
  }

  if (path.startsWith('/api/camps/') && path.endsWith('/register') && method === 'POST') {
    const campId = Number(path.split('/')[3]);
    const nextId = state.campRegs.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    state.campRegs.unshift({ id: nextId, camp_id: campId, donor_id: body.donorId || null, donor_name: body.donorName, blood_group: body.bloodGroup, phone: body.phone, status: 'Registered' });
    addLog(state, actor, 'Camp Sign-Up', `${body.donorName} registered for camp #${campId}`);
    saveState(state);
    return { id: nextId };
  }

  if (path.startsWith('/api/camps/') && path.endsWith('/collect') && method === 'POST') {
    if (actor.role !== 'staff') fail('Only Blood Bank Staff can log collected units.');
    const campId = Number(path.split('/')[3]);
    const camp = state.camps.find((c) => c.id === campId);
    const count = Number(body.unitsCount) || 1;
    if (body.donorId) {
      const donor = state.donors.find((d) => d.id === Number(body.donorId));
      if (donor) {
        const elig = calculateDonorEligibility(donor.last_donation_date);
        if (!elig.eligible) fail(`${donor.full_name} is in 90-day cooldown (${elig.daysRemaining} day(s) remaining).`);
        donor.last_donation_date = today;
      }
    }
    const createdCodes = [];
    for (let i = 0; i < count; i += 1) {
      const nextId = state.bags.reduce((m, b) => Math.max(m, b.id), 0) + 1;
      const code = `BAG-${2000 + nextId}`;
      state.bags.push({ id: nextId, bag_code: code, blood_group: body.bloodGroup, volume_ml: 450, collection_date: today, expiry_date: addDaysISO(DEFAULT_BAG_SHELF_LIFE_DAYS, today), donor_id: body.donorId ? Number(body.donorId) : null, camp_id: campId, status: 'Available' });
      createdCodes.push(code);
    }
    if (camp) camp.collected_units += count;
    addLog(state, actor, 'Logged Camp Units', `Added ${count} unit(s) of ${body.bloodGroup} (${createdCodes.join(', ')})`);
    saveState(state);
    return { ok: true, createdCodes };
  }

  fail(`Unsupported static route: ${method} ${path}`);
}
