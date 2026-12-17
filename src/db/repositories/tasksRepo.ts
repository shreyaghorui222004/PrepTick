import { getDb } from '../client';
import {
  Priority,
  RepeatRule,
  Subtask,
  Tag,
  TaskInput,
  TaskReminder,
  TaskWithRelations,
} from '../../types/models';
import { generateId } from '../../utils/id';
import {
  computeNextDueDate,
  parseLocalDateTime,
  toLocalDateTimeString,
} from '../../utils/date';
import {
  cancelScheduledNotification,
  scheduleTaskNotification,
} from '../../services/notifications';

interface TaskRow {
  id: string;
  list_id: string;
  title: string;
  notes: string;
  priority: number;
  due_date: string | null;
  due_time: string | null;
  repeat_rule: string;
  repeat_interval: number;
  is_completed: number;
  completed_at: string | null;
  is_urgent: number;
  is_important: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  list_name: string;
  list_color: string;
  list_icon: string;
}

interface SubtaskRow {
  id: string;
  task_id: string;
  title: string;
  is_completed: number;
  sort_order: number;
  created_at: string;
}

interface TagJoinRow {
  task_id: string;
  id: string;
  name: string;
  color: string;
  created_at: string;
}

interface ReminderRow {
  id: string;
  task_id: string;
  remind_at: string;
  offset_minutes: number | null;
  notification_id: string | null;
  is_fired: number;
  created_at: string;
}

async function hydrateTasks(rows: TaskRow[]): Promise<TaskWithRelations[]> {
  if (rows.length === 0) return [];
  const db = await getDb();
  const taskIds = rows.map((r) => r.id);
  const placeholders = taskIds.map(() => '?').join(', ');

  const [subtaskRows, tagRows, reminderRows] = await Promise.all([
    db.getAllAsync<SubtaskRow>(
      `SELECT * FROM subtasks WHERE task_id IN (${placeholders}) ORDER BY sort_order ASC, created_at ASC`,
      taskIds
    ),
    db.getAllAsync<TagJoinRow>(
      `SELECT tt.task_id, tg.id, tg.name, tg.color, tg.created_at
       FROM task_tags tt
       INNER JOIN tags tg ON tg.id = tt.tag_id
       WHERE tt.task_id IN (${placeholders})
       ORDER BY tg.name ASC`,
      taskIds
    ),
    db.getAllAsync<ReminderRow>(
      `SELECT * FROM task_reminders WHERE task_id IN (${placeholders}) ORDER BY remind_at ASC`,
      taskIds
    ),
  ]);

  const subtasksMap = new Map<string, Subtask[]>();
  for (const s of subtaskRows) {
    const list = subtasksMap.get(s.task_id) ?? [];
    list.push({
      id: s.id,
      taskId: s.task_id,
      title: s.title,
      isCompleted: s.is_completed === 1,
      sortOrder: s.sort_order,
      createdAt: s.created_at,
    });
    subtasksMap.set(s.task_id, list);
  }

  const tagsMap = new Map<string, Tag[]>();
  for (const tg of tagRows) {
    const list = tagsMap.get(tg.task_id) ?? [];
    list.push({
      id: tg.id,
      name: tg.name,
      color: tg.color,
      createdAt: tg.created_at,
    });
    tagsMap.set(tg.task_id, list);
  }

  const remindersMap = new Map<string, TaskReminder[]>();
  for (const rm of reminderRows) {
    const list = remindersMap.get(rm.task_id) ?? [];
    list.push({
      id: rm.id,
      taskId: rm.task_id,
      remindAt: rm.remind_at,
      offsetMinutes: rm.offset_minutes,
      notificationId: rm.notification_id,
      isFired: rm.is_fired === 1,
      createdAt: rm.created_at,
    });
    remindersMap.set(rm.task_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    listId: row.list_id,
    title: row.title,
    notes: row.notes,
    priority: row.priority as Priority,
    dueDate: row.due_date,
    dueTime: row.due_time,
    repeatRule: row.repeat_rule as RepeatRule,
    repeatInterval: row.repeat_interval,
    isCompleted: row.is_completed === 1,
    completedAt: row.completed_at,
    isUrgent: row.is_urgent === 1,
    isImportant: row.is_important === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    listName: row.list_name,
    listColor: row.list_color,
    listIcon: row.list_icon,
    subtasks: subtasksMap.get(row.id) ?? [],
    tags: tagsMap.get(row.id) ?? [],
    reminders: remindersMap.get(row.id) ?? [],
  }));
}

export async function getAllTasks(): Promise<TaskWithRelations[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TaskRow>(
    `SELECT t.*, l.name AS list_name, l.color AS list_color, l.icon AS list_icon
     FROM tasks t
     INNER JOIN lists l ON l.id = t.list_id
     ORDER BY t.is_completed ASC,
              CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END ASC,
              t.due_date ASC,
              t.priority DESC,
              t.created_at DESC`
  );
  return hydrateTasks(rows);
}

export async function getAllTags(): Promise<Tag[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    color: string;
    created_at: string;
  }>(`SELECT * FROM tags ORDER BY name ASC`);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    createdAt: r.created_at,
  }));
}

async function getListInfo(listId: string): Promise<{ name: string }> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM lists WHERE id = ?`,
    [listId]
  );
  return { name: row?.name ?? 'Inbox' };
}

export async function saveTask(input: TaskInput): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const isEditing = Boolean(input.id);
  const taskId = input.id ?? generateId('task');
  const title = input.title.trim();
  const notes = (input.notes ?? '').trim();
  const priority: Priority = input.priority ?? 0;
  const dueDate = input.dueDate ?? null;
  const dueTime = dueDate ? input.dueTime ?? null : null;
  const repeatRule: RepeatRule = input.repeatRule ?? 'none';
  const repeatInterval = Math.max(1, input.repeatInterval ?? 1);
  const isUrgent = input.isUrgent ?? priority === 3;
  const isImportant = input.isImportant ?? priority >= 2;

  // Cancel old reminder notifications before replacing reminders
  if (isEditing) {
    const oldReminders = await db.getAllAsync<{ notification_id: string | null }>(
      `SELECT notification_id FROM task_reminders WHERE task_id = ?`,
      [taskId]
    );
    for (const r of oldReminders) {
      await cancelScheduledNotification(r.notification_id);
    }
  }

  const listInfo = await getListInfo(input.listId);

  // Schedule local notifications for updated reminders first so we can persist notification_id
  const preparedReminders: Array<{
    id: string;
    remindAt: string;
    offsetMinutes: number | null;
    notificationId: string | null;
  }> = [];

  for (const rem of input.reminders ?? []) {
    const remId = rem.id ?? generateId('rem');
    const notificationId = await scheduleTaskNotification({
      taskId,
      title,
      listName: listInfo.name,
      remindAt: rem.remindAt,
    });
    preparedReminders.push({
      id: remId,
      remindAt: rem.remindAt,
      offsetMinutes: rem.offsetMinutes ?? null,
      notificationId,
    });
  }

  await db.withTransactionAsync(async () => {
    if (isEditing) {
      await db.runAsync(
        `UPDATE tasks
         SET list_id = ?, title = ?, notes = ?, priority = ?, due_date = ?, due_time = ?,
             repeat_rule = ?, repeat_interval = ?, is_urgent = ?, is_important = ?, updated_at = ?
         WHERE id = ?`,
        [
          input.listId,
          title,
          notes,
          priority,
          dueDate,
          dueTime,
          repeatRule,
          repeatInterval,
          isUrgent ? 1 : 0,
          isImportant ? 1 : 0,
          now,
          taskId,
        ]
      );
      await db.runAsync(`DELETE FROM subtasks WHERE task_id = ?`, [taskId]);
      await db.runAsync(`DELETE FROM task_tags WHERE task_id = ?`, [taskId]);
      await db.runAsync(`DELETE FROM task_reminders WHERE task_id = ?`, [taskId]);
    } else {
      await db.runAsync(
        `INSERT INTO tasks (
          id, list_id, title, notes, priority, due_date, due_time,
          repeat_rule, repeat_interval, is_completed, completed_at,
          is_urgent, is_important, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, 0, ?, ?)`,
        [
          taskId,
          input.listId,
          title,
          notes,
          priority,
          dueDate,
          dueTime,
          repeatRule,
          repeatInterval,
          isUrgent ? 1 : 0,
          isImportant ? 1 : 0,
          now,
          now,
        ]
      );
    }

    // Subtasks
    const subtasks = (input.subtasks ?? []).filter((s) => s.title.trim().length > 0);
    for (let i = 0; i < subtasks.length; i++) {
      const sub = subtasks[i];
      await db.runAsync(
        `INSERT INTO subtasks (id, task_id, title, is_completed, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [sub.id ?? generateId('sub'), taskId, sub.title.trim(), sub.isCompleted ? 1 : 0, i, now]
      );
    }

    // Tags
    const uniqueTagNames = Array.from(
      new Set(
        (input.tagNames ?? [])
          .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
          .filter(Boolean)
      )
    );

    for (const tagName of uniqueTagNames) {
      const existingTag = await db.getFirstAsync<{ id: string }>(
        `SELECT id FROM tags WHERE name = ?`,
        [tagName]
      );
      const tagId = existingTag?.id ?? generateId('tag');
      if (!existingTag) {
        await db.runAsync(
          `INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)`,
          [tagId, tagName, '#64748B', now]
        );
      }
      await db.runAsync(
        `INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)`,
        [taskId, tagId]
      );
    }

    // Reminders
    for (const rem of preparedReminders) {
      await db.runAsync(
        `INSERT INTO task_reminders (id, task_id, remind_at, offset_minutes, notification_id, is_fired, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
        [rem.id, taskId, rem.remindAt, rem.offsetMinutes, rem.notificationId, now]
      );
    }
  });

  return taskId;
}

export async function toggleTaskCompleted(task: TaskWithRelations): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  const nextCompleted = !task.isCompleted;

  if (nextCompleted) {
    // Cancel pending notifications for the completed task instance
    for (const r of task.reminders) {
      await cancelScheduledNotification(r.notificationId);
    }

    if (task.repeatRule !== 'none') {
      const nextDueDate = computeNextDueDate(task.dueDate, task.repeatRule, task.repeatInterval);

      await db.withTransactionAsync(async () => {
        // Freeze the completed historical instance so unchecking won't double-spawn
        await db.runAsync(
          `UPDATE tasks
           SET is_completed = 1, completed_at = ?, repeat_rule = 'none', updated_at = ?
           WHERE id = ?`,
          [now, now, task.id]
        );
        await db.runAsync(
          `UPDATE task_reminders SET notification_id = NULL WHERE task_id = ?`,
          [task.id]
        );
      });

      if (nextDueDate) {
        const nextReminders = task.reminders.map((rem) => {
          if (rem.offsetMinutes !== null) {
            const baseDueStr = `${nextDueDate}T${task.dueTime ?? '09:00'}`;
            const baseDate = parseLocalDateTime(baseDueStr);
            baseDate.setMinutes(baseDate.getMinutes() - rem.offsetMinutes);
            return {
              remindAt: toLocalDateTimeString(baseDate),
              offsetMinutes: rem.offsetMinutes,
            };
          }
          const [, timePart = '09:00'] = rem.remindAt.split('T');
          return {
            remindAt: `${nextDueDate}T${timePart}`,
            offsetMinutes: null,
          };
        });

        await saveTask({
          listId: task.listId,
          title: task.title,
          notes: task.notes,
          priority: task.priority,
          dueDate: nextDueDate,
          dueTime: task.dueTime,
          repeatRule: task.repeatRule,
          repeatInterval: task.repeatInterval,
          isUrgent: task.isUrgent,
          isImportant: task.isImportant,
          subtasks: task.subtasks.map((s) => ({ title: s.title, isCompleted: false })),
          tagNames: task.tags.map((t) => t.name),
          reminders: nextReminders,
        });
      }
      return;
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE tasks SET is_completed = 1, completed_at = ?, updated_at = ? WHERE id = ?`,
        [now, now, task.id]
      );
      await db.runAsync(
        `UPDATE task_reminders SET notification_id = NULL WHERE task_id = ?`,
        [task.id]
      );
    });
  } else {
    // Re-open task and re-schedule any future reminders
    const rescheduled: Array<{ id: string; notificationId: string | null }> = [];
    for (const r of task.reminders) {
      const notifId = await scheduleTaskNotification({
        taskId: task.id,
        title: task.title,
        listName: task.listName,
        remindAt: r.remindAt,
      });
      rescheduled.push({ id: r.id, notificationId: notifId });
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE tasks SET is_completed = 0, completed_at = NULL, updated_at = ? WHERE id = ?`,
        [now, task.id]
      );
      for (const r of rescheduled) {
        await db.runAsync(
          `UPDATE task_reminders SET notification_id = ? WHERE id = ?`,
          [r.notificationId, r.id]
        );
      }
    });
  }
}

export async function toggleSubtaskCompleted(subtaskId: string, nextCompleted: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE subtasks SET is_completed = ? WHERE id = ?`,
    [nextCompleted ? 1 : 0, subtaskId]
  );
}

export async function deleteTask(task: TaskWithRelations): Promise<void> {
  for (const r of task.reminders) {
    await cancelScheduledNotification(r.notificationId);
  }
  const db = await getDb();
  await db.runAsync(`DELETE FROM tasks WHERE id = ?`, [task.id]);
}

export async function rescheduleOverdueToDate(
  overdueTasks: TaskWithRelations[],
  targetDateStr: string
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const t of overdueTasks) {
      await db.runAsync(
        `UPDATE tasks SET due_date = ?, updated_at = ? WHERE id = ?`,
        [targetDateStr, now, t.id]
      );
    }
  });
}
