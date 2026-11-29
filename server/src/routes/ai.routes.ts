import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { matchHandler } from '../controllers/ai.controller.js';

const router = Router();

// POST /api/ai/match/:jobId  — candidate only
router.post('/match/:jobId', authMiddleware, requireRole('candidate'), matchHandler);

export default router;
