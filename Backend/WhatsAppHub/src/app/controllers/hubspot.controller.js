import axios from 'axios';
import qs from 'qs';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import HubSpotService from '../services/hubspotService.js';
import { User } from '../models/User.js';
import { TempCode } from '../models/TempCode.js';
import { Token } from '../models/Token.js';
import crypto from 'crypto';

dotenv.config();

let accessToken = '';
let refreshToken = '';

const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const SCOPE = process.env.SCOPE || 'crm.objects.contacts.read crm.objects.contacts.write crm.objects.deals.read crm.objects.deals.write';
const REDIRECT_URI = process.env.REDIRECT_URI || `http://localhost:${process.env.PORT || 3000}/oauth-callback`;

export const installHubspot = (req, res) => {
  console.log('🚀 Iniciando flujo OAuth de HubSpot');
  console.log(`Client ID: ${CLIENT_ID}`);
  
  const authUrl = `https://app.hubspot.com/oauth/authorize` +
    `?client_id=${encodeURIComponent(CLIENT_ID)}` +
    `&scope=${encodeURIComponent(SCOPE)}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}`;
  res.redirect(authUrl);
};

export const oauthCallback = async (req, res) => {
  const authorizationCode = req.query.code;
  if (!authorizationCode) {
    return res.status(400).json({ error: 'Authorization code no encontrado' });
  }

  try {
    const body = qs.stringify({
      grant_type: 'authorization_code',
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      code: authorizationCode
    });
    const headers = { 'content-type': 'application/x-www-form-urlencoded' };
    console.log('Request body (form-urlencoded):', body);
    console.log('Request headers:', headers);
    const tokenResponse = await axios.post('https://api.hubapi.com/oauth/v1/token', body, { headers });

    accessToken = tokenResponse.data.access_token;
    refreshToken = tokenResponse.data.refresh_token;

  console.log('🎉 Tokens obtenidos exitosamente');
      console.log('Token response data (trunc):', {
        access_token: tokenResponse.data.access_token ? tokenResponse.data.access_token.substring(0, 20) + '...' : null,
        refresh_token: tokenResponse.data.refresh_token ? tokenResponse.data.refresh_token.substring(0, 20) + '...' : null,
        expires_in: tokenResponse.data.expires_in,
        scope: tokenResponse.data.scope,
        portalId: tokenResponse.data.portalId || tokenResponse.data.hub_id
      });

    // Determinar portalId desde la respuesta y dejarlo disponible en todo el scope
    const portalIdFromToken = tokenResponse.data.portalId || tokenResponse.data.hub_id || null;
    console.debug('[oauthCallback] portalIdFromToken:', portalIdFromToken);

    // Persistir tokens en DB (siempre que tengamos valores)
    try {
      const expiresIn = tokenResponse.data.expires_in; // segundos
        // Intento de upsert, si falla intentamos create para obtener error más claro
        try {
          const upsertResult = await Token.upsert({
            portalId: portalIdFromToken,
            accessToken: accessToken,
            refreshToken: refreshToken,
            expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
            scopes: tokenResponse.data.scope || null,
            tokenType: tokenResponse.data.token_type || null
          });
          console.log('Tokens guardados en DB (hubspot.controller) portalId:', portalIdFromToken, 'upsertResult:', upsertResult);
        } catch (upErr) {
          console.warn('Upsert falló, intentando create. Error:', upErr.message || upErr);
          const created = await Token.create({
            portalId: portalIdFromToken,
            accessToken: accessToken,
            refreshToken: refreshToken,
            expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
            scopes: tokenResponse.data.scope || null,
            tokenType: tokenResponse.data.token_type || null
          });
          console.log('Token creado con id:', created.id);
        }
    } catch (dbErr) {
      console.error('Error guardando tokens en DB (hubspot.controller):', dbErr);
    }

    // Crear/actualizar usuario mínimo en DB usando account-info
    let hubPortalId = null;
    let extractedCompanyName = null;
    let extractedCompanyEmail = null;
    try {
      const accountResp = await axios.get('https://api.hubapi.com/account-info/v3/details', { headers: { Authorization: `Bearer ${accessToken}` } });
      const account = accountResp.data || {};
      hubPortalId = account.portalId || account.portal_id || account.hub_id || null;

      // Intentar extraer nombre/email de varios lugares posibles en la respuesta
      extractedCompanyName = account.name || account.portalName || account.companyName || account.company_name || account.portal_name || null;
      extractedCompanyEmail = account.email || account.portalEmail || account.billing?.email || account.primaryOwner?.email || account.owner?.email || account.contactEmail || null;

      console.debug('[oauthCallback] account-info extracted', { hubPortalId, extractedCompanyName, extractedCompanyEmail });
    } catch (err) {
      console.warn('No se pudo obtener account-info:', err.message || err);
    }

    let user = null;
    if (hubPortalId) {
      user = await User.findOne({ where: { hubPortalId } });
      if (!user) {
        // Crear usuario con nombre/email si están disponibles
        user = await User.create({ hubPortalId, name: extractedCompanyName || null, email: extractedCompanyEmail || null });
      } else {
        // Actualizar datos si están vacíos y los pudimos extraer
        const updates = {};
        if ((!user.name || user.name === '') && extractedCompanyName) updates.name = extractedCompanyName;
        if ((!user.email || user.email === '') && extractedCompanyEmail) updates.email = extractedCompanyEmail;
        if (Object.keys(updates).length) {
          try {
            await user.update(updates);
            console.debug('[oauthCallback] Updated user with account-info', updates);
          } catch (uErr) {
            console.warn('[oauthCallback] Failed updating user with account-info:', uErr.message || uErr);
          }
        }
      }
    } else {
      // fallback: crear usuario anónimo (intentar incluir nombre/email si llegaron)
      user = await User.create({ hubPortalId: null, name: extractedCompanyName || null, email: extractedCompanyEmail || null });
    }

    // Generar temp code y guardarlo
    const tempCode = crypto.randomBytes(20).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 1000); // 1 minuto
    await TempCode.create({ code: tempCode, userId: user.id, expiresAt });

    // Firmar un JWT de sesión para login automático usando portalId (si lo tenemos)
    try {
      const sessionPayload = { portalId: portalIdFromToken || null, userId: user.id };
      const sessionToken = jwt.sign(sessionPayload, process.env.SESSION_SECRET || 'dev_secret', { expiresIn: '2h' });
      // Poner cookie HttpOnly para que el frontend esté autenticado automáticamente
      res.cookie('session', sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 2 * 60 * 60 * 1000 // 2 horas
      });
      console.debug('[oauthCallback] session cookie set for portalId:', portalIdFromToken, 'userId:', user.id);
    } catch (cookieErr) {
      console.warn('No se pudo firmar/poner cookie de sesión automática:', cookieErr.message || cookieErr);
    }

    // Construir la URL del frontend garantizando la ruta /dashboard/conexiones
    const frontendBase = process.env.FRONTEND_URL || 'http://localhost:3001';
    const frontend = new URL('/dashboard/conexiones', frontendBase).toString();
    // Redirigir con temp code (frontend puede usar temp para intercambio si lo necesita)
    return res.redirect(`${frontend}?temp=${tempCode}`);
  } catch (error) {
    console.error('❌ Error en OAuth callback:', error.response?.data || error.message);
    res.status(500).json({ error: 'Error en OAuth callback', details: error.response?.data || error.message });
  }
};

