import pool from '../config/database.js';
import { RowDataPacket } from 'mysql2';

export interface CandidateProfileRow extends RowDataPacket {
  id: number;
  user_id: number;
  full_name: string | null;
  phone: string | null;
  location: string | null;
  years_of_experience: number | null;
  education_level: string | null;
  updated_at: Date;
}

export interface ProfileUpdateData {
  full_name: string | null;
  phone: string | null;
  location: string | null;
  years_of_experience: number | null;
  education_level: string | null;
}

/**
 * Returns the candidate_profiles row for the given user_id, or null if not found.
 */
export async function getCandidateProfileByUserId(
  userId: number
): Promise<CandidateProfileRow | null> {
  const [rows] = await pool.query<CandidateProfileRow[]>(
    'SELECT * FROM candidate_profiles WHERE user_id = ?',
    [userId]
  );
  return rows[0] ?? null;
}

/**
 * Inserts or updates a candidate_profiles row for the given user_id.
 * candidate_profiles.user_id has a UNIQUE constraint so the upsert is safe.
 * Returns the row after the upsert.
 */
export async function upsertCandidateProfile(
  userId: number,
  data: ProfileUpdateData
): Promise<CandidateProfileRow> {
  await pool.query(
    `INSERT INTO candidate_profiles
       (user_id, full_name, phone, location, years_of_experience, education_level)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       full_name           = VALUES(full_name),
       phone               = VALUES(phone),
       location            = VALUES(location),
       years_of_experience = VALUES(years_of_experience),
       education_level     = VALUES(education_level)`,
    [
      userId,
      data.full_name,
      data.phone,
      data.location,
      data.years_of_experience,
      data.education_level,
    ]
  );

  const [rows] = await pool.query<CandidateProfileRow[]>(
    'SELECT * FROM candidate_profiles WHERE user_id = ?',
    [userId]
  );
  return rows[0];
}

/**
 * Returns the numeric candidate_profiles.id for the given user_id, or null if no
 * profile exists yet.  Used by the upload controller to resolve the FK referenced
 * by resumes and candidate_skills.
 */
export async function getCandidateProfileId(userId: number): Promise<number | null> {
  const [rows] = await pool.query<CandidateProfileRow[]>(
    'SELECT id FROM candidate_profiles WHERE user_id = ?',
    [userId]
  );
  return rows[0]?.id ?? null;
}
