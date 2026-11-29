import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import {
  createUser,
  findUserByEmail,
  findUserByGoogleId,
  createGoogleUser,
  linkGoogleAccount,
} from '../models/user.model.js';
import { upsertCandidateProfile } from '../models/profile.model.js';
import { upsertCompanyProfile } from '../models/company.model.js';

const SALT_ROUNDS = 10;
const JWT_EXPIRY = '7d';

// ─── helpers ────────────────────────────────────────────────────────────────

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set in environment');
  return secret;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── register ───────────────────────────────────────────────────────────────

export async function register(req: Request, res: Response): Promise<void> {
  const { email, password, role } = req.body as {
    email?: unknown;
    password?: unknown;
    role?: unknown;
  };

  // Validate fields
  if (!email || typeof email !== 'string' || !isValidEmail(email)) {
    res.status(400).json({ success: false, message: 'A valid email is required' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    return;
  }
  if (role !== 'candidate' && role !== 'recruiter') {
    res.status(400).json({ success: false, message: 'Role must be "candidate" or "recruiter"' });
    return;
  }

  // Check duplicate email
  const existing = await findUserByEmail(email.toLowerCase());
  if (existing) {
    res.status(409).json({ success: false, message: 'Email is already registered' });
    return;
  }

  // Hash password — never store plaintext
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Insert user
  const userId = await createUser(email.toLowerCase(), passwordHash, role);

  // Sign JWT
  const token = jwt.sign(
    { id: userId, email: email.toLowerCase(), role },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRY }
  );

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    token,
    user: { id: userId, email: email.toLowerCase(), role },
  });
}

// ─── login ───────────────────────────────────────────────────────────────────

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email?: unknown; password?: unknown };

  if (!email || typeof email !== 'string') {
    res.status(400).json({ success: false, message: 'Email is required' });
    return;
  }
  if (!password || typeof password !== 'string') {
    res.status(400).json({ success: false, message: 'Password is required' });
    return;
  }

  // Find user
  const user = await findUserByEmail(email.toLowerCase());
  if (!user) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  // password_hash is null for Google-only accounts
  if (!user.password_hash) {
    res.status(401).json({ success: false, message: 'This account uses Google Sign-In' });
    return;
  }

  // Compare password — use constant-time bcrypt comparison
  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  // Sign JWT
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRY }
  );

  res.json({
    success: true,
    token,
    user: { id: user.id, email: user.email, role: user.role },
  });
}

// ─── google sign-in ──────────────────────────────────────────────────────────

/** Reusable token verifier — throws if the token is invalid. */
async function verifyGoogleToken(
  idToken: string,
  clientId: string
): Promise<{ sub: string; email: string; name?: string }> {
  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({ idToken, audience: clientId });
  const payload = ticket.getPayload();

  // Require all three claims and a verified email address
  if (!payload?.sub || !payload?.email || payload.email_verified !== true) {
    throw new Error('Invalid Google token payload');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.given_name || undefined,
  };
}

/** Narrow a MySQL error to a duplicate-key violation (errno 1062). */
function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === 'ER_DUP_ENTRY'
  );
}

/**
 * POST /auth/google
 * Body: { idToken: string; role?: 'candidate' | 'recruiter' }
 *
 * Behaviour:
 *   A. Returning Google user (google_id found in DB)
 *      → Sign JWT using the stored role. Frontend role is ignored.
 *   B. Account linking (email matches an existing account)
 *      → If verified Google email matches an existing local account,
 *        link the google_id to the user record (if not already linked)
 *        and issue a JWT preserving their registered role.
 *        If linked to a different google_id, return 409 Conflict.
 *   C. Brand-new Google identity, role absent (undefined / null)
 *      → 200 { needs_role: true, email, name }. No row is inserted yet.
 *   C2. Brand-new Google identity, role present but not a valid value
 *      → 400 Bad Request.
 *   D. Brand-new Google identity, valid role supplied
 *      → Token is re-verified (full signature + audience + expiry recheck),
 *         row inserted, profile initialized (candidate or company), JWT returned.
 *         Simultaneous duplicate inserts are caught and returned as 409.
 */
