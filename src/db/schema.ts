export const SCHEMA_VERSION = 1;

/**
 * Full SQLite DDL covering all 3 phases of PrepTick.
 * Phase 1 actively uses: app_meta, lists, tasks, subtasks, tags, task_tags, task_reminders.
 * Phases 2 & 3 tables (focus_sessions, placement_questions, habits, habit_logs, smart_filters)
 * are created upfront so future phases add zero breaking migrations.
 */
export const CREATE_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lists (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#4F46E5',
  icon TEXT NOT NULL DEFAULT 'list-outline',
  is_default INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY NOT NULL,
  list_id TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  priority INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  due_time TEXT,
  repeat_rule TEXT NOT NULL DEFAULT 'none',
  repeat_interval INTEGER NOT NULL DEFAULT 1,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  is_urgent INTEGER NOT NULL DEFAULT 0,
  is_important INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS subtasks (
  id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL,
  title TEXT NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#64748B',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS task_tags (
  task_id TEXT NOT NULL,
  tag_id TEXT NOT NULL,
  PRIMARY KEY (task_id, tag_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS task_reminders (
  id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL,
  remind_at TEXT NOT NULL,
  offset_minutes INTEGER,
  notification_id TEXT,
  is_fired INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

-- Phase 2: Focus Timer & Placement Tracker
CREATE TABLE IF NOT EXISTS focus_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('pomodoro', 'stopwatch')),
  planned_seconds INTEGER,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS placement_questions (
  id TEXT PRIMARY KEY NOT NULL,
  topic TEXT NOT NULL CHECK (topic IN ('DSA', 'SQL', 'Aptitude', 'CS Fundamentals', 'Other')),
  subtopic TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  status TEXT NOT NULL DEFAULT 'Solved' CHECK (status IN ('Solved', 'Attempted', 'To Solve')),
  revisit INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  solved_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Phase 3: Habits & Smart Filters
CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#34D399',
  icon TEXT NOT NULL DEFAULT 'flame-outline',
  target_days_per_week INTEGER NOT NULL DEFAULT 7,
  reminder_time TEXT,
  notification_id TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS habit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  habit_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('done', 'skipped')),
  created_at TEXT NOT NULL,
  UNIQUE (habit_id, log_date),
  FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS smart_filters (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'funnel-outline',
  color TEXT NOT NULL DEFAULT '#4F46E5',
  criteria_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  company_type TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  ctc_label TEXT NOT NULL DEFAULT 'N/A',
  ctc_max_lpa REAL NOT NULL DEFAULT 0,
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('High', 'Medium', 'Low')),
  careers_url TEXT NOT NULL DEFAULT '',
  link_type TEXT NOT NULL DEFAULT 'Careers',
  is_bookmarked INTEGER NOT NULL DEFAULT 0,
  application_status TEXT NOT NULL DEFAULT 'Not Applied' CHECK (application_status IN ('Not Applied', 'Applied', 'Interview', 'Offer', 'Rejected')),
  notes TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_questions (
  id TEXT PRIMARY KEY NOT NULL,
  level_num INTEGER NOT NULL,
  level_title TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'Medium' CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  question TEXT NOT NULL,
  answer_notes TEXT NOT NULL DEFAULT '',
  is_prepared INTEGER NOT NULL DEFAULT 0,
  revisit INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS llm_questions (
  id TEXT PRIMARY KEY NOT NULL,
  category_num INTEGER NOT NULL,
  category_title TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'Medium' CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  question TEXT NOT NULL,
  answer_notes TEXT NOT NULL DEFAULT '',
  is_prepared INTEGER NOT NULL DEFAULT 0,
  revisit INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS aptitude_topics (
  id TEXT PRIMARY KEY NOT NULL,
  section TEXT NOT NULL CHECK (section IN ('Quant', 'Reasoning', 'Verbal')),
  topic TEXT NOT NULL,
  tier INTEGER NOT NULL CHECK (tier IN (1, 2, 3)),
  priority TEXT NOT NULL CHECK (priority IN ('High', 'Medium', 'Low')),
  day_range TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'In Progress', 'Completed')),
  revisit INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resources (
  id TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  logo_domain TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#6366F1',
  is_unverified INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT,
  company_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'SDE / AI Intern',
  stage TEXT NOT NULL DEFAULT 'Applied' CHECK (stage IN ('Wishlist', 'Applied', 'OA / Test', 'Interview', 'Offer', 'Rejected')),
  ctc_or_stipend TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'Careers Page',
  job_url TEXT NOT NULL DEFAULT '',
  applied_date TEXT NOT NULL,
  next_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  subtopic TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL CHECK (format IN ('mcq', 'written')),
  question_count INTEGER NOT NULL,
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_count INTEGER NOT NULL DEFAULT 0,
  score_pct INTEGER NOT NULL DEFAULT 0,
  check_as_you_go INTEGER NOT NULL DEFAULT 1,
  time_limit_seconds INTEGER,
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  questions_json TEXT NOT NULL,
  answers_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS finance_tasks (
  id TEXT PRIMARY KEY NOT NULL,
  day_num INTEGER NOT NULL,
  week_num INTEGER NOT NULL,
  module TEXT NOT NULL,
  topic TEXT NOT NULL,
  study_task TEXT NOT NULL,
  practice_task TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  minutes INTEGER NOT NULL DEFAULT 30,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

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

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date, is_completed);
CREATE INDEX IF NOT EXISTS idx_tasks_list_id ON tasks(list_id, is_completed);
CREATE INDEX IF NOT EXISTS idx_subtasks_task_id ON subtasks(task_id);
CREATE INDEX IF NOT EXISTS idx_task_reminders_task_id ON task_reminders(task_id);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_started_at ON focus_sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_placement_topic_revisit ON placement_questions(topic, revisit);
CREATE INDEX IF NOT EXISTS idx_habit_logs_date ON habit_logs(log_date);
CREATE INDEX IF NOT EXISTS idx_companies_priority ON companies(priority, ctc_max_lpa);
CREATE INDEX IF NOT EXISTS idx_resume_questions_level ON resume_questions(level_num, sort_order);
CREATE INDEX IF NOT EXISTS idx_llm_questions_cat ON llm_questions(category_num, sort_order);
CREATE INDEX IF NOT EXISTS idx_aptitude_priority ON aptitude_topics(tier, sort_order);
CREATE INDEX IF NOT EXISTS idx_resources_cat ON resources(category, sort_order);
CREATE INDEX IF NOT EXISTS idx_applications_stage ON applications(stage, applied_date);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_created ON quiz_attempts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_finance_tasks_day ON finance_tasks(week_num, day_num);
`;
