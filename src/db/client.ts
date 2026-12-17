import * as SQLite from 'expo-sqlite';
import { CREATE_SCHEMA_SQL, SCHEMA_VERSION } from './schema';

const DB_NAME = 'preptick.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Returns the singleton initialized SQLite database instance.
 * Ensures foreign keys are enabled and schema migrations are applied.
 */
export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync(CREATE_SCHEMA_SQL);
    await db.runAsync(
      `INSERT OR IGNORE INTO app_meta (key, value) VALUES ('schema_version', ?)`,
      [String(SCHEMA_VERSION)]
    );
    dbInstance = db;
    return db;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}
