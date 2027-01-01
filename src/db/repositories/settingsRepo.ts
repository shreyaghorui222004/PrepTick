import { getDb } from '../client';
import { AuthUser, DailyStudyGoals, RoutineSettings } from '../../types/models';

export async function getMetaValue(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = ?`,
    [key]
  );
  return row?.value ?? null;
}

export async function setMetaValue(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`,
    [key, value]
  );
}

export async function getRoutineSettings(): Promise<RoutineSettings> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    `SELECT key, value FROM app_meta WHERE key IN (
      'morning_plan_enabled', 'morning_plan_time',
      'night_review_enabled', 'night_review_time'
    )`
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    morningPlanEnabled: (map.get('morning_plan_enabled') ?? '1') === '1',
    morningPlanTime: map.get('morning_plan_time') ?? '08:00',
    nightReviewEnabled: (map.get('night_review_enabled') ?? '1') === '1',
    nightReviewTime: map.get('night_review_time') ?? '21:30',
  };
}

export async function saveRoutineSettings(settings: RoutineSettings): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('morning_plan_enabled', ?)`,
      [settings.morningPlanEnabled ? '1' : '0']
    );
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('morning_plan_time', ?)`,
      [settings.morningPlanTime]
    );
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('night_review_enabled', ?)`,
      [settings.nightReviewEnabled ? '1' : '0']
    );
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('night_review_time', ?)`,
      [settings.nightReviewTime]
    );
  });
}

export async function getDailyGoals(): Promise<DailyStudyGoals> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    `SELECT key, value FROM app_meta WHERE key IN ('daily_focus_goal_minutes', 'daily_problems_goal')`
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const focusMinutesGoal = Number(map.get('daily_focus_goal_minutes') ?? '180');
  const problemsGoal = Number(map.get('daily_problems_goal') ?? '3');
  return {
    focusMinutesGoal: Number.isFinite(focusMinutesGoal) && focusMinutesGoal > 0 ? focusMinutesGoal : 180,
    problemsGoal: Number.isFinite(problemsGoal) && problemsGoal > 0 ? problemsGoal : 3,
  };
}

export async function saveDailyGoals(goals: DailyStudyGoals): Promise<void> {
  const db = await getDb();
  const mins = Math.max(15, Math.round(goals.focusMinutesGoal));
  const probs = Math.max(1, Math.round(goals.problemsGoal));
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('daily_focus_goal_minutes', ?)`,
      [String(mins)]
    );
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('daily_problems_goal', ?)`,
      [String(probs)]
    );
  });
}

const REMOVED_ACCENTS = new Set([
  '#EA8C3A',
  '#E5C158',
  '#FACC15',
  '#F59E0B',
  '#EAB308',
  '#E4E4E7',
  '#2DD4BF',
  '#DEEE33',
  '#F97316',
  '#FB923C',
  '#EA580C',
]);

export async function getAccentColor(): Promise<string> {
  const val = await getMetaValue('accent_color');
  if (!val || !val.startsWith('#') || REMOVED_ACCENTS.has(val.toUpperCase())) {
    return '#34D399';
  }
  return val;
}

export async function saveAccentColor(color: string): Promise<void> {
  await setMetaValue('accent_color', color);
}

export async function getGroqApiKey(): Promise<string> {
  return (await getMetaValue('groq_api_key')) ?? '';
}

export async function saveGroqApiKey(key: string): Promise<void> {
  await setMetaValue('groq_api_key', key.trim());
}

export async function getGroqModel(): Promise<string> {
  return (await getMetaValue('groq_model')) || 'llama-3.3-70b-versatile';
}

export async function saveGroqModel(model: string): Promise<void> {
  await setMetaValue('groq_model', model.trim() || 'llama-3.3-70b-versatile');
}

export async function getAuthUser(): Promise<AuthUser | null> {
  const raw = await getMetaValue('auth_user_json');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AuthUser) : null;
  } catch {
    return null;
  }
}

export async function saveAuthUser(user: AuthUser | null): Promise<void> {
  await setMetaValue('auth_user_json', user ? JSON.stringify(user) : '');
}

export async function getGoogleClientIds(): Promise<{
  androidClientId: string;
  webClientId: string;
}> {
  const [androidClientId, webClientId] = await Promise.all([
    getMetaValue('google_android_client_id'),
    getMetaValue('google_web_client_id'),
  ]);
  return {
    androidClientId: androidClientId ?? '',
    webClientId: webClientId ?? '',
  };
}

export async function saveGoogleClientIds(ids: {
  androidClientId: string;
  webClientId: string;
}): Promise<void> {
  await setMetaValue('google_android_client_id', ids.androidClientId.trim());
  await setMetaValue('google_web_client_id', ids.webClientId.trim());
}
