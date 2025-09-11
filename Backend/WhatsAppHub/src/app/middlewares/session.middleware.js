import jwt from 'jsonwebtoken';

// Middleware que verifica la cookie 'session' y expone req.session
export const requireSession = (req, res, next) => {
  try {
    const token = req.cookies?.session || req.headers['authorization']?.replace(/^Bearer\s+/, '') || null;
    if (!token) {
      console.debug('[requireSession] no session token present. cookies:', Object.keys(req.cookies || {}).join(','), 'authHeader:', !!req.headers['authorization']);
      return res.status(401).json({ error: 'No session token' });
    }

    const secret = process.env.SESSION_SECRET || 'dev_secret';
    let payload;
    try {
      payload = jwt.verify(token, secret);
    } catch (vErr) {
      console.debug('[requireSession] token verify failed:', vErr.message);
      return res.status(401).json({ error: 'Invalid session' });
    }
    // Attach session payload to req
    req.session = payload;
    console.debug('[requireSession] session verified, payload keys:', Object.keys(payload));
    return next();
  } catch (err) {
    console.error('Session verification error unexpected:', err.message || err);
    return res.status(401).json({ error: 'Invalid session' });
  }
};

export default requireSession;
