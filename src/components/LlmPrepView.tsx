import React, { useEffect, useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrepTick } from '../context/PrepTickContext';
import { LlmQuestion, QuestionDifficulty } from '../types/models';
import { theme } from '../theme/tokens';
import { EmptyState } from './EmptyState';

type StatusFilter = 'all' | 'todo' | 'prepared' | 'revisit';

const DIFF_META: Record<QuestionDifficulty, { color: string; bg: string }> = {
  Easy: { color: '#34D399', bg: '#064E3B' },
  Medium: { color: '#34D399', bg: '#12291C' },
  Hard: { color: '#F87171', bg: '#450A0A' },
};

export const LlmPrepView: React.FC<{
  focusItemId?: string;
  focusNonce?: number;
}> = ({ focusItemId, focusNonce }) => {
  const {
    llmQuestions,
    isRefreshing,
    refreshAll,
    toggleLlmQuestionPrepared,
    toggleLlmQuestionRevisit,
    saveLlmItem,
    removeLlmItem,
  } = usePrepTick();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<QuestionDifficulty | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<LlmQuestion | null>(null);
  const [draftCategoryNum, setDraftCategoryNum] = useState(1);
  const [draftCategoryTitle, setDraftCategoryTitle] = useState('Transformers & Architecture');
  const [draftDifficulty, setDraftDifficulty] = useState<QuestionDifficulty>('Medium');
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftAnswerNotes, setDraftAnswerNotes] = useState('');
  const [draftPrepared, setDraftPrepared] = useState(false);
  const [draftRevisit, setDraftRevisit] = useState(false);

  const categories = useMemo(() => {
    const map = new Map<
      number,
      { categoryNum: number; categoryTitle: string; total: number; prepared: number }
    >();
    for (const q of llmQuestions) {
      const curr = map.get(q.categoryNum) ?? {
        categoryNum: q.categoryNum,
        categoryTitle: q.categoryTitle,
        total: 0,
        prepared: 0,
      };
      curr.total += 1;
      if (q.isPrepared) curr.prepared += 1;
      map.set(q.categoryNum, curr);
    }
    return Array.from(map.values()).sort((a, b) => a.categoryNum - b.categoryNum);
  }, [llmQuestions]);

  const preparedCount = useMemo(
    () => llmQuestions.filter((q) => q.isPrepared).length,
    [llmQuestions]
  );

  const revisitCount = useMemo(
    () => llmQuestions.filter((q) => q.revisit).length,
    [llmQuestions]
  );

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return llmQuestions.filter((item) => {
      if (selectedCategory !== null && item.categoryNum !== selectedCategory) return false;
      if (selectedDifficulty && item.difficulty !== selectedDifficulty) return false;
      if (statusFilter === 'todo' && item.isPrepared) return false;
      if (statusFilter === 'prepared' && !item.isPrepared) return false;
      if (statusFilter === 'revisit' && !item.revisit) return false;
      if (q) {
        const hay = `${item.question} ${item.answerNotes} ${item.categoryTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [llmQuestions, search, selectedCategory, selectedDifficulty, statusFilter]);

  const openEditModal = (item: LlmQuestion) => {
    setEditingItem(item);
    setDraftCategoryNum(item.categoryNum);
    setDraftCategoryTitle(item.categoryTitle);
    setDraftDifficulty(item.difficulty);
    setDraftQuestion(item.question);
    setDraftAnswerNotes(item.answerNotes);
    setDraftPrepared(item.isPrepared);
    setDraftRevisit(item.revisit);
    setModalVisible(true);
  };

  useEffect(() => {
    if (!focusItemId) return;
    const target = llmQuestions.find((q) => q.id === focusItemId);
    if (!target) return;
    setSelectedCategory(null);
    setStatusFilter('all');
    setSelectedDifficulty(null);
    setSearch('');
    openEditModal(target);
  }, [focusItemId, focusNonce, llmQuestions]);

  const openCreateModal = () => {
    const cat = categories.find((c) => c.categoryNum === selectedCategory) ?? categories[0];
    setEditingItem(null);
    setDraftCategoryNum(cat?.categoryNum ?? 1);
    setDraftCategoryTitle(cat?.categoryTitle ?? 'Transformers & Architecture');
    setDraftDifficulty('Medium');
    setDraftQuestion('');
    setDraftAnswerNotes('');
    setDraftPrepared(false);
    setDraftRevisit(false);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!draftQuestion.trim()) {
      Alert.alert('Question required', 'Enter the LLM interview question.');
      return;
    }
    await saveLlmItem({
      id: editingItem?.id,
      categoryNum: draftCategoryNum,
      categoryTitle: draftCategoryTitle,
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
    Alert.alert('Delete Question', 'Remove this LLM question?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeLlmItem(editingItem.id);
          setModalVisible(false);
        },
      },
    ]);
  };

  const progressPct =
    llmQuestions.length > 0
      ? Math.round((preparedCount / llmQuestions.length) * 100)
      : 0;

  return (
    <View style={styles.container}>
      {/* Progress Card */}
      <View style={styles.progressCard}>
        <View style={styles.progressRow}>
          <Text style={styles.progressTitle}>LLM & GenAI Question Bank</Text>
          <Text style={styles.progressCount}>
            {preparedCount}/{llmQuestions.length} prepared ({progressPct}%)
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>

      {/* Category Strip */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catStrip}
        >
          <TouchableOpacity
            style={[styles.catCard, selectedCategory === null && styles.catCardActive]}
            onPress={() => setSelectedCategory(null)}
          >
            <Text style={[styles.catNum, selectedCategory === null && styles.catNumActive]}>
              All Topics
            </Text>
            <Text style={styles.catSub}>{llmQuestions.length} Qs</Text>
          </TouchableOpacity>

          {categories.map((cat) => {
            const active = selectedCategory === cat.categoryNum;
            return (
              <TouchableOpacity
                key={cat.categoryNum}
                style={[styles.catCard, active && styles.catCardActive]}
                onPress={() => setSelectedCategory(active ? null : cat.categoryNum)}
              >
                <Text style={[styles.catNum, active && styles.catNumActive]}>
                  {cat.categoryNum}. {cat.categoryTitle}
                </Text>
                <Text style={styles.catSub}>
                  {cat.prepared}/{cat.total} ready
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
          placeholder="Search RAG, LoRA, KV cache, agents, RoPE..."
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

      {/* Status + Difficulty Filters */}
      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'all', label: `All (${filteredQuestions.length})` },
              { key: 'todo', label: 'To Prepare' },
              { key: 'prepared', label: 'Prepared' },
              { key: 'revisit', label: `Revisit (${revisitCount})` },
            ] as Array<{ key: StatusFilter; label: string }>
          ).map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(f.key)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          <View style={styles.divider} />

          {(['Easy', 'Medium', 'Hard'] as QuestionDifficulty[]).map((d) => {
            const active = selectedDifficulty === d;
            const dm = DIFF_META[d];
            return (
              <TouchableOpacity
                key={d}
                style={[
                  styles.chip,
                  active && { backgroundColor: dm.bg, borderColor: dm.color },
                ]}
                onPress={() => setSelectedDifficulty(active ? null : d)}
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
        </ScrollView>
      </View>

      <FlatList
        data={filteredQuestions}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        initialNumToRender={16}
        maxToRenderPerBatch={20}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const dm = DIFF_META[item.difficulty];
          return (
            <View style={[styles.card, item.isPrepared && styles.cardPrepared]}>
              <View style={styles.cardRow}>
                <TouchableOpacity
                  onPress={() => toggleLlmQuestionPrepared(item.id, !item.isPrepared)}
                  style={styles.checkHit}
                  hitSlop={8}
                >
                  <View
                    style={[
                      styles.checkbox,
                      item.isPrepared && styles.checkboxChecked,
                    ]}
                  >
                    {item.isPrepared && (
                      <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                    )}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => openEditModal(item)}
                  activeOpacity={0.75}
                >
                  <View style={styles.badgesRow}>
                    <View style={styles.catBadge}>
                      <Text style={styles.catBadgeText}>
                        {item.categoryNum}. {item.categoryTitle}
                      </Text>
                    </View>
                    <View style={[styles.diffPill, { backgroundColor: dm.bg }]}>
                      <Text style={[styles.diffText, { color: dm.color }]}>
                        {item.difficulty}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.questionText,
                      item.isPrepared && styles.questionTextPrepared,
                    ]}
                  >
                    {item.question}
                  </Text>

                  {item.answerNotes.length > 0 ? (
                    <Text style={styles.answerPreview} numberOfLines={2}>
                      {item.answerNotes}
                    </Text>
                  ) : (
                    <Text style={styles.answerPlaceholder}>
                      Tap to write key points, formula, or code notes...
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => toggleLlmQuestionRevisit(item.id, !item.revisit)}
                  hitSlop={8}
                  style={styles.bookmarkHit}
                >
                  <Ionicons
                    name={item.revisit ? 'bookmark' : 'bookmark-outline'}
                    size={18}
                    color={item.revisit ? '#34D399' : theme.colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="sparkles-outline"
            title="No LLM questions match"
            subtitle="Try clearing your search or topic filters."
          />
        }
      />

      <TouchableOpacity style={styles.fab} onPress={openCreateModal} activeOpacity={0.85}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Answer Notes & Edit Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)} hitSlop={8}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingItem ? `Topic ${draftCategoryNum}` : 'New LLM Question'}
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
              placeholder="LLM / GenAI interview question..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftQuestion}
              onChangeText={setDraftQuestion}
              multiline
            />

            <Text style={styles.modalLabel}>Category</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modalCatsRow}
            >
              {categories.map((c) => {
                const active = draftCategoryNum === c.categoryNum;
                return (
                  <TouchableOpacity
                    key={c.categoryNum}
                    style={[styles.modalChip, active && styles.modalChipActive]}
                    onPress={() => {
                      setDraftCategoryNum(c.categoryNum);
                      setDraftCategoryTitle(c.categoryTitle);
                    }}
                  >
                    <Text style={[styles.modalChipText, active && styles.modalChipTextActive]}>
                      {c.categoryNum}. {c.categoryTitle}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.modalLabel}>Difficulty</Text>
            <View style={styles.modalDiffRow}>
              {(['Easy', 'Medium', 'Hard'] as QuestionDifficulty[]).map((d) => {
                const active = draftDifficulty === d;
                const dm = DIFF_META[d];
                return (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.modalDiffBtn,
                      active && { backgroundColor: dm.bg, borderColor: dm.color },
                    ]}
                    onPress={() => setDraftDifficulty(d)}
                  >
                    <Text
                      style={[
                        styles.modalDiffText,
                        active && { color: dm.color, fontWeight: '700' },
                      ]}
                    >
                      {d}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Your Answer Notes / Code Outline</Text>
            <TextInput
              style={styles.modalAnswerInput}
              placeholder="Write concise explanation, trade-offs, formulas, or architecture points..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftAnswerNotes}
              onChangeText={setDraftAnswerNotes}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleTitle}>Marked Prepared</Text>
                <Text style={styles.toggleSub}>Ready to explain confidently in interviews</Text>
              </View>
              <Switch
                value={draftPrepared}
                onValueChange={setDraftPrepared}
                trackColor={{ false: theme.colors.border, true: theme.colors.success }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleTitle}>Flag for Revisit</Text>
                <Text style={styles.toggleSub}>Review again before interviews</Text>
              </View>
              <Switch
                value={draftRevisit}
                onValueChange={setDraftRevisit}
                trackColor={{ false: theme.colors.border, true: '#059669' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {editingItem && (
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                <Text style={styles.deleteText}>Delete Question</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  progressCard: {
    backgroundColor: theme.colors.surface,
    marginHorizontal: 16,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    marginBottom: 10,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  progressCount: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#14B8A6',
    borderRadius: 4,
  },
  catStrip: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 10,
  },
  catCard: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  catCardActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  catNum: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  catNumActive: {
    color: theme.colors.primaryText,
  },
  catSub: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  filtersWrap: {
    marginBottom: 6,
  },
  filterRow: {
    paddingHorizontal: 16,
    gap: 7,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 11,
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
    fontSize: 12,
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
    marginHorizontal: 2,
  },
  listContent: {
    padding: 16,
    paddingTop: 6,
    paddingBottom: 92,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    marginBottom: 9,
  },
  cardPrepared: {
    opacity: 0.72,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkHit: {
    paddingTop: 2,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: theme.colors.success,
    borderColor: theme.colors.success,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
    flexWrap: 'wrap',
  },
  catBadge: {
    backgroundColor: '#042F2E',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  diffPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  diffText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  questionText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  questionTextPrepared: {
    textDecorationLine: 'line-through',
    color: theme.colors.textMuted,
  },
  answerPreview: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 5,
    lineHeight: 17,
  },
  answerPlaceholder: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
    marginTop: 5,
  },
  bookmarkHit: {
    paddingTop: 2,
    paddingLeft: 2,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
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
    fontWeight: '600',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    color: theme.colors.primaryText,
    fontWeight: '700',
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
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 14,
  },
  modalQuestionInput: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    minHeight: 72,
  },
  modalCatsRow: {
    gap: 8,
  },
  modalChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  modalChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  modalChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  modalChipTextActive: {
    color: '#FFFFFF',
  },
  modalDiffRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalDiffBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  modalDiffText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  modalAnswerInput: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    fontSize: 14,
    color: theme.colors.textPrimary,
    minHeight: 150,
    lineHeight: 20,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 13,
    marginTop: 14,
  },
  toggleTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  toggleSub: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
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
  deleteText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.danger,
  },
});
