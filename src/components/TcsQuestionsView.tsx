import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { QuestionDifficulty, TcsQuestion } from '../types/models';
import { getContrastTextColor, theme } from '../theme/tokens';
import { EmptyState } from './EmptyState';
import {
  CompactProgressCard,
  DenseCheckRow,
  FilterBottomSheet,
  UnifiedFilterHeader,
} from './ListPrimitives';

const TCS_SHEET_URL =
  'https://takeuforward.org/blogs/interview-preparation/tcs-nqt-sheet?sidebar=0';

type TcsStatusFilter = 'all' | 'todo' | 'done' | 'revisit';

export const TcsQuestionsView: React.FC = () => {
  const {
    tcsQuestions,
    accentColor,
    isRefreshing,
    refreshAll,
    toggleTcsDone,
    toggleTcsRevisit,
    saveTcsItem,
    removeTcsItem,
  } = usePrepTick();

  const [selectedSubtopic, setSelectedSubtopic] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TcsStatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] =
    useState<QuestionDifficulty | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [search, setSearch] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<TcsQuestion | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubtopic, setDraftSubtopic] = useState('Number Logic and Prime Numbers');
  const [draftDifficulty, setDraftDifficulty] = useState<QuestionDifficulty>('Medium');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNotes, setDraftNotes] = useState('');

  const subtopicStats = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const q of tcsQuestions) {
      const key = q.subtopic || 'General';
      const curr = map.get(key) ?? { total: 0, done: 0 };
      curr.total += 1;
      if (q.isCompleted) curr.done += 1;
      map.set(key, curr);
    }
    return Array.from(map.entries());
  }, [tcsQuestions]);

  const totalDone = useMemo(
    () => tcsQuestions.filter((q) => q.isCompleted).length,
    [tcsQuestions]
  );
  const totalRevisit = useMemo(
    () => tcsQuestions.filter((q) => q.revisit).length,
    [tcsQuestions]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tcsQuestions.filter((item) => {
      if (selectedSubtopic && item.subtopic !== selectedSubtopic) return false;
      if (difficultyFilter && item.difficulty !== difficultyFilter) return false;
      if (statusFilter === 'todo' && item.isCompleted) return false;
      if (statusFilter === 'done' && !item.isCompleted) return false;
      if (statusFilter === 'revisit' && !item.revisit) return false;
      if (q) {
        const hay = `${item.title} ${item.subtopic} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tcsQuestions, selectedSubtopic, difficultyFilter, statusFilter, search]);

  const openEditor = (item?: TcsQuestion) => {
    if (item) {
      setEditingItem(item);
      setDraftTitle(item.title);
      setDraftSubtopic(item.subtopic);
      setDraftDifficulty(item.difficulty);
      setDraftUrl(item.url);
      setDraftNotes(item.notes);
    } else {
      setEditingItem(null);
      setDraftTitle('');
      setDraftSubtopic(selectedSubtopic ?? 'Number Logic and Prime Numbers');
      setDraftDifficulty('Medium');
      setDraftUrl(TCS_SHEET_URL);
      setDraftNotes('');
    }
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!draftTitle.trim()) {
      Alert.alert('Title required', 'Please enter the question title.');
      return;
    }
    await saveTcsItem({
      id: editingItem?.id,
      subtopic: draftSubtopic.trim() || 'TCS NQT',
      title: draftTitle.trim(),
      difficulty: draftDifficulty,
      url: draftUrl.trim(),
      isCompleted: editingItem?.isCompleted ?? false,
      revisit: editingItem?.revisit ?? false,
      notes: draftNotes.trim(),
    });
    setModalVisible(false);
  };

  const handleDelete = (item: TcsQuestion) => {
    Alert.alert('Delete question?', `Remove "${item.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeTcsItem(item.id);
          setModalVisible(false);
        },
      },
    ]);
  };

  const extraFilterCount = (selectedSubtopic ? 1 : 0) + (difficultyFilter ? 1 : 0);
  const activeText = getContrastTextColor(accentColor);

  return (
    <View style={styles.container}>
      <CompactProgressCard
        label="TCS NQT Coding Sheet"
        done={totalDone}
        total={tcsQuestions.length}
        accentColor={accentColor}
      />

      <UnifiedFilterHeader
        search={search}
        onChangeSearch={setSearch}
        placeholder="Search TCS NQT coding questions..."
        accentColor={accentColor}
        extraFilterCount={extraFilterCount}
        onOpenFilters={() => setFilterSheetOpen(true)}
        trailingAction={{
          label: 'TUF Sheet',
          onPress: () => Linking.openURL(TCS_SHEET_URL),
        }}
        chips={[
          {
            key: 'all',
            label: `All (${filteredItems.length})`,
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
            key: 'done',
            label: 'Done',
            active: statusFilter === 'done',
            onPress: () => setStatusFilter(statusFilter === 'done' ? 'all' : 'done'),
          },
          {
            key: 'revisit',
            label: `Revisit (${totalRevisit})`,
            active: statusFilter === 'revisit',
            onPress: () =>
              setStatusFilter(statusFilter === 'revisit' ? 'all' : 'revisit'),
          },
        ]}
      />

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        initialNumToRender={16}
        maxToRenderPerBatch={24}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <DenseCheckRow
            title={item.title}
            meta={`${item.subtopic} · ${item.difficulty}`}
            notes={item.notes}
            done={item.isCompleted}
            revisit={item.revisit}
            hasUrl={item.url.startsWith('http')}
            accentColor={accentColor}
            onToggleDone={() => toggleTcsDone(item.id, !item.isCompleted)}
            onPressBody={() => openEditor(item)}
            onToggleRevisit={() => toggleTcsRevisit(item.id, !item.revisit)}
            onOpenUrl={() => Linking.openURL(item.url)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="list-outline"
            title="No TCS NQT questions match"
            subtitle="Clear your subtopic, difficulty, or search filter to view questions."
            actionLabel="Reset Filters"
            onAction={() => {
              setSelectedSubtopic(null);
              setDifficultyFilter(null);
              setStatusFilter('all');
              setSearch('');
            }}
          />
        }
      />

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: accentColor }]}
        onPress={() => openEditor()}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color={activeText} />
      </TouchableOpacity>

      <FilterBottomSheet
        visible={filterSheetOpen}
        title="Filter TCS NQT"
        accentColor={accentColor}
        onClose={() => setFilterSheetOpen(false)}
        onClear={() => {
          setSelectedSubtopic(null);
          setDifficultyFilter(null);
          setFilterSheetOpen(false);
        }}
      >
        <Text style={styles.sheetLabel}>Difficulty</Text>
        <View style={styles.wrapRow}>
          {(['Easy', 'Medium', 'Hard'] as QuestionDifficulty[]).map((d) => {
            const active = difficultyFilter === d;
            return (
              <TouchableOpacity
                key={d}
                style={[
                  styles.sheetChip,
                  active && { backgroundColor: accentColor, borderColor: accentColor },
                ]}
                onPress={() => setDifficultyFilter(active ? null : d)}
              >
                <Text
                  style={[
                    styles.sheetChipText,
                    active && { color: activeText, fontWeight: '700' },
                  ]}
                >
                  {d}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sheetLabel}>Subtopic</Text>
        <View style={styles.wrapRow}>
          <TouchableOpacity
            style={[
              styles.sheetChip,
              selectedSubtopic === null && {
                backgroundColor: accentColor,
                borderColor: accentColor,
              },
            ]}
            onPress={() => setSelectedSubtopic(null)}
          >
            <Text
              style={[
                styles.sheetChipText,
                selectedSubtopic === null && { color: activeText, fontWeight: '700' },
              ]}
            >
              All ({tcsQuestions.length})
            </Text>
          </TouchableOpacity>
          {subtopicStats.map(([subtopic, counts]) => {
            const active = selectedSubtopic === subtopic;
            return (
              <TouchableOpacity
                key={subtopic}
                style={[
                  styles.sheetChip,
                  active && { backgroundColor: accentColor, borderColor: accentColor },
                ]}
                onPress={() => setSelectedSubtopic(active ? null : subtopic)}
              >
                <Text
                  style={[
                    styles.sheetChipText,
                    active && { color: activeText, fontWeight: '700' },
                  ]}
                >
                  {subtopic} ({counts.done}/{counts.total})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </FilterBottomSheet>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingItem ? 'Edit TCS NQT Item' : 'Add TCS NQT Item'}
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.closeHit}
              >
                <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={draftTitle}
              onChangeText={setDraftTitle}
              placeholder="e.g., Palindrome Number"
              placeholderTextColor={theme.colors.textMuted}
            />

            <Text style={styles.label}>Subtopic</Text>
            <TextInput
              style={styles.input}
              value={draftSubtopic}
              onChangeText={setDraftSubtopic}
              placeholder="e.g., Number Logic and Prime Numbers"
              placeholderTextColor={theme.colors.textMuted}
            />

            <Text style={styles.label}>Difficulty</Text>
            <View style={styles.diffRow}>
              {(['Easy', 'Medium', 'Hard'] as QuestionDifficulty[]).map((d) => {
                const active = draftDifficulty === d;
                return (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.diffBtn,
                      active && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                    onPress={() => setDraftDifficulty(d)}
                  >
                    <Text
                      style={[
                        styles.diffBtnText,
                        active && { color: activeText, fontWeight: '700' },
                      ]}
                    >
                      {d}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Problem Link (optional)</Text>
            <TextInput
              style={styles.input}
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              placeholder="https://takeuforward.org/..."
              placeholderTextColor={theme.colors.textMuted}
            />

            <Text style={styles.label}>Notes</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={draftNotes}
              onChangeText={setDraftNotes}
              multiline
              placeholder="Approach, edge cases, input/output notes..."
              placeholderTextColor={theme.colors.textMuted}
            />

            <View style={styles.modalActions}>
              {editingItem && (
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(editingItem)}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.colors.missed} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: accentColor }]}
                onPress={handleSave}
              >
                <Text style={[styles.saveBtnText, { color: activeText }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 100,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  sheetLabel: {
    fontSize: theme.typography.meta,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    borderTopWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  modalTitle: {
    fontSize: theme.typography.item,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  closeHit: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: theme.typography.meta,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  input: {
    minHeight: 48,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    color: theme.colors.textPrimary,
    fontSize: theme.typography.body,
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  diffRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  diffBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  diffBtnText: {
    fontSize: theme.typography.meta,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: theme.colors.missed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
  },
  saveBtnText: {
    fontWeight: '700',
    fontSize: theme.typography.body,
  },
});
