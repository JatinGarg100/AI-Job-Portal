import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  getCompanyProfile,
  updateCompanyProfile,
} from '../controllers/recruiter.controller.js';

const router = Router();
router.use(authMiddleware);
router.use(requireRole('recruiter'));

router.get('/company', getCompanyProfile);
router.put('/company', updateCompanyProfile);

export default router;
