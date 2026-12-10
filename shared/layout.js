import { BLOODSYNC_LOGO_SVG, NAV_ICONS } from './icons.js';
import { handleLocalApi } from './local-fallback.js';

export const FOOTER_TEXT =
  'Built by: J Karthik Raj (R25EJ045), Ishant Preshit Lanjewar (R25EJ044), M Sampriyan (R25EJ060), Chitrashree N (R25EJ026) — Project for WAD SEE 2026, REVA University, Bangalore';

// Role-specific navigation menus so Admin gets full control and Users/Donors only see donation features
const NAV_BY_ROLE = {
  staff: [
    { key: 'dashboard', label: 'Dashboard', href: '../dashboard/dashboard.html', icon: NAV_ICONS.dashboard },
    { key: 'inventory', label: 'Blood Inventory', href: '../inventory/inventory.html', icon: NAV_ICONS.inventory },
    { key: 'requests', label: 'Hospital Requests', href: '../requests/requests.html', icon: NAV_ICONS.requests },
    { key: 'donors', label: 'Donors', href: '../donors/donors.html', icon: NAV_ICONS.donors },
    { key: 'camps', label: 'Donation Camps', href: '../camps/camps.html', icon: NAV_ICONS.camps },
    { key: 'compatibility', label: 'Compatibility Check', href: '../requests/compatibility-check.html', icon: NAV_ICONS.compatibility },
  ],
  hospital: [
    { key: 'requests', label: 'Hospital Requests', href: '../requests/requests.html', icon: NAV_ICONS.requests },
    { key: 'inventory', label: 'Blood Availability', href: '../inventory/inventory.html', icon: NAV_ICONS.inventory },
    { key: 'compatibility', label: 'Compatibility Check', href: '../requests/compatibility-check.html', icon: NAV_ICONS.compatibility },
  ],
  donor: [
    { key: 'donor-portal', label: 'Donate & My Pass', href: '../donors/donor-portal.html', icon: NAV_ICONS.donors },
    { key: 'camps', label: 'Donation Camps', href: '../camps/camps.html', icon: NAV_ICONS.camps },
    { key: 'compatibility', label: 'Compatibility Check', href: '../requests/compatibility-check.html', icon: NAV_ICONS.compatibility },
  ],
};

const ALLOWED_ROLES = {
  dashboard: ['staff'],
  inventory: ['staff', 'hospital'],
  requests: ['staff', 'hospital'],
  donors: ['staff'],
  'donor-portal': ['donor'],
  camps: ['staff', 'donor'],
  compatibility: ['staff', 'hospital', 'donor'],
};

export function getHomeRouteForRole(role) {
  if (role === 'donor') return '../donors/donor-portal.html';
  if (role === 'hospital') return '../requests/requests.html';
  return '../dashboard/dashboard.html';
}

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
 * Injects the role-filtered top navbar, enforces page access by role, and renders the footer.
 */
export function initLayout(activeKey) {
  const user = requireAuth();
  if (!user) return null;

  const allowed = ALLOWED_ROLES[activeKey];
  if (allowed && !allowed.includes(user.role)) {
    window.location.replace(getHomeRouteForRole(user.role));
    return null;
  }

  const navItems = NAV_BY_ROLE[user.role] || NAV_BY_ROLE.donor;
  const navLinksHtml = navItems
    .map(
      (item) => `
      <a href="${item.href}" class="nav-link ${item.key === activeKey ? 'active' : ''}">
        ${item.icon}
        <span>${item.label}</span>
      </a>`
    )
    .join('');

  const roleLabel = user.role === 'staff' ? 'ADMIN / STAFF' : user.role.toUpperCase();

  const header = document.createElement('header');
  header.className = 'navbar';
  header.innerHTML = `
    <div class="navbar-inner">
      <a href="${getHomeRouteForRole(user.role)}" class="brand">
        ${BLOODSYNC_LOGO_SVG}
        <span>Blood<span class="sync">Sync</span></span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        ${navLinksHtml}
      </nav>
      <div class="user-area">
        <span id="liveClock" class="clock-pill" title="Synced with System Date &amp; Time"></span>
        <span><strong>${escapeHtml(user.name)}</strong></span>
        <span class="role-pill">${escapeHtml(roleLabel)}</span>
        <button type="button" id="logoutBtn" class="btn btn-sm">Switch / Logout</button>
      </div>
    </div>
  `;
  document.body.prepend(header);
  startLiveClock('liveClock');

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

export function startLiveClock(elementId = 'liveClock') {
  const el = document.getElementById(elementId);
  if (!el) return;
  const update = () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    el.textContent = `${dateStr} • ${timeStr}`;
  };
  update();
  setInterval(update, 1000);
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
