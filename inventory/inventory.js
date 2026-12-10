import { initLayout, apiFetch, escapeHtml, showToast } from '../shared/layout.js';
import { bagLevelSvg } from '../shared/icons.js';
import { BLOOD_GROUPS, todayISO, addDaysISO, DEFAULT_BAG_SHELF_LIFE_DAYS } from '../shared/validators.js';

const user = initLayout('inventory');

const filterGroup = document.getElementById('filterGroup');
const filterStatus = document.getElementById('filterStatus');
const addBagModal = document.getElementById('addBagModal');
const openAddBagBtn = document.getElementById('openAddBagBtn');
const bagGroupSelect = document.getElementById('bagGroup');

for (const g of BLOOD_GROUPS) {
  filterGroup.insertAdjacentHTML('beforeend', `<option value="${g}">${g}</option>`);
  bagGroupSelect.insertAdjacentHTML('beforeend', `<option value="${g}">${g}</option>`);
}

if (user && user.role !== 'staff') {
  openAddBagBtn.disabled = true;
  openAddBagBtn.title = 'Only Blood Bank Staff can add bags';
}

function setDefaultBagDates() {
  const today = todayISO();
  document.getElementById('bagCollected').value = today;
  document.getElementById('bagExpiry').value = addDaysISO(DEFAULT_BAG_SHELF_LIFE_DAYS, today);
}

document.getElementById('bagCollected').addEventListener('change', (e) => {
  if (e.target.value) {
    document.getElementById('bagExpiry').value = addDaysISO(DEFAULT_BAG_SHELF_LIFE_DAYS, e.target.value);
  }
});

openAddBagBtn.addEventListener('click', () => {
  setDefaultBagDates();
  addBagModal.classList.add('open');
});

function closeModal() {
  addBagModal.classList.remove('open');
}

document.getElementById('closeAddBagBtn').addEventListener('click', closeModal);
document.getElementById('cancelBagBtn').addEventListener('click', closeModal);

async function loadInventory() {
  try {
    const params = new URLSearchParams({
      bloodGroup: filterGroup.value,
      status: filterStatus.value,
    });
    const data = await apiFetch(`/api/inventory?${params.toString()}`);
    renderGroupCards(data.summary);
    renderBagsTable(data.bags);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderGroupCards(summary) {
  const grid = document.getElementById('groupCardsGrid');
  grid.innerHTML = summary
    .map((item) => {
      let tag = '<span class="badge badge-green">Healthy Stock</span>';
      if (item.availableUnits <= 1) tag = '<span class="badge badge-red">Critical Low</span>';
      else if (item.lowStock) tag = '<span class="badge badge-amber">Low Stock</span>';

      const soonNote =
        item.expiringSoonUnits > 0
          ? `<div style="font-size:0.76rem; color:var(--amber); margin-top:4px;">${item.expiringSoonUnits} expiring soon</div>`
          : '';

      return `
        <div class="card group-card" data-group="${item.bloodGroup}" title="Click to filter ${item.bloodGroup} bags">
          <div>
            <div class="group-code">${escapeHtml(item.bloodGroup)}</div>
            <div class="group-units"><strong>${item.availableUnits}</strong> usable unit(s)</div>
            <div style="margin-top:6px;">${tag}</div>
            ${soonNote}
          </div>
          <div>${bagLevelSvg(item.availableUnits)}</div>
        </div>
      `;
    })
    .join('');

  grid.querySelectorAll('.group-card').forEach((card) => {
    card.addEventListener('click', () => {
      filterGroup.value = card.dataset.group;
      loadInventory();
    });
  });
}

function renderStatusBadge(status, daysLeft) {
  if (status === 'Expired') return `<span class="badge badge-red">Expired (${Math.abs(daysLeft)}d ago)</span>`;
  if (status === 'Expiring Soon') return `<span class="badge badge-amber">Expiring (${daysLeft}d)</span>`;
  if (status === 'Available') return `<span class="badge badge-green">Available (${daysLeft}d)</span>`;
  return `<span class="badge badge-slate">${escapeHtml(status)}</span>`;
}

function renderBagsTable(bags) {
  const tbody = document.getElementById('bagsTableBody');
  if (!bags.length) {
    tbody.innerHTML = '<tr><td colspan="8" style="color:var(--text-muted); text-align:center;">No blood bags match the current filter.</td></tr>';
    return;
  }

  tbody.innerHTML = bags
    .map((bag) => {
      const source = bag.camp_title || bag.donor_name || 'Direct Bank Intake';
      const canDiscard = user?.role === 'staff' && bag.status === 'Available';
      return `
        <tr>
          <td><strong>${escapeHtml(bag.bag_code)}</strong></td>
          <td><span class="badge badge-slate">${escapeHtml(bag.blood_group)}</span></td>
          <td>${bag.volume_ml} ml</td>
          <td>${escapeHtml(bag.collection_date)}</td>
          <td>${escapeHtml(bag.expiry_date)}</td>
          <td>${renderStatusBadge(bag.computedStatus, bag.daysLeft)}</td>
          <td style="color:var(--text-muted);">${escapeHtml(source)}</td>
          <td>
            ${
              canDiscard
                ? `<button type="button" class="btn btn-sm discard-btn" data-id="${bag.id}" data-code="${escapeHtml(bag.bag_code)}">Discard</button>`
                : '—'
            }
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('.discard-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/inventory/bags/${btn.dataset.id}/discard`, { method: 'PATCH' });
        showToast(`Discarded ${btn.dataset.code} from usable stock.`);
        loadInventory();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

document.getElementById('addBagForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const payload = {
      bloodGroup: bagGroupSelect.value,
      volumeMl: Number(document.getElementById('bagVolume').value),
      collectionDate: document.getElementById('bagCollected').value,
      expiryDate: document.getElementById('bagExpiry').value,
      bagCode: document.getElementById('bagCode').value,
    };
    const res = await apiFetch('/api/inventory/bags', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    showToast(`Added ${res.bagCode} (${payload.bloodGroup}) to inventory.`);
    document.getElementById('bagCode').value = '';
    closeModal();
    loadInventory();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

filterGroup.addEventListener('change', loadInventory);
filterStatus.addEventListener('change', loadInventory);

loadInventory();
