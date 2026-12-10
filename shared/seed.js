import { pathToFileURL } from 'node:url';
import { db, initDatabase } from './db.js';
import { addDaysISO } from './validators.js';

export function seedDatabase(forceReset = false) {
  initDatabase();

  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existingUsers.count > 0 && !forceReset) {
    return false;
  }

  if (forceReset) {
    db.exec(`
      DELETE FROM activity_logs;
      DELETE FROM camp_registrations;
      DELETE FROM blood_bags;
      DELETE FROM hospital_requests;
      DELETE FROM donation_camps;
      DELETE FROM donors;
      DELETE FROM users;
      DELETE FROM sqlite_sequence;
    `);
  }

  // 1. Demo user accounts across the three supported roles
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password, role, organization)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertUser.run('Dr. Ananya Rao', 'staff@bloodsync.org', 'staff123', 'staff', 'BloodSync Central Bank, Yelahanka');
  insertUser.run('Columbia Asia Desk', 'hospital@bloodsync.org', 'hosp123', 'hospital', 'Columbia Asia Hospital, Hebbal');
  insertUser.run('Rohan Kulkarni', 'donor@bloodsync.org', 'donor123', 'donor', 'Registered Voluntary Donor');

  // 2. Donors (mix of eligible and 90-day cooldown donors)
  const insertDonor = db.prepare(`
    INSERT INTO donors (full_name, blood_group, phone, email, age, city, last_donation_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const donorsData = [
    ['Rohan Kulkarni', 'O+', '9845011223', 'donor@bloodsync.org', 22, 'Yelahanka, Bangalore', addDaysISO(-115)],
    ['Sneha Deshmukh', 'A+', '9880122334', 'sneha.d@example.com', 24, 'Hebbal, Bangalore', addDaysISO(-28)],
    ['Vikram Nair', 'O-', '9900233445', 'vikram.n@example.com', 29, 'Sahakara Nagar, Bangalore', addDaysISO(-102)],
    ['Meera Iyer', 'B+', '9741344556', 'meera.i@example.com', 21, 'Jakkur, Bangalore', null],
    ['Arjun Gowda', 'AB+', '9844455667', 'arjun.g@example.com', 26, 'RT Nagar, Bangalore', addDaysISO(-45)],
    ['Priya Shetty', 'A-', '9611566778', 'priya.s@example.com', 25, 'Malleshwaram, Bangalore', addDaysISO(-130)],
    ['Karan Malhotra', 'B-', '9739677889', 'karan.m@example.com', 31, 'Indiranagar, Bangalore', addDaysISO(-15)],
    ['Divya Krishnan', 'AB-', '9986788990', 'divya.k@example.com', 23, 'Kalyan Nagar, Bangalore', null],
    ['Siddharth Verma', 'O+', '9886899001', 'siddharth.v@example.com', 27, 'Vidyaranyapura, Bangalore', addDaysISO(-95)],
    ['Nandini Hegde', 'B+', '9740900112', 'nandini.h@example.com', 20, 'Kattigenahalli, Bangalore', addDaysISO(-60)],
  ];
  for (const donor of donorsData) {
    insertDonor.run(...donor);
  }

  // 3. Donation camps
  const insertCamp = db.prepare(`
    INSERT INTO donation_camps (title, organizer, location, camp_date, start_time, end_time, target_units, collected_units, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCamp.run('REVA University Annual Blood Drive', 'REVA NSS & Red Cross', 'REVA Campus, C.V. Raman Block', addDaysISO(4), '09:30', '16:00', 80, 0, 'Upcoming');
  insertCamp.run('Yelahanka Tech Park Mega Camp', 'Rotary Bangalore North', 'Embassy Manyata Courtyard', addDaysISO(0), '09:00', '15:30', 60, 18, 'Active');
  insertCamp.run('Hebbal Community Health Drive', 'Lions Club Hebbal', 'Hebbal Community Hall', addDaysISO(12), '10:00', '16:30', 50, 0, 'Upcoming');

  // 4. Blood bags inventory across all 8 groups (includes expiring soon + 2 expired bags)
  const insertBag = db.prepare(`
    INSERT INTO blood_bags (bag_code, blood_group, volume_ml, collection_date, expiry_date, donor_id, camp_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const bagsData = [
    ['BAG-1001', 'O+', 450, addDaysISO(-32), addDaysISO(3), 1, 2, 'Available'],
    ['BAG-1002', 'O+', 450, addDaysISO(-24), addDaysISO(11), 9, 2, 'Available'],
    ['BAG-1003', 'O+', 450, addDaysISO(-12), addDaysISO(23), 1, null, 'Available'],
    ['BAG-1004', 'O+', 450, addDaysISO(-8), addDaysISO(27), 9, null, 'Available'],
    ['BAG-1005', 'O+', 450, addDaysISO(-4), addDaysISO(31), 1, 2, 'Available'],
    ['BAG-1006', 'A+', 450, addDaysISO(-33), addDaysISO(2), 2, null, 'Available'],
    ['BAG-1007', 'A+', 450, addDaysISO(-20), addDaysISO(15), 2, 2, 'Available'],
    ['BAG-1008', 'A+', 450, addDaysISO(-10), addDaysISO(25), 2, null, 'Available'],
    ['BAG-1009', 'A+', 450, addDaysISO(-5), addDaysISO(30), 2, 2, 'Available'],
    ['BAG-1010', 'B+', 450, addDaysISO(-30), addDaysISO(5), 4, null, 'Available'],
    ['BAG-1011', 'B+', 450, addDaysISO(-18), addDaysISO(17), 10, 2, 'Available'],
    ['BAG-1012', 'B+', 450, addDaysISO(-9), addDaysISO(26), 4, null, 'Available'],
    ['BAG-1013', 'B+', 450, addDaysISO(-3), addDaysISO(32), 10, 2, 'Available'],
    ['BAG-1014', 'AB+', 450, addDaysISO(-22), addDaysISO(13), 5, null, 'Available'],
    ['BAG-1015', 'AB+', 450, addDaysISO(-7), addDaysISO(28), 5, 2, 'Available'],
    ['BAG-1016', 'AB+', 450, addDaysISO(-2), addDaysISO(33), 5, null, 'Available'],
    ['BAG-1017', 'O-', 450, addDaysISO(-29), addDaysISO(6), 3, null, 'Available'],
    ['BAG-1018', 'O-', 450, addDaysISO(-11), addDaysISO(24), 3, 2, 'Available'],
    ['BAG-1019', 'A-', 450, addDaysISO(-16), addDaysISO(19), 6, null, 'Available'],
    ['BAG-1020', 'A-', 450, addDaysISO(-6), addDaysISO(29), 6, null, 'Available'],
    ['BAG-1021', 'B-', 450, addDaysISO(-15), addDaysISO(20), 7, null, 'Available'],
    ['BAG-1022', 'AB-', 450, addDaysISO(-31), addDaysISO(4), 8, null, 'Available'],
    ['BAG-1023', 'A+', 450, addDaysISO(-40), addDaysISO(-5), 2, null, 'Available'],
    ['BAG-1024', 'B-', 450, addDaysISO(-44), addDaysISO(-9), 7, null, 'Available'],
  ];
  for (const bag of bagsData) {
    insertBag.run(...bag);
  }

  // 5. Hospital requests
  const insertReq = db.prepare(`
    INSERT INTO hospital_requests (request_code, hospital_name, patient_name, patient_blood_group, units_requested, urgency, status, issued_bag_codes, issued_by, resolved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertReq.run('REQ-2001', 'Columbia Asia Hospital, Hebbal', 'Suresh Menon', 'A+', 2, 'Urgent', 'Pending', null, null, null);
  insertReq.run('REQ-2002', 'MS Ramaiah Memorial Hospital', 'Kavitha Rao', 'AB-', 1, 'Emergency', 'Pending', null, null, null);
  insertReq.run('REQ-2003', 'Bangalore Baptist Hospital', 'Imran Pasha', 'O+', 2, 'Normal', 'Pending', null, null, null);
  insertReq.run('REQ-2004', 'Aster CMI Hospital', 'Lakshmi Narayanan', 'B+', 1, 'Normal', 'Issued', 'BAG-0998', 'Dr. Ananya Rao', addDaysISO(-1));

  // 6. Camp registrations
  const insertReg = db.prepare(`
    INSERT INTO camp_registrations (camp_id, donor_id, donor_name, blood_group, phone, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertReg.run(1, 1, 'Rohan Kulkarni', 'O+', '9845011223', 'Registered');
  insertReg.run(1, 3, 'Vikram Nair', 'O-', '9900233445', 'Registered');
  insertReg.run(2, 4, 'Meera Iyer', 'B+', '9741344556', 'Donated');

  // 7. Activity logs
  const insertLog = db.prepare(`
    INSERT INTO activity_logs (actor_name, actor_role, action, details, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertLog.run('Dr. Ananya Rao', 'staff', 'Issued Blood Units', 'Issued BAG-0998 (B+) to Aster CMI Hospital for REQ-2004', `${addDaysISO(-1)} 16:40:00`);
  insertLog.run('Dr. Ananya Rao', 'staff', 'Logged Camp Stock', 'Added 3 units from Yelahanka Tech Park Mega Camp', `${addDaysISO(-2)} 14:15:00`);
  insertLog.run('Columbia Asia Desk', 'hospital', 'Submitted Request', 'REQ-2001: 2 units of A+ requested (Urgent)', `${addDaysISO(0)} 08:30:00`);
  insertLog.run('Dr. Ananya Rao', 'staff', 'Added Blood Bag', 'Registered BAG-1022 (AB-, 450 ml) into cold storage', `${addDaysISO(-1)} 11:10:00`);

  return true;
}

// Allow running `npm run seed` directly from the command line to reset seed data
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDatabase(true);
  console.log('BloodSync database initialized and seeded with starter data.');
}
