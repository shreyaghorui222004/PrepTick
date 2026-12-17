import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import {
  AptitudeSection,
  AptitudeStatus,
  AptitudeTopicItem,
  CompanyPriority,
} from '../types/models';
import { theme } from '../theme/tokens';
import { EmptyState } from './EmptyState';

type SectionFilter = 'All' | AptitudeSection;
type PriorityFilter = 'All' | CompanyPriority;
type StatusFilter = 'All' | AptitudeStatus | 'Revisit';

const PRIORITY_META: Record<CompanyPriority, { color: string; bg: string; tierLabel: string }> = {
  High: { color: '#F87171', bg: '#450A0A', tierLabel: 'Tier 1' },
  Medium: { color: '#FBBF24', bg: '#451A03', tierLabel: 'Tier 2' },
  Low: { color: '#38BDF8', bg: '#0C4A6E', tierLabel: 'Tier 3' },
};

const STATUS_META: Record<AptitudeStatus, { color: string; bg: string; next: AptitudeStatus }> = {
  'Not Started': { color: '#94A3B8', bg: '#1E293B', next: 'In Progress' },
  'In Progress': { color: '#FBBF24', bg: '#451A03', next: 'Completed' },
  Completed: { color: '#34D399', bg: '#064E3B', next: 'Not Started' },
};

const SECTION_META: Record<AptitudeSection, { label: string; color: string }> = {
  Quant: { label: 'Quant', color: '#818CF8' },
  Reasoning: { label: 'Reasoning', color: '#38BDF8' },
  Verbal: { label: 'Verbal', color: '#F472B6' },
};

