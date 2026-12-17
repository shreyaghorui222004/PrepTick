import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { theme } from '../theme/tokens';
import { QuestionEditorModal } from './QuestionEditorModal';
import { EmptyState } from './EmptyState';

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

const DIFF_META: Record<QuestionDifficulty, { color: string; bg: string }> = {
  Easy: { color: '#34D399', bg: '#064E3B' },
  Medium: { color: '#FBBF24', bg: '#451A03' },
  Hard: { color: '#F87171', bg: '#450A0A' },
};

const STATUS_META: Record<QuestionStatus, { color: string; bg: string; next: QuestionStatus }> = {
  'To Solve': { color: '#94A3B8', bg: '#1E293B', next: 'Attempted' },
  Attempted: { color: '#FBBF24', bg: '#451A03', next: 'Solved' },
  Solved: { color: '#34D399', bg: '#064E3B', next: 'To Solve' },
};

type SheetStatusFilter = 'all' | QuestionStatus | 'revisit';

export const DsaSheetView: React.FC = () => {
  const {
    placementQuestions,
    isRefreshing,
    refreshAll,
    changeQuestionStatus,
    toggleRevisit,
  } = usePrepTick();

  const [selectedSubtopic, setSelectedSubtopic] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<SheetStatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<QuestionDifficulty | null>(null);
  const [search, setSearch] = useState('');

  const [editorVisible, setEditorVisible] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<PlacementQuestion | null>(null);

  const dsaItems = useMemo(() => {
    const onlyDsa = placementQuestions.filter((q) => q.topic === 'DSA');
    return [...onlyDsa].sort((a, b) => a.id.localeCompare(b.id));
  }, [placementQuestions]);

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

  const progressPct =
    dsaItems.length > 0 ? Math.round((totalSolved / dsaItems.length) * 100) : 0;

  return (
    <View style={styles.container}>
      {/* Progress Card */}
      <View style={styles.progressCard}>
        <View style={styles.progressRow}>
          <Text style={styles.progressTitle}>DSA Sheet Progress</Text>
          <Text style={styles.progressCount}>
            {totalSolved}/{dsaItems.length} solved ({progressPct}%)
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>

      {/* Subtopics Strip */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.topicStrip}
        >
          <TouchableOpacity
            style={[styles.topicCard, selectedSubtopic === null && styles.topicCardActive]}
            onPress={() => setSelectedSubtopic(null)}
          >
            <Text
              style={[
                styles.topicName,
                selectedSubtopic === null && styles.topicNameActive,
              ]}
            >
              All Topics
            </Text>
            <Text style={styles.topicSub}>
              {totalSolved}/{dsaItems.length} solved
            </Text>
          </TouchableOpacity>

          {subtopicStats.map(([subtopic, counts]) => {
            const active = selectedSubtopic === subtopic;
            return (
              <TouchableOpacity
                key={subtopic}
                style={[styles.topicCard, active && styles.topicCardActive]}
                onPress={() => setSelectedSubtopic(active ? null : subtopic)}
              >
                <Text style={[styles.topicName, active && styles.topicNameActive]}>
                  {subtopic}
                </Text>
                <Text style={styles.topicSub}>
                  {counts.solved}/{counts.total} solved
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
          placeholder="Search Kadane, Binary Search, DP, LRU Cache..."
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
              { key: 'all', label: `All (${filteredItems.length})` },
              { key: 'To Solve', label: 'To Solve' },
              { key: 'Attempted', label: 'Attempted' },
              { key: 'Solved', label: 'Solved' },
              { key: 'revisit', label: `Revisit (${totalRevisit})` },
            ] as Array<{ key: SheetStatusFilter; label: string }>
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
            const active = difficultyFilter === d;
            const dm = DIFF_META[d];
            return (
              <TouchableOpacity
                key={d}
                style={[
                  styles.chip,
                  active && { backgroundColor: dm.bg, borderColor: dm.color },
                ]}
                onPress={() => setDifficultyFilter(active ? null : d)}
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
        data={filteredItems}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        initialNumToRender={16}
        maxToRenderPerBatch={20}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const dm = DIFF_META[item.difficulty];
          const sm = STATUS_META[item.status];
          const isSolved = item.status === 'Solved';
          return (
            <View style={[styles.card, isSolved && styles.cardSolved]}>
              <View style={styles.cardRow}>
                <TouchableOpacity
                  onPress={() =>
                    changeQuestionStatus(item.id, isSolved ? 'To Solve' : 'Solved')
                  }
                  style={styles.checkHit}
                  hitSlop={8}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isSolved && styles.checkboxChecked,
                    ]}
                  >
                    {isSolved && (
                      <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                    )}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={0.75}
                  onPress={() => {
                    setEditingQuestion(item);
                    setEditorVisible(true);
                  }}
                >
                  <View style={styles.badgesRow}>
                    <View style={styles.subtopicBadge}>
                      <Text style={styles.subtopicText}>
                        {item.subtopic || 'DSA'}
                      </Text>
                    </View>
                    <View style={[styles.diffPill, { backgroundColor: dm.bg }]}>
                      <Text style={[styles.diffText, { color: dm.color }]}>
                        {item.difficulty}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.statusPill, { backgroundColor: sm.bg }]}
                      onPress={() => changeQuestionStatus(item.id, sm.next)}
                    >
                      <Text style={[styles.statusText, { color: sm.color }]}>
                        {item.status}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text
                    style={[
                      styles.qTitle,
                      isSolved && styles.qTitleSolved,
                    ]}
                  >
                    {item.title}
                  </Text>

                  {item.notes.length > 0 && (
                    <Text style={styles.qNotes} numberOfLines={2}>
                      {item.notes}
                    </Text>
                  )}
                </TouchableOpacity>

                <View style={styles.rightCol}>
                  <TouchableOpacity
                    onPress={() => toggleRevisit(item.id, !item.revisit)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={item.revisit ? 'bookmark' : 'bookmark-outline'}
                      size={18}
                      color={item.revisit ? '#FBBF24' : theme.colors.textMuted}
                    />
                  </TouchableOpacity>
                  {item.url.startsWith('http') && (
                    <TouchableOpacity
                      onPress={() => Linking.openURL(item.url)}
                      hitSlop={8}
                      style={{ marginTop: 10 }}
                    >
                      <Ionicons
                        name="open-outline"
                        size={17}
                        color={theme.colors.primaryText}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="code-slash-outline"
            title="No DSA problems match"
            subtitle="Try adjusting your subtopic, status, or search filters."
          />
        }
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          setEditingQuestion(null);
          setEditorVisible(true);
        }}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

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
  topicStrip: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  topicCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  topicCardActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  topicName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  topicNameActive: {
    color: theme.colors.primaryText,
  },
  topicSub: {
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
  cardSolved: {
    opacity: 0.72,
    backgroundColor: '#0F172A',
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
  subtopicBadge: {
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  subtopicText: {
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
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  qTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  qTitleSolved: {
    color: theme.colors.textSecondary,
  },
  qNotes: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 5,
    lineHeight: 17,
  },
  rightCol: {
    paddingLeft: 8,
    paddingTop: 2,
    alignItems: 'center',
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
});
