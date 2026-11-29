
import multer from 'multer';
import { Router, Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { upload } from '../config/multer.js';
import {
  uploadResume,
  getActiveResumeHandler,
  getAnalysis,
  retryAnalysis,
} from '../controllers/resume.controller.js';

const router = Router();

router.use(authMiddleware);
router.use(requireRole('candidate'));

router.post('/upload', upload.single('resume'), uploadResume);
router.get('/active', getActiveResumeHandler);
router.get('/analysis', getAnalysis);
router.post('/analysis/retry', retryAnalysis);

// Multer error handler — must be the last middleware in this router
router.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Resume upload middleware error:', err);

    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({
        success: false,
        message: 'File size must not exceed 5 MB',
      });
      return;
    }

    if (
      err instanceof Error &&
      err.message === 'Only PDF files are accepted'
    ) {
      res.status(400).json({
        success: false,
        message: 'Only PDF files are accepted',
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Unknown upload error',
    });
  }
);

export default router;
