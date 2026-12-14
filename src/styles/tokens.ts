/**
 * Enterprise Admin Dashboard Design Tokens
 * Single source of truth for typography scale, spacing system, radii, shadows, and brand identity.
 */

export const TYPOGRAPHY_SCALE = {
  display: { size: '1.875rem', lineHeight: '2.25rem', weight: 700, tracking: '-0.025em' },
  h1: { size: '1.5rem', lineHeight: '2rem', weight: 700, tracking: '-0.02em' },
  h2: { size: '1.125rem', lineHeight: '1.625rem', weight: 600, tracking: '-0.015em' },
  h3: { size: '0.9375rem', lineHeight: '1.375rem', weight: 600, tracking: '-0.01em' },
  body: { size: '0.875rem', lineHeight: '1.375rem', weight: 400, tracking: '0em' },
  bodySm: { size: '0.8125rem', lineHeight: '1.25rem', weight: 400, tracking: '0em' },
  caption: { size: '0.75rem', lineHeight: '1rem', weight: 500, tracking: '0.01em' },
  overline: { size: '0.6875rem', lineHeight: '1rem', weight: 600, tracking: '0.06em' },
} as const;

export const SPACING_SYSTEM = {
  xs: '0.25rem', // 4px
  sm: '0.5rem', // 8px
  md: '0.75rem', // 12px
  lg: '1rem', // 16px
  xl: '1.5rem', // 24px
  '2xl': '2rem', // 32px
  '3xl': '3rem', // 48px
} as const;

export const RADIUS_SCALE = {
  sm: '0.375rem', // 6px
  md: '0.5rem', // 8px
  lg: '0.75rem', // 12px
  xl: '1rem', // 16px
  full: '9999px',
} as const;

export const BRAND_IDENTITY_TOKENS = {
  tbh: {
    label: 'TBH',
    family: 'Pink',
    accentHex: '#DB2777',
    softHex: '#FDF2F8',
  },
  bawaal: {
    label: 'The Bawaal Food',
    family: 'Yellow / Orange',
    accentHex: '#EA580C',
    softHex: '#FFFBEB',
  },
  'crave-it': {
    label: 'Crave It',
    family: 'Red / Pink',
    accentHex: '#E11D48',
    softHex: '#FFF1F2',
  },
} as const;
