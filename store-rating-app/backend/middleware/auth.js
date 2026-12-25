const jwt = require('jsonwebtoken');
const { User } = require('../models');

// Ensure JWT secret is configured at startup
if (!process.env.JWT_SECRET) {
  // Throwing here will crash the app early, making the misconfiguration obvious
  throw new Error('JWT_SECRET environment variable is not set');
}

// Verifies the JWT and attaches the authenticated user to req.user
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ message: 'Authentication token missing' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (verifyError) {
      // Provide a more specific message for expired tokens
      if (verifyError.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'Authentication token expired' });
      }
      return res.status(401).json({ message: 'Invalid authentication token' });
    }

    const user = await User.findByPk(decoded.id, {
      attributes: { exclude: ['password'] },
    });

    if (!user) {
      return res.status(401).json({ message: 'User no longer exists' });
    }

    req.user = user;
    next();
  } catch (err) {
    // Unexpected errors
    return res.status(500).json({ message: 'Authentication middleware error', error: err.message });
  }
}

// Restricts a route to one or more roles, e.g. authorize('ADMIN')
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to perform this action' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };