import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { Priority, SmartFilter, TaskWithRelations } from '../types/models';
import { PRIORITY_META, theme } from '../theme/tokens';
import { addDaysToDateString, isOverdueDate, toLocalDateString } from '../utils/date';
import { parseSmartFilterCriteria } from '../db/repositories/filtersRepo';
import { TaskCard } from '../components/TaskCard';
import { TaskEditorModal } from '../components/TaskEditorModal';
import { EmptyState } from '../components/EmptyState';
import { TasksCalendarView } from '../components/TasksCalendarView';
import { PriorityMatrixView } from '../components/PriorityMatrixView';
import { SmartFilterModal } from '../components/SmartFilterModal';

type ViewMode = 'list' | 'matrix' | 'calendar';
type StatusFilter = 'pending' | 'all' | 'completed';
type SortMode = 'date' | 'priority';

interface TaskSection {
  key: string;
  title: string;
  accentColor: string;
  data: TaskWithRelations[];
  isOverdue?: boolean;
}

export const TasksScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    tasks,
    lists,
    tags,
    smartFilters,
    accentColor,
    isRefreshing,
    refreshAll,
    saveTask,
    toggleTask,
    toggleSubtask,
    rescheduleOverdueToToday,
  } = usePrepTick();

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [quickTitle, setQuickTitle] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedPriority, setSelectedPriority] = useState<Priority | null>(null);
  const [activeSmartFilterId, setActiveSmartFilterId] = useState<string | null>(null);

  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [editingFilter, setEditingFilter] = useState<SmartFilter | null>(null);

  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithRelations | null>(null);
  const [draftDueDate, setDraftDueDate] = useState<string | null>(null);
  const [draftUrgent, setDraftUrgent] = useState<boolean | undefined>(undefined);
  const [draftImportant, setDraftImportant] = useState<boolean | undefined>(undefined);

  const todayStr = toLocalDateString();
  const next7Str = addDaysToDateString(todayStr, 7);

  const summary = useMemo(() => {
    let pending = 0;
    let overdue = 0;
    let high = 0;
    for (const t of tasks) {
      if (!t.isCompleted) {
        pending += 1;
        if (isOverdueDate(t.dueDate, todayStr)) overdue += 1;
        if (t.priority === 3) high += 1;
      }
    }
    return { pending, overdue, high };
  }, [tasks, todayStr]);

  const activeSmartFilter = useMemo(
    () => smartFilters.find((f) => f.id === activeSmartFilterId) ?? null,
    [smartFilters, activeSmartFilterId]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    selectedListId !== null ||
    selectedTag !== null ||
    selectedPriority !== null ||
    activeSmartFilter !== null;

  const clearFilters = () => {
    setSearch('');
    setSelectedListId(null);
    setSelectedTag(null);
    setSelectedPriority(null);
    setActiveSmartFilterId(null);
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sfCriteria = activeSmartFilter
      ? parseSmartFilterCriteria(activeSmartFilter.criteriaJson)
      : null;

    const list = tasks.filter((t) => {
      if (sfCriteria) {
        if (sfCriteria.onlyPending !== false && t.isCompleted) return false;
        if (
          sfCriteria.priority !== null &&
          sfCriteria.priority !== undefined &&
          t.priority !== sfCriteria.priority
        ) {
          return false;
        }
        if (sfCriteria.listId && t.listId !== sfCriteria.listId) return false;
        if (sfCriteria.tagName && !t.tags.some((tg) => tg.name === sfCriteria.tagName)) {
          return false;
        }
        if (sfCriteria.dateRange === 'overdue' && !isOverdueDate(t.dueDate, todayStr)) {
          return false;
        }
        if (sfCriteria.dateRange === 'today' && t.dueDate !== todayStr) return false;
        if (
          sfCriteria.dateRange === 'next7days' &&
          (!t.dueDate || t.dueDate < todayStr || t.dueDate > next7Str)
        ) {
          return false;
        }
        if (sfCriteria.dateRange === 'no_date' && t.dueDate !== null) return false;
      } else {
        if (statusFilter === 'pending' && t.isCompleted) return false;
        if (statusFilter === 'completed' && !t.isCompleted) return false;
      }

      if (selectedListId && t.listId !== selectedListId) return false;
      if (selectedPriority !== null && t.priority !== selectedPriority) return false;
      if (selectedTag && !t.tags.some((tg) => tg.name === selectedTag)) return false;
      if (q) {
        const hay = `${t.title} ${t.notes} ${t.listName} ${t.tags.map((x) => x.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'priority') {
        if (b.priority !== a.priority) return b.priority - a.priority;
      }
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return b.priority - a.priority;
    });
  }, [
    tasks,
    search,
    statusFilter,
    sortMode,
    selectedListId,
    selectedPriority,
    selectedTag,
    activeSmartFilter,
    todayStr,
    next7Str,
  ]);

  const sections = useMemo<TaskSection[]>(() => {
    const overdue: TaskWithRelations[] = [];
    const today: TaskWithRelations[] = [];
    const upcoming: TaskWithRelations[] = [];
    const undated: TaskWithRelations[] = [];
    const completed: TaskWithRelations[] = [];

    for (const t of filteredTasks) {
      if (t.isCompleted) {
        completed.push(t);
      } else if (isOverdueDate(t.dueDate, todayStr)) {
        overdue.push(t);
      } else if (t.dueDate === todayStr) {
        today.push(t);
      } else if (t.dueDate) {
        upcoming.push(t);
      } else {
        undated.push(t);
      }
    }

    const result: TaskSection[] = [];
    if (overdue.length > 0) {
      result.push({
        key: 'overdue',
        title: 'Overdue',
        accentColor: theme.colors.danger,
        data: overdue,
        isOverdue: true,
      });
    }
    if (today.length > 0) {
      result.push({
        key: 'today',
        title: 'Today',
        accentColor: accentColor,
        data: today,
      });
    }
    if (upcoming.length > 0) {
      result.push({
        key: 'upcoming',
        title: 'Upcoming',
        accentColor: '#38BDF8',
        data: upcoming,
      });
    }
    if (undated.length > 0) {
      result.push({
        key: 'undated',
        title: 'No Due Date',
        accentColor: theme.colors.textSecondary,
        data: undated,
      });
    }
    if (completed.length > 0) {
      result.push({
        key: 'completed',
        title: 'Completed',
        accentColor: theme.colors.success,
        data: completed,
      });
    }
    return result;
  }, [filteredTasks, todayStr, accentColor]);

  const handleQuickAdd = async () => {
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    const targetListId =
      selectedListId ?? lists.find((l) => l.isDefault)?.id ?? lists[0]?.id ?? 'list_inbox';
    setQuickTitle('');
    await saveTask({
      listId: targetListId,
      title: trimmed,
      priority: selectedPriority ?? 0,
      dueDate: null,
      tagNames: selectedTag ? [selectedTag] : [],
    });
  };

  const openEditorForNew = (opts?: {
    dueDate?: string | null;
    isUrgent?: boolean;
    isImportant?: boolean;
  }) => {
    setEditingTask(null);
    setDraftDueDate(opts?.dueDate !== undefined ? opts.dueDate : null);
    setDraftUrgent(opts?.isUrgent);
    setDraftImportant(opts?.isImportant);
    setEditorVisible(true);
  };

  const openEditorForExisting = (t: TaskWithRelations) => {
    setEditingTask(t);
    setDraftDueDate(null);
    setDraftUrgent(undefined);
    setDraftImportant(undefined);
    setEditorVisible(true);
  };

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ['top']}>
      {/* View Switcher (List | Matrix | Calendar) + Summary */}
      <View style={styles.summaryRow}>
        <View style={styles.viewSegment}>
          {(
            [
              { key: 'list', label: 'List', icon: 'list-outline' },
              { key: 'matrix', label: 'Matrix', icon: 'grid-outline' },
              { key: 'calendar', label: 'Calendar', icon: 'calendar-outline' },
            ] as Array<{ key: ViewMode; label: string; icon: keyof typeof Ionicons.glyphMap }>
          ).map((vm) => {
            const active = viewMode === vm.key;
            return (
              <TouchableOpacity
                key={vm.key}
                style={[styles.viewPill, active && { backgroundColor: accentColor }]}
                onPress={() => setViewMode(vm.key)}
              >
                <Ionicons
                  name={vm.icon}
                  size={13}
                  color={active ? '#FFFFFF' : theme.colors.textSecondary}
                />
                <Text style={[styles.viewPillText, active && { color: '#FFFFFF' }]}>
                  {vm.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {viewMode === 'list' ? (
          <TouchableOpacity
            style={styles.sortPill}
            onPress={() => setSortMode((m) => (m === 'date' ? 'priority' : 'date'))}
          >
            <Ionicons name="swap-vertical" size={13} color={accentColor} />
            <Text style={[styles.sortPillText, { color: accentColor }]}>
              {sortMode === 'date' ? 'Date' : 'Priority'}
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.statBadge}>
            <Text style={styles.statBadgeText}>{summary.pending} open</Text>
          </View>
        )}
      </View>

      {viewMode === 'matrix' ? (
        <PriorityMatrixView
          onSelectTask={openEditorForExisting}
          onAddQuadrant={(isUrgent, isImportant) =>
            openEditorForNew({ dueDate: todayStr, isUrgent, isImportant })
          }
        />
      ) : viewMode === 'calendar' ? (
        <TasksCalendarView
          onSelectTask={openEditorForExisting}
          onAddForDate={(dateStr) => openEditorForNew({ dueDate: dateStr })}
        />
      ) : (
        <>
          {/* Quick Add Bar */}
          <View style={styles.quickAddRow}>
            <TextInput
              style={styles.quickAddInput}
              placeholder={
                selectedListId
                  ? `Quick add to ${lists.find((l) => l.id === selectedListId)?.name ?? 'List'}...`
                  : 'Quick add a task...'
              }
              placeholderTextColor={theme.colors.textMuted}
              value={quickTitle}
              onChangeText={setQuickTitle}
              onSubmitEditing={handleQuickAdd}
              returnKeyType="done"
            />
            <TouchableOpacity
              style={[styles.quickAddBtn, { backgroundColor: accentColor }]}
              onPress={handleQuickAdd}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Search + Status Switcher */}
          <View style={styles.controlsRow}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={theme.colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search tasks, #tags..."
                placeholderTextColor={theme.colors.textMuted}
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.statusSegment}>
              {(['pending', 'all', 'completed'] as StatusFilter[]).map((st) => {
                const active = statusFilter === st && !activeSmartFilter;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[styles.statusBtn, active && { backgroundColor: accentColor }]}
                    onPress={() => {
                      setActiveSmartFilterId(null);
                      setStatusFilter(st);
                    }}
                  >
                    <Text style={[styles.statusBtnText, active && styles.statusBtnTextActive]}>
                      {st === 'pending' ? 'Open' : st === 'all' ? 'All' : 'Done'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Smart Filters + Priority/List/Tag Chips */}
          <View style={styles.filtersWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {hasActiveFilters && (
                <TouchableOpacity style={styles.clearChip} onPress={clearFilters}>
                  <Ionicons name="close" size={12} color={theme.colors.danger} />
                  <Text style={styles.clearChipText}>Clear</Text>
                </TouchableOpacity>
              )}

              {smartFilters.map((sf) => {
                const active = activeSmartFilterId === sf.id;
                return (
                  <TouchableOpacity
                    key={sf.id}
                    style={[
                      styles.chip,
                      active && { backgroundColor: sf.color, borderColor: sf.color },
                    ]}
                    onPress={() => setActiveSmartFilterId(active ? null : sf.id)}
                    onLongPress={() => {
                      setEditingFilter(sf);
                      setFilterModalOpen(true);
                    }}
                  >
                    <Ionicons
                      name="funnel-outline"
                      size={11}
                      color={active ? '#FFFFFF' : sf.color}
                    />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {sf.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={styles.addFilterChip}
                onPress={() => {
                  setEditingFilter(null);
                  setFilterModalOpen(true);
                }}
              >
                <Ionicons name="add" size={13} color={accentColor} />
                <Text style={[styles.addFilterText, { color: accentColor }]}>Filter</Text>
              </TouchableOpacity>

              <View style={styles.divider} />

              {([3, 2, 1] as Priority[]).map((p) => {
                const active = selectedPriority === p;
                const meta = PRIORITY_META[p];
                return (
                  <TouchableOpacity
                    key={`prio_${p}`}
                    style={[
                      styles.chip,
                      active && { backgroundColor: meta.softBg, borderColor: meta.color },
                    ]}
                    onPress={() => setSelectedPriority(active ? null : p)}
                  >
                    <Ionicons name="flag" size={12} color={meta.color} />
                    <Text style={[styles.chipText, active && { color: meta.color, fontWeight: '700' }]}>
                      {meta.shortLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <View style={styles.divider} />

              {lists.map((l) => {
                const active = selectedListId === l.id;
                return (
                  <TouchableOpacity
                    key={l.id}
                    style={[
                      styles.chip,
                      active && { backgroundColor: l.color, borderColor: l.color },
                    ]}
                    onPress={() => setSelectedListId(active ? null : l.id)}
                  >
                    <View style={[styles.dot, { backgroundColor: active ? '#FFFFFF' : l.color }]} />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{l.name}</Text>
                  </TouchableOpacity>
                );
              })}

              {tags.length > 0 && <View style={styles.divider} />}

              {tags.map((tg) => {
                const active = selectedTag === tg.name;
                return (
                  <TouchableOpacity
                    key={tg.id}
                    style={[
                      styles.chip,
                      active && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                    onPress={() => setSelectedTag(active ? null : tg.name)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>#{tg.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            refreshing={isRefreshing}
            onRefresh={refreshAll}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={styles.listContent}
            renderSectionHeader={({ section }) => (
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleLeft}>
                  <View style={[styles.sectionDot, { backgroundColor: section.accentColor }]} />
                  <Text style={[styles.sectionTitle, { color: section.accentColor }]}>
                    {section.title} ({section.data.length})
                  </Text>
                </View>
                {section.isOverdue && (
                  <TouchableOpacity
                    style={styles.moveTodayBtn}
                    onPress={() => rescheduleOverdueToToday(section.data)}
                  >
                    <Text style={styles.moveTodayText}>Move all to Today</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            renderItem={({ item }) => (
              <TaskCard
                task={item}
                onPress={openEditorForExisting}
                onToggleComplete={toggleTask}
                onToggleSubtask={toggleSubtask}
              />
            )}
            ListEmptyComponent={
              <EmptyState
                icon="checkbox-outline"
                title="No matching tasks"
                subtitle={
                  hasActiveFilters
                    ? 'Try clearing filters or add a new task below.'
                    : 'Tap + below to schedule your study tasks.'
                }
              />
            }
          />
        </>
      )}

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: accentColor }]}
        onPress={() => openEditorForNew()}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      <TaskEditorModal
        visible={editorVisible}
        task={editingTask}
        defaultListId={selectedListId ?? undefined}
        defaultDueDate={draftDueDate}
        defaultIsUrgent={draftUrgent}
        defaultIsImportant={draftImportant}
        onClose={() => setEditorVisible(false)}
      />

      <SmartFilterModal
        visible={filterModalOpen}
        filter={editingFilter}
        onClose={() => setFilterModalOpen(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 8,
  },
  viewSegment: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    padding: 3,
    gap: 2,
  },
  viewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
  },
  viewPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  statBadge: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
  },
  statBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
  },
  sortPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  quickAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  quickAddInput: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 13,
    paddingVertical: 9,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  quickAddBtn: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  statusSegment: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 2,
  },
  statusBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  statusBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  statusBtnTextActive: {
    color: '#FFFFFF',
  },
  filtersWrap: {
    marginTop: 9,
    marginBottom: 4,
  },
  filterRow: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 7,
  },
  clearChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.dangerSoft,
  },
  clearChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.danger,
  },
  addFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
  },
  addFilterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  divider: {
    width: 1,
    height: 16,
    backgroundColor: theme.colors.border,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
    paddingBottom: 96,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 8,
  },
  sectionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  moveTodayBtn: {
    backgroundColor: theme.colors.dangerSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: theme.radius.full,
  },
  moveTodayText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.danger,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
});
