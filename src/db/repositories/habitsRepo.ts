import { getDb } from '../client';
import { Habit } from '../../types/models';
import { generateId } from '../../utils/id';
import { addDaysToDateString, toLocalDateString } from '../../utils/date';
import {
  cancelScheduledNotification,
  scheduleHabitDailyNotification,
} from '../../services/notifications';

export interface HabitDayCell {
  dateStr: string;
  dayShort: string;
  dayNum: number;
  isToday: boolean;
  done: boolean;
}

export interface HabitWithStats extends Habit {
  currentStreak: number;
  bestStreak: number;
  weekDoneCount: number;
  doneToday: boolean;
  last7Days: HabitDayCell[];
}

interface HabitRow {
  id: string;
  title: string;
  color: string;
  icon: string;
  target_days_per_week: number;
  reminder_time: string | null;
  notification_id: string | null;
  is_archived: number;
  created_at: string;
}

interface HabitLogRow {
  habit_id: string;
  log_date: string;
  status: 'done' | 'skipped';
}

function getMondayOfCurrentWeek(todayStr: string): string {
  const [y, m, d] = todayStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMon);
  return toLocalDateString(dt);
}

function formatDayShort(dateStr: string): { dayShort: string; dayNum: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    dayShort: dt.toLocaleDateString('en-US', { weekday: 'narrow' }),
    dayNum: dt.getDate(),
  };
}

function computeStreaks(doneDatesSet: Set<string>, todayStr: string): {
  currentStreak: number;
  bestStreak: number;
} {
  let currentStreak = 0;
  let cursor = doneDatesSet.has(todayStr)
    ? todayStr
    : addDaysToDateString(todayStr, -1);

  while (doneDatesSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateString(cursor, -1);
  }

  const sorted = Array.from(doneDatesSet).sort();
  let bestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && addDaysToDateString(prev, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prev = d;
  }

  return { currentStreak, bestStreak };
}

export async function getAllHabitsWithStats(): Promise<HabitWithStats[]> {
  const db = await getDb();
  const [habitRows, logRows] = await Promise.all([
    db.getAllAsync<HabitRow>(
      `SELECT * FROM habits WHERE is_archived = 0 ORDER BY created_at ASC`
    ),
    db.getAllAsync<HabitLogRow>(
      `SELECT habit_id, log_date, status FROM habit_logs WHERE status = 'done'`
    ),
  ]);

  const logsByHabit = new Map<string, Set<string>>();
  for (const l of logRows) {
    const set = logsByHabit.get(l.habit_id) ?? new Set<string>();
    set.add(l.log_date);
    logsByHabit.set(l.habit_id, set);
  }

  const todayStr = toLocalDateString();
  const mondayStr = getMondayOfCurrentWeek(todayStr);
  const last7DateStrs: string[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    last7DateStrs.push(addDaysToDateString(todayStr, offset));
  }

  return habitRows.map((row) => {
    const doneSet = logsByHabit.get(row.id) ?? new Set<string>();
    const { currentStreak, bestStreak } = computeStreaks(doneSet, todayStr);

    let weekDoneCount = 0;
    for (const d of doneSet) {
      if (d >= mondayStr && d <= todayStr) {
        weekDoneCount += 1;
      }
    }

    const last7Days: HabitDayCell[] = last7DateStrs.map((dateStr) => {
      const { dayShort, dayNum } = formatDayShort(dateStr);
      return {
        dateStr,
        dayShort,
        dayNum,
        isToday: dateStr === todayStr,
        done: doneSet.has(dateStr),
      };
    });

    return {
      id: row.id,
      title: row.title,
      color: row.color,
      icon: row.icon,
      targetDaysPerWeek: row.target_days_per_week,
      reminderTime: row.reminder_time,
      notificationId: row.notification_id,
      isArchived: row.is_archived === 1,
      createdAt: row.created_at,
      currentStreak,
      bestStreak,
      weekDoneCount,
      doneToday: doneSet.has(todayStr),
      last7Days,
    };
  });
}

