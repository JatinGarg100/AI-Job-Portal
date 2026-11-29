import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { getProfile, updateProfile } from '../controllers/candidate.controller.js';

const router = Router();
router.use(authMiddleware);
router.use(requireRole('candidate'));
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
export default router;
