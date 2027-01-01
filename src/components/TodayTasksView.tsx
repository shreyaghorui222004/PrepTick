import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { usePrepTick } from '../context/PrepTickContext';
import { getMetaValue, setMetaValue } from '../db/repositories/settingsRepo';
import { RootTabParamList } from '../navigation/RootNavigator';
import { getContrastTextColor, theme } from '../theme/tokens';
import { toLocalDateString } from '../utils/date';
import { EmptyState } from './EmptyState';
import { StreakCalendarCard } from './StreakCalendarCard';
import { ToDoCard } from './ToDoCard';

const TODAY_TASKS_META_KEY = 'home_today_tasks_v1';

interface DailyTasksSelection {
  date: string;
  dsaId: string | null;
  aptitudeId: string | null;
  sqlOrLlmKind: 'sql' | 'llm';
  sqlOrLlmId: string | null;
  financeId: string | null;
}

interface DailyTaskRowModel {
  key: 'dsa' | 'aptitude' | 'sql_llm' | 'finance';
  badge: 'DSA' | 'Aptitude' | 'SQL' | 'LLM' | 'Finance';
  title: string;
  meta: string;
  isDone: boolean;
  onToggleDone: () => void;
  onOpen: () => void;
}

function formatReadableToday(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export const TodayTasksView: React.FC = () => {
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const {
    placementQuestions,
    aptitudeTopics,
    llmQuestions,
    financeTasks,
    prepDoneDates,
    accentColor,
    isRefreshing,
    refreshAll,
    togglePrepDay,
    changeQuestionStatus,
    setAptitudeTopicStatus,
    toggleLlmQuestionPrepared,
    toggleFinanceTask,
  } = usePrepTick();

  const [selection, setSelection] = useState<DailyTasksSelection | null>(null);
  const [loadingSelection, setLoadingSelection] = useState(true);

  const todayStr = toLocalDateString();

  const dsaList = useMemo(
    () =>
      placementQuestions
        .filter((q) => q.topic === 'DSA')
        .sort((a, b) => a.id.localeCompare(b.id)),
    [placementQuestions]
  );

  const sqlList = useMemo(
    () =>
      placementQuestions
        .filter((q) => q.topic === 'SQL')
        .sort((a, b) => a.id.localeCompare(b.id)),
    [placementQuestions]
  );

  const sortedFinance = useMemo(
    () => [...financeTasks].sort((a, b) => a.dayNum - b.dayNum),
    [financeTasks]
  );

  const buildFreshSelection = useCallback(
    (preferAltKind?: 'sql' | 'llm', excludeIds?: Partial<DailyTasksSelection>): DailyTasksSelection => {
      const nextDsa =
        dsaList.find((q) => q.status !== 'Solved' && q.id !== excludeIds?.dsaId) ??
        dsaList.find((q) => q.status !== 'Solved') ??
        dsaList[0] ??
        null;

      const nextApt =
        aptitudeTopics.find(
          (a) => a.status !== 'Completed' && a.id !== excludeIds?.aptitudeId
        ) ??
        aptitudeTopics.find((a) => a.status !== 'Completed') ??
        aptitudeTopics[0] ??
        null;

      const defaultKind: 'sql' | 'llm' =
        preferAltKind ?? (new Date().getDate() % 2 === 0 ? 'sql' : 'llm');

      const pendingSql =
        sqlList.find((q) => q.status !== 'Solved' && q.id !== excludeIds?.sqlOrLlmId) ??
        sqlList.find((q) => q.status !== 'Solved') ??
        null;
      const pendingLlm =
        llmQuestions.find((q) => !q.isPrepared && q.id !== excludeIds?.sqlOrLlmId) ??
        llmQuestions.find((q) => !q.isPrepared) ??
        null;

      let chosenKind: 'sql' | 'llm' = defaultKind;
      let chosenSqlOrLlmId: string | null = null;

      if (defaultKind === 'sql') {
        if (pendingSql) {
          chosenKind = 'sql';
          chosenSqlOrLlmId = pendingSql.id;
        } else if (pendingLlm) {
          chosenKind = 'llm';
          chosenSqlOrLlmId = pendingLlm.id;
        } else {
          chosenKind = 'sql';
          chosenSqlOrLlmId = sqlList[0]?.id ?? llmQuestions[0]?.id ?? null;
          if (!sqlList[0] && llmQuestions[0]) chosenKind = 'llm';
        }
      } else {
        if (pendingLlm) {
          chosenKind = 'llm';
          chosenSqlOrLlmId = pendingLlm.id;
        } else if (pendingSql) {
          chosenKind = 'sql';
          chosenSqlOrLlmId = pendingSql.id;
        } else {
          chosenKind = 'llm';
          chosenSqlOrLlmId = llmQuestions[0]?.id ?? sqlList[0]?.id ?? null;
          if (!llmQuestions[0] && sqlList[0]) chosenKind = 'sql';
        }
      }

      const nextFin =
        sortedFinance.find(
          (f) => !f.isCompleted && f.id !== excludeIds?.financeId
        ) ??
        sortedFinance.find((f) => !f.isCompleted) ??
        sortedFinance[0] ??
        null;

      return {
        date: todayStr,
        dsaId: nextDsa?.id ?? null,
        aptitudeId: nextApt?.id ?? null,
        sqlOrLlmKind: chosenKind,
        sqlOrLlmId: chosenSqlOrLlmId,
        financeId: nextFin?.id ?? null,
      };
    },
    [dsaList, aptitudeTopics, sqlList, llmQuestions, sortedFinance, todayStr]
  );

  useEffect(() => {
    let active = true;
    const resolveSelection = async () => {
      try {
        const raw = await getMetaValue(TODAY_TASKS_META_KEY);
        const fresh = buildFreshSelection();
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as DailyTasksSelection;
            if (parsed && parsed.date === todayStr) {
              const dsaExists =
                parsed.dsaId && dsaList.some((q) => q.id === parsed.dsaId);
              const aptExists =
                parsed.aptitudeId &&
                aptitudeTopics.some((a) => a.id === parsed.aptitudeId);
              const thirdExists =
                parsed.sqlOrLlmId &&
                (parsed.sqlOrLlmKind === 'sql'
                  ? sqlList.some((q) => q.id === parsed.sqlOrLlmId)
                  : llmQuestions.some((q) => q.id === parsed.sqlOrLlmId));
              const finExists =
                parsed.financeId &&
                sortedFinance.some((f) => f.id === parsed.financeId);

              const merged: DailyTasksSelection = {
                date: todayStr,
                dsaId: dsaExists ? parsed.dsaId : fresh.dsaId,
                aptitudeId: aptExists ? parsed.aptitudeId : fresh.aptitudeId,
                sqlOrLlmKind: thirdExists ? parsed.sqlOrLlmKind : fresh.sqlOrLlmKind,
                sqlOrLlmId: thirdExists ? parsed.sqlOrLlmId : fresh.sqlOrLlmId,
                financeId: finExists ? parsed.financeId : fresh.financeId,
              };

              if (
                merged.dsaId !== parsed.dsaId ||
                merged.aptitudeId !== parsed.aptitudeId ||
                merged.sqlOrLlmId !== parsed.sqlOrLlmId ||
                merged.financeId !== parsed.financeId
              ) {
                await setMetaValue(TODAY_TASKS_META_KEY, JSON.stringify(merged));
              }

              if (active) {
                setSelection(merged);
                setLoadingSelection(false);
              }
              return;
            }
          } catch {
            // Fall through to build fresh daily selection
          }
        }

        await setMetaValue(TODAY_TASKS_META_KEY, JSON.stringify(fresh));
        if (active) {
          setSelection(fresh);
          setLoadingSelection(false);
        }
      } catch {
        if (active) {
          setSelection(buildFreshSelection());
          setLoadingSelection(false);
        }
      }
    };

    void resolveSelection();
    return () => {
      active = false;
    };
  }, [
    todayStr,
    dsaList,
    aptitudeTopics,
    sqlList,
    llmQuestions,
    sortedFinance,
    buildFreshSelection,
  ]);

  const handleSwapNextSet = async () => {
    const flippedKind = selection?.sqlOrLlmKind === 'sql' ? 'llm' : 'sql';
    const next = buildFreshSelection(flippedKind, selection ?? undefined);
    setSelection(next);
    await setMetaValue(TODAY_TASKS_META_KEY, JSON.stringify(next));
  };

  const rows = useMemo<DailyTaskRowModel[]>(() => {
    if (!selection) return [];
    const list: DailyTaskRowModel[] = [];

    const dsaItem = dsaList.find((q) => q.id === selection.dsaId);
    if (dsaItem) {
      const done = dsaItem.status === 'Solved';
      list.push({
        key: 'dsa',
        badge: 'DSA',
        title: dsaItem.title,
        meta: `${dsaItem.subtopic} · ${dsaItem.difficulty}`,
        isDone: done,
        onToggleDone: () => {
          void changeQuestionStatus(dsaItem.id, done ? 'To Solve' : 'Solved');
        },
        onOpen: () => {
          navigation.navigate('Revise', {
            initialSegment: 'dsa_sheet',
            focusItemId: dsaItem.id,
            nonce: Date.now(),
          });
        },
      });
    }

    const aptItem = aptitudeTopics.find((a) => a.id === selection.aptitudeId);
    if (aptItem) {
      const done = aptItem.status === 'Completed';
      list.push({
        key: 'aptitude',
        badge: 'Aptitude',
        title: aptItem.topic,
        meta: `${aptItem.section} · ${aptItem.priority} priority${
          aptItem.dayRange ? ` · ${aptItem.dayRange}` : ''
        }`,
        isDone: done,
        onToggleDone: () => {
          void setAptitudeTopicStatus(aptItem.id, done ? 'Not Started' : 'Completed');
        },
        onOpen: () => {
          navigation.navigate('Revise', {
            initialSegment: 'aptitude',
            focusItemId: aptItem.id,
            nonce: Date.now(),
          });
        },
      });
    }

    if (selection.sqlOrLlmKind === 'sql') {
      const sqlItem = sqlList.find((q) => q.id === selection.sqlOrLlmId);
      if (sqlItem) {
        const done = sqlItem.status === 'Solved';
        list.push({
          key: 'sql_llm',
          badge: 'SQL',
          title: sqlItem.title,
          meta: `${sqlItem.subtopic} · ${sqlItem.difficulty}`,
          isDone: done,
          onToggleDone: () => {
            void changeQuestionStatus(sqlItem.id, done ? 'To Solve' : 'Solved');
          },
          onOpen: () => {
            navigation.navigate('Prep', {
              initialSegment: 'sql',
              focusItemId: sqlItem.id,
              nonce: Date.now(),
            });
          },
        });
      }
    } else {
      const llmItem = llmQuestions.find((q) => q.id === selection.sqlOrLlmId);
      if (llmItem) {
        const done = llmItem.isPrepared;
        list.push({
          key: 'sql_llm',
          badge: 'LLM',
          title: llmItem.question,
          meta: `${llmItem.categoryTitle} · ${llmItem.difficulty}`,
          isDone: done,
          onToggleDone: () => {
            void toggleLlmQuestionPrepared(llmItem.id, !done);
          },
          onOpen: () => {
            navigation.navigate('Prep', {
              initialSegment: 'llm',
              focusItemId: llmItem.id,
              nonce: Date.now(),
            });
          },
        });
      }
    }

    const finItem = sortedFinance.find((f) => f.id === selection.financeId);
    if (finItem) {
      const done = finItem.isCompleted;
      list.push({
        key: 'finance',
        badge: 'Finance',
        title: finItem.topic,
        meta: `Day ${finItem.dayNum} · ${finItem.module} · ${finItem.minutes}m`,
        isDone: done,
        onToggleDone: () => {
          void toggleFinanceTask(finItem.id, !done);
        },
        onOpen: () => {
          navigation.navigate('Prep', {
            initialSegment: 'finance',
            focusItemId: finItem.id,
            nonce: Date.now(),
          });
        },
      });
    }

    return list;
  }, [
    selection,
    dsaList,
    aptitudeTopics,
    sqlList,
    llmQuestions,
    sortedFinance,
    changeQuestionStatus,
    setAptitudeTopicStatus,
    toggleLlmQuestionPrepared,
    toggleFinanceTask,
    navigation,
  ]);

  const doneCount = rows.filter((r) => r.isDone).length;
  const pct = rows.length > 0 ? Math.round((doneCount / rows.length) * 100) : 0;
  const checkIconColor = getContrastTextColor(accentColor);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={refreshAll}
          tintColor={accentColor}
        />
      }
    >
      <StreakCalendarCard
        doneDates={prepDoneDates}
        todayStr={todayStr}
        onToggleDate={(dateStr) => void togglePrepDay(dateStr)}
      />

      <ToDoCard />

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.cardTitle}>Today&apos;s prep picks</Text>
            <Text style={styles.cardSubtitle}>
              {formatReadableToday(todayStr)} · {doneCount} of {rows.length} done
            </Text>
          </View>
          <TouchableOpacity
            style={styles.swapBtn}
            onPress={() => void handleSwapNextSet()}
            accessibilityLabel="Load next pending tasks"
          >
            <Ionicons name="refresh-outline" size={18} color={accentColor} />
            <Text style={[styles.swapText, { color: accentColor }]}>Next set</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: accentColor },
            ]}
          />
        </View>

        {loadingSelection && rows.length === 0 ? (
          <View style={styles.loadingWrap}>
            <Text style={styles.loadingText}>Loading today&apos;s prep tasks...</Text>
          </View>
        ) : rows.length === 0 ? (
          <EmptyState
            icon="checkmark-done-outline"
            title="No tasks available yet"
            subtitle="Pull down to refresh your sheets."
          />
        ) : (
          <View style={styles.rowsWrap}>
            {rows.map((row, idx) => (
              <View
                key={row.key}
                style={[styles.row, idx > 0 && styles.rowBorder]}
              >
                <TouchableOpacity
                  style={styles.checkTouch}
                  onPress={row.onToggleDone}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: row.isDone }}
                  accessibilityLabel={`Mark ${row.title} ${row.isDone ? 'pending' : 'done'}`}
                >
                  <View
                    style={[
                      styles.checkbox,
                      { borderColor: accentColor },
                      row.isDone && {
                        backgroundColor: accentColor,
                        borderColor: accentColor,
                      },
                    ]}
                  >
                    {row.isDone && (
                      <Ionicons name="checkmark" size={14} color={checkIconColor} />
                    )}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.rowBody}
                  onPress={row.onOpen}
                  activeOpacity={0.75}
                >
                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.badge,
                        { borderColor: `${accentColor}44`, backgroundColor: theme.colors.surfaceAlt },
                      ]}
                    >
                      <Text style={[styles.badgeText, { color: accentColor }]}>
                        {row.badge}
                      </Text>
                    </View>
                    <Text style={styles.metaText} numberOfLines={1}>
                      {row.meta}
                    </Text>
                  </View>

                  <Text
                    style={[styles.rowTitle, row.isDone && styles.rowTitleDone]}
                    numberOfLines={2}
                  >
                    {row.title}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.chevronTouch}
                  onPress={row.onOpen}
                  accessibilityLabel={`Open ${row.title}`}
                >
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={theme.colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      <Text style={styles.hintText}>
        Tap the box to mark done, or tap any row to open it in its sheet.
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  cardSubtitle: {
    marginTop: 2,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: theme.colors.textSecondary,
  },
  swapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  swapText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.primaryText,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  loadingWrap: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  rowsWrap: {
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  checkTouch: {
    width: 48,
    height: 48,
    marginLeft: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 4,
    paddingVertical: 2,
    paddingRight: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
    color: theme.colors.textPrimary,
  },
  rowTitleDone: {
    color: theme.colors.textMuted,
    textDecorationLine: 'line-through',
  },
  chevronTouch: {
    width: 36,
    height: 48,
    marginRight: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintText: {
    textAlign: 'center',
    fontSize: 12,
    color: theme.colors.textMuted,
    paddingHorizontal: 12,
  },
});
