import React, { useEffect, useMemo, useState } from 'react';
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

const SQL_CATEGORIES = [
  'SQL Basics & Filtering',
  'Joins, Grouping & Subqueries',
  'Window Functions, CTEs & Analytics',
  'SQL Scenarios (1–38)',
];

const DIFF_META: Record<QuestionDifficulty, { color: string; bg: string }> = {
  Easy: { color: '#34D399', bg: '#064E3B' },
  Medium: { color: '#34D399', bg: '#12291C' },
  Hard: { color: '#F87171', bg: '#450A0A' },
};

const STATUS_META: Record<
  QuestionStatus,
  { label: string; color: string; bg: string; next: QuestionStatus }
> = {
  'To Solve': { label: 'Not started', color: '#9EA3B0', bg: '#1F2029', next: 'Attempted' },
  Attempted: { label: 'In progress', color: '#34D399', bg: '#12291C', next: 'Solved' },
  Solved: { label: 'Done', color: '#34D399', bg: '#12291C', next: 'To Solve' },
};

type SqlStatusFilter = 'all' | QuestionStatus | 'revise';

export const SqlSheetView: React.FC<{
  focusItemId?: string;
  focusNonce?: number;
}> = ({ focusItemId, focusNonce }) => {
  const {
    placementQuestions,
    isRefreshing,
    refreshAll,
    changeQuestionStatus,
    toggleRevisit,
  } = usePrepTick();

  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<SqlStatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<QuestionDifficulty | null>(null);
  const [search, setSearch] = useState('');

  const [editorVisible, setEditorVisible] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<PlacementQuestion | null>(null);

  const sqlItems = useMemo(() => {
    const onlySql = placementQuestions.filter((q) => q.topic === 'SQL');
    return [...onlySql].sort((a, b) => a.id.localeCompare(b.id));
  }, [placementQuestions]);

  useEffect(() => {
    if (!focusItemId) return;
    const target = sqlItems.find((q) => q.id === focusItemId);
    if (!target) return;
    setSelectedCat(null);
    setStatusFilter('all');
    setDifficultyFilter(null);
    setSearch('');
    setEditingQuestion(target);
    setEditorVisible(true);
  }, [focusItemId, focusNonce, sqlItems]);

  const categoryStats = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const c of SQL_CATEGORIES) {
      map.set(c, { total: 0, done: 0 });
    }
    for (const q of sqlItems) {
      const key = SQL_CATEGORIES.includes(q.subtopic) ? q.subtopic : 'Other SQL';
      const curr = map.get(key) ?? { total: 0, done: 0 };
      curr.total += 1;
      if (q.status === 'Solved') curr.done += 1;
      map.set(key, curr);
    }
    return Array.from(map.entries()).filter(([, v]) => v.total > 0);
  }, [sqlItems]);

  const totalDone = useMemo(
    () => sqlItems.filter((q) => q.status === 'Solved').length,
    [sqlItems]
  );
  const totalRevise = useMemo(
    () => sqlItems.filter((q) => q.revisit).length,
    [sqlItems]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sqlItems.filter((item) => {
      if (selectedCat) {
        if (selectedCat === 'Other SQL') {
          if (SQL_CATEGORIES.includes(item.subtopic)) return false;
        } else if (item.subtopic !== selectedCat) {
          return false;
        }
      }
      if (difficultyFilter && item.difficulty !== difficultyFilter) return false;
      if (statusFilter === 'revise' && !item.revisit) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'revise' &&
        item.status !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.subtopic} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sqlItems, selectedCat, difficultyFilter, statusFilter, search]);

  const progressPct =
    sqlItems.length > 0 ? Math.round((totalDone / sqlItems.length) * 100) : 0;

  return (
    <View style={styles.container}>
      {/* Progress Card */}
      <View style={styles.progressCard}>
        <View style={styles.progressRow}>
          <Text style={styles.progressTitle}>SQL Query & Scenario Progress</Text>
          <Text style={styles.progressCount}>
            {totalDone}/{sqlItems.length} done ({progressPct}%)
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>

      {/* Categories Strip */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catStrip}
        >
          <TouchableOpacity
            style={[styles.catCard, selectedCat === null && styles.catCardActive]}
            onPress={() => setSelectedCat(null)}
          >
            <Text style={[styles.catName, selectedCat === null && styles.catNameActive]}>
              All SQL
            </Text>
            <Text style={styles.catSub}>
              {totalDone}/{sqlItems.length} done
            </Text>
          </TouchableOpacity>

          {categoryStats.map(([cat, counts]) => {
            const active = selectedCat === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catCard, active && styles.catCardActive]}
                onPress={() => setSelectedCat(active ? null : cat)}
              >
                <Text style={[styles.catName, active && styles.catNameActive]}>
                  {cat}
                </Text>
                <Text style={styles.catSub}>
                  {counts.done}/{counts.total} done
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
          placeholder="Search JOIN, CTE, ROW_NUMBER, salary..."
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
              { key: 'To Solve', label: 'Not started' },
              { key: 'Attempted', label: 'In progress' },
              { key: 'Solved', label: 'Done' },
              { key: 'revise', label: `Revise (${totalRevise})` },
            ] as Array<{ key: SqlStatusFilter; label: string }>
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
          const isDone = item.status === 'Solved';
          return (
            <View style={[styles.card, isDone && styles.cardDone]}>
              <View style={styles.cardRow}>
                <TouchableOpacity
                  onPress={() =>
                    changeQuestionStatus(item.id, isDone ? 'To Solve' : 'Solved')
                  }
                  style={styles.checkHit}
                  hitSlop={8}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isDone && styles.checkboxChecked,
                    ]}
                  >
                    {isDone && (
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
                        {sm.label}
                      </Text>
                    </TouchableOpacity>
                    {item.subtopic.length > 0 && (
                      <Text style={styles.subtopicText} numberOfLines={1}>
                        · {item.subtopic}
                      </Text>
                    )}
                  </View>

                  <Text
                    style={[
                      styles.qTitle,
                      isDone && styles.qTitleDone,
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
                      color={item.revisit ? '#34D399' : theme.colors.textMuted}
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
            icon="server-outline"
            title="No SQL questions match"
            subtitle="Try clearing your search or status/difficulty filters."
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
        defaultTopic="SQL"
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
  catStrip: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  catCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  catCardActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  catName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  catNameActive: {
    color: theme.colors.primaryText,
  },
  catSub: {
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
  subtopicText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    flexShrink: 1,
  },
  qTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  qTitleDone: {
    color: theme.colors.textSecondary,
  },
  qNotes: {
    fontSize: 12.5,
    color: '#34D399',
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
