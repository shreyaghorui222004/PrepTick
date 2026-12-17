import { getDb } from '../client';
import { LlmQuestion, QuestionDifficulty } from '../../types/models';
import { generateId } from '../../utils/id';

interface LlmRow {
  id: string;
  category_num: number;
  category_title: string;
  difficulty: QuestionDifficulty;
  question: string;
  answer_notes: string;
  is_prepared: number;
  revisit: number;
  sort_order: number;
  updated_at: string;
}

function mapRow(r: LlmRow): LlmQuestion {
  return {
    id: r.id,
    categoryNum: r.category_num,
    categoryTitle: r.category_title,
    difficulty: r.difficulty,
    question: r.question,
    answerNotes: r.answer_notes,
    isPrepared: r.is_prepared === 1,
    revisit: r.revisit === 1,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  };
}

export async function getAllLlmQuestions(): Promise<LlmQuestion[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<LlmRow>(
    `SELECT * FROM llm_questions ORDER BY category_num ASC, sort_order ASC`
  );
  return rows.map(mapRow);
}

export async function toggleLlmPrepared(id: string, nextPrepared: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE llm_questions SET is_prepared = ?, updated_at = ? WHERE id = ?`,
    [nextPrepared ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function toggleLlmRevisit(id: string, nextRevisit: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE llm_questions SET revisit = ?, updated_at = ? WHERE id = ?`,
    [nextRevisit ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function saveLlmQuestion(input: {
  id?: string;
  categoryNum: number;
  categoryTitle: string;
  difficulty: QuestionDifficulty;
  question: string;
  answerNotes: string;
  isPrepared: boolean;
  revisit: boolean;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('lq');

  if (input.id) {
    await db.runAsync(
      `UPDATE llm_questions
       SET category_num = ?, category_title = ?, difficulty = ?, question = ?,
           answer_notes = ?, is_prepared = ?, revisit = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.categoryNum,
        input.categoryTitle.trim(),
        input.difficulty,
        input.question.trim(),
        input.answerNotes.trim(),
        input.isPrepared ? 1 : 0,
        input.revisit ? 1 : 0,
        now,
        id,
      ]
    );
  } else {
    const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
      `SELECT MAX(sort_order) AS max_order FROM llm_questions`
    );
    const sortOrder = (maxRow?.max_order ?? 300) + 1;

    await db.runAsync(
      `INSERT INTO llm_questions (
        id, category_num, category_title, difficulty, question, answer_notes,
        is_prepared, revisit, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.categoryNum,
        input.categoryTitle.trim(),
        input.difficulty,
        input.question.trim(),
        input.answerNotes.trim(),
        input.isPrepared ? 1 : 0,
        input.revisit ? 1 : 0,
        sortOrder,
        now,
      ]
    );
  }

  return id;
}

export async function deleteLlmQuestion(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM llm_questions WHERE id = ?`, [id]);
}
