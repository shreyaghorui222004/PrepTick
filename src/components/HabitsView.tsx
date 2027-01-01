import React, { useEffect, useMemo, useState } from 'react';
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
import { getMetaValue, setMetaValue } from '../db/repositories/settingsRepo';
import { getContrastTextColor, theme } from '../theme/tokens';
import { addDaysToDateString, toLocalDateString } from '../utils/date';

const EARLY_STARTED_META_KEY = 'prep_early_started_v1';

interface MonthSpec {
  monthIndex: number; // 1 = Feb ... 6 = Jul
  shortName: string;
  fullName: string;
}

const PREP_MONTHS: MonthSpec[] = [
  { monthIndex: 1, shortName: 'Feb', fullName: 'February' },
  { monthIndex: 2, shortName: 'Mar', fullName: 'March' },
  { monthIndex: 3, shortName: 'Apr', fullName: 'April' },
  { monthIndex: 4, shortName: 'May', fullName: 'May' },
  { monthIndex: 5, shortName: 'Jun', fullName: 'June' },
  { monthIndex: 6, shortName: 'Jul', fullName: 'July' },
];

interface DayBoxItem {
  dateStr: string;
  dayNum: number;
  monthShort: string;
  done: boolean;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
}

function daysBetweenLocalDates(fromStr: string, toStr: string): number {
  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  const fromDt = new Date(fy, (fm || 1) - 1, fd || 1);
  const toDt = new Date(ty, (tm || 1) - 1, td || 1);
  return Math.max(0, Math.round((toDt.getTime() - fromDt.getTime()) / 86400000));
}

function formatShortLocalDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const HabitsView: React.FC = () => {
  const {
    prepSeasonYear,
    prepDoneDates,
    accentColor,
    isRefreshing,
    refreshAll,
    togglePrepDay,
  } = usePrepTick();
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [earlyStarted, setEarlyStarted] = useState(false);

  const todayStr = toLocalDateString();
  const doneSet = useMemo(() => new Set(prepDoneDates), [prepDoneDates]);

  const seasonStart = `${prepSeasonYear}-02-01`;
  const seasonEnd = `${prepSeasonYear}-07-31`;
  const isBeforeSeason = todayStr < seasonStart;
  const todayInSeason = todayStr >= seasonStart && todayStr <= seasonEnd;
  const todayDone = doneSet.has(todayStr);

  const daysUntilStart = useMemo(
    () => (isBeforeSeason ? daysBetweenLocalDates(todayStr, seasonStart) : 0),
    [isBeforeSeason, todayStr, seasonStart]
  );

  const earlyDoneDates = useMemo(
    () => prepDoneDates.filter((d) => d < seasonStart),
    [prepDoneDates, seasonStart]
  );

  useEffect(() => {
    let mounted = true;
    getMetaValue(EARLY_STARTED_META_KEY).then((val) => {
      if (mounted && val === '1') {
        setEarlyStarted(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleStartEarly = async () => {
    setEarlyStarted(true);
    await setMetaValue(EARLY_STARTED_META_KEY, '1');
  };

  const monthBlocks = useMemo(() => {
    return PREP_MONTHS.map((m) => {
      const daysInMonth = new Date(prepSeasonYear, m.monthIndex + 1, 0).getDate();
      const mm = String(m.monthIndex + 1).padStart(2, '0');
      const days: DayBoxItem[] = [];
      let doneCount = 0;
      let pastMissedCount = 0;
      let futureCount = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const dd = String(d).padStart(2, '0');
        const dateStr = `${prepSeasonYear}-${mm}-${dd}`;
        const done = doneSet.has(dateStr);
        const isToday = dateStr === todayStr;
        const isPast = dateStr < todayStr;
        const isFuture = dateStr > todayStr;

        if (done) doneCount += 1;
        else if (isPast) pastMissedCount += 1;
        else if (isFuture) futureCount += 1;

        days.push({
          dateStr,
          dayNum: d,
          monthShort: m.shortName,
          done,
          isToday,
          isPast,
          isFuture,
        });
      }

      const rows: DayBoxItem[][] = [];
      for (let i = 0; i < days.length; i += 5) {
        rows.push(days.slice(i, i + 5));
      }

      return {
        ...m,
        total: daysInMonth,
        doneCount,
        pastMissedCount,
        futureCount,
        rows,
      };
    });
  }, [prepSeasonYear, doneSet, todayStr]);

  const summary = useMemo(() => {
    const totalDays = monthBlocks.reduce((acc, m) => acc + m.total, 0);
    const seasonDoneCount = monthBlocks.reduce((acc, m) => acc + m.doneCount, 0);
    const missedCount = monthBlocks.reduce((acc, m) => acc + m.pastMissedCount, 0);
    const futureCount = monthBlocks.reduce((acc, m) => acc + m.futureCount, 0);
    const pct = totalDays > 0 ? Math.round((seasonDoneCount / totalDays) * 100) : 0;

    // Only count season dates (Feb 1 – Jul 31) toward the 181-day streak
    const sortedSeason = [...doneSet]
      .filter((d) => d >= seasonStart && d <= seasonEnd)
      .sort();
    let bestStreak = 0;
    let run = 0;
    let prev: string | null = null;
    for (const d of sortedSeason) {
      if (prev && addDaysToDateString(prev, 1) === d) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prev = d;
    }

    return {
      totalDays,
      seasonDoneCount,
      missedCount,
      futureCount,
      pct,
      bestStreak,
    };
  }, [monthBlocks, doneSet, seasonStart, seasonEnd]);

  const visibleMonths = useMemo(() => {
    if (selectedMonth === 'all') return monthBlocks;
    return monthBlocks.filter((m) => m.monthIndex === selectedMonth);
  }, [monthBlocks, selectedMonth]);

  const activeText = getContrastTextColor(accentColor);
  const showTodayEarlyCard =
    isBeforeSeason && (earlyStarted || earlyDoneDates.length > 0);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
      >
        {/* Summary / Countdown Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>
                PLACEMENT PREP · 1 FEB – 31 JUL {prepSeasonYear}
              </Text>
              <Text style={styles.heroTitle}>
                {isBeforeSeason
                  ? `${daysUntilStart} ${daysUntilStart === 1 ? 'day' : 'days'} until prep starts`
                  : `${summary.seasonDoneCount} / ${summary.totalDays} days done`}
              </Text>
            </View>
            <View style={styles.streakPill}>
              <Ionicons name="flame" size={15} color={theme.colors.done} />
              <Text style={styles.streakPillText}>{summary.bestStreak}d best</Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${summary.pct}%` }]} />
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.swatchDone]} />
              <Text style={styles.legendText}>Done ({summary.seasonDoneCount})</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.swatchRed]} />
              <Text style={styles.legendText}>Missed ({summary.missedCount})</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.swatchNeutral]} />
              <Text style={styles.legendText}>Upcoming ({summary.futureCount})</Text>
            </View>
          </View>

          {isBeforeSeason && !showTodayEarlyCard && (
            <TouchableOpacity
              style={[styles.todayBtn, { backgroundColor: accentColor }]}
              onPress={handleStartEarly}
              activeOpacity={0.85}
            >
              <Ionicons name="play-outline" size={18} color={activeText} />
              <Text style={[styles.todayBtnText, { color: activeText }]}>
                Start early
              </Text>
            </TouchableOpacity>
          )}

          {todayInSeason && (
            <TouchableOpacity
              style={[
                styles.todayBtn,
                todayDone
                  ? { backgroundColor: theme.colors.done }
                  : { backgroundColor: accentColor },
              ]}
              onPress={() => togglePrepDay(todayStr)}
              activeOpacity={0.85}
            >
              <Ionicons
                name={todayDone ? 'checkmark-circle' : 'today-outline'}
                size={18}
                color={todayDone ? theme.colors.onAccent : activeText}
              />
              <Text
                style={[
                  styles.todayBtnText,
                  { color: todayDone ? theme.colors.onAccent : activeText },
                ]}
              >
                {todayDone ? 'Today Marked Done' : 'Mark Today Done'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Activated Today Card (Early Prep Before Feb 1) */}
        {showTodayEarlyCard && (
          <View style={[styles.todayEarlyCard, { borderColor: accentColor }]}>
            <View style={styles.todayEarlyHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.todayEarlyEyebrow, { color: accentColor }]}>
                  EARLY PREP · TODAY ({formatShortLocalDate(todayStr).toUpperCase()})
                </Text>
                <Text style={styles.todayEarlyTitle}>Today</Text>
                <Text style={styles.todayEarlySub}>
                  {earlyDoneDates.length} early{' '}
                  {earlyDoneDates.length === 1 ? 'day' : 'days'} saved · not counted in{' '}
                  {summary.totalDays} days
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.todayBtn,
                todayDone
                  ? { backgroundColor: theme.colors.done }
                  : { backgroundColor: accentColor },
              ]}
              onPress={() => togglePrepDay(todayStr)}
              activeOpacity={0.85}
            >
              <Ionicons
                name={todayDone ? 'checkmark-circle' : 'today-outline'}
                size={18}
                color={todayDone ? theme.colors.onAccent : activeText}
              />
              <Text
                style={[
                  styles.todayBtnText,
                  { color: todayDone ? theme.colors.onAccent : activeText },
                ]}
              >
                {todayDone ? 'Done Today' : 'Mark Today Done'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Single Horizontal Month Chip Row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthStrip}
        >
          <TouchableOpacity
            style={[
              styles.monthChip,
              selectedMonth === 'all' && {
                backgroundColor: theme.colors.done,
                borderColor: theme.colors.done,
              },
            ]}
            onPress={() => setSelectedMonth('all')}
          >
            <Text
              style={[
                styles.monthChipText,
                selectedMonth === 'all' && styles.monthChipTextActive,
              ]}
            >
              All ({summary.seasonDoneCount}/{summary.totalDays})
            </Text>
          </TouchableOpacity>
          {monthBlocks.map((m) => {
            const active = selectedMonth === m.monthIndex;
            return (
              <TouchableOpacity
                key={m.monthIndex}
                style={[
                  styles.monthChip,
                  active && {
                    backgroundColor: theme.colors.done,
                    borderColor: theme.colors.done,
                  },
                ]}
                onPress={() => setSelectedMonth(m.monthIndex)}
              >
                <Text
                  style={[
                    styles.monthChipText,
                    active && styles.monthChipTextActive,
                  ]}
                >
                  {m.shortName} ({m.doneCount}/{m.total})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Month Grid Sections (5 boxes per row) */}
        {visibleMonths.map((month) => (
          <View key={month.monthIndex} style={styles.monthCard}>
            <View style={styles.monthHeader}>
              <Text style={styles.monthTitle}>
                {month.fullName} {prepSeasonYear}
              </Text>
              <Text style={styles.monthCount}>
                {month.doneCount}/{month.total}
              </Text>
            </View>

            <View style={styles.gridWrap}>
              {month.rows.map((row, rIdx) => (
                <View key={`${month.monthIndex}_r_${rIdx}`} style={styles.gridRow}>
                  {row.map((box) => {
                    const boxStyle = box.done
                      ? styles.dayBoxDone
                      : box.isPast
                      ? styles.dayBoxRed
                      : styles.dayBoxFuture;
                    const numStyle = box.done
                      ? styles.textOnDone
                      : box.isPast
                      ? styles.textOnRed
                      : styles.textOnFuture;
                    const subStyle = box.done
                      ? styles.textOnDoneSub
                      : box.isPast
                      ? styles.textOnRedSub
                      : styles.textOnFutureSub;

                    return (
                      <TouchableOpacity
                        key={box.dateStr}
                        style={[
                          styles.dayBox,
                          boxStyle,
                          box.isToday && !box.done && styles.dayBoxToday,
                        ]}
                        onPress={() => togglePrepDay(box.dateStr)}
                        activeOpacity={0.78}
                      >
                        <Text style={[styles.dayNumText, numStyle]}>{box.dayNum}</Text>
                        <Text style={[styles.dayMonthText, subStyle]}>
                          {box.monthShort}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  {row.length < 5 &&
                    Array.from({ length: 5 - row.length }).map((_, emptyIdx) => (
                      <View
                        key={`spacer_${month.monthIndex}_${emptyIdx}`}
                        style={styles.dayBoxSpacer}
                      />
                    ))}
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    paddingBottom: 32,
    gap: theme.spacing.md,
  },
  heroCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: theme.colors.done,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    minHeight: 34,
    borderRadius: theme.radius.full,
  },
  streakPillText: {
    fontSize: theme.typography.meta,
    fontWeight: '700',
    color: theme.colors.done,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: theme.colors.done,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatch: {
    width: 11,
    height: 11,
    borderRadius: 3,
    borderWidth: 1,
  },
  swatchDone: {
    backgroundColor: theme.colors.done,
    borderColor: theme.colors.done,
  },
  swatchRed: {
    backgroundColor: theme.colors.dangerSoft,
    borderColor: theme.colors.missed,
  },
  swatchNeutral: {
    backgroundColor: theme.colors.surfaceAlt,
    borderColor: theme.colors.border,
  },
  legendText: {
    fontSize: theme.typography.meta,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  todayBtn: {
    marginTop: 4,
    minHeight: 48,
    borderRadius: theme.radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  todayBtnText: {
    fontSize: theme.typography.body,
    fontWeight: '700',
  },
  todayEarlyCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  todayEarlyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  todayEarlyEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  todayEarlyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  todayEarlySub: {
    fontSize: theme.typography.meta,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  monthStrip: {
    gap: theme.spacing.sm,
    paddingVertical: 2,
  },
  monthChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
  },
  monthChipText: {
    fontSize: theme.typography.meta,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  monthChipTextActive: {
    color: theme.colors.onAccent,
    fontWeight: '700',
  },
  monthCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 14,
    gap: theme.spacing.md,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthTitle: {
    fontSize: theme.typography.item,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  monthCount: {
    fontSize: theme.typography.meta,
    fontWeight: '700',
    color: theme.colors.done,
    fontVariant: ['tabular-nums'],
  },
  gridWrap: {
    gap: theme.spacing.sm,
  },
  gridRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  dayBox: {
    flex: 1,
    minHeight: 48,
    aspectRatio: 1.08,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  dayBoxSpacer: {
    flex: 1,
  },
  dayBoxDone: {
    backgroundColor: theme.colors.done,
    borderColor: theme.colors.done,
  },
  dayBoxRed: {
    backgroundColor: theme.colors.dangerSoft,
    borderColor: theme.colors.missed,
  },
  dayBoxFuture: {
    backgroundColor: theme.colors.surfaceAlt,
    borderColor: theme.colors.border,
  },
  dayBoxToday: {
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  dayNumText: {
    fontSize: theme.typography.body,
    fontWeight: '700',
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  dayMonthText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  textOnDone: {
    color: theme.colors.onAccent,
  },
  textOnDoneSub: {
    color: '#064E3B',
  },
  textOnRed: {
    color: '#FECACA',
  },
  textOnRedSub: {
    color: '#FCA5A5',
  },
  textOnFuture: {
    color: theme.colors.textPrimary,
  },
  textOnFutureSub: {
    color: theme.colors.textSecondary,
  },
});
