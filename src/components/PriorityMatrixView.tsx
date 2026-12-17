import React, { useMemo } from 'react';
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
import { theme } from '../theme/tokens';
import { formatDisplayDate } from '../utils/date';

interface PriorityMatrixViewProps {
  onSelectTask: (task: TaskWithRelations) => void;
  onAddQuadrant: (isUrgent: boolean, isImportant: boolean) => void;
}

interface QuadrantSpec {
  key: 'q1' | 'q2' | 'q3' | 'q4';
  title: string;
  subtitle: string;
  color: string;
  bgTint: string;
  isUrgent: boolean;
  isImportant: boolean;
}

export const PriorityMatrixView: React.FC<PriorityMatrixViewProps> = ({
  onSelectTask,
  onAddQuadrant,
}) => {
  const { tasks, accentColor, toggleTask } = usePrepTick();

  const quadrants: QuadrantSpec[] = [
    {
      key: 'q1',
      title: 'I · Do First',
      subtitle: 'Urgent & Important',
      color: '#F87171',
      bgTint: '#450A0A',
      isUrgent: true,
      isImportant: true,
    },
    {
      key: 'q2',
      title: 'II · Schedule',
      subtitle: 'Important, Not Urgent',
      color: accentColor,
      bgTint: `${accentColor}22`,
      isUrgent: false,
      isImportant: true,
    },
    {
      key: 'q3',
      title: 'III · Quick Wins',
      subtitle: 'Urgent, Not Important',
      color: '#FBBF24',
      bgTint: '#451A03',
      isUrgent: true,
      isImportant: false,
    },
    {
      key: 'q4',
      title: 'IV · Backlog',
      subtitle: 'Neither Urgent nor Important',
      color: '#94A3B8',
      bgTint: '#1E293B',
      isUrgent: false,
      isImportant: false,
    },
  ];

  const grouped = useMemo(() => {
    const map: Record<QuadrantSpec['key'], TaskWithRelations[]> = {
      q1: [],
      q2: [],
      q3: [],
      q4: [],
    };
    for (const t of tasks) {
      if (t.isCompleted) continue;
      if (t.isUrgent && t.isImportant) map.q1.push(t);
      else if (!t.isUrgent && t.isImportant) map.q2.push(t);
      else if (t.isUrgent && !t.isImportant) map.q3.push(t);
      else map.q4.push(t);
    }
    return map;
  }, [tasks]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.hint}>
        Eisenhower Priority Matrix — open a task to toggle Urgent / Important, or tap + inside a quadrant.
      </Text>

      {quadrants.map((q) => {
        const list = grouped[q.key];
        return (
          <View key={q.key} style={[styles.quadCard, { borderColor: `${q.color}55` }]}>
            <View style={styles.quadHeader}>
              <View style={styles.quadTitleRow}>
                <View style={[styles.quadBadge, { backgroundColor: q.bgTint }]}>
                  <Text style={[styles.quadBadgeText, { color: q.color }]}>
                    {q.title} ({list.length})
                  </Text>
                </View>
                <Text style={styles.quadSub}>{q.subtitle}</Text>
              </View>

              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: q.bgTint }]}
                onPress={() => onAddQuadrant(q.isUrgent, q.isImportant)}
                hitSlop={8}
              >
                <Ionicons name="add" size={16} color={q.color} />
              </TouchableOpacity>
            </View>

            {list.length === 0 ? (
              <Text style={styles.emptyText}>No pending tasks in this quadrant.</Text>
            ) : (
              list.map((t, idx) => (
                <View
                  key={t.id}
                  style={[styles.taskRow, idx > 0 && styles.taskRowBorder]}
                >
                  <TouchableOpacity
                    onPress={() => toggleTask(t)}
                    style={styles.checkHit}
                    hitSlop={8}
                  >
                    <View style={[styles.circle, { borderColor: q.color }]} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={() => onSelectTask(t)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.taskTitle} numberOfLines={2}>
                      {t.title}
                    </Text>
                    <Text style={styles.taskMeta} numberOfLines={1}>
                      {t.listName}
                      {t.dueDate ? ` · ${formatDisplayDate(t.dueDate)}` : ''}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 92,
  },
  hint: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginBottom: 10,
    lineHeight: 17,
  },
  quadCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 12,
  },
  quadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  quadTitleRow: {
    flex: 1,
    gap: 3,
  },
  quadBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  quadBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  quadSub: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  addBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
    paddingVertical: 4,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  taskRowBorder: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  checkHit: {
    padding: 2,
  },
  circle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  taskTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  taskMeta: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
});
