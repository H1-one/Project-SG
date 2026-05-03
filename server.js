const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 데이터베이스 파일 경로
const dbPath = path.resolve(__dirname, 'database.sqlite');

// 정적 파일 서빙 (프론트엔드 파일들)
app.use(express.static(path.join(__dirname, 'public')));

// API 라우트: 모든 직원 데이터 가져오기
app.get('/api/employees', (req, res) => {
    const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
        if (err) {
            console.error('데이터베이스 연결 실패:', err.message);
            return res.status(500).json({ error: 'Database connection failed' });
        }
    });

    // 모든 직원 데이터 조회
    const query = 'SELECT * FROM employees ORDER BY corporation, sector, division, team, role, name';
    
    db.all(query, [], (err, rows) => {
        if (err) {
            console.error('데이터 조회 실패:', err.message);
            return res.status(500).json({ error: 'Failed to retrieve data' });
        }
        res.json(rows);
    });

    db.close();
});

// 서버 시작
app.listen(PORT, () => {
    console.log(`서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
});
