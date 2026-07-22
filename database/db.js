const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'admin_system.db');

let db = null;

function initDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('❌ 数据库连接失败:', err);
        reject(err);
        return;
      }
      console.log('✅ 数据库连接成功');
      resolve();
    });
  });
}

function createTables() {
  return new Promise((resolve, reject) => {
    const usersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username VARCHAR(50) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'user',
        status VARCHAR(20) NOT NULL DEFAULT 'enabled',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_login_at DATETIME
      )
    `;

    const configTable = `
      CREATE TABLE IF NOT EXISTS system_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        config_key VARCHAR(100) NOT NULL UNIQUE,
        config_value TEXT NOT NULL,
        updated_by VARCHAR(50) NOT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;

    const logTable = `
      CREATE TABLE IF NOT EXISTS operation_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operator_username VARCHAR(50) NOT NULL,
        operation_type VARCHAR(50) NOT NULL,
        target_username VARCHAR(50),
        detail TEXT,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;

    db.serialize(() => {
      db.run(usersTable, (err) => {
        if (err) {
          reject(err);
          return;
        }
      });

      db.run(configTable, (err) => {
        if (err) {
          reject(err);
          return;
        }
      });

      db.run(logTable, (err) => {
        if (err) {
          reject(err);
          return;
        }
      });

      db.run('PRAGMA journal_mode = WAL;', () => {
        console.log('✅ 数据表创建成功');
        resolve();
      });
    });
  });
}

async function initAdminUser() {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM users WHERE username = ?', ['admin'], async (err, row) => {
      if (err) {
        reject(err);
        return;
      }

      if (row) {
        console.log('ℹ️ 管理员账号已存在，跳过初始化');
        resolve();
        return;
      }

      const passwordHash = await bcrypt.hash('admin', 10);
      db.run(
        'INSERT INTO users (username, password_hash, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        ['admin', passwordHash, 'admin', 'enabled'],
        (err) => {
          if (err) {
            reject(err);
            return;
          }
          console.log('✅ 默认管理员账号初始化成功: admin/admin');
          resolve();
        }
      );
    });
  });
}

async function initSystemConfig() {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM system_config WHERE config_key = ?', ['home_message'], (err, row) => {
      if (err) {
        reject(err);
        return;
      }

      if (row) {
        console.log('ℹ️ 首页文案配置已存在，跳过初始化');
        resolve();
        return;
      }

      db.run(
        'INSERT INTO system_config (config_key, config_value, updated_by, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)',
        ['home_message', '欢迎使用后台管理系统', 'admin'],
        (err) => {
          if (err) {
            reject(err);
            return;
          }
          console.log('✅ 系统配置初始化成功');
          resolve();
        }
      );
    });
  });
}

function getDb() {
  return db;
}

module.exports = {
  initDatabase,
  createTables,
  initAdminUser,
  initSystemConfig,
  getDb
};
