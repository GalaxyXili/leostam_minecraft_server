const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');

// 注册
router.post('/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: '用户名和密码不能为空' });
    if (password.length < 6) return res.status(400).json({ error: '密码至少6位' });

    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (exists) return res.status(409).json({ error: '用户名已存在' });

    const hash = bcrypt.hashSync(password, 12);
    db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run(username, hash);
    res.json({ success: true, message: '注册成功，请登录' });
});

// 登录
router.post('/login', (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);

    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: '用户名或密码错误' });
    }

    req.session.user = { id: user.id, username: user.username, role: user.role };
    res.json({ success: true, role: user.role });
});

// 登出
router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// 修改密码 (需登录)
router.post('/change-password', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: '未登录' });
    const { oldPassword, newPassword } = req.body;

    const user = db.prepare('SELECT password FROM users WHERE id = ?').get(req.session.user.id);
    if (!bcrypt.compareSync(oldPassword, user.password)) {
        return res.status(403).json({ error: '原密码错误' });
    }

    const hash = bcrypt.hashSync(newPassword, 12);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, req.session.user.id);
    res.json({ success: true, message: '密码修改成功' });
});

module.exports = router;