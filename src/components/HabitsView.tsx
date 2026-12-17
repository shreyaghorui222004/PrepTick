import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { HabitWithStats } from '../db/repositories/habitsRepo';
import { theme } from '../theme/tokens';
import { formatDisplayTime, toLocalDateString } from '../utils/date';
import { HabitEditorModal } from './HabitEditorModal';
import { EmptyState } from './EmptyState';

export const HabitsView: React.FC = () => {
  const { habits, isRefreshing, refreshAll, toggleHabitDay } = usePrepTick();
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitWithStats | null>(null);

  const todayStr = toLocalDateString();

  const summary = useMemo(() => {
    const doneToday = habits.filter((h) => h.doneToday).length;
    const total = habits.length;
    const topStreak = habits.reduce((acc, h) => Math.max(acc, h.currentStreak), 0);
    const totalBest = habits.reduce((acc, h) => Math.max(acc, h.bestStreak), 0);
    const pct = total > 0 ? Math.round((doneToday / total) * 100) : 0;
    return { doneToday, total, topStreak, totalBest, pct };
  }, [habits]);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
      >
        {/* Hero Momentum Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>DAILY MOMENTUM</Text>
              <Text style={styles.heroTitle}>
                {summary.doneToday} of {summary.total} habits done
              </Text>
              <Text style={styles.heroSub}>
                {summary.total === 0
                  ? 'Add daily placement habits to build consistency.'
                  : summary.doneToday === summary.total
                    ? 'All daily habits crushed today — streak protected!'
                    : 'Tap any circle below to log today or backfill this week.'}
              </Text>
            </View>

            <View style={styles.heroStreakBox}>
              <Ionicons name="flame" size={20} color="#FBBF24" />
              <Text style={styles.heroStreakNum}>{summary.topStreak}d</Text>
              <Text style={styles.heroStreakLabel}>Best {summary.totalBest}d</Text>
            </View>
          </View>

          <View style={styles.heroTrack}>
            <View
              style={[
                styles.heroFill,
                {
                  width: `${summary.pct}%`,
                  backgroundColor:
                    summary.pct === 100 ? theme.colors.success : theme.colors.primary,
                },
              ]}
            />
          </View>
        </View>

        {/* Habit Cards */}
        {habits.length === 0 ? (
          <EmptyState
            icon="flame-outline"
            title="No habits yet"
            subtitle="Tap + to add daily habits like 2 DSA problems, 15m SQL, or applying to 3 companies."
          />
        ) : (
          habits.map((habit) => {
            const weekPct = Math.min(
              100,
              Math.round((habit.weekDoneCount / Math.max(1, habit.targetDaysPerWeek)) * 100)
            );
            const targetHit = habit.weekDoneCount >= habit.targetDaysPerWeek;

            return (
              <View
                key={habit.id}
                style={[
                  styles.habitCard,
                  habit.doneToday && { borderColor: `${habit.color}66` },
                ]}
              >
                {/* Top Row: Icon, Title/Target, Streak + Today Check */}
                <View style={styles.cardHeader}>
                  <TouchableOpacity
                    style={styles.cardHeaderLeft}
                    onPress={() => {
                      setEditingHabit(habit);
                      setEditorVisible(true);
                    }}
                    activeOpacity={0.75}
                  >
                    <View
                      style={[
                        styles.iconTile,
                        {
                          backgroundColor: `${habit.color}22`,
                          borderColor: `${habit.color}55`,
                        },
                      ]}
                    >
                      <Ionicons
                        name={habit.icon as keyof typeof Ionicons.glyphMap}
                        size={20}
                        color={habit.color}
                      />
                    </View>

                    <View style={styles.titleCol}>
                      <Text style={styles.habitTitle} numberOfLines={1}>
                        {habit.title}
                      </Text>

                      <View style={styles.subRow}>
                        <Text
                          style={[
                            styles.weekLabel,
                            targetHit && { color: theme.colors.success, fontWeight: '700' },
                          ]}
                        >
                          {habit.weekDoneCount}/{habit.targetDaysPerWeek} this wk
                        </Text>

                        {habit.reminderTime && (
                          <View style={styles.bellBadge}>
                            <Ionicons
                              name="notifications-outline"
                              size={11}
                              color={theme.colors.textSecondary}
                            />
                            <Text style={styles.bellText}>
                              {formatDisplayTime(habit.reminderTime)}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>

                  <View style={styles.cardRight}>
                    <View
                      style={[
                        styles.streakPill,
                        habit.currentStreak > 0 && styles.streakPillActive,
                      ]}
                    >
                      <Ionicons
                        name="flame"
                        size={13}
                        color={habit.currentStreak > 0 ? '#FBBF24' : theme.colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.streakText,
                          habit.currentStreak > 0 && { color: '#FBBF24' },
                        ]}
                      >
                        {habit.currentStreak}d
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.todayBtn,
                        {
                          borderColor: habit.color,
                          backgroundColor: habit.doneToday ? habit.color : 'transparent',
                        },
                      ]}
                      onPress={() => toggleHabitDay(habit.id, todayStr)}
                      hitSlop={6}
                    >
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={habit.doneToday ? '#FFFFFF' : habit.color}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Weekly Progress Slim Bar */}
                <View style={styles.weekBarTrack}>
                  <View
                    style={[
                      styles.weekBarFill,
                      {
                        width: `${weekPct}%`,
                        backgroundColor: targetHit ? theme.colors.success : habit.color,
                      },
                    ]}
                  />
                </View>

                {/* Interactive 7-Day Streak Strip */}
                <View style={styles.daysRow}>
                  {habit.last7Days.map((day) => (
                    <TouchableOpacity
                      key={day.dateStr}
                      style={styles.dayCol}
                      onPress={() => toggleHabitDay(habit.id, day.dateStr)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.dayLetter,
                          day.isToday && { color: habit.color, fontWeight: '800' },
                        ]}
                      >
                        {day.isToday ? 'Today' : day.dayShort}
                      </Text>

                      <View
                        style={[
                          styles.dayDot,
                          day.done && {
                            backgroundColor: habit.color,
                            borderColor: habit.color,
                          },
                          !day.done &&
                            day.isToday && {
                              borderColor: habit.color,
                              borderWidth: 2,
                            },
                        ]}
                      >
                        {day.done ? (
                          <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                        ) : (
                          <Text
                            style={[
                              styles.dayNum,
                              day.isToday && { color: habit.color, fontWeight: '700' },
                            ]}
                          >
                            {day.dayNum}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          setEditingHabit(null);
          setEditorVisible(true);
        }}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      <HabitEditorModal
        visible={editorVisible}
        habit={editingHabit}
        onClose={() => setEditorVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 96,
  },
  heroCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: '#312E81',
    borderRadius: theme.radius.lg,
    padding: 16,
    marginBottom: 16,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.primaryText,
    letterSpacing: 1,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 3,
  },
  heroSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 3,
    lineHeight: 17,
  },
  heroStreakBox: {
    backgroundColor: '#451A03',
    borderWidth: 1,
    borderColor: '#92400E',
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
    minWidth: 72,
  },
  heroStreakNum: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FBBF24',
    marginTop: 2,
  },
  heroStreakLabel: {
    fontSize: 10.5,
    color: '#FDE68A',
    marginTop: 1,
  },
  heroTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.background,
    overflow: 'hidden',
  },
  heroFill: {
    height: '100%',
    borderRadius: 4,
  },
  habitCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
  },
  habitTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  weekLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  bellBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  bellText: {
    fontSize: 10.5,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  streakPillActive: {
    backgroundColor: '#451A03',
  },
  streakText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.textMuted,
  },
  todayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekBarTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.background,
    overflow: 'hidden',
    marginTop: 12,
    marginBottom: 12,
  },
  weekBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCol: {
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  dayLetter: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  dayDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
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
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
});
