export type Priority = 0 | 1 | 2 | 3; // 0: None, 1: Low, 2: Medium, 3: High

export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export type ThemeMode = 'light' | 'dark';

export interface TaskList {
  id: string;
  name: string;
  color: string;
  icon: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  pendingCount?: number;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface TaskReminder {
  id: string;
  taskId: string;
  /** Local ISO-like timestamp YYYY-MM-DDTHH:mm */
  remindAt: string;
  /** Optional relative offset in minutes before due date/time */
  offsetMinutes: number | null;
  notificationId: string | null;
  isFired: boolean;
  createdAt: string;
}

export interface Task {
  id: string;
  listId: string;
  title: string;
  notes: string;
  priority: Priority;
  /** Local date string YYYY-MM-DD or null */
  dueDate: string | null;
  /** Local 24h time HH:mm or null */
  dueTime: string | null;
  repeatRule: RepeatRule;
  repeatInterval: number;
  isCompleted: boolean;
  completedAt: string | null;
  isUrgent: boolean;
  isImportant: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskWithRelations extends Task {
  listName: string;
  listColor: string;
  listIcon: string;
  subtasks: Subtask[];
  tags: Tag[];
  reminders: TaskReminder[];
}

export interface RoutineSettings {
  morningPlanEnabled: boolean;
  morningPlanTime: string; // HH:mm
  nightReviewEnabled: boolean;
  nightReviewTime: string; // HH:mm
}

export interface DailyStudyGoals {
  focusMinutesGoal: number;
  problemsGoal: number;
}

export interface TaskInput {
  id?: string;
  listId: string;
  title: string;
  notes?: string;
  priority?: Priority;
  dueDate?: string | null;
  dueTime?: string | null;
  repeatRule?: RepeatRule;
  repeatInterval?: number;
  isUrgent?: boolean;
  isImportant?: boolean;
  subtasks?: Array<{ id?: string; title: string; isCompleted?: boolean }>;
  tagNames?: string[];
  reminders?: Array<{ id?: string; remindAt: string; offsetMinutes?: number | null }>;
}

// --- Phase 2 & 3 Types (Schema-ready) ---

export interface FocusSession {
  id: string;
  taskId: string | null;
  mode: 'pomodoro' | 'stopwatch';
  plannedSeconds: number | null;
  durationSeconds: number;
  startedAt: string;
  endedAt: string;
  notes: string;
}

export type PlacementTopic = 'DSA' | 'SQL' | 'Aptitude' | 'CS Fundamentals' | 'Other';
export type QuestionDifficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestionStatus = 'Solved' | 'Attempted' | 'To Solve';

export interface PlacementQuestion {
  id: string;
  topic: PlacementTopic;
  subtopic: string;
  title: string;
  platform: string;
  url: string;
  difficulty: QuestionDifficulty;
  status: QuestionStatus;
  revisit: boolean;
  notes: string;
  solvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Habit {
  id: string;
  title: string;
  color: string;
  icon: string;
  targetDaysPerWeek: number;
  reminderTime: string | null;
  notificationId: string | null;
  isArchived: boolean;
  createdAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  logDate: string; // YYYY-MM-DD
  status: 'done' | 'skipped';
  createdAt: string;
}

export type SmartDateFilter = 'any' | 'overdue' | 'today' | 'next7days' | 'no_date';

export interface SmartFilterCriteria {
  priority?: Priority | null;
  tagName?: string | null;
  dateRange?: SmartDateFilter;
  listId?: string | null;
  onlyPending?: boolean;
}

export interface SmartFilter {
  id: string;
  name: string;
  icon: string;
  color: string;
  criteriaJson: string;
  sortOrder: number;
  createdAt: string;
}

export type CompanyPriority = 'High' | 'Medium' | 'Low';
export type ApplicationStatus = 'Not Applied' | 'Applied' | 'Interview' | 'Offer' | 'Rejected';

export interface Company {
  id: string;
  name: string;
  companyType: string;
  domain: string;
  ctcLabel: string;
  ctcMaxLpa: number;
  priority: CompanyPriority;
  careersUrl: string;
  linkType: 'Careers' | 'Search' | 'Website';
  isBookmarked: boolean;
  applicationStatus: ApplicationStatus;
  notes: string;
  sortOrder: number;
  updatedAt: string;
}

export interface ResumeQuestion {
  id: string;
  levelNum: number;
  levelTitle: string;
  difficulty: QuestionDifficulty;
  question: string;
  answerNotes: string;
  isPrepared: boolean;
  revisit: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface LlmQuestion {
  id: string;
  categoryNum: number;
  categoryTitle: string;
  difficulty: QuestionDifficulty;
  question: string;
  answerNotes: string;
  isPrepared: boolean;
  revisit: boolean;
  sortOrder: number;
  updatedAt: string;
}

export type AptitudeSection = 'Quant' | 'Reasoning' | 'Verbal';
export type AptitudeStatus = 'Not Started' | 'In Progress' | 'Completed';

export interface AptitudeTopicItem {
  id: string;
  section: AptitudeSection;
  topic: string;
  tier: 1 | 2 | 3;
  priority: CompanyPriority;
  dayRange: string;
  status: AptitudeStatus;
  revisit: boolean;
  notes: string;
  sortOrder: number;
  updatedAt: string;
}

export interface ResourceItem {
  id: string;
  category: string;
  name: string;
  description: string;
  url: string;
  logoDomain: string;
  accentColor: string;
  isUnverified: boolean;
  isPinned: boolean;
  sortOrder: number;
  updatedAt: string;
}

export type ApplicationStage =
  | 'Wishlist'
  | 'Applied'
  | 'OA / Test'
  | 'Interview'
  | 'Offer'
  | 'Rejected';

export interface JobApplication {
  id: string;
  companyId: string | null;
  companyName: string;
  role: string;
  stage: ApplicationStage;
  ctcOrStipend: string;
  source: string;
  jobUrl: string;
  appliedDate: string; // YYYY-MM-DD
  nextDate: string | null; // YYYY-MM-DD or null
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  provider: 'google' | 'guest';
  signedInAt: string;
}

export type QuizQuestionFormat = 'mcq' | 'written';

export interface QuizQuestionItem {
  id: string;
  format: QuizQuestionFormat;
  topic: string;
  difficulty: QuestionDifficulty;
  question: string;
  options?: string[];
  correctIndex?: number;
  idealAnswer: string;
  explanation: string;
}

export interface QuizAnswerRecord {
  questionId: string;
  selectedIndex?: number | null;
  writtenAnswer?: string;
  isCorrect: boolean;
  aiFeedback?: string;
}

export interface QuizAttempt {
  id: string;
  title: string;
  subject: string;
  subtopic: string;
  format: QuizQuestionFormat;
  questionCount: number;
  correctCount: number;
  totalCount: number;
  scorePct: number;
  checkAsYouGo: boolean;
  timeLimitSeconds: number | null;
  elapsedSeconds: number;
  questions: QuizQuestionItem[];
  answers: QuizAnswerRecord[];
  createdAt: string;
}

export interface FinanceTaskItem {
  id: string;
  dayNum: number;
  weekNum: number;
  module: string;
  topic: string;
  studyTask: string;
  practiceTask: string;
  source: string;
  minutes: number;
  isCompleted: boolean;
  completedAt: string | null;
  notes: string;
  updatedAt: string;
}

export interface TcsQuestion {
  id: string;
  subtopic: string;
  title: string;
  difficulty: QuestionDifficulty;
  url: string;
  isCompleted: boolean;
  revisit: boolean;
  notes: string;
  sortOrder: number;
  updatedAt: string;
}
