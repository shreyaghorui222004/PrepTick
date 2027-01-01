import { getDb } from '../client';

const TABLE_COLUMNS: Record<string, readonly string[]> = {
  app_meta: ['key', 'value'],
  lists: ['id', 'name', 'color', 'icon', 'is_default', 'sort_order', 'created_at', 'updated_at'],
  tags: ['id', 'name', 'color', 'created_at'],
  tasks: [
    'id',
    'list_id',
    'title',
    'notes',
    'priority',
    'due_date',
    'due_time',
    'repeat_rule',
    'repeat_interval',
    'is_completed',
    'completed_at',
    'is_urgent',
    'is_important',
    'sort_order',
    'created_at',
    'updated_at',
  ],
  subtasks: ['id', 'task_id', 'title', 'is_completed', 'sort_order', 'created_at'],
  task_tags: ['task_id', 'tag_id'],
  task_reminders: ['id', 'task_id', 'remind_at', 'offset_minutes', 'notification_id', 'is_fired', 'created_at'],
  focus_sessions: ['id', 'task_id', 'mode', 'planned_seconds', 'duration_seconds', 'started_at', 'ended_at', 'notes'],
  placement_questions: [
    'id',
    'topic',
    'subtopic',
    'title',
    'platform',
    'url',
    'difficulty',
    'status',
    'revisit',
    'notes',
    'solved_at',
    'created_at',
    'updated_at',
  ],
  habits: ['id', 'title', 'color', 'icon', 'target_days_per_week', 'reminder_time', 'notification_id', 'is_archived', 'created_at'],
  habit_logs: ['id', 'habit_id', 'log_date', 'status', 'created_at'],
  smart_filters: ['id', 'name', 'icon', 'color', 'criteria_json', 'sort_order', 'created_at'],
  companies: [
    'id',
    'name',
    'company_type',
    'domain',
    'ctc_label',
    'ctc_max_lpa',
    'priority',
    'careers_url',
    'link_type',
    'is_bookmarked',
    'application_status',
    'notes',
    'sort_order',
    'updated_at',
  ],
  resume_questions: [
    'id',
    'level_num',
    'level_title',
    'difficulty',
    'question',
    'answer_notes',
    'is_prepared',
    'revisit',
    'sort_order',
    'updated_at',
  ],
  llm_questions: [
    'id',
    'category_num',
    'category_title',
    'difficulty',
    'question',
    'answer_notes',
    'is_prepared',
    'revisit',
    'sort_order',
    'updated_at',
  ],
  aptitude_topics: [
    'id',
    'section',
    'topic',
    'tier',
    'priority',
    'day_range',
    'status',
    'revisit',
    'notes',
    'sort_order',
    'updated_at',
  ],
  resources: [
    'id',
    'category',
    'name',
    'description',
    'url',
    'logo_domain',
    'accent_color',
    'is_unverified',
    'is_pinned',
    'sort_order',
    'updated_at',
  ],
  applications: [
    'id',
    'company_id',
    'company_name',
    'role',
    'stage',
    'ctc_or_stipend',
    'source',
    'job_url',
    'applied_date',
    'next_date',
    'notes',
    'created_at',
    'updated_at',
  ],
  quiz_attempts: [
    'id',
    'title',
    'subject',
    'subtopic',
    'format',
    'question_count',
    'correct_count',
    'total_count',
    'score_pct',
    'check_as_you_go',
    'time_limit_seconds',
    'elapsed_seconds',
    'questions_json',
    'answers_json',
    'created_at',
  ],
  finance_tasks: [
    'id',
    'day_num',
    'week_num',
    'module',
    'topic',
    'study_task',
    'practice_task',
    'source',
    'minutes',
    'is_completed',
    'completed_at',
    'notes',
    'updated_at',
  ],
  tcs_questions: [
    'id',
    'subtopic',
    'title',
    'difficulty',
    'url',
    'is_completed',
    'revisit',
    'notes',
    'sort_order',
    'updated_at',
  ],
};

const INSERT_ORDER = [
  'app_meta',
  'lists',
  'tags',
  'tasks',
  'subtasks',
  'task_tags',
  'task_reminders',
  'focus_sessions',
  'placement_questions',
  'habits',
  'habit_logs',
  'smart_filters',
  'companies',
  'resume_questions',
  'llm_questions',
  'aptitude_topics',
  'resources',
  'applications',
  'quiz_attempts',
  'finance_tasks',
  'tcs_questions',
] as const;

const DELETE_ORDER = [...INSERT_ORDER].reverse();

export interface PrepTickBackupPayload {
  app: 'PrepTick';
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, Array<Record<string, unknown>>>;
}

export async function exportAllDataToJson(): Promise<{
  json: string;
  counts: Record<string, number>;
}> {
  const db = await getDb();
  const tables: Record<string, Array<Record<string, unknown>>> = {};
  const counts: Record<string, number> = {};

  for (const table of INSERT_ORDER) {
    const rows = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
    tables[table] = rows;
    counts[table] = rows.length;
  }

  const payload: PrepTickBackupPayload = {
    app: 'PrepTick',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    tables,
  };

  return {
    json: JSON.stringify(payload, null, 2),
    counts,
  };
}

export function parseBackupPayload(rawJson: string): {
  payload: PrepTickBackupPayload;
  summary: Record<string, number>;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON format.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file is not a valid JSON object.');
  }

  const obj = parsed as Partial<PrepTickBackupPayload>;
  if (obj.app !== 'PrepTick' || !obj.tables || typeof obj.tables !== 'object') {
    throw new Error('This file is not a PrepTick backup.');
  }

  const summary: Record<string, number> = {};
  for (const table of INSERT_ORDER) {
    const rows = obj.tables[table];
    summary[table] = Array.isArray(rows) ? rows.length : 0;
  }

  return {
    payload: obj as PrepTickBackupPayload,
    summary,
  };
}

export async function restoreFromBackupPayload(
  payload: PrepTickBackupPayload
): Promise<Record<string, number>> {
  const db = await getDb();
  const restoredCounts: Record<string, number> = {};

  await db.withTransactionAsync(async () => {
    for (const table of DELETE_ORDER) {
      if (Array.isArray(payload.tables[table])) {
        await db.runAsync(`DELETE FROM ${table}`);
      }
    }

    for (const table of INSERT_ORDER) {
      const rows = payload.tables[table];
      if (!Array.isArray(rows) || rows.length === 0) {
        restoredCounts[table] = 0;
        continue;
      }

      const allowedCols = TABLE_COLUMNS[table];
      const placeholders = allowedCols.map(() => '?').join(', ');
      const sql = `INSERT OR REPLACE INTO ${table} (${allowedCols.join(', ')}) VALUES (${placeholders})`;
      const stmt = await db.prepareAsync(sql);

      let inserted = 0;
      try {
        for (const row of rows) {
          if (!row || typeof row !== 'object') continue;
          const values = allowedCols.map((col) => {
            const val = (row as Record<string, unknown>)[col];
            return val === undefined ? null : (val as string | number | null);
          });
          await stmt.executeAsync(values);
          inserted += 1;
        }
      } finally {
        await stmt.finalizeAsync();
      }
      restoredCounts[table] = inserted;
    }
  });

  return restoredCounts;
}
