import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { FinanceTaskItem } from '../types/models';
import { theme } from '../theme/tokens';
import { EmptyState } from './EmptyState';

type StatusFilter = 'all' | 'pending' | 'done';

export const FinanceTodoView: React.FC = () => {
  const {
    financeTasks,
    accentColor,
    isRefreshing,
    refreshAll,
    toggleFinanceTask,
    saveFinanceNotes,
    saveFinanceTaskItem,
    removeFinanceTaskItem,
  } = usePrepTick();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedWeek, setSelectedWeek] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Custom task modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [draftTopic, setDraftTopic] = useState('');
  const [draftModule, setDraftModule] = useState('Personal finance');
  const [draftStudy, setDraftStudy] = useState('');
  const [draftPractice, setDraftPractice] = useState('');
  const [draftSource, setDraftSource] = useState('Personal');
  const [draftMinutes, setDraftMinutes] = useState('30');

  const summary = useMemo(() => {
    const total = financeTasks.length;
    const done = financeTasks.filter((t) => t.isCompleted).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const doneMins = financeTasks
      .filter((t) => t.isCompleted)
      .reduce((acc, t) => acc + t.minutes, 0);
    const totalMins = financeTasks.reduce((acc, t) => acc + t.minutes, 0);
    const nextPending = financeTasks.find((t) => !t.isCompleted) ?? null;
    return { total, done, pct, doneMins, totalMins, nextPending };
  }, [financeTasks]);

  const weekMeta = useMemo(() => {
    const map = new Map<
      number,
      { weekNum: number; module: string; total: number; done: number }
    >();
    for (const item of financeTasks) {
      const entry = map.get(item.weekNum);
      if (entry) {
        entry.total += 1;
        if (item.isCompleted) entry.done += 1;
      } else {
        map.set(item.weekNum, {
          weekNum: item.weekNum,
          module: item.module,
          total: 1,
          done: item.isCompleted ? 1 : 0,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.weekNum - b.weekNum);
  }, [financeTasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return financeTasks.filter((item) => {
      if (statusFilter === 'pending' && item.isCompleted) return false;
      if (statusFilter === 'done' && !item.isCompleted) return false;
      if (selectedWeek !== 'all' && item.weekNum !== selectedWeek) return false;
      if (!q) return true;
      return (
        item.topic.toLowerCase().includes(q) ||
        item.module.toLowerCase().includes(q) ||
        item.studyTask.toLowerCase().includes(q) ||
        item.practiceTask.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        `day ${item.dayNum}`.includes(q)
      );
    });
  }, [financeTasks, statusFilter, selectedWeek, search]);

  const handleOpenNotes = (item: FinanceTaskItem) => {
    setEditingNotesId(item.id);
    setNotesDraft(item.notes);
  };

  const handleSaveNotes = async (id: string) => {
    await saveFinanceNotes(id, notesDraft);
    setEditingNotesId(null);
  };

  const handleCreateCustom = async () => {
    if (!draftTopic.trim()) {
      Alert.alert('Topic required', 'Please enter a topic title.');
      return;
    }
    await saveFinanceTaskItem({
      module: draftModule.trim() || 'Personal finance',
      topic: draftTopic.trim(),
      studyTask: draftStudy.trim() || draftTopic.trim(),
      practiceTask: draftPractice.trim(),
      source: draftSource.trim() || 'Personal',
      minutes: Number(draftMinutes) || 30,
    });
    setAddModalOpen(false);
    setDraftTopic('');
    setDraftStudy('');
    setDraftPractice('');
  };

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      {/* Hero Progress Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroEyebrow}>90-DAY FINANCE ROADMAP</Text>
            <Text style={styles.heroTitle}>
              {summary.done} / {summary.total} completed
            </Text>
            <Text style={styles.heroSub}>
              {Math.round(summary.doneMins / 60 * 10) / 10}h /{' '}
              {Math.round(summary.totalMins / 60 * 10) / 10}h · {summary.pct}% done
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: accentColor }]}
            onPress={() => setAddModalOpen(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${summary.pct}%`,
                backgroundColor:
                  summary.pct === 100 ? theme.colors.success : accentColor,
              },
            ]}
          />
        </View>

        {summary.nextPending && (
          <View style={styles.nextUpBox}>
            <TouchableOpacity
              style={[
                styles.checkbox,
                summary.nextPending.isCompleted && {
                  backgroundColor: theme.colors.success,
                  borderColor: theme.colors.success,
                },
              ]}
              onPress={() =>
                toggleFinanceTask(
                  summary.nextPending!.id,
                  !summary.nextPending!.isCompleted
                )
              }
            >
              {summary.nextPending.isCompleted && (
                <Ionicons name="checkmark" size={15} color="#FFFFFF" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => {
                setSelectedWeek('all');
                setStatusFilter('pending');
                setExpandedId(summary.nextPending!.id);
              }}
            >
              <Text style={[styles.nextUpLabel, { color: accentColor }]}>
                UP NEXT · DAY {summary.nextPending.dayNum} · WEEK {summary.nextPending.weekNum}
              </Text>
              <Text style={styles.nextUpTitle} numberOfLines={1}>
                {summary.nextPending.topic}
              </Text>
              <Text style={styles.nextUpSub} numberOfLines={1}>
                {summary.nextPending.practiceTask || summary.nextPending.studyTask}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={17} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search day, topic, SIP, Varsity, SEBI..."
          placeholderTextColor={theme.colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={17} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Status Chips */}
      <View style={styles.statusRow}>
        {(
          [
            { key: 'all', label: `All (${summary.total})` },
            { key: 'pending', label: `To-Do (${summary.total - summary.done})` },
            { key: 'done', label: `Done (${summary.done})` },
          ] as Array<{ key: StatusFilter; label: string }>
        ).map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.statusChip,
                active && { backgroundColor: accentColor, borderColor: accentColor },
              ]}
              onPress={() => setStatusFilter(tab.key)}
            >
              <Text style={[styles.statusText, active && styles.statusTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Week Filter Row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.weekScroll}
      >
        <TouchableOpacity
          style={[
            styles.weekChip,
            selectedWeek === 'all' && {
              borderColor: accentColor,
              backgroundColor: `${accentColor}22`,
            },
          ]}
          onPress={() => setSelectedWeek('all')}
        >
          <Text
            style={[
              styles.weekChipText,
              selectedWeek === 'all' && { color: theme.colors.textPrimary },
            ]}
          >
            All Weeks
          </Text>
        </TouchableOpacity>
        {weekMeta.map((w) => {
          const active = selectedWeek === w.weekNum;
          const allWeekDone = w.done === w.total;
          return (
            <TouchableOpacity
              key={w.weekNum}
              style={[
                styles.weekChip,
                active && {
                  borderColor: accentColor,
                  backgroundColor: `${accentColor}22`,
                },
              ]}
              onPress={() => setSelectedWeek(w.weekNum)}
            >
              <Text
                style={[
                  styles.weekChipText,
                  active && { color: theme.colors.textPrimary },
                  allWeekDone && !active && { color: theme.colors.success },
                ]}
              >
                W{w.weekNum} · {w.module} ({w.done}/{w.total})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderItem = ({ item }: { item: FinanceTaskItem }) => {
    const expanded = expandedId === item.id;
    const isEditingNotes = editingNotesId === item.id;

    return (
      <View
        style={[
          styles.taskCard,
          item.isCompleted && styles.taskCardDone,
        ]}
      >
        <View style={styles.taskRow}>
          <TouchableOpacity
            style={[
              styles.checkbox,
              item.isCompleted && {
                backgroundColor: theme.colors.success,
                borderColor: theme.colors.success,
              },
            ]}
            onPress={() => toggleFinanceTask(item.id, !item.isCompleted)}
            hitSlop={8}
          >
            {item.isCompleted && <Ionicons name="checkmark" size={15} color="#FFFFFF" />}
          </TouchableOpacity>

          <TouchableOpacity
            style={{ flex: 1 }}
            onPress={() => setExpandedId(expanded ? null : item.id)}
            activeOpacity={0.8}
          >
            <View style={styles.metaRow}>
              <View style={[styles.dayBadge, { backgroundColor: `${accentColor}22` }]}>
                <Text style={[styles.dayBadgeText, { color: accentColor }]}>
                  Day {item.dayNum} · W{item.weekNum}
                </Text>
              </View>
              <Text style={styles.moduleLabel} numberOfLines={1}>
                {item.module}
              </Text>
              <Text style={styles.minBadge}>{item.minutes}m</Text>
            </View>

            <Text
              style={[
                styles.topicTitle,
                item.isCompleted && styles.topicTitleDone,
              ]}
            >
              {item.topic}
            </Text>

            {!expanded && (
              <Text style={styles.previewLine} numberOfLines={1}>
                {item.studyTask}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExpandedId(expanded ? null : item.id)}
            hitSlop={8}
            style={styles.expandIcon}
          >
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={theme.colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        {expanded && (
          <View style={styles.detailsBox}>
            <View style={styles.detailBlock}>
              <Text style={styles.detailLabel}>STUDY / LEARN</Text>
              <Text style={styles.detailText}>{item.studyTask}</Text>
            </View>

            {!!item.practiceTask && (
              <View style={styles.detailBlock}>
                <Text style={[styles.detailLabel, { color: '#38BDF8' }]}>
                  PRACTICE TASK
                </Text>
                <Text style={styles.detailText}>{item.practiceTask}</Text>
              </View>
            )}

            <View style={styles.sourceRow}>
              <Ionicons name="book-outline" size={14} color={theme.colors.textSecondary} />
              <Text style={styles.sourceText}>{item.source}</Text>
            </View>

            {isEditingNotes ? (
              <View style={styles.notesEditBox}>
                <TextInput
                  style={styles.notesInput}
                  placeholder="Write calculations, key formulas, or takeaways..."
                  placeholderTextColor={theme.colors.textMuted}
                  value={notesDraft}
                  onChangeText={setNotesDraft}
                  multiline
                />
                <View style={styles.notesActions}>
                  <TouchableOpacity
                    style={styles.notesCancelBtn}
                    onPress={() => setEditingNotesId(null)}
                  >
                    <Text style={styles.notesCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.notesSaveBtn, { backgroundColor: accentColor }]}
                    onPress={() => handleSaveNotes(item.id)}
                  >
                    <Text style={styles.notesSaveText}>Save Note</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.actionFooter}>
                <TouchableOpacity
                  style={styles.noteChipBtn}
                  onPress={() => handleOpenNotes(item)}
                >
                  <Ionicons name="create-outline" size={14} color={accentColor} />
                  <Text style={[styles.noteChipText, { color: accentColor }]}>
                    {item.notes ? 'Edit Note' : 'Add Note'}
                  </Text>
                </TouchableOpacity>

                {!item.id.startsWith('fin_day_') && (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() =>
                      Alert.alert('Delete To-Do?', `Remove "${item.topic}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => removeFinanceTaskItem(item.id),
                        },
                      ])
                    }
                  >
                    <Ionicons name="trash-outline" size={14} color={theme.colors.danger} />
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {!!item.notes && !isEditingNotes && (
              <View style={styles.savedNoteCard}>
                <Text style={styles.savedNoteLabel}>YOUR NOTES</Text>
                <Text style={styles.savedNoteText}>{item.notes}</Text>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredTasks}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
        ListEmptyComponent={
          <EmptyState
            icon="checkbox-outline"
            title="No matching tasks"
            subtitle="Try clearing your search or switching Week / To-Do filters."
          />
        }
      />

      {/* Add Custom To-Do Modal */}
      <Modal
        visible={addModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setAddModalOpen(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Finance / Study To-Do</Text>
            <TouchableOpacity onPress={handleCreateCustom}>
              <Text style={[styles.saveText, { color: accentColor }]}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>Topic Title *</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="e.g., Read Zerodha Varsity Chapter 3"
              placeholderTextColor={theme.colors.textMuted}
              value={draftTopic}
              onChangeText={setDraftTopic}
            />

            <Text style={styles.fieldLabel}>Module / Category</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="e.g., Mutual funds I"
              placeholderTextColor={theme.colors.textMuted}
              value={draftModule}
              onChangeText={setDraftModule}
            />

            <Text style={styles.fieldLabel}>Study / Read Goal</Text>
            <TextInput
              style={[styles.fieldInput, styles.fieldMulti]}
              placeholder="What to read or understand..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftStudy}
              onChangeText={setDraftStudy}
              multiline
            />

            <Text style={styles.fieldLabel}>Practice Exercise</Text>
            <TextInput
              style={[styles.fieldInput, styles.fieldMulti]}
              placeholder="Hands-on problem or calculation..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftPractice}
              onChangeText={setDraftPractice}
              multiline
            />

            <Text style={styles.fieldLabel}>Source &amp; Minutes</Text>
            <View style={styles.rowInputs}>
              <TextInput
                style={[styles.fieldInput, { flex: 2 }]}
                placeholder="Source (RBI / Varsity / SEBI)"
                placeholderTextColor={theme.colors.textMuted}
                value={draftSource}
                onChangeText={setDraftSource}
              />
              <TextInput
                style={[styles.fieldInput, { flex: 1 }]}
                placeholder="30"
                placeholderTextColor={theme.colors.textMuted}
                value={draftMinutes}
                onChangeText={setDraftMinutes}
                keyboardType="number-pad"
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 10,
  },
  headerBlock: {
    paddingTop: 8,
    paddingBottom: 4,
    gap: 10,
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
    letterSpacing: 0.9,
    color: theme.colors.textMuted,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  heroSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  nextUpBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 11,
    marginTop: 2,
  },
  nextUpLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  nextUpTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 1,
  },
  nextUpSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: theme.colors.textPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  statusTextActive: {
    color: '#FFFFFF',
  },
  weekScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  weekChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  weekChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  taskCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 13,
  },
  taskCardDone: {
    opacity: 0.72,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: theme.colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 4,
  },
  dayBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dayBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  moduleLabel: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  minBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  topicTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  topicTitleDone: {
    textDecorationLine: 'line-through',
    color: theme.colors.textSecondary,
  },
  previewLine: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 3,
  },
  expandIcon: {
    paddingTop: 4,
  },
  detailsBox: {
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 10,
  },
  detailBlock: {
    gap: 3,
  },
  detailLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: theme.colors.success,
  },
  detailText: {
    fontSize: 13,
    color: theme.colors.textPrimary,
    lineHeight: 19,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  sourceText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  actionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  noteChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  noteChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.danger,
  },
  notesEditBox: {
    gap: 8,
  },
  notesInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    padding: 10,
    minHeight: 74,
    fontSize: 13,
    color: theme.colors.textPrimary,
    textAlignVertical: 'top',
  },
  notesActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  notesCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceAlt,
  },
  notesCancelText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  notesSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  notesSaveText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  savedNoteCard: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    padding: 10,
    gap: 3,
  },
  savedNoteLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: theme.colors.textMuted,
  },
  savedNoteText: {
    fontSize: 12.5,
    color: theme.colors.textPrimary,
    lineHeight: 18,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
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
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalBody: {
    padding: 16,
    gap: 10,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  fieldInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  fieldMulti: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
});
