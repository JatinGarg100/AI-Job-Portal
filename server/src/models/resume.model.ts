import pool from '../config/database.js';
import { RowDataPacket, OkPacket, PoolConnection } from 'mysql2/promise';
import type { AtsBreakdown } from '../services/ats.service.js';

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

export interface Skill {
  id: number;
  name: string;
}

export interface ResumeRow extends RowDataPacket {
  id: number;
  candidate_id: number;
  file_path: string;
  file_name: string;
  resume_text: string;
  score: number;
  score_breakdown: AtsBreakdown | null;
  is_active: number;
  uploaded_at: Date;
}

export interface InsertResumeData {
  file_path: string;
  file_name: string;
  resume_text: string;
  score: number;
  score_breakdown: AtsBreakdown;
}

export interface ResumeAnalysisData {
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  summary: string;
}

export interface ResumeAnalysisRow extends RowDataPacket {
  id: number;
  resume_id: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  summary: string;
  analysed_at: Date;
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

/**
 * Returns all skills from the skills catalogue, ordered alphabetically.
 */
export async function getAllSkills(): Promise<Skill[]> {
  const [rows] = await pool.query<(Skill & RowDataPacket)[]>(
    'SELECT id, name FROM skills ORDER BY name'
  );
  return rows;
}

// ---------------------------------------------------------------------------
// Resumes
// ---------------------------------------------------------------------------

/**
 * Returns the currently active resume for a candidate, or null if none exists.
 * Selects resume_text so that retryAnalysis can re-analyse without re-parsing.
 */
export async function getActiveResume(candidateProfileId: number): Promise<ResumeRow | null> {
  const [rows] = await pool.query<ResumeRow[]>(
    'SELECT * FROM resumes WHERE candidate_id = ? AND is_active = 1 LIMIT 1',
    [candidateProfileId]
  );
  if (!rows[0]) return null;

  const row = rows[0];
  // Defensive JSON deserialization — mysql2 may return score_breakdown as a string
  // in some driver configurations even though the column is MySQL JSON.
  if (typeof row.score_breakdown === 'string') {
    try {
      (row.score_breakdown as unknown) = JSON.parse(row.score_breakdown as unknown as string);
    } catch {
      row.score_breakdown = null;
    }
  }
  return row;
}

/**
 * Marks all resumes for a candidate as inactive.
 * Accepts a PoolConnection so it runs inside the caller's transaction.
 */
export async function deactivateResumes(
  candidateProfileId: number,
  conn: PoolConnection
): Promise<void> {
  await conn.query(
    'UPDATE resumes SET is_active = 0 WHERE candidate_id = ?',
    [candidateProfileId]
  );
}

/**
 * Inserts a new resume row (is_active = 1) and returns its auto-generated id.
 * Accepts a PoolConnection so it runs inside the caller's transaction.
 */
export async function insertResume(
  candidateProfileId: number,
  data: InsertResumeData,
  conn: PoolConnection
): Promise<number> {
  const [result] = await conn.query<OkPacket>(
    `INSERT INTO resumes (candidate_id, file_path, file_name, resume_text, score, score_breakdown, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [candidateProfileId, data.file_path, data.file_name, data.resume_text, data.score, JSON.stringify(data.score_breakdown)]
  );
  return result.insertId;
}

// ---------------------------------------------------------------------------
// Candidate skills
// ---------------------------------------------------------------------------

/**
 * Replaces all candidate_skills rows for a candidate with the supplied skill ids.
 * Accepts a PoolConnection so it runs inside the caller's transaction.
 */
export async function setCandidateSkills(
  candidateProfileId: number,
  skillIds: number[],
  conn: PoolConnection
): Promise<void> {
  await conn.query(
    'DELETE FROM candidate_skills WHERE candidate_id = ?',
    [candidateProfileId]
  );

  if (skillIds.length > 0) {
    const placeholders = skillIds.map(() => '(?, ?)').join(', ');
    const values = skillIds.flatMap((skillId) => [candidateProfileId, skillId]);
    await conn.query(
      `INSERT INTO candidate_skills (candidate_id, skill_id) VALUES ${placeholders}`,
      values
    );
  }
}

/**
 * Returns the skills linked to a candidate, ordered alphabetically.
 */
export async function getCandidateSkills(candidateProfileId: number): Promise<Skill[]> {
  const [rows] = await pool.query<(Skill & RowDataPacket)[]>(
    `SELECT s.id, s.name
     FROM candidate_skills cs
     JOIN skills s ON cs.skill_id = s.id
     WHERE cs.candidate_id = ?
     ORDER BY s.name`,
    [candidateProfileId]
  );
  return rows;
}

// ---------------------------------------------------------------------------
// Resume analysis
// ---------------------------------------------------------------------------

/**
 * Inserts or updates the analysis for a resume.
 * resume_analysis.resume_id has a UNIQUE constraint (uq_ra_resume).
 * Arrays are passed directly — mysql2 serializes them for MySQL JSON columns.
 */
export async function upsertResumeAnalysis(
  resumeId: number,
  data: ResumeAnalysisData
): Promise<void> {
  await pool.query(
    `INSERT INTO resume_analysis (resume_id, strengths, weaknesses, suggestions, summary)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       strengths   = VALUES(strengths),
       weaknesses  = VALUES(weaknesses),
       suggestions = VALUES(suggestions),
       summary     = VALUES(summary),
       analysed_at = CURRENT_TIMESTAMP`,
    [resumeId, JSON.stringify(data.strengths), JSON.stringify(data.weaknesses), JSON.stringify(data.suggestions), data.summary]
  );
}

/**
 * Returns the resume_analysis row for a resume, or null if it does not exist.
 * mysql2 deserializes MySQL JSON columns automatically; no JSON.parse needed.
 * Defensive string-parse is applied for driver version edge cases.
 */
export async function getResumeAnalysis(resumeId: number): Promise<ResumeAnalysisRow | null> {
  const [rows] = await pool.query<ResumeAnalysisRow[]>(
    'SELECT * FROM resume_analysis WHERE resume_id = ?',
    [resumeId]
  );
  if (!rows[0]) return null;

  const row = rows[0];
  for (const field of ['strengths', 'weaknesses', 'suggestions'] as const) {
    const val = row[field];
    if (typeof val === 'string') {
      try {
        (row[field] as unknown) = JSON.parse(val);
      } catch {
        (row[field] as unknown) = [];
      }
    } else if (!Array.isArray(val)) {
      (row[field] as unknown) = [];
    }
  }
  return row;
}