export const getHome = async (req, res) => {
  if (!accessToken) {
    return res.json({
      message: 'WhatsAppHub - Integración con HubSpot',
      status: 'not_authenticated',
      install_url: '/install'
    });
  }

  try {
    const accountResponse = await axios.get('https://api.hubapi.com/account-info/v3/details', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    const contactsResponse = await axios.get('https://api.hubapi.com/crm/v3/objects/contacts?limit=1', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    res.json({
      status: 'authenticated',
      account: accountResponse.data,
      sampleContact: contactsResponse.data.results[0] || 'No contacts found'
    });
  } catch (error) {
    res.json({
      status: 'authenticated_with_errors',
      error: 'Error consultando HubSpot API'
    });
  }
};

export const getContacts = async (req, res) => {
  if (!accessToken) return res.status(401).json({ error: 'No autenticado con HubSpot' });

  try {
    const hubspot = new HubSpotService(accessToken);
    const contacts = await hubspot.getContacts(20);
    res.json({ success: true, contacts: contacts.results });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo contactos', details: error.message });
  }
};

export const hubspotWebhook = (req, res) => {
  console.log('📨 Webhook de HubSpot recibido:', JSON.stringify(req.body, null, 2));
  res.sendStatus(200);
};

// Devuelve cuentas/token guardados en la base de datos. Protegido por requireSession en routes.
export const getAccounts = async (req, res) => {
  try {
    // Si existe req.session con portalId, limitar la consulta a ese portal
    const filter = {};
    if (req.session && req.session.portalId) {
      filter.where = { portalId: req.session.portalId };
    }

    const tokens = await Token.findAll(filter);

    // Mapear a un formato simple que el frontend puede consumir
    const accounts = tokens.map(t => ({
      id: t.id,
      portalId: t.portalId,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt
    }));

    return res.json({ success: true, accounts });
  } catch (err) {
    console.error('Error en getAccounts:', err);
    return res.status(500).json({ error: 'Error obteniendo cuentas' });
  }
};

// Devuelve la información mínima de la 'empresa' (nombre y email) usando la sesión
export const getCompany = async (req, res) => {
  try {
    const session = req.session || {};

    // Preferir userId si está disponible
    let user = null;
    if (session.userId) {
      user = await User.findByPk(session.userId);
    }

    // Si no hay user por userId, intentar por portalId
    if (!user && session.portalId) {
      user = await User.findOne({ where: { hubPortalId: session.portalId } });
    }

    if (!user) return res.status(404).json({ success: false, error: 'company not found' });

    return res.json({ success: true, company: { name: user.name || null, email: user.email || null, hubPortalId: user.hubPortalId } });
  } catch (err) {
    console.error('Error en getCompany:', err);
    return res.status(500).json({ success: false, error: 'server error' });
  }
};
