import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import {
  getNotificationsHandler,
  getUnreadCountHandler,
  markReadHandler,
  markAllReadHandler,
  deleteNotificationHandler,
} from '../controllers/notification.controller.js';

const router = Router();

// All notification routes require authentication
router.use(authMiddleware);

// Literal sub-paths registered before /:id parameter routes
router.get('/unread-count', getUnreadCountHandler);
router.patch('/read-all', markAllReadHandler);
router.get('/', getNotificationsHandler);
router.patch('/:id/read', markReadHandler);
router.delete('/:id', deleteNotificationHandler);

export default router;
