import { getDb } from '../client';
import { FocusSession } from '../../types/models';
import { generateId } from '../../utils/id';

export interface FocusSessionWithTask extends FocusSession {
  taskTitle: string | null;
  listColor: string | null;
}

interface FocusRow {
  id: string;
  task_id: string | null;
  mode: 'pomodoro' | 'stopwatch';
  planned_seconds: number | null;
  duration_seconds: number;
  started_at: string;
  ended_at: string;
  notes: string;
  task_title: string | null;
  list_color: string | null;
}

export async function getRecentFocusSessions(limit = 30): Promise<FocusSessionWithTask[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<FocusRow>(
    `SELECT fs.*, t.title AS task_title, l.color AS list_color
     FROM focus_sessions fs
     LEFT JOIN tasks t ON t.id = fs.task_id
     LEFT JOIN lists l ON l.id = t.list_id
     ORDER BY fs.started_at DESC
     LIMIT ?`,
    [limit]
  );

  return rows.map((r) => ({
    id: r.id,
    taskId: r.task_id,
    mode: r.mode,
    plannedSeconds: r.planned_seconds,
    durationSeconds: r.duration_seconds,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    notes: r.notes,
    taskTitle: r.task_title,
    listColor: r.list_color,
  }));
}

export async function createFocusSession(input: {
  taskId: string | null;
  mode: 'pomodoro' | 'stopwatch';
  plannedSeconds: number | null;
  durationSeconds: number;
  startedAt: string;
  endedAt: string;
  notes?: string;
}): Promise<string> {
  const db = await getDb();
  const id = generateId('focus');
  await db.runAsync(
    `INSERT INTO focus_sessions (
      id, task_id, mode, planned_seconds, duration_seconds, started_at, ended_at, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.taskId,
      input.mode,
      input.plannedSeconds,
      Math.max(1, Math.round(input.durationSeconds)),
      input.startedAt,
      input.endedAt,
      (input.notes ?? '').trim(),
    ]
  );
  return id;
}

export async function deleteFocusSession(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM focus_sessions WHERE id = ?`, [id]);
}
