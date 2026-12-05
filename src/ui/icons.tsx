const s = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;

export const IconAtom = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <circle cx="12" cy="12" r="2" fill="currentColor" />
    <ellipse cx="12" cy="12" rx="10" ry="4" />
    <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
    <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
  </svg>
);

export const IconRing = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="5" opacity="0.4" />
    <rect x="10" y="2" width="4" height="4" rx="1" fill="currentColor" />
    <rect x="18" y="10" width="4" height="4" rx="1" />
    <rect x="2" y="10" width="4" height="4" rx="1" />
    <rect x="10" y="18" width="4" height="4" rx="1" />
  </svg>
);

export const IconFlask = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21.5h11.6a2 2 0 0 0 1.7-3L14 9V3" />
    <path d="M7 15h10" opacity="0.6" />
    <circle cx="10" cy="18" r="1" fill="currentColor" />
    <circle cx="14" cy="17" r="0.8" fill="currentColor" />
  </svg>
);

export const IconTable = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <rect x="2" y="4" width="4" height="4" rx="0.8" />
    <rect x="18" y="4" width="4" height="4" rx="0.8" />
    <rect x="2" y="10" width="4" height="4" rx="0.8" />
    <rect x="6" y="10" width="4" height="4" rx="0.8" fill="currentColor" />
    <rect x="14" y="10" width="4" height="4" rx="0.8" />
    <rect x="18" y="10" width="4" height="4" rx="0.8" />
    <rect x="4" y="17" width="16" height="3" rx="0.8" opacity="0.6" />
  </svg>
);

export const IconChart = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <path d="M3 21h18M3 21V3" opacity="0.5" />
    <path d="M6 18h3v-3h3v-3h3v-3h3v-3" />
    <circle cx="18" cy="6" r="1.6" fill="currentColor" />
  </svg>
);

export const IconStar = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <path d="M12 2.5l2.4 6.2 6.6.4-5.1 4.2 1.7 6.4L12 16.2l-5.6 3.5 1.7-6.4L3 9.1l6.6-.4z" />
    <circle cx="20" cy="20" r="1" fill="currentColor" />
    <circle cx="4" cy="20" r="0.7" fill="currentColor" />
  </svg>
);

export const IconGear = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);

export const IconBolt = ({ color = '#5a3a00' }: { color?: string }) => (
  <svg viewBox="0 0 24 24" fill={color} stroke="none">
    <path d="M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-6.5z" />
  </svg>
);

/** Three-colour quark triplet: the premium currency. */
export const IconQuark = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="1.2" />
    <circle cx="12" cy="6.5" r="3.6" fill="#ff5c8a" />
    <circle cx="7.2" cy="15" r="3.6" fill="#7cf2c8" />
    <circle cx="16.8" cy="15" r="3.6" fill="#5c9cff" />
  </svg>
);

export const IconData = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#c77dff" stroke-width="2" stroke-linecap="round">
    <path d="M3 17l5-6 4 3 7-9" />
    <circle cx="19" cy="5" r="1.6" fill="#c77dff" />
  </svg>
);

export const IconDust = () => (
  <svg viewBox="0 0 24 24" fill="#ffe8a3">
    <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z" />
    <circle cx="19" cy="19" r="1.5" />
    <circle cx="5" cy="18" r="1" />
  </svg>
);

export const IconTrophy = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" fill-opacity="0.25" />
    <path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3M8.5 20.5h7M9.5 17.5h5" />
  </svg>
);

export const IconLock = () => (
  <svg viewBox="0 0 24 24" {...s}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" fill-opacity="0.18" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    <circle cx="12" cy="15.5" r="1.3" fill="currentColor" />
  </svg>
);
