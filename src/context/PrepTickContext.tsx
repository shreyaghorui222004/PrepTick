import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  seedAptitudeIfNeeded,
  seedCompaniesIfNeeded,
  seedDatabaseIfNeeded,
  seedDsaSheetIfNeeded,
  seedHabitsIfNeeded,
  seedLlmQuestionsIfNeeded,
  seedPlacementSampleIfNeeded,
  seedResourcesIfNeeded,
  seedResumeQuestionsIfNeeded,
  seedSmartFiltersIfNeeded,
  seedSqlSheetIfNeeded,
  seedFinanceTasksIfNeeded,
} from '../db/seed';
import { getAllLists, createList, updateList, deleteList } from '../db/repositories/listsRepo';
import {
  deleteTask,
  getAllTags,
  getAllTasks,
  rescheduleOverdueToDate,
  saveTask as repoSaveTask,
  toggleSubtaskCompleted,
  toggleTaskCompleted,
} from '../db/repositories/tasksRepo';
import {
  deleteTaskReminderById,
  getUpcomingTaskReminders,
  UpcomingReminderItem,
} from '../db/repositories/remindersRepo';
import {
  getAccentColor,
  getAuthUser,
  getDailyGoals,
  getGoogleClientIds,
  getGroqApiKey,
  getGroqModel,
  getRoutineSettings,
  saveAccentColor,
  saveAuthUser,
  saveDailyGoals,
  saveGoogleClientIds,
  saveGroqApiKey,
  saveGroqModel,
  saveRoutineSettings,
} from '../db/repositories/settingsRepo';
import { signOutNativeGoogle } from '../services/googleAuth';
import {
  computeQuizAnalytics,
  deleteQuizAttempt,
  getAllQuizAttempts,
  QuizAnalyticsSummary,
  saveQuizAttempt,
} from '../db/repositories/quizRepo';
import {
  exportAllDataToJson,
  PrepTickBackupPayload,
  restoreFromBackupPayload,
} from '../db/repositories/backupRepo';
import {
  deleteSmartFilter,
  getAllSmartFilters,
  saveSmartFilter,
} from '../db/repositories/filtersRepo';
import {
  createFocusSession,
  deleteFocusSession,
  FocusSessionWithTask,
  getRecentFocusSessions,
} from '../db/repositories/focusRepo';
import {
  cycleQuestionStatus,
  deletePlacementQuestion,
  getAllPlacementQuestions,
  PlacementQuestionInput,
  savePlacementQuestion,
  toggleQuestionRevisit,
} from '../db/repositories/placementRepo';
import { getStudyStatsSummary, StudyStatsSummary } from '../db/repositories/statsRepo';
import {
  addCompany,
  deleteCompany,
  getAllCompanies,
  toggleCompanyBookmark,
  updateCompanyPriority,
  updateCompanyStatus,
} from '../db/repositories/careersRepo';
import {
  deleteLlmQuestion,
  getAllLlmQuestions,
  saveLlmQuestion,
  toggleLlmPrepared,
  toggleLlmRevisit,
} from '../db/repositories/llmRepo';
import {
  deleteResumeQuestion,
  getAllResumeQuestions,
  saveResumeQuestion,
  toggleResumePrepared,
  toggleResumeRevisit,
} from '../db/repositories/resumeRepo';
import {
  deleteAptitudeTopic,
  getAllAptitudeTopics,
  saveAptitudeTopic,
  toggleAptitudeRevisit,
  updateAptitudePriority,
  updateAptitudeStatus,
} from '../db/repositories/aptitudeRepo';
import {
  deleteResource,
  getAllResources,
  saveResource,
  toggleResourcePin,
} from '../db/repositories/resourcesRepo';
import {
  deleteApplication,
  getAllApplications,
  saveApplication,
  syncApplicationFromCompany,
  updateApplicationStage,
} from '../db/repositories/applicationsRepo';
import {
  deleteHabit,
  getAllHabitsWithStats,
  HabitWithStats,
  saveHabit,
  toggleHabitLogForDate,
} from '../db/repositories/habitsRepo';
import {
  deleteFinanceTask,
  getAllFinanceTasks,
  saveCustomFinanceTask,
  toggleFinanceTaskCompleted,
  updateFinanceTaskNotes,
} from '../db/repositories/financeRepo';
import {
  cancelScheduledNotification,
  getNotificationPermissionStatus,
  initializeNotifications,
  syncDailyRoutineNotifications,
} from '../services/notifications';
import {
  ApplicationStage,
  ApplicationStatus,
  AptitudeSection,
  AptitudeStatus,
  AptitudeTopicItem,
  AuthUser,
  Company,
  CompanyPriority,
  DailyStudyGoals,
  FinanceTaskItem,
  JobApplication,
  LlmQuestion,
  PlacementQuestion,
  QuestionDifficulty,
  QuestionStatus,
  QuizAnswerRecord,
  QuizAttempt,
  QuizQuestionFormat,
  QuizQuestionItem,
  ResourceItem,
  ResumeQuestion,
  RoutineSettings,
  SmartFilter,
  SmartFilterCriteria,
  Tag,
  TaskInput,
  TaskList,
  TaskWithRelations,
} from '../types/models';
import { toLocalDateString } from '../utils/date';