export async function googleSignIn(req: Request, res: Response): Promise<void> {
  const { idToken, role } = req.body as { idToken?: unknown; role?: unknown };

  if (!idToken || typeof idToken !== 'string') {
    res.status(400).json({ success: false, message: 'idToken is required' });
    return;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    res.status(500).json({ success: false, message: 'Google Sign-In is not configured on this server' });
    return;
  }

  // ── Verify token ──────────────────────────────────────────────────────────
  let googleSub: string;
  let googleEmail: string;
  let googleName: string | undefined;
  try {
    ({ sub: googleSub, email: googleEmail, name: googleName } = await verifyGoogleToken(idToken, clientId));
  } catch {
    res.status(401).json({ success: false, message: 'Google token verification failed' });
    return;
  }

  // ── Case A: returning Google user (req 3) ─────────────────────────────────
  const existing = await findUserByGoogleId(googleSub);
  if (existing) {
    // Role always comes from the database; frontend value is never used here.
    const token = jwt.sign(
      { id: existing.id, email: existing.email, role: existing.role },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRY }
    );
    res.json({
      success: true,
      token,
      user: { id: existing.id, email: existing.email, role: existing.role },
    });
    return;
  }

  // ── Case B: Account linking (existing user matching verified email) ───────
  const localAccount = await findUserByEmail(googleEmail);
  if (localAccount) {
    if (localAccount.google_id && localAccount.google_id !== googleSub) {
      res.status(409).json({
        success: false,
        message: 'This email is already associated with a different Google account.',
      });
      return;
    }

    if (!localAccount.google_id) {
      await linkGoogleAccount(localAccount.id, googleSub);
    }

    const token = jwt.sign(
      { id: localAccount.id, email: localAccount.email, role: localAccount.role },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRY }
    );
    res.json({
      success: true,
      token,
      user: { id: localAccount.id, email: localAccount.email, role: localAccount.role },
      linked: true,
    });
    return;
  }

  // ── Case C: new identity, role absent → ask the frontend to pick one ──────
  // `role` is absent when the field is omitted entirely from the request body.
  if (role === undefined || role === null) {
    res.json({
      success: true,
      needs_role: true,
      email: googleEmail,
      name: googleName,
    });
    return;
  }

  // ── Role present but not a recognised value → 400 ────────────────────────
  if (role !== 'candidate' && role !== 'recruiter') {
    res.status(400).json({
      success: false,
      message: 'role must be "candidate" or "recruiter"',
    });
    return;
  }

  // ── Case D: new identity, valid role — re-verify then insert (req 4 & 7) ─
  try {
    // Re-verify calls verifyIdToken a second time, independently fetching
    // Google's public certs and re-validating the JWT signature, audience,
    // and expiry from scratch.  This is not a cache hit — it is a full
    // cryptographic recheck before any database write occurs.
    await verifyGoogleToken(idToken, clientId);
  } catch {
    res.status(401).json({ success: false, message: 'Google token verification failed' });
    return;
  }

  try {
    const newId = await createGoogleUser(googleEmail, googleSub, role);

    // Initialize initial profile record if not already present
    try {
      if (role === 'candidate') {
        await upsertCandidateProfile(newId, {
          full_name: googleName || null,
          phone: null,
          location: null,
          years_of_experience: null,
          education_level: null,
        });
      } else if (role === 'recruiter') {
        await upsertCompanyProfile(newId, {
          company_name: googleName ? `${googleName}'s Organization` : 'My Organization',
          description: null,
          website: null,
          location: null,
        });
      }
    } catch {
      // Non-fatal: profile upsert can be completed later by user
    }

    const token = jwt.sign(
      { id: newId, email: googleEmail, role },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRY }
    );
    res.status(201).json({
      success: true,
      token,
      user: { id: newId, email: googleEmail, role },
      isNewUser: true,
    });
  } catch (err: unknown) {
    // Simultaneous signup for the same Google identity (req 7)
    if (isDuplicateKeyError(err)) {
      res.status(409).json({
        success: false,
        message: 'Account already exists. Please try signing in again.',
      });
      return;
    }
    throw err; // let Express error handler surface unexpected DB errors
  }
}
