import { initLayout, apiFetch, escapeHtml, showToast } from '../shared/layout.js';
import { BLOODSYNC_LOGO_SVG } from '../shared/icons.js';
import { BLOOD_GROUPS } from '../shared/validators.js';

const user = initLayout('donor-portal');

const bloodSelect = document.getElementById('bookingBloodGroup');
bloodSelect.innerHTML = BLOOD_GROUPS.map((g) => `<option value="${g}">${g}</option>`).join('');

let portalData = null;

async function loadDonorPortal() {
  if (!user) return;
  try {
    const params = new URLSearchParams({ email: user.email, name: user.name });
    portalData = await apiFetch(`/api/donors/me?${params.toString()}`);

    document.getElementById('donorWelcomeHeading').textContent = `Welcome, ${user.name} — Donor Portal`;
    renderProfile(portalData.donor);
    renderCampOptions(portalData.camps);
    renderRegistrations(portalData.myRegistrations);
    renderUpcomingCamps(portalData.camps);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderProfile(donor) {
  const badge = document.getElementById('myBloodGroupBadge');
  const details = document.getElementById('myProfileDetails');
  const banner = document.getElementById('eligibilityBanner');
  const bookBtn = document.getElementById('bookDonateBtn');

  if (!donor) {
    badge.textContent = 'N/A';
    details.innerHTML = `<p class="page-subtitle">No donor record linked yet for ${escapeHtml(user.email)}.</p>`;
    return;
  }

  badge.textContent = donor.blood_group;
  bloodSelect.value = donor.blood_group;
  document.getElementById('bookingPhone').value = donor.phone;

  const elig = donor.eligibility;
  banner.style.display = 'block';
  if (elig.eligible) {
    banner.className = 'alert alert-green';
    banner.innerHTML = `<strong>Eligible to Donate:</strong> You have cleared the 90-day recovery period and can book a donation slot.`;
    bookBtn.disabled = false;
  } else {
    banner.className = 'alert alert-amber';
    banner.innerHTML = `<strong>90-Day Cooldown Active:</strong> ${elig.daysRemaining} day(s) remaining before your next donation (Eligible from <strong>${escapeHtml(elig.nextEligibleDate)}</strong>).`;
    bookBtn.disabled = true;
    bookBtn.textContent = `Cooldown (${elig.daysRemaining}d left)`;
  }

  details.innerHTML = `
    <div><strong>Name:</strong> ${escapeHtml(donor.full_name)} (${donor.age} yrs)</div>
    <div><strong>City:</strong> ${escapeHtml(donor.city)}</div>
    <div><strong>Phone:</strong> ${escapeHtml(donor.phone)}</div>
    <div><strong>Last Donated:</strong> ${escapeHtml(donor.last_donation_date || 'No previous donation')}</div>
    <div style="margin-top:6px;">
      ${
        elig.eligible
          ? '<span class="badge badge-green">Eligible Now</span>'
          : `<span class="badge badge-amber">Cooldown: ${elig.daysRemaining}d left</span>`
      }
    </div>
  `;
}

function renderCampOptions(camps) {
  const select = document.getElementById('bookingCampSelect');
  if (!camps.length) {
    select.innerHTML = '<option value="">No upcoming camps available</option>';
    return;
  }
  select.innerHTML = camps
    .map((c) => `<option value="${c.id}">${escapeHtml(c.title)} (${escapeHtml(c.camp_date)})</option>`)
    .join('');
}

function renderRegistrations(regs) {
  document.getElementById('myRegCountBadge').textContent = `${regs.length} booking(s)`;
  const tbody = document.getElementById('myRegistrationsBody');
  if (!regs.length) {
    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:var(--text-muted);">You have not signed up for any camp yet.</td></tr>';
    return;
  }

  tbody.innerHTML = regs
    .map(
      (r) => `
    <tr>
      <td><strong>${escapeHtml(r.camp_title)}</strong></td>
      <td>${escapeHtml(r.camp_date)}<br><small style="color:var(--text-muted);">${escapeHtml(r.location)}</small></td>
      <td><span class="badge ${r.status === 'Donated' ? 'badge-green' : 'badge-slate'}">${escapeHtml(r.status)}</span></td>
    </tr>`
    )
    .join('');
}

function renderUpcomingCamps(camps) {
  const tbody = document.getElementById('upcomingCampsBody');
  if (!camps.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">No upcoming drives scheduled.</td></tr>';
    return;
  }

  tbody.innerHTML = camps
    .map(
      (c) => `
    <tr>
      <td><strong>${escapeHtml(c.title)}</strong><br><small style="color:var(--text-muted);">${escapeHtml(c.organizer)}</small></td>
      <td>${escapeHtml(c.camp_date)}</td>
      <td>${escapeHtml(c.location)}</td>
      <td>
        <button type="button" class="btn btn-sm quick-camp-btn" data-id="${c.id}">Select</button>
      </td>
    </tr>`
    )
    .join('');

  tbody.querySelectorAll('.quick-camp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('bookingCampSelect').value = btn.dataset.id;
      document.getElementById('bookingCampSelect').focus();
    });
  });
}

document.getElementById('donateBookingForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const campId = document.getElementById('bookingCampSelect').value;
  if (!campId) return;

  try {
    await apiFetch(`/api/camps/${campId}/register`, {
      method: 'POST',
      body: JSON.stringify({
        donorId: portalData?.donor?.id || null,
        donorName: portalData?.donor?.full_name || user.name,
        bloodGroup: bloodSelect.value,
        phone: document.getElementById('bookingPhone').value,
      }),
    });
    showToast('Donation slot booked successfully!');
    loadDonorPortal();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

const passModal = document.getElementById('myPassModal');
document.getElementById('openMyPassBtn').addEventListener('click', () => {
  const donor = portalData?.donor;
  if (!donor) {
    showToast('Donor profile not available.', 'error');
    return;
  }
  const passCode = `BS-DNR-${String(donor.id).padStart(4, '0')}`;
  const eligBadge = donor.eligibility.eligible
    ? '<span class="badge badge-green">Eligible Now</span>'
    : `<span class="badge badge-amber">Cooldown: ${donor.eligibility.daysRemaining}d left</span>`;

  document.getElementById('myPassContent').innerHTML = `
    <div class="pass-top">
      <div class="brand" style="font-size:14px;">
        ${BLOODSYNC_LOGO_SVG}
        <span>Blood<span class="sync">Sync</span> Donor Pass</span>
      </div>
      <span class="badge badge-red" style="font-size:13px;">${escapeHtml(donor.blood_group)}</span>
    </div>
    <div class="pass-grid">
      <div><small style="color:var(--text-muted);">Donor ID</small><br><strong>${passCode}</strong></div>
      <div><small style="color:var(--text-muted);">Full Name</small><br><strong>${escapeHtml(donor.full_name)}</strong></div>
      <div><small style="color:var(--text-muted);">Age / Phone</small><br>${donor.age} yrs &bull; ${escapeHtml(donor.phone)}</div>
      <div><small style="color:var(--text-muted);">City</small><br>${escapeHtml(donor.city)}</div>
      <div><small style="color:var(--text-muted);">Last Donation</small><br>${escapeHtml(donor.last_donation_date || 'None recorded')}</div>
      <div><small style="color:var(--text-muted);">90-Day Eligibility</small><br>${eligBadge}</div>
    </div>
  `;
  passModal.classList.add('open');
});

document.getElementById('closeMyPassBtn').addEventListener('click', () => passModal.classList.remove('open'));
document.getElementById('printMyPassBtn').addEventListener('click', () => window.print());

loadDonorPortal();
