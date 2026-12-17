import { getDb } from '../client';
import {
  PlacementQuestion,
  PlacementTopic,
  QuestionDifficulty,
  QuestionStatus,
} from '../../types/models';
import { generateId } from '../../utils/id';

interface PlacementRow {
  id: string;
  topic: PlacementTopic;
  subtopic: string;
  title: string;
  platform: string;
  url: string;
  difficulty: QuestionDifficulty;
  status: QuestionStatus;
  revisit: number;
  notes: string;
  solved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlacementQuestionInput {
  id?: string;
  topic: PlacementTopic;
  subtopic?: string;
  title: string;
  platform?: string;
  url?: string;
  difficulty: QuestionDifficulty;
  status: QuestionStatus;
  revisit?: boolean;
  notes?: string;
}

function mapRow(r: PlacementRow): PlacementQuestion {
  return {
    id: r.id,
    topic: r.topic,
    subtopic: r.subtopic,
    title: r.title,
    platform: r.platform,
    url: r.url,
    difficulty: r.difficulty,
    status: r.status,
    revisit: r.revisit === 1,
    notes: r.notes,
    solvedAt: r.solved_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function getAllPlacementQuestions(): Promise<PlacementQuestion[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<PlacementRow>(
    `SELECT * FROM placement_questions
     ORDER BY revisit DESC, updated_at DESC, created_at DESC`
  );
  return rows.map(mapRow);
}

export async function savePlacementQuestion(input: PlacementQuestionInput): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('pq');

  if (input.id) {
    const existing = await db.getFirstAsync<{ solved_at: string | null }>(
      `SELECT solved_at FROM placement_questions WHERE id = ?`,
      [id]
    );
    const solvedAt =
      input.status === 'Solved' ? existing?.solved_at ?? now : null;

    await db.runAsync(
      `UPDATE placement_questions
       SET topic = ?, subtopic = ?, title = ?, platform = ?, url = ?,
           difficulty = ?, status = ?, revisit = ?, notes = ?, solved_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.topic,
        (input.subtopic ?? '').trim(),
        input.title.trim(),
        (input.platform ?? '').trim(),
        (input.url ?? '').trim(),
        input.difficulty,
        input.status,
        input.revisit ? 1 : 0,
        (input.notes ?? '').trim(),
        solvedAt,
        now,
        id,
      ]
    );
  } else {
    const solvedAt = input.status === 'Solved' ? now : null;
    await db.runAsync(
      `INSERT INTO placement_questions (
        id, topic, subtopic, title, platform, url, difficulty, status,
        revisit, notes, solved_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.topic,
        (input.subtopic ?? '').trim(),
        input.title.trim(),
        (input.platform ?? '').trim(),
        (input.url ?? '').trim(),
        input.difficulty,
        input.status,
        input.revisit ? 1 : 0,
        (input.notes ?? '').trim(),
        solvedAt,
        now,
        now,
      ]
    );
  }

  return id;
}

export async function toggleQuestionRevisit(id: string, nextRevisit: boolean): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE placement_questions SET revisit = ?, updated_at = ? WHERE id = ?`,
    [nextRevisit ? 1 : 0, now, id]
  );
}

export async function cycleQuestionStatus(
  id: string,
  nextStatus: QuestionStatus
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  const solvedAt = nextStatus === 'Solved' ? now : null;
  await db.runAsync(
    `UPDATE placement_questions SET status = ?, solved_at = ?, updated_at = ? WHERE id = ?`,
    [nextStatus, solvedAt, now, id]
  );
}

export async function deletePlacementQuestion(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM placement_questions WHERE id = ?`, [id]);
}
