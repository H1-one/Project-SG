document.addEventListener('DOMContentLoaded', () => {
    // DOM 요소
    const ceoContainer = document.getElementById('ceo-container');
    const summaryContainer = document.getElementById('summary-container');
    const hqContainer = document.getElementById('hq-container');
    const fieldContainer = document.getElementById('field-container');

    // 법인별 매핑 및 순서
    const CORP_ORDER = ['세통', '세영', '케이탑'];
    const CORP_CLASS = {
        '세통': 'corp-a',
        '세영': 'corp-b',
        '케이탑': 'corp-c'
    };
    
    function getCorpClass(corpName) {
        return CORP_CLASS[corpName] || 'corp-b';
    }

    // 데이터 가져오기
    fetch('/api/employees')
        .then(response => response.json())
        .then(data => {
            renderOrgChart(data);
        })
        .catch(error => {
            console.error('Error fetching data:', error);
            document.getElementById('orgChartCanvas').innerHTML = '<h2 style="padding: 20px;">데이터를 불러오는데 실패했습니다.</h2>';
        });

    function renderOrgChart(employees) {
        // 이름이 없거나 비어있는 데이터(CSV의 빈 줄 등)를 완전히 제외
        employees = employees.filter(emp => emp.name && emp.name.trim() !== '');

        // 데이터 분류
        let ceoMembers = [];
        let hqMembers = [];
        let fieldMembers = [];

        // 통계용 카운터
        const stats = {
            total: employees.length,
            hq: 0,
            field: 0,
            byCorp: { '세통': {hq:0, field:0}, '세영': {hq:0, field:0}, '케이탑': {hq:0, field:0} }
        };

        employees.forEach(emp => {
            const corp = emp.corporation || '';
            const category = emp.category || '';
            const role = emp.role || '';
            const position = emp.position || '';

            // 1. 최고 경영자 판별 (직위가 '회장'인 최상위 1명만)
            if (position === '회장' && ceoMembers.length === 0) {
                ceoMembers.push(emp);
                // 회장님도 상근으로 간주하여 통계 포함
                stats.hq++;
                if (stats.byCorp[corp]) stats.byCorp[corp].hq++;
                return;
            }

            // 2. 상근/비상근 분류
            if (category === '상근') {
                hqMembers.push(emp);
                stats.hq++;
                if (stats.byCorp[corp]) stats.byCorp[corp].hq++;
                
                // 건설ENG부문의 경우 하단 자격 파악 표를 위해 상근자도 fieldMembers에 중복 포함
                if (emp.sector === '건설ENG부문') {
                    fieldMembers.push(emp);
                }
            } else {
                // 비상근, 현장, 대기, 자격 등
                fieldMembers.push(emp);
                stats.field++;
                if (stats.byCorp[corp]) stats.byCorp[corp].field++;
            }
        });

        // ==========================================
        // 1. 대표이사 / 회장 렌더링
        // ==========================================
        // 직위 '회장'이 먼저 오도록 정렬
        ceoMembers.sort((a, b) => (a.position === '회장' ? -1 : 1));
        
        let ceoHtml = `<div style="display:flex; gap: 10px;">`;
        ceoMembers.forEach(emp => {
            const corpName = emp.corporation ? emp.corporation : '세통';
            const corpBadge = `<span class="corp-ceo">[${corpName}]</span>`;
            ceoHtml += `
                <div class="ceo-card">
                    <div class="m-info">
                        ${corpBadge}
                        <span class="name">${emp.name}</span> 
                        <span class="pos">${emp.position || emp.role}</span>
                    </div>
                </div>
            `;
        });
        ceoHtml += `</div>`;
        ceoContainer.innerHTML = ceoHtml;

        // ==========================================
        // 2. 요약 통계표 렌더링
        // ==========================================
        let summaryHtml = `
            <div class="summary-subtitle">총원: ${stats.total}명 (본사 ${stats.hq}명 / 감리·면허·비상근 ${stats.field}명) | 범례: [세통] > [세영] > [케이탑]</div>
            <table class="summary-table">
                <thead>
                    <tr>
                        <th rowspan="2">구분</th>
                        <th colspan="3">법인별</th>
                        <th colspan="3">인원분포</th>
                    </tr>
                    <tr>
                        <th>세통</th><th>세영</th><th>케이탑</th>
                        <th>상근</th><th>비상근</th><th>계</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="total-row">
                        <td>총계</td>
                        <td style="color:#0284c7;">${stats.byCorp['세통'].hq + stats.byCorp['세통'].field}</td>
                        <td style="color:#475569;">${stats.byCorp['세영'].hq + stats.byCorp['세영'].field}</td>
                        <td style="color:#b45309;">${stats.byCorp['케이탑'].hq + stats.byCorp['케이탑'].field}</td>
                        <td>${stats.hq}</td>
                        <td>${stats.field}</td>
                        <td style="color:#0f172a;">${stats.total}</td>
                    </tr>
                </tbody>
            </table>
        `;
        summaryContainer.innerHTML = summaryHtml;

        // ==========================================
        // 3. 본사 (상근) 조직도 렌더링
        // ==========================================
        
        // 법인 정렬 순서 (세통 -> 세영 -> 케이탑)
        const CORP_ORDER = { '세통': 1, '세영': 2, '케이탑': 3 };
        
        // 직위 정렬 순서 (높은 직위 -> 낮은 직위)
        // 회사 내규에 따라 직위가 추가되면 이 배열에 적어주기만 하면 됩니다.
        const POS_ORDER = {
            '회장': 1, '부회장': 2, '사장': 3, '부사장': 4, 
            '전무': 5, '상무': 6, '이사': 7, 
            '부장': 8, '차장': 9, '과장': 10, '대리': 11, '주임': 12, '사원': 13
        };

        function sortMembersByCorp(a, b) {
            // 1순위: 법인 정렬
            const corpA = CORP_ORDER[a.corporation] || 99;
            const corpB = CORP_ORDER[b.corporation] || 99;
            if (corpA !== corpB) return corpA - corpB;
            
            // 2순위: 직위 정렬
            // a.position 또는 a.title 등에 직위가 저장되어 있다고 가정합니다.
            const posA = POS_ORDER[a.position] || 99;
            const posB = POS_ORDER[b.position] || 99;
            if (posA !== posB) return posA - posB;

            // 3순위: 이름 가나다순 정렬
            return a.name.localeCompare(b.name);
        }

        // 부문 > 본부 > 팀 트리 구성
        const tree = {};
        hqMembers.forEach(emp => {
            const sector = emp.sector || '기타부문';
            const div = emp.division || '직속';
            const team = emp.team || '소속없음';
            const roles = [emp.role, emp.role2].filter(Boolean);
            if (roles.length === 0) roles.push('팀원');

            // --- 1. 부문 (Sector) 통계 및 구조 ---
            if (!tree[sector]) tree[sector] = { total: 0, byCorp: {'세통':0, '세영':0, '케이탑':0}, heads: [], divs: {} };
            tree[sector].total++;
            if (tree[sector].byCorp[emp.corporation] !== undefined) tree[sector].byCorp[emp.corporation]++;

            // 부문장 처리
            if (roles.includes('부문장') || (roles.includes('대표이사') && emp.sector !== '')) {
                tree[sector].heads.push({ ...emp, displayRole: roles.includes('대표이사') ? '대표이사' : '부문장' });
            }

            // 본부에 속할 수 있는 조건: 부문장/대표이사 외에 본부나 팀 레벨의 역할이 있는지 확인
            const hasDivLevelRole = roles.includes('본부장') || roles.includes('본부장대우');
            const hasTeamLevelRole = roles.some(r => !['부문장', '대표이사', '본부장', '본부장대우'].includes(r));
            if (!hasDivLevelRole && !hasTeamLevelRole) return;

            // --- 2. 본부 (Division) 통계 및 구조 ---
            if (!tree[sector].divs[div]) tree[sector].divs[div] = { total: 0, byCorp: {'세통':0, '세영':0, '케이탑':0}, heads: [], teams: {} };

            tree[sector].divs[div].total++;
            if (tree[sector].divs[div].byCorp[emp.corporation] !== undefined) tree[sector].divs[div].byCorp[emp.corporation]++;

            // 본부장 처리
            if (roles.includes('본부장') || roles.includes('본부장대우')) {
                if (team === '컨설팅팀') {
                    // 컨설팅팀 소속 본부장은 본부 레벨이 아닌 팀 리더로 배정
                } else {
                    tree[sector].divs[div].heads.push({ ...emp, displayRole: roles.includes('본부장') ? '본부장' : '본부장대우' });
                }
            }

            // --- 3. 팀 (Team) 통계 및 구조 ---
            const isDivHeadInConsulting = (roles.includes('본부장') || roles.includes('본부장대우')) && team === '컨설팅팀';
            const hasTeamRole = roles.includes('팀장') || isDivHeadInConsulting || (!roles.includes('본부장') && !roles.includes('본부장대우') && !roles.includes('부문장'));
            
            if (!hasTeamRole) return;

            if (!tree[sector].divs[div].teams[team]) tree[sector].divs[div].teams[team] = { total: 0, byCorp: {'세통':0, '세영':0, '케이탑':0}, heads: [], members: [] };
            tree[sector].divs[div].teams[team].total++;
            if (tree[sector].divs[div].teams[team].byCorp[emp.corporation] !== undefined) tree[sector].divs[div].teams[team].byCorp[emp.corporation]++;

            // 팀장/본부장(컨설팅팀) 처리
            if (roles.includes('팀장')) {
                tree[sector].divs[div].teams[team].heads.push({ ...emp, displayRole: '팀장' });
            } else if (isDivHeadInConsulting) {
                tree[sector].divs[div].teams[team].heads.push({ ...emp, displayRole: roles.includes('본부장') ? '본부장' : '본부장대우' });
            } else {
                let dRole = roles.find(r => !['팀원', '팀장', '본부장', '본부장대우', '부문장'].includes(r)) || '';
                tree[sector].divs[div].teams[team].members.push({ ...emp, displayRole: dRole });
            }
        });

        let hqHtml = '';
        const PREFERRED_SECTORS = ['경영총괄부문', '감리사업부문', '설계사업부문', '건설ENG부문'];
        const sortedSectors = Object.keys(tree).sort((a, b) => {
            let idxA = PREFERRED_SECTORS.indexOf(a);
            let idxB = PREFERRED_SECTORS.indexOf(b);
            if (idxA === -1) idxA = 99;
            if (idxB === -1) idxB = 99;
            return idxA - idxB;
        });

        function getSectorHtml(sectorName) {
            const sector = tree[sectorName];
            if (!sector) return '';
            const isWide = sectorName === '설계사업부문' || sectorName === '건설ENG부문';
            const isStaff = sectorName === '경영총괄부문';
            
            let extraClass = '';
            if (sectorName === '감리사업부문') extraClass = 'sector-gamri';
            if (sectorName === '설계사업부문') extraClass = 'sector-design';
            
            // 부문장(head1) > 본부장(head2) > 팀장(head3) 순으로 세로막대 색상이 옅어지도록 정의
            const palette = {
                '경영총괄부문': { head1: '#1e3a8a', head2: '#2563eb', head3: '#60a5fa', bgTeam: '#dbeafe', textTeam: '#1e3a8a', bgSector: '#eff6ff' },
                '감리사업부문': { head1: '#9a3412', head2: '#ea580c', head3: '#fb923c', bgTeam: '#ffedd5', textTeam: '#9a3412', bgSector: '#fff7ed' },
                '설계사업부문': { head1: '#166534', head2: '#16a34a', head3: '#4ade80', bgTeam: '#dcfce7', textTeam: '#166534', bgSector: '#f0fdf4' },
                '건설ENG부문': { head1: '#075985', head2: '#0284c7', head3: '#38bdf8', bgTeam: '#e0f2fe', textTeam: '#075985', bgSector: '#f0f9ff' }
            }[sectorName] || { head1: '#1e293b', head2: '#475569', head3: '#94a3b8', bgTeam: '#f1f5f9', textTeam: '#0f172a', bgSector: '#f8fafc' };
            
            let html = `
            <div class="sector ${isWide ? 'sector-wide' : ''} ${isStaff ? 'sector-staff' : ''} ${extraClass}">
                <div class="sector-header" style="background-color: ${palette.head1}; border-bottom-color: ${palette.head1};">
                    <div style="margin-bottom: 0px; letter-spacing: 1px;">${sectorName} <span style="font-size: 8pt; font-weight: 500; opacity: 0.85; margin-left: 4px;">(총 ${sector.total}명)</span></div>
                    <div class="header-stat-badges" style="margin-top: 1px;">
                        <span class="header-stat-badge a">세통 ${sector.byCorp['세통']}명</span>
                        <span class="header-stat-badge b">세영 ${sector.byCorp['세영']}명</span>
                        <span class="header-stat-badge c">케이탑 ${sector.byCorp['케이탑']}명</span>
                    </div>
                </div>`;
            
            // 부문장 렌더링
            sector.heads.forEach(head => {
                html += `
                <div class="hq-member leader-card sector-head" style="border-left-color: ${palette.head1}; background-color: ${palette.bgSector};">
                    <div class="m-info">
                        <span class="corp ${getCorpClass(head.corporation)}">[${head.corporation || '세통'}]</span> 
                        <span class="name" style="font-size:7.5pt;">${head.name}</span> 
                        <span class="pos">${head.position}</span>
                        ${head.displayRole ? `<span class="role-badge sector-leader">${head.displayRole}</span>` : ''}
                    </div>
                    <div class="phone">${head.phone || '0000-0000'}</div>
                </div>`;
            });

            html += `<div class="sector-body">`;
            
            // 본부 정렬 로직 (직속이 최우선, 그 다음 정보관리본부 우선, 나머지는 가나다순)
            const sortedDivNames = Object.keys(sector.divs).sort((a, b) => {
                if (a === '직속') return -1;
                if (b === '직속') return 1;
                
                if (sectorName === '경영총괄부문') {
                    if (a === '정보관리본부' && b !== '정보관리본부') return -1;
                    if (b === '정보관리본부' && a !== '정보관리본부') return 1;
                }
                return a.localeCompare(b);
            });

            for (const divName of sortedDivNames) {
                const div = sector.divs[divName];
                
                // 본부 내 총원이 0명이면 렌더링 스킵 (빈 공간 방지)
                if (div.total === 0 && div.heads.length === 0) continue;
                
                let divStatArr = [];
                if (div.byCorp['세통'] > 0) divStatArr.push(`세통 ${div.byCorp['세통']}`);
                if (div.byCorp['세영'] > 0) divStatArr.push(`세영 ${div.byCorp['세영']}`);
                if (div.byCorp['케이탑'] > 0) divStatArr.push(`케이탑 ${div.byCorp['케이탑']}`);
                let divStatStr = divStatArr.length > 0 ? ` <span style="font-size:6.5pt; font-weight:500; color:#cbd5e1;">(총 ${div.total}명 | ${divStatArr.join(' · ')})</span>` : ``;

                html += `
                <div class="division">
                    ${divName !== '직속' ? `<div class="division-header" style="background-color: ${palette.head2};">${divName}${divStatStr}</div>` : ''}
                `;

                // 본부장
                div.heads.forEach(head => {
                    html += `
                    <div class="hq-member leader-card division-head" style="border-left-color: ${palette.head2};">
                        <div class="m-info">
                            <span class="corp ${getCorpClass(head.corporation)}">[${head.corporation || '세통'}]</span> 
                            <span class="name" style="font-size:7pt;">${head.name}</span> 
                            <span class="pos">${head.position}</span>
                            ${head.displayRole ? `<span class="role-badge div-leader">${head.displayRole}</span>` : ''}
                        </div>
                        <div class="phone">${head.phone || '0000-0000'}</div>
                    </div>`;
                });

                html += `<div class="division-body">`;
                
                for (const teamName of Object.keys(div.teams)) {
                    const team = div.teams[teamName];
                    
                    let teamStatArr = [];
                    if (team.byCorp['세통'] > 0) teamStatArr.push(`세통 ${team.byCorp['세통']}`);
                    if (team.byCorp['세영'] > 0) teamStatArr.push(`세영 ${team.byCorp['세영']}`);
                    if (team.byCorp['케이탑'] > 0) teamStatArr.push(`케이탑 ${team.byCorp['케이탑']}`);
                    let teamStatStr = teamStatArr.length > 0 ? ` <span style="font-size:6pt; font-weight:500; color:#64748b;">(총 ${team.total}명 | ${teamStatArr.join(' · ')})</span>` : ``;

                    html += `<div class="team" style="border-color: ${palette.bgTeam};">`;
                    if (teamName !== '소속없음') {
                        html += `<div class="team-header" style="background-color: ${palette.bgTeam}; color: ${palette.textTeam}; border-bottom-color: ${palette.bgTeam};">${teamName}${teamStatStr}</div>`;
                    }
                    html += `<div class="team-members">`;

                    // 팀 리더(팀장 및 컨설팅팀 본부장) 정렬 후 렌더링
                    if (team.heads && team.heads.length > 0) {
                        team.heads.sort(sortMembersByCorp);
                        team.heads.forEach(h => {
                            html += `
                            <div class="hq-member leader-card team-head" style="border-left-color: ${palette.head3};">
                                <div class="m-info">
                                    <span class="corp ${getCorpClass(h.corporation)}">[${h.corporation || '세통'}]</span> 
                                    <span class="name">${h.name}</span> 
                                    <span class="pos">${h.position}</span>
                                    ${h.displayRole ? `<span class="role-badge team-leader">${h.displayRole}</span>` : ''}
                                </div>
                                <div class="phone">${h.phone || '0000-0000'}</div>
                            </div>`;
                        });
                    }

                    // 팀원 정렬 (세통, 세영, 케이탑 순)
                    team.members.sort(sortMembersByCorp);
                    team.members.forEach(m => {
                        html += `
                        <div class="hq-member">
                            <div class="m-info">
                                <span class="corp ${getCorpClass(m.corporation)}">[${m.corporation || '세통'}]</span> 
                                <span class="name">${m.name}</span> 
                                <span class="pos">${m.position}</span>
                                ${m.displayRole ? `<span class="role-badge">${m.displayRole}</span>` : ''}
                            </div>
                            <div class="phone">${m.phone || '0000-0000'}</div>
                        </div>`;
                    });

                    html += `</div></div>`; // team-members, team
                }
                html += `</div></div>`; // division-body, division
            }
            html += `</div></div>`; // sector-body, sector
            return html;
        }

        const topSector = '경영총괄부문';

        hqHtml += `
        <div class="org-tree" style="display: flex; flex-direction: column; align-items: center; width: 100%; margin-bottom: 6mm;">
            <!-- 메인 기둥 상단 -->
            <div style="width: 2px; height: 40px; background: #64748b;"></div>

            <!-- 참모(Staff) 층 -->
            <div style="display: flex; width: 100%;">
                <!-- 왼쪽: 경영총괄부문 -->
                <div style="flex: 1; display: flex; flex-direction: column; align-items: center; position: relative; padding-bottom: 35px;">
                    <!-- 가지치기 수평선 (중앙에서 왼쪽으로) -->
                    <div style="position: absolute; top: 0; right: 0; width: 50%; height: 2px; background: #64748b;"></div>
                    <!-- 부문으로 내려가는 수직선 -->
                    <div style="width: 2px; height: 35px; background: #64748b;"></div>
                    <!-- 실제 내용 -->
                    <div style="width: max-content;">
                        ${tree[topSector] ? getSectorHtml(topSector) : ''}
                    </div>
                </div>

                <!-- 중앙 메인 기둥 (경영총괄부문 높이만큼 자동으로 늘어남) -->
                <div style="width: 2px; background: #64748b;"></div>

                <!-- 오른쪽 빈 공간 (균형 유지) -->
                <div style="flex: 1;"></div>
            </div>

            <!-- 실무(Line) 층 분기점 -->
            <div style="display: flex; flex-direction: column; align-items: center; width: 100%;">
                <!-- 수평선 묶음 (감리 ~ 건설) -->
                <div style="display: flex; width: 100%;">
        `;

        const lineSectors = sortedSectors.filter(s => s !== topSector);
        const sec1 = lineSectors[0]; // 감리
        const sec2 = lineSectors[1]; // 설계
        const sec3 = lineSectors[2]; // 건설

        if (sec1) {
            hqHtml += `
                    <div style="flex: 1.2; display: flex; flex-direction: column; align-items: center; position: relative;">
                        <!-- 중앙에서 좌측으로 이어지는 선 -->
                        <div style="position: absolute; top: 0; left: 50%; right: 0; height: 2px; background: #64748b;"></div>
                        <!-- 부문으로 내려가는 선 -->
                        <div style="width: 2px; height: 35px; background: #64748b;"></div>
                        <div style="width: max-content;">
                            ${getSectorHtml(sec1)}
                        </div>
                    </div>`;
        }

        if (sec2) {
            hqHtml += `
                    <div style="flex: 1.5; display: flex; flex-direction: column; align-items: center; position: relative;">
                        <!-- 양쪽으로 뻗어나가는 중심선 -->
                        <div style="position: absolute; top: 0; left: 0; right: 0; height: 2px; background: #64748b;"></div>
                        <!-- 부문으로 내려가는 선 -->
                        <div style="width: 2px; height: 35px; background: #64748b;"></div>
                        <div style="width: max-content;">
                            ${getSectorHtml(sec2)}
                        </div>
                    </div>`;
        }

        if (sec3) {
            hqHtml += `
                    <div style="flex: 1.2; display: flex; flex-direction: column; align-items: center; position: relative;">
                        <!-- 중앙에서 우측으로 이어지는 선 -->
                        <div style="position: absolute; top: 0; left: 0; right: 50%; height: 2px; background: #64748b;"></div>
                        <!-- 부문으로 내려가는 선 -->
                        <div style="width: 2px; height: 35px; background: #64748b;"></div>
                        <div style="width: max-content;">
                            ${getSectorHtml(sec3)}
                        </div>
                    </div>`;
        }

        hqHtml += `
                </div>
            </div>
        </div>`;
        hqContainer.innerHTML = hqHtml;

        // ==========================================
        // 4. 현장 / 비상근 조직도 렌더링
        // ==========================================
        document.getElementById('field-header-title').innerText = `감리[현장/대기/자격] · 비상근 인원 현황 (총 ${stats.field}명)`;

        // 모든 필드 멤버를 '부문(Sector)' 기준으로 완전히 통합 그룹화
        const sectorGroups = {};
        fieldMembers.forEach(emp => {
            const s = emp.sector || '기타';
            if (!sectorGroups[s]) sectorGroups[s] = [];
            sectorGroups[s].push(emp);
        });

        const preferredSectorOrder = ['경영총괄부문', '감리사업부문', '설계사업부문', '건설ENG부문', '기타'];
        const sortedSectorsForField = Object.keys(sectorGroups).sort((a, b) => {
            let idxA = preferredSectorOrder.indexOf(a);
            let idxB = preferredSectorOrder.indexOf(b);
            if (idxA === -1) idxA = 99;
            if (idxB === -1) idxB = 99;
            return idxA - idxB;
        });

        let fieldHtml = `<div style="display: flex; flex-direction: row; gap: 12px; margin-top: 4px; min-width: 100%; width: max-content; align-items: stretch;">`;

        sortedSectorsForField.forEach(sName => {
            const members = sectorGroups[sName];
            
            // 부문별 박스가 화면에 강제로 꽉 차지 않고, 내부 텍스트 넓이에 딱 맞게 타이트하게 줄어들도록 설정
            let flexStyle = "flex: 0 0 auto;";

            // 분야(field1, field2)별로 다시 그룹화
            const fieldSubGroups = {};
            members.forEach(emp => {
                const addedGroups = new Set();
                
                if (sName === '감리사업부문') {
                    // 감리부문은 오직 현장/대기로만 분류
                    addedGroups.add(emp.category === '대기' ? '대기 인력' : '현장 배치');
                } else {
                    let f1 = emp.field1 ? emp.field1.trim() : '';
                    let f2 = emp.field2 ? emp.field2.trim() : '';
                    
                    if (f1 === '공측' || f1 === '측량') f1 = '공측/측량';
                    if (f2 === '공측' || f2 === '측량') f2 = '공측/측량';

                    if (f1) addedGroups.add(f1);
                    if (f2) addedGroups.add(f2);

                    if (addedGroups.size === 0) {
                        addedGroups.add((emp.category === '협력') ? '협력' : '기타');
                    }
                }

                addedGroups.forEach(g => {
                    if (!fieldSubGroups[g]) fieldSubGroups[g] = [];
                    fieldSubGroups[g].push(emp);
                });
            });

            // 내부 박스 정렬 (현장배치 최우선, 대기인력 차순위, 협력/PQ/기타는 맨 뒤로)
            const orderList = ['현장 배치', '대기 인력', '협력', 'PQ', '기타'];
            const sortedFields = Object.keys(fieldSubGroups).sort((a,b) => {
                let idxA = orderList.indexOf(a);
                let idxB = orderList.indexOf(b);

                if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                
                if (idxA !== -1) {
                    if (a === '현장 배치' || a === '대기 인력') return -1;
                    return 1;
                }
                
                if (idxB !== -1) {
                    if (b === '현장 배치' || b === '대기 인력') return 1;
                    return -1;
                }

                return a.localeCompare(b);
            });

            // 통계 계산
            let sectorSang = 0, sectorBi = 0;
            members.forEach(emp => {
                if (emp.category === '상근') sectorSang++;
                else sectorBi++;
            });

            let sectorTitle = "";
            if (sName === '감리사업부문') {
                sectorTitle = `감리사업부문 (${members.length}명)`;
            } else {
                sectorTitle = (sName === '건설ENG부문' || sectorSang > 0)
                    ? `${sName} 비상근 등 (총 ${members.length}명 / 상근 ${sectorSang}, 비상근 ${sectorBi})`
                    : `${sName} 비상근 등 (${members.length}명)`;
            }

            fieldHtml += `
            <div class="field-group" style="${flexStyle} display: flex; flex-direction: column;">
                <div class="field-group-title" style="background-color: #cbd5e1; color: #0f172a; flex-shrink: 0;">${sectorTitle}</div>
                <div class="sub-groups-container" style="display: flex; flex-direction: row; flex-wrap: wrap; gap: 2px; padding: 2px; background: #e2e8f0; align-items: stretch; flex: 1; align-content: flex-start;">`;
            
            if (sName === '경영총괄부문') {
                const flatMembers = [...members].sort((a, b) => {
                    const aBadge = a.field1 || a.field2 || '';
                    const bBadge = b.field1 || b.field2 || '';
                    if (!aBadge && bBadge) return -1;
                    if (aBadge && !bBadge) return 1;
                    if (aBadge !== bBadge) return aBadge.localeCompare(bBadge);
                    return sortMembersByCorp(a, b);
                });

                const rowsCount = Math.ceil(flatMembers.length / 2);
                fieldHtml += `
                    <div style="flex: 1; display: grid; grid-template-rows: repeat(${rowsCount}, auto); grid-auto-flow: column; gap: 1px; padding: 2px; background: #ffffff; justify-content: start;">`;
                
                flatMembers.forEach(emp => {
                    fieldHtml += `
                            <div class="field-member" style="margin-bottom: 1px;">
                                <span class="corp ${getCorpClass(emp.corporation)}">[${emp.corporation || '세통'}]</span>
                                <span class="name">${emp.name}</span>
                                <span class="pos">${emp.position || emp.category}</span>
                                ${emp.field1 ? `<span class="role-badge" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-weight:normal;">${emp.field1}</span>` : ''}
                                ${emp.field2 ? `<span class="role-badge" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-weight:normal;">${emp.field2}</span>` : ''}
                            </div>`;
                });
                fieldHtml += `</div>`;
                
            } else {
                // 부문별 맞춤형 레이아웃을 위한 청크(chunk) 구성
                const chunks = [];

                if (sName === '설계사업부문') {
                    // 설계: '협력'은 상단 전체(100%), 'PQ'와 '기타'는 하단에 좌우로 나란히(2열) 배치
                    let topFields = [];
                    let bottomFields = [];
                    sortedFields.forEach(f => {
                        if (f === '협력') topFields.push(f);
                        else bottomFields.push(f);
                    });
                    
                    if (topFields.length > 0) {
                        chunks.push({ widthStyle: "flex: 1 1 100%;", fields: topFields, breakAfter: true });
                    }
                    // 하단 항목들(PQ, 기타 등)은 옆으로 나란히 배치하되, 상단의 '협력' 박스와 너비를 맞추어 꽉 채움
                    bottomFields.forEach(f => {
                        chunks.push({ widthStyle: "flex: 1 1 0%;", fields: [f] });
                    });
                } else {
                    // 감리: 1열 1그룹 (나란히)
                    // 건설ENG: 1열 2그룹 (위아래 스택)
                    const chunkSize = (sName === '감리사업부문') ? 1 : 2;
                    for (let i = 0; i < sortedFields.length; i += chunkSize) {
                        chunks.push({ widthStyle: "flex: 0 0 auto;", fields: sortedFields.slice(i, i + chunkSize) });
                    }
                }

                chunks.forEach(chunk => {
                    fieldHtml += `
                        <div class="sub-group-col" style="${chunk.widthStyle} background: #ffffff; display: flex; flex-direction: column;">`;
                    
                    chunk.fields.forEach((fName, idx) => {
                        const fMembers = fieldSubGroups[fName];
                        fMembers.sort(sortMembersByCorp);

                        let colSpan = 1;
                        let rowsForN = Math.ceil(fMembers.length / colSpan);
                        if (sName === '감리사업부문') {
                            // 현장/대기 인원은 많으므로 N자 세로 우선 정렬을 위한 행 수 계산 (11명씩 끊어서 열 생성)
                            colSpan = Math.ceil(fMembers.length / 11) || 1;
                            rowsForN = 11;
                        } else {
                            if (fMembers.length >= 8) colSpan = 2;
                            if (fMembers.length >= 16) colSpan = 3;
                            if (fName === '협력') colSpan = 4; // 협력 그룹은 가로 공간을 활용해 4열로 분할
                            rowsForN = Math.ceil(fMembers.length / colSpan);
                        }

                        // 위아래로 쌓일 때 두 번째 그룹 상단에 구분선 추가
                        const borderTopStyle = idx > 0 ? "border-top: 2px solid #cbd5e1;" : "";

                        fieldHtml += `
                            <div class="sub-group-title" style="background: #f8fafc; color: #475569; font-size: 7.5pt; padding: 4px; text-align: center; border-bottom: 1px solid #e2e8f0; font-weight: 600; ${borderTopStyle}">
                                ${fName} (${fMembers.length})
                            </div>
                            <div class="sub-group-list" style="display: grid; grid-template-rows: repeat(${rowsForN}, auto); grid-auto-flow: column; gap: 1px; padding: 1px; flex: 1; justify-content: start; align-content: start;">`;

                        fMembers.forEach(emp => {
                            let badges = '';
                            // 감리부문은 뱃지 표시 생략 요청 반영
                            if (sName !== '감리사업부문') {
                                badges += emp.field1 ? `<span class="role-badge" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-weight:normal;">${emp.field1}</span>` : '';
                                badges += emp.field2 ? `<span class="role-badge" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-weight:normal;">${emp.field2}</span>` : '';
                            }
                            fieldHtml += `
                                    <div class="field-member" style="margin-bottom: 1px;">
                                        <span class="corp ${getCorpClass(emp.corporation)}">[${emp.corporation || '세통'}]</span>
                                        <span class="name">${emp.name}</span>
                                        <span class="pos">${emp.position || emp.category}</span>
                                        ${badges}
                                    </div>`;
                        });
                        
                        fieldHtml += `</div>`;
                    });
                    fieldHtml += `</div>`;
                    
                    // 강제 줄바꿈(wrap) 처리가 지정된 경우, 100% 폭을 차지하는 투명 요소를 삽입하여 다음 요소들을 아래 행으로 내림
                    if (chunk.breakAfter) {
                        fieldHtml += `<div style="flex-basis: 100%; height: 0; margin: 0; padding: 0;"></div>`;
                    }
                });
            }

            fieldHtml += `</div></div>`;
        });

        fieldHtml += `</div>`;
        
        fieldContainer.innerHTML = fieldHtml;
    }
});
