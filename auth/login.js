import { BLOODSYNC_LOGO_SVG, CAMP_ILLUSTRATION_SVG } from '../shared/icons.js';
import { apiFetch, getHomeRouteForRole, renderFooterOnly, startLiveClock, escapeHtml } from '../shared/layout.js';

document.getElementById('brandHeader').innerHTML = `
  ${BLOODSYNC_LOGO_SVG}
  <span>Blood<span class="sync">Sync</span></span>
`;
document.getElementById('loginIllustration').innerHTML = CAMP_ILLUSTRATION_SVG;
renderFooterOnly();
startLiveClock('liveClock');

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
    window.location.href = getHomeRouteForRole(data.user.role);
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
    window.location.href = getHomeRouteForRole(data.user.role);
  } catch (err) {
    showError(err.message || 'Sign up failed.');
  }
});

document.querySelectorAll('.pw-checkbox').forEach((checkbox) => {
  const targets = (checkbox.dataset.targets || '')
    .split(',')
    .map((id) => document.getElementById(id.trim()))
    .filter(Boolean);
  checkbox.addEventListener('change', () => {
    targets.forEach((input) => {
      input.type = checkbox.checked ? 'text' : 'password';
    });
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
        <span><span class="badge badge-slate" style="margin-right:6px;">${escapeHtml(acc.role.toUpperCase())}</span>${escapeHtml(acc.name)}</span>
        <span style="color:var(--text-muted); font-weight:400;">${escapeHtml(acc.email)}</span>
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
