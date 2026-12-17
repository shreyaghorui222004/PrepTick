import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { TaskWithRelations } from '../types/models';
import { PRIORITY_META, theme } from '../theme/tokens';
import { formatDisplayDate, parseLocalDate, toLocalDateString } from '../utils/date';
import { TaskCard } from './TaskCard';

interface TasksCalendarViewProps {
  onSelectTask: (task: TaskWithRelations) => void;
  onAddForDate: (dateStr: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const TasksCalendarView: React.FC<TasksCalendarViewProps> = ({
  onSelectTask,
  onAddForDate,
}) => {
  const { tasks, accentColor, toggleTask, toggleSubtask } = usePrepTick();
  const todayStr = toLocalDateString();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskWithRelations[]>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const list = map.get(t.dueDate) ?? [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return map;
  }, [tasks]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();

    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewMonth.year, viewMonth.month, d);
      cells.push({ dateStr: toLocalDateString(dt), dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateStr: null, dayNum: null });
    }
    return cells;
  }, [viewMonth]);

  const monthTitle = useMemo(() => {
    return new Date(viewMonth.year, viewMonth.month, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewMonth]);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDate(todayStr);
  };

  const selectedDayTasks = useMemo(() => {
    const list = tasksByDate.get(selectedDate) ?? [];
    return [...list].sort((a, b) => {
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
      return b.priority - a.priority;
    });
  }, [tasksByDate, selectedDate]);

  const selectedLabel = useMemo(() => {
    if (selectedDate === todayStr) return 'Today';
    const d = parseLocalDate(selectedDate);
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, [selectedDate, todayStr]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Month Header */}
      <View style={styles.monthCard}>
        <View style={styles.monthHeader}>
          <TouchableOpacity style={styles.navBtn} onPress={() => shiftMonth(-1)}>
            <Ionicons name="chevron-back" size={18} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>{monthTitle}</Text>
          <View style={styles.monthRight}>
            <TouchableOpacity style={styles.todayChip} onPress={jumpToToday}>
              <Text style={[styles.todayChipText, { color: accentColor }]}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navBtn} onPress={() => shiftMonth(1)}>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Weekday Row */}
        <View style={styles.weekRow}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={styles.weekLabel}>
              {w}
            </Text>
          ))}
        </View>

        {/* Day Grid */}
        <View style={styles.grid}>
          {calendarCells.map((cell, idx) => {
            if (!cell.dateStr || !cell.dayNum) {
              return <View key={`empty_${idx}`} style={styles.cell} />;
            }
            const dateStr = cell.dateStr;
            const dayTasks = tasksByDate.get(dateStr) ?? [];
            const pendingTasks = dayTasks.filter((t) => !t.isCompleted);
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === todayStr;

            return (
              <TouchableOpacity
                key={dateStr}
                style={[
                  styles.cell,
                  isToday && { borderColor: accentColor, borderWidth: 1 },
                  isSelected && { backgroundColor: accentColor },
                ]}
                onPress={() => setSelectedDate(dateStr)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.dayNum,
                    isToday && !isSelected && { color: accentColor, fontWeight: '800' },
                    isSelected && { color: '#FFFFFF', fontWeight: '800' },
                  ]}
                >
                  {cell.dayNum}
                </Text>

                <View style={styles.dotsRow}>
                  {pendingTasks.slice(0, 3).map((t) => (
                    <View
                      key={t.id}
                      style={[
                        styles.taskDot,
                        {
                          backgroundColor: isSelected
                            ? '#FFFFFF'
                            : t.priority > 0
                              ? PRIORITY_META[t.priority].color
                              : accentColor,
                        },
                      ]}
                    />
                  ))}
                  {pendingTasks.length === 0 && dayTasks.length > 0 && (
                    <View
                      style={[
                        styles.taskDot,
                        { backgroundColor: isSelected ? '#FFFFFF' : theme.colors.success },
                      ]}
                    />
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Selected Day Agenda */}
      <View style={styles.agendaHeader}>
        <View>
          <Text style={styles.agendaTitle}>
            {selectedLabel} ({selectedDayTasks.length})
          </Text>
          <Text style={styles.agendaSub}>
            {formatDisplayDate(selectedDate)} · {selectedDate}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addDayBtn, { backgroundColor: accentColor }]}
          onPress={() => onAddForDate(selectedDate)}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.addDayText}>Add Task</Text>
        </TouchableOpacity>
      </View>

      {selectedDayTasks.length === 0 ? (
        <View style={styles.emptyDayCard}>
          <Ionicons name="calendar-clear-outline" size={26} color={theme.colors.textMuted} />
          <Text style={styles.emptyDayText}>No tasks scheduled for {selectedLabel}</Text>
        </View>
      ) : (
        selectedDayTasks.map((t) => (
          <TaskCard
            key={t.id}
            task={t}
            onPress={onSelectTask}
            onToggleComplete={toggleTask}
            onToggleSubtask={toggleSubtask}
          />
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 92,
  },
  monthCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 14,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  monthRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceAlt,
  },
  todayChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.2857%',
    aspectRatio: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  dayNum: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 2,
    height: 6,
    marginTop: 3,
    alignItems: 'center',
  },
  taskDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 3,
  },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  agendaTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  agendaSub: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  addDayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
  },
  addDayText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyDayCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyDayText: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
});
