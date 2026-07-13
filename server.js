const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const path = require('path');
const util = require('minecraft-server-util');
const db = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

// 视图引擎配置
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session配置 (使用SQLite存储，重启不丢失登录态)
app.use(session({
    store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, 'data') }),
    secret: 'leostam_mc_secret_key_2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 } // 7天
}));

// 全局中间件：获取站点配置供所有页面使用
app.use((req, res, next) => {
    const configs = db.prepare('SELECT key, value FROM site_config').all();
    res.locals.site = {};
    configs.forEach(c => res.locals.site[c.key] = c.value);
    res.locals.user = req.session.user || null;
    next();
});

// 首页路由 (含实时Ping)
app.get('/', async (req, res) => {
    let serverStatus = { online: false, players: 0, max: 0, motd: '' };
    try {
        const status = await util.status('mc.leostam.top', 25565, { timeout: 3000 });
        serverStatus = {
            online: true,
            players: status.players.online,
            max: status.players.max,
            motd: status.motd.clean
        };
    } catch (err) {
        console.error('Ping失败:', err.message);
    }

    // 获取最新博客
    const posts = db.prepare('SELECT * FROM blog_posts ORDER BY created_at DESC LIMIT 5').all();

    res.render('index', { status: serverStatus, posts });
});

// 挂载子路由 (后续Part提供)
try {
    app.use('/auth', require('./routes/auth'));
    app.use('/admin', require('./routes/admin'));
    app.use('/quiz', require('./routes/quiz'));
} catch (e) {
    console.warn('⚠️ 部分路由文件尚未创建，请继续获取后续代码:', e.message);
}

app.listen(PORT, () => {
    console.log(`🚀 Leostam MC Site running at http://localhost:${PORT}`);
});