const fs = require('fs');
const csv = require('csv-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// 데이터베이스 파일 경로
const dbPath = path.resolve(__dirname, 'database.sqlite');
const csvPath = path.resolve(__dirname, 'data.csv');

// SQLite 데이터베이스 연결
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('데이터베이스 연결 실패:', err.message);
    } else {
        console.log('SQLite 데이터베이스에 성공적으로 연결되었습니다.');
    }
});

// 테이블 생성 쿼리
const createTableQuery = `
CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emp_id TEXT,
    corporation TEXT,
    sector TEXT,
    division TEXT,
    team TEXT,
    role TEXT,
    name TEXT,
    position TEXT,
    category TEXT,
    field1 TEXT,
    field2 TEXT,
    join_date TEXT,
    birth_date TEXT
)
`;

// CSV 데이터를 DB에 삽입하는 함수
function importCSVtoDB() {
    // 먼저 기존 테이블을 비우거나 생성합니다.
    db.serialize(() => {
        db.run('DROP TABLE IF EXISTS employees');
        db.run(createTableQuery, (err) => {
            if (err) {
                console.error('테이블 생성 실패:', err.message);
                return;
            }
            console.log('employees 테이블이 준비되었습니다. CSV 데이터를 삽입합니다...');
            
            // 데이터 삽입 준비 (id는 AUTOINCREMENT이므로 생략)
            const stmt = db.prepare('INSERT INTO employees (emp_id, corporation, sector, division, team, role, name, position, category, field1, field2, join_date, birth_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            
            let rowCount = 0;

            // CSV 파일 읽기
            if (!fs.existsSync(csvPath)) {
                console.error(`오류: ${csvPath} 파일을 찾을 수 없습니다. 엑셀을 CSV로 저장하여 동일한 폴더에 'data.csv' 이름으로 넣어주세요.`);
                process.exit(1);
            }

            fs.createReadStream(csvPath)
                .pipe(csv())
                .on('data', (row) => {
                    // CSV의 컬럼명과 매핑 (사번,법인,부문,본부,팀,직책,성명,직위,구분,분야1,분야2,입사일자,생년월일)
                    stmt.run(
                        row['사번'] || '',
                        row['법인'] || '',
                        row['부문'] || '',
                        row['본부'] || '',
                        row['팀'] || '',
                        row['직책'] || '',
                        row['성명'] || '',
                        row['직위'] || '',
                        row['구분'] || '',
                        row['분야1'] || '',
                        row['분야2'] || '',
                        row['입사일자'] || '',
                        row['생년월일'] || ''
                    );
                    rowCount++;
                })
                .on('end', () => {
                    stmt.finalize();
                    console.log(`총 ${rowCount}명의 데이터 삽입이 완료되었습니다.`);
                    db.close();
                });
        });
    });
}

// 스크립트 실행
importCSVtoDB();
