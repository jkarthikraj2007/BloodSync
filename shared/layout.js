import { BLOODSYNC_LOGO_SVG, NAV_ICONS } from './icons.js';
import { handleLocalApi } from './local-fallback.js';

export const FOOTER_TEXT =
  'Built by: J Karthik Raj (R25EJ045), Ishant Preshit Lanjewar (R25EJ044), M Sampriyan (R25EJ060), Chitrashree N (R25EJ026) — Project for WAD SEE 2026, REVA University, Bangalore';

// Relative paths work both on localhost:3000 and on GitHub Pages / Vercel subpaths
const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', href: '../dashboard/dashboard.html', icon: NAV_ICONS.dashboard },
  { key: 'inventory', label: 'Blood Inventory', href: '../inventory/inventory.html', icon: NAV_ICONS.inventory },
  { key: 'requests', label: 'Hospital Requests', href: '../requests/requests.html', icon: NAV_ICONS.requests },
  { key: 'donors', label: 'Donors', href: '../donors/donors.html', icon: NAV_ICONS.donors },
  { key: 'camps', label: 'Donation Camps', href: '../camps/camps.html', icon: NAV_ICONS.camps },
  { key: 'compatibility', label: 'Compatibility Check', href: '../requests/compatibility-check.html', icon: NAV_ICONS.compatibility },
];

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem('bloodsync_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function requireAuth() {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = '../auth/login.html';
    return null;
  }
  return user;
}

export function logoutUser() {
  localStorage.removeItem('bloodsync_user');
  window.location.href = '../auth/login.html';
}

/**
 * Injects the standard BloodSync top navbar, toast container, and persistent student footer.
 */
export function initLayout(activeKey) {
  const user = requireAuth();
  if (!user) return null;

  const navLinksHtml = NAV_ITEMS.map(
    (item) => `
      <a href="${item.href}" class="nav-link ${item.key === activeKey ? 'active' : ''}">
        ${item.icon}
        <span>${item.label}</span>
      </a>`
  ).join('');

  const header = document.createElement('header');
  header.className = 'navbar';
  header.innerHTML = `
    <div class="navbar-inner">
      <a href="../dashboard/dashboard.html" class="brand">
        ${BLOODSYNC_LOGO_SVG}
        <span>Blood<span class="sync">Sync</span></span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        ${navLinksHtml}
      </nav>
      <div class="user-area">
        <span><strong>${escapeHtml(user.name)}</strong></span>
        <span class="role-pill">${escapeHtml(user.role)}</span>
        <button type="button" id="logoutBtn" class="btn btn-sm">Switch / Logout</button>
      </div>
    </div>
  `;
  document.body.prepend(header);

  document.getElementById('logoutBtn').addEventListener('click', logoutUser);

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.textContent = FOOTER_TEXT;
  document.body.appendChild(footer);

  const toast = document.createElement('div');
  toast.id = 'appToast';
  toast.className = 'toast';
  document.body.appendChild(toast);

  return user;
}

export function renderFooterOnly() {
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.textContent = FOOTER_TEXT;
  document.body.appendChild(footer);
}

export async function apiFetch(url, options = {}) {
  const user = getCurrentUser();
  const headers = {
    'Content-Type': 'application/json',
    ...(user ? { 'x-user-name': user.name, 'x-user-role': user.role } : {}),
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(url, { ...options, headers });
    const contentType = response.headers.get('content-type') || '';
    // On static hosts (GitHub Pages / Vercel static), /api/* returns HTML 404/405 instead of JSON
    if (!contentType.includes('application/json')) {
      return handleLocalApi(url, { ...options, headers });
    }
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
  } catch (err) {
    // If network/API is unavailable on static hosting, fall back to localStorage store
    if (err instanceof TypeError) {
      return handleLocalApi(url, { ...options, headers });
    }
    throw err;
  }
}

export function showToast(message, type = 'success') {
  const toast = document.getElementById('appToast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3200);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
