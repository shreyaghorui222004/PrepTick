import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';
import { LlmPrepView } from '../components/LlmPrepView';
import { QuizView } from '../components/QuizView';
import { RootTabParamList } from '../navigation/RootNavigator';

type ModeSegment = 'quiz' | 'llm' | 'mock';
type MockTrack = 'genai' | 'balanced' | 'tech' | 'behavioral';

interface MockCard {
  key: string;
  id: string;
  source: 'DSA' | 'SQL' | 'Resume' | 'LLM';
  badgeLabel: string;
  badgeColor: string;
  badgeBg: string;
  question: string;
  notes: string;
  isPrepared?: boolean;
}

interface MockResultItem {
  card: MockCard;
  outcome: 'confident' | 'needs_work';
  secondsSpent: number;
}

function pickRandom<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

function formatClock(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const TRACK_OPTIONS: Array<{
  key: MockTrack;
  title: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}> = [
  {
    key: 'genai',
    title: 'LLM / GenAI Deep Dive',
    desc: '5 Qs from your 260-Q LLM, RAG, Agents & System Design bank',
    icon: 'sparkles-outline',
    color: '#14B8A6',
  },
  {
    key: 'balanced',
    title: 'Balanced (5 Qs)',
    desc: '2 LLM Qs + 1 Resume Prep + 1 DSA + 1 SQL',
    icon: 'flash-outline',
    color: '#6366F1',
  },
  {
    key: 'tech',
    title: 'DSA + SQL Technical',
    desc: '3 DSA problems + 2 SQL query scenarios',
    icon: 'code-slash-outline',
    color: '#10B981',
  },
  {
    key: 'behavioral',
    title: 'HR & Resume Pressure',
    desc: 'Warm-up, Mentoring, Open Source & Trap Qs',
    icon: 'mic-outline',
    color: '#F59E0B',
  },
];

export const MockReviseScreen: React.FC = () => {
  const route = useRoute<RouteProp<RootTabParamList, 'Revise'>>();
  const {
    placementQuestions,
    resumeQuestions,
    llmQuestions,
    quizAnalytics,
    accentColor,
    toggleRevisit,
    toggleResumeQuestionRevisit,
    toggleResumeQuestionPrepared,
    toggleLlmQuestionRevisit,
    toggleLlmQuestionPrepared,
  } = usePrepTick();

  const [segment, setSegment] = useState<ModeSegment>(
    route.params?.initialMode ?? 'quiz'
  );

  useEffect(() => {
    if (route.params?.initialMode) {
      setSegment(route.params.initialMode);
    }
  }, [route.params?.initialMode, route.params?.nonce]);

  // --- Rapid Mock State ---
  const [selectedTrack, setSelectedTrack] = useState<MockTrack>('genai');
  const [mockPhase, setMockPhase] = useState<'setup' | 'running' | 'summary'>('setup');
  const [mockCards, setMockCards] = useState<MockCard[]>([]);
  const [mockIndex, setMockIndex] = useState(0);
  const [mockNotesOpen, setMockNotesOpen] = useState(false);
  const [mockResults, setMockResults] = useState<MockResultItem[]>([]);
  const [questionSeconds, setQuestionSeconds] = useState(0);

  const llmPreparedCount = useMemo(
    () => llmQuestions.filter((q) => q.isPrepared).length,
    [llmQuestions]
  );

  // Timer during live mock question
  useEffect(() => {
    if (mockPhase !== 'running') return;
    const timer = setInterval(() => {
      setQuestionSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [mockPhase, mockIndex]);

  const startRapidMock = (track: MockTrack = selectedTrack) => {
    const dsaPool: MockCard[] = placementQuestions
      .filter((q) => q.topic === 'DSA')
      .map((q) => ({
        key: `dsa_${q.id}`,
        id: q.id,
        source: 'DSA',
        badgeLabel: `DSA · ${q.difficulty}${q.subtopic ? ` · ${q.subtopic}` : ''}`,
        badgeColor: '#A5B4FC',
        badgeBg: '#1E2448',
        question: q.title,
        notes: q.notes,
      }));

    const sqlPool: MockCard[] = placementQuestions
      .filter((q) => q.topic === 'SQL')
      .map((q) => ({
        key: `sql_${q.id}`,
        id: q.id,
        source: 'SQL',
        badgeLabel: `SQL · ${q.difficulty}`,
        badgeColor: '#38BDF8',
        badgeBg: '#0C4A6E',
        question: q.title,
        notes: q.notes,
      }));

    const resumeToCard = (r: (typeof resumeQuestions)[number]): MockCard => ({
      key: `res_${r.id}`,
      id: r.id,
      source: 'Resume',
      badgeLabel: `Resume L${r.levelNum} · ${r.levelTitle}`,
      badgeColor: '#FBBF24',
      badgeBg: '#451A03',
      question: r.question,
      notes: r.answerNotes,
      isPrepared: r.isPrepared,
    });

    const llmToCard = (l: (typeof llmQuestions)[number]): MockCard => ({
      key: `llm_${l.id}`,
      id: l.id,
      source: 'LLM',
      badgeLabel: `LLM · ${l.categoryTitle}`,
      badgeColor: '#2DD4BF',
      badgeBg: '#042F2E',
      question: l.question,
      notes: l.answerNotes,
      isPrepared: l.isPrepared,
    });

    let chosen: MockCard[] = [];
    if (track === 'genai') {
      const pool = llmQuestions.length > 0 ? llmQuestions.map(llmToCard) : resumeQuestions.map(resumeToCard);
      chosen = pickRandom(pool, 5);
    } else if (track === 'balanced') {
      chosen = [
        ...pickRandom(llmQuestions, 2).map(llmToCard),
        ...pickRandom(resumeQuestions, 1).map(resumeToCard),
        ...pickRandom(dsaPool, 1),
        ...pickRandom(sqlPool, 1),
      ];
    } else if (track === 'tech') {
      chosen = [...pickRandom(dsaPool, 3), ...pickRandom(sqlPool, 2)];
    } else {
      const hrPool = resumeQuestions.filter((r) => [1, 2, 12, 15].includes(r.levelNum));
      chosen = pickRandom(hrPool.length > 0 ? hrPool : resumeQuestions, 5).map(resumeToCard);
    }

    setMockCards(chosen);
    setMockIndex(0);
    setMockResults([]);
    setMockNotesOpen(false);
    setQuestionSeconds(0);
    setMockPhase('running');
  };

  const handleMockRate = async (outcome: 'confident' | 'needs_work') => {
    const current = mockCards[mockIndex];
    if (!current) return;

    if (outcome === 'needs_work') {
      if (current.source === 'DSA' || current.source === 'SQL') {
        await toggleRevisit(current.id, true);
      } else if (current.source === 'LLM') {
        await toggleLlmQuestionRevisit(current.id, true);
      } else {
        await toggleResumeQuestionRevisit(current.id, true);
      }
    } else if (current.source === 'Resume' && !current.isPrepared) {
      await toggleResumeQuestionPrepared(current.id, true);
    } else if (current.source === 'LLM' && !current.isPrepared) {
      await toggleLlmQuestionPrepared(current.id, true);
    }

    const updatedResults: MockResultItem[] = [
      ...mockResults,
      { card: current, outcome, secondsSpent: questionSeconds },
    ];
    setMockResults(updatedResults);
    setMockNotesOpen(false);
    setQuestionSeconds(0);

    if (mockIndex + 1 >= mockCards.length) {
      setMockPhase('summary');
    } else {
      setMockIndex((i) => i + 1);
    }
  };

  const currentMockCard = mockCards[mockIndex] ?? null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenTitle}>Quiz &amp; LLM Prep</Text>
          <Text style={styles.subtitle}>
            {quizAnalytics.totalQuizzes} AI quizzes · {llmPreparedCount}/{llmQuestions.length} LLM prepared
          </Text>
        </View>
      </View>

      {/* AI Quiz | LLM Qs | Rapid Mock */}
      <View style={styles.segmentWrap}>
        <View style={styles.segmentBar}>
          <TouchableOpacity
            style={[styles.segmentBtn, segment === 'quiz' && { backgroundColor: accentColor }]}
            onPress={() => setSegment('quiz')}
          >
            <Text style={[styles.segmentText, segment === 'quiz' && styles.segmentTextActive]}>
              AI Quiz
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, segment === 'llm' && { backgroundColor: accentColor }]}
            onPress={() => setSegment('llm')}
          >
            <Text style={[styles.segmentText, segment === 'llm' && styles.segmentTextActive]}>
              LLM Qs ({llmQuestions.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, segment === 'mock' && { backgroundColor: accentColor }]}
            onPress={() => setSegment('mock')}
          >
            <Text style={[styles.segmentText, segment === 'mock' && styles.segmentTextActive]}>
              Rapid Mock
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {segment === 'quiz' ? (
        <QuizView />
      ) : segment === 'llm' ? (
        <LlmPrepView />
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {mockPhase === 'setup' && (
            <View>
              <Text style={styles.sectionLabel}>Choose Mock Interview Track</Text>
              {TRACK_OPTIONS.map((t) => {
                const active = selectedTrack === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[styles.trackCard, active && { borderColor: t.color }]}
                    onPress={() => setSelectedTrack(t.key)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.trackIcon, { backgroundColor: `${t.color}22` }]}>
                      <Ionicons name={t.icon} size={22} color={t.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.trackTitle}>{t.title}</Text>
                      <Text style={styles.trackDesc}>{t.desc}</Text>
                    </View>
                    <Ionicons
                      name={active ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={active ? t.color : theme.colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 14 }]}
                onPress={() => startRapidMock(selectedTrack)}
              >
                <Ionicons name="mic-outline" size={20} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Start 5-Question Mock</Text>
              </TouchableOpacity>
            </View>
          )}

          {mockPhase === 'running' && currentMockCard && (
            <View>
              <View style={styles.mockTopRow}>
                <Text style={styles.deckCounter}>
                  Question {mockIndex + 1} of {mockCards.length}
                </Text>
                <View style={styles.timerPill}>
                  <Ionicons name="time-outline" size={14} color={theme.colors.primaryText} />
                  <Text style={styles.timerText}>{formatClock(questionSeconds)}</Text>
                </View>
              </View>

              {/* Progress Bars */}
              <View style={styles.dotsRow}>
                {mockCards.map((c, idx) => (
                  <View
                    key={c.key}
                    style={[
                      styles.progressDash,
                      idx < mockIndex && { backgroundColor: theme.colors.success },
                      idx === mockIndex && { backgroundColor: theme.colors.primary },
                    ]}
                  />
                ))}
              </View>

              <TouchableOpacity
                style={styles.flashcard}
                activeOpacity={0.88}
                onPress={() => setMockNotesOpen((v) => !v)}
              >
                <View style={[styles.badge, { backgroundColor: currentMockCard.badgeBg }]}>
                  <Text style={[styles.badgeText, { color: currentMockCard.badgeColor }]}>
                    {currentMockCard.badgeLabel}
                  </Text>
                </View>

                <Text style={styles.cardQuestion}>{currentMockCard.question}</Text>

                <Text style={styles.speakHint}>
                  Speak your answer aloud first, then tap to check your talking points.
                </Text>

                <View style={styles.revealDivider} />

                <View style={styles.revealHeader}>
                  <Ionicons
                    name={mockNotesOpen ? 'eye-off-outline' : 'eye-outline'}
                    size={16}
                    color={theme.colors.primaryText}
                  />
                  <Text style={styles.revealLabel}>
                    {mockNotesOpen ? 'Hide Talking Points' : 'Reveal Talking Points'}
                  </Text>
                </View>

                {mockNotesOpen && (
                  <Text style={styles.notesBody}>
                    {currentMockCard.notes.length > 0
                      ? currentMockCard.notes
                      : 'No saved talking points for this question yet.'}
                  </Text>
                )}
              </TouchableOpacity>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.needsWorkBtn}
                  onPress={() => handleMockRate('needs_work')}
                >
                  <Ionicons name="bookmark" size={16} color="#FBBF24" />
                  <Text style={styles.needsWorkText}>Needs Work (Revisit)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confidentBtn}
                  onPress={() => handleMockRate('confident')}
                >
                  <Ionicons name="thumbs-up-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.masterText}>Confident</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.cancelMockBtn}
                onPress={() => setMockPhase('setup')}
              >
                <Text style={styles.cancelMockText}>End Mock Early</Text>
              </TouchableOpacity>
            </View>
          )}

          {mockPhase === 'summary' && (
            <View>
              <View style={styles.summaryCard}>
                <Ionicons name="school" size={40} color={theme.colors.primaryText} />
                <Text style={styles.summaryTitle}>
                  {mockResults.filter((r) => r.outcome === 'confident').length} /{' '}
                  {mockResults.length} Confident
                </Text>
                <Text style={styles.summarySub}>
                  Total time:{' '}
                  {formatClock(
                    mockResults.reduce((acc, r) => acc + r.secondsSpent, 0)
                  )}{' '}
                  · Any &quot;Needs Work&quot; items were flagged for Revisit.
                </Text>
              </View>

              {mockResults.map((res, idx) => (
                <View key={`${res.card.key}_${idx}`} style={styles.resultRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.resultMeta}>
                      {res.card.badgeLabel} · {formatClock(res.secondsSpent)}
                    </Text>
                    <Text style={styles.resultQuestion} numberOfLines={2}>
                      {res.card.question}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.resultPill,
                      {
                        backgroundColor:
                          res.outcome === 'confident' ? '#064E3B' : '#451A03',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.resultPillText,
                        {
                          color:
                            res.outcome === 'confident' ? '#34D399' : '#FBBF24',
                        },
                      ]}
                    >
                      {res.outcome === 'confident' ? 'Confident' : 'Revisit'}
                    </Text>
                  </View>
                </View>
              ))}

              <View style={[styles.actionsRow, { marginTop: 14 }]}>
                <TouchableOpacity
                  style={styles.keepBtn}
                  onPress={() => setMockPhase('setup')}
                >
                  <Text style={styles.keepText}>Change Track</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.masterBtn}
                  onPress={() => startRapidMock(selectedTrack)}
                >
                  <Ionicons name="refresh" size={17} color="#FFFFFF" />
                  <Text style={styles.masterText}>New 5-Q Mock</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  segmentWrap: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  segmentBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingTop: 4,
    paddingBottom: 36,
  },
  deckCounter: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  flashcard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 18,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  cardQuestion: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 25,
  },
  speakHint: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 8,
  },
  revealDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 14,
  },
  revealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  revealLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  notesBody: {
    fontSize: 13.5,
    color: '#34D399',
    lineHeight: 20,
    marginTop: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  keepBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
  },
  keepText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  masterBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: theme.colors.success,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
  },
  masterText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  trackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 14,
    marginBottom: 10,
  },
  trackIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  trackDesc: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: theme.radius.md,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  mockTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  timerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
    fontVariant: ['tabular-nums'],
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  progressDash: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: theme.colors.surfaceAlt,
  },
  needsWorkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#451A03',
    borderWidth: 1,
    borderColor: '#D97706',
    paddingVertical: 13,
    borderRadius: theme.radius.md,
    marginTop: 12,
  },
  needsWorkText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FBBF24',
  },
  confidentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.success,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
    marginTop: 12,
  },
  cancelMockBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 6,
  },
  cancelMockText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  summaryCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  summarySub: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 8,
  },
  resultMeta: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginBottom: 2,
  },
  resultQuestion: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  resultPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  resultPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
