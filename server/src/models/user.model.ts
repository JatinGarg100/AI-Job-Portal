import pool from '../config/database.js';
import { ResultSetHeader, RowDataPacket } from 'mysql2';

export interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string | null;
  google_id: string | null;
  role: 'candidate' | 'recruiter';
  created_at: Date;
}

/** Find a user by email — returns the full row including password_hash for login. */
export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const [rows] = await pool.query<UserRow[]>(
    'SELECT id, email, password_hash, google_id, role, created_at FROM users WHERE email = ?',
    [email]
  );
  return rows[0] ?? null;
}

/** Find a user by Google sub/id. */
export async function findUserByGoogleId(googleId: string): Promise<UserRow | null> {
  const [rows] = await pool.query<UserRow[]>(
    'SELECT id, email, password_hash, google_id, role, created_at FROM users WHERE google_id = ?',
    [googleId]
  );
  return rows[0] ?? null;
}

/** Insert a new user and return its auto-increment id. */
export async function createUser(
  email: string,
  passwordHash: string,
  role: 'candidate' | 'recruiter'
): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)',
    [email, passwordHash, role]
  );
  return result.insertId;
}

/** Insert a new user created via Google OAuth (no password). */
export async function createGoogleUser(
  email: string,
  googleId: string,
  role: 'candidate' | 'recruiter'
): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO users (email, google_id, role) VALUES (?, ?, ?)',
    [email, googleId, role]
  );
  return result.insertId;
}

/** Link an existing email/password user to a verified Google ID without changing their role. */
export async function linkGoogleAccount(userId: number, googleId: string): Promise<void> {
  await pool.query('UPDATE users SET google_id = ? WHERE id = ?', [googleId, userId]);
}

/** Find a user by id — returns safe fields only (no password_hash). */
export async function findUserById(id: number): Promise<Omit<UserRow, 'password_hash'> | null> {
  const [rows] = await pool.query<UserRow[]>(
    'SELECT id, email, google_id, role, created_at FROM users WHERE id = ?',
    [id]
  );
  return rows[0] ?? null;
}
