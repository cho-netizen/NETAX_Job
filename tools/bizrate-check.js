// 경비율 추계(gs-fin/BizInc.js biEstimate_ + BizRate.js) 손셈 맞대기 — node tools/bizrate-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = {}; vm.createContext(ctx);
['BizVat.js', 'BizRate.js', 'BizInc.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-fin', f), 'utf8'), ctx));
let ok = 0, bad = 0;
function eq(name, got, want) { if (got === want) ok++; else { bad++; console.log('✗', name, '받음', got, '기대', want); } }
const T = ctx.bizIncCalc ? null : null;
const run = (rev, est, bookKind, yr) => ctx.bizIncCalc({ 기간: { 연: yr || 2025 }, 사업자: { 기장의무: bookKind || '간편장부' }, 소득: { 사업: { 총수입금액: rev, 추계: est } } });
// 표 값
const t = vm.runInContext('BIZ_RATE_TABLES_', ctx)['2025'];
eq('줄 수', Object.keys(t.표).length, 1542); eq('940909 값', JSON.stringify(t.표['940909']), JSON.stringify(['서비스 / 컴퓨터프로그래머', 64.1, 49.7, 17.4])); eq('552101 값', JSON.stringify(t.표['552101']), JSON.stringify(['음식 / 한식일반', 89.7, null, 9.7]));
// A 인적용역 단순 — 4천만원 기본율·넘는 부분 초과율
let r = run(50000000, { 업종코드: '940909', 방법: '단순' });
eq('A 소득금액', r.추계.소득금액, 50000000 - (25640000 + 4970000)); eq('A 종합소득금액', r.요약.종합소득금액, 19390000);
// B 기준 자동(나목·직전 1억) — 기준소득금액이 배율보다 적음
r = run(200000000, { 업종코드: '552101', 업종군: '나', 직전수입금액: 100000000, 주요경비: 120000000, 인건비: 30000000 });
eq('B 방법', r.추계.방법, '기준'); eq('B 기준소득', r.추계.기준소득금액, 30600000); eq('B 배율금액', r.추계.배율소득금액, 57680000); eq('B 소득금액', r.추계.소득금액, 30600000);
// C 주요경비 없음 → 배율(간편 2.8)
r = run(200000000, { 업종코드: '552101', 방법: '기준' });
eq('C 소득금액(배율 2.8)', r.추계.소득금액, 57680000);
// D 복식부기의무자 — 기준경비율 ½·배율 3.4
r = run(200000000, { 업종코드: '552101', 방법: '기준' }, '복식부기');
eq('D 기준소득', r.추계.기준소득금액, 190300000); eq('D 소득금액(배율 3.4)', r.추계.소득금액, 70040000);
// E 신규·나목·수입 1억 < 1억5천 → 단순
r = run(100000000, { 업종코드: '552101', 업종군: '나', 신규: true });
eq('E 방법', r.추계.방법, '단순'); eq('E 소득금액', r.추계.소득금액, 10300000);
// F 직전 3천만(<3,600만)이나 이번 수입 2억(≥1억5천) → 기준
r = run(200000000, { 업종코드: '552101', 업종군: '나', 직전수입금액: 30000000 });
eq('F 방법', r.추계.방법, '기준');
// G 표에 없는 연도 → 최근 표로 잠정·경고
r = run(10000000, { 업종코드: '552101', 방법: '단순' }, '간편장부', 2026);
eq('G 귀속', r.추계.귀속, '2025'); eq('G 경고', r.경고.some(w => /2026 경비율 고시가 표에 없어/.test(w)), true);
// H 없는 업종코드 → 수입−필요경비
r = ctx.bizIncCalc({ 기간: { 연: 2025 }, 소득: { 사업: { 총수입금액: 10000000, 필요경비: 4000000, 추계: { 업종코드: '999999' } } } });
eq('H 추계 없음', r.추계, null); eq('H 소득', r.요약.종합소득금액, 6000000);
// I 업종코드 없으면 예전 그대로
r = ctx.bizIncCalc({ 기간: { 연: 2025 }, 소득: { 사업: { 총수입금액: 10000000, 필요경비: 4000000 } } });
eq('I 예전대로', r.요약.종합소득금액, 6000000);
console.log(bad ? '실패 ' + bad + ' / 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
