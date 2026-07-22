const express = require('express');
const bcrypt = require('bcryptjs');
const dbModule = require('../../database/db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

function getDb() {
  return dbModule.getDb();
}

router.get('/config/home-message', authenticate, (req, res) => {
  const db = getDb();
  db.get('SELECT config_value, updated_by, updated_at FROM system_config WHERE config_key = ?', ['home_message'], (err, config) => {
    if (err) {
      return res.json({ code: 1005, message: '查询配置失败', data: null });
    }

    res.json({
      code: 0,
      message: 'success',
      data: {
        homeMessage: config?.config_value || '',
        updatedBy: config?.updated_by || '',
        updatedAt: config?.updated_at || ''
      }
    });
  });
});

router.put('/config/home-message', authenticate, requireAdmin, (req, res) => {
  const { homeMessage } = req.body;
  const db = getDb();

  if (!homeMessage || homeMessage.trim() === '') {
    return res.json({ code: 1003, message: '文案不能为空', data: null });
  }

  db.run(
    'INSERT OR REPLACE INTO system_config (config_key, config_value, updated_by, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)',
    ['home_message', homeMessage.trim(), req.user.username],
    (err) => {
      if (err) {
        return res.json({ code: 1005, message: '保存失败', data: null });
      }

      db.run(
        'INSERT INTO operation_log (operator_username, operation_type, target_username, detail) VALUES (?, ?, ?, ?)',
        [req.user.username, 'UPDATE_HOME_MESSAGE', null, `管理员 ${req.user.username} 更新首页文案`]
      );

      res.json({ code: 0, message: '保存成功', data: null });
    }
  );
});

router.get('/users', authenticate, requireAdmin, (req, res) => {
  const { username, role, status, pageNum = 1, pageSize = 10 } = req.query;
  const db = getDb();

  let sql = 'SELECT id, username, role, status, created_at, updated_at, last_login_at FROM users WHERE 1=1';
  const params = [];

  if (username) {
    sql += ' AND username LIKE ?';
    params.push(`%${username}%`);
  }
  if (role) {
    sql += ' AND role = ?';
    params.push(role);
  }
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }

  sql += ' ORDER BY created_at DESC';

  const offset = (pageNum - 1) * pageSize;
  const countSql = sql.replace(/SELECT.*FROM/, 'SELECT COUNT(*) as total FROM');

  db.get(countSql, params, (countErr, countResult) => {
    if (countErr) {
      return res.json({ code: 1005, message: '查询失败', data: null });
    }

    const total = countResult?.total || 0;

    sql += ' LIMIT ? OFFSET ?';
    params.push(parseInt(pageSize), offset);

    db.all(sql, params, (err, users) => {
      if (err) {
        return res.json({ code: 1005, message: '查询失败', data: null });
      }

      res.json({
        code: 0,
        message: 'success',
        data: {
          list: users,
          pageNum: parseInt(pageNum),
          pageSize: parseInt(pageSize),
          total
        }
      });
    });
  });
});

router.post('/users', authenticate, requireAdmin, async (req, res) => {
  const { username, password, role, status } = req.body;
  const db = getDb();

  if (!username || !password || !role || !status) {
    return res.json({ code: 1003, message: '请填写完整信息', data: null });
  }

  if (password.length < 6) {
    return res.json({ code: 1004, message: '密码长度不少于6位', data: null });
  }

  db.get('SELECT id FROM users WHERE username = ?', [username], async (err, existing) => {
    if (err) {
      return res.json({ code: 1005, message: '操作失败', data: null });
    }

    if (existing) {
      return res.json({ code: 1007, message: '用户名已存在', data: null });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    db.run(
      'INSERT INTO users (username, password_hash, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
      [username, passwordHash, role, status],
      function(err) {
        if (err) {
          return res.json({ code: 1005, message: '创建失败', data: null });
        }

        db.run(
          'INSERT INTO operation_log (operator_username, operation_type, target_username, detail) VALUES (?, ?, ?, ?)',
          [req.user.username, 'CREATE_USER', username, `管理员 ${req.user.username} 创建账号 ${username}`]
        );

        res.json({ code: 0, message: '创建成功', data: { id: this.lastID } });
      }
    );
  });
});

router.put('/users/:id', authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { username, role, status } = req.body;
  const db = getDb();

  if (!username || !role || !status) {
    return res.json({ code: 1003, message: '请填写完整信息', data: null });
  }

  if (parseInt(id) === req.user.id && role !== 'admin') {
    return res.json({ code: 1008, message: '不允许修改自己的管理员角色', data: null });
  }

  db.get('SELECT id, role FROM users WHERE id = ?', [id], (err, user) => {
    if (err || !user) {
      return res.json({ code: 1005, message: '用户不存在', data: null });
    }

    if (user.role === 'admin') {
      db.get('SELECT COUNT(*) as count FROM users WHERE role = ? AND status = ?', ['admin', 'enabled'], (countErr, result) => {
        if (countErr) {
          return res.json({ code: 1005, message: '操作失败', data: null });
        }

        if (result.count <= 1 && (role !== 'admin' || status !== 'enabled')) {
          return res.json({ code: 1009, message: '禁止删除或禁用最后一个管理员账号', data: null });
        }

        executeUpdate();
      });
    } else {
      executeUpdate();
    }

    function executeUpdate() {
      db.run(
        'UPDATE users SET username = ?, role = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [username, role, status, id],
        (err) => {
          if (err) {
            return res.json({ code: 1005, message: '更新失败', data: null });
          }

          db.run(
            'INSERT INTO operation_log (operator_username, operation_type, target_username, detail) VALUES (?, ?, ?, ?)',
            [req.user.username, 'UPDATE_USER', username, `管理员 ${req.user.username} 更新账号 ${username}`]
          );

          res.json({ code: 0, message: '更新成功', data: null });
        }
      );
    }
  });
});

router.post('/users/:id/reset-password', authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;
  const db = getDb();

  if (!newPassword) {
    return res.json({ code: 1003, message: '请输入新密码', data: null });
  }

  if (newPassword.length < 6) {
    return res.json({ code: 1004, message: '密码长度不少于6位', data: null });
  }

  db.get('SELECT username FROM users WHERE id = ?', [id], async (err, user) => {
    if (err || !user) {
      return res.json({ code: 1005, message: '用户不存在', data: null });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    db.run(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [passwordHash, id],
      (err) => {
        if (err) {
          return res.json({ code: 1005, message: '重置失败', data: null });
        }

        db.run(
          'INSERT INTO operation_log (operator_username, operation_type, target_username, detail) VALUES (?, ?, ?, ?)',
          [req.user.username, 'RESET_PASSWORD', user.username, `管理员 ${req.user.username} 重置账号 ${user.username} 密码`]
        );

        res.json({ code: 0, message: '密码重置成功', data: null });
      }
    );
  });
});

module.exports = router;