interface PrepTickContextValue {
  isReady: boolean;
  isRefreshing: boolean;
  tasks: TaskWithRelations[];
  lists: TaskList[];
  tags: Tag[];
  upcomingReminders: UpcomingReminderItem[];
  routineSettings: RoutineSettings;
  dailyGoals: DailyStudyGoals;
  accentColor: string;
  notificationsGranted: boolean;
  smartFilters: SmartFilter[];
  quizAttempts: QuizAttempt[];
  quizAnalytics: QuizAnalyticsSummary;
  groqApiKey: string;
  groqModel: string;
  authUser: AuthUser | null;
  googleClientIds: { androidClientId: string; webClientId: string };
  focusSessions: FocusSessionWithTask[];
  placementQuestions: PlacementQuestion[];
  companies: Company[];
  resumeQuestions: ResumeQuestion[];
  llmQuestions: LlmQuestion[];
  aptitudeTopics: AptitudeTopicItem[];
  resources: ResourceItem[];
  applications: JobApplication[];
  habits: HabitWithStats[];
  financeTasks: FinanceTaskItem[];
  stats: StudyStatsSummary | null;
  refreshAll: () => Promise<void>;
  saveTask: (input: TaskInput) => Promise<void>;
  toggleTask: (task: TaskWithRelations) => Promise<void>;
  toggleSubtask: (subtaskId: string, nextCompleted: boolean) => Promise<void>;
  removeTask: (task: TaskWithRelations) => Promise<void>;
  rescheduleOverdueToToday: (overdueTasks: TaskWithRelations[]) => Promise<void>;
  addList: (input: { name: string; color: string; icon: string }) => Promise<void>;
  editList: (id: string, input: { name: string; color: string; icon: string }) => Promise<void>;
  removeList: (id: string) => Promise<void>;
  updateRoutineSettings: (settings: RoutineSettings) => Promise<void>;
  updateDailyGoals: (goals: DailyStudyGoals) => Promise<void>;
  updateAccentColor: (color: string) => Promise<void>;
  saveSmartFilterItem: (input: {
    id?: string;
    name: string;
    icon?: string;
    color: string;
    criteria: SmartFilterCriteria;
  }) => Promise<void>;
  removeSmartFilterItem: (id: string) => Promise<void>;
  exportBackupJson: () => Promise<{ json: string; counts: Record<string, number> }>;
  restoreFromBackup: (payload: PrepTickBackupPayload) => Promise<Record<string, number>>;
  saveNewQuizAttempt: (input: {
    id?: string;
    title: string;
    subject: string;
    subtopic: string;
    format: QuizQuestionFormat;
    questionCount: number;
    correctCount: number;
    totalCount: number;
    checkAsYouGo: boolean;
    timeLimitSeconds: number | null;
    elapsedSeconds: number;
    questions: QuizQuestionItem[];
    answers: QuizAnswerRecord[];
  }) => Promise<string>;
  removeQuizAttempt: (id: string) => Promise<void>;
  updateGroqConfig: (config: { apiKey: string; model: string }) => Promise<void>;
  signInUser: (user: AuthUser) => Promise<void>;
  signOutUser: () => Promise<void>;
  updateGoogleClientIds: (ids: { androidClientId: string; webClientId: string }) => Promise<void>;
  removeReminder: (reminderId: string) => Promise<void>;
  requestNotificationPermissions: () => Promise<boolean>;
  logFocusSession: (input: {
    taskId: string | null;
    mode: 'pomodoro' | 'stopwatch';
    plannedSeconds: number | null;
    durationSeconds: number;
    startedAt: string;
    endedAt: string;
    notes?: string;
  }) => Promise<void>;
  removeFocusSession: (id: string) => Promise<void>;
  saveQuestion: (input: PlacementQuestionInput) => Promise<void>;
  toggleRevisit: (id: string, nextRevisit: boolean) => Promise<void>;
  changeQuestionStatus: (id: string, nextStatus: QuestionStatus) => Promise<void>;
  removeQuestion: (id: string) => Promise<void>;
  setCompanyPriority: (id: string, priority: CompanyPriority) => Promise<void>;
  toggleBookmarkCompany: (id: string, nextBookmarked: boolean) => Promise<void>;
  setCompanyApplicationStatus: (
    id: string,
    status: ApplicationStatus,
    notes?: string
  ) => Promise<void>;
  createCustomCompany: (input: {
    name: string;
    companyType: string;
    domain: string;
    ctcLabel: string;
    priority: CompanyPriority;
    careersUrl: string;
    notes?: string;
  }) => Promise<void>;
  removeCompany: (id: string) => Promise<void>;
  toggleResumeQuestionPrepared: (id: string, nextPrepared: boolean) => Promise<void>;
  toggleResumeQuestionRevisit: (id: string, nextRevisit: boolean) => Promise<void>;
  saveResumeItem: (input: {
    id?: string;
    levelNum: number;
    levelTitle: string;
    difficulty: QuestionDifficulty;
    question: string;
    answerNotes: string;
    isPrepared: boolean;
    revisit: boolean;
  }) => Promise<void>;
  removeResumeItem: (id: string) => Promise<void>;
  toggleLlmQuestionPrepared: (id: string, nextPrepared: boolean) => Promise<void>;
  toggleLlmQuestionRevisit: (id: string, nextRevisit: boolean) => Promise<void>;
  saveLlmItem: (input: {
    id?: string;
    categoryNum: number;
    categoryTitle: string;
    difficulty: QuestionDifficulty;
    question: string;
    answerNotes: string;
    isPrepared: boolean;
    revisit: boolean;
  }) => Promise<void>;
  removeLlmItem: (id: string) => Promise<void>;
  setAptitudeTopicStatus: (id: string, status: AptitudeStatus) => Promise<void>;
  setAptitudeTopicPriority: (id: string, priority: CompanyPriority) => Promise<void>;
  toggleAptitudeTopicRevisit: (id: string, nextRevisit: boolean) => Promise<void>;
  saveAptitudeItem: (input: {
    id?: string;
    section: AptitudeSection;
    topic: string;
    priority: CompanyPriority;
    dayRange: string;
    status: AptitudeStatus;
    revisit: boolean;
    notes: string;
  }) => Promise<void>;
  removeAptitudeItem: (id: string) => Promise<void>;
  toggleResourcePinned: (id: string, nextPinned: boolean) => Promise<void>;
  saveResourceItem: (input: {
    id?: string;
    category: string;
    name: string;
    description: string;
    url: string;
    isPinned?: boolean;
  }) => Promise<void>;
  removeResourceItem: (id: string) => Promise<void>;
  saveJobApplication: (input: {
    id?: string;
    companyId?: string | null;
    companyName: string;
    role: string;
    stage: ApplicationStage;
    ctcOrStipend?: string;
    source?: string;
    jobUrl?: string;
    appliedDate?: string;
    nextDate?: string | null;
    notes?: string;
  }) => Promise<void>;
  setJobApplicationStage: (id: string, stage: ApplicationStage) => Promise<void>;
  removeJobApplication: (id: string) => Promise<void>;
  toggleHabitDay: (habitId: string, dateStr: string) => Promise<void>;
  saveHabitItem: (input: {
    id?: string;
    title: string;
    color: string;
    icon: string;
    targetDaysPerWeek: number;
    reminderTime: string | null;
  }) => Promise<void>;
  removeHabitItem: (id: string) => Promise<void>;
  toggleFinanceTask: (id: string, nextCompleted: boolean) => Promise<void>;
  saveFinanceNotes: (id: string, notes: string) => Promise<void>;
  saveFinanceTaskItem: (input: {
    id?: string;
    module: string;
    topic: string;
    studyTask: string;
    practiceTask: string;
    source: string;
    minutes: number;
  }) => Promise<void>;
  removeFinanceTaskItem: (id: string) => Promise<void>;
}

