import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TaskWithRelations } from '../types/models';
import { PRIORITY_META, theme } from '../theme/tokens';
import { formatDisplayDate, formatDisplayTime, isOverdueDate, toLocalDateString } from '../utils/date';

interface TaskCardProps {
  task: TaskWithRelations;
  onPress: (task: TaskWithRelations) => void;
  onToggleComplete: (task: TaskWithRelations) => void;
  onToggleSubtask: (subtaskId: string, nextCompleted: boolean) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onPress,
  onToggleComplete,
  onToggleSubtask,
}) => {
  const [subtasksExpanded, setSubtasksExpanded] = useState(false);

  const priorityMeta = PRIORITY_META[task.priority];
  const todayStr = toLocalDateString();
  const overdue = !task.isCompleted && isOverdueDate(task.dueDate, todayStr);
  const isToday = task.dueDate === todayStr;

  const doneSubtasks = task.subtasks.filter((s) => s.isCompleted).length;
  const totalSubtasks = task.subtasks.length;

  return (
    <View
      style={[
        styles.card,
        task.priority > 0 &&
          !task.isCompleted && {
            borderLeftWidth: 3.5,
            borderLeftColor: priorityMeta.color,
          },
        task.isCompleted && styles.cardCompleted,
      ]}
    >
      <View style={styles.mainRow}>
        <TouchableOpacity
          onPress={() => onToggleComplete(task)}
          style={styles.checkboxHit}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.isCompleted }}
          hitSlop={8}
        >
          <View
            style={[
              styles.checkbox,
              {
                borderColor: task.isCompleted ? theme.colors.success : priorityMeta.color,
                backgroundColor: task.isCompleted ? theme.colors.success : 'transparent',
              },
            ]}
          >
            {task.isCompleted && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
          </View>
        </TouchableOpacity>

        <Pressable style={styles.content} onPress={() => onPress(task)}>
          <View style={styles.titleRow}>
            <Text
              style={[styles.title, task.isCompleted && styles.titleCompleted]}
              numberOfLines={2}
            >
              {task.title}
            </Text>
            {task.priority > 0 && !task.isCompleted && (
              <View style={[styles.priorityBadge, { backgroundColor: priorityMeta.softBg }]}>
                <Text style={[styles.priorityText, { color: priorityMeta.color }]}>
                  {priorityMeta.shortLabel}
                </Text>
              </View>
            )}
          </View>

          {task.notes.length > 0 && (
            <Text style={styles.notes} numberOfLines={1}>
              {task.notes}
            </Text>
          )}

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <View style={[styles.listDot, { backgroundColor: task.listColor }]} />
              <Text style={styles.metaText}>{task.listName}</Text>
            </View>

            {task.dueDate && (
              <View
                style={[
                  styles.metaChip,
                  overdue && styles.overdueChip,
                  isToday && !overdue && styles.todayChip,
                ]}
              >
                <Ionicons
                  name="calendar-outline"
                  size={12}
                  color={
                    overdue
                      ? theme.colors.danger
                      : isToday
                        ? theme.colors.primaryText
                        : theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.metaText,
                    overdue && { color: theme.colors.danger, fontWeight: '600' },
                    isToday && !overdue && { color: theme.colors.primaryText, fontWeight: '600' },
                  ]}
                >
                  {formatDisplayDate(task.dueDate)}
                  {task.dueTime ? ` · ${formatDisplayTime(task.dueTime)}` : ''}
                </Text>
              </View>
            )}

            {task.repeatRule !== 'none' && (
              <View style={styles.metaChip}>
                <Ionicons name="repeat-outline" size={12} color={theme.colors.textSecondary} />
                <Text style={styles.metaText}>{task.repeatRule}</Text>
              </View>
            )}

            {task.reminders.length > 0 && (
              <View style={styles.metaChip}>
                <Ionicons name="notifications-outline" size={12} color={theme.colors.primaryText} />
                <Text style={[styles.metaText, { color: theme.colors.primaryText }]}>
                  {task.reminders.length}
                </Text>
              </View>
            )}

            {totalSubtasks > 0 && (
              <TouchableOpacity
                onPress={() => setSubtasksExpanded((prev) => !prev)}
                style={[styles.metaChip, styles.subtaskChip]}
                hitSlop={6}
              >
                <Ionicons name="git-branch-outline" size={12} color={theme.colors.textSecondary} />
                <Text style={styles.metaText}>
                  {doneSubtasks}/{totalSubtasks}
                </Text>
                <Ionicons
                  name={subtasksExpanded ? 'chevron-up' : 'chevron-down'}
                  size={12}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            )}
          </View>

          {task.tags.length > 0 && (
            <View style={styles.tagsRow}>
              {task.tags.map((tag) => (
                <View key={tag.id} style={styles.tagPill}>
                  <Text style={styles.tagText}>#{tag.name}</Text>
                </View>
              ))}
            </View>
          )}

          {totalSubtasks > 0 && (
            <View style={styles.subtaskBarTrack}>
              <View
                style={[
                  styles.subtaskBarFill,
                  {
                    width: `${Math.round((doneSubtasks / totalSubtasks) * 100)}%`,
                    backgroundColor:
                      doneSubtasks === totalSubtasks
                        ? theme.colors.success
                        : theme.colors.primary,
                  },
                ]}
              />
            </View>
          )}
        </Pressable>
      </View>

      {subtasksExpanded && totalSubtasks > 0 && (
        <View style={styles.subtasksContainer}>
          {task.subtasks.map((sub) => (
            <TouchableOpacity
              key={sub.id}
              style={styles.subtaskRow}
              onPress={() => onToggleSubtask(sub.id, !sub.isCompleted)}
            >
              <Ionicons
                name={sub.isCompleted ? 'checkbox' : 'square-outline'}
                size={18}
                color={sub.isCompleted ? theme.colors.success : theme.colors.textMuted}
              />
              <Text
                style={[
                  styles.subtaskTitle,
                  sub.isCompleted && styles.subtaskTitleCompleted,
                ]}
              >
                {sub.title}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardCompleted: {
    opacity: 0.65,
    backgroundColor: '#0F172A',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  checkboxHit: {
    paddingTop: 2,
    paddingRight: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 21,
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    color: theme.colors.textMuted,
  },
  priorityBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '700',
  },
  notes: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginTop: 3,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.full,
  },
  overdueChip: {
    backgroundColor: theme.colors.dangerSoft,
  },
  todayChip: {
    backgroundColor: theme.colors.primarySoft,
  },
  subtaskChip: {
    backgroundColor: theme.colors.surfaceAlt,
  },
  listDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  metaText: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 7,
  },
  tagPill: {
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.primaryText,
  },
  subtaskBarTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
    marginTop: 8,
  },
  subtaskBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  subtasksContainer: {
    marginTop: 10,
    marginLeft: 34,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 8,
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subtaskTitle: {
    flex: 1,
    fontSize: 13.5,
    color: theme.colors.textPrimary,
  },
  subtaskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: theme.colors.textMuted,
  },
});
