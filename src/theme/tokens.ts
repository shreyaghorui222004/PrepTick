import { Priority } from '../types/models';

export const ACCENT_PRESETS = [
  { name: 'Emerald Green', value: '#34D399' },
  { name: 'Calm Teal', value: '#2DD4BF' },
  { name: 'Ocean', value: '#38BDF8' },
  { name: 'Lavender', value: '#818CF8' },
  { name: 'Rose', value: '#F43F5E' },
];

export const LIST_COLOR_PALETTE = [
  '#34D399',
  '#2DD4BF',
  '#38BDF8',
  '#818CF8',
  '#10B981',
  '#EC4899',
  '#E5484D',
  '#64748B',
];

export const LIST_ICON_OPTIONS = [
  'code-slash-outline',
  'server-outline',
  'calculator-outline',
  'briefcase-outline',
  'book-outline',
  'terminal-outline',
  'rocket-outline',
  'layers-outline',
];

export const theme = {
  colors: {
    // Smoked glass obsidian palette with calm Emerald Green (#34D399) accent
    background: '#0C0D11',
    surface: '#15161D',
    surfaceAlt: '#1F2029',
    border: '#282A35',
    glossBorder: 'rgba(255, 255, 255, 0.08)',
    textPrimary: '#F3F2EF',
    textSecondary: '#9A9CAB',
    textMuted: '#9A9CAB',
    primary: '#34D399',
    primaryText: '#34D399',
    onAccent: '#062318',
    primarySoft: '#12291C',
    done: '#34D399',
    missed: '#E5484D',
    success: '#34D399',
    successSoft: '#12291C',
    warning: '#38BDF8',
    warningSoft: '#152530',
    danger: '#E5484D',
    dangerSoft: '#2E1418',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
  },
  radius: {
    sm: 10,
    md: 10,
    lg: 16,
    full: 999,
  },
  typography: {
    title: 24,
    item: 16,
    body: 14,
    meta: 12,
  },
};

export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#062318';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.45 ? '#062318' : '#F3F2EF';
}

export const PRIORITY_META: Record<
  Priority,
  { label: string; color: string; softBg: string; shortLabel: string }
> = {
  0: { label: 'None', color: '#9A9CAB', softBg: '#1F2029', shortLabel: 'None' },
  1: { label: 'Low', color: '#38BDF8', softBg: '#152530', shortLabel: 'Low' },
  2: { label: 'Medium', color: '#34D399', softBg: '#12291C', shortLabel: 'Med' },
  3: { label: 'High', color: '#E5484D', softBg: '#2E1418', shortLabel: 'High' },
};
