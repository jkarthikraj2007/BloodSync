import { initLayout, apiFetch, escapeHtml, showToast } from '../shared/layout.js';

initLayout('dashboard');

async function loadDashboard() {
  try {
    const data = await apiFetch('/api/dashboard/summary');
    const { stats, stockByGroup, recentActivity } = data;

    document.getElementById('statTotalUnits').textContent = stats.totalUnits;
    document.getElementById('statPendingRequests').textContent = stats.pendingRequests;
    document.getElementById('statEligibleDonors').textContent = stats.eligibleDonors;
    document.getElementById('statExpiringSoon').textContent = stats.expiringSoon;

    if (stats.expiredUnitsFlagged > 0) {
      const notice = document.getElementById('expiredNotice');
      notice.style.display = 'block';
      notice.innerHTML = `<strong>Attention:</strong> ${stats.expiredUnitsFlagged} expired blood bag(s) are still marked Available in cold storage. <a href="../inventory/inventory.html" style="color:inherit; font-weight:700;">Review &amp; discard in Blood Inventory &rarr;</a>`;
    }

    renderBarChart(stockByGroup);
    renderActivityList(recentActivity);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderBarChart(stockByGroup) {
  const maxUnits = Math.max(6, ...stockByGroup.map((item) => item.units));
  const chart = document.getElementById('stockBarChart');

  chart.innerHTML = stockByGroup
    .map((item) => {
      const heightPct = Math.round((item.units / maxUnits) * 100);
      const statusClass = item.units <= 1 ? '' : item.units <= 2 ? 'low' : 'healthy';
      return `
        <div class="bar-col">
          <span class="bar-count">${item.units}</span>
          <div class="bar-fill ${statusClass}" style="height:${Math.max(4, heightPct)}%;" title="${item.bloodGroup}: ${item.units} units"></div>
          <span class="bar-label">${escapeHtml(item.bloodGroup)}</span>
        </div>
      `;
    })
    .join('');
}

function renderActivityList(logs) {
  const container = document.getElementById('recentActivityList');
  if (!logs.length) {
    container.innerHTML = '<p class="page-subtitle">No activity recorded yet.</p>';
    return;
  }

  container.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:10px;">
      ${logs
        .map(
          (log) => `
        <div style="padding-bottom:10px; border-bottom:1px solid var(--border); font-size:0.86rem;">
          <div style="display:flex; justify-content:space-between; gap:8px;">
            <strong>${escapeHtml(log.action)}</strong>
            <span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(log.created_at)}</span>
          </div>
          <div style="color:var(--text-muted); margin-top:2px;">${escapeHtml(log.details)}</div>
          <div style="font-size:0.76rem; color:#64748b; margin-top:2px;">By ${escapeHtml(log.actor_name)} (${escapeHtml(log.actor_role)})</div>
        </div>`
        )
        .join('')}
    </div>
  `;
}

loadDashboard();
