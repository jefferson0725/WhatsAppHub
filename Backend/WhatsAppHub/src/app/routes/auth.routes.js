import { Router } from 'express';
import { exchangeTemp, me } from '../controllers/auth.controller.js';
import { loginByPortal } from '../controllers/auth.controller.js';
import requireSession from '../middlewares/session.middleware.js';

const router = Router();
router.post('/auth/exchange-temp', exchangeTemp);
router.post('/auth/login-portal', loginByPortal);
router.get('/auth/me', requireSession, me);

export default router;
