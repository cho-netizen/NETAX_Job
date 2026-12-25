// 위하고 부가세신고서 읽은 칸 → 진행판 세액·넥스 계산 맞대기(gs-backend/BizVatJob.js bkvat_whRange_·bkvat_whLines_·bkvat_fromWh_) — node tools/bk-vatwh-check.js
// 줄 모양은 12-09 시험 거래처 위하고 화면에서 커넥터(vatRead)가 읽는 모양 그대로, 금액은 가짜 값
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } }
const rows = [
  { key: 'k1', bid: 'B-1', name: '가나상사', tax: '부가가치세 확정신고', period: '2026-1기(1~6월)', stage: '위하고 입력', amt: '', calc: '645,000'.replace(/,/g, ''), check: '', read: '납부서(부가세) 1원 — x.pdf', fid: '' },
  { key: 'k2', bid: 'B-1', name: '가나상사', tax: '원천세 신고·납부', period: '2026-05', stage: '', amt: '', calc: '', check: '', read: '', fid: '' }
];
const put = [];
const ctx = { console, Utilities: { getUuid: () => 'x' }, DriveApp: {}, MimeType: {},
  bk_str_: (v, n) => String(v == null ? '' : v).slice(0, n), bk_book_: () => ({}), bkcal_tab_: () => ({}), bk_today_: () => '2026-12-09',
  bkcal_rows_: () => rows.map((r, i) => Object.assign({ _row: i + 2 }, r)), bkcal_put_: (sh, at, y) => put.push(y),
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), BKCAL_STAGES_: ['', '자료 요청', '자료 받음', '위하고 입력', '검토', '신고', '납부서 전달', '끝', '해당 없음'], BKCAL_DONE_: ['끝', '해당 없음'] };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BizVatJob.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BookkeepCal.js'), 'utf8').match(/function bkcal_amt(?:In|Flag|Check)_\([\s\S]*?\n}/g).join('\n'), ctx); // 손으로 적은 세액을 지키는 함수는 진짜 것으로

eq('기간 1기', ctx.bkvat_whRange_('2026-1기(1~6월)'), { from: '2026-01-01', to: '2026-06-30' });
eq('기간 2기', ctx.bkvat_whRange_('2025-2기(7~12월)'), { from: '2025-07-01', to: '2025-12-31' });
eq('기간 예정', ctx.bkvat_whRange_('2026-1기 예정(1~3월)'), { from: '2026-01-01', to: '2026-03-31' });
eq('기간 2월 끝', ctx.bkvat_whRange_('2028-예정(1~2월)').to, '2028-02-29');
eq('기간 모름', ctx.bkvat_whRange_('2026-05'), null);

const wh = [
  { no: '1', code: '', label: '세금계산서발급분', amt: 10000000, tax: 1000000 },
  { no: '9', code: '㉮', label: '합계', amt: 10000000, tax: 1000000 },
  { no: '18', code: '㉯', label: '차감계(16-17)', amt: 3500000, tax: 350000 },
  { no: '', code: '㉰', label: '납부(환급)세액(㉮매출세액-㉯매입세액)', amt: null, tax: 650000 },
  { no: '21', code: '㉱', label: '합계', amt: 0, tax: 5000 },
  { no: '24', code: '㉴', label: '예정고지세액', amt: null, tax: 0 },
  { no: '', code: '', label: '차가감납부할세액(환급받을세액)(㉰-㉱-㉲-㉳-㉴-㉵-㉶-㉷-㉸+㉹)', amt: null, tax: 645000 }
];
const L = ctx.bkvat_whLines_(wh);
eq('매출세액', L.매출세액, 1000000); eq('매출 과세표준', L.매출과세표준, 10000000); eq('매입세액', L.매입세액, 350000);
eq('납부세액', L.납부세액, 650000); eq('경감공제', L.경감공제, 5000); eq('예정고지', L.예정고지, 0); eq('차가감', L.차가감납부할세액, 645000);

