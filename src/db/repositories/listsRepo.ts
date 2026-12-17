import { getDb } from '../client';
import { TaskList } from '../../types/models';
import { generateId } from '../../utils/id';

interface ListRow {
  id: string;
  name: string;
  color: string;
  icon: string;
  is_default: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  pending_count: number;
}

function mapListRow(row: ListRow): TaskList {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    isDefault: row.is_default === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    pendingCount: row.pending_count ?? 0,
  };
}

export async function getAllLists(): Promise<TaskList[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ListRow>(
    `SELECT l.*,
      (SELECT COUNT(*) FROM tasks t WHERE t.list_id = l.id AND t.is_completed = 0) AS pending_count
     FROM lists l
     ORDER BY l.is_default DESC, l.sort_order ASC, l.created_at ASC`
  );
  return rows.map(mapListRow);
}

export async function createList(input: {
  name: string;
  color: string;
  icon: string;
}): Promise<TaskList> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = generateId('list');
  const maxOrderRow = await db.getFirstAsync<{ max_order: number | null }>(
    `SELECT MAX(sort_order) AS max_order FROM lists`
  );
  const sortOrder = (maxOrderRow?.max_order ?? 0) + 1;

  await db.runAsync(
    `INSERT INTO lists (id, name, color, icon, is_default, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
    [id, input.name.trim(), input.color, input.icon, sortOrder, now, now]
  );

  return {
    id,
    name: input.name.trim(),
    color: input.color,
    icon: input.icon,
    isDefault: false,
    sortOrder,
    createdAt: now,
    updatedAt: now,
    pendingCount: 0,
  };
}

export async function updateList(
  id: string,
  input: { name: string; color: string; icon: string }
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE lists SET name = ?, color = ?, icon = ?, updated_at = ? WHERE id = ?`,
    [input.name.trim(), input.color, input.icon, now, id]
  );
}

export async function deleteList(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM lists WHERE id = ? AND is_default = 0`, [id]);
}
