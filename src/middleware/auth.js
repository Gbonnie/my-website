const jwt = require('jsonwebtoken');
const dbModule = require('../../database/db');

const JWT_SECRET = 'admin_system_jwt_secret_key_2024';
const JWT_EXPIRES_IN = '24h';

function getDb() {
  return dbModule.getDb();
}

function generateToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

function authenticate(req, res, next) {
  const token = req.headers['authorization']?.replace('Bearer ', '') || req.cookies.token;
  const db = getDb();
  
  if (!token) {
    return res.status(401).json({ code: 401, message: '未登录，请先登录', data: null });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ code: 401, message: '登录已过期，请重新登录', data: null });
  }

  db.get('SELECT id, username, role, status FROM users WHERE id = ?', [decoded.id], (err, user) => {
    if (err || !user || user.status !== 'enabled') {
      return res.status(401).json({ code: 401, message: '账号已失效', data: null });
    }
    req.user = user;
    next();
  });
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ code: 403, message: '无权限访问此页面', data: null });
  }
  next();
}

module.exports = {
  generateToken,
  verifyToken,
  authenticate,
  requireAdmin
};
