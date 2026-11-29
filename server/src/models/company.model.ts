import pool from '../config/database.js';
import { RowDataPacket } from 'mysql2';

export interface CompanyProfileRow extends RowDataPacket {
  id: number;
  user_id: number;
  company_name: string;
  description: string | null;
  website: string | null;
  location: string | null;
}

export interface CompanyProfileUpdateData {
  company_name: string;
  description: string | null;
  website: string | null;
  location: string | null;
}

/**
 * Returns the company_profiles row for the given user_id, or null if not found.
 */
export async function getCompanyByUserId(
  userId: number
): Promise<CompanyProfileRow | null> {
  const [rows] = await pool.query<CompanyProfileRow[]>(
    'SELECT * FROM company_profiles WHERE user_id = ?',
    [userId]
  );
  return rows[0] ?? null;
}

/**
 * Inserts or updates a company_profiles row for the given user_id.
 * company_profiles.user_id has a UNIQUE constraint so the upsert is safe.
 * Returns the row after the upsert.
 */
export async function upsertCompanyProfile(
  userId: number,
  data: CompanyProfileUpdateData
): Promise<CompanyProfileRow> {
  await pool.query(
    `INSERT INTO company_profiles
       (user_id, company_name, description, website, location)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       company_name = VALUES(company_name),
       description  = VALUES(description),
       website      = VALUES(website),
       location     = VALUES(location)`,
    [
      userId,
      data.company_name,
      data.description,
      data.website,
      data.location,
    ]
  );

  const [rows] = await pool.query<CompanyProfileRow[]>(
    'SELECT * FROM company_profiles WHERE user_id = ?',
    [userId]
  );
  return rows[0];
}
