import { initLayout, apiFetch, escapeHtml, showToast } from '../shared/layout.js';
import { BLOOD_GROUPS } from '../shared/validators.js';
import { getCompatibleDonorGroups, explainCompatibility } from './compatibility.js';

const user = initLayout('compatibility');

if (user && user.role === 'donor') {
  const link = document.getElementById('goToRequestsLink');
  if (link) link.style.display = 'none';
}

let selectedPatientGroup = 'A+';
let inventoryMap = {};

const btnGrid = document.getElementById('patientGroupButtons');
btnGrid.innerHTML = BLOOD_GROUPS.map(
  (g) => `<button type="button" class="group-pill-btn ${g === selectedPatientGroup ? 'active' : ''}" data-group="${g}">${g}</button>`
).join('');

btnGrid.querySelectorAll('.group-pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedPatientGroup = btn.dataset.group;
    btnGrid.querySelectorAll('.group-pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderCompatibilityResults();
  });
});

async function loadInventoryCounts() {
  try {
    const data = await apiFetch('/api/inventory');
    inventoryMap = Object.fromEntries(data.summary.map((s) => [s.bloodGroup, s.availableUnits]));
    renderCompatibilityResults();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderCompatibilityResults() {
  document.getElementById('selectedPatientLabel').textContent = selectedPatientGroup;
  const compatible = getCompatibleDonorGroups(selectedPatientGroup);

  let totalUnits = 0;
  const rows = compatible.map((donorGroup, idx) => {
    const units = inventoryMap[donorGroup] ?? 0;
    totalUnits += units;
    const stockBadge =
      units > 0
        ? `<span class="badge badge-green">${units} unit(s)</span>`
        : `<span class="badge badge-red">0 units</span>`;

    return `
      <tr>
        <td>#${idx + 1} ${idx === 0 ? '<span class="badge badge-slate">Exact</span>' : ''}</td>
        <td><strong>${escapeHtml(donorGroup)}</strong></td>
        <td>${stockBadge}</td>
        <td style="color:var(--text-muted);">${escapeHtml(explainCompatibility(donorGroup, selectedPatientGroup))}</td>
      </tr>
    `;
  });

  document.getElementById('compatibilityTableBody').innerHTML = rows.join('');
  const totalBadge = document.getElementById('totalCompatibleStock');
  totalBadge.textContent = `${totalUnits} compatible unit(s) ready`;
  totalBadge.className = `badge ${totalUnits > 0 ? 'badge-green' : 'badge-red'}`;
}

loadInventoryCounts();
