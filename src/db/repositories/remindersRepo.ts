import { getDb } from '../client';
import { TaskReminder } from '../../types/models';

export interface UpcomingReminderItem extends TaskReminder {
  taskTitle: string;
  listName: string;
  listColor: string;
  taskCompleted: boolean;
}

interface UpcomingReminderRow {
  id: string;
  task_id: string;
  remind_at: string;
  offset_minutes: number | null;
  notification_id: string | null;
  is_fired: number;
  created_at: string;
  task_title: string;
  list_name: string;
  list_color: string;
  task_completed: number;
}

export async function getUpcomingTaskReminders(): Promise<UpcomingReminderItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<UpcomingReminderRow>(
    `SELECT r.*, t.title AS task_title, t.is_completed AS task_completed,
            l.name AS list_name, l.color AS list_color
     FROM task_reminders r
     INNER JOIN tasks t ON t.id = r.task_id
     INNER JOIN lists l ON l.id = t.list_id
     WHERE t.is_completed = 0
     ORDER BY r.remind_at ASC`
  );

  return rows.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    remindAt: row.remind_at,
    offsetMinutes: row.offset_minutes,
    notificationId: row.notification_id,
    isFired: row.is_fired === 1,
    createdAt: row.created_at,
    taskTitle: row.task_title,
    listName: row.list_name,
    listColor: row.list_color,
    taskCompleted: row.task_completed === 1,
  }));
}

export async function deleteTaskReminderById(reminderId: string): Promise<string | null> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ notification_id: string | null }>(
    `SELECT notification_id FROM task_reminders WHERE id = ?`,
    [reminderId]
  );
  await db.runAsync(`DELETE FROM task_reminders WHERE id = ?`, [reminderId]);
  return existing?.notification_id ?? null;
}
