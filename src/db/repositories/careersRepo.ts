import { getDb } from '../client';
import {
  ApplicationStatus,
  Company,
  CompanyPriority,
} from '../../types/models';
import { generateId } from '../../utils/id';

interface CompanyRow {
  id: string;
  name: string;
  company_type: string;
  domain: string;
  ctc_label: string;
  ctc_max_lpa: number;
  priority: CompanyPriority;
  careers_url: string;
  link_type: 'Careers' | 'Search' | 'Website';
  is_bookmarked: number;
  application_status: ApplicationStatus;
  notes: string;
  sort_order: number;
  updated_at: string;
}

function mapCompanyRow(r: CompanyRow): Company {
  return {
    id: r.id,
    name: r.name,
    companyType: r.company_type,
    domain: r.domain,
    ctcLabel: r.ctc_label,
    ctcMaxLpa: r.ctc_max_lpa,
    priority: r.priority,
    careersUrl: r.careers_url,
    linkType: r.link_type,
    isBookmarked: r.is_bookmarked === 1,
    applicationStatus: r.application_status,
    notes: r.notes,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  };
}

export async function getAllCompanies(): Promise<Company[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<CompanyRow>(
    `SELECT * FROM companies
     ORDER BY CASE priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END ASC,
              ctc_max_lpa DESC,
              sort_order ASC`
  );
  return rows.map(mapCompanyRow);
}

export async function updateCompanyPriority(
  id: string,
  priority: CompanyPriority
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE companies SET priority = ?, updated_at = ? WHERE id = ?`,
    [priority, new Date().toISOString(), id]
  );
}

export async function toggleCompanyBookmark(
  id: string,
  nextBookmarked: boolean
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE companies SET is_bookmarked = ?, updated_at = ? WHERE id = ?`,
    [nextBookmarked ? 1 : 0, new Date().toISOString(), id]
  );
}

export async function updateCompanyStatus(
  id: string,
  status: ApplicationStatus,
  notes?: string
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  if (notes !== undefined) {
    await db.runAsync(
      `UPDATE companies SET application_status = ?, notes = ?, updated_at = ? WHERE id = ?`,
      [status, notes.trim(), now, id]
    );
  } else {
    await db.runAsync(
      `UPDATE companies SET application_status = ?, updated_at = ? WHERE id = ?`,
      [status, now, id]
    );
  }
}

export async function addCompany(input: {
  name: string;
  companyType: string;
  domain: string;
  ctcLabel: string;
  priority: CompanyPriority;
  careersUrl: string;
  notes?: string;
}): Promise<string> {
  const db = await getDb();
  const id = generateId('comp');
  const now = new Date().toISOString();
  const nums = input.ctcLabel.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const maxLpa = nums.length > 0 ? Math.max(...nums) : 0;
  const trimmedUrl = input.careersUrl.trim();
  const finalUrl =
    trimmedUrl ||
    `https://www.google.com/search?q=${encodeURIComponent(input.name.trim() + ' careers')}`;
  const linkType = trimmedUrl ? 'Careers' : 'Search';

  await db.runAsync(
    `INSERT INTO companies (
      id, name, company_type, domain, ctc_label, ctc_max_lpa, priority,
      careers_url, link_type, is_bookmarked, application_status, notes, sort_order, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Not Applied', ?, -1, ?)`,
    [
      id,
      input.name.trim(),
      input.companyType,
      input.domain.trim(),
      input.ctcLabel.trim() || 'N/A',
      maxLpa,
      input.priority,
      finalUrl,
      linkType,
      (input.notes ?? '').trim(),
      now,
    ]
  );
  return id;
}

export async function deleteCompany(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM companies WHERE id = ?`, [id]);
}
