import { getDb } from './client';
import { addDaysToDateString, toLocalDateString } from '../utils/date';
import { SEED_COMPANIES } from '../data/seedCompanies';
import { SEED_RESUME_QUESTIONS } from '../data/seedResumeQuestions';
import { SEED_DSA_SHEET } from '../data/seedDsaSheet';
import { SEED_APTITUDE_TOPICS } from '../data/seedAptitude';
import { SEED_RESOURCES } from '../data/seedResources';
import { SEED_SQL_SHEET } from '../data/seedSqlSheet';
import { SEED_LLM_QUESTIONS } from '../data/seedLlmQuestions';
import { SEED_FINANCE_TASKS } from '../data/seedFinanceTasks';
import { SEED_TCS_QUESTIONS } from '../data/seedTcsQuestions';

/**
 * Seeds default placement-prep lists, tags, routine settings, and starter tasks
 * exactly once on first app launch.
 */
export async function seedDatabaseIfNeeded(): Promise<void> {
  const db = await getDb();
  const seededRow = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'seeded'`
  );
  if (seededRow?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  const today = toLocalDateString();
  const tomorrow = addDaysToDateString(today, 1);

  await db.withTransactionAsync(async () => {
    // Default routine & theme metadata
    const metaDefaults: Array<[string, string]> = [
      ['morning_plan_enabled', '1'],
      ['morning_plan_time', '08:00'],
      ['night_review_enabled', '1'],
      ['night_review_time', '21:30'],
      ['theme_mode', 'dark'],
      ['accent_color', '#34D399'],
    ];
    for (const [k, v] of metaDefaults) {
      await db.runAsync(
        `INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)`,
        [k, v]
      );
    }

    // Default Lists tailored for college placement preparation
    const defaultLists = [
      { id: 'list_inbox', name: 'Inbox', color: '#64748B', icon: 'file-tray-outline', isDefault: 1, sortOrder: 0 },
      { id: 'list_dsa', name: 'DSA Prep', color: '#4F46E5', icon: 'code-slash-outline', isDefault: 0, sortOrder: 1 },
      { id: 'list_sql', name: 'SQL & DBMS', color: '#0EA5E9', icon: 'server-outline', isDefault: 0, sortOrder: 2 },
      { id: 'list_aptitude', name: 'Aptitude & Core', color: '#34D399', icon: 'calculator-outline', isDefault: 0, sortOrder: 3 },
      { id: 'list_apps', name: 'Applications', color: '#34D399', icon: 'briefcase-outline', isDefault: 0, sortOrder: 4 },
    ];

    for (const l of defaultLists) {
      await db.runAsync(
        `INSERT OR IGNORE INTO lists (id, name, color, icon, is_default, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [l.id, l.name, l.color, l.icon, l.isDefault, l.sortOrder, now, now]
      );
    }

    // Default Tags
    const defaultTags = [
      { id: 'tag_dsa', name: 'dsa', color: '#4F46E5' },
      { id: 'tag_sql', name: 'sql', color: '#0EA5E9' },
      { id: 'tag_aptitude', name: 'aptitude', color: '#34D399' },
      { id: 'tag_revision', name: 'revision', color: '#8B5CF6' },
      { id: 'tag_mock', name: 'mock', color: '#EF4444' },
    ];
    for (const t of defaultTags) {
      await db.runAsync(
        `INSERT OR IGNORE INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)`,
        [t.id, t.name, t.color, now]
      );
    }

    // Starter Tasks for Today so the student sees the app in action immediately
    await db.runAsync(
      `INSERT OR IGNORE INTO tasks (
        id, list_id, title, notes, priority, due_date, due_time,
        repeat_rule, repeat_interval, is_completed, completed_at,
        is_urgent, is_important, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?)`,
      [
        'task_seed_1',
        'list_dsa',
        'Solve 2 Two-Pointer / Sliding Window problems',
        'Focus on writing clean edge-case checks and explaining time complexity aloud.',
        3,
        today,
        '18:00',
        'daily',
        1,
        1,
        1,
        0,
        now,
        now,
      ]
    );

    await db.runAsync(
      `INSERT OR IGNORE INTO subtasks (id, task_id, title, is_completed, sort_order, created_at)
       VALUES (?, ?, ?, 0, ?, ?)`,
      ['sub_seed_1', 'task_seed_1', 'Problem 1: Container With Most Water', 0, now]
    );
    await db.runAsync(
      `INSERT OR IGNORE INTO subtasks (id, task_id, title, is_completed, sort_order, created_at)
       VALUES (?, ?, ?, 0, ?, ?)`,
      ['sub_seed_2', 'task_seed_1', 'Problem 2: Longest Substring Without Repeating Characters', 1, now]
    );
    await db.runAsync(
      `INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES ('task_seed_1', 'tag_dsa')`
    );

    await db.runAsync(
      `INSERT OR IGNORE INTO tasks (
        id, list_id, title, notes, priority, due_date, due_time,
        repeat_rule, repeat_interval, is_completed, completed_at,
        is_urgent, is_important, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?)`,
      [
        'task_seed_2',
        'list_sql',
        'Revise SQL JOINs & Window Functions (RANK, DENSE_RANK)',
        'Practice 5 queries on employee salary & department ranking.',
        2,
        today,
        '20:00',
        'none',
        1,
        0,
        1,
        1,
        now,
        now,
      ]
    );
    await db.runAsync(
      `INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES ('task_seed_2', 'tag_sql')`
    );
    await db.runAsync(
      `INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES ('task_seed_2', 'tag_revision')`
    );

    await db.runAsync(
      `INSERT OR IGNORE INTO tasks (
        id, list_id, title, notes, priority, due_date, due_time,
        repeat_rule, repeat_interval, is_completed, completed_at,
        is_urgent, is_important, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?)`,
      [
        'task_seed_3',
        'list_aptitude',
        'Timed 20-min Quantitative Aptitude Set (Percentages & Ratios)',
        'Aim for 85%+ accuracy without calculator.',
        1,
        tomorrow,
        '10:00',
        'weekdays',
        1,
        0,
        1,
        2,
        now,
        now,
      ]
    );
    await db.runAsync(
      `INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES ('task_seed_3', 'tag_aptitude')`
    );

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seeded', '1')`
    );
  });
}

