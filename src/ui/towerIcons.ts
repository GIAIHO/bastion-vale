import type { TowerType } from '../types/game';

export const TOWER_ICONS: Record<TowerType, string> = {
  archer: `<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
    <circle cx="18" cy="18" r="14" fill="#b7ad98" stroke="#2c2a25" stroke-width="2"/>
    <circle cx="18" cy="18" r="9.5" fill="#7c5634"/>
    <path d="M13 11 Q24 18 13 25" fill="none" stroke="#f0d9ab" stroke-width="2.6" stroke-linecap="round"/>
    <line x1="11" y1="18" x2="26" y2="18" stroke="#241b14" stroke-width="2.4" stroke-linecap="round"/>
    <polygon points="29,18 23,14.8 23,21.2" fill="#f7f0df"/>
  </svg>`,
  mortar: `<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
    <circle cx="18" cy="18" r="14" fill="#b7ad98" stroke="#2c2a25" stroke-width="2"/>
    <circle cx="18" cy="18" r="10" fill="#5a5049"/>
    <rect x="11" y="13.5" width="17" height="9" rx="3" fill="#3a3532" stroke="#1e1c1a" stroke-width="1.6"/>
    <rect x="20" y="13.5" width="3.8" height="9" fill="#d9a441"/>
  </svg>`,
  frost: `<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
    <circle cx="18" cy="18" r="14" fill="#b7ad98" stroke="#2c2a25" stroke-width="2"/>
    <circle cx="18" cy="18" r="10" fill="#2f5261"/>
    <polygon points="18,6 26,18 18,28 10,18" fill="#7fd8f0" stroke="#1c4454" stroke-width="1.8"/>
    <polygon points="18,10 22,17 18,22 14,17" fill="#e1f9ff"/>
  </svg>`,
  storm: `<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
    <circle cx="18" cy="18" r="14" fill="#b7ad98" stroke="#2c2a25" stroke-width="2"/>
    <circle cx="18" cy="18" r="10" fill="#4b3c2c"/>
    <circle cx="18" cy="18" r="8" fill="none" stroke="#c87d35" stroke-width="2.2"/>
    <circle cx="18" cy="17" r="5.5" fill="#f5cc58" stroke="#2c2317" stroke-width="1.5"/>
    <circle cx="16.5" cy="15.5" r="2.2" fill="#fff9da"/>
  </svg>`,
};
