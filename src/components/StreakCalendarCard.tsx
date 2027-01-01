import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme/tokens';

export const STREAK_ACCENT = '#34D399';
const STREAK_ACCENT_BG = 'rgba(52, 211, 153, 0.18)';
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

interface StreakCalendarCardProps {
  doneDates: string[];
  todayStr: string;
  onToggleDate: (dateStr: string) => void;
}

interface CalendarCell {
  key: string;
  dayNum: number | null;
  dateStr: string | null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const StreakCalendarCard: React.FC<StreakCalendarCardProps> = ({
  doneDates,
  todayStr,
  onToggleDate,
}) => {
  const [initYear, initMonth] = useMemo(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return [y || 2027, Math.max(0, (m || 1) - 1)];
  }, [todayStr]);

  const [cursor, setCursor] = useState<{ year: number; month: number }>({
    year: initYear,
    month: initMonth,
  });

  const doneSet = useMemo(() => new Set(doneDates), [doneDates]);

  const monthTitle = useMemo(() => {
    const dt = new Date(cursor.year, cursor.month, 1);
    return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [cursor]);

  const weeks = useMemo(() => {
    const firstDow = new Date(cursor.year, cursor.month, 1).getDay();
    const totalDays = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const monthStr = pad2(cursor.month + 1);
    const cells: CalendarCell[] = [];

    for (let i = 0; i < firstDow; i++) {
      cells.push({ key: `lead_${i}`, dayNum: null, dateStr: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${cursor.year}-${monthStr}-${pad2(d)}`;
      cells.push({ key: dateStr, dayNum: d, dateStr });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ key: `trail_${cells.length}`, dayNum: null, dateStr: null });
    }

    const rows: CalendarCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [cursor]);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={() => shiftMonth(-1)}
          accessibilityLabel="Previous month"
        >
          <Ionicons name="chevron-back" size={18} color={theme.colors.textSecondary} />
        </TouchableOpacity>

        <View style={styles.titleBlock}>
          <View style={styles.streakBadgeRow}>
            <Ionicons name="flame" size={13} color={STREAK_ACCENT} />
            <Text style={styles.streakLabel}>STREAK</Text>
          </View>
          <Text style={styles.monthTitle}>{monthTitle}</Text>
        </View>

        <TouchableOpacity
          style={styles.navBtn}
          onPress={() => shiftMonth(1)}
          accessibilityLabel="Next month"
        >
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <View style={styles.weekdayRow}>
        {WEEKDAYS.map((day) => (
          <View key={day} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{day}</Text>
          </View>
        ))}
      </View>

      <View style={styles.gridWrap}>
        {weeks.map((week, rowIdx) => (
          <View key={`wk_${rowIdx}`} style={styles.weekRow}>
            {week.map((cell) => {
              if (!cell.dayNum || !cell.dateStr) {
                return <View key={cell.key} style={styles.dayCell} />;
              }
              const dateStr = cell.dateStr;
              const isToday = dateStr === todayStr;
              const isDone = doneSet.has(dateStr);
              const isFuture = dateStr > todayStr;

              return (
                <TouchableOpacity
                  key={cell.key}
                  style={styles.dayCell}
                  onPress={() => !isFuture && onToggleDate(dateStr)}
                  disabled={isFuture}
                  activeOpacity={0.75}
                  accessibilityLabel={`${dateStr}${isDone ? ' done' : ''}`}
                >
                  <View
                    style={[
                      styles.dayPill,
                      isDone && styles.dayPillDone,
                      isToday && styles.dayPillToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        isFuture && styles.dayNumFuture,
                        isDone && !isToday && styles.dayNumDone,
                        isToday && styles.dayNumToday,
                      ]}
                    >
                      {cell.dayNum}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#101116',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  titleBlock: {
    alignItems: 'center',
  },
  streakBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: STREAK_ACCENT,
  },
  monthTitle: {
    marginTop: 2,
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  weekdayText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#D5D6DE',
  },
  gridWrap: {
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
  },
  dayCell: {
    flex: 1,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPill: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillDone: {
    backgroundColor: STREAK_ACCENT_BG,
  },
  dayPillToday: {
    borderWidth: 1.5,
    borderColor: STREAK_ACCENT,
  },
  dayNum: {
    fontSize: 13.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: '#86899A',
  },
  dayNumFuture: {
    color: '#6E7182',
  },
  dayNumDone: {
    color: STREAK_ACCENT,
    fontWeight: '800',
  },
  dayNumToday: {
    color: theme.colors.textPrimary,
    fontWeight: '800',
  },
});
