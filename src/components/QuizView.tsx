import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import {
  QuestionDifficulty,
  QuizAnswerRecord,
  QuizAttempt,
  QuizQuestionFormat,
  QuizQuestionItem,
} from '../types/models';
import { theme } from '../theme/tokens';
import {
  generateQuizWithGroq,
  gradeWrittenAnswerWithGroq,
  GROQ_MODELS,
  testGroqConnection,
} from '../services/groqService';
import { CircularRing } from './CircularRing';
import { EmptyState } from './EmptyState';

type QuizSubTab = 'build' | 'analytics' | 'mistakes';
type CountPreset = 'auto' | 10 | 20 | 30;
type TimePreset = null | 10 | 20 | 30 | 45;

const SUBJECT_OPTIONS = [
  'All',
  'Software Engineering',
  'DSA',
  'SQL',
  'Aptitude',
  'LLM / GenAI',
  'CS Fundamentals',
];

const COUNT_OPTIONS: Array<{ value: CountPreset; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 10, label: '10 Q' },
  { value: 20, label: '20 Q' },
  { value: 30, label: '30 Q' },
];

const TIME_OPTIONS: Array<{ value: TimePreset; label: string }> = [
  { value: null, label: 'No limit' },
  { value: 10, label: '10 min' },
  { value: 20, label: '20 min' },
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
];

