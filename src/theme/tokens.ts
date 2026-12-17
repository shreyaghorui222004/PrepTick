import { Priority } from '../types/models';

export const ACCENT_PRESETS = [
  { name: 'Indigo', value: '#6366F1' },
  { name: 'Ocean', value: '#0EA5E9' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Amber', value: '#F59E0B' },
  { name: 'Rose', value: '#F43F5E' },
];

export const LIST_COLOR_PALETTE = [
  '#6366F1',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#F43F5E',
  '#8B5CF6',
  '#EC4899',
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
    background: '#0B1120',
    surface: '#131C31',
    surfaceAlt: '#1E293B',
    border: '#26344D',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    primary: '#6366F1',
    primaryText: '#A5B4FC',
    primarySoft: '#1E2448',
    success: '#10B981',
    successSoft: '#064E3B',
    warning: '#F59E0B',
    warningSoft: '#451A03',
    danger: '#F87171',
    dangerSoft: '#450A0A',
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
  0: { label: 'None', color: '#64748B', softBg: '#1E293B', shortLabel: 'None' },
  1: { label: 'Low', color: '#38BDF8', softBg: '#0C4A6E', shortLabel: 'Low' },
  2: { label: 'Medium', color: '#FBBF24', softBg: '#451A03', shortLabel: 'Med' },
  3: { label: 'High', color: '#F87171', softBg: '#450A0A', shortLabel: 'High' },
};
