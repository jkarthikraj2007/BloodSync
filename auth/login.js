import { BLOODSYNC_LOGO_SVG, CAMP_ILLUSTRATION_SVG } from '../shared/icons.js';
import { apiFetch, renderFooterOnly, escapeHtml } from '../shared/layout.js';

document.getElementById('brandHeader').innerHTML = `
  ${BLOODSYNC_LOGO_SVG}
  <span>Blood<span class="sync">Sync</span></span>
`;
document.getElementById('loginIllustration').innerHTML = CAMP_ILLUSTRATION_SVG;
renderFooterOnly();

const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const errorBox = document.getElementById('loginError');
const roleTabs = document.querySelectorAll('.role-tab');
let demoAccounts = [];

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.style.display = 'block';
}

function selectRoleTab(role) {
  roleTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.role === role));
  const match = demoAccounts.find((acc) => acc.role === role);
  if (match) {
    emailInput.value = match.email;
    passwordInput.value = match.password;
  }
}

roleTabs.forEach((btn) => {
  btn.addEventListener('click', () => selectRoleTab(btn.dataset.role));
});

async function submitLogin(email, password) {
  errorBox.style.display = 'none';
  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('bloodsync_user', JSON.stringify(data.user));
    window.location.href = '../dashboard/dashboard.html';
  } catch (err) {
    showError(err.message || 'Login failed.');
  }
}

document.getElementById('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  submitLogin(emailInput.value, passwordInput.value);
});

async function loadDemoAccounts() {
  try {
    const data = await apiFetch('/api/auth/demo-accounts');
    demoAccounts = data.accounts || [];

    const container = document.getElementById('demoButtons');
    container.innerHTML = demoAccounts
      .map(
        (acc) => `
      <button type="button" class="btn btn-sm demo-btn" data-email="${escapeHtml(acc.email)}" data-pass="${escapeHtml(acc.password)}">
        <span><strong>${escapeHtml(acc.role.toUpperCase())}</strong> — ${escapeHtml(acc.name)}</span>
        <span style="color:var(--text-muted); font-weight:400;">${escapeHtml(acc.email)}</span>
      </button>`
      )
      .join('');

    container.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => submitLogin(btn.dataset.email, btn.dataset.pass));
    });

    selectRoleTab('staff');
  } catch {
    showError('Could not load demo accounts.');
  }
}

loadDemoAccounts();
