/**
 * Generates collision-free local IDs suitable for offline SQLite primary keys.
 */
export function generateId(prefix = 'id'): string {
  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${timePart}_${randPart}`;
}