function formatClock(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const QuizView: React.FC = () => {
  const {
    accentColor,
    groqApiKey,
    groqModel,
    quizAttempts,
    quizAnalytics,
    updateGroqConfig,
    saveNewQuizAttempt,
    removeQuizAttempt,
  } = usePrepTick();

  const [subTab, setSubTab] = useState<QuizSubTab>('build');

  // --- Builder State (matching ClutchPrep Build a quiz UI) ---
  const [subject, setSubject] = useState<string>('Software Engineering');
  const [subtopic, setSubtopic] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedNotes, setUploadedNotes] = useState<string>('');
  const [countPreset, setCountPreset] = useState<CountPreset>(10);
  const [format, setFormat] = useState<QuizQuestionFormat>('mcq');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | 'Mixed'>('Mixed');
  const [checkAsYouGo, setCheckAsYouGo] = useState(true);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<TimePreset>(20);
  const [isGenerating, setIsGenerating] = useState(false);

  // --- Modals for Groq Key & Upload/Notes ---
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [draftApiKey, setDraftApiKey] = useState(groqApiKey);
  const [draftModel, setDraftModel] = useState(groqModel);
  const [testingKey, setTestingKey] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [timeModalOpen, setTimeModalOpen] = useState(false);

  // --- Active Quiz Runner State ---
  const [phase, setPhase] = useState<'idle' | 'running' | 'summary'>('idle');
  const [activeTitle, setActiveTitle] = useState('');
  const [activeSubject, setActiveSubject] = useState('');
  const [activeSubtopic, setActiveSubtopic] = useState('');
  const [activeFormat, setActiveFormat] = useState<QuizQuestionFormat>('mcq');
  const [activeCheckAsGo, setActiveCheckAsGo] = useState(true);
  const [activeTimeLimitSecs, setActiveTimeLimitSecs] = useState<number | null>(null);
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [writtenDraft, setWrittenDraft] = useState('');
  const [revealedFeedback, setRevealedFeedback] = useState<QuizAnswerRecord | null>(null);
  const [answersMap, setAnswersMap] = useState<Record<string, QuizAnswerRecord>>({});
  const [isGrading, setIsGrading] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<QuizAttempt | null>(null);

  // Keep draft key synced
  useEffect(() => {
    setDraftApiKey(groqApiKey);
    setDraftModel(groqModel);
  }, [groqApiKey, groqModel]);

  // Quiz Timer
  useEffect(() => {
    if (phase !== 'running') return;
    const timer = setInterval(() => {
      setElapsedSecs((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Auto-submit on time limit expiry
  useEffect(() => {
    if (
      phase === 'running' &&
      activeTimeLimitSecs !== null &&
      elapsedSecs >= activeTimeLimitSecs
    ) {
      void finalizeQuiz(answersMap);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsedSecs, activeTimeLimitSecs, phase]);

  const currentQuestion = questions[qIndex] ?? null;

  const handlePickNotesFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['text/*', 'application/json', '*/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const text = await new File(asset.uri).text();
      setUploadedFileName(asset.name);
      setUploadedNotes(text.slice(0, 6000));
    } catch (err) {
      Alert.alert(
        'Upload failed',
        err instanceof Error ? err.message : 'Unable to read text from that file.'
      );
    }
  };

  const handleSaveGroqKey = async () => {
    await updateGroqConfig({ apiKey: draftApiKey, model: draftModel });
    setKeyModalOpen(false);
  };

  const handleTestGroqKey = async () => {
    setTestingKey(true);
    try {
      await testGroqConnection(draftApiKey, draftModel);
      await updateGroqConfig({ apiKey: draftApiKey, model: draftModel });
      Alert.alert('Groq Connected!', 'Your API key works cleanly.');
    } catch (err) {
      Alert.alert(
        'Connection Failed',
        err instanceof Error ? err.message : 'Could not reach Groq.'
      );
    } finally {
      setTestingKey(false);
    }
  };

  const startQuizSession = (opts: {
    title: string;
    quizSubject: string;
    quizSubtopic: string;
    quizFormat: QuizQuestionFormat;
    quizQuestions: QuizQuestionItem[];
    useCheckAsGo: boolean;
    limitMinutes: TimePreset;
  }) => {
    setActiveTitle(opts.title);
    setActiveSubject(opts.quizSubject);
    setActiveSubtopic(opts.quizSubtopic);
    setActiveFormat(opts.quizFormat);
    setQuestions(opts.quizQuestions);
    setActiveCheckAsGo(opts.useCheckAsGo);
    setActiveTimeLimitSecs(opts.limitMinutes ? opts.limitMinutes * 60 : null);
    setQIndex(0);
    setElapsedSecs(0);
    setSelectedIdx(null);
    setWrittenDraft('');
    setRevealedFeedback(null);
    setAnswersMap({});
    setLastAttempt(null);
    setPhase('running');
  };

  const handleStartGenerate = async () => {
    if (!groqApiKey.trim()) {
      setDraftApiKey('');
      setKeyModalOpen(true);
      return;
    }

    const effectiveCount = countPreset === 'auto' ? 8 : countPreset;
    setIsGenerating(true);
    try {
      const result = await generateQuizWithGroq({
        apiKey: groqApiKey,
        model: groqModel,
        subject: subject === 'All' ? 'Full-Stack, DSA, SQL, Aptitude & LLM Engineering' : subject,
        subtopic,
        uploadedNotes,
        count: effectiveCount,
        format,
        difficulty,
      });

      startQuizSession({
        title: result.title,
        quizSubject: subject,
        quizSubtopic: subtopic || uploadedFileName,
        quizFormat: format,
        quizQuestions: result.questions,
        useCheckAsGo: checkAsYouGo,
        limitMinutes: timeLimitMinutes,
      });
    } catch (err) {
      Alert.alert(
        'Quiz Generation Failed',
        err instanceof Error ? err.message : 'Unable to generate quiz.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const evaluateCurrentAnswer = async (): Promise<QuizAnswerRecord | null> => {
    if (!currentQuestion) return null;

    if (currentQuestion.format === 'mcq') {
      if (selectedIdx === null) {
        Alert.alert('Select an option', 'Tap one of the choices before continuing.');
        return null;
      }
      return {
        questionId: currentQuestion.id,
        selectedIndex: selectedIdx,
        isCorrect: selectedIdx === currentQuestion.correctIndex,
      };
    }

    if (!writtenDraft.trim()) {
      Alert.alert('Enter an answer', 'Write a short answer before continuing.');
      return null;
    }

    setIsGrading(true);
    try {
      const graded = await gradeWrittenAnswerWithGroq({
        apiKey: groqApiKey,
        model: groqModel,
        question: currentQuestion.question,
        idealAnswer: currentQuestion.idealAnswer,
        userAnswer: writtenDraft,
      });
      return {
        questionId: currentQuestion.id,
        writtenAnswer: writtenDraft.trim(),
        isCorrect: graded.isCorrect,
        aiFeedback: graded.feedback,
      };
    } finally {
      setIsGrading(false);
    }
  };

  const finalizeQuiz = async (finalMap: Record<string, QuizAnswerRecord>) => {
    const records: QuizAnswerRecord[] = questions.map(
      (q) =>
        finalMap[q.id] ?? {
          questionId: q.id,
          selectedIndex: null,
          writtenAnswer: '',
          isCorrect: false,
        }
    );
    const correctCount = records.filter((r) => r.isCorrect).length;
    const totalCount = questions.length;
    const scorePct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

    const id = await saveNewQuizAttempt({
      title: activeTitle,
      subject: activeSubject,
      subtopic: activeSubtopic,
      format: activeFormat,
      questionCount: totalCount,
      correctCount,
      totalCount,
      checkAsYouGo: activeCheckAsGo,
      timeLimitSeconds: activeTimeLimitSecs,
      elapsedSeconds: elapsedSecs,
      questions,
      answers: records,
    });

    setLastAttempt({
      id,
      title: activeTitle,
      subject: activeSubject,
      subtopic: activeSubtopic,
      format: activeFormat,
      questionCount: totalCount,
      correctCount,
      totalCount,
      scorePct,
      checkAsYouGo: activeCheckAsGo,
      timeLimitSeconds: activeTimeLimitSecs,
      elapsedSeconds: elapsedSecs,
      questions,
      answers: records,
      createdAt: new Date().toISOString(),
    });
    setPhase('summary');
  };

  const handleCheckOrAdvance = async () => {
    if (!currentQuestion) return;

    // If Check-as-you-go already revealed feedback, move to next question or finish
    if (revealedFeedback) {
      const updatedMap = { ...answersMap, [currentQuestion.id]: revealedFeedback };
      setAnswersMap(updatedMap);
      setRevealedFeedback(null);
      setSelectedIdx(null);
      setWrittenDraft('');

      if (qIndex + 1 >= questions.length) {
        await finalizeQuiz(updatedMap);
      } else {
        setQIndex((i) => i + 1);
      }
      return;
    }

    const record = await evaluateCurrentAnswer();
    if (!record) return;

    if (activeCheckAsGo) {
      setRevealedFeedback(record);
      return;
    }

    const updatedMap = { ...answersMap, [currentQuestion.id]: record };
    setAnswersMap(updatedMap);
    setSelectedIdx(null);
    setWrittenDraft('');

    if (qIndex + 1 >= questions.length) {
      await finalizeQuiz(updatedMap);
    } else {
      setQIndex((i) => i + 1);
    }
  };

  const handleQuizMistakes = () => {
    if (quizAnalytics.mistakes.length === 0) return;
    const uniqueMap = new Map<string, QuizQuestionItem>();
    for (const m of quizAnalytics.mistakes) {
      if (!uniqueMap.has(m.question.question)) {
        uniqueMap.set(m.question.question, m.question);
      }
    }
    const pool = Array.from(uniqueMap.values()).slice(0, 15);
    const hasWritten = pool.some((q) => q.format === 'written');
    startQuizSession({
      title: `Mistakes Review (${pool.length} Qs)`,
      quizSubject: 'Mistakes',
      quizSubtopic: 'Previous Weak Questions',
      quizFormat: hasWritten ? 'written' : 'mcq',
      quizQuestions: pool,
      useCheckAsGo: true,
      limitMinutes: null,
    });
  };

  const remainingCountdown = useMemo(() => {
    if (activeTimeLimitSecs === null) return elapsedSecs;
    return Math.max(0, activeTimeLimitSecs - elapsedSecs);
  }, [activeTimeLimitSecs, elapsedSecs]);

  // --- LIVE QUIZ RUNNER SCREEN ---
  if (phase === 'running' && currentQuestion) {
    const progressPct = Math.round(((qIndex + 1) / questions.length) * 100);
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.runnerContent}>
        {/* Top Bar */}
        <View style={styles.runnerTopRow}>
          <TouchableOpacity
            onPress={() =>
              Alert.alert('Exit Quiz?', 'Current quiz progress will not be saved.', [
                { text: 'Resume', style: 'cancel' },
                { text: 'Exit', style: 'destructive', onPress: () => setPhase('idle') },
              ])
            }
          >
            <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
          </TouchableOpacity>

          <Text style={styles.runnerCounter}>
            {qIndex + 1} / {questions.length}
          </Text>

          <View
            style={[
              styles.timerPill,
              activeTimeLimitSecs !== null &&
                remainingCountdown <= 60 && { backgroundColor: theme.colors.dangerSoft },
            ]}
          >
            <Ionicons
              name="time-outline"
              size={14}
              color={
                activeTimeLimitSecs !== null && remainingCountdown <= 60
                  ? theme.colors.danger
                  : accentColor
              }
            />
            <Text
              style={[
                styles.timerText,
                {
                  color:
                    activeTimeLimitSecs !== null && remainingCountdown <= 60
                      ? theme.colors.danger
                      : theme.colors.textPrimary,
                },
              ]}
            >
              {formatClock(remainingCountdown)}
            </Text>
          </View>
        </View>

        <View style={styles.runnerProgressTrack}>
          <View
            style={[
              styles.runnerProgressFill,
              { width: `${progressPct}%`, backgroundColor: accentColor },
            ]}
          />
        </View>

        {/* Question Card */}
        <View style={styles.questionCard}>
          <View style={styles.qMetaRow}>
            <View style={styles.topicPill}>
              <Text style={styles.topicPillText}>{currentQuestion.topic}</Text>
            </View>
            <Text style={styles.diffTag}>{currentQuestion.difficulty}</Text>
          </View>

          <Text style={styles.questionTitle}>{currentQuestion.question}</Text>

          {currentQuestion.format === 'mcq' && currentQuestion.options ? (
            <View style={styles.optionsList}>
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selectedIdx === idx;
                const isCorrectOpt = idx === currentQuestion.correctIndex;
                let borderColor = theme.colors.border;
                let bg = theme.colors.background;

                if (revealedFeedback) {
                  if (isCorrectOpt) {
                    borderColor = theme.colors.success;
                    bg = '#064E3B55';
                  } else if (isSelected && !isCorrectOpt) {
                    borderColor = theme.colors.danger;
                    bg = '#450A0A66';
                  }
                } else if (isSelected) {
                  borderColor = accentColor;
                  bg = `${accentColor}22`;
                }

                return (
                  <TouchableOpacity
                    key={`${currentQuestion.id}_opt_${idx}`}
                    style={[styles.optionBtn, { borderColor, backgroundColor: bg }]}
                    disabled={Boolean(revealedFeedback)}
                    onPress={() => setSelectedIdx(idx)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.optionLetter,
                        isSelected && !revealedFeedback && { backgroundColor: accentColor },
                        revealedFeedback && isCorrectOpt && { backgroundColor: theme.colors.success },
                        revealedFeedback &&
                          isSelected &&
                          !isCorrectOpt && { backgroundColor: theme.colors.danger },
                      ]}
                    >
                      <Text style={styles.optionLetterText}>
                        {String.fromCharCode(65 + idx)}
                      </Text>
                    </View>
                    <Text style={styles.optionText}>{opt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <TextInput
              style={styles.writtenInput}
              placeholder="Type your interview answer here..."
              placeholderTextColor={theme.colors.textMuted}
              multiline
              textAlignVertical="top"
              editable={!revealedFeedback}
              value={writtenDraft}
              onChangeText={setWrittenDraft}
            />
          )}

          {revealedFeedback && (
            <View
              style={[
                styles.feedbackBox,
                {
                  borderColor: revealedFeedback.isCorrect
                    ? theme.colors.success
                    : theme.colors.danger,
                  backgroundColor: revealedFeedback.isCorrect ? '#064E3B44' : '#450A0A44',
                },
              ]}
            >
              <View style={styles.feedbackHead}>
                <Ionicons
                  name={revealedFeedback.isCorrect ? 'checkmark-circle' : 'close-circle'}
                  size={18}
                  color={
                    revealedFeedback.isCorrect ? theme.colors.success : theme.colors.danger
                  }
                />
                <Text
                  style={[
                    styles.feedbackTitle,
                    {
                      color: revealedFeedback.isCorrect
                        ? '#34D399'
                        : theme.colors.danger,
                    },
                  ]}
                >
                  {revealedFeedback.isCorrect ? 'Correct!' : 'Incorrect'}
                </Text>
              </View>
              {revealedFeedback.aiFeedback && (
                <Text style={styles.feedbackBody}>{revealedFeedback.aiFeedback}</Text>
              )}
              {currentQuestion.format === 'written' && (
                <Text style={styles.idealAnswerText}>
                  Ideal: {currentQuestion.idealAnswer}
                </Text>
              )}
              {currentQuestion.explanation.length > 0 && (
                <Text style={styles.explanationText}>{currentQuestion.explanation}</Text>
              )}
            </View>
          )}
        </View>

        <TouchableOpacity
          style={[styles.primaryActionBtn, { backgroundColor: accentColor }]}
          onPress={handleCheckOrAdvance}
          disabled={isGrading}
        >
          {isGrading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryActionText}>
              {revealedFeedback
                ? qIndex + 1 >= questions.length
                  ? 'Finish Quiz'
                  : 'Next Question →'
                : activeCheckAsGo
                  ? 'Check Answer'
                  : qIndex + 1 >= questions.length
                    ? 'Submit Quiz'
                    : 'Next Question →'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // --- SUMMARY SCREEN ---
  if (phase === 'summary' && lastAttempt) {
    const ansLookup = new Map(lastAttempt.answers.map((a) => [a.questionId, a]));
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.runnerContent}>
        <View style={styles.summaryHero}>
          <CircularRing
            progress={lastAttempt.scorePct / 100}
            size={92}
            strokeWidth={9}
            color={lastAttempt.scorePct >= 70 ? theme.colors.success : accentColor}
            centerLabel={`${lastAttempt.scorePct}%`}
            centerSub="score"
          />
          <Text style={styles.summaryTitle}>{lastAttempt.title}</Text>
          <Text style={styles.summarySub}>
            {lastAttempt.correctCount} / {lastAttempt.totalCount} correct ·{' '}
            {formatClock(lastAttempt.elapsedSeconds)}
          </Text>
        </View>

        <View style={styles.summaryBtns}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => {
              setPhase('idle');
              setSubTab('analytics');
            }}
          >
            <Ionicons name="bar-chart-outline" size={16} color={theme.colors.textPrimary} />
            <Text style={styles.secondaryBtnText}>Analytics</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.secondaryBtn, { backgroundColor: accentColor, borderColor: accentColor }]}
            onPress={() => setPhase('idle')}
          >
            <Ionicons name="sparkles-outline" size={16} color="#FFFFFF" />
            <Text style={[styles.secondaryBtnText, { color: '#FFFFFF' }]}>New Quiz</Text>
          </TouchableOpacity>
        </View>

        {lastAttempt.questions.map((q, idx) => {
          const rec = ansLookup.get(q.id);
          const ok = rec?.isCorrect ?? false;
          return (
            <View key={q.id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewNum}>Q{idx + 1} · {q.topic}</Text>
                <View
                  style={[
                    styles.reviewBadge,
                    { backgroundColor: ok ? '#064E3B' : '#450A0A' },
                  ]}
                >
                  <Text
                    style={[
                      styles.reviewBadgeText,
                      { color: ok ? '#34D399' : theme.colors.danger },
                    ]}
                  >
                    {ok ? 'Correct' : 'Wrong'}
                  </Text>
                </View>
              </View>
              <Text style={styles.reviewQuestion}>{q.question}</Text>
              <Text style={styles.idealAnswerText}>Answer: {q.idealAnswer}</Text>
              {q.explanation.length > 0 && (
                <Text style={styles.explanationText}>{q.explanation}</Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    );
  }

  // --- MAIN QUIZ VIEW (Build Quiz | Analytics | Mistakes) ---
  return (
    <View style={styles.container}>
      {/* Sub-navigation */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.subNavRow}
      >
        {(
          [
            { key: 'build', label: 'Build Quiz', icon: 'create-outline' },
            {
              key: 'analytics',
              label: `Analytics (${quizAnalytics.totalQuizzes})`,
              icon: 'bar-chart-outline',
            },
            {
              key: 'mistakes',
              label: `Mistakes (${quizAnalytics.mistakes.length})`,
              icon: 'alert-circle-outline',
            },
          ] as Array<{ key: QuizSubTab; label: string; icon: keyof typeof Ionicons.glyphMap }>
        ).map((tab) => {
          const active = subTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.subNavPill,
                active && { backgroundColor: `${accentColor}22`, borderColor: accentColor },
              ]}
              onPress={() => setSubTab(tab.key)}
            >
              <Ionicons
                name={tab.icon}
                size={14}
                color={active ? accentColor : theme.colors.textSecondary}
              />
              <Text
                style={[
                  styles.subNavText,
                  active && { color: accentColor, fontWeight: '700' },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={styles.keyPill}
          onPress={() => setKeyModalOpen(true)}
        >
          <Ionicons
            name={groqApiKey ? 'checkmark-circle' : 'key-outline'}
            size={14}
            color={groqApiKey ? '#34D399' : '#FBBF24'}
          />
          <Text style={styles.keyPillText}>
            {groqApiKey ? 'Groq Ready' : 'Set Groq Key'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {subTab === 'build' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* Top Plan / Key Status Banner (matching ClutchPrep banner) */}
          <TouchableOpacity
            style={styles.statusBanner}
            onPress={() => setKeyModalOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.statusBannerText}>
              {groqApiKey
                ? `Groq AI connected · Model: ${groqModel} · Unlimited free-tier quizzes`
                : 'Tap here to add your Groq API key to generate AI quizzes'}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} />
          </TouchableOpacity>

          {/* Build a quiz Card (ClutchPrep-inspired layout) */}
          <View style={styles.builderCard}>
            <Text style={styles.builderHeading}>Build a quiz</Text>

            {/* Subject Pills */}
            <View style={styles.centerWrap}>
              {SUBJECT_OPTIONS.map((subj) => {
                const active = subject === subj;
                return (
                  <TouchableOpacity
                    key={subj}
                    style={[styles.subjectChip, active && styles.subjectChipActive]}
                    onPress={() => setSubject(subj)}
                  >
                    <Text
                      style={[
                        styles.subjectChipText,
                        active && styles.subjectChipTextActive,
                      ]}
                    >
                      {subj}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Subtopic + Upload Row (like W1 | Upload) */}
            <View style={styles.subtopicRow}>
              <TextInput
                style={styles.subtopicInput}
                placeholder="Topic / focus (e.g. RAG, Trees)"
                placeholderTextColor={theme.colors.textMuted}
                value={subtopic}
                onChangeText={setSubtopic}
              />
              <TouchableOpacity
                style={[
                  styles.uploadPill,
                  uploadedNotes.length > 0 && { borderColor: '#34D399' },
                ]}
                onPress={() => setUploadModalOpen(true)}
              >
                <Ionicons
                  name="cloud-upload-outline"
                  size={15}
                  color={uploadedNotes.length > 0 ? '#34D399' : theme.colors.textSecondary}
                />
                <Text
                  style={[
                    styles.uploadText,
                    uploadedNotes.length > 0 && { color: '#34D399' },
                  ]}
                  numberOfLines={1}
                >
                  {uploadedFileName || (uploadedNotes ? 'Notes Added' : 'Upload')}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Question Count + Format Groups */}
            <View style={styles.groupsRow}>
              <View style={styles.pillGroup}>
                {COUNT_OPTIONS.map((c) => {
                  const active = countPreset === c.value;
                  return (
                    <TouchableOpacity
                      key={String(c.value)}
                      style={[styles.groupItem, active && styles.groupItemActive]}
                      onPress={() => setCountPreset(c.value)}
                    >
                      <Text
                        style={[
                          styles.groupItemText,
                          active && styles.groupItemTextActive,
                        ]}
                      >
                        {c.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.pillGroup}>
                {(
                  [
                    { value: 'mcq', label: 'MCQ' },
                    { value: 'written', label: 'Written' },
                  ] as Array<{ value: QuizQuestionFormat; label: string }>
                ).map((fmt) => {
                  const active = format === fmt.value;
                  return (
                    <TouchableOpacity
                      key={fmt.value}
                      style={[styles.groupItem, active && styles.groupItemActive]}
                      onPress={() => setFormat(fmt.value)}
                    >
                      <Text
                        style={[
                          styles.groupItemText,
                          active && styles.groupItemTextActive,
                        ]}
                      >
                        {fmt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Difficulty Row */}
            <View style={styles.pillGroup}>
              {(['Mixed', 'Easy', 'Medium', 'Hard'] as const).map((d) => {
                const active = difficulty === d;
                return (
                  <TouchableOpacity
                    key={d}
                    style={[styles.groupItem, active && styles.groupItemActive]}
                    onPress={() => setDifficulty(d)}
                  >
                    <Text
                      style={[
                        styles.groupItemText,
                        active && styles.groupItemTextActive,
                      ]}
                    >
                      {d}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Check as I go + Time limit */}
            <View style={styles.settingsRows}>
              <View style={styles.settingLine}>
                <Text style={styles.settingLineLabel}>Check as I go</Text>
                <Switch
                  value={checkAsYouGo}
                  onValueChange={setCheckAsYouGo}
                  trackColor={{ false: '#334155', true: '#F8FAFC' }}
                  thumbColor={checkAsYouGo ? '#0B1120' : '#94A3B8'}
                />
              </View>

              <View style={styles.settingLine}>
                <Text style={styles.settingLineLabel}>Time limit</Text>
                <TouchableOpacity
                  style={styles.timeSelectPill}
                  onPress={() => setTimeModalOpen(true)}
                >
                  <Ionicons name="time-outline" size={14} color={theme.colors.textSecondary} />
                  <Text style={styles.timeSelectText}>
                    {timeLimitMinutes ? `${timeLimitMinutes} min` : 'No limit'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Start Button (ClutchPrep gold style) */}
            <TouchableOpacity
              style={[styles.startQuizBtn, isGenerating && { opacity: 0.7 }]}
              onPress={handleStartGenerate}
              disabled={isGenerating}
              activeOpacity={0.85}
            >
              {isGenerating ? (
                <>
                  <ActivityIndicator size="small" color="#0B1120" />
                  <Text style={styles.startQuizText}>Generating via Groq...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="play-outline" size={18} color="#0B1120" />
                  <Text style={styles.startQuizText}>Start</Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={styles.builderCaption}>
              Pick what it covers · Powered by Groq
            </Text>
          </View>
        </ScrollView>
      )}

      {subTab === 'analytics' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* 4 KPI Cards */}
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: accentColor }]}>
                {quizAnalytics.totalQuizzes}
              </Text>
              <Text style={styles.kpiLabel}>Quizzes Taken</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#34D399' }]}>
                {quizAnalytics.overallAccuracyPct}%
              </Text>
              <Text style={styles.kpiLabel}>Overall Accuracy</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#FBBF24' }]}>
                {quizAnalytics.bestScorePct}%
              </Text>
              <Text style={styles.kpiLabel}>Best Score</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#38BDF8' }]}>
                {quizAnalytics.avgSecondsPerQuestion}s
              </Text>
              <Text style={styles.kpiLabel}>Avg / Question</Text>
            </View>
          </View>

          {quizAnalytics.weakestSubject && quizAnalytics.totalQuizzes > 0 && (
            <View style={styles.weakBanner}>
              <Ionicons name="bulb-outline" size={18} color="#FBBF24" />
              <Text style={styles.weakText}>
                Focus next on <Text style={styles.bold}>{quizAnalytics.weakestSubject.subject}</Text> (
                {quizAnalytics.weakestSubject.accuracyPct}% accuracy)
              </Text>
            </View>
          )}

          {/* Subject Accuracy Breakdown */}
          {quizAnalytics.subjectStats.length > 0 && (
            <View style={styles.analyticsCard}>
              <Text style={styles.cardHeading}>Accuracy by Topic</Text>
              {quizAnalytics.subjectStats.map((s) => (
                <View key={s.subject} style={styles.topicBarRow}>
                  <View style={styles.topicBarTop}>
                    <Text style={styles.topicBarName}>{s.subject}</Text>
                    <Text style={styles.topicBarVal}>
                      {s.correct}/{s.total} ({s.accuracyPct}%)
                    </Text>
                  </View>
                  <View style={styles.topicBarTrack}>
                    <View
                      style={[
                        styles.topicBarFill,
                        {
                          width: `${Math.max(4, s.accuracyPct)}%`,
                          backgroundColor:
                            s.accuracyPct >= 75
                              ? theme.colors.success
                              : s.accuracyPct >= 50
                                ? '#FBBF24'
                                : theme.colors.danger,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Recent Quiz Attempts */}
          <Text style={styles.sectionLabel}>
            Recent Quiz History ({quizAttempts.length})
          </Text>

          {quizAttempts.length === 0 ? (
            <EmptyState
              icon="bar-chart-outline"
              title="No quizzes taken yet"
              subtitle="Generate your first Groq AI quiz in Build Quiz to unlock accuracy analytics."
            />
          ) : (
            quizAttempts.map((att) => (
              <View key={att.id} style={styles.attemptCard}>
                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => {
                    setLastAttempt(att);
                    setPhase('summary');
                  }}
                >
                  <Text style={styles.attemptTitle}>{att.title}</Text>
                  <Text style={styles.attemptMeta}>
                    {att.subject} · {att.format.toUpperCase()} · {att.correctCount}/{att.totalCount}{' '}
                    ({att.scorePct}%) · {formatClock(att.elapsedSeconds)}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.retakeBtn}
                  onPress={() =>
                    startQuizSession({
                      title: `${att.title} (Retake)`,
                      quizSubject: att.subject,
                      quizSubtopic: att.subtopic,
                      quizFormat: att.format,
                      quizQuestions: att.questions,
                      useCheckAsGo: true,
                      limitMinutes: att.timeLimitSeconds
                        ? (Math.round(att.timeLimitSeconds / 60) as TimePreset)
                        : null,
                    })
                  }
                >
                  <Ionicons name="refresh" size={16} color={accentColor} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert('Delete Attempt', 'Remove this quiz from analytics?', [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: () => removeQuizAttempt(att.id),
                      },
                    ])
                  }
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {subTab === 'mistakes' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {quizAnalytics.mistakes.length > 0 && (
            <TouchableOpacity
              style={[styles.primaryActionBtn, { backgroundColor: accentColor, marginBottom: 14 }]}
              onPress={handleQuizMistakes}
            >
              <Ionicons name="refresh-circle-outline" size={19} color="#FFFFFF" />
              <Text style={styles.primaryActionText}>
                Retry Wrong Questions ({Math.min(15, quizAnalytics.mistakes.length)})
              </Text>
            </TouchableOpacity>
          )}

          {quizAnalytics.mistakes.length === 0 ? (
            <EmptyState
              icon="checkmark-done-circle-outline"
              title="No mistakes yet"
              subtitle="Questions you miss in AI quizzes appear here for focused review."
            />
          ) : (
            quizAnalytics.mistakes.map((m) => (
              <View key={m.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewNum}>
                    {m.subject} · {m.question.topic}
                  </Text>
                  <Text style={styles.diffTag}>{m.question.difficulty}</Text>
                </View>
                <Text style={styles.reviewQuestion}>{m.question.question}</Text>
                <Text style={styles.idealAnswerText}>
                  Correct Answer: {m.question.idealAnswer}
                </Text>
                {m.question.explanation.length > 0 && (
                  <Text style={styles.explanationText}>{m.question.explanation}</Text>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* Groq API Key Modal */}
      <Modal
        visible={keyModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setKeyModalOpen(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setKeyModalOpen(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Groq AI Setup</Text>
            <TouchableOpacity onPress={handleSaveGroqKey}>
              <Text style={[styles.saveText, { color: accentColor }]}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalInfo}>
              Enter your free Groq API key from console.groq.com. It stays stored offline on your device inside PrepTick SQLite.
            </Text>

            <Text style={styles.fieldLabel}>Groq API Key</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="gsk_..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftApiKey}
              onChangeText={setDraftApiKey}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.fieldLabel}>Model</Text>
            {GROQ_MODELS.map((m) => {
              const active = draftModel === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.modelOption,
                    active && { borderColor: accentColor, backgroundColor: `${accentColor}22` },
                  ]}
                  onPress={() => setDraftModel(m.id)}
                >
                  <Text style={styles.modelText}>{m.label}</Text>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={active ? accentColor : theme.colors.textMuted}
                  />
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 16 }]}
              onPress={handleTestGroqKey}
              disabled={testingKey || !draftApiKey.trim()}
            >
              {testingKey ? (
                <ActivityIndicator size="small" color={accentColor} />
              ) : (
                <Ionicons name="flash-outline" size={16} color={accentColor} />
              )}
              <Text style={[styles.secondaryBtnText, { color: accentColor }]}>
                Test &amp; Save Groq Key
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Upload / Paste Study Notes Modal */}
      <Modal
        visible={uploadModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setUploadModalOpen(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                setUploadedFileName('');
                setUploadedNotes('');
                setUploadModalOpen(false);
              }}
            >
              <Text style={styles.cancelText}>Clear</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Upload Study Notes</Text>
            <TouchableOpacity onPress={() => setUploadModalOpen(false)}>
              <Text style={[styles.saveText, { color: accentColor }]}>Done</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <TouchableOpacity style={styles.pickFileBtn} onPress={handlePickNotesFile}>
              <Ionicons name="document-text-outline" size={18} color={accentColor} />
              <Text style={[styles.pickFileText, { color: accentColor }]}>
                Pick .txt / .md Syllabus File
              </Text>
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>Or Paste Notes / Syllabus Here</Text>
            <TextInput
              style={styles.notesArea}
              placeholder="Paste lecture notes, resume points, or syllabus topics to generate targeted questions..."
              placeholderTextColor={theme.colors.textMuted}
              multiline
              textAlignVertical="top"
              value={uploadedNotes}
              onChangeText={setUploadedNotes}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Time Limit Picker Modal */}
      <Modal
        visible={timeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTimeModalOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheetCard}>
            <Text style={styles.sheetTitle}>Select Time Limit</Text>
            {TIME_OPTIONS.map((t) => {
              const active = timeLimitMinutes === t.value;
              return (
                <TouchableOpacity
                  key={String(t.value)}
                  style={[styles.sheetRow, active && { backgroundColor: `${accentColor}22` }]}
                  onPress={() => {
                    setTimeLimitMinutes(t.value);
                    setTimeModalOpen(false);
                  }}
                >
                  <Text style={styles.sheetRowText}>{t.label}</Text>
                  {active && <Ionicons name="checkmark" size={18} color={accentColor} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  subNavRow: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 10,
    alignItems: 'center',
  },
  subNavPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  subNavText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  keyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  keyPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingTop: 2,
    paddingBottom: 36,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 8,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  builderCard: {
    backgroundColor: '#0A0F1C',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 18,
    alignItems: 'center',
    gap: 14,
  },
  builderHeading: {
    fontSize: 23,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  centerWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  subjectChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  subjectChipActive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#F8FAFC',
  },
  subjectChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  subjectChipTextActive: {
    color: '#0B1120',
  },
  subtopicRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    alignItems: 'center',
  },
  subtopicInput: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13,
    color: theme.colors.textPrimary,
  },
  uploadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 120,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  uploadText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  groupsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  pillGroup: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 3,
    gap: 2,
  },
  groupItem: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  groupItemActive: {
    backgroundColor: theme.colors.surfaceAlt,
  },
  groupItemText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  groupItemTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  settingsRows: {
    width: '100%',
    gap: 10,
    paddingHorizontal: 4,
  },
  settingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingLineLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  timeSelectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timeSelectText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  startQuizBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#C9A23F',
    paddingVertical: 14,
    paddingHorizontal: 38,
    borderRadius: theme.radius.full,
    marginTop: 4,
  },
  startQuizText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0B1120',
  },
  builderCaption: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  runnerContent: {
    padding: 16,
    paddingBottom: 40,
  },
  runnerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  runnerCounter: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  runnerProgressTrack: {
    height: 6,
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 14,
  },
  runnerProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  questionCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 16,
    marginBottom: 14,
  },
  qMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  topicPill: {
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  topicPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  diffTag: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  questionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 24,
    marginBottom: 14,
  },
  optionsList: {
    gap: 9,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: 12,
  },
  optionLetter: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLetterText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  writtenInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    minHeight: 120,
    fontSize: 14,
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  feedbackBox: {
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: 12,
    marginTop: 14,
    gap: 5,
  },
  feedbackHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedbackTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  feedbackBody: {
    fontSize: 13,
    color: theme.colors.textPrimary,
    lineHeight: 18,
  },
  idealAnswerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#34D399',
    marginTop: 4,
    lineHeight: 18,
  },
  explanationText: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    marginTop: 3,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
  },
  primaryActionText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  summaryHero: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  summarySub: {
    fontSize: 13,
    color: theme.colors.textSecondary,
  },
  summaryBtns: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  reviewCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 13,
    marginBottom: 9,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  reviewNum: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  reviewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  reviewBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  reviewQuestion: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 20,
    marginBottom: 4,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginBottom: 12,
  },
  kpiCard: {
    width: '48.4%',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 13,
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '800',
  },
  kpiLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  weakBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#451A03',
    borderWidth: 1,
    borderColor: '#D97706',
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 12,
  },
  weakText: {
    flex: 1,
    fontSize: 12.5,
    color: '#FDE68A',
  },
  bold: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
  analyticsCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 14,
    marginBottom: 14,
  },
  cardHeading: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginBottom: 12,
  },
  topicBarRow: {
    marginBottom: 10,
  },
  topicBarTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  topicBarName: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  topicBarVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  topicBarTrack: {
    height: 7,
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: 4,
    overflow: 'hidden',
  },
  topicBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  attemptCard: {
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
  attemptTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  attemptMeta: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  retakeBtn: {
    padding: 6,
  },
  modalSafe: {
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
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalContent: {
    padding: 16,
    paddingBottom: 36,
  },
  modalInfo: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    lineHeight: 19,
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    marginTop: 12,
    marginBottom: 6,
  },
  fieldInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  modelOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 8,
  },
  modelText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  pickFileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    borderRadius: theme.radius.md,
    paddingVertical: 14,
    marginBottom: 6,
  },
  pickFileText: {
    fontSize: 14,
    fontWeight: '700',
  },
  notesArea: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    minHeight: 200,
    fontSize: 14,
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'center',
    padding: 24,
  },
  sheetCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 16,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginBottom: 10,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: theme.radius.sm,
  },
  sheetRowText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
});