export const AptitudeView: React.FC = () => {
  const {
    aptitudeTopics,
    isRefreshing,
    refreshAll,
    setAptitudeTopicStatus,
    setAptitudeTopicPriority,
    toggleAptitudeTopicRevisit,
    saveAptitudeItem,
    removeAptitudeItem,
  } = usePrepTick();

  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('All');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [search, setSearch] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<AptitudeTopicItem | null>(null);
  const [draftSection, setDraftSection] = useState<AptitudeSection>('Quant');
  const [draftTopic, setDraftTopic] = useState('');
  const [draftPriority, setDraftPriority] = useState<CompanyPriority>('High');
  const [draftDayRange, setDraftDayRange] = useState('');
  const [draftStatus, setDraftStatus] = useState<AptitudeStatus>('Not Started');
  const [draftRevisit, setDraftRevisit] = useState(false);
  const [draftNotes, setDraftNotes] = useState('');

  const sectionCounts = useMemo(() => {
    const counts: Record<AptitudeSection, { total: number; done: number }> = {
      Quant: { total: 0, done: 0 },
      Reasoning: { total: 0, done: 0 },
      Verbal: { total: 0, done: 0 },
    };
    for (const t of aptitudeTopics) {
      counts[t.section].total += 1;
      if (t.status === 'Completed') counts[t.section].done += 1;
    }
    return counts;
  }, [aptitudeTopics]);

  const completedTotal = useMemo(
    () => aptitudeTopics.filter((t) => t.status === 'Completed').length,
    [aptitudeTopics]
  );
  const revisitTotal = useMemo(
    () => aptitudeTopics.filter((t) => t.revisit).length,
    [aptitudeTopics]
  );

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return aptitudeTopics.filter((item) => {
      if (sectionFilter !== 'All' && item.section !== sectionFilter) return false;
      if (priorityFilter !== 'All' && item.priority !== priorityFilter) return false;
      if (statusFilter === 'Revisit' && !item.revisit) return false;
      if (
        statusFilter !== 'All' &&
        statusFilter !== 'Revisit' &&
        item.status !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.topic} ${item.section} ${item.dayRange} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [aptitudeTopics, sectionFilter, priorityFilter, statusFilter, search]);

  const openEditModal = (item: AptitudeTopicItem) => {
    setEditingItem(item);
    setDraftSection(item.section);
    setDraftTopic(item.topic);
    setDraftPriority(item.priority);
    setDraftDayRange(item.dayRange);
    setDraftStatus(item.status);
    setDraftRevisit(item.revisit);
    setDraftNotes(item.notes);
    setModalVisible(true);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setDraftSection(sectionFilter === 'All' ? 'Quant' : sectionFilter);
    setDraftTopic('');
    setDraftPriority('High');
    setDraftDayRange('');
    setDraftStatus('Not Started');
    setDraftRevisit(false);
    setDraftNotes('');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!draftTopic.trim()) {
      Alert.alert('Topic name required', 'Enter an aptitude topic.');
      return;
    }
    await saveAptitudeItem({
      id: editingItem?.id,
      section: draftSection,
      topic: draftTopic,
      priority: draftPriority,
      dayRange: draftDayRange,
      status: draftStatus,
      revisit: draftRevisit,
      notes: draftNotes,
    });
    setModalVisible(false);
  };

  const handleDelete = () => {
    if (!editingItem) return;
    Alert.alert('Delete Topic', `Remove "${editingItem.topic}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeAptitudeItem(editingItem.id);
          setModalVisible(false);
        },
      },
    ]);
  };

  const progressPct =
    aptitudeTopics.length > 0
      ? Math.round((completedTotal / aptitudeTopics.length) * 100)
      : 0;

  return (
    <View style={styles.container}>
      {/* Progress Card */}
      <View style={styles.progressCard}>
        <View style={styles.progressRow}>
          <Text style={styles.progressTitle}>Aptitude Roadmap (Priority Order)</Text>
          <Text style={styles.progressCount}>
            {completedTotal}/{aptitudeTopics.length} done ({progressPct}%)
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>

      {/* Section Strip */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sectionStrip}
        >
          <TouchableOpacity
            style={[styles.sectionCard, sectionFilter === 'All' && styles.sectionCardActive]}
            onPress={() => setSectionFilter('All')}
          >
            <Text style={[styles.sectionName, sectionFilter === 'All' && styles.sectionNameActive]}>
              All Sections
            </Text>
            <Text style={styles.sectionSub}>
              {completedTotal}/{aptitudeTopics.length} done
            </Text>
          </TouchableOpacity>

          {(['Quant', 'Reasoning', 'Verbal'] as AptitudeSection[]).map((sec) => {
            const active = sectionFilter === sec;
            const info = sectionCounts[sec];
            return (
              <TouchableOpacity
                key={sec}
                style={[styles.sectionCard, active && styles.sectionCardActive]}
                onPress={() => setSectionFilter(active ? 'All' : sec)}
              >
                <Text style={[styles.sectionName, active && styles.sectionNameActive]}>
                  {sec === 'Quant'
                    ? 'Quantitative'
                    : sec === 'Reasoning'
                      ? 'Logical Reasoning'
                      : 'Verbal Ability'}
                </Text>
                <Text style={styles.sectionSub}>
                  {info.done}/{info.total} done
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search Percentages, Syllogisms, Cloze Test..."
          placeholderTextColor={theme.colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Priority + Status Filters */}
      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(['All', 'High', 'Medium', 'Low'] as PriorityFilter[]).map((p) => {
            const active = priorityFilter === p;
            const pm = p !== 'All' ? PRIORITY_META[p] : null;
            return (
              <TouchableOpacity
                key={`ap_${p}`}
                style={[
                  styles.chip,
                  active &&
                    (pm
                      ? { backgroundColor: pm.bg, borderColor: pm.color }
                      : styles.chipActive),
                ]}
                onPress={() => setPriorityFilter(p)}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && (pm ? { color: pm.color, fontWeight: '700' } : styles.chipTextActive),
                  ]}
                >
                  {p === 'All' ? 'All Tiers' : `${p} (${pm?.tierLabel})`}
                </Text>
              </TouchableOpacity>
            );
          })}

          <View style={styles.divider} />

          {(
            ['Not Started', 'In Progress', 'Completed', 'Revisit'] as StatusFilter[]
          ).map((st) => {
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={`st_${st}`}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(active ? 'All' : st)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {st === 'Revisit' ? `Revisit (${revisitTotal})` : st}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredTopics}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        initialNumToRender={16}
        maxToRenderPerBatch={20}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const pm = PRIORITY_META[item.priority];
          const sm = STATUS_META[item.status];
          const secMeta = SECTION_META[item.section];
          const isDone = item.status === 'Completed';

          return (
            <View style={[styles.card, isDone && styles.cardDone]}>
              <View style={styles.cardTop}>
                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={0.75}
                  onPress={() => openEditModal(item)}
                >
                  <View style={styles.metaLine}>
                    <Text style={[styles.sectionTag, { color: secMeta.color }]}>
                      {secMeta.label}
                    </Text>
                    <Text style={styles.tierTag}>· {pm.tierLabel}</Text>
                    {item.dayRange.length > 0 && (
                      <Text style={styles.dayTag}>· {item.dayRange}</Text>
                    )}
                  </View>
                  <Text style={[styles.topicTitle, isDone && styles.topicTitleDone]}>
                    {item.topic}
                  </Text>
                  {item.notes.length > 0 && (
                    <Text style={styles.notesPreview} numberOfLines={1}>
                      {item.notes}
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => toggleAptitudeTopicRevisit(item.id, !item.revisit)}
                  hitSlop={8}
                  style={{ paddingLeft: 8 }}
                >
                  <Ionicons
                    name={item.revisit ? 'bookmark' : 'bookmark-outline'}
                    size={18}
                    color={item.revisit ? '#FBBF24' : theme.colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.cardBottom}>
                <View style={styles.prioGroup}>
                  {(['High', 'Medium', 'Low'] as CompanyPriority[]).map((p) => {
                    const active = item.priority === p;
                    const pStyle = PRIORITY_META[p];
                    return (
                      <TouchableOpacity
                        key={p}
                        style={[
                          styles.prioBtn,
                          active && { backgroundColor: pStyle.bg, borderColor: pStyle.color },
                        ]}
                        onPress={() => setAptitudeTopicPriority(item.id, p)}
                      >
                        <Text
                          style={[
                            styles.prioText,
                            active && { color: pStyle.color, fontWeight: '700' },
                          ]}
                        >
                          {p === 'Medium' ? 'Med' : p}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={[styles.statusPill, { backgroundColor: sm.bg }]}
                  onPress={() => setAptitudeTopicStatus(item.id, sm.next)}
                >
                  <Text style={[styles.statusText, { color: sm.color }]}>
                    {item.status}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="calculator-outline"
            title="No aptitude topics match"
            subtitle="Try adjusting your section, tier, or search filters."
          />
        }
      />

      <TouchableOpacity style={styles.fab} onPress={openCreateModal} activeOpacity={0.85}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Edit / Add Topic Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)} hitSlop={8}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingItem ? 'Edit Topic' : 'New Aptitude Topic'}
            </Text>
            <TouchableOpacity onPress={handleSave} hitSlop={8}>
              <Text style={styles.saveText}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.modalLabel}>Topic</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Time & Work"
              placeholderTextColor={theme.colors.textMuted}
              value={draftTopic}
              onChangeText={setDraftTopic}
            />

            <Text style={styles.modalLabel}>Section</Text>
            <View style={styles.rowWrap}>
              {(['Quant', 'Reasoning', 'Verbal'] as AptitudeSection[]).map((sec) => {
                const active = draftSection === sec;
                return (
                  <TouchableOpacity
                    key={sec}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDraftSection(sec)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {sec}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Priority (Tier)</Text>
            <View style={styles.rowWrap}>
              {(['High', 'Medium', 'Low'] as CompanyPriority[]).map((p) => {
                const active = draftPriority === p;
                const pm = PRIORITY_META[p];
                return (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.chip,
                      active && { backgroundColor: pm.bg, borderColor: pm.color },
                    ]}
                    onPress={() => setDraftPriority(p)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && { color: pm.color, fontWeight: '700' },
                      ]}
                    >
                      {p} ({pm.tierLabel})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Status</Text>
            <View style={styles.rowWrap}>
              {(['Not Started', 'In Progress', 'Completed'] as AptitudeStatus[]).map((st) => {
                const active = draftStatus === st;
                const sm = STATUS_META[st];
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.chip,
                      active && { backgroundColor: sm.bg, borderColor: sm.color },
                    ]}
                    onPress={() => setDraftStatus(st)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && { color: sm.color, fontWeight: '700' },
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Schedule / Days</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Days 1–4"
              placeholderTextColor={theme.colors.textMuted}
              value={draftDayRange}
              onChangeText={setDraftDayRange}
            />

            <View style={styles.switchCard}>
              <Text style={styles.switchTitle}>Flag for Revisit</Text>
              <Switch
                value={draftRevisit}
                onValueChange={setDraftRevisit}
                trackColor={{ false: '#334155', true: '#D97706' }}
                thumbColor={draftRevisit ? '#FBBF24' : '#94A3B8'}
              />
            </View>

            <Text style={styles.modalLabel}>Formulas, Shortcuts & Notes</Text>
            <TextInput
              style={styles.modalNotesInput}
              placeholder="Key formulas, tricks, or practice accuracy notes..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftNotes}
              onChangeText={setDraftNotes}
              multiline
            />

            {editingItem && (
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                <Text style={styles.deleteBtnText}>Delete Topic</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  progressCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  progressTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  progressCount: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.success,
    borderRadius: 4,
  },
  sectionStrip: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  sectionCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sectionCardActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  sectionName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  sectionNameActive: {
    color: theme.colors.primaryText,
  },
  sectionSub: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  filtersWrap: {
    marginTop: 10,
    marginBottom: 6,
  },
  filterRow: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  divider: {
    width: 1,
    height: 18,
    backgroundColor: theme.colors.border,
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 13,
    marginBottom: 10,
  },
  cardDone: {
    opacity: 0.72,
    backgroundColor: '#0F172A',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  sectionTag: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  tierTag: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  dayTag: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
  },
  topicTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  topicTitleDone: {
    color: theme.colors.textSecondary,
  },
  notesPreview: {
    fontSize: 12,
    color: '#34D399',
    marginTop: 4,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  prioGroup: {
    flexDirection: 'row',
    gap: 5,
  },
  prioBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  prioText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
  modalContainer: {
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
    color: theme.colors.textSecondary,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  modalContent: {
    padding: 16,
    paddingBottom: 40,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 16,
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    color: theme.colors.textPrimary,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  modalNotesInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    minHeight: 110,
    textAlignVertical: 'top',
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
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
