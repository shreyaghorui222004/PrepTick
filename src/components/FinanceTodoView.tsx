import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { getContrastTextColor, theme } from '../theme/tokens';
import { EmptyState } from './EmptyState';
import { FilterBottomSheet, UnifiedFilterHeader } from './ListPrimitives';

type StatusFilter = 'all' | 'pending' | 'done';

export const FinanceTodoView: React.FC<{
  focusItemId?: string;
  focusNonce?: number;
}> = ({ focusItemId, focusNonce }) => {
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
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [collapsedWeeks, setCollapsedWeeks] = useState<Record<number, boolean>>({});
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
    const activeWeek = nextPending?.weekNum ?? 1;
    return { total, done, pct, doneMins, totalMins, nextPending, activeWeek };
  }, [financeTasks]);

  useEffect(() => {
    if (!focusItemId) return;
    const target = financeTasks.find((t) => t.id === focusItemId);
    if (!target) return;
    setStatusFilter('all');
    setSelectedWeek('all');
    setSearch('');
    setCollapsedWeeks((prev) => ({ ...prev, [target.weekNum]: false }));
    setExpandedId(target.id);
  }, [focusItemId, focusNonce, financeTasks]);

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

  const weekGroups = useMemo(() => {
    const map = new Map<
      number,
      { weekNum: number; module: string; tasks: FinanceTaskItem[] }
    >();
    for (const item of filteredTasks) {
      const grp = map.get(item.weekNum);
      if (grp) {
        grp.tasks.push(item);
      } else {
        map.set(item.weekNum, {
          weekNum: item.weekNum,
          module: item.module,
          tasks: [item],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.weekNum - b.weekNum);
  }, [filteredTasks]);

  const isWeekExpanded = (weekNum: number): boolean => {
    if (search.trim().length > 0 || selectedWeek !== 'all') {
      return true;
    }
    if (weekNum in collapsedWeeks) {
      return !collapsedWeeks[weekNum];
    }
    return weekNum === summary.activeWeek;
  };

  const toggleWeekAccordion = (weekNum: number) => {
    const currentlyOpen = isWeekExpanded(weekNum);
    setCollapsedWeeks((prev) => ({
      ...prev,
      [weekNum]: currentlyOpen,
    }));
  };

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

  const activeText = getContrastTextColor(accentColor);

  const renderTaskRow = (item: FinanceTaskItem) => {
    const expanded = expandedId === item.id;
    const isEditingNotes = editingNotesId === item.id;

    return (
      <View
        key={item.id}
        style={[styles.taskCard, item.isCompleted && styles.taskCardDone]}
      >
        <View style={styles.taskRow}>
          <TouchableOpacity
            style={styles.touchTarget48}
            onPress={() => toggleFinanceTask(item.id, !item.isCompleted)}
            accessibilityLabel={item.isCompleted ? 'Mark incomplete' : 'Mark complete'}
          >
            <View
              style={[
                styles.checkbox,
                { borderColor: accentColor },
                item.isCompleted && {
                  backgroundColor: theme.colors.success,
                  borderColor: theme.colors.success,
                },
              ]}
            >
              {item.isCompleted && (
                <Ionicons name="checkmark" size={14} color={theme.colors.onAccent} />
              )}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.taskBody}
            onPress={() => setExpandedId(expanded ? null : item.id)}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.topicTitle, item.isCompleted && styles.topicTitleDone]}
              numberOfLines={2}
            >
              {item.topic}
            </Text>
            <Text style={styles.metaLine} numberOfLines={1}>
              Day {item.dayNum} · {item.minutes}m
              {item.notes ? ' · Note' : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExpandedId(expanded ? null : item.id)}
            style={styles.touchTarget48}
            accessibilityLabel="Toggle task details"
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
                    <Text style={[styles.notesSaveText, { color: activeText }]}>
                      Save Note
                    </Text>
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
                    <Ionicons name="trash-outline" size={14} color={theme.colors.missed} />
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
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
      >
        {/* Pinned Up Next Card First */}
        {summary.nextPending && (
          <View style={styles.nextUpCard}>
            <TouchableOpacity
              style={styles.touchTarget48}
              onPress={() =>
                toggleFinanceTask(
                  summary.nextPending!.id,
                  !summary.nextPending!.isCompleted
                )
              }
              accessibilityLabel="Complete Up Next task"
            >
              <View style={[styles.checkbox, { borderColor: accentColor }]} />
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => {
                setSelectedWeek('all');
                setStatusFilter('all');
                setCollapsedWeeks((prev) => ({
                  ...prev,
                  [summary.nextPending!.weekNum]: false,
                }));
                setExpandedId(summary.nextPending!.id);
              }}
            >
              <Text style={[styles.nextUpLabel, { color: accentColor }]}>
                UP NEXT · DAY {summary.nextPending.dayNum} · WEEK{' '}
                {summary.nextPending.weekNum}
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

        {/* Compact Progress Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>
                {summary.done} / {summary.total} Finance Days
              </Text>
              <Text style={styles.heroSub}>
                {Math.round((summary.doneMins / 60) * 10) / 10}h /{' '}
                {Math.round((summary.totalMins / 60) * 10) / 10}h · {summary.pct}% done
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: accentColor }]}
              onPress={() => setAddModalOpen(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={18} color={activeText} />
              <Text style={[styles.addBtnText, { color: activeText }]}>Add</Text>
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
        </View>

        {/* Search + Single Filter Chip Row */}
        <View style={styles.filterHeaderOffset}>
          <UnifiedFilterHeader
            search={search}
            onChangeSearch={setSearch}
            placeholder="Search day, topic, SIP, Varsity, SEBI..."
            accentColor={accentColor}
            extraFilterCount={selectedWeek !== 'all' ? 1 : 0}
            onOpenFilters={() => setFilterSheetOpen(true)}
            chips={[
              {
                key: 'all',
                label: `All (${summary.total})`,
                active: statusFilter === 'all',
                onPress: () => setStatusFilter('all'),
              },
              {
                key: 'pending',
                label: `To Do (${summary.total - summary.done})`,
                active: statusFilter === 'pending',
                onPress: () =>
                  setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending'),
              },
              {
                key: 'done',
                label: `Done (${summary.done})`,
                active: statusFilter === 'done',
                onPress: () =>
                  setStatusFilter(statusFilter === 'done' ? 'all' : 'done'),
              },
            ]}
          />
        </View>

        {/* Collapsible Weekly Sections */}
        {weekGroups.length === 0 ? (
          <EmptyState
            icon="checkbox-outline"
            title="No matching finance tasks"
            subtitle="Clear your week, search, or status filters to view the roadmap."
            actionLabel="Reset Filters"
            onAction={() => {
              setSelectedWeek('all');
              setStatusFilter('all');
              setSearch('');
            }}
          />
        ) : (
          weekGroups.map((group) => {
            const open = isWeekExpanded(group.weekNum);
            const weekDoneCount = group.tasks.filter((t) => t.isCompleted).length;
            const metaInfo = weekMeta.find((w) => w.weekNum === group.weekNum);
            const totalDoneInWeek = metaInfo?.done ?? weekDoneCount;
            const totalInWeek = metaInfo?.total ?? group.tasks.length;
            const isComplete = totalDoneInWeek === totalInWeek;

            return (
              <View key={group.weekNum} style={styles.weekSection}>
                <TouchableOpacity
                  style={styles.weekHeaderCard}
                  onPress={() => toggleWeekAccordion(group.weekNum)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.weekHeaderTitle}>
                      Week {group.weekNum} · {group.module}
                    </Text>
                    <Text
                      style={[
                        styles.weekHeaderMeta,
                        isComplete && { color: theme.colors.success },
                      ]}
                    >
                      {totalDoneInWeek}/{totalInWeek} completed
                    </Text>
                  </View>
                  <Ionicons
                    name={open ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={theme.colors.textSecondary}
                  />
                </TouchableOpacity>

                {open && (
                  <View style={styles.weekTasksWrap}>
                    {group.tasks.map(renderTaskRow)}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Week Filter Bottom Sheet */}
      <FilterBottomSheet
        visible={filterSheetOpen}
        title="Filter by Week"
        accentColor={accentColor}
        onClose={() => setFilterSheetOpen(false)}
        onClear={() => {
          setSelectedWeek('all');
          setFilterSheetOpen(false);
        }}
      >
        <View style={styles.weekGrid}>
          <TouchableOpacity
            style={[
              styles.sheetChip,
              selectedWeek === 'all' && {
                backgroundColor: accentColor,
                borderColor: accentColor,
              },
            ]}
            onPress={() => setSelectedWeek('all')}
          >
            <Text
              style={[
                styles.sheetChipText,
                selectedWeek === 'all' && { color: activeText, fontWeight: '700' },
              ]}
            >
              All Weeks ({summary.done}/{summary.total})
            </Text>
          </TouchableOpacity>
          {weekMeta.map((w) => {
            const active = selectedWeek === w.weekNum;
            return (
              <TouchableOpacity
                key={w.weekNum}
                style={[
                  styles.sheetChip,
                  active && {
                    backgroundColor: accentColor,
                    borderColor: accentColor,
                  },
                ]}
                onPress={() => setSelectedWeek(w.weekNum)}
              >
                <Text
                  style={[
                    styles.sheetChipText,
                    active && { color: activeText, fontWeight: '700' },
                  ]}
                >
                  W{w.weekNum} · {w.module} ({w.done}/{w.total})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </FilterBottomSheet>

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
            <Text style={styles.modalTitle}>Add Finance To-Do</Text>
            <TouchableOpacity onPress={handleCreateCustom}>
              <Text style={[styles.saveText, { color: accentColor }]}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalBody}
            keyboardShouldPersistTaps="handled"
          >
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
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    paddingBottom: 32,
    gap: theme.spacing.md,
  },
  filterHeaderOffset: {
    marginHorizontal: -theme.spacing.lg,
  },
  nextUpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    paddingRight: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  nextUpLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  nextUpTitle: {
    fontSize: theme.typography.item,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  nextUpSub: {
    fontSize: theme.typography.meta,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  heroCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  heroTitle: {
    fontSize: theme.typography.item,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  heroSub: {
    fontSize: theme.typography.meta,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: theme.radius.sm,
  },
  addBtnText: {
    fontSize: theme.typography.meta,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  weekSection: {
    gap: theme.spacing.sm,
  },
  weekHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  weekHeaderTitle: {
    fontSize: theme.typography.body,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  weekHeaderMeta: {
    fontSize: theme.typography.meta,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  weekTasksWrap: {
    gap: theme.spacing.sm,
  },
  taskCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  taskCardDone: {
    opacity: 0.72,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  touchTarget48: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskBody: {
    flex: 1,
    paddingVertical: 6,
  },
  topicTitle: {
    fontSize: theme.typography.item,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 21,
  },
  topicTitleDone: {
    textDecorationLine: 'line-through',
    color: theme.colors.textSecondary,
  },
  metaLine: {
    fontSize: theme.typography.meta,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  detailsBox: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  detailBlock: {
    gap: 2,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
    letterSpacing: 0.5,
  },
  detailText: {
    fontSize: theme.typography.body,
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sourceText: {
    fontSize: theme.typography.meta,
    color: theme.colors.textSecondary,
  },
  actionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  noteChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceAlt,
  },
  noteChipText: {
    fontSize: theme.typography.meta,
    fontWeight: '600',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.dangerSoft,
  },
  deleteText: {
    fontSize: theme.typography.meta,
    fontWeight: '600',
    color: theme.colors.missed,
  },
  notesEditBox: {
    gap: theme.spacing.sm,
  },
  notesInput: {
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    color: theme.colors.textPrimary,
    fontSize: theme.typography.body,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  notesActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.sm,
  },
  notesCancelBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceAlt,
    justifyContent: 'center',
  },
  notesCancelText: {
    fontSize: theme.typography.body,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  notesSaveBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: theme.radius.sm,
    justifyContent: 'center',
  },
  notesSaveText: {
    fontSize: theme.typography.body,
    fontWeight: '700',
  },
  savedNoteCard: {
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: theme.radius.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  savedNoteLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 2,
  },
  savedNoteText: {
    fontSize: theme.typography.meta,
    color: theme.colors.textPrimary,
    lineHeight: 18,
  },
  weekGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  sheetChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
  },
  sheetChipText: {
    fontSize: theme.typography.meta,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  modalSafe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  cancelText: {
    fontSize: theme.typography.body,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  modalTitle: {
    fontSize: theme.typography.item,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: theme.typography.body,
    fontWeight: '700',
  },
  modalBody: {
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  fieldLabel: {
    fontSize: theme.typography.meta,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  fieldInput: {
    minHeight: 48,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    color: theme.colors.textPrimary,
    fontSize: theme.typography.body,
  },
  fieldMulti: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
});
