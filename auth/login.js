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
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');
const signupNameInput = document.getElementById('signupName');
const signupOrgInput = document.getElementById('signupOrg');
const signupOrgLabel = document.getElementById('signupOrgLabel');
const signupEmailInput = document.getElementById('signupEmail');
const signupPasswordInput = document.getElementById('signupPassword');
const signupConfirmInput = document.getElementById('signupConfirm');
const demoBox = document.getElementById('demoBox');
const signupSwitchHint = document.getElementById('signupSwitchHint');
const authTitle = document.getElementById('authTitle');
const authSubtitle = document.getElementById('authSubtitle');
const errorBox = document.getElementById('loginError');
const roleTabs = document.querySelectorAll('.role-tab');
const modeTabs = document.querySelectorAll('.mode-tab');

const ROLE_ORG_META = {
  staff: {
    label: 'Blood Bank / Branch',
    placeholder: 'BloodSync Central Bank',
    namePlaceholder: 'Dr. Kavya Sharma',
    required: true,
  },
  hospital: {
    label: 'Hospital Name',
    placeholder: 'Columbia Asia Hospital',
    namePlaceholder: 'Hospital Coordinator',
    required: true,
  },
  donor: {
    label: 'City / Affiliation (optional)',
    placeholder: 'Registered Voluntary Donor',
    namePlaceholder: 'Rohan Kulkarni',
    required: false,
  },
};

let demoAccounts = [];
let selectedRole = 'staff';
let authMode = new URLSearchParams(window.location.search).get('mode') === 'signup' ? 'signup' : 'login';

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.style.display = 'block';
}

function clearError() {
  errorBox.textContent = '';
  errorBox.style.display = 'none';
}

function syncSignupRoleFields() {
  const meta = ROLE_ORG_META[selectedRole] || ROLE_ORG_META.donor;
  signupOrgLabel.textContent = meta.label;
  signupOrgInput.placeholder = meta.placeholder;
  signupOrgInput.required = meta.required;
  signupNameInput.placeholder = meta.namePlaceholder;
}

function setAuthMode(mode) {
  authMode = mode === 'signup' ? 'signup' : 'login';
  clearError();
  modeTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.mode === authMode));

  const isSignup = authMode === 'signup';
  loginForm.style.display = isSignup ? 'none' : 'block';
  demoBox.style.display = isSignup ? 'none' : 'block';
  signupForm.style.display = isSignup ? 'block' : 'none';
  signupSwitchHint.style.display = isSignup ? 'block' : 'none';

  authTitle.textContent = isSignup ? 'Create Account' : 'Sign In';
  authSubtitle.textContent = isSignup
    ? 'Select your role and register a new BloodSync account.'
    : 'Choose a role tab or click a demo account below.';
  document.title = isSignup ? 'BloodSync — Sign Up' : 'BloodSync — Login';

  syncSignupRoleFields();
}

function selectRoleTab(role) {
  selectedRole = role;
  roleTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.role === role));
  syncSignupRoleFields();

  if (authMode === 'login') {
    const match = demoAccounts.find((acc) => acc.role === role);
    if (match) {
      emailInput.value = match.email;
      passwordInput.value = match.password;
    }
  }
}

roleTabs.forEach((btn) => {
  btn.addEventListener('click', () => selectRoleTab(btn.dataset.role));
});

modeTabs.forEach((btn) => {
  btn.addEventListener('click', () => setAuthMode(btn.dataset.mode));
});

document.getElementById('switchToLoginBtn').addEventListener('click', () => setAuthMode('login'));

async function submitLogin(email, password) {
  clearError();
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

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitLogin(emailInput.value, passwordInput.value);
});

signupForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();

  if (signupPasswordInput.value !== signupConfirmInput.value) {
    showError('Passwords do not match.');
    return;
  }

  try {
    const data = await apiFetch('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        name: signupNameInput.value,
        organization: signupOrgInput.value,
        email: signupEmailInput.value,
        password: signupPasswordInput.value,
        role: selectedRole,
      }),
    });
    localStorage.setItem('bloodsync_user', JSON.stringify(data.user));
    window.location.href = '../dashboard/dashboard.html';
  } catch (err) {
    showError(err.message || 'Sign up failed.');
  }
});

const EYE_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 7 10 7a21.8 21.8 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>`;

document.querySelectorAll('.pw-toggle').forEach((btn) => {
  const input = document.getElementById(btn.dataset.target);
  if (!input) return;
  btn.innerHTML = EYE_ICON_SVG;
  btn.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.innerHTML = showing ? EYE_ICON_SVG : EYE_OFF_ICON_SVG;
  });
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
        <span><span class="demo-role-tag">${escapeHtml(acc.role.toUpperCase())}</span>${escapeHtml(acc.name)}</span>
        <span style="color:var(--text-muted); font-weight:400; font-size:11px;">${escapeHtml(acc.email)}</span>
      </button>`
      )
      .join('');

    container.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => submitLogin(btn.dataset.email, btn.dataset.pass));
    });

    selectRoleTab(selectedRole);
  } catch {
    showError('Could not load demo accounts.');
  }
}

setAuthMode(authMode);
loadDemoAccounts();