/**
 * Seeds starter placement questions once for Phase 2 without disturbing existing Phase 1 data.
 */
export async function seedPlacementSampleIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'placement_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const samples = [
      {
        id: 'pq_seed_1',
        topic: 'DSA',
        subtopic: 'Sliding Window',
        title: 'Longest Substring Without Repeating Characters',
        platform: 'LeetCode #3',
        url: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
        difficulty: 'Medium',
        status: 'Solved',
        revisit: 1,
        notes: 'Use HashMap of char -> last index; jump left pointer to max(left, prev + 1).',
        solvedAt: now,
      },
      {
        id: 'pq_seed_2',
        topic: 'SQL',
        subtopic: 'Window Functions',
        title: 'Department Top Three Salaries',
        platform: 'LeetCode #185',
        url: 'https://leetcode.com/problems/department-top-three-salaries/',
        difficulty: 'Hard',
        status: 'Solved',
        revisit: 1,
        notes: 'DENSE_RANK() OVER (PARTITION BY departmentId ORDER BY salary DESC) <= 3.',
        solvedAt: now,
      },
      {
        id: 'pq_seed_3',
        topic: 'Aptitude',
        subtopic: 'Time & Work',
        title: 'Pipes & Cisterns Alternating Hours Set',
        platform: 'IndiaBIX',
        url: '',
        difficulty: 'Easy',
        status: 'Solved',
        revisit: 0,
        notes: 'Take LCM of individual times as total capacity.',
        solvedAt: now,
      },
      {
        id: 'pq_seed_4',
        topic: 'DSA',
        subtopic: 'Dynamic Programming',
        title: 'Coin Change (Minimum Coins)',
        platform: 'LeetCode #322',
        url: 'https://leetcode.com/problems/coin-change/',
        difficulty: 'Medium',
        status: 'Attempted',
        revisit: 1,
        notes: 'Bottom-up 1D dp[amount]; watch out for amount + 1 sentinel overflow.',
        solvedAt: null,
      },
    ];

    for (const q of samples) {
      await db.runAsync(
        `INSERT OR IGNORE INTO placement_questions (
          id, topic, subtopic, title, platform, url, difficulty, status,
          revisit, notes, solved_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          q.id,
          q.topic,
          q.subtopic,
          q.title,
          q.platform,
          q.url,
          q.difficulty,
          q.status,
          q.revisit,
          q.notes,
          q.solvedAt,
          now,
          now,
        ]
      );
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('placement_seeded', '1')`
    );
  });
}

/**
 * Seeds the Careers company tracker list once in a single prepared transaction.
 */
