const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

// 数据库文件路径
const dbPath = path.join(__dirname, '../data/server.db');
const db = new Database(dbPath);

// 开启WAL模式提升并发性能
db.pragma('journal_mode = WAL');

// 初始化表结构
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user', -- user | admin
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS site_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blog_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        author TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// 初始化管理员账号 (仅在首次运行时检查)
const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('leostam');
if (!adminExists) {
    // ⚠️ 请修改此处密码为你们的独特密码
    const uniquePassword = 'Leostam@2026#Admin';
    const hash = bcrypt.hashSync(uniquePassword, 12);

    db.prepare('INSERT INTO users (username, password, role) VALUES (?, ?, ?)').run(
        'leostam', hash, 'admin'
    );
    console.log('✅ 超级管理员 leostam 已初始化');
}

// 初始化默认站点配置
const defaultConfigs = {
    'server_ip': 'mc.leostam.top',
    'qq_group': '待设置',
    'intro': '欢迎来到 Leostam 生电服务器，这里是红石与技术的殿堂。',
    'overworld_coords': '出生点: 0, 64, 0',
    'nether_coords': '地狱枢纽: 0, 32, 0',
    'end_coords': '末地城: 1000, 50, 1000',
    'staff_list': '腐竹: leostam | 内务: iced_Galaxy'
};

const upsertConfig = db.prepare('INSERT OR IGNORE INTO site_config (key, value) VALUES (?, ?)');
for (const [key, value] of Object.entries(defaultConfigs)) {
    upsertConfig.run(key, value);
}

module.exports = db;