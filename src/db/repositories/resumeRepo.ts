import { getDb } from '../client';
import { QuestionDifficulty, ResumeQuestion } from '../../types/models';
import { generateId } from '../../utils/id';

interface ResumeRow {
  id: string;
  level_num: number;
  level_title: string;
  difficulty: QuestionDifficulty;
  question: string;
  answer_notes: string;
  is_prepared: number;
  revisit: number;
  sort_order: number;
  updated_at: string;
}

function mapRow(r: ResumeRow): ResumeQuestion {
  return {
    id: r.id,
    levelNum: r.level_num,
    levelTitle: r.level_title,
    difficulty: r.difficulty,
    question: r.question,
    answerNotes: r.answer_notes,
    isPrepared: r.is_prepared === 1,
    revisit: r.revisit === 1,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  };
}

export async function getAllResumeQuestions(): Promise<ResumeQuestion[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ResumeRow>(
    `SELECT * FROM resume_questions ORDER BY level_num ASC, sort_order ASC`
  );
  return rows.map(mapRow);
}

export async function toggleResumePrepared(id: string, nextPrepared: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE resume_questions SET is_prepared = ?, updated_at = ? WHERE id = ?`,
    [nextPrepared ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function toggleResumeRevisit(id: string, nextRevisit: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE resume_questions SET revisit = ?, updated_at = ? WHERE id = ?`,
    [nextRevisit ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function saveResumeQuestion(input: {
  id?: string;
  levelNum: number;
  levelTitle: string;
  difficulty: QuestionDifficulty;
  question: string;
  answerNotes: string;
  isPrepared: boolean;
  revisit: boolean;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('rq');

  if (input.id) {
    await db.runAsync(
      `UPDATE resume_questions
       SET level_num = ?, level_title = ?, difficulty = ?, question = ?,
           answer_notes = ?, is_prepared = ?, revisit = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.levelNum,
        input.levelTitle.trim(),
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
      `SELECT MAX(sort_order) AS max_order FROM resume_questions`
    );
    const sortOrder = (maxRow?.max_order ?? 200) + 1;

    await db.runAsync(
      `INSERT INTO resume_questions (
        id, level_num, level_title, difficulty, question, answer_notes,
        is_prepared, revisit, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.levelNum,
        input.levelTitle.trim(),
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

export async function deleteResumeQuestion(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM resume_questions WHERE id = ?`, [id]);
}
