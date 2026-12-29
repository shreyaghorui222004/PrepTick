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
import { theme } from '../theme/tokens';
import { addDaysToDateString, toLocalDateString } from '../utils/date';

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
  label: string;
  done: boolean;
  isToday: boolean;
}

export const HabitsView: React.FC = () => {
  const { prepSeasonYear, prepDoneDates, isRefreshing, refreshAll, togglePrepDay } =
    usePrepTick();
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');

  const todayStr = toLocalDateString();
  const doneSet = useMemo(() => new Set(prepDoneDates), [prepDoneDates]);

  const monthBlocks = useMemo(() => {
    return PREP_MONTHS.map((m) => {
      const daysInMonth = new Date(prepSeasonYear, m.monthIndex + 1, 0).getDate();
      const mm = String(m.monthIndex + 1).padStart(2, '0');
      const days: DayBoxItem[] = [];
      let doneCount = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const dd = String(d).padStart(2, '0');
        const dateStr = `${prepSeasonYear}-${mm}-${dd}`;
        const done = doneSet.has(dateStr);
        if (done) doneCount += 1;
        days.push({
          dateStr,
          dayNum: d,
          monthShort: m.shortName,
          label: `${d} ${m.shortName}`,
          done,
          isToday: dateStr === todayStr,
        });
      }

      // Group into rows of 5 boxes matching the placement sketch
      const rows: DayBoxItem[][] = [];
      for (let i = 0; i < days.length; i += 5) {
        rows.push(days.slice(i, i + 5));
      }

      return {
        ...m,
        total: daysInMonth,
        doneCount,
        rows,
      };
    });
  }, [prepSeasonYear, doneSet, todayStr]);

  const summary = useMemo(() => {
    const totalDays = monthBlocks.reduce((acc, m) => acc + m.total, 0);
    const yellowCount = monthBlocks.reduce((acc, m) => acc + m.doneCount, 0);
    const redCount = totalDays - yellowCount;
    const pct = totalDays > 0 ? Math.round((yellowCount / totalDays) * 100) : 0;

    // Best consecutive yellow streak inside Feb 1 - Jul 31
    const sorted = [...doneSet].sort();
    let bestStreak = 0;
    let run = 0;
    let prev: string | null = null;
    for (const d of sorted) {
      if (prev && addDaysToDateString(prev, 1) === d) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prev = d;
    }

    return { totalDays, yellowCount, redCount, pct, bestStreak };
  }, [monthBlocks, doneSet]);

  const visibleMonths = useMemo(() => {
    if (selectedMonth === 'all') return monthBlocks;
    return monthBlocks.filter((m) => m.monthIndex === selectedMonth);
  }, [monthBlocks, selectedMonth]);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
      >
        {/* Summary Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>
                PLACEMENT PREP · 1 FEB – 31 JUL {prepSeasonYear}
              </Text>
              <Text style={styles.heroTitle}>
                {summary.yellowCount} / {summary.totalDays} days done
              </Text>
            </View>
            <View style={styles.streakPill}>
              <Ionicons name="flame" size={16} color="#FACC15" />
              <Text style={styles.streakPillText}>{summary.bestStreak}d best</Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${summary.pct}%` }]} />
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.swatchYellow]} />
              <Text style={styles.legendText}>
                Yellow · Done ({summary.yellowCount})
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.swatchRed]} />
              <Text style={styles.legendText}>
                Red · Untouched ({summary.redCount})
              </Text>
            </View>
          </View>
        </View>

        {/* Month Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthStrip}
        >
          <TouchableOpacity
            style={[
              styles.monthChip,
              selectedMonth === 'all' && styles.monthChipActive,
            ]}
            onPress={() => setSelectedMonth('all')}
          >
            <Text
              style={[
                styles.monthChipText,
                selectedMonth === 'all' && styles.monthChipTextActive,
              ]}
            >
              All ({summary.yellowCount}/{summary.totalDays})
            </Text>
          </TouchableOpacity>
          {monthBlocks.map((m) => {
            const active = selectedMonth === m.monthIndex;
            return (
              <TouchableOpacity
                key={m.monthIndex}
                style={[styles.monthChip, active && styles.monthChipActive]}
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
                  {row.map((box) => (
                    <TouchableOpacity
                      key={box.dateStr}
                      style={[
                        styles.dayBox,
                        box.done ? styles.dayBoxYellow : styles.dayBoxRed,
                        box.isToday && styles.dayBoxToday,
                      ]}
                      onPress={() => togglePrepDay(box.dateStr)}
                      activeOpacity={0.78}
                    >
                      <Text
                        style={[
                          styles.dayNumText,
                          box.done ? styles.textOnYellow : styles.textOnRed,
                        ]}
                      >
                        {box.dayNum}
                      </Text>
                      <Text
                        style={[
                          styles.dayMonthText,
                          box.done ? styles.textOnYellowSub : styles.textOnRedSub,
                        ]}
                      >
                        {box.monthShort}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  {/* Keep partial final row aligned to 5 columns */}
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
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 36,
    gap: 12,
  },
  heroCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderTopColor: theme.colors.glossBorder,
    borderRadius: theme.radius.lg,
    padding: 15,
    gap: 10,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#FDE047',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(250, 204, 21, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  streakPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FDE047',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.25)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#FACC15',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1,
  },
  swatchYellow: {
    backgroundColor: '#FACC15',
    borderColor: '#FEF08A',
  },
  swatchRed: {
    backgroundColor: 'rgba(239, 68, 68, 0.25)',
    borderColor: '#EF4444',
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  monthStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  monthChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  monthChipActive: {
    backgroundColor: '#FACC15',
    borderColor: '#FEF08A',
  },
  monthChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  monthChipTextActive: {
    color: '#0C0D11',
  },
  monthCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderTopColor: theme.colors.glossBorder,
    borderRadius: theme.radius.lg,
    padding: 14,
    gap: 12,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  monthCount: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FDE047',
  },
  gridWrap: {
    gap: 8,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dayBox: {
    flex: 1,
    aspectRatio: 1.08,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  dayBoxSpacer: {
    flex: 1,
  },
  dayBoxYellow: {
    backgroundColor: '#FACC15',
    borderColor: '#FEF08A',
  },
  dayBoxRed: {
    backgroundColor: 'rgba(239, 68, 68, 0.22)',
    borderColor: '#EF4444',
  },
  dayBoxToday: {
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    borderWidth: 2.2,
  },
  dayNumText: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  dayMonthText: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  textOnYellow: {
    color: '#0C0D11',
  },
  textOnYellowSub: {
    color: '#3F3005',
  },
  textOnRed: {
    color: '#FECACA',
  },
  textOnRedSub: {
    color: '#FCA5A5',
  },
});
