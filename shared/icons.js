// Clean, reusable inline SVGs for the BloodSync brand logo, nav icons, bag gauges, and camp illustration

export const BLOODSYNC_LOGO_SVG = `
<svg width="28" height="28" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M20 3C20 3 7.5 16.4 7.5 25.2C7.5 32.1 13.1 37.5 20 37.5C26.9 37.5 32.5 32.1 32.5 25.2C32.5 16.4 20 3 20 3Z" fill="#dc2626"/>
  <path d="M11 25.5H15.5L17.8 20.5L21 29.5L23.5 23.2L25.2 25.5H29" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="29.2" cy="25.5" r="1.6" fill="#4ade80"/>
</svg>`;

export const NAV_ICONS = {
  dashboard: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`,
  inventory: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6v3l3 4v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9l3-4V3z"/><path d="M6 14h12"/></svg>`,
  requests: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="M9 15h6"/></svg>`,
  donors: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  camps: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18L12 4 3 20z"/><path d="M12 11v5"/><path d="M9.5 13.5h5"/></svg>`,
  compatibility: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5C12 2.5 6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11.5-6-11.5z"/><path d="M9.5 14.5l1.8 1.8 3.5-3.5"/></svg>`,
};

/**
 * Small clinical blood-bag fill level indicator SVG for inventory cards.
 */
export function bagLevelSvg(units, maxUnits = 6) {
  const ratio = Math.min(1, Math.max(0, units / maxUnits));
  const fillHeight = Math.round(ratio * 24);
  const fillY = 33 - fillHeight;
  const fillColor = units <= 1 ? '#dc2626' : units <= 2 ? '#d97706' : '#16a34a';

  return `
  <svg width="28" height="40" viewBox="0 0 28 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M11 2H17V6H11V2Z" fill="#cbd5e1"/>
    <rect x="4" y="6" width="20" height="30" rx="4" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
    <clipPath id="bagClip-${units}-${fillY}">
      <rect x="5" y="7" width="18" height="28" rx="3"/>
    </clipPath>
    <rect x="5" y="${fillY}" width="18" height="${fillHeight + 2}" fill="${fillColor}" opacity="0.88" clip-path="url(#bagClip-${units}-${fillY})"/>
    <line x1="8" y1="14" x2="12" y2="14" stroke="#64748b" stroke-width="1.2"/>
    <line x1="8" y1="20" x2="12" y2="20" stroke="#64748b" stroke-width="1.2"/>
    <line x1="8" y1="26" x2="12" y2="26" stroke="#64748b" stroke-width="1.2"/>
  </svg>`;
}

/**
 * Clean healthcare / blood donation camp illustration for login and camps screens.
 */
export const CAMP_ILLUSTRATION_SVG = `
<svg viewBox="0 0 260 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="clinical-illustration" aria-hidden="true">
  <rect x="10" y="18" width="240" height="128" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
  <rect x="24" y="34" width="84" height="96" rx="8" fill="#fef2f2" stroke="#fecaca"/>
  <path d="M66 50C66 50 48 69 48 82C48 92 56 100 66 100C76 100 84 92 84 82C84 69 66 50 66 50Z" fill="#dc2626"/>
  <path d="M56 82H62L64.5 76L68 88L70.5 80L72.5 82H77" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="44" y="110" width="44" height="8" rx="4" fill="#fca5a5"/>
  <rect x="122" y="38" width="112" height="44" rx="6" fill="#f8fafc" stroke="#e2e8f0"/>
  <rect x="132" y="49" width="22" height="22" rx="4" fill="#dcfce7"/>
  <path d="M143 54V66M137 60H149" stroke="#16a34a" stroke-width="2.5" stroke-linecap="round"/>
  <rect x="163" y="51" width="58" height="7" rx="3.5" fill="#334155"/>
  <rect x="163" y="63" width="40" height="6" rx="3" fill="#94a3b8"/>
  <rect x="122" y="92" width="112" height="38" rx="6" fill="#f8fafc" stroke="#e2e8f0"/>
  <path d="M134 114H150L155 103L161 121L167 108L172 114H220" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
