import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  createJobHandler,
  getMyJobs,
  getJob,
  updateJobHandler,
  deleteJobHandler,
  getJobSkillsHandler,
  searchJobsHandler,
} from '../controllers/job.controller.js';

const router = Router();

// Recruiter-only mutations
router.post('/', authMiddleware, requireRole('recruiter'), createJobHandler);
router.get('/mine', authMiddleware, requireRole('recruiter'), getMyJobs);
router.put('/:id', authMiddleware, requireRole('recruiter'), updateJobHandler);
router.delete('/:id', authMiddleware, requireRole('recruiter'), deleteJobHandler);

// Authenticated job search — registered before /:id so the literal root path
// is matched without consuming a param segment.
router.get('/', authMiddleware, searchJobsHandler);

// Both roles can read a single job and its skills — registered after /mine and /
// so literal paths match first before the /:id param route.
router.get('/:id/skills', authMiddleware, getJobSkillsHandler);
router.get('/:id', authMiddleware, getJob);

export default router;
