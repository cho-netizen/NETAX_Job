// 기장 결산 점검(gs-backend/BookkeepClose.js) — node tools/bk-close-check.js
// 시산표 글자는 표준 칸 차례(차변 잔액·차변 합계·계정과목·대변 합계·대변 잔액)를 본뜬 가짜 값(실제 거래처 자료 아님)
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (a === b) ok++; else { bad++; console.log('✗', n, '받음', a, '기대', b); } }
const ctx = { console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BookkeepClose.js'), 'utf8'), ctx);

// 1 PDF 글자 모양(빈 칸이 빠짐, 띄어쓰기 하나)
const pdf = [
  '합계잔액시산표', '회사명 : 가나 주식회사', '2026년 1월 1일 ~ 2026년 12월 31일',
  '차 변 계정과목 대 변', '잔 액 합 계 합 계 잔 액',
  '50,000,000 300,000,000 < 유 동 자 산 > 250,000,000',
  '1,000,000 현 금 3,000,000 2,000,000', // 현금 마이너스 2,000,000
  '20,000,000 120,000,000 보통예금 100,000,000',
  '30,000,000 30,000,000 가지급금',
  '5,000,000 9,000,000 부가세대급금 4,000,000',
  '0 0 상품 0',
  '40,000,000 40,000,000 차량운반구',
  '1,000,000 감가상각누계액 9,000,000 8,000,000',
  '2,000,000 예수금 3,000,000 1,000,000',
  '1,000,000 부가세예수금 8,000,000 7,000,000',
  '50,000,000 자본금 100,000,000 50,000,000',
  '상품매출 200,000,000 200,000,000',
  '80,000,000 80,000,000 상품매출원가',
  '30,000,000 30,000,000 급여',
  '6,000,000 6,000,000 접대비',
  '2,000,000 2,000,000 차량유지비',
  '3,000,000 3,000,000 이자비용',
  '1,500,000 1,500,000 보험료',
  '266,500,000 999,999,999 합 계 999,999,999 266,500,000'
].join('\n');
let tb = ctx.bktb_parse_(pdf);
eq('1 시산표', tb.isTb, true); eq('1 회사', tb.company, '가나 주식회사'); eq('1 기간', tb.period, '2026-01-01~2026-12-31');
const g = n => tb.accounts.find(a => a.name === n);
eq('1 현금', g('현금').bal, -2000000); eq('1 보통예금', g('보통예금').bal, 20000000); eq('1 가지급금', g('가지급금').bal, 30000000);
eq('1 누계액', g('감가상각누계액').bal, -8000000); eq('1 매출', g('상품매출').bal, -200000000); eq('1 상품 0', g('상품').bal, 0);
eq('1 소계 뺌', tb.accounts.some(a => /유동자산/.test(a.name)), false); eq('1 합계 줄', tb.total && tb.total.dBal, 266500000);
let items = ctx.bktb_check_(tb, { entity: '영리법인', whtCycle: '매월' }, null), txt = items.map(i => i.lv + ' ' + i.t).join('\n');
eq('1 마이너스 현금', /⚠ 현금 잔액이 마이너스/.test(txt), true);
eq('1 가지급금 조정', /조정 가지급금/.test(txt), true);
eq('1 감가상각 누락', /⚠ 유형자산\(차량운반구\)이 있는데 감가상각비가 없습니다/.test(txt), true);
eq('1 부가세 정리', /부가세대급금.*부가세예수금/.test(txt), true);
eq('1 재고 0', /기말 재고가 0원/.test(txt), true);
eq('1 접대비 한도', /조정 기업업무추진비 6,000,000원/.test(txt), true);
eq('1 차량', /업무용승용차/.test(txt), true);
eq('1 이자 차입금 없음', /차입금 계정이 없습니다/.test(txt), true);
eq('1 보험료 선급', /선급비용/.test(txt), true);
eq('1 ⚠가 먼저', items[0].lv, '⚠');

// 2 엑셀 글자 모양(탭, 빈 칸 빠짐) + 개인 + 작년 견주기
const xl = ['합계잔액시산표', '2027.12.31 현재', '잔액\t합계\t계정과목\t합계\t잔액',
  '5,000,000\t10,000,000\t현금\t5,000,000', '1,000,000\t1,000,000\t감가상각비', '50,000,000\t50,000,000\t비품',
  '\t\t상품매출\t400,000,000\t400,000,000', '20,000,000\t20,000,000\t급여', '-\t3,000,000\t주.임.종 단기채권\t3,000,000\t-'].join('\n');
tb = ctx.bktb_parse_(xl);
eq('2 기간', tb.period, '~2027-12-31'); eq('2 비품', tb.accounts.find(a => a.name === '비품').bal, 50000000);
eq('2 주임종 이름', !!tb.accounts.find(a => a.name === '주.임.종단기채권'), true);
const prev = { accounts: [{ name: '상품매출', bal: -200000000, dSum: 0, cSum: 200000000 }, { name: '급여', bal: 20000000 }] };
items = ctx.bktb_check_(tb, { entity: '개인사업자', whtCycle: '해당 없음' }, prev); txt = items.map(i => i.lv + ' ' + i.t).join('\n');
eq('2 감가상각 있음 → 시부인', /감가상각비 1,000,000원/.test(txt), true);
eq('2 매출 급증', /상품매출 400,000,000원 — 작년\(200,000,000원\)보다 \+100%/.test(txt), true);
eq('2 원천세 일정 없음', /⚠ 급여가 있는데 대장 「원천세 신고 주기」가 「해당 없음」/.test(txt), true);
eq('2 예수금 없음', /예수금 계정이 없습니다/.test(txt), true);
eq('2 개인 가지급금 아님', /조정 가지급금/.test(txt), false);
// 3 손익 매출 ↔ 부가세 과세표준(저장된 넥스 계산)
tb = ctx.bktb_parse_(['합계잔액시산표', '2026.12.31 현재', '\t\t상품매출\t300,000,000\t300,000,000'].join('\n'));
items = ctx.bktb_check_(tb, { entity: '영리법인' }, null, { vat: { base: 280000000, n: 4, periods: ['1기 예정', '1기', '2기 예정', '2기'], missing: 0 } }); txt = items.map(i => i.t).join('\n');
eq('3 차이 짚음', /손익 매출 300,000,000원 ↔ 그 해 부가세 과세표준 합 280,000,000원.*차이 20,000,000원/.test(txt), true);
items = ctx.bktb_check_(tb, { entity: '영리법인' }, null, { vat: { base: 299500000, n: 2, periods: ['1기', '2기'], missing: 0 } });
eq('3 작은 차이는 넘어감', items.some(i => /부가세 과세표준/.test(i.t)), false);
// 4 그 해 부가세 줄의 저장 계산 모으기 — 드라이브·진행판 흉내
const files = { f1: [{ n: '부가세계산_2026-1기(1~6월).json', j: { 요약: { 과세표준: 100000000 } } }], f2: [{ n: '부가세계산_2026-2기(7~12월).json', j: { 요약: { 공급대가: 110000000 } } }], f3: [] };
ctx.DriveApp = { getFolderById: id => ({ getFiles: () => { const a = (files[id] || []).slice(); return { hasNext: () => a.length > 0, next: () => { const x = a.shift(); return { getName: () => x.n, getBlob: () => ({ getDataAsString: () => JSON.stringify(x.j) }) }; } }; } }) };
ctx.bkcal_rows_ = () => [
  { bid: 'B-1', tax: '부가가치세 확정신고', period: '2026-1기(1~6월)', fid: 'f1' }, { bid: 'B-1', tax: '부가가치세 확정신고', period: '2026-2기(7~12월)', fid: 'f2' },
  { bid: 'B-1', tax: '부가가치세 예정고지 납부(고지서)', period: '2026-1기 예정(1~3월)', fid: 'f3' }, { bid: 'B-1', tax: '부가가치세 확정신고', period: '2025-2기(7~12월)', fid: 'f1' },
  { bid: 'B-2', tax: '부가가치세 확정신고', period: '2026-1기(1~6월)', fid: 'f1' }, { bid: 'B-1', tax: '부가가치세 예정신고', period: '2026-2기 예정(7~9월)', fid: 'f3' }];
const vb = ctx.bktb_vatBase_({}, { bid: 'B-1' }, '2026');
eq('4 합(일반 + 간이 ÷1.1)', vb.base, 200000000); eq('4 건수', vb.n, 2); eq('4 저장본 없는 줄', vb.missing, 1); eq('4 기간 이름', vb.periods.join('|'), '1기(1~6월)|2기(7~12월)');
// 5 1분 틱 — 시산표가 점검 저장본보다 새면만 점검
let scanned = 0; const realScan = ctx.bktb_scan_; ctx.bktb_scan_ = () => { scanned++; return { ok: true }; };
const fold = list => ({ getFiles: () => { const a = list.slice(); return { hasNext: () => a.length > 0, next: () => { const x = a.shift(); return { getName: () => x[0], getLastUpdated: () => new Date(x[1]) }; } }; } });
const folders = { a: fold([['2026 합계잔액시산표.xlsx', 2000], ['결산점검_2026.json', 1000]]), b: fold([['2026 합계잔액시산표.pdf', 1000], ['결산점검_2026.json', 2000]]), c: fold([['통장.pdf', 3000]]) };
ctx.DriveApp = { getFolderById: id => folders[id] };
eq('5 새 시산표 → 점검', ctx.bktb_autoIfNew_({}, { tax: '법인세 신고', fid: 'a', key: 'k' }), true);
eq('5 이미 점검함', ctx.bktb_autoIfNew_({}, { tax: '종합소득세 확정신고(+개인지방소득세)', fid: 'b', key: 'k' }), false);
eq('5 시산표 없음', ctx.bktb_autoIfNew_({}, { tax: '법인세 신고', fid: 'c', key: 'k' }), false);
eq('5 부가세 줄은 안 봄', ctx.bktb_autoIfNew_({}, { tax: '부가가치세 확정신고', fid: 'a', key: 'k' }), false);
eq('5 중간예납 안 봄', ctx.bktb_autoIfNew_({}, { tax: '법인세 중간예납', fid: 'a', key: 'k' }), false);
eq('5 점검 횟수', scanned, 1); ctx.bktb_scan_ = realScan;
console.log(bad ? '✗ ' + bad + '개 틀림, 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
