import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { RootTabParamList } from '../navigation/RootNavigator';
import { usePrepTick } from '../context/PrepTickContext';
import { TaskWithRelations } from '../types/models';
import { theme } from '../theme/tokens';
import {
  formatDisplayTime,
  formatHeaderToday,
  getGreeting,
  isOverdueDate,
  toLocalDateString,
} from '../utils/date';
import { TaskCard } from '../components/TaskCard';
import { TaskEditorModal } from '../components/TaskEditorModal';
import { CircularRing } from '../components/CircularRing';
import { DailyRevisionDeck } from '../components/DailyRevisionDeck';
import { StudyGoalModal } from '../components/StudyGoalModal';
import { EmptyState } from '../components/EmptyState';

export const TodayScreen: React.FC<{
  embedded?: boolean;
  onOpenReminders?: () => void;
  onOpenHabits?: () => void;
}> = ({ embedded = false, onOpenReminders, onOpenHabits }) => {
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const {
    tasks,
    lists,
    habits,
    placementQuestions,
    dailyGoals,
    routineSettings,
    quizAnalytics,
    accentColor,
    isRefreshing,
    refreshAll,
    saveTask,
    toggleTask,
    toggleSubtask,
    rescheduleOverdueToToday,
  } = usePrepTick();

  const [quickTitle, setQuickTitle] = useState('');
  const [showCompleted, setShowCompleted] = useState(true);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithRelations | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const todayStr = toLocalDateString();

  const { overdueTasks, todayPendingTasks, todayCompletedTasks } = useMemo(() => {
    const overdue: TaskWithRelations[] = [];
    const pending: TaskWithRelations[] = [];
    const completed: TaskWithRelations[] = [];

    for (const t of tasks) {
      if (!t.isCompleted) {
        if (isOverdueDate(t.dueDate, todayStr)) {
          overdue.push(t);
        } else if (t.dueDate === todayStr) {
          pending.push(t);
        }
      } else if (t.completedAt) {
        const completedLocalDate = toLocalDateString(new Date(t.completedAt));
        if (completedLocalDate === todayStr || t.dueDate === todayStr) {
          completed.push(t);
        }
      }
    }

    pending.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
      if (a.dueTime) return -1;
      if (b.dueTime) return 1;
      return 0;
    });

    return {
      overdueTasks: overdue,
      todayPendingTasks: pending,
      todayCompletedTasks: completed,
    };
  }, [tasks, todayStr]);

  const totalTodayCount = todayPendingTasks.length + todayCompletedTasks.length;
  const taskRatio = totalTodayCount > 0 ? todayCompletedTasks.length / totalTodayCount : 0;

  const habitsDoneCount = habits.filter((h) => h.doneToday).length;
  const habitRatio = habits.length > 0 ? habitsDoneCount / habits.length : 0;

  const todayProblemsSolved = useMemo(
    () =>
      placementQuestions.filter(
        (q) =>
          (q.topic === 'DSA' || q.topic === 'SQL') &&
          q.status === 'Solved' &&
          q.solvedAt &&
          toLocalDateString(new Date(q.solvedAt)) === todayStr
      ).length,
    [placementQuestions, todayStr]
  );
  const problemsRatio = Math.min(1, todayProblemsSolved / Math.max(1, dailyGoals.problemsGoal));

  const activePillars = [
    ...(totalTodayCount > 0 ? [taskRatio] : []),
    ...(habits.length > 0 ? [habitRatio] : []),
    problemsRatio,
  ];
  const combinedRatio =
    activePillars.reduce((sum, v) => sum + v, 0) / Math.max(1, activePillars.length);

  const handleQuickAdd = async () => {
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    const inboxId = lists.find((l) => l.isDefault)?.id ?? lists[0]?.id ?? 'list_inbox';
    setQuickTitle('');
    await saveTask({
      listId: inboxId,
      title: trimmed,
      dueDate: todayStr,
    });
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setEditorVisible(true);
  };

  const openEditModal = (task: TaskWithRelations) => {
    setEditingTask(task);
    setEditorVisible(true);
  };

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.dateTitle}>{formatHeaderToday()}</Text>
          </View>
          <View style={styles.headerPills}>
            {habits.length > 0 && (
              <TouchableOpacity
                style={styles.habitPill}
                onPress={() => {
                  if (onOpenHabits) {
                    onOpenHabits();
                  } else {
                    navigation.navigate('Tasks', {
                      initialSection: 'habits',
                      nonce: Date.now(),
                    });
                  }
                }}
              >
                <Ionicons name="flame" size={14} color="#FBBF24" />
                <Text style={styles.habitPillText}>
                  {habits.filter((h) => h.doneToday).length}/{habits.length}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.routinePill}
              onPress={() => {
                if (onOpenReminders) {
                  onOpenReminders();
                } else {
                  navigation.navigate('Tasks', {
                    initialSection: 'reminders',
                    nonce: Date.now(),
                  });
                }
              }}
            >
              <Ionicons name="sunny-outline" size={14} color={theme.colors.primaryText} />
              <Text style={styles.routinePillText}>
                {routineSettings.morningPlanEnabled
                  ? formatDisplayTime(routineSettings.morningPlanTime)
                  : 'Routines'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Unified Today + Daily Study Target Ring Card */}
        <View style={styles.progressCard}>
          <View style={styles.progressCardHeader}>
            <Text style={styles.progressTitle}>Today’s Target & Progress</Text>
            <TouchableOpacity
              onPress={() => setGoalModalOpen(true)}
              style={styles.goalEditPill}
            >
              <Ionicons name="options-outline" size={13} color={theme.colors.primaryText} />
              <Text style={styles.goalEditPillText}>Goals</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.unifiedRow}>
            <CircularRing
              progress={combinedRatio}
              size={78}
              strokeWidth={7}
              color={combinedRatio >= 1 ? theme.colors.success : accentColor}
              centerLabel={`${Math.round(combinedRatio * 100)}%`}
              centerSub="daily"
            />

            <View style={styles.barsCol}>
              <View style={styles.barItem}>
                <View style={styles.barTop}>
                  <Text style={styles.barLabel}>Tasks</Text>
                  <Text style={styles.barVal}>
                    {todayCompletedTasks.length}/{totalTodayCount}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round(taskRatio * 100)}%`, backgroundColor: accentColor },
                    ]}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.barItem}
                onPress={() => {
                  if (onOpenHabits) {
                    onOpenHabits();
                  } else {
                    navigation.navigate('Tasks', {
                      initialSection: 'habits',
                      nonce: Date.now(),
                    });
                  }
                }}
                activeOpacity={0.75}
              >
                <View style={styles.barTop}>
                  <Text style={styles.barLabel}>Habits</Text>
                  <Text style={[styles.barVal, { color: '#FBBF24' }]}>
                    {habitsDoneCount}/{habits.length} done
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.round(habitRatio * 100)}%`,
                        backgroundColor: habitRatio >= 1 ? theme.colors.success : '#F59E0B',
                      },
                    ]}
                  />
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.barItem}
                onPress={() => navigation.navigate('Prep')}
                activeOpacity={0.75}
              >
                <View style={styles.barTop}>
                  <Text style={styles.barLabel}>DSA / SQL</Text>
                  <Text style={[styles.barVal, { color: '#38BDF8' }]}>
                    {todayProblemsSolved}/{dailyGoals.problemsGoal} solved
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.round(problemsRatio * 100)}%`,
                        backgroundColor: problemsRatio >= 1 ? theme.colors.success : '#0EA5E9',
                      },
                    ]}
                  />
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Daily 5-Card Revision Queue */}
        <DailyRevisionDeck />

        {/* Quick AI Quiz Shortcut */}
        <TouchableOpacity
          style={styles.quizShortcutCard}
          onPress={() =>
            navigation.navigate('Revise', {
              initialMode: 'quiz',
              nonce: Date.now(),
            })
          }
          activeOpacity={0.85}
        >
          <View style={styles.quizShortcutIcon}>
            <Ionicons name="sparkles" size={18} color="#C9A23F" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.quizShortcutTitle}>Build an AI Quiz (Groq)</Text>
            <Text style={styles.quizShortcutSub}>
              {quizAnalytics.totalQuizzes > 0
                ? `${quizAnalytics.totalQuizzes} quizzes · ${quizAnalytics.overallAccuracyPct}% avg accuracy`
                : 'Generate MCQ or Written practice quizzes in seconds'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
        </TouchableOpacity>

        {/* Quick Add */}
        <View style={styles.quickAddRow}>
          <TextInput
            style={styles.quickAddInput}
            placeholder="Quick add task for Today..."
            placeholderTextColor={theme.colors.textMuted}
            value={quickTitle}
            onChangeText={setQuickTitle}
            onSubmitEditing={handleQuickAdd}
            returnKeyType="done"
          />
          <TouchableOpacity style={[styles.quickAddBtn, { backgroundColor: accentColor }]} onPress={handleQuickAdd}>
            <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Overdue Section */}
        {overdueTasks.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="alert-circle" size={16} color={theme.colors.danger} />
                <Text style={[styles.sectionTitle, { color: theme.colors.danger }]}>
                  Overdue ({overdueTasks.length})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => rescheduleOverdueToToday(overdueTasks)}
                style={styles.rescheduleBtn}
              >
                <Text style={styles.rescheduleText}>Move all to Today</Text>
              </TouchableOpacity>
            </View>
            {overdueTasks.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                onPress={openEditModal}
                onToggleComplete={toggleTask}
                onToggleSubtask={toggleSubtask}
              />
            ))}
          </View>
        )}

        {/* Today Pending */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Due Today ({todayPendingTasks.length})</Text>
          </View>

          {todayPendingTasks.length === 0 ? (
            <EmptyState
              icon="checkmark-done-circle-outline"
              title="All clear for Today"
              subtitle="Tap + below to schedule DSA problems, SQL revision, or application tasks."
            />
          ) : (
            todayPendingTasks.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                onPress={openEditModal}
                onToggleComplete={toggleTask}
                onToggleSubtask={toggleSubtask}
              />
            ))
          )}
        </View>

        {/* Completed Today */}
        {todayCompletedTasks.length > 0 && (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={() => setShowCompleted((prev) => !prev)}
            >
              <Text style={styles.sectionTitle}>
                Completed Today ({todayCompletedTasks.length})
              </Text>
              <Ionicons
                name={showCompleted ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={theme.colors.textSecondary}
              />
            </TouchableOpacity>

            {showCompleted &&
              todayCompletedTasks.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  onPress={openEditModal}
                  onToggleComplete={toggleTask}
                  onToggleSubtask={toggleSubtask}
                />
              ))}
          </View>
        )}
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={openCreateModal} activeOpacity={0.85}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      <TaskEditorModal
        visible={editorVisible}
        task={editingTask}
        defaultDueDate={todayStr}
        onClose={() => setEditorVisible(false)}
      />

      <StudyGoalModal visible={goalModalOpen} onClose={() => setGoalModalOpen(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 96,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  dateTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  headerPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  habitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#451A03',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
  },
  habitPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FBBF24',
  },
  routinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
  },
  routinePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  progressCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 14,
  },
  progressCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  goalEditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  goalEditPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  unifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  barsCol: {
    flex: 1,
    gap: 8,
  },
  barItem: {
    gap: 4,
  },
  barTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  barVal: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 3,
  },
  quickAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  quickAddInput: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    color: theme.colors.textPrimary,
  },
  quickAddBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginBottom: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  rescheduleBtn: {
    backgroundColor: theme.colors.dangerSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  rescheduleText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.danger,
  },
  quizShortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 14,
  },
  quizShortcutIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#C9A23F22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizShortcutTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  quizShortcutSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
});
