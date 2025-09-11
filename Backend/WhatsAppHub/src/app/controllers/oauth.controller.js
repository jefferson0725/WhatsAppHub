import axios from 'axios';
import qs from 'qs';
import { hubspotConfig } from '../../config/hubspot.config.js';
import { Token } from '../models/Token.js';
import { User } from '../models/User.js';
import jwt from 'jsonwebtoken';

// Cliente axios dedicado para el intercambio de tokens con logging
const axiosToken = axios.create();
axiosToken.interceptors.request.use((cfg) => {
  try {
    console.log('--- axiosToken request ---');
    console.log('URL:', cfg.url);
    console.log('Method:', cfg.method);
    console.log('Final headers:', cfg.headers);
    console.log('Final data:', cfg.data);
  } catch (e) {
    console.warn('Error al loguear request axiosToken', e.message);
  }
  return cfg;
}, (err) => Promise.reject(err));
axiosToken.interceptors.response.use((r) => r, (err) => {
  if (err.response) {
    console.error('--- axiosToken response error ---');
    console.error('Status:', err.response.status);
    console.error('Headers:', err.response.headers);
    console.error('Data:', err.response.data);
  }
  return Promise.reject(err);
});

let accessToken = '';
let refreshToken = '';

export const install = (req, res) => {
  const scopePart = hubspotConfig.scope ? `&scope=${encodeURIComponent(hubspotConfig.scope)}` : '';
  const authUrl = `https://app.hubspot.com/oauth/authorize?client_id=${encodeURIComponent(
    hubspotConfig.clientId
  )}&redirect_uri=${encodeURIComponent(hubspotConfig.redirectUri)}${scopePart}`;

  console.log('🚀 Iniciando flujo OAuth de HubSpot');
  console.log(`Client ID: ${hubspotConfig.clientId}`);
  console.log('Install URL:', authUrl);

  return res.redirect(authUrl);
};

