const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'travel-duo-dev-secret-key-2026';

function getConfiguredAdminEmail() {
  return (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
}

function isStrictAdminUser(user) {
  if (!user) return false;
  const configured = getConfiguredAdminEmail();
  if (!configured) return false;
  return user.role === 'admin' && String(user.email || '').toLowerCase().trim() === configured;
}

function signToken(userId) {
  return jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: '30d' });
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  if (req.cookies && req.cookies.td_token) {
    return req.cookies.td_token;
  }
  return null;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Please sign in to continue.' });
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Account not found.' });
    }
    if (user.isBanned) {
      return res.status(403).json({ message: 'This account has been suspended.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
}

async function requireAdmin(req, res, next) {
  await requireAuth(req, res, () => {
    if (!isStrictAdminUser(req.user)) {
      return res.status(403).json({ message: 'Access denied. Administrator privileges required.' });
    }
    next();
  });
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user && !user.isBanned) req.user = user;
    }
  } catch {
    // Ignore invalid tokens on optional routes
  }
  next();
}

module.exports = {
  signToken,
  requireAuth,
  requireAdmin,
  optionalAuth,
  getConfiguredAdminEmail,
  isStrictAdminUser,
};
