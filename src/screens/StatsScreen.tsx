import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { PlacementTopic, QuestionDifficulty } from '../types/models';
import { theme } from '../theme/tokens';

type ChartPeriod = 'daily' | 'weekly';

const TOPIC_COLORS: Record<PlacementTopic, string> = {
  DSA: '#6366F1',
  SQL: '#0EA5E9',
  Aptitude: '#F59E0B',
  'CS Fundamentals': '#8B5CF6',
  Other: '#64748B',
};

const DIFF_COLORS: Record<QuestionDifficulty, string> = {
  Easy: '#34D399',
  Medium: '#FBBF24',
  Hard: '#F87171',
};

function formatStudyTime(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function formatBarTop(minutes: number): string {
  if (minutes === 0) return '0';
  if (minutes < 60) return `${minutes}m`;
  const hrs = (minutes / 60).toFixed(1).replace(/\.0$/, '');
  return `${hrs}h`;
}

export const StatsScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { stats, isRefreshing, refreshAll } = usePrepTick();
  const [period, setPeriod] = useState<ChartPeriod>('daily');

  const dailyPoints = stats?.dailyPoints ?? [];
  const weeklyPoints = stats?.weeklyPoints ?? [];

  const bars =
    period === 'daily'
      ? dailyPoints.map((d) => ({ label: d.label, minutes: d.minutes, sub: d.questionsSolved }))
      : weeklyPoints.map((w) => ({ label: w.weekLabel, minutes: w.minutes, sub: w.questionsSolved }));

  const maxMinutes = Math.max(30, ...bars.map((b) => b.minutes));
  const totalSolved = stats?.totalSolvedQuestions ?? 0;

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
      >
        <Text style={styles.screenTitle}>Statistics</Text>
        <Text style={styles.subtitle}>
          Study hours, placement progress, and consistency
        </Text>

        {/* KPI Grid */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: theme.colors.primarySoft }]}>
              <Ionicons name="time-outline" size={18} color={theme.colors.primaryText} />
            </View>
            <Text style={styles.kpiValue}>
              {formatStudyTime(stats?.todayMinutes ?? 0)}
            </Text>
            <Text style={styles.kpiLabel}>Today Focus</Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: '#0C4A6E' }]}>
              <Ionicons name="calendar-outline" size={18} color="#38BDF8" />
            </View>
            <Text style={styles.kpiValue}>
              {formatStudyTime(stats?.weekMinutes ?? 0)}
            </Text>
            <Text style={styles.kpiLabel}>Last 7 Days</Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: '#064E3B' }]}>
              <Ionicons name="checkmark-done-outline" size={18} color="#34D399" />
            </View>
            <Text style={styles.kpiValue}>{totalSolved}</Text>
            <Text style={styles.kpiLabel}>
              Solved ({stats?.revisitCount ?? 0} revisit)
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: '#451A03' }]}>
              <Ionicons name="flame-outline" size={18} color="#FBBF24" />
            </View>
            <Text style={styles.kpiValue}>{stats?.currentStreakDays ?? 0}d</Text>
            <Text style={styles.kpiLabel}>
              Streak (Best {stats?.bestStreakDays ?? 0}d)
            </Text>
          </View>
        </View>

        {/* Study Hours Chart */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Study Time</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, period === 'daily' && styles.toggleBtnActive]}
                onPress={() => setPeriod('daily')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    period === 'daily' && styles.toggleTextActive,
                  ]}
                >
                  Daily
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, period === 'weekly' && styles.toggleBtnActive]}
                onPress={() => setPeriod('weekly')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    period === 'weekly' && styles.toggleTextActive,
                  ]}
                >
                  Weekly
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.chartArea}>
            {bars.map((bar, idx) => {
              const heightPct = Math.max(4, Math.round((bar.minutes / maxMinutes) * 100));
              return (
                <View key={`${bar.label}_${idx}`} style={styles.barCol}>
                  <Text style={styles.barTopValue}>{formatBarTop(bar.minutes)}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${heightPct}%`,
                          backgroundColor:
                            bar.minutes > 0 ? theme.colors.primary : theme.colors.surfaceAlt,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.barLabel}>{bar.label}</Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.chartFooter}>
            Total logged: {formatStudyTime(stats?.totalMinutes ?? 0)} across{' '}
            {stats?.totalSessions ?? 0} focus sessions
          </Text>
        </View>

        {/* 14-Day Streak Chart */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>14-Day Consistency Streak</Text>
            <Text style={styles.streakBadge}>
              {stats?.currentStreakDays ?? 0} day streak
            </Text>
          </View>

          <View style={styles.streakStrip}>
            {(stats?.streakDays14 ?? []).map((day) => (
              <View key={day.dateStr} style={styles.streakCol}>
                <View
                  style={[
                    styles.streakSquare,
                    day.active && styles.streakSquareActive,
                    day.isToday && styles.streakSquareToday,
                  ]}
                >
                  {day.active && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
                </View>
                <Text
                  style={[
                    styles.streakLetter,
                    day.isToday && { color: theme.colors.primaryText, fontWeight: '700' },
                  ]}
                >
                  {day.dayLetter}
                </Text>
              </View>
            ))}
          </View>
          <Text style={styles.streakHint}>
            Any completed task, focus session, or solved question counts toward your daily streak.
          </Text>
        </View>

        {/* Questions Solved by Topic */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Questions Solved by Topic</Text>
          <View style={styles.topicBarsWrap}>
            {(Object.keys(TOPIC_COLORS) as PlacementTopic[]).map((topic) => {
              const count = stats?.topicSolvedCounts[topic] ?? 0;
              const pct = totalSolved > 0 ? Math.round((count / totalSolved) * 100) : 0;
              return (
                <View key={topic} style={styles.topicRow}>
                  <View style={styles.topicRowTop}>
                    <Text style={styles.topicRowName}>{topic}</Text>
                    <Text style={styles.topicRowVal}>
                      {count} solved {totalSolved > 0 ? `(${pct}%)` : ''}
                    </Text>
                  </View>
                  <View style={styles.hTrack}>
                    <View
                      style={[
                        styles.hFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: TOPIC_COLORS[topic],
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Questions Solved by Difficulty */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Solved by Difficulty</Text>
          <View style={styles.diffRow}>
            {(['Easy', 'Medium', 'Hard'] as QuestionDifficulty[]).map((diff) => {
              const count = stats?.difficultySolvedCounts[diff] ?? 0;
              return (
                <View key={diff} style={styles.diffBox}>
                  <Text style={[styles.diffCount, { color: DIFF_COLORS[diff] }]}>
                    {count}
                  </Text>
                  <Text style={styles.diffLabel}>{diff}</Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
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
    paddingBottom: 40,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    width: '48.5%',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 14,
  },
  kpiIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  kpiLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 16,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.full,
    padding: 3,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  toggleBtn: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  toggleBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
    paddingTop: 18,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barTopValue: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  barTrack: {
    flex: 1,
    width: 18,
    backgroundColor: theme.colors.background,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 6,
  },
  chartFooter: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 12,
    textAlign: 'center',
  },
  streakBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FBBF24',
    backgroundColor: '#451A03',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: theme.radius.full,
  },
  streakStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  streakCol: {
    alignItems: 'center',
    gap: 5,
  },
  streakSquare: {
    width: 20,
    height: 20,
    borderRadius: 5,
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakSquareActive: {
    backgroundColor: theme.colors.success,
  },
  streakSquareToday: {
    borderWidth: 1.5,
    borderColor: theme.colors.primaryText,
  },
  streakLetter: {
    fontSize: 10.5,
    color: theme.colors.textMuted,
  },
  streakHint: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
    lineHeight: 16,
  },
  topicBarsWrap: {
    marginTop: 12,
    gap: 12,
  },
  topicRow: {
    gap: 5,
  },
  topicRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topicRowName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  topicRowVal: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
  },
  hTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.background,
    overflow: 'hidden',
  },
  hFill: {
    height: '100%',
    borderRadius: 4,
  },
  diffRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  diffBox: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  diffCount: {
    fontSize: 20,
    fontWeight: '800',
  },
  diffLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
});
