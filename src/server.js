const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const db = require('../database/db');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const { verifyToken } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '../public')));

app.get('/', (req, res) => {
  const token = req.cookies.token;
  if (!token || !verifyToken(token)) {
    res.redirect('/login');
    return;
  }
  res.redirect('/home');
});

app.get('/login', (req, res) => {
  const token = req.cookies.token;
  if (token && verifyToken(token)) {
    res.redirect('/home');
    return;
  }
  res.render('login');
});

app.get('/home', (req, res) => {
  const token = req.cookies.token;
  if (!token || !verifyToken(token)) {
    res.redirect('/login');
    return;
  }

  const decoded = verifyToken(token);
  res.render('home', { user: decoded });
});

app.get('/admin', (req, res) => {
  const token = req.cookies.token;
  if (!token || !verifyToken(token)) {
    res.redirect('/login');
    return;
  }

  const decoded = verifyToken(token);
  if (decoded.role !== 'admin') {
    res.redirect('/home');
    return;
  }

  res.render('admin', { user: decoded });
});

app.get('/settings', (req, res) => {
  const token = req.cookies.token;
  if (!token || !verifyToken(token)) {
    res.redirect('/login');
    return;
  }

  const decoded = verifyToken(token);
  res.render('settings', { user: decoded });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

app.get('*', (req, res) => {
  res.status(404).render('error', { message: '页面未找到' });
});

async function startServer() {
  try {
    await db.initDatabase();
    await db.createTables();
    await db.initAdminUser();
    await db.initSystemConfig();

    app.listen(PORT, () => {
      console.log(`🌐 服务器运行在 http://localhost:${PORT}`);
      console.log(`📋 默认管理员账号: admin/admin`);
    });
  } catch (err) {
    console.error('❌ 服务器启动失败:', err);
    process.exit(1);
  }
}

startServer();
