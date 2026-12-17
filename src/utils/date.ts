import { RepeatRule } from '../types/models';

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function toLocalDateString(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toLocalTimeString(date: Date = new Date()): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function toLocalDateTimeString(date: Date = new Date()): string {
  return `${toLocalDateString(date)}T${toLocalTimeString(date)}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function parseLocalDateTime(dateTimeStr: string): Date {
  const [datePart, timePart = '09:00'] = dateTimeStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return toLocalDateString(d);
}

export function computeNextDueDate(
  currentDateStr: string | null,
  rule: RepeatRule,
  interval = 1
): string | null {
  if (rule === 'none') return null;
  const baseStr = currentDateStr ?? toLocalDateString();
  const base = parseLocalDate(baseStr);
  const step = Math.max(1, interval);

  switch (rule) {
    case 'daily':
      base.setDate(base.getDate() + step);
      return toLocalDateString(base);
    case 'weekdays': {
      base.setDate(base.getDate() + 1);
      while (base.getDay() === 0 || base.getDay() === 6) {
        base.setDate(base.getDate() + 1);
      }
      return toLocalDateString(base);
    }
    case 'weekly':
      base.setDate(base.getDate() + 7 * step);
      return toLocalDateString(base);
    case 'monthly': {
      const targetDay = base.getDate();
      base.setDate(1);
      base.setMonth(base.getMonth() + step);
      const daysInTargetMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
      base.setDate(Math.min(targetDay, daysInTargetMonth));
      return toLocalDateString(base);
    }
    default:
      return null;
  }
}

export function formatDisplayDate(dateStr: string | null): string {
  if (!dateStr) return 'No date';
  const today = toLocalDateString();
  const tomorrow = addDaysToDateString(today, 1);
  const yesterday = addDaysToDateString(today, -1);

  if (dateStr === today) return 'Today';
  if (dateStr === tomorrow) return 'Tomorrow';
  if (dateStr === yesterday) return 'Yesterday';

  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDisplayTime(timeStr: string | null): string {
  if (!timeStr) return '';
  const [hhRaw, mmRaw] = timeStr.split(':').map(Number);
  const hh = hhRaw ?? 0;
  const mm = mmRaw ?? 0;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${pad2(mm)} ${suffix}`;
}

export function formatReminderLabel(remindAt: string): string {
  const [datePart, timePart] = remindAt.split('T');
  return `${formatDisplayDate(datePart)}, ${formatDisplayTime(timePart)}`;
}

export function isOverdueDate(dateStr: string | null, todayStr: string = toLocalDateString()): boolean {
  if (!dateStr) return false;
  return dateStr < todayStr;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatHeaderToday(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}
