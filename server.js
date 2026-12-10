import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { initDatabase } from './shared/db.js';
import { seedDatabase } from './shared/seed.js';
import { authRouter } from './auth/auth.routes.js';
import { dashboardRouter } from './dashboard/dashboard.routes.js';
import { inventoryRouter } from './inventory/inventory.routes.js';
import { requestsRouter } from './requests/requests.routes.js';
import { donorsRouter } from './donors/donors.routes.js';
import { campsRouter } from './camps/camps.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

// Initialize SQLite tables and populate starter seed data if empty
initDatabase();
seedDatabase(false);

const app = express();
app.use(express.json());

// Static module folders (UI + client ES modules)
// dotfiles: 'allow' ensures paths inside hidden folders like .gemini work cleanly on all machines
for (const folder of ['shared', 'auth', 'dashboard', 'inventory', 'requests', 'donors', 'camps']) {
  app.use(`/${folder}`, express.static(path.join(__dirname, folder), { dotfiles: 'allow' }));
}

// REST API routes organized by feature
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/requests', requestsRouter);
app.use('/api/donors', donorsRouter);
app.use('/api/camps', campsRouter);

// Redirect short routes to folder-scoped HTML paths so relative CSS/JS links resolve uniformly
const pageRedirects = {
  '/': '/auth/login.html',
  '/login': '/auth/login.html',
  '/signup': '/auth/login.html?mode=signup',
  '/dashboard': '/dashboard/dashboard.html',
  '/inventory': '/inventory/inventory.html',
  '/requests': '/requests/requests.html',
  '/donors': '/donors/donors.html',
  '/donor-portal': '/donors/donor-portal.html',
  '/camps': '/camps/camps.html',
  '/compatibility': '/requests/compatibility-check.html',
};

for (const [routePath, targetUrl] of Object.entries(pageRedirects)) {
  app.get(routePath, (_req, res) => {
    res.redirect(targetUrl);
  });
}

app.listen(PORT, () => {
  console.log(`BloodSync server running at http://localhost:${PORT}`);
});
