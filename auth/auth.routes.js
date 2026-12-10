import { Router } from 'express';
import { db } from '../shared/db.js';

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
 * GET /api/auth/demo-accounts
 * Lists starter demo accounts so students can switch roles quickly during live demos.
 */
authRouter.get('/demo-accounts', (_req, res) => {
  const accounts = db
    .prepare('SELECT name, email, password, role, organization FROM users ORDER BY id ASC')
    .all();
  res.json({ accounts });
});
