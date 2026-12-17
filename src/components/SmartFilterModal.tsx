import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrepTick } from '../context/PrepTickContext';
import { Priority, SmartDateFilter, SmartFilter } from '../types/models';
import { ACCENT_PRESETS, PRIORITY_META, theme } from '../theme/tokens';
import { parseSmartFilterCriteria } from '../db/repositories/filtersRepo';

interface SmartFilterModalProps {
  visible: boolean;
  filter: SmartFilter | null;
  onClose: () => void;
}

const DATE_OPTIONS: Array<{ value: SmartDateFilter; label: string }> = [
  { value: 'any', label: 'Any Date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Today' },
  { value: 'next7days', label: 'Next 7 Days' },
  { value: 'no_date', label: 'No Due Date' },
];

export const SmartFilterModal: React.FC<SmartFilterModalProps> = ({
  visible,
  filter,
  onClose,
}) => {
  const { tags, lists, saveSmartFilterItem, removeSmartFilterItem } = usePrepTick();

  const [name, setName] = useState('');
  const [color, setColor] = useState('#6366F1');
  const [priority, setPriority] = useState<Priority | null>(null);
  const [tagName, setTagName] = useState<string | null>(null);
  const [listId, setListId] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<SmartDateFilter>('any');
  const [onlyPending, setOnlyPending] = useState(true);

  useEffect(() => {
    if (!visible) return;
    if (filter) {
      const c = parseSmartFilterCriteria(filter.criteriaJson);
      setName(filter.name);
      setColor(filter.color);
      setPriority(c.priority ?? null);
      setTagName(c.tagName ?? null);
      setListId(c.listId ?? null);
      setDateRange(c.dateRange ?? 'any');
      setOnlyPending(c.onlyPending !== false);
    } else {
      setName('');
      setColor('#6366F1');
      setPriority(null);
      setTagName(null);
      setListId(null);
      setDateRange('any');
      setOnlyPending(true);
    }
  }, [visible, filter]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Give your smart filter a short name.');
      return;
    }
    await saveSmartFilterItem({
      id: filter?.id,
      name,
      color,
      criteria: {
        priority,
        tagName,
        listId,
        dateRange,
        onlyPending,
      },
    });
    onClose();
  };

  const handleDelete = () => {
    if (!filter) return;
    Alert.alert('Delete Smart Filter', `Remove "${filter.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeSmartFilterItem(filter.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{filter ? 'Edit Smart Filter' : 'New Smart Filter'}</Text>
          <TouchableOpacity onPress={handleSave}>
            <Text style={styles.saveText}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Filter Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. DSA High Priority"
            placeholderTextColor={theme.colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Badge Color</Text>
          <View style={styles.rowWrap}>
            {ACCENT_PRESETS.map((p) => {
              const active = color === p.value;
              return (
                <TouchableOpacity
                  key={p.value}
                  style={[styles.colorDot, { backgroundColor: p.value }, active && styles.colorDotActive]}
                  onPress={() => setColor(p.value)}
                >
                  {active && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Due Date Window</Text>
          <View style={styles.rowWrap}>
            {DATE_OPTIONS.map((opt) => {
              const active = dateRange === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.chip, active && { backgroundColor: color, borderColor: color }]}
                  onPress={() => setDateRange(opt.value)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Priority</Text>
          <View style={styles.rowWrap}>
            <TouchableOpacity
              style={[styles.chip, priority === null && styles.chipActive]}
              onPress={() => setPriority(null)}
            >
              <Text style={[styles.chipText, priority === null && styles.chipTextActive]}>Any</Text>
            </TouchableOpacity>
            {([3, 2, 1] as Priority[]).map((p) => {
              const meta = PRIORITY_META[p];
              const active = priority === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.chip,
                    active && { backgroundColor: meta.softBg, borderColor: meta.color },
                  ]}
                  onPress={() => setPriority(p)}
                >
                  <Text style={[styles.chipText, active && { color: meta.color, fontWeight: '700' }]}>
                    {meta.shortLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>List</Text>
          <View style={styles.rowWrap}>
            <TouchableOpacity
              style={[styles.chip, listId === null && styles.chipActive]}
              onPress={() => setListId(null)}
            >
              <Text style={[styles.chipText, listId === null && styles.chipTextActive]}>Any List</Text>
            </TouchableOpacity>
            {lists.map((l) => {
              const active = listId === l.id;
              return (
                <TouchableOpacity
                  key={l.id}
                  style={[styles.chip, active && { backgroundColor: l.color, borderColor: l.color }]}
                  onPress={() => setListId(l.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{l.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Tag</Text>
          <View style={styles.rowWrap}>
            <TouchableOpacity
              style={[styles.chip, tagName === null && styles.chipActive]}
              onPress={() => setTagName(null)}
            >
              <Text style={[styles.chipText, tagName === null && styles.chipTextActive]}>Any Tag</Text>
            </TouchableOpacity>
            {tags.map((tg) => {
              const active = tagName === tg.name;
              return (
                <TouchableOpacity
                  key={tg.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setTagName(tg.name)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>#{tg.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Show pending tasks only</Text>
            <Switch
              value={onlyPending}
              onValueChange={setOnlyPending}
              trackColor={{ false: '#334155', true: color }}
              thumbColor="#FFFFFF"
            />
          </View>

          {filter && (
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={17} color={theme.colors.danger} />
              <Text style={styles.deleteText}>Delete Smart Filter</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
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
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 8,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDotActive: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 13,
    marginTop: 18,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 22,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.dangerSoft,
  },
  deleteText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.danger,
  },
});
