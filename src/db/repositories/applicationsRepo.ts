import { getDb } from '../client';
import {
  ApplicationStage,
  ApplicationStatus,
  JobApplication,
} from '../../types/models';
import { generateId } from '../../utils/id';
import { toLocalDateString } from '../../utils/date';

interface ApplicationRow {
  id: string;
  company_id: string | null;
  company_name: string;
  role: string;
  stage: ApplicationStage;
  ctc_or_stipend: string;
  source: string;
  job_url: string;
  applied_date: string;
  next_date: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

function mapRow(r: ApplicationRow): JobApplication {
  return {
    id: r.id,
    companyId: r.company_id,
    companyName: r.company_name,
    role: r.role,
    stage: r.stage,
    ctcOrStipend: r.ctc_or_stipend,
    source: r.source,
    jobUrl: r.job_url,
    appliedDate: r.applied_date,
    nextDate: r.next_date,
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function getAllApplications(): Promise<JobApplication[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ApplicationRow>(
    `SELECT * FROM applications
     ORDER BY CASE stage
                WHEN 'Offer' THEN 0
                WHEN 'Interview' THEN 1
                WHEN 'OA / Test' THEN 2
                WHEN 'Applied' THEN 3
                WHEN 'Wishlist' THEN 4
                ELSE 5
              END ASC,
              applied_date DESC,
              updated_at DESC`
  );
  return rows.map(mapRow);
}

export async function saveApplication(input: {
  id?: string;
  companyId?: string | null;
  companyName: string;
  role: string;
  stage: ApplicationStage;
  ctcOrStipend?: string;
  source?: string;
  jobUrl?: string;
  appliedDate?: string;
  nextDate?: string | null;
  notes?: string;
}): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id ?? generateId('app');
  const appliedDate = input.appliedDate ?? toLocalDateString();

  if (input.id) {
    await db.runAsync(
      `UPDATE applications
       SET company_id = ?, company_name = ?, role = ?, stage = ?, ctc_or_stipend = ?,
           source = ?, job_url = ?, applied_date = ?, next_date = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.companyId ?? null,
        input.companyName.trim(),
        input.role.trim() || 'SDE / AI Intern',
        input.stage,
        (input.ctcOrStipend ?? '').trim(),
        (input.source ?? 'Careers Page').trim(),
        (input.jobUrl ?? '').trim(),
        appliedDate,
        input.nextDate ?? null,
        (input.notes ?? '').trim(),
        now,
        id,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO applications (
        id, company_id, company_name, role, stage, ctc_or_stipend,
        source, job_url, applied_date, next_date, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.companyId ?? null,
        input.companyName.trim(),
        input.role.trim() || 'SDE / AI Intern',
        input.stage,
        (input.ctcOrStipend ?? '').trim(),
        (input.source ?? 'Careers Page').trim(),
        (input.jobUrl ?? '').trim(),
        appliedDate,
        input.nextDate ?? null,
        (input.notes ?? '').trim(),
        now,
        now,
      ]
    );
  }

  return id;
}

export async function updateApplicationStage(
  id: string,
  stage: ApplicationStage
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE applications SET stage = ?, updated_at = ? WHERE id = ?`,
    [stage, new Date().toISOString(), id]
  );
}

export async function deleteApplication(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM applications WHERE id = ?`, [id]);
}

function mapCompanyStatusToStage(status: ApplicationStatus): ApplicationStage {
  if (status === 'Interview') return 'Interview';
  if (status === 'Offer') return 'Offer';
  if (status === 'Rejected') return 'Rejected';
  return 'Applied';
}

/**
 * Keeps the Application Tracker synced when a company is tracked from the Careers tab.
 */
export async function syncApplicationFromCompany(params: {
  companyId: string;
  companyName: string;
  ctcLabel: string;
  careersUrl: string;
  status: ApplicationStatus;
  notes?: string;
}): Promise<void> {
  if (params.status === 'Not Applied') return;
  const db = await getDb();
  const existing = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM applications WHERE company_id = ?`,
    [params.companyId]
  );
  const stage = mapCompanyStatusToStage(params.status);
  const now = new Date().toISOString();

  if (existing) {
    await db.runAsync(
      `UPDATE applications SET stage = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?`,
      [stage, params.notes !== undefined ? params.notes.trim() : null, now, existing.id]
    );
  } else {
    await saveApplication({
      companyId: params.companyId,
      companyName: params.companyName,
      role: 'SDE / AI Engineer',
      stage,
      ctcOrStipend: params.ctcLabel,
      source: 'Careers Sheet',
      jobUrl: params.careersUrl,
      appliedDate: toLocalDateString(),
      notes: params.notes ?? '',
    });
  }
}
