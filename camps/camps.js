import { initLayout, apiFetch, escapeHtml, showToast } from '../shared/layout.js';
import { CAMP_ILLUSTRATION_SVG } from '../shared/icons.js';
import { BLOOD_GROUPS, todayISO } from '../shared/validators.js';

const user = initLayout('camps');
document.getElementById('campIllustration').innerHTML = CAMP_ILLUSTRATION_SVG;

const signupGroup = document.getElementById('signupGroup');
const collectGroup = document.getElementById('collectGroup');
for (const g of BLOOD_GROUPS) {
  signupGroup.insertAdjacentHTML('beforeend', `<option value="${g}">${g}</option>`);
  collectGroup.insertAdjacentHTML('beforeend', `<option value="${g}">${g}</option>`);
}

const openNewCampBtn = document.getElementById('openNewCampBtn');
if (user && user.role !== 'staff') {
  openNewCampBtn.style.display = 'none';
  document.getElementById('campBannerHeading').textContent = 'Donate at a Blood Drive Near You';
  document.getElementById('campBannerText').textContent =
    'Choose any upcoming or active camp below to register your donation slot. Carry your Donor Pass on camp day.';
}

document.querySelectorAll('.close-modal').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.target).classList.remove('open');
  });
});

openNewCampBtn.addEventListener('click', () => {
  document.getElementById('campDate').value = todayISO();
  document.getElementById('newCampModal').classList.add('open');
});

async function loadDonorsForDropdown() {
  try {
    const data = await apiFetch('/api/donors');
    const select = document.getElementById('collectDonorId');
    select.innerHTML = '<option value="">Walk-in / Anonymous Camp Unit</option>';
    for (const d of data.donors) {
      const label = d.eligibility.eligible
        ? `${d.full_name} (${d.blood_group}) — Eligible`
        : `${d.full_name} (${d.blood_group}) — Cooldown (${d.eligibility.daysRemaining}d left)`;
      select.insertAdjacentHTML('beforeend', `<option value="${d.id}">${escapeHtml(label)}</option>`);
    }
  } catch {
    // Non-blocking fallback
  }
}

async function loadCamps() {
  try {
    const data = await apiFetch('/api/camps');
    renderCamps(data.camps);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderCamps(camps) {
  const grid = document.getElementById('campsGrid');
  if (!camps.length) {
    grid.innerHTML = '<div class="card">No donation camps scheduled yet.</div>';
    return;
  }

  const isStaff = user?.role === 'staff';

  grid.innerHTML = camps
    .map((camp) => {
      const pct = Math.min(100, Math.round((camp.collected_units / camp.target_units) * 100));
      const statusBadge =
        camp.status === 'Active'
          ? '<span class="badge badge-green">Active Today</span>'
          : '<span class="badge badge-slate">' + escapeHtml(camp.status) + '</span>';

      const regsPreview = camp.registrations.slice(0, 4).map((r) => `${r.donor_name} (${r.blood_group})`).join(', ');

      return `
        <article class="card">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div>
              <h3 style="margin:0 0 4px; font-size:1.06rem;">${escapeHtml(camp.title)}</h3>
              <div style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(camp.organizer)}</div>
            </div>
            ${statusBadge}
          </div>

          <div style="margin:12px 0; font-size:0.87rem; color:var(--text);">
            <div><strong>Location:</strong> ${escapeHtml(camp.location)}</div>
            <div><strong>Date &amp; Time:</strong> ${escapeHtml(camp.camp_date)} &bull; ${escapeHtml(camp.start_time)} – ${escapeHtml(camp.end_time)}</div>
            <div><strong>Registered Donors:</strong> ${camp.registeredCount}</div>
          </div>

          <div>
            <div style="display:flex; justify-content:space-between; font-size:0.82rem; color:var(--text-muted);">
              <span>Collected Units</span>
              <strong>${camp.collected_units} / ${camp.target_units}</strong>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          </div>

          ${
            regsPreview
              ? `<div style="font-size:0.79rem; color:var(--text-muted); margin-top:8px;">Recent sign-ups: ${escapeHtml(regsPreview)}</div>`
              : ''
          }

          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px; padding-top:12px; border-top:1px solid var(--border);">
            <button type="button" class="btn btn-sm signup-btn" data-id="${camp.id}" data-title="${escapeHtml(camp.title)}">
              Donor Sign-Up
            </button>
            ${
              isStaff
                ? `<button type="button" class="btn btn-success btn-sm collect-btn" data-id="${camp.id}" data-title="${escapeHtml(camp.title)}">
                    + Log Collected Units
                  </button>`
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('.signup-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('signupCampId').value = btn.dataset.id;
      document.getElementById('signupCampName').textContent = btn.dataset.title;
      if (user?.role === 'donor') {
        document.getElementById('signupName').value = user.name;
      }
      document.getElementById('signupModal').classList.add('open');
    });
  });

  grid.querySelectorAll('.collect-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('collectCampId').value = btn.dataset.id;
      document.getElementById('collectCampName').textContent = btn.dataset.title;
      loadDonorsForDropdown();
      document.getElementById('collectModal').classList.add('open');
    });
  });
}

document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const campId = document.getElementById('signupCampId').value;
  try {
    await apiFetch(`/api/camps/${campId}/register`, {
      method: 'POST',
      body: JSON.stringify({
        donorName: document.getElementById('signupName').value,
        bloodGroup: signupGroup.value,
        phone: document.getElementById('signupPhone').value,
      }),
    });
    showToast('Donor registered for camp!');
    e.target.reset();
    document.getElementById('signupModal').classList.remove('open');
    loadCamps();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('collectForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const campId = document.getElementById('collectCampId').value;
  const donorIdVal = document.getElementById('collectDonorId').value;
  try {
    const res = await apiFetch(`/api/camps/${campId}/collect`, {
      method: 'POST',
      body: JSON.stringify({
        bloodGroup: collectGroup.value,
        unitsCount: Number(document.getElementById('collectUnits').value),
        donorId: donorIdVal ? Number(donorIdVal) : null,
      }),
    });
    showToast(`Added ${res.createdCodes.join(', ')} to Blood Inventory.`);
    document.getElementById('collectModal').classList.remove('open');
    loadCamps();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('newCampForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/api/camps', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('campTitle').value,
        organizer: document.getElementById('campOrganizer').value,
        location: document.getElementById('campLocation').value,
        campDate: document.getElementById('campDate').value,
        targetUnits: Number(document.getElementById('campTarget').value),
      }),
    });
    showToast('New donation camp scheduled.');
    e.target.reset();
    document.getElementById('newCampModal').classList.remove('open');
    loadCamps();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

loadCamps();
