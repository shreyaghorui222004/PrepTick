import { getDb } from '../client';
import { FinanceTaskItem } from '../../types/models';
import { generateId } from '../../utils/id';

interface FinanceTaskRow {
  id: string;
  day_num: number;
  week_num: number;
  module: string;
  topic: string;
  study_task: string;
  practice_task: string;
  source: string;
  minutes: number;
  is_completed: number;
  completed_at: string | null;
  notes: string;
  updated_at: string;
}

function mapRow(r: FinanceTaskRow): FinanceTaskItem {
  return {
    id: r.id,
    dayNum: r.day_num,
    weekNum: r.week_num,
    module: r.module,
    topic: r.topic,
    studyTask: r.study_task,
    practiceTask: r.practice_task,
    source: r.source,
    minutes: r.minutes,
    isCompleted: r.is_completed === 1,
    completedAt: r.completed_at,
    notes: r.notes,
    updatedAt: r.updated_at,
  };
}

export async function getAllFinanceTasks(): Promise<FinanceTaskItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<FinanceTaskRow>(
    `SELECT * FROM finance_tasks ORDER BY day_num ASC, updated_at ASC`
  );
  return rows.map(mapRow);
}

export async function toggleFinanceTaskCompleted(
  id: string,
  nextCompleted: boolean
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE finance_tasks
     SET is_completed = ?, completed_at = ?, updated_at = ?
     WHERE id = ?`,
    [nextCompleted ? 1 : 0, nextCompleted ? now : null, now, id]
  );
}

export async function updateFinanceTaskNotes(id: string, notes: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE finance_tasks SET notes = ?, updated_at = ? WHERE id = ?`,
    [notes.trim(), new Date().toISOString(), id]
  );
}

export async function saveCustomFinanceTask(input: {
  id?: string;
  dayNum?: number;
  weekNum?: number;
  module: string;
  topic: string;
  studyTask: string;
  practiceTask: string;
  source: string;
  minutes: number;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('fin');

  if (input.id) {
    await db.runAsync(
      `UPDATE finance_tasks
       SET module = ?, topic = ?, study_task = ?, practice_task = ?,
           source = ?, minutes = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.module.trim() || 'Custom',
        input.topic.trim(),
        input.studyTask.trim(),
        input.practiceTask.trim(),
        input.source.trim(),
        Math.max(5, Math.min(240, input.minutes || 30)),
        now,
        id,
      ]
    );
  } else {
    const maxRow = await db.getFirstAsync<{ max_day: number | null }>(
      `SELECT MAX(day_num) AS max_day FROM finance_tasks`
    );
    const nextDay = input.dayNum ?? (maxRow?.max_day ?? 90) + 1;
    const weekNum = input.weekNum ?? Math.max(1, Math.ceil(nextDay / 7));

    await db.runAsync(
      `INSERT INTO finance_tasks (
        id, day_num, week_num, module, topic, study_task, practice_task,
        source, minutes, is_completed, completed_at, notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, '', ?)`,
      [
        id,
        nextDay,
        weekNum,
        input.module.trim() || 'Custom',
        input.topic.trim(),
        input.studyTask.trim(),
        input.practiceTask.trim(),
        input.source.trim() || 'Personal',
        Math.max(5, Math.min(240, input.minutes || 30)),
        now,
      ]
    );
  }

  return id;
}

export async function deleteFinanceTask(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM finance_tasks WHERE id = ?`, [id]);
}
