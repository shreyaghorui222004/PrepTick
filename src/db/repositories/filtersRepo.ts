import { getDb } from '../client';
import { SmartFilter, SmartFilterCriteria } from '../../types/models';
import { generateId } from '../../utils/id';

interface SmartFilterRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  criteria_json: string;
  sort_order: number;
  created_at: string;
}

function mapRow(r: SmartFilterRow): SmartFilter {
  return {
    id: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    criteriaJson: r.criteria_json,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
  };
}

export function parseSmartFilterCriteria(criteriaJson: string): SmartFilterCriteria {
  try {
    const parsed = JSON.parse(criteriaJson);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function getAllSmartFilters(): Promise<SmartFilter[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SmartFilterRow>(
    `SELECT * FROM smart_filters ORDER BY sort_order ASC, created_at ASC`
  );
  return rows.map(mapRow);
}

export async function saveSmartFilter(input: {
  id?: string;
  name: string;
  icon?: string;
  color: string;
  criteria: SmartFilterCriteria;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('sf');
  const criteriaJson = JSON.stringify(input.criteria);
  const icon = input.icon ?? 'funnel-outline';

  if (input.id) {
    await db.runAsync(
      `UPDATE smart_filters SET name = ?, icon = ?, color = ?, criteria_json = ? WHERE id = ?`,
      [input.name.trim(), icon, input.color, criteriaJson, id]
    );
  } else {
    const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
      `SELECT MAX(sort_order) AS max_order FROM smart_filters`
    );
    const sortOrder = (maxRow?.max_order ?? 10) + 1;
    await db.runAsync(
      `INSERT INTO smart_filters (id, name, icon, color, criteria_json, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, input.name.trim(), icon, input.color, criteriaJson, sortOrder, now]
    );
  }

  return id;
}

export async function deleteSmartFilter(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM smart_filters WHERE id = ?`, [id]);
}