const DEFAULT_ROUTINE: RoutineSettings = {
  morningPlanEnabled: true,
  morningPlanTime: '08:00',
  nightReviewEnabled: true,
  nightReviewTime: '21:30',
};

const DEFAULT_GOALS: DailyStudyGoals = {
  focusMinutesGoal: 180,
  problemsGoal: 3,
};

const PrepTickContext = createContext<PrepTickContextValue | null>(null);

export const PrepTickProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isReady, setIsReady] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [tasks, setTasks] = useState<TaskWithRelations[]>([]);
  const [lists, setLists] = useState<TaskList[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<UpcomingReminderItem[]>([]);
  const [routineSettings, setRoutineSettings] = useState<RoutineSettings>(DEFAULT_ROUTINE);
  const [dailyGoals, setDailyGoals] = useState<DailyStudyGoals>(DEFAULT_GOALS);
  const [accentColor, setAccentColor] = useState<string>('#6366F1');
  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [smartFilters, setSmartFilters] = useState<SmartFilter[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [quizAnalytics, setQuizAnalytics] = useState<QuizAnalyticsSummary>(() =>
    computeQuizAnalytics([])
  );
  const [groqApiKey, setGroqApiKey] = useState<string>('');
  const [groqModel, setGroqModel] = useState<string>('llama-3.3-70b-versatile');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [googleClientIds, setGoogleClientIds] = useState<{
    androidClientId: string;
    webClientId: string;
  }>({ androidClientId: '', webClientId: '' });
  const [focusSessions, setFocusSessions] = useState<FocusSessionWithTask[]>([]);
  const [placementQuestions, setPlacementQuestions] = useState<PlacementQuestion[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [resumeQuestions, setResumeQuestions] = useState<ResumeQuestion[]>([]);
  const [llmQuestions, setLlmQuestions] = useState<LlmQuestion[]>([]);
  const [aptitudeTopics, setAptitudeTopics] = useState<AptitudeTopicItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [habits, setHabits] = useState<HabitWithStats[]>([]);
  const [financeTasks, setFinanceTasks] = useState<FinanceTaskItem[]>([]);
  const [stats, setStats] = useState<StudyStatsSummary | null>(null);

  const loadData = useCallback(async () => {
    const [
      allTasks,
      allLists,
      allTags,
      reminders,
      routine,
      goals,
      savedAccent,
      granted,
      allFilters,
      sessions,
      questions,
      allCompanies,
      allResume,
      allLlm,
      allAptitude,
      allResources,
      allApplications,
      allHabits,
      allFinanceTasks,
      allQuizAttempts,
      savedGroqKey,
      savedGroqModel,
      savedAuthUser,
      savedGoogleIds,
      summary,
    ] = await Promise.all([
      getAllTasks(),
      getAllLists(),
      getAllTags(),
      getUpcomingTaskReminders(),
      getRoutineSettings(),
      getDailyGoals(),
      getAccentColor(),
      getNotificationPermissionStatus(),
      getAllSmartFilters(),
      getRecentFocusSessions(30),
      getAllPlacementQuestions(),
      getAllCompanies(),
      getAllResumeQuestions(),
      getAllLlmQuestions(),
      getAllAptitudeTopics(),
      getAllResources(),
      getAllApplications(),
      getAllHabitsWithStats(),
      getAllFinanceTasks(),
      getAllQuizAttempts(),
      getGroqApiKey(),
      getGroqModel(),
      getAuthUser(),
      getGoogleClientIds(),
      getStudyStatsSummary(),
    ]);
    setTasks(allTasks);
    setLists(allLists);
    setTags(allTags);
    setUpcomingReminders(reminders);
    setRoutineSettings(routine);
    setDailyGoals(goals);
    setAccentColor(savedAccent);
    setNotificationsGranted(granted);
    setSmartFilters(allFilters);
    setFocusSessions(sessions);
    setPlacementQuestions(questions);
    setCompanies(allCompanies);
    setResumeQuestions(allResume);
    setLlmQuestions(allLlm);
    setAptitudeTopics(allAptitude);
    setResources(allResources);
    setApplications(allApplications);
    setHabits(allHabits);
    setFinanceTasks(allFinanceTasks);
    setQuizAttempts(allQuizAttempts);
    setQuizAnalytics(computeQuizAnalytics(allQuizAttempts));
    setGroqApiKey(savedGroqKey);
    setGroqModel(savedGroqModel);
    setAuthUser(savedAuthUser);
    setGoogleClientIds(savedGoogleIds);
    setStats(summary);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await seedDatabaseIfNeeded();
        await seedPlacementSampleIfNeeded();
        await seedCompaniesIfNeeded();
        await seedResumeQuestionsIfNeeded();
        await seedDsaSheetIfNeeded();
        await seedAptitudeIfNeeded();
        await seedResourcesIfNeeded();
        await seedSqlSheetIfNeeded();
        await seedHabitsIfNeeded();
        await seedLlmQuestionsIfNeeded();
        await seedSmartFiltersIfNeeded();
        await seedFinanceTasksIfNeeded();
        if (mounted) {
          await loadData();
          setIsReady(true);
        }
      } catch (err) {
        console.error('PrepTick database initialization error:', err);
        if (mounted) {
          setIsReady(true);
        }
        return;
      }

      try {
        const granted = await initializeNotifications();
        if (mounted) {
          setNotificationsGranted(granted);
        }
        if (granted) {
          const routine = await getRoutineSettings();
          await syncDailyRoutineNotifications(routine);
        }
      } catch (err) {
        console.warn('PrepTick notification initialization warning:', err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadData]);

  const refreshAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadData();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadData]);

  const saveTask = useCallback(
    async (input: TaskInput) => {
      await repoSaveTask(input);
      await loadData();
    },
    [loadData]
  );

  const toggleTask = useCallback(
    async (task: TaskWithRelations) => {
      await toggleTaskCompleted(task);
      await loadData();
    },
    [loadData]
  );

  const toggleSubtask = useCallback(
    async (subtaskId: string, nextCompleted: boolean) => {
      await toggleSubtaskCompleted(subtaskId, nextCompleted);
      await loadData();
    },
    [loadData]
  );

  const removeTask = useCallback(
    async (task: TaskWithRelations) => {
      await deleteTask(task);
      await loadData();
    },
    [loadData]
  );

  const rescheduleOverdueToToday = useCallback(
    async (overdueTasks: TaskWithRelations[]) => {
      await rescheduleOverdueToDate(overdueTasks, toLocalDateString());
      await loadData();
    },
    [loadData]
  );

  const addList = useCallback(
    async (input: { name: string; color: string; icon: string }) => {
      await createList(input);
      await loadData();
    },
    [loadData]
  );

  const editList = useCallback(
    async (id: string, input: { name: string; color: string; icon: string }) => {
      await updateList(id, input);
      await loadData();
    },
    [loadData]
  );

  const removeList = useCallback(
    async (id: string) => {
      await deleteList(id);
      await loadData();
    },
    [loadData]
  );

  const updateRoutineSettings = useCallback(
    async (settings: RoutineSettings) => {
      await saveRoutineSettings(settings);
      await syncDailyRoutineNotifications(settings);
      await loadData();
    },
    [loadData]
  );

  const updateDailyGoals = useCallback(
    async (goals: DailyStudyGoals) => {
      await saveDailyGoals(goals);
      await loadData();
    },
    [loadData]
  );

  const updateAccentColor = useCallback(
    async (color: string) => {
      setAccentColor(color);
      await saveAccentColor(color);
    },
    []
  );

  const saveSmartFilterItem = useCallback(
    async (input: {
      id?: string;
      name: string;
      icon?: string;
      color: string;
      criteria: SmartFilterCriteria;
    }) => {
      await saveSmartFilter(input);
      await loadData();
    },
    [loadData]
  );

  const removeSmartFilterItem = useCallback(
    async (id: string) => {
      await deleteSmartFilter(id);
      await loadData();
    },
    [loadData]
  );

  const exportBackupJson = useCallback(async () => {
    return exportAllDataToJson();
  }, []);

  const restoreFromBackup = useCallback(
    async (payload: PrepTickBackupPayload) => {
      const counts = await restoreFromBackupPayload(payload);
      await loadData();
      const routine = await getRoutineSettings();
      await syncDailyRoutineNotifications(routine);
      return counts;
    },
    [loadData]
  );

  const saveNewQuizAttempt = useCallback(
    async (input: {
      id?: string;
      title: string;
      subject: string;
      subtopic: string;
      format: QuizQuestionFormat;
      questionCount: number;
      correctCount: number;
      totalCount: number;
      checkAsYouGo: boolean;
      timeLimitSeconds: number | null;
      elapsedSeconds: number;
      questions: QuizQuestionItem[];
      answers: QuizAnswerRecord[];
    }) => {
      const id = await saveQuizAttempt(input);
      await loadData();
      return id;
    },
    [loadData]
  );

  const removeQuizAttempt = useCallback(
    async (id: string) => {
      await deleteQuizAttempt(id);
      await loadData();
    },
    [loadData]
  );

  const updateGroqConfig = useCallback(
    async (config: { apiKey: string; model: string }) => {
      await saveGroqApiKey(config.apiKey);
      await saveGroqModel(config.model);
      setGroqApiKey(config.apiKey.trim());
      setGroqModel(config.model.trim() || 'llama-3.3-70b-versatile');
    },
    []
  );

  const signInUser = useCallback(async (user: AuthUser) => {
    await saveAuthUser(user);
    setAuthUser(user);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOutNativeGoogle();
    await saveAuthUser(null);
    setAuthUser(null);
  }, []);

  const updateGoogleClientIds = useCallback(
    async (ids: { androidClientId: string; webClientId: string }) => {
      await saveGoogleClientIds(ids);
      setGoogleClientIds({
        androidClientId: ids.androidClientId.trim(),
        webClientId: ids.webClientId.trim(),
      });
    },
    []
  );

  const removeReminder = useCallback(
    async (reminderId: string) => {
      const notifId = await deleteTaskReminderById(reminderId);
      await cancelScheduledNotification(notifId);
      await loadData();
    },
    [loadData]
  );

  const requestNotificationPermissions = useCallback(async () => {
    const granted = await initializeNotifications();
    setNotificationsGranted(granted);
    if (granted) {
      const routine = await getRoutineSettings();
      await syncDailyRoutineNotifications(routine);
    }
    return granted;
  }, []);

  const logFocusSession = useCallback(
    async (input: {
      taskId: string | null;
      mode: 'pomodoro' | 'stopwatch';
      plannedSeconds: number | null;
      durationSeconds: number;
      startedAt: string;
      endedAt: string;
      notes?: string;
    }) => {
      await createFocusSession(input);
      await loadData();
    },
    [loadData]
  );

  const removeFocusSession = useCallback(
    async (id: string) => {
      await deleteFocusSession(id);
      await loadData();
    },
    [loadData]
  );

  const saveQuestion = useCallback(
    async (input: PlacementQuestionInput) => {
      await savePlacementQuestion(input);
      await loadData();
    },
    [loadData]
  );

  const toggleRevisit = useCallback(
    async (id: string, nextRevisit: boolean) => {
      await toggleQuestionRevisit(id, nextRevisit);
      await loadData();
    },
    [loadData]
  );

  const changeQuestionStatus = useCallback(
    async (id: string, nextStatus: QuestionStatus) => {
      await cycleQuestionStatus(id, nextStatus);
      await loadData();
    },
    [loadData]
  );

  const removeQuestion = useCallback(
    async (id: string) => {
      await deletePlacementQuestion(id);
      await loadData();
    },
    [loadData]
  );

  const setCompanyPriority = useCallback(
    async (id: string, priority: CompanyPriority) => {
      await updateCompanyPriority(id, priority);
      await loadData();
    },
    [loadData]
  );

  const toggleBookmarkCompany = useCallback(
    async (id: string, nextBookmarked: boolean) => {
      await toggleCompanyBookmark(id, nextBookmarked);
      await loadData();
    },
    [loadData]
  );

  const setCompanyApplicationStatus = useCallback(
    async (id: string, status: ApplicationStatus, notes?: string) => {
      await updateCompanyStatus(id, status, notes);
      const comp = companies.find((c) => c.id === id);
      if (comp && status !== 'Not Applied') {
        await syncApplicationFromCompany({
          companyId: comp.id,
          companyName: comp.name,
          ctcLabel: comp.ctcLabel,
          careersUrl: comp.careersUrl,
          status,
          notes,
        });
      }
      await loadData();
    },
    [companies, loadData]
  );

  const createCustomCompany = useCallback(
    async (input: {
      name: string;
      companyType: string;
      domain: string;
      ctcLabel: string;
      priority: CompanyPriority;
      careersUrl: string;
      notes?: string;
    }) => {
      await addCompany(input);
      await loadData();
    },
    [loadData]
  );

  const removeCompany = useCallback(
    async (id: string) => {
      await deleteCompany(id);
      await loadData();
    },
    [loadData]
  );

  const toggleResumeQuestionPrepared = useCallback(
    async (id: string, nextPrepared: boolean) => {
      await toggleResumePrepared(id, nextPrepared);
      await loadData();
    },
    [loadData]
  );

  const toggleResumeQuestionRevisit = useCallback(
    async (id: string, nextRevisit: boolean) => {
      await toggleResumeRevisit(id, nextRevisit);
      await loadData();
    },
    [loadData]
  );

  const saveResumeItem = useCallback(
    async (input: {
      id?: string;
      levelNum: number;
      levelTitle: string;
      difficulty: QuestionDifficulty;
      question: string;
      answerNotes: string;
      isPrepared: boolean;
      revisit: boolean;
    }) => {
      await saveResumeQuestion(input);
      await loadData();
    },
    [loadData]
  );

  const removeResumeItem = useCallback(
    async (id: string) => {
      await deleteResumeQuestion(id);
      await loadData();
    },
    [loadData]
  );

  const toggleLlmQuestionPrepared = useCallback(
    async (id: string, nextPrepared: boolean) => {
      await toggleLlmPrepared(id, nextPrepared);
      await loadData();
    },
    [loadData]
  );

  const toggleLlmQuestionRevisit = useCallback(
    async (id: string, nextRevisit: boolean) => {
      await toggleLlmRevisit(id, nextRevisit);
      await loadData();
    },
    [loadData]
  );

  const saveLlmItem = useCallback(
    async (input: {
      id?: string;
      categoryNum: number;
      categoryTitle: string;
      difficulty: QuestionDifficulty;
      question: string;
      answerNotes: string;
      isPrepared: boolean;
      revisit: boolean;
    }) => {
      await saveLlmQuestion(input);
      await loadData();
    },
    [loadData]
  );

  const removeLlmItem = useCallback(
    async (id: string) => {
      await deleteLlmQuestion(id);
      await loadData();
    },
    [loadData]
  );

  const setAptitudeTopicStatus = useCallback(
    async (id: string, status: AptitudeStatus) => {
      await updateAptitudeStatus(id, status);
      await loadData();
    },
    [loadData]
  );

  const setAptitudeTopicPriority = useCallback(
    async (id: string, priority: CompanyPriority) => {
      await updateAptitudePriority(id, priority);
      await loadData();
    },
    [loadData]
  );

  const toggleAptitudeTopicRevisit = useCallback(
    async (id: string, nextRevisit: boolean) => {
      await toggleAptitudeRevisit(id, nextRevisit);
      await loadData();
    },
    [loadData]
  );

  const saveAptitudeItem = useCallback(
    async (input: {
      id?: string;
      section: AptitudeSection;
      topic: string;
      priority: CompanyPriority;
      dayRange: string;
      status: AptitudeStatus;
      revisit: boolean;
      notes: string;
    }) => {
      await saveAptitudeTopic(input);
      await loadData();
    },
    [loadData]
  );

  const removeAptitudeItem = useCallback(
    async (id: string) => {
      await deleteAptitudeTopic(id);
      await loadData();
    },
    [loadData]
  );

  const toggleResourcePinned = useCallback(
    async (id: string, nextPinned: boolean) => {
      await toggleResourcePin(id, nextPinned);
      await loadData();
    },
    [loadData]
  );

  const saveResourceItem = useCallback(
    async (input: {
      id?: string;
      category: string;
      name: string;
      description: string;
      url: string;
      isPinned?: boolean;
    }) => {
      await saveResource(input);
      await loadData();
    },
    [loadData]
  );

  const removeResourceItem = useCallback(
    async (id: string) => {
      await deleteResource(id);
      await loadData();
    },
    [loadData]
  );

  const saveJobApplication = useCallback(
    async (input: {
      id?: string;
      companyId?: string | null;
      companyName: string;
      role: string;
      stage: ApplicationStage;
      ctcOrStipend?: string;
      source?: string;
      jobUrl?: string;
      appliedDate?: string;
      nextDate?: string | null;
      notes?: string;
    }) => {
      await saveApplication(input);
      await loadData();
    },
    [loadData]
  );

  const setJobApplicationStage = useCallback(
    async (id: string, stage: ApplicationStage) => {
      await updateApplicationStage(id, stage);
      await loadData();
    },
    [loadData]
  );

  const removeJobApplication = useCallback(
    async (id: string) => {
      await deleteApplication(id);
      await loadData();
    },
    [loadData]
  );

  const toggleHabitDay = useCallback(
    async (habitId: string, dateStr: string) => {
      await toggleHabitLogForDate(habitId, dateStr);
      await loadData();
    },
    [loadData]
  );

  const saveHabitItem = useCallback(
    async (input: {
      id?: string;
      title: string;
      color: string;
      icon: string;
      targetDaysPerWeek: number;
      reminderTime: string | null;
    }) => {
      await saveHabit(input);
      await loadData();
    },
    [loadData]
  );

  const removeHabitItem = useCallback(
    async (id: string) => {
      await deleteHabit(id);
      await loadData();
    },
    [loadData]
  );

  const toggleFinanceTask = useCallback(
    async (id: string, nextCompleted: boolean) => {
      await toggleFinanceTaskCompleted(id, nextCompleted);
      await loadData();
    },
    [loadData]
  );

  const saveFinanceNotes = useCallback(
    async (id: string, notes: string) => {
      await updateFinanceTaskNotes(id, notes);
      await loadData();
    },
    [loadData]
  );

  const saveFinanceTaskItem = useCallback(
    async (input: {
      id?: string;
      module: string;
      topic: string;
      studyTask: string;
      practiceTask: string;
      source: string;
      minutes: number;
    }) => {
      await saveCustomFinanceTask(input);
      await loadData();
    },
    [loadData]
  );

  const removeFinanceTaskItem = useCallback(
    async (id: string) => {
      await deleteFinanceTask(id);
      await loadData();
    },
    [loadData]
  );

  return (
    <PrepTickContext.Provider
      value={{
        isReady,
        isRefreshing,
        tasks,
        lists,
        tags,
        upcomingReminders,
        routineSettings,
        dailyGoals,
        accentColor,
        notificationsGranted,
        smartFilters,
        quizAttempts,
        quizAnalytics,
        groqApiKey,
        groqModel,
        authUser,
        googleClientIds,
        focusSessions,
        placementQuestions,
        companies,
        resumeQuestions,
        llmQuestions,
        aptitudeTopics,
        resources,
        applications,
        habits,
        financeTasks,
        stats,
        refreshAll,
        saveTask,
        toggleTask,
        toggleSubtask,
        removeTask,
        rescheduleOverdueToToday,
        addList,
        editList,
        removeList,
        updateRoutineSettings,
        updateDailyGoals,
        updateAccentColor,
        saveSmartFilterItem,
        removeSmartFilterItem,
        exportBackupJson,
        restoreFromBackup,
        saveNewQuizAttempt,
        removeQuizAttempt,
        updateGroqConfig,
        signInUser,
        signOutUser,
        updateGoogleClientIds,
        removeReminder,
        requestNotificationPermissions,
        logFocusSession,
        removeFocusSession,
        saveQuestion,
        toggleRevisit,
        changeQuestionStatus,
        removeQuestion,
        setCompanyPriority,
        toggleBookmarkCompany,
        setCompanyApplicationStatus,
        createCustomCompany,
        removeCompany,
        toggleResumeQuestionPrepared,
        toggleResumeQuestionRevisit,
        saveResumeItem,
        removeResumeItem,
        toggleLlmQuestionPrepared,
        toggleLlmQuestionRevisit,
        saveLlmItem,
        removeLlmItem,
        setAptitudeTopicStatus,
        setAptitudeTopicPriority,
        toggleAptitudeTopicRevisit,
        saveAptitudeItem,
        removeAptitudeItem,
        toggleResourcePinned,
        saveResourceItem,
        removeResourceItem,
        saveJobApplication,
        setJobApplicationStage,
        removeJobApplication,
        toggleHabitDay,
        saveHabitItem,
        removeHabitItem,
        toggleFinanceTask,
        saveFinanceNotes,
        saveFinanceTaskItem,
        removeFinanceTaskItem,
      }}
    >
      {children}
    </PrepTickContext.Provider>
  );
};

export function usePrepTick(): PrepTickContextValue {
  const ctx = useContext(PrepTickContext);
  if (!ctx) {
    throw new Error('usePrepTick must be used inside PrepTickProvider');
  }
  return ctx;
}
