const express = require('express');
const bcrypt = require('bcryptjs');
const dbModule = require('../../database/db');
const { generateToken, authenticate } = require('../middleware/auth');

const router = express.Router();

function getDb() {
  return dbModule.getDb();
}

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const db = getDb();

  if (!username || !password) {
    return res.json({ code: 1003, message: '请输入账号和密码', data: null });
  }

  db.get('SELECT id, username, password_hash, role, status FROM users WHERE username = ?', [username], async (err, user) => {
    if (err) {
      console.error('❌ 登录查询失败:', err);
      return res.json({ code: 1001, message: '账号或密码错误', data: null });
    }

    if (!user) {
      return res.json({ code: 1001, message: '账号或密码错误', data: null });
    }

    if (user.status !== 'enabled') {
      return res.json({ code: 1002, message: '当前账号已停用', data: null });
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.json({ code: 1001, message: '账号或密码错误', data: null });
    }

    db.run('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);

    const token = generateToken(user);
    res.cookie('token', token, { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 });

    db.run(
      'INSERT INTO operation_log (operator_username, operation_type, target_username, detail) VALUES (?, ?, ?, ?)',
      [user.username, 'LOGIN', user.username, `用户 ${user.username} 登录系统`]
    );

    res.json({
      code: 0,
      message: 'success',
      data: {
        token,
        userInfo: {
          id: user.id,
          username: user.username,
          role: user.role
        }
      }
    });
  });
});

router.post('/logout', authenticate, (req, res) => {
  const db = getDb();
  db.run(
    'INSERT INTO operation_log (operator_username, operation_type, target_username, detail) VALUES (?, ?, ?, ?)',
    [req.user.username, 'LOGOUT', req.user.username, `用户 ${req.user.username} 退出登录`]
  );

  res.clearCookie('token');
  res.json({ code: 0, message: '退出成功', data: null });
});

router.post('/change-password', authenticate, async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const db = getDb();

  if (!oldPassword || !newPassword) {
    return res.json({ code: 1003, message: '请输入旧密码和新密码', data: null });
  }

  if (newPassword.length < 6) {
    return res.json({ code: 1004, message: '新密码长度不少于6位', data: null });
  }

  db.get('SELECT password_hash FROM users WHERE id = ?', [req.user.id], async (err, user) => {
    if (err || !user) {
      return res.json({ code: 1005, message: '用户不存在', data: null });
    }

    const isValid = await bcrypt.compare(oldPassword, user.password_hash);
    if (!isValid) {
      return res.json({ code: 1006, message: '旧密码错误', data: null });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    db.run(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newHash, req.user.id]
    );

    db.run(
      'INSERT INTO operation_log (operator_username, operation_type, target_username, detail) VALUES (?, ?, ?, ?)',
      [req.user.username, 'CHANGE_SELF_PASSWORD', req.user.username, `用户 ${req.user.username} 修改本人密码`]
    );

    res.clearCookie('token');
    res.json({ code: 0, message: '密码修改成功，请重新登录', data: null });
  });
});

module.exports = router;
