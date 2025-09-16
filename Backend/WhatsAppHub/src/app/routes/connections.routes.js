import express from 'express';
import {
  listConnections,
  getConnection,
  createConnection,
  updateConnection,
  deleteConnection
} from '../controllers/connections.controller.js';
import { requireSession } from '../middlewares/session.middleware.js';

const router = express.Router();

router.get('/api/connections', requireSession, listConnections);
router.get('/api/connections/:id', requireSession, getConnection);
router.post('/api/connections', requireSession, createConnection);
router.put('/api/connections/:id', requireSession, updateConnection);
router.delete('/api/connections/:id', requireSession, deleteConnection);

export default router;
