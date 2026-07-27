import express from 'express';
import { getActivityLogs } from '../controllers/activityLogController.js';
import protect from '../middleware/authMiddleware.js';

const router = express.Router();

// GET /api/activity-logs - Retrieve enterprise activity logs
router.get('/', protect, getActivityLogs);

export default router;
