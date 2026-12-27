import { getDb } from '../client';
import { PlacementTopic, QuestionDifficulty } from '../../types/models';
import { addDaysToDateString, toLocalDateString } from '../../utils/date';

export interface DailyStudyPoint {
  dateStr: string;
  label: string;
  seconds: number;
  minutes: number;
  questionsSolved: number;
  tasksDone: number;
}

export interface WeeklyStudyPoint {
  weekLabel: string;
  minutes: number;
  questionsSolved: number;
}

export interface StudyStatsSummary {
  todayMinutes: number;
  weekMinutes: number;
  totalMinutes: number;
  totalSessions: number;
  totalSolvedQuestions: number;
  revisitCount: number;
  currentStreakDays: number;
  bestStreakDays: number;
  dailyPoints: DailyStudyPoint[];
  weeklyPoints: WeeklyStudyPoint[];
  topicSolvedCounts: Record<PlacementTopic, number>;
  difficultySolvedCounts: Record<QuestionDifficulty, number>;
  streakDays14: Array<{ dateStr: string; dayLetter: string; active: boolean; isToday: boolean }>;
}

const TOPICS: PlacementTopic[] = ['DSA', 'SQL', 'Aptitude', 'CS Fundamentals', 'Other'];
const DIFFICULTIES: QuestionDifficulty[] = ['Easy', 'Medium', 'Hard'];

function shortWeekdayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
}

function singleDayLetter(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { weekday: 'narrow' });
}

