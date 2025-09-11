import { Router } from 'express';
import {
  installHubspot,
  oauthCallback,
  getHome,
  getContacts,
  hubspotWebhook,
  getAccounts,
  getCompany
} from '../controllers/hubspot.controller.js';
import requireSession from '../middlewares/session.middleware.js';

const router = Router();

// Rutas OAuth
router.get('/install', installHubspot);
router.get('/oauth-callback', oauthCallback);

// Home / Estado
router.get('/', getHome);

// API HubSpot
router.get('/api/contacts', getContacts);
router.get('/api/accounts', requireSession, getAccounts);
router.get('/api/company', requireSession, getCompany);

// Webhook HubSpot
router.post('/hubspot-webhook', hubspotWebhook);

export default router;
