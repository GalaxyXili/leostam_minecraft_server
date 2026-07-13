const express = require('express');
const router = express.Router();
const db = require('../config/db');

// 📝 生电特性题库 (10题，单选/判断)
const QUIZ_QUESTIONS = [
    { id: 1, q: "在Java版中，以下哪个方块不能被活塞推动？", options: ["黑曜石", "粘液块", "蜂蜜块", "混凝土粉末"], answer: 0 },
    { id: 2, q: "一个标准漏斗矿车在满载时，每秒最多能传输多少个物品？", options: ["2.5个", "3.75个", "5个", "10个"], answer: 1 },
    { id: 3, q: "以下哪种生物不会被常规的伤害药水伤害？", options: ["僵尸", "末影人", "亡灵生物(如骷髅)", "苦力怕"], answer: 2 },
    { id: 4, q: "红石比较器在'减法模式'下，若侧边信号强度大于后端输入，输出为？", options: ["0", "1", "15", "保持原值"], answer: 0 },
    { id: 5, q: "村民繁殖需要满足的条件不包括？", options: ["有足够的床", "有足够的食物", "必须处于白天", "必须有工作站点"], answer: 2 },
    { id: 6, q: "以下哪个Y坐标是主世界铁矿石生成最密集的区域(1.18+)？", options: ["Y=64", "Y=16", "Y=-16", "Y=232"], answer: 2 },
    { id: 7, q: "TNT复制机通常利用了什么特性？", options: ["区块加载延迟", "珊瑚扇瞬刻更新", "粘液块推拉时序", "侦测器BUD"], answer: 1 },
    { id: 8, q: "水流可以推动掉落物，但无法推动以下哪种实体？", options: ["经验球", "箭矢", "玩家", "鸡蛋"], answer: 2 },
    { id: 9, q: "附魔台周围摆放书架最多能获得多少级附魔？", options: ["15级", "30级", "45级", "50级"], answer: 1 },
    { id: 10, q: "在下界使用床会发生什么？", options: ["设置重生点", "爆炸并造成伤害", "正常睡觉", "无反应"], answer: 1 }
];

// 获取题目列表 (不返回答案)
router.get('/questions', (req, res) => {
    const safeQuestions = QUIZ_QUESTIONS.map(({ id, q, options }) => ({ id, q, options }));
    res.json(safeQuestions);
});

// 提交答卷
router.post('/submit', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: '请先登录后再测试' });

    // 检查是否已通过 (已通过则无需重答)
    const passed = db.prepare('SELECT score FROM quiz_records WHERE user_id = ? AND score >= 80 ORDER BY created_at DESC LIMIT 1').get(req.session.user.id);
    if (passed) return res.json({ alreadyPassed: true, score: passed.score });

    // 简单防刷：同一用户每分钟只能提交一次
    const recent = db.prepare('SELECT id FROM quiz_records WHERE user_id = ? AND created_at > datetime("now", "-1 minute")').get(req.session.user.id);
    if (recent) return res.status(429).json({ error: '操作过于频繁，请1分钟后再试' });

    const { answers } = req.body; // { 1: 0, 2: 1, ... }
    if (!answers || Object.keys(answers).length !== QUIZ_QUESTIONS.length) {
        return res.status(400).json({ error: '请完成所有题目' });
    }

    let score = 0;
    QUIZ_QUESTIONS.forEach(q => {
        if (answers[q.id] === q.answer) score += 10;
    });

    // 记录成绩
    db.prepare('INSERT INTO quiz_records (user_id, score) VALUES (?, ?)').run(req.session.user.id, score);

    const isPassed = score >= 80;
    const qqGroup = isPassed ? db.prepare('SELECT value FROM site_config WHERE key = "qq_group"').get()?.value : null;

    res.json({
        score,
        passed: isPassed,
        qqGroup,
        message: isPassed ? '🎉 恭喜通过！欢迎加入Leostam生电社区' : '❌ 未通过(需≥80分)，请复习生电知识后重试'
    });
});

// 渲染测试页面
router.get('/', (req, res) => {
    res.render('quiz', { user: req.session.user });
});

module.exports = router;