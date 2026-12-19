import { QuestionDifficulty, QuizQuestionFormat, QuizQuestionItem } from '../types/models';
import { generateId } from '../utils/id';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

export const GROQ_MODELS = [
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Recommended)' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B (Fastest)' },
] as const;

export interface GenerateQuizParams {
  apiKey: string;
  model: string;
  subject: string;
  subtopic?: string;
  uploadedNotes?: string;
  count: number;
  format: QuizQuestionFormat;
  difficulty: QuestionDifficulty | 'Mixed';
}

function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

async function callGroqJson(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 4096
): Promise<unknown> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Groq API key is missing. Add it in Quiz Setup or Settings.');
  }

  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cleanKey}`,
    },
    body: JSON.stringify({
      model: model || 'llama-3.3-70b-versatile',
      temperature: 0.4,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 401) {
      throw new Error('Invalid Groq API key (401). Please verify your key in Settings.');
    }
    if (res.status === 429) {
      throw new Error('Groq rate limit reached (429). Wait a few seconds or switch to Llama 3.1 8B.');
    }
    throw new Error(`Groq API error (${res.status}): ${errText.slice(0, 160) || 'Request failed'}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Groq returned an empty response.');
  }

  try {
    return JSON.parse(stripJsonFences(content));
  } catch {
    throw new Error('Could not parse quiz JSON from Groq. Try fewer questions (e.g. 10 Q) or retry.');
  }
}

export async function generateQuizWithGroq(
  params: GenerateQuizParams
): Promise<{ title: string; questions: QuizQuestionItem[] }> {
  const {
    apiKey,
    model,
    subject,
    subtopic,
    uploadedNotes,
    count,
    format,
    difficulty,
  } = params;

  const focusNote = uploadedNotes?.trim()
    ? `\nBase the questions strictly on these study notes / syllabus:\n"""\n${uploadedNotes.trim().slice(0, 6000)}\n"""\n`
    : '';

  const subtopicLine = subtopic?.trim() ? `Subtopic / Focus: ${subtopic.trim()}\n` : '';
  const diffLine =
    difficulty === 'Mixed'
      ? 'Mix Easy, Medium, and Hard placement-interview questions.'
      : `Target difficulty: ${difficulty}.`;

  const formatSchema =
    format === 'mcq'
      ? `Every question MUST have:
  - "question": clear question text (string)
  - "topic": short topic tag (string)
  - "difficulty": "Easy" | "Medium" | "Hard"
  - "options": array of EXACTLY 4 distinct choices (strings, without A/B/C/D prefixes)
  - "correctIndex": integer 0, 1, 2, or 3
  - "explanation": concise 1-3 sentence explanation of why the answer is right`
      : `Every question MUST have:
  - "question": clear open-ended technical or conceptual interview question (string)
  - "topic": short topic tag (string)
  - "difficulty": "Easy" | "Medium" | "Hard"
  - "idealAnswer": concise model answer / key bullet points expected in an interview (string)
  - "explanation": why interviewers ask this & common pitfalls (string)`;

  const systemPrompt =
    'You are an expert technical placement interviewer & educator. Always return valid JSON only.';

  const userPrompt = `Generate exactly ${count} ${format === 'mcq' ? 'multiple-choice (MCQ)' : 'written short-answer'} placement interview questions.
Subject: ${subject}
${subtopicLine}${diffLine}${focusNote}
Return a single JSON object with shape:
{
  "title": "Short descriptive quiz title",
  "questions": [ ... ]
}

${formatSchema}
Do not include duplicate questions.`;

  const maxTokens = count >= 25 ? 6500 : count >= 15 ? 4500 : 3000;
  const raw = (await callGroqJson(apiKey, model, systemPrompt, userPrompt, maxTokens)) as {
    title?: string;
    questions?: Array<Record<string, unknown>>;
  };

  if (!raw || !Array.isArray(raw.questions) || raw.questions.length === 0) {
    throw new Error('Groq did not return any questions. Please try again.');
  }

  const normalized: QuizQuestionItem[] = [];
  for (const item of raw.questions) {
    const qText = typeof item.question === 'string' ? item.question.trim() : '';
    if (!qText) continue;

    const rawDiff = item.difficulty;
    const qDiff: QuestionDifficulty =
      rawDiff === 'Easy' || rawDiff === 'Medium' || rawDiff === 'Hard'
        ? rawDiff
        : difficulty === 'Mixed'
          ? 'Medium'
          : difficulty;

    const topic =
      typeof item.topic === 'string' && item.topic.trim() ? item.topic.trim() : subject;
    const explanation =
      typeof item.explanation === 'string' ? item.explanation.trim() : '';

    if (format === 'mcq') {
      const opts = Array.isArray(item.options)
        ? item.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      if (opts.length < 2) continue;
      while (opts.length < 4) {
        opts.push(`Option ${opts.length + 1}`);
      }
      const rawIdx = Number(item.correctIndex);
      const correctIndex =
        Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < opts.length ? rawIdx : 0;

      normalized.push({
        id: generateId('qq'),
        format: 'mcq',
        topic,
        difficulty: qDiff,
        question: qText,
        options: opts,
        correctIndex,
        idealAnswer: opts[correctIndex],
        explanation,
      });
    } else {
      const idealAnswer =
        typeof item.idealAnswer === 'string' && item.idealAnswer.trim()
          ? item.idealAnswer.trim()
          : explanation || 'Review core principles and trade-offs.';
      normalized.push({
        id: generateId('qq'),
        format: 'written',
        topic,
        difficulty: qDiff,
        question: qText,
        idealAnswer,
        explanation,
      });
    }
  }

  if (normalized.length === 0) {
    throw new Error('Generated questions were malformed. Please try again.');
  }

  return {
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim()
        : `${subject} (${normalized.length} Qs)`,
    questions: normalized,
  };
}

export async function gradeWrittenAnswerWithGroq(params: {
  apiKey: string;
  model: string;
  question: string;
  idealAnswer: string;
  userAnswer: string;
}): Promise<{ isCorrect: boolean; feedback: string }> {
  const userAns = params.userAnswer.trim();
  if (!userAns) {
    return { isCorrect: false, feedback: 'No answer was entered.' };
  }

  try {
    const raw = (await callGroqJson(
      params.apiKey,
      params.model,
      'You are a strict but fair technical interviewer grading a student short answer. Return JSON only.',
      `Question: ${params.question}
Expected key points: ${params.idealAnswer}
Student answer: ${userAns}

Return JSON:
{
  "isCorrect": boolean (true if the student demonstrates accurate core understanding),
  "feedback": "1-2 concise sentences of constructive feedback"
}`,
      500
    )) as { isCorrect?: boolean; feedback?: string };

    return {
      isCorrect: Boolean(raw?.isCorrect),
      feedback:
        typeof raw?.feedback === 'string' && raw.feedback.trim()
          ? raw.feedback.trim()
          : 'Graded against ideal interview answer.',
    };
  } catch {
    // Fallback offline comparison if API call fails mid-quiz
    return {
      isCorrect: userAns.length >= 20,
      feedback: 'Offline check: compare your response with the ideal answer below.',
    };
  }
}

export async function testGroqConnection(apiKey: string, model: string): Promise<void> {
  await callGroqJson(
    apiKey,
    model,
    'Return JSON only.',
    'Return {"ok": true}',
    32
  );
}
