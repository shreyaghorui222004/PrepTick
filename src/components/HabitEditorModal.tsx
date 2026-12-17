import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { HabitWithStats } from '../db/repositories/habitsRepo';
import { theme } from '../theme/tokens';
import { formatDisplayTime, toLocalTimeString } from '../utils/date';

interface HabitEditorModalProps {
  visible: boolean;
  habit: HabitWithStats | null;
  onClose: () => void;
}

const HABIT_COLORS = [
  '#6366F1',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#F43F5E',
  '#8B5CF6',
];

const HABIT_ICONS = [
  'code-slash-outline',
  'server-outline',
  'briefcase-outline',
  'book-outline',
  'calculator-outline',
  'flame-outline',
  'rocket-outline',
  'sparkles-outline',
];

const HABIT_PRESETS = [
  { title: 'Solve 2 DSA problems', icon: 'code-slash-outline', color: '#6366F1', target: 6 },
  { title: '15m SQL practice', icon: 'server-outline', color: '#0EA5E9', target: 5 },
  { title: 'Apply to 3 companies', icon: 'briefcase-outline', color: '#10B981', target: 5 },
  { title: 'Read 1 AI / LLM paper', icon: 'book-outline', color: '#F59E0B', target: 4 },
  { title: 'Do 1 Aptitude topic', icon: 'calculator-outline', color: '#8B5CF6', target: 5 },
];

function timeToDate(timeStr: string): Date {
  const [h, m] = timeStr.split(':').map(Number);
  const d = new Date();
  d.setHours(h || 19, m || 0, 0, 0);
  return d;
}

export const HabitEditorModal: React.FC<HabitEditorModalProps> = ({
  visible,
  habit,
  onClose,
}) => {
  const { saveHabitItem, removeHabitItem, notificationsGranted, requestNotificationPermissions } =
    usePrepTick();

  const [title, setTitle] = useState('');
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [icon, setIcon] = useState(HABIT_ICONS[0]);
  const [targetDays, setTargetDays] = useState(5);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('19:00');
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (habit) {
      setTitle(habit.title);
      setColor(habit.color);
      setIcon(habit.icon);
      setTargetDays(habit.targetDaysPerWeek);
      setReminderEnabled(Boolean(habit.reminderTime));
      setReminderTime(habit.reminderTime ?? '19:00');
    } else {
      setTitle('');
      setColor(HABIT_COLORS[0]);
      setIcon(HABIT_ICONS[0]);
      setTargetDays(5);
      setReminderEnabled(false);
      setReminderTime('19:00');
    }
    setPickerOpen(false);
  }, [visible, habit]);

  const handleToggleReminder = async (val: boolean) => {
    if (val && !notificationsGranted) {
      await requestNotificationPermissions();
    }
    setReminderEnabled(val);
  };

  const handleTimeChange = (event: DateTimePickerEvent, selected?: Date) => {
    setPickerOpen(false);
    if (event.type === 'set' && selected) {
      setReminderTime(toLocalTimeString(selected));
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Habit title required', 'Enter a daily habit to track.');
      return;
    }
    await saveHabitItem({
      id: habit?.id,
      title,
      color,
      icon,
      targetDaysPerWeek: targetDays,
      reminderTime: reminderEnabled ? reminderTime : null,
    });
    onClose();
  };

  const handleDelete = () => {
    if (!habit) return;
    Alert.alert('Delete Habit', `Delete "${habit.title}" and its streak history?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeHabitItem(habit.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={8}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{habit ? 'Edit Habit' : 'New Placement Habit'}</Text>
          <TouchableOpacity onPress={handleSave} hitSlop={8}>
            <Text style={[styles.saveText, { color }]}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {!habit && (
            <>
              <Text style={styles.label}>Quick Templates</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {HABIT_PRESETS.map((p) => (
                  <TouchableOpacity
                    key={p.title}
                    style={styles.presetChip}
                    onPress={() => {
                      setTitle(p.title);
                      setIcon(p.icon);
                      setColor(p.color);
                      setTargetDays(p.target);
                    }}
                  >
                    <Ionicons
                      name={p.icon as keyof typeof Ionicons.glyphMap}
                      size={14}
                      color={p.color}
                    />
                    <Text style={styles.presetText}>{p.title}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={styles.label}>Habit Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Solve 2 DSA problems"
            placeholderTextColor={theme.colors.textMuted}
            value={title}
            onChangeText={setTitle}
            autoFocus={!habit}
          />

          <Text style={styles.label}>Weekly Target ({targetDays} days/week)</Text>
          <View style={styles.targetRow}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => {
              const active = targetDays === n;
              return (
                <TouchableOpacity
                  key={n}
                  style={[
                    styles.targetBtn,
                    active && { backgroundColor: color, borderColor: color },
                  ]}
                  onPress={() => setTargetDays(n)}
                >
                  <Text style={[styles.targetText, active && { color: '#FFFFFF' }]}>{n}d</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Accent Color</Text>
          <View style={styles.paletteRow}>
            {HABIT_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  styles.colorDot,
                  { backgroundColor: c },
                  color === c && styles.colorDotSelected,
                ]}
                onPress={() => setColor(c)}
              />
            ))}
          </View>

          <Text style={styles.label}>Icon</Text>
          <View style={styles.paletteRow}>
            {HABIT_ICONS.map((ic) => {
              const active = icon === ic;
              return (
                <TouchableOpacity
                  key={ic}
                  style={[
                    styles.iconBtn,
                    active && { backgroundColor: color, borderColor: color },
                  ]}
                  onPress={() => setIcon(ic)}
                >
                  <Ionicons
                    name={ic as keyof typeof Ionicons.glyphMap}
                    size={20}
                    color={active ? '#FFFFFF' : theme.colors.textSecondary}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Daily Reminder (Optional)</Text>
          <View style={styles.reminderCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.reminderTitle}>Daily Ping</Text>
              <Text style={styles.reminderSub}>
                {reminderEnabled
                  ? `Reminds daily at ${formatDisplayTime(reminderTime)}`
                  : 'Off · Tap switch to schedule'}
              </Text>
            </View>
            {reminderEnabled && (
              <TouchableOpacity
                style={styles.timePill}
                onPress={() => setPickerOpen(true)}
              >
                <Text style={[styles.timeText, { color }]}>
                  {formatDisplayTime(reminderTime)}
                </Text>
              </TouchableOpacity>
            )}
            <Switch
              value={reminderEnabled}
              onValueChange={handleToggleReminder}
              trackColor={{ false: '#334155', true: '#4F46E5' }}
              thumbColor={reminderEnabled ? '#A5B4FC' : '#94A3B8'}
            />
          </View>

          {habit && (
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
              <Text style={styles.deleteBtnText}>Delete Habit</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {pickerOpen && (
          <DateTimePicker
            value={timeToDate(reminderTime)}
            mode="time"
            is24Hour={false}
            display="default"
            onChange={handleTimeChange}
          />
        )}
      </KeyboardAvoidingView>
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
  cancelText: {
    fontSize: 15,
    color: theme.colors.textSecondary,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '800',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 16,
    marginBottom: 8,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    marginRight: 8,
  },
  presetText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  targetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  targetBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  targetText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  paletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 14,
  },
  reminderTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  reminderSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  timePill: {
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
  },
  timeText: {
    fontSize: 12.5,
    fontWeight: '700',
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