export async function getStudyStatsSummary(): Promise<StudyStatsSummary> {
  const db = await getDb();

  const [focusRows, questionRows, completedTaskRows, habitLogRows] = await Promise.all([
    db.getAllAsync<{ started_at: string; duration_seconds: number }>(
      `SELECT started_at, duration_seconds FROM focus_sessions`
    ),
    db.getAllAsync<{
      topic: PlacementTopic;
      difficulty: QuestionDifficulty;
      status: string;
      revisit: number;
      solved_at: string | null;
    }>(`SELECT topic, difficulty, status, revisit, solved_at FROM placement_questions`),
    db.getAllAsync<{ completed_at: string | null }>(
      `SELECT completed_at FROM tasks WHERE is_completed = 1 AND completed_at IS NOT NULL`
    ),
    db.getAllAsync<{ log_date: string }>(
      `SELECT log_date FROM habit_logs WHERE status = 'done'`
    ),
  ]);

  const todayStr = toLocalDateString();

  // Aggregate focus seconds per local YYYY-MM-DD
  const secondsByDate = new Map<string, number>();
  let totalSeconds = 0;
  for (const f of focusRows) {
    totalSeconds += f.duration_seconds;
    const dStr = toLocalDateString(new Date(f.started_at));
    secondsByDate.set(dStr, (secondsByDate.get(dStr) ?? 0) + f.duration_seconds);
  }

  // Aggregate solved questions
  const solvedByDate = new Map<string, number>();
  const topicSolvedCounts: Record<PlacementTopic, number> = {
    DSA: 0,
    SQL: 0,
    Aptitude: 0,
    'CS Fundamentals': 0,
    Other: 0,
  };
  const difficultySolvedCounts: Record<QuestionDifficulty, number> = {
    Easy: 0,
    Medium: 0,
    Hard: 0,
  };

  let totalSolvedQuestions = 0;
  let revisitCount = 0;

  for (const q of questionRows) {
    if (q.revisit === 1) revisitCount += 1;
    if (q.status === 'Solved') {
      totalSolvedQuestions += 1;
      if (TOPICS.includes(q.topic)) {
        topicSolvedCounts[q.topic] += 1;
      }
      if (DIFFICULTIES.includes(q.difficulty)) {
        difficultySolvedCounts[q.difficulty] += 1;
      }
      if (q.solved_at) {
        const dStr = toLocalDateString(new Date(q.solved_at));
        solvedByDate.set(dStr, (solvedByDate.get(dStr) ?? 0) + 1);
      }
    }
  }

  // Aggregate completed tasks by date
  const tasksDoneByDate = new Map<string, number>();
  for (const t of completedTaskRows) {
    if (t.completed_at) {
      const dStr = toLocalDateString(new Date(t.completed_at));
      tasksDoneByDate.set(dStr, (tasksDoneByDate.get(dStr) ?? 0) + 1);
    }
  }

  // Build active dates set for streaks (any focus session, solved question, or completed task)
  const activeDates = new Set<string>();
  for (const [d, sec] of secondsByDate) {
    if (sec > 0) activeDates.add(d);
  }
  for (const [d, cnt] of solvedByDate) {
    if (cnt > 0) activeDates.add(d);
  }
  for (const [d, cnt] of tasksDoneByDate) {
    if (cnt > 0) activeDates.add(d);
  }
  for (const h of habitLogRows) {
    activeDates.add(h.log_date);
  }

  // Current streak (allowing today not yet active if yesterday was active)
  let currentStreakDays = 0;
  let cursor = activeDates.has(todayStr) ? todayStr : addDaysToDateString(todayStr, -1);
  while (activeDates.has(cursor)) {
    currentStreakDays += 1;
    cursor = addDaysToDateString(cursor, -1);
  }

  // Best streak across all recorded active dates
  const sortedActive = Array.from(activeDates).sort();
  let bestStreakDays = 0;
  let run = 0;
  let prev: string | null = null;
  for (const dStr of sortedActive) {
    if (prev && addDaysToDateString(prev, 1) === dStr) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreakDays) bestStreakDays = run;
    prev = dStr;
  }

  // Daily points (last 7 days)
  const dailyPoints: DailyStudyPoint[] = [];
  let weekMinutes = 0;
  for (let offset = -6; offset <= 0; offset++) {
    const dStr = addDaysToDateString(todayStr, offset);
    const secs = secondsByDate.get(dStr) ?? 0;
    const mins = Math.round(secs / 60);
    weekMinutes += mins;
    dailyPoints.push({
      dateStr: dStr,
      label: offset === 0 ? 'Today' : shortWeekdayLabel(dStr),
      seconds: secs,
      minutes: mins,
      questionsSolved: solvedByDate.get(dStr) ?? 0,
      tasksDone: tasksDoneByDate.get(dStr) ?? 0,
    });
  }

  // Weekly points (last 4 7-day buckets ending today)
  const weeklyPoints: WeeklyStudyPoint[] = [];
  for (let w = 3; w >= 0; w--) {
    const endOffset = -w * 7;
    const startOffset = endOffset - 6;
    let bucketMins = 0;
    let bucketSolved = 0;
    for (let o = startOffset; o <= endOffset; o++) {
      const dStr = addDaysToDateString(todayStr, o);
      bucketMins += Math.round((secondsByDate.get(dStr) ?? 0) / 60);
      bucketSolved += solvedByDate.get(dStr) ?? 0;
    }
    weeklyPoints.push({
      weekLabel: w === 0 ? 'This Wk' : `${w}w ago`,
      minutes: bucketMins,
      questionsSolved: bucketSolved,
    });
  }

  // 14-day streak strip
  const streakDays14: StudyStatsSummary['streakDays14'] = [];
  for (let offset = -13; offset <= 0; offset++) {
    const dStr = addDaysToDateString(todayStr, offset);
    streakDays14.push({
      dateStr: dStr,
      dayLetter: singleDayLetter(dStr),
      active: activeDates.has(dStr),
      isToday: offset === 0,
    });
  }

  return {
    todayMinutes: Math.round((secondsByDate.get(todayStr) ?? 0) / 60),
    weekMinutes,
    totalMinutes: Math.round(totalSeconds / 60),
    totalSessions: focusRows.length,
    totalSolvedQuestions,
    revisitCount,
    currentStreakDays,
    bestStreakDays,
    dailyPoints,
    weeklyPoints,
    topicSolvedCounts,
    difficultySolvedCounts,
    streakDays14,
  };
}
