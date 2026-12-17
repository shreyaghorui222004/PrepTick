import { getDb } from '../client';
import { ResourceItem } from '../../types/models';
import { generateId } from '../../utils/id';

interface ResourceRow {
  id: string;
  category: string;
  name: string;
  description: string;
  url: string;
  logo_domain: string;
  accent_color: string;
  is_unverified: number;
  is_pinned: number;
  sort_order: number;
  updated_at: string;
}

function mapRow(r: ResourceRow): ResourceItem {
  return {
    id: r.id,
    category: r.category,
    name: r.name,
    description: r.description,
    url: r.url,
    logoDomain: r.logo_domain,
    accentColor: r.accent_color,
    isUnverified: r.is_unverified === 1,
    isPinned: r.is_pinned === 1,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  };
}

function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export async function getAllResources(): Promise<ResourceItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ResourceRow>(
    `SELECT * FROM resources ORDER BY is_pinned DESC, sort_order ASC`
  );
  return rows.map(mapRow);
}

export async function toggleResourcePin(id: string, nextPinned: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE resources SET is_pinned = ?, updated_at = ? WHERE id = ?`,
    [nextPinned ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function saveResource(input: {
  id?: string;
  category: string;
  name: string;
  description: string;
  url: string;
  isPinned?: boolean;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('res');
  const trimmedUrl = input.url.trim();
  const domain = extractDomain(trimmedUrl);
  const isUnverified = trimmedUrl.includes('google.com/search?') || trimmedUrl.length === 0;

  if (input.id) {
    await db.runAsync(
      `UPDATE resources
       SET category = ?, name = ?, description = ?, url = ?, logo_domain = ?,
           is_unverified = ?, is_pinned = COALESCE(?, is_pinned), updated_at = ?
       WHERE id = ?`,
      [
        input.category.trim(),
        input.name.trim(),
        input.description.trim(),
        trimmedUrl,
        domain,
        isUnverified ? 1 : 0,
        input.isPinned === undefined ? null : input.isPinned ? 1 : 0,
        now,
        id,
      ]
    );
  } else {
    const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
      `SELECT MAX(sort_order) AS max_order FROM resources`
    );
    const sortOrder = (maxRow?.max_order ?? 100) + 1;

    await db.runAsync(
      `INSERT INTO resources (
        id, category, name, description, url, logo_domain, accent_color,
        is_unverified, is_pinned, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, '#6366F1', ?, ?, ?, ?)`,
      [
        id,
        input.category.trim() || 'Productivity',
        input.name.trim(),
        input.description.trim(),
        trimmedUrl,
        domain,
        isUnverified ? 1 : 0,
        input.isPinned ? 1 : 0,
        sortOrder,
        now,
      ]
    );
  }

  return id;
}

export async function deleteResource(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM resources WHERE id = ?`, [id]);
}
