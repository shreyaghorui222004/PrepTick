import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';

interface RevisionCardItem {
  key: string;
  id: string;
  source: 'DSA' | 'SQL' | 'Aptitude' | 'Resume' | 'LLM';
  badgeColor: string;
  badgeBg: string;
  metaLabel: string;
  title: string;
  notes: string;
}

function getDayIndex(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime();
  return Math.floor(diff / 86400000);
}

export const DailyRevisionDeck: React.FC = () => {
  const {
    placementQuestions,
    aptitudeTopics,
    resumeQuestions,
    llmQuestions,
    toggleRevisit,
    toggleAptitudeTopicRevisit,
    toggleResumeQuestionRevisit,
    toggleLlmQuestionRevisit,
  } = usePrepTick();

  const [collapsed, setCollapsed] = useState(false);
  const [notesRevealed, setNotesRevealed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [reviewedKeys, setReviewedKeys] = useState<Record<string, boolean>>({});
  const [batchOffset, setBatchOffset] = useState(0);

  const allRevisitPool = useMemo(() => {
    const dsa: RevisionCardItem[] = [];
    const sql: RevisionCardItem[] = [];
    const apt: RevisionCardItem[] = [];
    const res: RevisionCardItem[] = [];
    const llm: RevisionCardItem[] = [];

    for (const q of placementQuestions) {
      if (!q.revisit) continue;
      if (q.topic === 'SQL') {
        sql.push({
          key: `sql_${q.id}`,
          id: q.id,
          source: 'SQL',
          badgeColor: '#38BDF8',
          badgeBg: '#0C4A6E',
          metaLabel: `SQL · ${q.difficulty}${q.subtopic ? ` · ${q.subtopic}` : ''}`,
          title: q.title,
          notes: q.notes,
        });
      } else {
        dsa.push({
          key: `dsa_${q.id}`,
          id: q.id,
          source: 'DSA',
          badgeColor: '#A5B4FC',
          badgeBg: '#1E2448',
          metaLabel: `${q.topic} · ${q.difficulty}${q.subtopic ? ` · ${q.subtopic}` : ''}`,
          title: q.title,
          notes: q.notes,
        });
      }
    }

    for (const a of aptitudeTopics) {
      if (!a.revisit) continue;
      apt.push({
        key: `apt_${a.id}`,
        id: a.id,
        source: 'Aptitude',
        badgeColor: '#F472B6',
        badgeBg: '#500724',
        metaLabel: `Aptitude · ${a.section} · Tier ${a.tier}`,
        title: a.topic,
        notes: a.notes,
      });
    }

    for (const r of resumeQuestions) {
      if (!r.revisit) continue;
      res.push({
        key: `res_${r.id}`,
        id: r.id,
        source: 'Resume',
        badgeColor: '#FBBF24',
        badgeBg: '#451A03',
        metaLabel: `Resume L${r.levelNum} · ${r.levelTitle}`,
        title: r.question,
        notes: r.answerNotes,
      });
    }

    for (const l of llmQuestions) {
      if (!l.revisit) continue;
      llm.push({
        key: `llm_${l.id}`,
        id: l.id,
        source: 'LLM',
        badgeColor: '#2DD4BF',
        badgeBg: '#042F2E',
        metaLabel: `LLM · ${l.categoryTitle}`,
        title: l.question,
        notes: l.answerNotes,
      });
    }

    // Round-robin interleave so the 5-card deck mixes DSA, SQL, Aptitude, Resume, and LLM
    const interleaved: RevisionCardItem[] = [];
    const buckets = [dsa, sql, apt, res, llm];
    const maxLen = Math.max(...buckets.map((b) => b.length), 0);
    for (let i = 0; i < maxLen; i++) {
      for (const b of buckets) {
        if (b[i]) interleaved.push(b[i]);
      }
    }
    return interleaved;
  }, [placementQuestions, aptitudeTopics, resumeQuestions, llmQuestions]);

  const deck = useMemo(() => {
    if (allRevisitPool.length === 0) return [];
    const total = allRevisitPool.length;
    const size = Math.min(5, total);
    const start = (getDayIndex() * 5 + batchOffset) % total;
    const items: RevisionCardItem[] = [];
    for (let i = 0; i < size; i++) {
      items.push(allRevisitPool[(start + i) % total]);
    }
    return items;
  }, [allRevisitPool, batchOffset]);

  const remainingInDeck = useMemo(
    () => deck.filter((c) => !reviewedKeys[c.key]),
    [deck, reviewedKeys]
  );

  const safeIndex =
    remainingInDeck.length > 0 ? activeIndex % remainingInDeck.length : 0;
  const currentCard = remainingInDeck[safeIndex] ?? null;

  const reviewedCount = deck.length - remainingInDeck.length;

  const handleKeepAndNext = () => {
    if (!currentCard) return;
    setNotesRevealed(false);
    setReviewedKeys((prev) => ({ ...prev, [currentCard.key]: true }));
    setActiveIndex(0);
  };

  const handleMastered = async () => {
    if (!currentCard) return;
    setNotesRevealed(false);
    if (currentCard.source === 'DSA' || currentCard.source === 'SQL') {
      await toggleRevisit(currentCard.id, false);
    } else if (currentCard.source === 'Aptitude') {
      await toggleAptitudeTopicRevisit(currentCard.id, false);
    } else if (currentCard.source === 'LLM') {
      await toggleLlmQuestionRevisit(currentCard.id, false);
    } else {
      await toggleResumeQuestionRevisit(currentCard.id, false);
    }
    setActiveIndex(0);
  };

  const handleSkipCard = () => {
    if (remainingInDeck.length <= 1) return;
    setNotesRevealed(false);
    setActiveIndex((prev) => (prev + 1) % remainingInDeck.length);
  };

  const handleDrawMore = () => {
    setNotesRevealed(false);
    setReviewedKeys({});
    setBatchOffset((prev) => prev + 5);
    setActiveIndex(0);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setCollapsed((prev) => !prev)}
        activeOpacity={0.75}
      >
        <View style={styles.headerLeft}>
          <View style={styles.iconBox}>
            <Ionicons name="bookmark" size={14} color="#FBBF24" />
          </View>
          <Text style={styles.headerTitle}>Daily Revision Deck</Text>
          {deck.length > 0 && (
            <View style={styles.countPill}>
              <Text style={styles.countText}>
                {reviewedCount}/{deck.length}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.headerRight}>
          <Text style={styles.poolText}>{allRevisitPool.length} flagged</Text>
          <Ionicons
            name={collapsed ? 'chevron-down' : 'chevron-up'}
            size={17}
            color={theme.colors.textSecondary}
          />
        </View>
      </TouchableOpacity>

      {!collapsed && (
        <View style={styles.body}>
          {allRevisitPool.length === 0 ? (
            <Text style={styles.emptyText}>
              Bookmark tricky items with 🔖 Revisit in Prep (DSA, Aptitude, SQL, Resume) to load your 5-card daily flash-review.
            </Text>
          ) : !currentCard ? (
            <View style={styles.doneBox}>
              <Ionicons name="checkmark-circle" size={26} color={theme.colors.success} />
              <Text style={styles.doneTitle}>Daily 5-card review complete!</Text>
              <TouchableOpacity style={styles.drawMoreBtn} onPress={handleDrawMore}>
                <Ionicons name="refresh" size={14} color={theme.colors.primaryText} />
                <Text style={styles.drawMoreText}>Review another batch</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Progress Dots */}
              <View style={styles.dotsRow}>
                {deck.map((card, idx) => {
                  const isDone = Boolean(reviewedKeys[card.key]);
                  const isCurrent = card.key === currentCard.key;
                  return (
                    <View
                      key={`${card.key}_${idx}`}
                      style={[
                        styles.dot,
                        isDone && styles.dotDone,
                        isCurrent && styles.dotActive,
                      ]}
                    />
                  );
                })}
              </View>

              {/* Flashcard */}
              <TouchableOpacity
                style={styles.flashcard}
                activeOpacity={0.85}
                onPress={() => setNotesRevealed((prev) => !prev)}
              >
                <View style={styles.cardMetaRow}>
                  <View style={[styles.sourceBadge, { backgroundColor: currentCard.badgeBg }]}>
                    <Text style={[styles.sourceText, { color: currentCard.badgeColor }]}>
                      {currentCard.metaLabel}
                    </Text>
                  </View>
                  {remainingInDeck.length > 1 && (
                    <TouchableOpacity onPress={handleSkipCard} hitSlop={8}>
                      <Text style={styles.skipText}>Next →</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <Text style={styles.questionTitle}>{currentCard.title}</Text>

                {notesRevealed ? (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesText}>
                      {currentCard.notes.length > 0
                        ? currentCard.notes
                        : 'No notes saved yet — explain the approach/formula aloud before marking!'}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.revealHint}>Tap card to reveal notes / answer</Text>
                )}
              </TouchableOpacity>

              {/* Actions */}
              <View style={styles.actionsRow}>
                <TouchableOpacity style={styles.keepBtn} onPress={handleKeepAndNext}>
                  <Ionicons name="repeat" size={15} color={theme.colors.textPrimary} />
                  <Text style={styles.keepBtnText}>Keep Revisit</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.masterBtn} onPress={handleMastered}>
                  <Ionicons name="checkmark-done" size={15} color="#FFFFFF" />
                  <Text style={styles.masterBtnText}>Mastered</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    marginBottom: 14,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#451A03',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  countPill: {
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  poolText: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  body: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  emptyText: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 18,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  dot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.surfaceAlt,
  },
  dotDone: {
    backgroundColor: theme.colors.success,
  },
  dotActive: {
    backgroundColor: '#FBBF24',
  },
  flashcard: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    padding: 12,
    marginBottom: 10,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  sourceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.full,
  },
  sourceText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  skipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  questionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  revealHint: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
    marginTop: 7,
    fontStyle: 'italic',
  },
  notesBox: {
    marginTop: 9,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  notesText: {
    fontSize: 12.5,
    color: '#34D399',
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keepBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  keepBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  masterBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.success,
  },
  masterBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  doneBox: {
    alignItems: 'center',
    paddingVertical: 10,
    gap: 6,
  },
  doneTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  drawMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    marginTop: 2,
  },
  drawMoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
});
