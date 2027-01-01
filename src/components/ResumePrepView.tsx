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
import { QuestionDifficulty, ResumeQuestion } from '../types/models';
import { getContrastTextColor, theme } from '../theme/tokens';
import { EmptyState } from './EmptyState';
import {
  CompactProgressCard,
  DenseCheckRow,
  FilterBottomSheet,
  UnifiedFilterHeader,
} from './ListPrimitives';

type StatusFilter = 'all' | 'todo' | 'prepared' | 'revisit';

const DIFF_META: Record<QuestionDifficulty, { color: string; bg: string }> = {
  Easy: { color: '#34D399', bg: '#064E3B' },
  Medium: { color: '#34D399', bg: '#12291C' },
  Hard: { color: '#F87171', bg: '#450A0A' },
};

export const ResumePrepView: React.FC = () => {
  const {
    resumeQuestions,
    accentColor,
    isRefreshing,
    refreshAll,
    toggleResumeQuestionPrepared,
    toggleResumeQuestionRevisit,
    saveResumeItem,
    removeResumeItem,
  } = usePrepTick();

  const [search, setSearch] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<QuestionDifficulty | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ResumeQuestion | null>(null);
  const [draftLevelNum, setDraftLevelNum] = useState(1);
  const [draftLevelTitle, setDraftLevelTitle] = useState('Warm-up and HR');
  const [draftDifficulty, setDraftDifficulty] = useState<QuestionDifficulty>('Medium');
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftAnswerNotes, setDraftAnswerNotes] = useState('');
  const [draftPrepared, setDraftPrepared] = useState(false);
  const [draftRevisit, setDraftRevisit] = useState(false);

  const levels = useMemo(() => {
    const map = new Map<number, { levelNum: number; levelTitle: string; total: number; prepared: number }>();
    for (const q of resumeQuestions) {
      const curr = map.get(q.levelNum) ?? {
        levelNum: q.levelNum,
        levelTitle: q.levelTitle,
        total: 0,
        prepared: 0,
      };
      curr.total += 1;
      if (q.isPrepared) curr.prepared += 1;
      map.set(q.levelNum, curr);
    }
    return Array.from(map.values()).sort((a, b) => a.levelNum - b.levelNum);
  }, [resumeQuestions]);

  const preparedCount = useMemo(
    () => resumeQuestions.filter((q) => q.isPrepared).length,
    [resumeQuestions]
  );

  const revisitCount = useMemo(
    () => resumeQuestions.filter((q) => q.revisit).length,
    [resumeQuestions]
  );

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resumeQuestions.filter((item) => {
      if (selectedLevel !== null && item.levelNum !== selectedLevel) return false;
      if (selectedDifficulty && item.difficulty !== selectedDifficulty) return false;
      if (statusFilter === 'todo' && item.isPrepared) return false;
      if (statusFilter === 'prepared' && !item.isPrepared) return false;
      if (statusFilter === 'revisit' && !item.revisit) return false;
      if (q) {
        const hay = `${item.question} ${item.answerNotes} ${item.levelTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resumeQuestions, search, selectedLevel, selectedDifficulty, statusFilter]);

  const openEditModal = (item: ResumeQuestion) => {
    setEditingItem(item);
    setDraftLevelNum(item.levelNum);
    setDraftLevelTitle(item.levelTitle);
    setDraftDifficulty(item.difficulty);
    setDraftQuestion(item.question);
    setDraftAnswerNotes(item.answerNotes);
    setDraftPrepared(item.isPrepared);
    setDraftRevisit(item.revisit);
    setModalVisible(true);
  };

  const openCreateModal = () => {
    const lvl = levels.find((l) => l.levelNum === selectedLevel) ?? levels[0];
    setEditingItem(null);
    setDraftLevelNum(lvl?.levelNum ?? 1);
    setDraftLevelTitle(lvl?.levelTitle ?? 'Custom');
    setDraftDifficulty('Medium');
    setDraftQuestion('');
    setDraftAnswerNotes('');
    setDraftPrepared(false);
    setDraftRevisit(false);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!draftQuestion.trim()) {
      Alert.alert('Question required', 'Enter the interview question.');
      return;
    }
    await saveResumeItem({
      id: editingItem?.id,
      levelNum: draftLevelNum,
      levelTitle: draftLevelTitle,
      difficulty: draftDifficulty,
      question: draftQuestion,
      answerNotes: draftAnswerNotes,
      isPrepared: draftPrepared,
      revisit: draftRevisit,
    });
    setModalVisible(false);
  };

  const handleDelete = () => {
    if (!editingItem) return;
    Alert.alert('Delete Question', 'Remove this resume question?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeResumeItem(editingItem.id);
          setModalVisible(false);
        },
      },
    ]);
  };

  const extraFilterCount = (selectedLevel !== null ? 1 : 0) + (selectedDifficulty ? 1 : 0);
  const activeText = getContrastTextColor(accentColor);

  return (
    <View style={styles.container}>
      <CompactProgressCard
        label="Resume Prep (Levels 1–15)"
        done={preparedCount}
        total={resumeQuestions.length}
        accentColor={accentColor}
      />

      <UnifiedFilterHeader
        search={search}
        onChangeSearch={setSearch}
        placeholder="Search NumPy PR, RAG, Chat With Repo, SQL..."
        accentColor={accentColor}
        extraFilterCount={extraFilterCount}
        onOpenFilters={() => setFilterSheetOpen(true)}
        chips={[
          {
            key: 'all',
            label: `All (${filteredQuestions.length})`,
            active: statusFilter === 'all',
            onPress: () => setStatusFilter('all'),
          },
          {
            key: 'todo',
            label: 'To Do',
            active: statusFilter === 'todo',
            onPress: () => setStatusFilter(statusFilter === 'todo' ? 'all' : 'todo'),
          },
          {
            key: 'prepared',
            label: 'Done',
            active: statusFilter === 'prepared',
            onPress: () =>
              setStatusFilter(statusFilter === 'prepared' ? 'all' : 'prepared'),
          },
          {
            key: 'revisit',
            label: `Revisit (${revisitCount})`,
            active: statusFilter === 'revisit',
            onPress: () =>
              setStatusFilter(statusFilter === 'revisit' ? 'all' : 'revisit'),
          },
        ]}
      />

      <FlatList
        data={filteredQuestions}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        initialNumToRender={16}
        maxToRenderPerBatch={20}
        windowSize={7}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        renderItem={({ item }) => (
          <DenseCheckRow
            title={item.question}
            meta={`L${item.levelNum} · ${item.levelTitle} · ${item.difficulty}`}
            notes={item.answerNotes}
            done={item.isPrepared}
            revisit={item.revisit}
            accentColor={accentColor}
            onToggleDone={() => toggleResumeQuestionPrepared(item.id, !item.isPrepared)}
            onPressBody={() => openEditModal(item)}
            onToggleRevisit={() => toggleResumeQuestionRevisit(item.id, !item.revisit)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="document-text-outline"
            title="No resume questions match"
            subtitle="Clear your search, level, or difficulty filters."
            actionLabel="Reset Filters"
            onAction={() => {
              setSelectedLevel(null);
              setSelectedDifficulty(null);
              setStatusFilter('all');
              setSearch('');
            }}
          />
        }
      />

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: accentColor }]}
        onPress={openCreateModal}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color={activeText} />
      </TouchableOpacity>

      <FilterBottomSheet
        visible={filterSheetOpen}
        title="Filter Resume Prep"
        accentColor={accentColor}
        onClose={() => setFilterSheetOpen(false)}
        onClear={() => {
          setSelectedLevel(null);
          setSelectedDifficulty(null);
          setFilterSheetOpen(false);
        }}
      >
        <Text style={styles.modalLabel}>Difficulty</Text>
        <View style={styles.rowWrap}>
          {(['Easy', 'Medium', 'Hard'] as QuestionDifficulty[]).map((d) => {
            const active = selectedDifficulty === d;
            return (
              <TouchableOpacity
                key={d}
                style={[
                  styles.chip,
                  active && { backgroundColor: accentColor, borderColor: accentColor },
                ]}
                onPress={() => setSelectedDifficulty(active ? null : d)}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && { color: activeText, fontWeight: '700' },
                  ]}
                >
                  {d}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.modalLabel}>Level</Text>
        <View style={styles.rowWrap}>
          <TouchableOpacity
            style={[
              styles.chip,
              selectedLevel === null && {
                backgroundColor: accentColor,
                borderColor: accentColor,
              },
            ]}
            onPress={() => setSelectedLevel(null)}
          >
            <Text
              style={[
                styles.chipText,
                selectedLevel === null && { color: activeText, fontWeight: '700' },
              ]}
            >
              All ({resumeQuestions.length})
            </Text>
          </TouchableOpacity>
          {levels.map((lvl) => {
            const active = selectedLevel === lvl.levelNum;
            return (
              <TouchableOpacity
                key={lvl.levelNum}
                style={[
                  styles.chip,
                  active && { backgroundColor: accentColor, borderColor: accentColor },
                ]}
                onPress={() => setSelectedLevel(active ? null : lvl.levelNum)}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && { color: activeText, fontWeight: '700' },
                  ]}
                >
                  L{lvl.levelNum} · {lvl.levelTitle} ({lvl.prepared}/{lvl.total})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </FilterBottomSheet>

      {/* Answer Notes & Edit Modal */}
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
              {editingItem ? `Level ${draftLevelNum}` : 'New Resume Question'}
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
            <Text style={styles.modalLabel}>Question</Text>
            <TextInput
              style={styles.modalQuestionInput}
              placeholder="Interview question..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftQuestion}
              onChangeText={setDraftQuestion}
              multiline
            />

            <Text style={styles.modalLabel}>Your Answer / Key Talking Points</Text>
            <TextInput
              style={styles.modalNotesInput}
              placeholder="Write your STAR story, architecture flow, formulas, or metrics to mention..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftAnswerNotes}
              onChangeText={setDraftAnswerNotes}
              multiline
              autoFocus={Boolean(editingItem)}
            />

            <Text style={styles.modalLabel}>Difficulty</Text>
            <View style={styles.rowWrap}>
              {(['Easy', 'Medium', 'Hard'] as QuestionDifficulty[]).map((d) => {
                const active = draftDifficulty === d;
                const dm = DIFF_META[d];
                return (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.chip,
                      active && { backgroundColor: dm.bg, borderColor: dm.color },
                    ]}
                    onPress={() => setDraftDifficulty(d)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && { color: dm.color, fontWeight: '700' },
                      ]}
                    >
                      {d}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.switchCard}>
              <View style={styles.switchRow}>
                <Text style={styles.switchTitle}>Marked as Prepared</Text>
                <Switch
                  value={draftPrepared}
                  onValueChange={setDraftPrepared}
                  trackColor={{ false: '#334155', true: '#059669' }}
                  thumbColor={draftPrepared ? '#34D399' : '#94A3B8'}
                />
              </View>
              <View style={styles.switchDivider} />
              <View style={styles.switchRow}>
                <Text style={styles.switchTitle}>Flag for Revisit</Text>
                <Switch
                  value={draftRevisit}
                  onValueChange={setDraftRevisit}
                  trackColor={{ false: '#334155', true: '#059669' }}
                  thumbColor={draftRevisit ? '#34D399' : '#94A3B8'}
                />
              </View>
            </View>

            {editingItem && (
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                <Text style={styles.deleteBtnText}>Delete Question</Text>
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
  levelStrip: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  levelCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  levelCardActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  levelNum: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  levelNumActive: {
    color: theme.colors.primaryText,
  },
  levelSub: {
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
  cardPrepared: {
    opacity: 0.72,
    backgroundColor: '#111218',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  checkHit: {
    paddingTop: 2,
    paddingRight: 11,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.colors.primaryText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.success,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  levelBadge: {
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  levelBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  diffPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  diffText: {
    fontSize: 11,
    fontWeight: '700',
  },
  questionText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  questionTextPrepared: {
    color: theme.colors.textSecondary,
  },
  answerPreview: {
    fontSize: 12.5,
    color: '#34D399',
    marginTop: 5,
    lineHeight: 17,
  },
  answerPlaceholder: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 5,
    fontStyle: 'italic',
  },
  bookmarkHit: {
    paddingLeft: 8,
    paddingTop: 2,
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
    marginTop: 14,
    marginBottom: 8,
  },
  modalQuestionInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  modalNotesInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    minHeight: 150,
    textAlignVertical: 'top',
    fontSize: 14,
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  switchCard: {
    marginTop: 18,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  switchDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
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
