import { getDb } from '../client';
import {
  QuizAnswerRecord,
  QuizAttempt,
  QuizQuestionFormat,
  QuizQuestionItem,
} from '../../types/models';
import { generateId } from '../../utils/id';

interface QuizAttemptRow {
  id: string;
  title: string;
  subject: string;
  subtopic: string;
  format: QuizQuestionFormat;
  question_count: number;
  correct_count: number;
  total_count: number;
  score_pct: number;
  check_as_you_go: number;
  time_limit_seconds: number | null;
  elapsed_seconds: number;
  questions_json: string;
  answers_json: string;
  created_at: string;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    const parsed = JSON.parse(raw);
    return (parsed as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function mapRow(r: QuizAttemptRow): QuizAttempt {
  return {
    id: r.id,
    title: r.title,
    subject: r.subject,
    subtopic: r.subtopic,
    format: r.format,
    questionCount: r.question_count,
    correctCount: r.correct_count,
    totalCount: r.total_count,
    scorePct: r.score_pct,
    checkAsYouGo: r.check_as_you_go === 1,
    timeLimitSeconds: r.time_limit_seconds,
    elapsedSeconds: r.elapsed_seconds,
    questions: safeParseJson<QuizQuestionItem[]>(r.questions_json, []),
    answers: safeParseJson<QuizAnswerRecord[]>(r.answers_json, []),
    createdAt: r.created_at,
  };
}

export async function getAllQuizAttempts(): Promise<QuizAttempt[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<QuizAttemptRow>(
    `SELECT * FROM quiz_attempts ORDER BY created_at DESC`
  );
  return rows.map(mapRow);
}

export async function saveQuizAttempt(input: {
  id?: string;
  title: string;
  subject: string;
  subtopic: string;
  format: QuizQuestionFormat;
  questionCount: number;
  correctCount: number;
  totalCount: number;
  checkAsYouGo: boolean;
  timeLimitSeconds: number | null;
  elapsedSeconds: number;
  questions: QuizQuestionItem[];
  answers: QuizAnswerRecord[];
}): Promise<string> {
  const db = await getDb();
  const id = input.id ?? generateId('qz');
  const now = new Date().toISOString();
  const scorePct =
    input.totalCount > 0 ? Math.round((input.correctCount / input.totalCount) * 100) : 0;

  await db.runAsync(
    `INSERT OR REPLACE INTO quiz_attempts (
      id, title, subject, subtopic, format, question_count,
      correct_count, total_count, score_pct, check_as_you_go,
      time_limit_seconds, elapsed_seconds, questions_json, answers_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.title.trim() || `${input.subject} Quiz`,
      input.subject,
      input.subtopic,
      input.format,
      input.questionCount,
      input.correctCount,
      input.totalCount,
      scorePct,
      input.checkAsYouGo ? 1 : 0,
      input.timeLimitSeconds,
      input.elapsedSeconds,
      JSON.stringify(input.questions),
      JSON.stringify(input.answers),
      now,
    ]
  );

  return id;
}

export async function deleteQuizAttempt(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM quiz_attempts WHERE id = ?`, [id]);
}

export interface QuizSubjectStat {
  subject: string;
  attempts: number;
  correct: number;
  total: number;
  accuracyPct: number;
}

export interface QuizMistakeItem {
  id: string;
  attemptId: string;
  subject: string;
  createdAt: string;
  question: QuizQuestionItem;
  answer: QuizAnswerRecord;
}

export interface QuizAnalyticsSummary {
  totalQuizzes: number;
  totalQuestionsAnswered: number;
  totalCorrect: number;
  overallAccuracyPct: number;
  bestScorePct: number;
  avgSecondsPerQuestion: number;
  weakestSubject: QuizSubjectStat | null;
  subjectStats: QuizSubjectStat[];
  mistakes: QuizMistakeItem[];
}

export function computeQuizAnalytics(attempts: QuizAttempt[]): QuizAnalyticsSummary {
  let totalQuestionsAnswered = 0;
  let totalCorrect = 0;
  let bestScorePct = 0;
  let totalSeconds = 0;

  const subjectMap = new Map<
    string,
    { attempts: number; correct: number; total: number }
  >();
  const mistakes: QuizMistakeItem[] = [];

  for (const att of attempts) {
    totalQuestionsAnswered += att.totalCount;
    totalCorrect += att.correctCount;
    totalSeconds += att.elapsedSeconds;
    if (att.scorePct > bestScorePct) bestScorePct = att.scorePct;

    const curr = subjectMap.get(att.subject) ?? { attempts: 0, correct: 0, total: 0 };
    curr.attempts += 1;
    curr.correct += att.correctCount;
    curr.total += att.totalCount;
    subjectMap.set(att.subject, curr);

    const ansMap = new Map(att.answers.map((a) => [a.questionId, a]));
    for (const q of att.questions) {
      const a = ansMap.get(q.id);
      if (a && !a.isCorrect) {
        mistakes.push({
          id: `${att.id}_${q.id}`,
          attemptId: att.id,
          subject: att.subject,
          createdAt: att.createdAt,
          question: q,
          answer: a,
        });
      }
    }
  }

  const subjectStats: QuizSubjectStat[] = Array.from(subjectMap.entries())
    .map(([subject, s]) => ({
      subject,
      attempts: s.attempts,
      correct: s.correct,
      total: s.total,
      accuracyPct: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    }))
    .sort((a, b) => b.attempts - a.attempts);

  const weakestSubject =
    subjectStats.length > 0
      ? [...subjectStats].sort((a, b) => a.accuracyPct - b.accuracyPct)[0]
      : null;

  return {
    totalQuizzes: attempts.length,
    totalQuestionsAnswered,
    totalCorrect,
    overallAccuracyPct:
      totalQuestionsAnswered > 0
        ? Math.round((totalCorrect / totalQuestionsAnswered) * 100)
        : 0,
    bestScorePct,
    avgSecondsPerQuestion:
      totalQuestionsAnswered > 0 ? Math.round(totalSeconds / totalQuestionsAnswered) : 0,
    weakestSubject,
    subjectStats,
    mistakes,
  };
}
