// Tiny inline icons so status is never shown by colour alone.
const base = {
  width: '1em',
  height: '1em',
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
  style: { display: 'inline-block', flex: 'none', verticalAlign: '-0.125em' },
};

export const IconFresh = () => (
  <svg {...base}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M5.2 8.3l1.9 1.9 3.8-4" />
  </svg>
);

export const IconSoon = () => (
  <svg {...base}>
    <path d="M4.5 2h7M4.5 14h7M5 2c0 3 6 3.5 6 6s-6 3-6 6M11 2c0 3-6 3.5-6 6s6 3 6 6" />
  </svg>
);

export const IconExpired = () => (
  <svg {...base}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" />
  </svg>
);

export const IconEaten = () => (
  <svg {...base}>
    <path d="M5 2v5a2 2 0 0 0 2 2v5M9 2v5a2 2 0 0 1-2 2M11.5 2c-1 1.5-1 4 0 5.5V14" />
  </svg>
);

export const IconWasted = () => (
  <svg {...base}>
    <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9" />
  </svg>
);

export const IconShare = () => (
  <svg {...base}>
    <path d="M8 2.5v8M5 5.5l3-3 3 3M3.5 9.5v4h9v-4" />
  </svg>
);
