import { getDb } from '../client';
import { QuestionDifficulty, TcsQuestion } from '../../types/models';
import { generateId } from '../../utils/id';

interface TcsRow {
  id: string;
  subtopic: string;
  title: string;
  difficulty: QuestionDifficulty;
  url: string;
  is_completed: number;
  revisit: number;
  notes: string;
  sort_order: number;
  updated_at: string;
}

function mapRow(r: TcsRow): TcsQuestion {
  return {
    id: r.id,
    subtopic: r.subtopic,
    title: r.title,
    difficulty: r.difficulty,
    url: r.url,
    isCompleted: r.is_completed === 1,
    revisit: r.revisit === 1,
    notes: r.notes,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  };
}

export async function getAllTcsQuestions(): Promise<TcsQuestion[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TcsRow>(
    `SELECT * FROM tcs_questions ORDER BY sort_order ASC`
  );
  return rows.map(mapRow);
}

export async function toggleTcsCompleted(
  id: string,
  nextCompleted: boolean
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE tcs_questions SET is_completed = ?, updated_at = ? WHERE id = ?`,
    [nextCompleted ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function toggleTcsRevisit(
  id: string,
  nextRevisit: boolean
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE tcs_questions SET revisit = ?, updated_at = ? WHERE id = ?`,
    [nextRevisit ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function saveTcsQuestion(input: {
  id?: string;
  subtopic: string;
  title: string;
  difficulty: QuestionDifficulty;
  url: string;
  isCompleted: boolean;
  revisit: boolean;
  notes: string;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('tcs');

  if (input.id) {
    await db.runAsync(
      `UPDATE tcs_questions
       SET subtopic = ?, title = ?, difficulty = ?, url = ?,
           is_completed = ?, revisit = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.subtopic.trim(),
        input.title.trim(),
        input.difficulty,
        input.url.trim(),
        input.isCompleted ? 1 : 0,
        input.revisit ? 1 : 0,
        input.notes.trim(),
        now,
        id,
      ]
    );
  } else {
    const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
      `SELECT MAX(sort_order) AS max_order FROM tcs_questions`
    );
    const sortOrder = (maxRow?.max_order ?? 200) + 1;

    await db.runAsync(
      `INSERT INTO tcs_questions (
        id, subtopic, title, difficulty, url, is_completed, revisit, notes, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.subtopic.trim(),
        input.title.trim(),
        input.difficulty,
        input.url.trim(),
        input.isCompleted ? 1 : 0,
        input.revisit ? 1 : 0,
        input.notes.trim(),
        sortOrder,
        now,
      ]
    );
  }

  return id;
}

export async function deleteTcsQuestion(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM tcs_questions WHERE id = ?`, [id]);
}
