import { Router } from 'express';
import { register, login, googleSignIn } from '../controllers/auth.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

// Public routes
router.post('/register', register);
router.post('/login', login);
router.post('/google', googleSignIn);

// Protected — any authenticated user
router.get('/me', authMiddleware, (req, res) => {
  res.json({ success: true, user: req.user });
});

// Protected — candidate only (Phase 3 verification only)
router.get('/test/candidate', authMiddleware, requireRole('candidate'), (_req, res) => {
  res.json({ success: true, message: 'Candidate access confirmed' });
});

// Protected — recruiter only (Phase 3 verification only)
router.get('/test/recruiter', authMiddleware, requireRole('recruiter'), (_req, res) => {
  res.json({ success: true, message: 'Recruiter access confirmed' });
});

export default router;
