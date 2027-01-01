import React, { useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { usePrepTick } from '../context/PrepTickContext';
import { RootTabParamList } from '../navigation/RootNavigator';
import { getContrastTextColor, theme } from '../theme/tokens';
import { TaskWithRelations } from '../types/models';
import { toLocalDateString } from '../utils/date';

const TODO_CATEGORIES = ['DSA', 'Aptitude', 'ResumeQuestions', 'LLM'] as const;
type TodoCategory = (typeof TODO_CATEGORIES)[number];

function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y || 2027, (m || 1) - 1, d || 1);
}

function formatPillDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

function getTaskCategory(task: TaskWithRelations): TodoCategory | null {
  for (const tg of task.tags) {
    const match = TODO_CATEGORIES.find(
      (c) => c.toLowerCase() === tg.name.trim().toLowerCase()
    );
    if (match) return match;
  }
  const lowerList = task.listName.toLowerCase();
  if (lowerList.includes('dsa')) return 'DSA';
  if (lowerList.includes('aptitude')) return 'Aptitude';
  return null;
}

export const ToDoCard: React.FC = () => {
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const { tasks, lists, accentColor, saveTask, toggleTask, removeTask } =
    usePrepTick();

  const [draftTitle, setDraftTitle] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<TodoCategory>('DSA');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() =>
    toLocalDateString()
  );
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const todayStr = toLocalDateString();

  const dateTasks = useMemo(() => {
    return tasks
      .filter((t) => t.dueDate === selectedDateStr)
      .sort((a, b) => {
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [tasks, selectedDateStr]);

  const completedCount = useMemo(
    () => dateTasks.filter((t) => t.isCompleted).length,
    [dateTasks]
  );

  const pct =
    dateTasks.length > 0 ? Math.round((completedCount / dateTasks.length) * 100) : 0;

  const resolveListIdForCategory = (cat: TodoCategory): string => {
    const byId = (id: string) => lists.find((l) => l.id === id)?.id;
    if (cat === 'DSA') return byId('list_dsa') ?? lists[0]?.id ?? 'list_inbox';
    if (cat === 'Aptitude') return byId('list_aptitude') ?? lists[0]?.id ?? 'list_inbox';
    return byId('list_inbox') ?? lists[0]?.id ?? 'list_inbox';
  };

  const handleAddTask = async () => {
    const trimmed = draftTitle.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await saveTask({
        listId: resolveListIdForCategory(selectedCategory),
        title: trimmed,
        dueDate: selectedDateStr,
        tagNames: [selectedCategory],
      });
      setDraftTitle('');
      setDropdownOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDateChange = (event: DateTimePickerEvent, picked?: Date) => {
    if (Platform.OS !== 'ios') {
      setDatePickerOpen(false);
    }
    if (event.type === 'set' && picked) {
      setSelectedDateStr(toLocalDateString(picked));
    }
  };

  const handleOpenCategorySection = (cat: TodoCategory | null) => {
    if (!cat) return;
    if (cat === 'DSA') {
      navigation.navigate('Revise', {
        initialSegment: 'dsa_sheet',
        nonce: Date.now(),
      });
    } else if (cat === 'Aptitude') {
      navigation.navigate('Revise', {
        initialSegment: 'aptitude',
        nonce: Date.now(),
      });
    } else if (cat === 'ResumeQuestions') {
      navigation.navigate('Revise', {
        initialSegment: 'resume',
        nonce: Date.now(),
      });
    } else if (cat === 'LLM') {
      navigation.navigate('Prep', {
        initialSegment: 'llm',
        nonce: Date.now(),
      });
    }
  };

  const addIconColor = getContrastTextColor(accentColor);
  const isSelectedToday = selectedDateStr === todayStr;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.cardTitle}>To Do</Text>
        <Text style={styles.countText}>
          {completedCount}/{dateTasks.length}
        </Text>
      </View>

      <TextInput
        style={styles.input}
        placeholder="Add a task..."
        placeholderTextColor={theme.colors.textMuted}
        value={draftTitle}
        onChangeText={setDraftTitle}
        returnKeyType="done"
        onSubmitEditing={() => void handleAddTask()}
      />

      <View style={styles.controlsRow}>
        <TouchableOpacity
          style={styles.dropdownBtn}
          onPress={() => setDropdownOpen((prev) => !prev)}
          activeOpacity={0.8}
          accessibilityLabel={`Task category: ${selectedCategory}`}
        >
          <Text style={styles.dropdownText} numberOfLines={1}>
            {selectedCategory}
          </Text>
          <Ionicons
            name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
            size={15}
            color={theme.colors.textSecondary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dateBtn}
          onPress={() => setDatePickerOpen(true)}
          activeOpacity={0.8}
          accessibilityLabel={`Due date: ${formatPillDate(selectedDateStr)}`}
        >
          <Text style={styles.dateText} numberOfLines={1}>
            {formatPillDate(selectedDateStr)}
          </Text>
          <Ionicons
            name="calendar-outline"
            size={15}
            color={theme.colors.textPrimary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.addBtn,
            { backgroundColor: accentColor },
            !draftTitle.trim() && styles.addBtnDim,
          ]}
          onPress={() => void handleAddTask()}
          disabled={saving}
          activeOpacity={0.85}
          accessibilityLabel="Add task"
        >
          <Ionicons name="add" size={22} color={addIconColor} />
        </TouchableOpacity>
      </View>

      {dropdownOpen && (
        <View style={styles.dropdownMenu}>
          {TODO_CATEGORIES.map((cat, idx) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.dropdownItem, idx > 0 && styles.dropdownItemBorder]}
                onPress={() => {
                  setSelectedCategory(cat);
                  setDropdownOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownItemText,
                    active && { color: accentColor, fontWeight: '700' },
                  ]}
                >
                  {cat}
                </Text>
                {active && (
                  <Ionicons name="checkmark" size={16} color={accentColor} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {datePickerOpen && (
        <DateTimePicker
          value={parseDateStr(selectedDateStr)}
          mode="date"
          display="default"
          onChange={handleDateChange}
        />
      )}

      {dateTasks.length === 0 ? (
        <Text style={styles.emptyText}>
          {isSelectedToday
            ? 'No tasks for today. Add one above.'
            : `No tasks for ${formatPillDate(selectedDateStr)}. Add one above.`}
        </Text>
      ) : (
        <View style={styles.listWrap}>
          {dateTasks.map((item, idx) => {
            const cat = getTaskCategory(item);
            return (
              <View
                key={item.id}
                style={[styles.taskRow, idx > 0 && styles.taskRowBorder]}
              >
                <TouchableOpacity
                  style={styles.checkTouch}
                  onPress={() => void toggleTask(item)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: item.isCompleted }}
                >
                  <View
                    style={[
                      styles.checkbox,
                      { borderColor: accentColor },
                      item.isCompleted && {
                        backgroundColor: accentColor,
                        borderColor: accentColor,
                      },
                    ]}
                  >
                    {item.isCompleted && (
                      <Ionicons name="checkmark" size={13} color={addIconColor} />
                    )}
                  </View>
                </TouchableOpacity>

                <View style={styles.taskBody}>
                  <Text
                    style={[
                      styles.taskTitle,
                      item.isCompleted && styles.taskTitleDone,
                    ]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                  {cat && (
                    <TouchableOpacity
                      style={[styles.catBadge, { borderColor: `${accentColor}44` }]}
                      onPress={() => handleOpenCategorySection(cat)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.catBadgeText, { color: accentColor }]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.deleteTouch}
                  onPress={() => void removeTask(item)}
                  accessibilityLabel={`Delete ${item.title}`}
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={theme.colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.footerWrap}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: accentColor },
            ]}
          />
        </View>
        <Text style={styles.completedFooter}>
          Completed {completedCount} / {dateTasks.length}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  countText: {
    fontSize: 13.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: theme.colors.textSecondary,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 14,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  dropdownText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  dateBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: theme.colors.textPrimary,
  },
  addBtn: {
    width: 46,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDim: {
    opacity: 0.9,
  },
  dropdownMenu: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#12131A',
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dropdownItemBorder: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  dropdownItemText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: theme.colors.textPrimary,
  },
  emptyText: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    paddingVertical: 2,
  },
  listWrap: {
    marginTop: 2,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  taskRowBorder: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  checkTouch: {
    width: 44,
    height: 44,
    marginLeft: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingRight: 6,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  taskTitleDone: {
    color: theme.colors.textMuted,
    textDecorationLine: 'line-through',
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: theme.colors.surfaceAlt,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  deleteTouch: {
    width: 36,
    height: 40,
    marginRight: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerWrap: {
    gap: 8,
    marginTop: 2,
  },
  progressTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  completedFooter: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: theme.colors.textSecondary,
  },
});
