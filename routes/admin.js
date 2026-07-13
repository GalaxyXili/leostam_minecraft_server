const express = require('express');
const router = express.Router();
const db = require('../config/db');

// 🔒 管理员权限校验中间件
function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(403).json({ error: '无权访问：需要管理员权限' });
    }
    next();
}

// 所有后台路由均需校验
router.use(requireAdmin);

// 获取当前站点配置
router.get('/config', (req, res) => {
    const configs = db.prepare('SELECT key, value FROM site_config').all();
    const result = {};
    configs.forEach(c => result[c.key] = c.value);
    res.json(result);
});

// 批量更新站点配置
router.post('/config', (req, res) => {
    const updates = req.body; // { server_ip: "...", intro: "..." }
    const stmt = db.prepare('UPDATE site_config SET value = ? WHERE key = ?');

    const transaction = db.transaction((data) => {
        for (const [key, value] of Object.entries(data)) {
            stmt.run(String(value), key);
        }
    });

    try {
        transaction(updates);
        res.json({ success: true, message: '配置已更新' });
    } catch (err) {
        res.status(500).json({ error: '更新失败: ' + err.message });
    }
});

// 获取博客列表（后台用，返回全部）
router.get('/posts', (req, res) => {
    const posts = db.prepare('SELECT * FROM blog_posts ORDER BY created_at DESC').all();
    res.json(posts);
});

// 发布新博客
router.post('/posts', (req, res) => {
    const { title, content } = req.body;
    if (!title || !content) return res.status(400).json({ error: '标题和内容不能为空' });

    const author = req.session.user.username;
    const result = db.prepare('INSERT INTO blog_posts (title, content, author) VALUES (?, ?, ?)').run(title, content, author);
    res.json({ success: true, id: result.lastInsertRowid, message: '发布成功' });
});

// 删除博客
router.delete('/posts/:id', (req, res) => {
    db.prepare('DELETE FROM blog_posts WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: '已删除' });
});

// 获取用户列表（脱敏）
router.get('/users', (req, res) => {
    const users = db.prepare('SELECT id, username, role, created_at FROM users ORDER BY created_at DESC').all();
    res.json(users);
});

// 渲染后台面板页面
router.get('/', (req, res) => {
    res.render('admin/dashboard', { user: req.session.user });
});

module.exports = router;