let r = ctx.bkvat_fromWh_({ key: 'k1', wh: { period: '2026.01.01 ~ 2026.06.30', closed: true, rows: wh }, by: '세무사님' });
eq('맞음 ok', r.ok, true); eq('맞음 깃발 없음', r.flag, ''); eq('세액 넣음', put[0].amt, '645000');
eq('읽은 서류 앞에', /^위하고 신고서\(마감\) 645,000원/.test(put[0].read), true); eq('앞 읽은 서류 남음', /납부서/.test(put[0].read), true);
eq('마감이면 단계 신고', put[0].stage, '신고');
rows[0].calc = '600000';
r = ctx.bkvat_fromWh_({ key: 'k1', wh: { period: '', closed: false, rows: wh } });
eq('다름 깃발', /넥스 계산 세액 600,000원 ≠ 위하고 서류 세액 645,000원/.test(r.flag), true);
eq('마감 전이면 단계 그대로', put[1].stage, '위하고 입력');
eq('다시 읽어도 위하고 줄 하나', (put[1].read.match(/위하고 신고서/g) || []).length, 1);
eq('부가세 줄 아님 거절', ctx.bkvat_fromWh_({ key: 'k2', wh: { rows: wh } }).ok, false);
eq('칸 못 읽음 거절', ctx.bkvat_fromWh_({ key: 'k1', wh: { rows: [] } }).ok, false);
eq('줄 없음 거절', ctx.bkvat_fromWh_({ key: 'zz', wh: { rows: wh } }).ok, false);
// ---- [2026-12-09 원천세] 원천징수이행상황신고서 ----
eq('지급연월 매월', ctx.bkwht_whPay_('2026-12월 지급분'), '202612');
eq('지급연월 한 자리 달', ctx.bkwht_whPay_('2026-5월 지급분'), '202605');
eq('지급연월 상반기', ctx.bkwht_whPay_('2026-상반기(1~6월) 지급분'), '202606');
eq('지급연월 하반기', ctx.bkwht_whPay_('2025-하반기(7~12월) 지급분'), '202512');
eq('지급연월 모름', ctx.bkwht_whPay_('2026년 지급분'), '');
rows.push({ key: 'w1', bid: 'B-1', name: '가나상사', tax: '원천세 신고·납부(반기)', period: '2026-상반기(1~6월) 지급분', stage: '위하고 입력', amt: '', calc: '', check: '', read: '', fid: '' });
const wrow = [
  { code: 'A01', 소득: '근로소득', 구분: '간이세액', 인원: 1, 총지급액: 6600000, 소득세: 0, 조정환급: 0, 납부소득세: 0 },
  { code: 'A10', 소득: '근로소득', 구분: '가감계', 인원: 2, 총지급액: 19800000, 소득세: 120000, 조정환급: 97600, 납부소득세: 22400 },
  { code: 'A99', 소득: '총합계', 구분: '총합계', 인원: 2, 총지급액: 19800000, 소득세: 120000, 조정환급: 97600, 납부소득세: 22400 }
];
const picked = { 구분: '반기', 귀속: '202601', 지급: '202606', 정기수정: '정기', 마감: true };
let n0 = put.length;
r = ctx.bkwht_fromWh_({ key: 'w1', wh: { picked, closed: true, rows: wrow } });
eq('원천세 ok', r.ok, true); eq('원천세 세액 = A99 납부 소득세', put[n0].amt, '22400');
eq('원천세 읽은 서류', /^위하고 원천세 신고서\(마감\) 22,400원 · 2명 19,800,000원/.test(put[n0].read), true);
eq('원천세 마감이면 단계 신고', put[n0].stage, '신고');
rows[2].calc = '30000';
r = ctx.bkwht_fromWh_({ key: 'w1', wh: { picked, closed: false, rows: wrow } });
eq('원천세 다름 깃발', /넥스 계산 세액 30,000원 ≠ 위하고 서류 세액 22,400원/.test(r.flag), true);
eq('원천세 신고서 없음 — 목록 알림', /202606|2026년 06월/.test(ctx.bkwht_fromWh_({ key: 'w1', wh: { none: true, list: [{ 지급: '202602' }] } }).error) && /있는 것: 202602/.test(ctx.bkwht_fromWh_({ key: 'w1', wh: { none: true, list: [{ 지급: '202602' }] } }).error), true);
eq('원천세 A99 없음 거절', ctx.bkwht_fromWh_({ key: 'w1', wh: { picked, rows: wrow.slice(0, 2) } }).ok, false);
eq('부가세 줄에 원천세 거절', ctx.bkwht_fromWh_({ key: 'k1', wh: { picked, rows: wrow } }).ok, false);
console.log(bad ? '✗ 실패 ' + bad + ' / 통과 ' + ok : '위하고 부가세·원천세 신고서 맞대기 시험 ' + ok + ' 통과');
process.exit(bad ? 1 : 0);
