import { initLayout, apiFetch, escapeHtml, showToast } from '../shared/layout.js';
import { BLOODSYNC_LOGO_SVG } from '../shared/icons.js';
import { BLOOD_GROUPS } from '../shared/validators.js';

initLayout('donors');

const donorBlood = document.getElementById('donorBlood');
const filterBloodGroup = document.getElementById('filterBloodGroup');
const filterEligibility = document.getElementById('filterEligibility');
const searchInput = document.getElementById('searchInput');
const passModal = document.getElementById('passModal');

for (const g of BLOOD_GROUPS) {
  donorBlood.insertAdjacentHTML('beforeend', `<option value="${g}">${g}</option>`);
  filterBloodGroup.insertAdjacentHTML('beforeend', `<option value="${g}">${g}</option>`);
}

let loadedDonors = [];

async function loadDonors() {
  try {
    const params = new URLSearchParams({
      search: searchInput.value,
      bloodGroup: filterBloodGroup.value,
      eligibility: filterEligibility.value,
    });
    const data = await apiFetch(`/api/donors?${params.toString()}`);
    loadedDonors = data.donors;
    document.getElementById('donorCountBadge').textContent = `${loadedDonors.length} donor(s)`;
    renderDonorsTable(loadedDonors);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderEligibilityBadge(elig) {
  if (elig.eligible) {
    return '<span class="badge badge-green">Eligible Now</span>';
  }
  return `<span class="badge badge-amber">Cooldown: ${elig.daysRemaining}d left</span>`;
}

function renderDonorsTable(donors) {
  const tbody = document.getElementById('donorsTableBody');
  if (!donors.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No matching donors found.</td></tr>';
    return;
  }

  tbody.innerHTML = donors
    .map(
      (d) => `
    <tr>
      <td>
        <strong>${escapeHtml(d.full_name)}</strong> (${d.age}y)<br>
        <small style="color:var(--text-muted);">${escapeHtml(d.city)} &bull; ${escapeHtml(d.phone)}</small>
      </td>
      <td><span class="badge badge-red">${escapeHtml(d.blood_group)}</span></td>
      <td>${escapeHtml(d.last_donation_date || 'First-time donor')}</td>
      <td>
        ${renderEligibilityBadge(d.eligibility)}
        ${
          !d.eligibility.eligible
            ? `<div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">Next: ${escapeHtml(d.eligibility.nextEligibleDate)}</div>`
            : ''
        }
      </td>
      <td>
        <button type="button" class="btn btn-sm view-pass-btn" data-id="${d.id}">View Pass</button>
      </td>
    </tr>`
    )
    .join('');

  tbody.querySelectorAll('.view-pass-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const donor = loadedDonors.find((item) => item.id === Number(btn.dataset.id));
      if (donor) openDonorPass(donor);
    });
  });
}

function openDonorPass(donor) {
  const passCode = `BS-DNR-${String(donor.id).padStart(4, '0')}`;
  document.getElementById('passContent').innerHTML = `
    <div class="pass-top">
      <div class="brand" style="font-size:1.05rem;">
        ${BLOODSYNC_LOGO_SVG}
        <span>Blood<span class="sync">Sync</span> Donor Pass</span>
      </div>
      <span class="badge badge-red" style="font-size:0.9rem;">${escapeHtml(donor.blood_group)}</span>
    </div>
    <div class="pass-grid">
      <div><small style="color:var(--text-muted);">Donor ID</small><br><strong>${passCode}</strong></div>
      <div><small style="color:var(--text-muted);">Full Name</small><br><strong>${escapeHtml(donor.full_name)}</strong></div>
      <div><small style="color:var(--text-muted);">Age / Phone</small><br>${donor.age} yrs &bull; ${escapeHtml(donor.phone)}</div>
      <div><small style="color:var(--text-muted);">City</small><br>${escapeHtml(donor.city)}</div>
      <div><small style="color:var(--text-muted);">Last Donation</small><br>${escapeHtml(donor.last_donation_date || 'None recorded')}</div>
      <div><small style="color:var(--text-muted);">90-Day Cooldown Status</small><br>${renderEligibilityBadge(donor.eligibility)}</div>
    </div>
    <div style="margin-top:12px; padding-top:10px; border-top:1px dashed #cbd5e1; font-size:0.78rem; color:var(--text-muted);">
      Present this pass at any BloodSync bank or partnered REVA donation camp. Mandatory 90-day interval applies between whole blood donations.
    </div>
  `;
  passModal.classList.add('open');
}

document.getElementById('closePassBtn').addEventListener('click', () => passModal.classList.remove('open'));
document.getElementById('printPassBtn').addEventListener('click', () => window.print());

document.getElementById('donorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/api/donors', {
      method: 'POST',
      body: JSON.stringify({
        fullName: document.getElementById('donorName').value,
        bloodGroup: donorBlood.value,
        age: Number(document.getElementById('donorAge').value),
        phone: document.getElementById('donorPhone').value,
        city: document.getElementById('donorCity').value,
        email: document.getElementById('donorEmail').value,
        lastDonationDate: document.getElementById('donorLastDate').value || null,
      }),
    });
    showToast('Donor registered successfully.');
    e.target.reset();
    document.getElementById('donorAge').value = 22;
    loadDonors();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

searchInput.addEventListener('input', loadDonors);
filterBloodGroup.addEventListener('change', loadDonors);
filterEligibility.addEventListener('change', loadDonors);

loadDonors();
