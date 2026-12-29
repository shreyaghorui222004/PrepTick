import { Priority } from '../types/models';

export const ACCENT_PRESETS = [
  { name: 'Cozy Amber', value: '#EA8C3A' },
  { name: 'Lavender', value: '#818CF8' },
  { name: 'Indigo', value: '#6366F1' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Ocean', value: '#0EA5E9' },
  { name: 'Rose', value: '#F43F5E' },
];

export const LIST_COLOR_PALETTE = [
  '#EA8C3A',
  '#818CF8',
  '#10B981',
  '#0EA5E9',
  '#F59E0B',
  '#F43F5E',
  '#EC4899',
  '#717684',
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
    // Eye-comfortable neutral obsidian & smoked glass palette (no harsh blue cast)
    background: '#0C0D11',
    surface: '#15161D',
    surfaceAlt: '#1F2029',
    border: '#282A35',
    glossBorder: 'rgba(255, 255, 255, 0.10)',
    textPrimary: '#ECEEF3',
    textSecondary: '#9EA3B0',
    textMuted: '#686D7A',
    primary: '#EA8C3A',
    primaryText: '#FDBA74',
    primarySoft: '#2B1F16',
    success: '#22C55E',
    successSoft: '#12291C',
    warning: '#F59E0B',
    warningSoft: '#2D1D0D',
    danger: '#F87171',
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
    sm: 8,
    md: 12,
    lg: 16,
    full: 999,
  },
};

export const PRIORITY_META: Record<
  Priority,
  { label: string; color: string; softBg: string; shortLabel: string }
> = {
  0: { label: 'None', color: '#787D8A', softBg: '#1F2029', shortLabel: 'None' },
  1: { label: 'Low', color: '#38BDF8', softBg: '#152530', shortLabel: 'Low' },
  2: { label: 'Medium', color: '#FBBF24', softBg: '#2D1D0D', shortLabel: 'Med' },
  3: { label: 'High', color: '#F87171', softBg: '#2E1418', shortLabel: 'High' },
};
