import { getDb } from '../client';
import {
  AptitudeSection,
  AptitudeStatus,
  AptitudeTopicItem,
  CompanyPriority,
} from '../../types/models';
import { generateId } from '../../utils/id';

interface AptitudeRow {
  id: string;
  section: AptitudeSection;
  topic: string;
  tier: number;
  priority: CompanyPriority;
  day_range: string;
  status: AptitudeStatus;
  revisit: number;
  notes: string;
  sort_order: number;
  updated_at: string;
}

function mapRow(r: AptitudeRow): AptitudeTopicItem {
  return {
    id: r.id,
    section: r.section,
    topic: r.topic,
    tier: (r.tier === 1 || r.tier === 2 || r.tier === 3 ? r.tier : 2) as 1 | 2 | 3,
    priority: r.priority,
    dayRange: r.day_range,
    status: r.status,
    revisit: r.revisit === 1,
    notes: r.notes,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  };
}

export async function getAllAptitudeTopics(): Promise<AptitudeTopicItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<AptitudeRow>(
    `SELECT * FROM aptitude_topics
     ORDER BY CASE priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END ASC,
              tier ASC,
              sort_order ASC`
  );
  return rows.map(mapRow);
}

export async function updateAptitudeStatus(
  id: string,
  status: AptitudeStatus
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE aptitude_topics SET status = ?, updated_at = ? WHERE id = ?`,
    [status, new Date().toISOString(), id]
  );
}

export async function updateAptitudePriority(
  id: string,
  priority: CompanyPriority
): Promise<void> {
  const db = await getDb();
  const tier = priority === 'High' ? 1 : priority === 'Medium' ? 2 : 3;
  await db.runAsync(
    `UPDATE aptitude_topics SET priority = ?, tier = ?, updated_at = ? WHERE id = ?`,
    [priority, tier, new Date().toISOString(), id]
  );
}

export async function toggleAptitudeRevisit(
  id: string,
  nextRevisit: boolean
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE aptitude_topics SET revisit = ?, updated_at = ? WHERE id = ?`,
    [nextRevisit ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function saveAptitudeTopic(input: {
  id?: string;
  section: AptitudeSection;
  topic: string;
  priority: CompanyPriority;
  dayRange: string;
  status: AptitudeStatus;
  revisit: boolean;
  notes: string;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('apt');
  const tier = input.priority === 'High' ? 1 : input.priority === 'Medium' ? 2 : 3;

  if (input.id) {
    await db.runAsync(
      `UPDATE aptitude_topics
       SET section = ?, topic = ?, tier = ?, priority = ?, day_range = ?,
           status = ?, revisit = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.section,
        input.topic.trim(),
        tier,
        input.priority,
        input.dayRange.trim(),
        input.status,
        input.revisit ? 1 : 0,
        input.notes.trim(),
        now,
        id,
      ]
    );
  } else {
    const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
      `SELECT MAX(sort_order) AS max_order FROM aptitude_topics`
    );
    const sortOrder = (maxRow?.max_order ?? 100) + 1;

    await db.runAsync(
      `INSERT INTO aptitude_topics (
        id, section, topic, tier, priority, day_range, status,
        revisit, notes, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.section,
        input.topic.trim(),
        tier,
        input.priority,
        input.dayRange.trim(),
        input.status,
        input.revisit ? 1 : 0,
        input.notes.trim(),
        sortOrder,
        now,
      ]
    );
  }

  return id;
}

export async function deleteAptitudeTopic(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM aptitude_topics WHERE id = ?`, [id]);
}
