import { Router } from 'express';
import { db, logActivity } from '../shared/db.js';
import { validateSignupPayload } from '../shared/validators.js';

export const authRouter = Router();

/**
 * POST /api/auth/login
 * Validates email and password against the local SQLite users table.
 */
authRouter.post('/login', (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = db
    .prepare('SELECT id, name, email, role, organization FROM users WHERE email = ? AND password = ?')
    .get(String(email).trim().toLowerCase(), String(password));

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  return res.json({ user });
});

/**
 * POST /api/auth/signup
 * Creates a new user account in SQLite and returns the authenticated user profile.
 */
authRouter.post('/signup', (req, res) => {
  const parsed = validateSignupPayload(req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const { name, email, password, role, organization } = parsed.data;
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const result = db
    .prepare('INSERT INTO users (name, email, password, role, organization) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, password, role, organization);

  const user = {
    id: Number(result.lastInsertRowid),
    name,
    email,
    role,
    organization,
  };

  logActivity(name, role, 'Account Created', `${name} signed up as ${role} (${organization})`);

  return res.status(201).json({ user });
});

/**
 * GET /api/auth/demo-accounts
 * Lists starter demo accounts so students can switch roles quickly during live demos.
 */
authRouter.get('/demo-accounts', (_req, res) => {
  const accounts = db
    .prepare(
      `SELECT name, email, password, role, organization
       FROM users
       WHERE email IN ('staff@bloodsync.org', 'hospital@bloodsync.org', 'donor@bloodsync.org')
       ORDER BY id ASC`
    )
    .all();
  res.json({ accounts });
});
