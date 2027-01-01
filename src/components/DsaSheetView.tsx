import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import {
  PlacementQuestion,
  QuestionDifficulty,
  QuestionStatus,
} from '../types/models';
import { getContrastTextColor, theme } from '../theme/tokens';
import { QuestionEditorModal } from './QuestionEditorModal';
import { EmptyState } from './EmptyState';
import {
  CompactProgressCard,
  DenseCheckRow,
  FilterBottomSheet,
  UnifiedFilterHeader,
} from './ListPrimitives';

const DSA_SUBTOPICS = [
  'Arrays',
  'Strings',
  'Basic Maths',
  'Bit Manipulation',
  'Binary Search',
  'Sorting',
  'Hashing',
  'Two Pointers & Sliding Window',
  'Greedy',
  'Stacks & Queues',
  'Linked List',
  'Recursion & Backtracking',
  'Trees & BST',
  'Graphs',
  'Dynamic Programming',
];

const STATUS_NEXT: Record<QuestionStatus, QuestionStatus> = {
  'To Solve': 'Attempted',
  Attempted: 'Solved',
  Solved: 'To Solve',
};

type SheetStatusFilter = 'all' | QuestionStatus | 'revisit';

export const DsaSheetView: React.FC<{
  focusItemId?: string;
  focusNonce?: number;
}> = ({ focusItemId, focusNonce }) => {
  const {
    placementQuestions,
    accentColor,
    isRefreshing,
    refreshAll,
    changeQuestionStatus,
    toggleRevisit,
  } = usePrepTick();

  const [selectedSubtopic, setSelectedSubtopic] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<SheetStatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<QuestionDifficulty | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [search, setSearch] = useState('');

  const [editorVisible, setEditorVisible] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<PlacementQuestion | null>(null);

  const dsaItems = useMemo(() => {
    const onlyDsa = placementQuestions.filter((q) => q.topic === 'DSA');
    return [...onlyDsa].sort((a, b) => a.id.localeCompare(b.id));
  }, [placementQuestions]);

  useEffect(() => {
    if (!focusItemId) return;
    const target = dsaItems.find((q) => q.id === focusItemId);
    if (!target) return;
    setSelectedSubtopic(null);
    setStatusFilter('all');
    setDifficultyFilter(null);
    setSearch('');
    setEditingQuestion(target);
    setEditorVisible(true);
  }, [focusItemId, focusNonce, dsaItems]);

  const subtopicStats = useMemo(() => {
    const map = new Map<string, { total: number; solved: number }>();
    for (const s of DSA_SUBTOPICS) {
      map.set(s, { total: 0, solved: 0 });
    }
    for (const q of dsaItems) {
      const key = q.subtopic || 'Other';
      const curr = map.get(key) ?? { total: 0, solved: 0 };
      curr.total += 1;
      if (q.status === 'Solved') curr.solved += 1;
      map.set(key, curr);
    }
    return Array.from(map.entries()).filter(([, v]) => v.total > 0);
  }, [dsaItems]);

  const totalSolved = useMemo(
    () => dsaItems.filter((q) => q.status === 'Solved').length,
    [dsaItems]
  );
  const totalRevisit = useMemo(
    () => dsaItems.filter((q) => q.revisit).length,
    [dsaItems]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dsaItems.filter((item) => {
      if (selectedSubtopic && item.subtopic !== selectedSubtopic) return false;
      if (difficultyFilter && item.difficulty !== difficultyFilter) return false;
      if (statusFilter === 'revisit' && !item.revisit) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'revisit' &&
        item.status !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.subtopic} ${item.notes} ${item.platform}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dsaItems, selectedSubtopic, difficultyFilter, statusFilter, search]);

  const extraFilterCount = (selectedSubtopic ? 1 : 0) + (difficultyFilter ? 1 : 0);
  const activeText = getContrastTextColor(accentColor);

  return (
    <View style={styles.container}>
      <CompactProgressCard
        label="DSA Sheet"
        done={totalSolved}
        total={dsaItems.length}
        accentColor={accentColor}
      />

      <UnifiedFilterHeader
        search={search}
        onChangeSearch={setSearch}
        placeholder="Search Kadane, Binary Search, DP, Graphs..."
        accentColor={accentColor}
        extraFilterCount={extraFilterCount}
        onOpenFilters={() => setFilterSheetOpen(true)}
        chips={[
          {
            key: 'all',
            label: `All (${filteredItems.length})`,
            active: statusFilter === 'all',
            onPress: () => setStatusFilter('all'),
          },
          {
            key: 'To Solve',
            label: 'To Do',
            active: statusFilter === 'To Solve',
            onPress: () =>
              setStatusFilter(statusFilter === 'To Solve' ? 'all' : 'To Solve'),
          },
          {
            key: 'Attempted',
            label: 'Attempted',
            active: statusFilter === 'Attempted',
            onPress: () =>
              setStatusFilter(statusFilter === 'Attempted' ? 'all' : 'Attempted'),
          },
          {
            key: 'Solved',
            label: 'Done',
            active: statusFilter === 'Solved',
            onPress: () =>
              setStatusFilter(statusFilter === 'Solved' ? 'all' : 'Solved'),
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
        maxToRenderPerBatch={20}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <DenseCheckRow
            title={item.title}
            meta={`${item.subtopic || 'DSA'} · ${item.difficulty}`}
            notes={item.notes}
            done={item.status === 'Solved'}
            inProgress={item.status === 'Attempted'}
            revisit={item.revisit}
            hasUrl={item.url.startsWith('http')}
            accentColor={accentColor}
            onToggleDone={() => changeQuestionStatus(item.id, STATUS_NEXT[item.status])}
            onPressBody={() => {
              setEditingQuestion(item);
              setEditorVisible(true);
            }}
            onToggleRevisit={() => toggleRevisit(item.id, !item.revisit)}
            onOpenUrl={() => Linking.openURL(item.url)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="code-slash-outline"
            title="No DSA problems match"
            subtitle="Clear your subtopic, difficulty, or search filters to view problems."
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
        onPress={() => {
          setEditingQuestion(null);
          setEditorVisible(true);
        }}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color={activeText} />
      </TouchableOpacity>

      <FilterBottomSheet
        visible={filterSheetOpen}
        title="Filter DSA"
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
              All ({dsaItems.length})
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
                  {subtopic} ({counts.solved}/{counts.total})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </FilterBottomSheet>

      <QuestionEditorModal
        visible={editorVisible}
        question={editingQuestion}
        defaultTopic="DSA"
        onClose={() => setEditorVisible(false)}
      />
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
});
