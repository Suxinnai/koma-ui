/** Attribute names map to the same public spacing tokens used by every component family. */
export const layoutGaps: Readonly<Record<string, string>> = {
  none: '0px',
  xs: 'var(--koma-space-1, 4px)',
  sm: 'var(--koma-space-2, 8px)',
  md: 'var(--koma-space-4, 16px)',
  lg: 'var(--koma-space-6, 24px)',
  xl: 'var(--koma-space-8, 32px)',
};
