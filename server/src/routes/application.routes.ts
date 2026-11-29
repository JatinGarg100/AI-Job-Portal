import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import {
  applyHandler,
  getMyApplicationsHandler,
  getSavedJobsHandler,
  saveJobHandler,
  unsaveJobHandler,
  getJobApplicantsHandler,
  updateStatusHandler,
  getApplicationTimelineHandler,
  withdrawApplicationHandler,
} from '../controllers/application.controller.js';

const router = Router();

// All application routes require authentication
router.use(authMiddleware);

// ─── Shared timeline route (verified by ownership in handler) ───────────────
router.get('/:id/timeline', getApplicationTimelineHandler);

// ─── Candidate routes ─────────────────────────────────────────────────────────
// Literal paths (/mine, /saved, /save/:id, /:id/withdraw) are registered BEFORE
// the dynamic /:id param route so they are never captured by the param matcher.

router.get('/mine',           requireRole('candidate'), getMyApplicationsHandler);
router.get('/my',             requireRole('candidate'), getMyApplicationsHandler);
router.get('/saved',          requireRole('candidate'), getSavedJobsHandler);
router.post('/save/:id',      requireRole('candidate'), saveJobHandler);
router.delete('/save/:id',    requireRole('candidate'), unsaveJobHandler);
router.patch('/:id/withdraw', requireRole('candidate'), withdrawApplicationHandler);
router.post('/:id/withdraw',  requireRole('candidate'), withdrawApplicationHandler);
router.post('/:id',           requireRole('candidate'), applyHandler);

// ─── Recruiter routes ─────────────────────────────────────────────────────────
// /job/:id (literal segment "job") is registered before /:id/status so there
// is no ambiguity between the two param segments.

router.get('/job/:id',             requireRole('recruiter'), getJobApplicantsHandler);
router.get('/jobs/:id/applicants', requireRole('recruiter'), getJobApplicantsHandler);
router.patch('/:id/status',        requireRole('recruiter'), updateStatusHandler);

export default router;
