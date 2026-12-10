import { initLayout, apiFetch, escapeHtml, showToast } from '../shared/layout.js';
import { BLOOD_GROUPS } from '../shared/validators.js';

const user = initLayout('requests');

const bloodSelect = document.getElementById('patientBloodGroup');
bloodSelect.innerHTML = BLOOD_GROUPS.map((g) => `<option value="${g}">${g}</option>`).join('');

if (user && user.role === 'hospital') {
  document.getElementById('hospitalName').value = user.organization || '';
}

if (user && user.role === 'donor') {
  const btn = document.getElementById('submitReqBtn');
  btn.disabled = true;
  btn.textContent = 'Hospital / Staff Only';
}

function urgencyBadge(urgency) {
  if (urgency === 'Emergency') return '<span class="badge badge-red">Emergency</span>';
  if (urgency === 'Urgent') return '<span class="badge badge-amber">Urgent</span>';
  return '<span class="badge badge-slate">Normal</span>';
}

async function loadRequests() {
  try {
    const data = await apiFetch('/api/requests');
    const pending = data.requests.filter((r) => r.status === 'Pending');
    const past = data.requests.filter((r) => r.status !== 'Pending');

    document.getElementById('pendingBadge').textContent = `${pending.length} Pending`;
    renderPendingQueue(pending);
    renderHistory(past);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderPendingQueue(pending) {
  const container = document.getElementById('pendingQueue');
  if (!pending.length) {
    container.innerHTML = '<p class="page-subtitle">No pending hospital requests right now.</p>';
    return;
  }

  const isStaff = user?.role === 'staff';

  container.innerHTML = pending
    .map((req) => {
      const compatibleSummary = req.compatibleGroups
        .filter((c) => c.availableUnits > 0)
        .map((c) => `${c.group}: ${c.availableUnits}`)
        .join(' | ');

      const optionsHtml = [
        `<option value="AUTO">Auto-Match FIFO (${req.totalCompatibleUnits} compatible ready)</option>`,
        ...req.compatibleGroups.map(
          (c) => `<option value="${c.group}" ${c.availableUnits < req.units_requested ? 'disabled' : ''}>Issue ${c.group} (${c.availableUnits} available)</option>`
        ),
      ].join('');

      return `
        <div class="req-card">
          <div class="req-head">
            <div>
              <strong>${escapeHtml(req.request_code)}</strong> — ${escapeHtml(req.hospital_name)}
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              ${urgencyBadge(req.urgency)}
              <span class="badge badge-red">${escapeHtml(req.patient_blood_group)} &times; ${req.units_requested}</span>
            </div>
          </div>
          <div style="font-size:0.86rem; color:var(--text-muted);">
            Patient: <strong>${escapeHtml(req.patient_name)}</strong> &bull;
            Compatible Stock: <strong>${escapeHtml(compatibleSummary || 'None available')}</strong>
          </div>
          ${
            isStaff
              ? `<div class="req-actions">
                  <select class="donor-choice" id="choice-${req.id}">${optionsHtml}</select>
                  <button type="button" class="btn btn-success btn-sm issue-btn" data-id="${req.id}" ${req.totalCompatibleUnits < req.units_requested ? 'disabled' : ''}>
                    Approve &amp; Issue FIFO
                  </button>
                  <button type="button" class="btn btn-sm reject-btn" data-id="${req.id}">Reject</button>
                </div>`
              : `<div style="margin-top:8px; font-size:0.8rem; color:var(--text-muted);">Awaiting Blood Bank Staff cross-match &amp; FIFO issue.</div>`
          }
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.issue-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const reqId = btn.dataset.id;
      const preferredDonorGroup = document.getElementById(`choice-${reqId}`).value;
      try {
        const res = await apiFetch(`/api/requests/${reqId}/issue`, {
          method: 'POST',
          body: JSON.stringify({ preferredDonorGroup }),
        });
        showToast(`Issued ${res.issuedBags}`);
        loadRequests();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('.reject-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/requests/${btn.dataset.id}/reject`, { method: 'PATCH' });
        showToast('Request marked as rejected.');
        loadRequests();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderHistory(past) {
  const tbody = document.getElementById('historyTableBody');
  if (!past.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No resolved requests yet.</td></tr>';
    return;
  }

  tbody.innerHTML = past
    .map((req) => {
      const statusBadge =
        req.status === 'Issued'
          ? '<span class="badge badge-green">Issued</span>'
          : '<span class="badge badge-slate">Rejected</span>';
      return `
        <tr>
          <td><strong>${escapeHtml(req.request_code)}</strong></td>
          <td>${escapeHtml(req.hospital_name)}<br><small style="color:var(--text-muted);">${escapeHtml(req.patient_name)}</small></td>
          <td><span class="badge badge-slate">${escapeHtml(req.patient_blood_group)} &times; ${req.units_requested}</span></td>
          <td>${statusBadge}</td>
          <td style="font-size:0.82rem;">${escapeHtml(req.issued_bag_codes || '—')}</td>
        </tr>
      `;
    })
    .join('');
}

document.getElementById('newRequestForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const payload = {
      hospitalName: document.getElementById('hospitalName').value,
      patientName: document.getElementById('patientName').value,
      patientBloodGroup: bloodSelect.value,
      unitsRequested: Number(document.getElementById('unitsRequested').value),
      urgency: document.getElementById('urgency').value,
    };
    const res = await apiFetch('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    showToast(`Submitted ${res.requestCode}.`);
    document.getElementById('patientName').value = '';
    loadRequests();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

loadRequests();