export async function toggleHabitLogForDate(
  habitId: string,
  dateStr: string
): Promise<boolean> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM habit_logs WHERE habit_id = ? AND log_date = ?`,
    [habitId, dateStr]
  );

  if (existing) {
    await db.runAsync(`DELETE FROM habit_logs WHERE id = ?`, [existing.id]);
    return false;
  }

  const id = generateId('hlog');
  await db.runAsync(
    `INSERT INTO habit_logs (id, habit_id, log_date, status, created_at)
     VALUES (?, ?, ?, 'done', ?)`,
    [id, habitId, dateStr, new Date().toISOString()]
  );
  return true;
}

export async function saveHabit(input: {
  id?: string;
  title: string;
  color: string;
  icon: string;
  targetDaysPerWeek: number;
  reminderTime: string | null;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('habit');
  const title = input.title.trim();
  const target = Math.min(7, Math.max(1, input.targetDaysPerWeek));

  if (input.id) {
    const existing = await db.getFirstAsync<{ notification_id: string | null }>(
      `SELECT notification_id FROM habits WHERE id = ?`,
      [id]
    );
    await cancelScheduledNotification(existing?.notification_id);
  }

  let notificationId: string | null = null;
  if (input.reminderTime) {
    notificationId = await scheduleHabitDailyNotification({
      habitId: id,
      title,
      timeStr: input.reminderTime,
    });
  }

  if (input.id) {
    await db.runAsync(
      `UPDATE habits
       SET title = ?, color = ?, icon = ?, target_days_per_week = ?,
           reminder_time = ?, notification_id = ?
       WHERE id = ?`,
      [title, input.color, input.icon, target, input.reminderTime, notificationId, id]
    );
  } else {
    await db.runAsync(
      `INSERT INTO habits (
        id, title, color, icon, target_days_per_week, reminder_time,
        notification_id, is_archived, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [id, title, input.color, input.icon, target, input.reminderTime, notificationId, now]
    );
  }

  return id;
}

export async function deleteHabit(id: string): Promise<void> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ notification_id: string | null }>(
    `SELECT notification_id FROM habits WHERE id = ?`,
    [id]
  );
  await cancelScheduledNotification(existing?.notification_id);
  await db.runAsync(`DELETE FROM habits WHERE id = ?`, [id]);
}

export const PREP_TRACKER_HABIT_ID = 'habit_prep_tracker';

/**
 * Returns the active placement prep year (Feb 1 – Jul 31).
 * From Aug–Dec, targets the upcoming Feb–Jul season (next year).
 */
export function getActivePrepSeasonYear(): number {
  const now = new Date();
  return now.getMonth() >= 7 ? now.getFullYear() + 1 : now.getFullYear();
}

async function ensurePrepTrackerHabitExists(): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR IGNORE INTO habits (
      id, title, color, icon, target_days_per_week, reminder_time,
      notification_id, is_archived, created_at
    ) VALUES (?, 'Placement Prep Tracker (Feb-Jul)', '#FACC15', 'calendar-outline', 7, NULL, NULL, 1, ?)`,
    [PREP_TRACKER_HABIT_ID, new Date().toISOString()]
  );
}

export async function getPrepSeasonDoneDates(year: number): Promise<string[]> {
  const db = await getDb();
  await ensurePrepTrackerHabitExists();
  const rows = await db.getAllAsync<{ log_date: string }>(
    `SELECT log_date FROM habit_logs
     WHERE habit_id = ? AND status = 'done' AND log_date LIKE ?
     ORDER BY log_date ASC`,
    [PREP_TRACKER_HABIT_ID, `${year}-%`]
  );
  return rows.map((r) => r.log_date);
}

export async function togglePrepSeasonDate(dateStr: string): Promise<boolean> {
  await ensurePrepTrackerHabitExists();
  return toggleHabitLogForDate(PREP_TRACKER_HABIT_ID, dateStr);
}
