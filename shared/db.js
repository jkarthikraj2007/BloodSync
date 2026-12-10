import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'bloodsync.db');

// Single shared SQLite connection using Node's built-in node:sqlite module
export const db = new DatabaseSync(DB_PATH);

// Enable foreign keys and WAL mode so concurrent reads/writes stay consistent
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

/**
 * Creates all BloodSync tables if they do not already exist.
 */
export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('staff', 'hospital', 'donor')),
      organization TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      age INTEGER NOT NULL,
      city TEXT NOT NULL,
      last_donation_date TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS donation_camps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      organizer TEXT NOT NULL,
      location TEXT NOT NULL,
      camp_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      target_units INTEGER NOT NULL DEFAULT 50,
      collected_units INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (status IN ('Upcoming', 'Active', 'Completed')),
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS blood_bags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bag_code TEXT NOT NULL UNIQUE,
      blood_group TEXT NOT NULL,
      volume_ml INTEGER NOT NULL DEFAULT 450,
      collection_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      donor_id INTEGER,
      camp_id INTEGER,
      status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Issued', 'Expired', 'Discarded')),
      issued_to_request_id INTEGER,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE SET NULL,
      FOREIGN KEY (camp_id) REFERENCES donation_camps(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS hospital_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT NOT NULL UNIQUE,
      hospital_name TEXT NOT NULL,
      patient_name TEXT NOT NULL,
      patient_blood_group TEXT NOT NULL,
      units_requested INTEGER NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'Normal' CHECK (urgency IN ('Normal', 'Urgent', 'Emergency')),
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Issued', 'Rejected')),
      issued_bag_codes TEXT,
      issued_by TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS camp_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camp_id INTEGER NOT NULL,
      donor_id INTEGER,
      donor_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Registered' CHECK (status IN ('Registered', 'Donated')),
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (camp_id) REFERENCES donation_camps(id) ON DELETE CASCADE,
      FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);
}

/**
 * Helper to record an auditable event (stock added, blood issued, camp logged, etc.).
 */
export function logActivity(actorName, actorRole, action, details) {
  const stmt = db.prepare(`
    INSERT INTO activity_logs (actor_name, actor_role, action, details)
    VALUES (?, ?, ?, ?)
  `);
  stmt.run(actorName || 'System', actorRole || 'staff', action, details);
}
