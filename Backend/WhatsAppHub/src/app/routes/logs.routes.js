import express from 'express';
import { listLogs, createLog } from '../controllers/logs.controller.js';
import { requireSession } from '../middlewares/session.middleware.js';

const router = express.Router();

router.get('/api/logs', requireSession, listLogs);
// Allow creating logs without session (webhooks) but you can change to requireSession if needed
router.post('/api/logs', createLog);

export default router;
