import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrepTick } from '../context/PrepTickContext';
import { Priority, RepeatRule, TaskWithRelations } from '../types/models';
import { PRIORITY_META, theme } from '../theme/tokens';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatDisplayTime,
  formatReminderLabel,
  parseLocalDate,
  parseLocalDateTime,
  toLocalDateString,
  toLocalDateTimeString,
  toLocalTimeString,
} from '../utils/date';
import { generateId } from '../utils/id';

interface TaskEditorModalProps {
  visible: boolean;
  task: TaskWithRelations | null;
  defaultListId?: string;
  defaultDueDate?: string | null;
  defaultIsUrgent?: boolean;
  defaultIsImportant?: boolean;
  onClose: () => void;
}

interface DraftSubtask {
  id: string;
  title: string;
  isCompleted: boolean;
}

interface DraftReminder {
  id: string;
  remindAt: string;
  offsetMinutes: number | null;
}

type PickerState =
  | null
  | { target: 'dueDate'; value: Date }
  | { target: 'dueTime'; value: Date }
  | { target: 'reminderDate'; value: Date }
  | { target: 'reminderTime'; dateStr: string; value: Date };

const REPEAT_OPTIONS: Array<{ value: RepeatRule; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

const OFFSET_PRESETS = [
  { label: 'At due time', minutes: 0 },
  { label: '15m before', minutes: 15 },
  { label: '1h before', minutes: 60 },
  { label: '1d before', minutes: 1440 },
];

export const TaskEditorModal: React.FC<TaskEditorModalProps> = ({
  visible,
  task,
  defaultListId,
  defaultDueDate,
  defaultIsUrgent,
  defaultIsImportant,
  onClose,
}) => {
  const { lists, tags: existingTags, saveTask, removeTask } = usePrepTick();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [listId, setListId] = useState('list_inbox');
  const [priority, setPriority] = useState<Priority>(0);
  const [isUrgent, setIsUrgent] = useState(false);
  const [isImportant, setIsImportant] = useState(false);
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [dueTime, setDueTime] = useState<string | null>(null);
  const [repeatRule, setRepeatRule] = useState<RepeatRule>('none');
  const [subtasks, setSubtasks] = useState<DraftSubtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [reminders, setReminders] = useState<DraftReminder[]>([]);
  const [pickerState, setPickerState] = useState<PickerState>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (task) {
      setTitle(task.title);
      setNotes(task.notes);
      setListId(task.listId);
      setPriority(task.priority);
      setIsUrgent(task.isUrgent);
      setIsImportant(task.isImportant);
      setDueDate(task.dueDate);
      setDueTime(task.dueTime);
      setRepeatRule(task.repeatRule);
      setSubtasks(
        task.subtasks.map((s) => ({
          id: s.id,
          title: s.title,
          isCompleted: s.isCompleted,
        }))
      );
      setSelectedTags(task.tags.map((t) => t.name));
      setReminders(
        task.reminders.map((r) => ({
          id: r.id,
          remindAt: r.remindAt,
          offsetMinutes: r.offsetMinutes,
        }))
      );
    } else {
      const fallbackListId =
        defaultListId ?? lists.find((l) => l.isDefault)?.id ?? lists[0]?.id ?? 'list_inbox';
      setTitle('');
      setNotes('');
      setListId(fallbackListId);
      setPriority(0);
      setIsUrgent(defaultIsUrgent ?? false);
      setIsImportant(defaultIsImportant ?? false);
      setDueDate(defaultDueDate !== undefined ? defaultDueDate : toLocalDateString());
      setDueTime(null);
      setRepeatRule('none');
      setSubtasks([]);
      setSelectedTags([]);
      setReminders([]);
    }
    setNewSubtaskTitle('');
    setNewTagInput('');
    setPickerState(null);
  }, [visible, task, defaultListId, defaultDueDate, defaultIsUrgent, defaultIsImportant, lists]);

  const handleAddSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, { id: generateId('sub'), title: trimmed, isCompleted: false }]);
    setNewSubtaskTitle('');
  };

  const handleToggleTag = (tagName: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName]
    );
  };

  const handleAddTag = () => {
    const normalized = newTagInput.trim().toLowerCase().replace(/^#/, '');
    if (!normalized) return;
    if (!selectedTags.includes(normalized)) {
      setSelectedTags((prev) => [...prev, normalized]);
    }
    setNewTagInput('');
  };

  const handleAddOffsetReminder = (offsetMinutes: number) => {
    const baseDateStr = dueDate ?? toLocalDateString();
    const baseTimeStr = dueTime ?? '09:00';
    if (!dueDate) {
      setDueDate(baseDateStr);
    }
    const anchor = parseLocalDateTime(`${baseDateStr}T${baseTimeStr}`);
    anchor.setMinutes(anchor.getMinutes() - offsetMinutes);
    const remindAt = toLocalDateTimeString(anchor);

    if (reminders.some((r) => r.remindAt === remindAt)) {
      return;
    }
    setReminders((prev) => [...prev, { id: generateId('rem'), remindAt, offsetMinutes }]);
  };

  const handlePickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    const current = pickerState;
    setPickerState(null);
    if (event.type !== 'set' || !selected || !current) return;

    if (current.target === 'dueDate') {
      setDueDate(toLocalDateString(selected));
    } else if (current.target === 'dueTime') {
      if (!dueDate) {
        setDueDate(toLocalDateString());
      }
      setDueTime(toLocalTimeString(selected));
    } else if (current.target === 'reminderDate') {
      const dateStr = toLocalDateString(selected);
      const timeInit = new Date();
      timeInit.setHours(9, 0, 0, 0);
      setPickerState({ target: 'reminderTime', dateStr, value: timeInit });
    } else if (current.target === 'reminderTime') {
      const remindAt = `${current.dateStr}T${toLocalTimeString(selected)}`;
      if (!reminders.some((r) => r.remindAt === remindAt)) {
        setReminders((prev) => [
          ...prev,
          { id: generateId('rem'), remindAt, offsetMinutes: null },
        ]);
      }
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Task title required', 'Please enter what you need to work on.');
      return;
    }
    setIsSaving(true);
    try {
      await saveTask({
        id: task?.id,
        listId,
        title,
        notes,
        priority,
        isUrgent,
        isImportant,
        dueDate,
        dueTime,
        repeatRule,
        subtasks: subtasks.map((s) => ({
          id: s.id,
          title: s.title,
          isCompleted: s.isCompleted,
        })),
        tagNames: selectedTags,
        reminders: reminders.map((r) => ({
          id: r.id,
          remindAt: r.remindAt,
          offsetMinutes: r.offsetMinutes,
        })),
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    if (!task) return;
    Alert.alert('Delete Task', `Delete "${task.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeTask(task);
          onClose();
        },
      },
    ]);
  };

  const today = toLocalDateString();
  const tomorrow = addDaysToDateString(today, 1);
  const nextWeek = addDaysToDateString(today, 7);
  const allKnownTagNames = Array.from(
    new Set([...existingTags.map((t) => t.name), ...selectedTags])
  ).sort();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={8}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{task ? 'Edit Task' : 'New Task'}</Text>
          <TouchableOpacity onPress={handleSave} disabled={isSaving} hitSlop={8}>
            <Text style={[styles.saveText, isSaving && { opacity: 0.5 }]}>
              {isSaving ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <TextInput
            style={styles.titleInput}
            placeholder="e.g. Solve 2 Dynamic Programming problems"
            placeholderTextColor={theme.colors.textMuted}
            value={title}
            onChangeText={setTitle}
            autoFocus={!task}
          />

          <TextInput
            style={styles.notesInput}
            placeholder="Notes, problem links, or approach hints..."
            placeholderTextColor={theme.colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
          />

          {/* List */}
          <Text style={styles.sectionLabel}>List</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            {lists.map((l) => {
              const active = l.id === listId;
              return (
                <TouchableOpacity
                  key={l.id}
                  style={[
                    styles.choiceChip,
                    active && { backgroundColor: l.color, borderColor: l.color },
                  ]}
                  onPress={() => setListId(l.id)}
                >
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: active ? '#FFFFFF' : l.color },
                    ]}
                  />
                  <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                    {l.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Priority */}
          <Text style={styles.sectionLabel}>Priority</Text>
          <View style={styles.rowWrap}>
            {([0, 1, 2, 3] as Priority[]).map((p) => {
              const meta = PRIORITY_META[p];
              const active = priority === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.choiceChip,
                    active && { backgroundColor: meta.softBg, borderColor: meta.color },
                  ]}
                  onPress={() => {
                    setPriority(p);
                    setIsUrgent(p === 3);
                    setIsImportant(p >= 2);
                  }}
                >
                  <Ionicons
                    name={p === 0 ? 'flag-outline' : 'flag'}
                    size={14}
                    color={active ? meta.color : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.choiceText,
                      active && { color: meta.color, fontWeight: '700' },
                    ]}
                  >
                    {meta.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Eisenhower Matrix Flags */}
          <Text style={styles.sectionLabel}>Priority Matrix</Text>
          <View style={styles.rowWrap}>
            <TouchableOpacity
              style={[
                styles.choiceChip,
                isUrgent && { backgroundColor: '#450A0A', borderColor: '#F87171' },
              ]}
              onPress={() => setIsUrgent((v) => !v)}
            >
              <Ionicons
                name={isUrgent ? 'flame' : 'flame-outline'}
                size={14}
                color={isUrgent ? '#F87171' : theme.colors.textSecondary}
              />
              <Text style={[styles.choiceText, isUrgent && { color: '#F87171', fontWeight: '700' }]}>
                Urgent
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.choiceChip,
                isImportant && { backgroundColor: '#1E2448', borderColor: '#A5B4FC' },
              ]}
              onPress={() => setIsImportant((v) => !v)}
            >
              <Ionicons
                name={isImportant ? 'star' : 'star-outline'}
                size={14}
                color={isImportant ? '#A5B4FC' : theme.colors.textSecondary}
              />
              <Text
                style={[styles.choiceText, isImportant && { color: '#A5B4FC', fontWeight: '700' }]}
              >
                Important
              </Text>
            </TouchableOpacity>
          </View>

          {/* Due Date & Time */}
          <Text style={styles.sectionLabel}>Due Date & Time</Text>
          <View style={styles.rowWrap}>
            {[
              { label: 'Today', value: today },
              { label: 'Tomorrow', value: tomorrow },
              { label: 'Next Week', value: nextWeek },
              { label: 'No Date', value: null },
            ].map((preset) => {
              const active = dueDate === preset.value;
              return (
                <TouchableOpacity
                  key={preset.label}
                  style={[styles.choiceChip, active && styles.choiceChipActive]}
                  onPress={() => {
                    setDueDate(preset.value);
                    if (preset.value === null) setDueTime(null);
                  }}
                >
                  <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.datePickerRow}>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() =>
                setPickerState({
                  target: 'dueDate',
                  value: dueDate ? parseLocalDate(dueDate) : new Date(),
                })
              }
            >
              <Ionicons name="calendar-outline" size={16} color={theme.colors.primaryText} />
              <Text style={styles.pickerButtonText}>
                {dueDate ? formatDisplayDate(dueDate) : 'Pick Date'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => {
                const base = new Date();
                if (dueTime) {
                  const [hh, mm] = dueTime.split(':').map(Number);
                  base.setHours(hh || 9, mm || 0, 0, 0);
                } else {
                  base.setHours(18, 0, 0, 0);
                }
                setPickerState({ target: 'dueTime', value: base });
              }}
            >
              <Ionicons name="time-outline" size={16} color={theme.colors.primaryText} />
              <Text style={styles.pickerButtonText}>
                {dueTime ? formatDisplayTime(dueTime) : 'Add Time'}
              </Text>
            </TouchableOpacity>

            {dueTime && (
              <TouchableOpacity
                onPress={() => setDueTime(null)}
                style={styles.clearBtn}
                hitSlop={6}
              >
                <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Repeat */}
          <Text style={styles.sectionLabel}>Repeat</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            {REPEAT_OPTIONS.map((opt) => {
              const active = repeatRule === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.choiceChip, active && styles.choiceChipActive]}
                  onPress={() => setRepeatRule(opt.value)}
                >
                  <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Reminders (Multiple per task) */}
          <Text style={styles.sectionLabel}>Reminders ({reminders.length})</Text>
          <View style={styles.rowWrap}>
            {OFFSET_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.label}
                style={styles.reminderPresetBtn}
                onPress={() => handleAddOffsetReminder(preset.minutes)}
              >
                <Ionicons name="add" size={14} color={theme.colors.primaryText} />
                <Text style={styles.reminderPresetText}>{preset.label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.reminderPresetBtn}
              onPress={() =>
                setPickerState({
                  target: 'reminderDate',
                  value: dueDate ? parseLocalDate(dueDate) : new Date(),
                })
              }
            >
              <Ionicons name="alarm-outline" size={14} color={theme.colors.primaryText} />
              <Text style={styles.reminderPresetText}>Custom</Text>
            </TouchableOpacity>
          </View>

          {reminders.map((rem) => (
            <View key={rem.id} style={styles.listItemRow}>
              <Ionicons name="notifications" size={16} color={theme.colors.primaryText} />
              <Text style={styles.listItemText}>{formatReminderLabel(rem.remindAt)}</Text>
              <TouchableOpacity
                onPress={() => setReminders((prev) => prev.filter((r) => r.id !== rem.id))}
                hitSlop={8}
              >
                <Ionicons name="close" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          ))}

          {/* Subtasks */}
          <Text style={styles.sectionLabel}>Subtasks ({subtasks.length})</Text>
          {subtasks.map((sub) => (
            <View key={sub.id} style={styles.listItemRow}>
              <TouchableOpacity
                onPress={() =>
                  setSubtasks((prev) =>
                    prev.map((s) =>
                      s.id === sub.id ? { ...s, isCompleted: !s.isCompleted } : s
                    )
                  )
                }
              >
                <Ionicons
                  name={sub.isCompleted ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={sub.isCompleted ? theme.colors.success : theme.colors.textMuted}
                />
              </TouchableOpacity>
              <Text
                style={[
                  styles.listItemText,
                  sub.isCompleted && { textDecorationLine: 'line-through', color: theme.colors.textMuted },
                ]}
              >
                {sub.title}
              </Text>
              <TouchableOpacity
                onPress={() => setSubtasks((prev) => prev.filter((s) => s.id !== sub.id))}
                hitSlop={8}
              >
                <Ionicons name="close" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          ))}

          <View style={styles.inlineAddRow}>
            <TextInput
              style={styles.inlineInput}
              placeholder="Add subtask..."
              placeholderTextColor={theme.colors.textMuted}
              value={newSubtaskTitle}
              onChangeText={setNewSubtaskTitle}
              onSubmitEditing={handleAddSubtask}
              returnKeyType="done"
            />
            <TouchableOpacity style={styles.inlineAddBtn} onPress={handleAddSubtask}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Tags */}
          <Text style={styles.sectionLabel}>Tags</Text>
          <View style={styles.rowWrap}>
            {allKnownTagNames.map((tagName) => {
              const active = selectedTags.includes(tagName);
              return (
                <TouchableOpacity
                  key={tagName}
                  style={[styles.choiceChip, active && styles.choiceChipActive]}
                  onPress={() => handleToggleTag(tagName)}
                >
                  <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                    #{tagName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.inlineAddRow}>
            <TextInput
              style={styles.inlineInput}
              placeholder="Add custom tag (e.g. graphs, mock)..."
              placeholderTextColor={theme.colors.textMuted}
              value={newTagInput}
              onChangeText={setNewTagInput}
              onSubmitEditing={handleAddTag}
              autoCapitalize="none"
              returnKeyType="done"
            />
            <TouchableOpacity style={styles.inlineAddBtn} onPress={handleAddTag}>
              <Ionicons name="pricetag-outline" size={17} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {task && (
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
              <Text style={styles.deleteBtnText}>Delete Task</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {pickerState && (
          <DateTimePicker
            value={pickerState.value}
            mode={
              pickerState.target === 'dueDate' || pickerState.target === 'reminderDate'
                ? 'date'
                : 'time'
            }
            is24Hour={false}
            display="default"
            onChange={handlePickerChange}
          />
        )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  cancelText: {
    fontSize: 15,
    color: theme.colors.textSecondary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  titleInput: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 10,
  },
  notesInput: {
    fontSize: 14,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 18,
    marginBottom: 8,
  },
  chipScroll: {
    flexDirection: 'row',
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginRight: 8,
  },
  choiceChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  choiceText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  choiceTextActive: {
    color: '#FFFFFF',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  datePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
  },
  pickerButtonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  clearBtn: {
    padding: 4,
  },
  reminderPresetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primarySoft,
  },
  reminderPresetText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.primaryText,
  },
  listItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: 8,
  },
  listItemText: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  inlineAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  inlineInput: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  inlineAddBtn: {
    backgroundColor: theme.colors.primary,
    width: 40,
    height: 40,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 28,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.dangerSoft,
  },
  deleteBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.danger,
  },
});
