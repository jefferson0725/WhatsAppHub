import { TempCode } from '../models/TempCode.js';
import { User } from '../models/User.js';
import jwt from 'jsonwebtoken';
import requireSession from '../middlewares/session.middleware.js';

export const exchangeTemp = async (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'code required' });

  const temp = await TempCode.findOne({ where: { code } });
  if (!temp) return res.status(404).json({ error: 'temp code not found' });
  if (temp.used) return res.status(400).json({ error: 'temp code already used' });
  if (temp.expiresAt && new Date() > temp.expiresAt) return res.status(400).json({ error: 'temp code expired' });

  const user = await User.findByPk(temp.userId);
  if (!user) return res.status(404).json({ error: 'user not found' });

  // mark used
  temp.used = true;
  await temp.save();

  const token = jwt.sign({ userId: user.id }, process.env.SESSION_SECRET || 'dev_secret', { expiresIn: '1h' });
  // Set cookie HttpOnly so frontend is authenticated automatically
  try {
    // si el user tiene hubPortalId podemos incluirlo en el token para mayor info
    const payload = { userId: user.id };
    if (user.hubPortalId) payload.portalId = user.hubPortalId;
    const tokenWithPortal = jwt.sign(payload, process.env.SESSION_SECRET || 'dev_secret', { expiresIn: '1h' });
    res.cookie('session', tokenWithPortal, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000 // 1 hour
    });
    console.debug('[exchangeTemp] set session cookie for userId:', user.id, 'portalId:', user.hubPortalId);
  } catch (cookieErr) {
    console.warn('No se pudo poner cookie en exchangeTemp:', cookieErr.message || cookieErr);
  }

  return res.json({ success: true, token });
};

export default { exchangeTemp };

// Iniciar sesión por portalId: si hay Token o User asociado, crear JWT y cookie de sesión
export const loginByPortal = async (req, res) => {
  const { portalId } = req.body;
  if (!portalId) return res.status(400).json({ error: 'portalId required' });

  try {
    // Buscar token por portalId
    const { Token } = await import('../models/Token.js');
    const { User } = await import('../models/User.js');

    const tokenRow = await Token.findOne({ where: { portalId } });
    let user = null;
    if (tokenRow) {
      // intentar encontrar user por hubPortalId igual al portalId
      user = await User.findOne({ where: { hubPortalId: portalId } });
    } else {
      // si no hay token, intentar buscar usuario con hubPortalId
      user = await User.findOne({ where: { hubPortalId: portalId } });
    }

    // Si no existe usuario, crear uno mínimo para poder devolver userId y vincular sesión
    if (!user) {
      try {
        user = await User.create({ hubPortalId: portalId });
        console.log('Usuario mínimo creado para portalId', portalId, 'userId:', user.id);
      } catch (createErr) {
        console.warn('No se pudo crear usuario mínimo:', createErr.message || createErr);
      }
    }

    // Build session payload
    const payload = { portalId };
    if (user) payload.userId = user.id;

    const sessionToken = jwt.sign(payload, process.env.SESSION_SECRET || 'dev_secret', { expiresIn: '2h' });

    // Set cookie y redirigir al dashboard (frontend debe leer cookie)
    res.cookie('session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 2 * 60 * 60 * 1000
    });

    return res.json({ success: true, portalId, userId: user ? user.id : null });
  } catch (error) {
    console.error('Error en loginByPortal:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

// Devuelve la sesión actual (protegido por requireSession)
export const me = async (req, res) => {
  try {
  const session = req.session || null;
    if (!session) return res.status(401).json({ error: 'No session' });

    // Si se tiene userId, devolver usuario mínimo
    let user = null;
    if (session.userId) {
      const { User } = await import('../models/User.js');
      user = await User.findByPk(session.userId);
    }

  console.debug('[me] returning session for portalId:', session.portalId, 'userId:', session.userId);
  return res.json({ success: true, session, user });
  } catch (err) {
    console.error('Error en me:', err);
    return res.status(500).json({ error: 'server error' });
  }
};