export const oauthCallback = async (req, res) => {
  const authorizationCode = req.query.code;
  if (!authorizationCode) {
    return res.status(400).json({ error: 'Authorization code no encontrado' });
  };
  console.log('--- OAuth callback diagnostics ---');
  console.log('hubspotConfig:', {
    clientId: hubspotConfig?.clientId,
    clientSecretPresent: !!hubspotConfig?.clientSecret,
    redirectUri: hubspotConfig?.redirectUri,
    scope: hubspotConfig?.scope
  });
  console.log('authorizationCode:', authorizationCode);

  try {
    const params = qs.stringify({
      grant_type: 'authorization_code',
      client_id: hubspotConfig.clientId,
      client_secret: hubspotConfig.clientSecret,
      redirect_uri: hubspotConfig.redirectUri,
      code: authorizationCode
    });

    // muestra lo que se va a enviar
    console.log('Request body (form-urlencoded):', params);
    // Añadimos Accept y forzamos transformRequest para enviar exactamente el string
    const headers = {
      'content-type': 'application/x-www-form-urlencoded',
      'accept': 'application/json'
    };
    console.log('Request headers:', headers);

    // Intentos secuenciales: 1) axios + qs.stringify, 2) axios + URLSearchParams, 3) fetch
    let tokenResponse;

    // Intento 1
    try {
      console.log('Intento 1: enviar qs.stringify con transformRequest');
      tokenResponse = await axiosToken.post('https://api.hubapi.com/oauth/v1/token', params, {
        headers,
        transformRequest: [(data) => data]
      });
      console.log('Intento 1 OK');
    } catch (err1) {
      console.warn('Intento 1 falló:', err1.response?.status || err1.message);

      // Intento 2
      try {
  console.log('Intento 2: enviar URLSearchParams con axios');
        const up = new URLSearchParams();
        up.append('grant_type', 'authorization_code');
        up.append('client_id', hubspotConfig.clientId);
        up.append('client_secret', hubspotConfig.clientSecret);
        up.append('redirect_uri', hubspotConfig.redirectUri);
        up.append('code', authorizationCode);
        console.log('Request body (URLSearchParams):', up.toString());
  tokenResponse = await axiosToken.post('https://api.hubapi.com/oauth/v1/token', up.toString(), { headers });
        console.log('Intento 2 OK');
      } catch (err2) {
        console.warn('Intento 2 falló:', err2.response?.status || err2.message);

        // Intento 3: fetch nativo
        try {
          console.log('Intento 3: usar fetch nativo con URLSearchParams');
          const up3 = new URLSearchParams();
          up3.append('grant_type', 'authorization_code');
          up3.append('client_id', hubspotConfig.clientId);
          up3.append('client_secret', hubspotConfig.clientSecret);
          up3.append('redirect_uri', hubspotConfig.redirectUri);
          up3.append('code', authorizationCode);
          const fetchResp = await fetch('https://api.hubapi.com/oauth/v1/token', {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded', 'accept': 'application/json' },
            body: up3.toString()
          });
          const rawBody = await fetchResp.text();
          console.log('Intento 3 status:', fetchResp.status);
          console.log('Intento 3 raw body:', rawBody);
          if (!fetchResp.ok) throw new Error(`Intento 3 fallo HTTP ${fetchResp.status}`);
          // intentar parsear JSON
          const parsed = JSON.parse(rawBody);
          tokenResponse = { status: fetchResp.status, data: parsed };
          console.log('Intento 3 OK');
        } catch (err3) {
          console.error('Intento 3 falló:', err3.response?.status || err3.message || err3);
          throw err3;
        }
      }
    }

    console.log('Token response status:', tokenResponse.status);
    console.log('Token response data:', tokenResponse.data);

    accessToken = tokenResponse.data.access_token;
    refreshToken = tokenResponse.data.refresh_token;
    const expiresIn = tokenResponse.data.expires_in; // en segundos
    const scopes = tokenResponse.data.scope || hubspotConfig.scope;

    // Persistir en DB (upsert por portalId si está disponible)
    // HubSpot puede devolver hub_id o portalId; intentamos tomar lo que venga
    const portalId = tokenResponse.data.portalId || tokenResponse.data.hub_id || null;
    try {
      await Token.upsert({
        portalId,
        accessToken,
        refreshToken,
        expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
        scopes,
        tokenType: tokenResponse.data.token_type || null
      });
      console.log('Tokens guardados en DB (portalId):', portalId);
    } catch (dbErr) {
      console.error('Error guardando tokens en DB:', dbErr);
    }

    // Intentar obtener account-info para enriquecer/crear User y obtener name/email
    let hubPortalId = portalId;
    let extractedCompanyName = null;
    let extractedCompanyEmail = null;
    try {
      const accountResp = await axios.get('https://api.hubapi.com/account-info/v3/details', { headers: { Authorization: `Bearer ${accessToken}` } });
      const account = accountResp.data || {};
      // log keys to help debugging without dumping tokens
      try {
        console.debug('[oauthController] account-info keys:', Object.keys(account));
      } catch (kErr) {
        console.debug('[oauthController] account-info logging error');
      }

      hubPortalId = account.portalId || account.portal_id || account.hub_id || hubPortalId;

      // Try many possible fields where HubSpot may put a display name
      extractedCompanyName = (
        account.name || account.portalName || account.companyName || account.company_name || account.portal_name ||
        account.account?.name || account.account?.portalName || account.account?.portal_name || account.info?.portalName ||
        account.info?.name || account.accountInfo?.name || null
      );

      // Email may be nested under billing, primaryOwner, owner, contact, or account settings
      extractedCompanyEmail = (
        account.email || account.portalEmail || account.billing?.email || account.primaryOwner?.email || account.owner?.email ||
        account.contactEmail || account.account?.billing?.email || account.account?.primaryOwner?.email || null
      );

      console.debug('[oauthController] account-info extracted (maybe nulls)', { hubPortalId, extractedCompanyName: !!extractedCompanyName, extractedCompanyEmail: !!extractedCompanyEmail });
    } catch (acctErr) {
      console.warn('[oauthController] could not fetch account-info:', acctErr.message || acctErr);
    }

    // Si no hubo name/email extraídos, intentar endpoints alternativos: owners (para email) y companies (para name)
    try {
      if (!extractedCompanyEmail) {
        const ownersResp = await axios.get('https://api.hubapi.com/crm/v3/owners', { headers: { Authorization: `Bearer ${accessToken}` } });
        const owners = ownersResp.data?.results || ownersResp.data || [];
        if (Array.isArray(owners) && owners.length) {
          const firstOwner = owners.find(o => o.email) || owners[0];
          if (firstOwner) {
            extractedCompanyEmail = firstOwner.email || extractedCompanyEmail;
            if (!extractedCompanyName) {
              const ownerName = [firstOwner.firstName, firstOwner.lastName].filter(Boolean).join(' ').trim();
              if (ownerName) extractedCompanyName = ownerName;
            }
          }
        }
      }
    } catch (ownersErr) {
      console.debug('[oauthController] owners fallback failed:', ownersErr.message || ownersErr);
    }

    try {
      if (!extractedCompanyName) {
        // request common properties that could provide a display name
        const compsResp = await axios.get('https://api.hubapi.com/crm/v3/objects/companies?limit=1&properties=name,domain,website', { headers: { Authorization: `Bearer ${accessToken}` } });
        const firstCompany = compsResp.data?.results?.[0];
        if (firstCompany && firstCompany.properties) {
          extractedCompanyName = firstCompany.properties.name || firstCompany.properties.domain || firstCompany.properties.website || null;
        }
      }
    } catch (companiesErr) {
      console.debug('[oauthController] companies fallback failed:', companiesErr.message || companiesErr);
    }

    // Crear/actualizar usuario mínimo usando hubPortalId
    let user = null;
    try {
      if (hubPortalId) {
        user = await User.findOne({ where: { hubPortalId } });
        if (!user) {
          user = await User.create({ hubPortalId, name: extractedCompanyName || null, email: extractedCompanyEmail || null });
          console.log('[oauthController] Created minimal user for portalId', hubPortalId, 'userId:', user.id);
        } else {
          const updates = {};
          if ((!user.name || user.name === '') && extractedCompanyName) updates.name = extractedCompanyName;
          if ((!user.email || user.email === '') && extractedCompanyEmail) updates.email = extractedCompanyEmail;
          if (Object.keys(updates).length) {
            await user.update(updates);
            console.debug('[oauthController] Updated user with account-info', updates);
          }
        }
      }
    } catch (userErr) {
      console.warn('[oauthController] error creating/updating user:', userErr.message || userErr);
    }

    // Crear JWT de sesión corto para el frontend; incluir userId si lo tenemos
    const sessionPayload = { portalId, ...(user ? { userId: user.id } : {}) };
    const sessionToken = jwt.sign(sessionPayload, process.env.SESSION_SECRET || 'dev_secret', { expiresIn: '15m' });

  // Setear cookie HttpOnly y redirigir al frontend a /dashboard/conexiones
  const frontendBase = process.env.FRONTEND_URL || 'http://localhost:3001';
  const frontend = new URL('/dashboard/conexiones', frontendBase).toString();
    res.cookie('session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000 // 15 minutos
    });

    return res.redirect(frontend);
  } catch (error) {
    // Loguea todo el error posible
    console.error('❌ Error en OAuth callback - detalle completo:');
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Headers:', error.response.headers);
      console.error('Data:', error.response.data);
    } else {
      console.error('Error message:', error.message);
    }
    console.error(error.stack);

    return res.status(500).json({
      error: 'Error en OAuth callback',
      details: error.response?.data || error.message
    });
  }
};

export const getTokens = () => ({ accessToken, refreshToken });