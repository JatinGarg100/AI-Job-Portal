import { Request, Response, NextFunction } from 'express';
import { AuthPayload } from './auth.middleware.js';

/**
 * requireRole(...roles) — returns middleware that passes only if
 * the authenticated user's role is in the allowed list.
 *
 * Usage:
 *   router.get('/candidate-only', authMiddleware, requireRole('candidate'), handler)
 *   router.get('/recruiter-only', authMiddleware, requireRole('recruiter'), handler)
 */
export function requireRole(
  ...roles: Array<AuthPayload['role']>
): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      // authMiddleware should have run first; guard defensively
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: `Access denied — requires role: ${roles.join(' or ')}`,
      });
      return;
    }
    next();
  };
}
