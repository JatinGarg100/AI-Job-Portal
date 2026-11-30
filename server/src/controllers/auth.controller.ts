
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

  if (!email || typeof email !== 'string' || !isValidEmail(email)) {
    res.status(400).json({
      success: false,
      message: 'A valid email is required',
    });
    return;
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({
      success: false,
      message: 'Password must be at least 6 characters',
    });
    return;
  }

  if (role !== 'candidate' && role !== 'recruiter') {
    res.status(400).json({
      success: false,
      message: 'Role must be "candidate" or "recruiter"',
    });
    return;
  }

  const existing = await findUserByEmail(email.toLowerCase());

  if (existing) {
    res.status(409).json({
      success: false,
      message: 'Email is already registered',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const userId = await createUser(
    email.toLowerCase(),
    passwordHash,
    role
  );

  const token = jwt.sign(
    { id: userId, email: email.toLowerCase(), role },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRY }
  );

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    token,
    user: {
      id: userId,
      email: email.toLowerCase(),
      role,
    },
  });
}

// ─── login ───────────────────────────────────────────────────────────────────

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as {
    email?: unknown;
    password?: unknown;
  };

  if (!email || typeof email !== 'string') {
    res.status(400).json({
      success: false,
      message: 'Email is required',
    });
    return;
  }

  if (!password || typeof password !== 'string') {
    res.status(400).json({
      success: false,
      message: 'Password is required',
    });
    return;
  }

  const user = await findUserByEmail(email.toLowerCase());

  if (!user) {
    res.status(401).json({
      success: false,
      message: 'Invalid email or password',
    });
    return;
  }

  if (!user.password_hash) {
    res.status(401).json({
      success: false,
      message: 'This account uses Google Sign-In',
    });
    return;
  }

  const match = await bcrypt.compare(password, user.password_hash);

  if (!match) {
    res.status(401).json({
      success: false,
      message: 'Invalid email or password',
    });
    return;
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRY }
  );

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
  });
}

// ─── google sign-in ──────────────────────────────────────────────────────────

/** Reusable Google token verifier. */
async function verifyGoogleToken(
  idToken: string,
  clientId: string
): Promise<{ sub: string; email: string; name?: string }> {
  const client = new OAuth2Client(clientId);

  const ticket = await client.verifyIdToken({
    idToken,
    audience: clientId,
  });

  const payload = ticket.getPayload();

  if (
    !payload?.sub ||
    !payload?.email ||
    payload.email_verified !== true
  ) {
    throw new Error('Invalid Google token payload');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.given_name || undefined,
  };
}

/** Check for MySQL duplicate-key errors. */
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
 */
export async function googleSignIn(
  req: Request,
  res: Response
): Promise<void> {
  const { idToken, role } = req.body as {
    idToken?: unknown;
    role?: unknown;
  };

  if (!idToken || typeof idToken !== 'string') {
    res.status(400).json({
      success: false,
      message: 'idToken is required',
    });
    return;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    console.error('GOOGLE_CLIENT_ID is not configured on the server');

    res.status(500).json({
      success: false,
      message: 'Google Sign-In is not configured on this server',
    });
    return;
  }

  // ── Step 1: Verify Google token ──────────────────────────────────────────

  let googleSub: string;
  let googleEmail: string;
  let googleName: string | undefined;

  try {
    ({
      sub: googleSub,
      email: googleEmail,
      name: googleName,
    } = await verifyGoogleToken(idToken, clientId));
  } catch (error) {
    console.error('Google token verification error:', error);

    res.status(401).json({
      success: false,
      message: 'Google token verification failed',
    });
    return;
  }

  // ── Case A: Returning Google user ────────────────────────────────────────

  const existing = await findUserByGoogleId(googleSub);

  if (existing) {
    const token = jwt.sign(
      {
        id: existing.id,
        email: existing.email,
        role: existing.role,
      },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRY }
    );

    res.json({
      success: true,
      token,
      user: {
        id: existing.id,
        email: existing.email,
        role: existing.role,
      },
    });

    return;
  }

  // ── Case B: Link an existing account ────────────────────────────────────

  const localAccount = await findUserByEmail(googleEmail);

  if (localAccount) {
    if (
      localAccount.google_id &&
      localAccount.google_id !== googleSub
    ) {
      res.status(409).json({
        success: false,
        message:
          'This email is already associated with a different Google account.',
      });
      return;
    }

    if (!localAccount.google_id) {
      await linkGoogleAccount(localAccount.id, googleSub);
    }

    const token = jwt.sign(
      {
        id: localAccount.id,
        email: localAccount.email,
        role: localAccount.role,
      },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRY }
    );

    res.json({
      success: true,
      token,
      user: {
        id: localAccount.id,
        email: localAccount.email,
        role: localAccount.role,
      },
      linked: true,
    });

    return;
  }

  // ── Case C: New Google user without a selected role ─────────────────────

  if (role === undefined || role === null) {
    res.json({
      success: true,
      needs_role: true,
      email: googleEmail,
      name: googleName,
    });

    return;
  }

  // ── Validate role ───────────────────────────────────────────────────────

  if (role !== 'candidate' && role !== 'recruiter') {
    res.status(400).json({
      success: false,
      message: 'role must be "candidate" or "recruiter"',
    });

    return;
  }

  // ── Case D: New Google user with a valid role ────────────────────────────

  try {
    await verifyGoogleToken(idToken, clientId);
  } catch (error) {
    console.error('Google token re-verification error:', error);

    res.status(401).json({
      success: false,
      message: 'Google token verification failed',
    });

    return;
  }

  try {
    const newId = await createGoogleUser(
      googleEmail,
      googleSub,
      role
    );

    // Initialize the user's profile.

    try {
      if (role === 'candidate') {
        await upsertCandidateProfile(newId, {
          full_name: googleName || null,
          phone: null,
          location: null,
          years_of_experience: null,
          education_level: null,
        });
      } else {
        await upsertCompanyProfile(newId, {
          company_name: googleName
            ? `${googleName}'s Organization`
            : 'My Organization',
          description: null,
          website: null,
          location: null,
        });
      }
    } catch (profileError) {
      console.error(
        'Google user profile initialization error:',
        profileError
      );
    }

    const token = jwt.sign(
      {
        id: newId,
        email: googleEmail,
        role,
      },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRY }
    );

    res.status(201).json({
      success: true,
      token,
      user: {
        id: newId,
        email: googleEmail,
        role,
      },
      isNewUser: true,
    });
  } catch (err: unknown) {
    if (isDuplicateKeyError(err)) {
      res.status(409).json({
        success: false,
        message:
          'Account already exists. Please try signing in again.',
      });

      return;
    }

    console.error('Google sign-in database error:', err);

    throw err;
  }
}