export async function seedCompaniesIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'companies_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO companies (
        id, name, company_type, domain, ctc_label, ctc_max_lpa, priority,
        careers_url, link_type, is_bookmarked, application_status, notes, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Not Applied', '', ?, ?)`
    );
    try {
      for (const c of SEED_COMPANIES) {
        await stmt.executeAsync([
          c.id,
          c.name,
          c.companyType,
          c.domain,
          c.ctcLabel,
          c.ctcMaxLpa,
          c.priority,
          c.careersUrl,
          c.linkType,
          c.sortOrder,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('companies_seeded', '1')`
    );
  });
}

/**
 * Seeds the 15-level Resume Prep question bank once in a single transaction.
 */
export async function seedResumeQuestionsIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'resume_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO resume_questions (
        id, level_num, level_title, difficulty, question, answer_notes,
        is_prepared, revisit, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, '', 0, 0, ?, ?)`
    );
    try {
      for (const q of SEED_RESUME_QUESTIONS) {
        await stmt.executeAsync([
          q.id,
          q.levelNum,
          q.levelTitle,
          q.difficulty,
          q.question,
          q.sortOrder,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('resume_seeded', '1')`
    );
  });
}

/**
 * Seeds the 222-problem DSA Sheet into placement_questions once.
 */
export async function seedDsaSheetIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'dsa_sheet_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO placement_questions (
        id, topic, subtopic, title, platform, url, difficulty, status,
        revisit, notes, solved_at, created_at, updated_at
      ) VALUES (?, 'DSA', ?, ?, 'DSA Sheet', '', ?, 'To Solve', 0, '', NULL, ?, ?)`
    );
    try {
      for (const item of SEED_DSA_SHEET) {
        await stmt.executeAsync([
          item.id,
          item.subtopic,
          item.title,
          item.difficulty,
          now,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('dsa_sheet_seeded', '1')`
    );
  });
}

/**
 * Seeds the 72 priority-wise Aptitude topics once in a single transaction.
 */
export async function seedAptitudeIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'aptitude_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO aptitude_topics (
        id, section, topic, tier, priority, day_range, status,
        revisit, notes, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, '', ?, ?)`
    );
    try {
      for (const t of SEED_APTITUDE_TOPICS) {
        await stmt.executeAsync([
          t.id,
          t.section,
          t.topic,
          t.tier,
          t.priority,
          t.dayRange,
          t.status,
          t.sortOrder,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('aptitude_seeded', '1')`
    );
  });
}

/**
 * Seeds Tools & Resources directory once in a single transaction.
 */
export async function seedResourcesIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'resources_seeded'`
  );
  const hyntsRow = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'resources_hynts_seeded'`
  );
  if (row?.value === '1' && hyntsRow?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO resources (
        id, category, name, description, url, logo_domain, accent_color,
        is_unverified, is_pinned, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    );
    try {
      for (const r of SEED_RESOURCES) {
        await stmt.executeAsync([
          r.id,
          r.category,
          r.name,
          r.description,
          r.url,
          r.logoDomain,
          r.accentColor,
          r.isUnverified ? 1 : 0,
          r.sortOrder,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('resources_seeded', '1')`
    );
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('resources_hynts_seeded', '1')`
    );
  });
}

/**
 * Seeds the 148 SQL practice & scenario questions into placement_questions once.
 */
export async function seedSqlSheetIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'sql_sheet_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO placement_questions (
        id, topic, subtopic, title, platform, url, difficulty, status,
        revisit, notes, solved_at, created_at, updated_at
      ) VALUES (?, 'SQL', ?, ?, 'SQL Sheet', ?, ?, 'To Solve', 0, '', NULL, ?, ?)`
    );
    try {
      for (const item of SEED_SQL_SHEET) {
        await stmt.executeAsync([
          item.id,
          item.subtopic,
          item.title,
          item.url,
          item.difficulty,
          now,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('sql_sheet_seeded', '1')`
    );
  });
}

/**
 * Seeds starter placement habits once.
 */
export async function seedHabitsIfNeeded(): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();

  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'habits_seeded'`
  );

  if (row?.value !== '1') {
    const starterHabits = [
      {
        id: 'habit_dsa',
        title: 'Solve 2 DSA problems',
        color: '#6366F1',
        icon: 'code-slash-outline',
        target: 6,
        reminder: null,
      },
      {
        id: 'habit_sql',
        title: '15m SQL practice',
        color: '#0EA5E9',
        icon: 'server-outline',
        target: 5,
        reminder: null,
      },
      {
        id: 'habit_aptitude',
        title: 'Do 1 Aptitude topic',
        color: '#8B5CF6',
        icon: 'calculator-outline',
        target: 5,
        reminder: null,
      },
      {
        id: 'habit_apply',
        title: 'Apply to 3 companies',
        color: '#34D399',
        icon: 'briefcase-outline',
        target: 5,
        reminder: null,
      },
      {
        id: 'habit_paper',
        title: 'Read 1 AI / LLM paper',
        color: '#34D399',
        icon: 'book-outline',
        target: 4,
        reminder: null,
      },
    ];

    await db.withTransactionAsync(async () => {
      for (const h of starterHabits) {
        await db.runAsync(
          `INSERT OR IGNORE INTO habits (
            id, title, color, icon, target_days_per_week, reminder_time,
            notification_id, is_archived, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?)`,
          [h.id, h.title, h.color, h.icon, h.target, h.reminder, now]
        );
      }

      await db.runAsync(
        `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('habits_seeded', '1')`
      );
      await db.runAsync(
        `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('habit_aptitude_seeded', '1')`
      );
    });
    return;
  }

  // Ensure existing installs receive the Aptitude habit once without recreating if deleted later
  const aptRow = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'habit_aptitude_seeded'`
  );
  if (aptRow?.value !== '1') {
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT OR IGNORE INTO habits (
          id, title, color, icon, target_days_per_week, reminder_time,
          notification_id, is_archived, created_at
        ) VALUES ('habit_aptitude', 'Do 1 Aptitude topic', '#8B5CF6', 'calculator-outline', 5, NULL, NULL, 0, ?)`,
        [now]
      );
      await db.runAsync(
        `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('habit_aptitude_seeded', '1')`
      );
    });
  }
}

/**
 * Seeds the 260-question LLM / GenAI Engineering bank once in a single transaction.
 */
export async function seedLlmQuestionsIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'llm_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO llm_questions (
        id, category_num, category_title, difficulty, question, answer_notes,
        is_prepared, revisit, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, '', 0, 0, ?, ?)`
    );
    try {
      for (const q of SEED_LLM_QUESTIONS) {
        await stmt.executeAsync([
          q.id,
          q.categoryNum,
          q.categoryTitle,
          q.difficulty,
          q.question,
          q.sortOrder,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('llm_seeded', '1')`
    );
  });
}

/**
 * Seeds starter custom smart filters once.
 */
export async function seedSmartFiltersIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'smart_filters_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  const defaults = [
    {
      id: 'sf_next7',
      name: 'Next 7 Days',
      icon: 'calendar-outline',
      color: '#0EA5E9',
      criteria: JSON.stringify({ dateRange: 'next7days', onlyPending: true }),
      sortOrder: 0,
    },
    {
      id: 'sf_high',
      name: 'High Priority',
      icon: 'flag-outline',
      color: '#EF4444',
      criteria: JSON.stringify({ priority: 3, onlyPending: true }),
      sortOrder: 1,
    },
    {
      id: 'sf_dsa_tag',
      name: '#dsa Focus',
      icon: 'code-slash-outline',
      color: '#6366F1',
      criteria: JSON.stringify({ tagName: 'dsa', onlyPending: true }),
      sortOrder: 2,
    },
  ];

  await db.withTransactionAsync(async () => {
    for (const f of defaults) {
      await db.runAsync(
        `INSERT OR IGNORE INTO smart_filters (
          id, name, icon, color, criteria_json, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [f.id, f.name, f.icon, f.color, f.criteria, f.sortOrder, now]
      );
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('smart_filters_seeded', '1')`
    );
  });
}

/**
 * Seeds the 90-day Personal Finance & Investing To-Do curriculum once.
 */
export async function seedFinanceTasksIfNeeded(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'finance_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO finance_tasks (
        id, day_num, week_num, module, topic, study_task, practice_task,
        source, minutes, is_completed, completed_at, notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, '', ?)`
    );
    try {
      for (const item of SEED_FINANCE_TASKS) {
        await stmt.executeAsync([
          item.id,
          item.dayNum,
          item.weekNum,
          item.module,
          item.topic,
          item.studyTask,
          item.practiceTask,
          item.source,
          item.minutes,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('finance_seeded', '1')`
    );
  });
}

/**
 * Seeds the 144 TakeUForward TCS NQT Coding Sheet questions into tcs_questions once.
 */
export async function seedTcsQuestionsIfNeeded(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS tcs_questions (
      id TEXT PRIMARY KEY NOT NULL,
      subtopic TEXT NOT NULL,
      title TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'Medium' CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
      url TEXT NOT NULL DEFAULT '',
      is_completed INTEGER NOT NULL DEFAULT 0,
      revisit INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tcs_questions_order ON tcs_questions(sort_order);
  `);

  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'tcs_questions_seeded'`
  );
  if (row?.value === '1') {
    return;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR IGNORE INTO tcs_questions (
        id, subtopic, title, difficulty, url, is_completed, revisit, notes, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, 0, 0, '', ?, ?)`
    );
    try {
      for (let i = 0; i < SEED_TCS_QUESTIONS.length; i += 1) {
        const item = SEED_TCS_QUESTIONS[i];
        await stmt.executeAsync([
          item.id,
          item.subtopic,
          item.title,
          item.difficulty,
          item.url,
          i + 1,
          now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('tcs_questions_seeded', '1')`
    );
  });
}
