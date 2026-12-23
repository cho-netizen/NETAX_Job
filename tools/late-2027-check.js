// [2026.12.23 2027 개정] 납부지연가산세 날수 — 국세기본법 §47의4①1호(법률 제22143호, 2027.1.1. 시행) 「…납부고지일의 전날(납부고지일 전에
//  납부한 경우에는 그 납부일)까지」, 부칙 제5조① 「이 법 시행 이후 법정납부기한이 도래하는 경우부터」. 그 전 기한 몫은 제21212호(2026.7.1. 이후 납부 = 전날까지).
//  돌리기: node tools/late-2027-check.js (저장소 맨 위에서)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'gs-backend');
const hd = fs.readFileSync(path.join(root, 'HolidayDates.js'), 'utf8'); const NX_HOLIDAY_DATES_ = new Function(hd + '; return NX_HOLIDAY_DATES_;')();
const src = fs.readFileSync(path.join(root, 'manage/taxcalc-engine.html'), 'utf8').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, '');
const W = { NX_HOLIDAY_DATES_ }; new Function('window', src)(W);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('✔ ' + m); } else { fail++; console.log('✗ ' + m); } };
const base = { acquisitionDate: '2019-03-20', transferPrice: 600000000, acquisitionPrice: 400000000, necessaryExpenses: 5000000, assetType: 'house', filingStatus: 'unreported' };
const rows = (t) => { const r = W.calculateTransferTaxSingleJS(Object.assign({}, base, t)); return r && !r.error ? (r.납부지연가산세_몫별 || []) : null; };
// ① 예정신고기한 2026-08-31(2027 전 기한) → 2026-12-11 납부: 09-01~12-10 = 101일(전날까지, 그대로)
const a = rows({ transferDate: '2026-06-15', filingDate: '2026-12-11', paidDate: '2026-12-11' });
ok(a && a.length && a[0].일수 === 101, '2027 전 기한 몫은 납부일 전날까지 그대로 101일: ' + JSON.stringify(a && a.map(x => [x.기한, x.기산일, x.일수])));
// ② 2026-11-15 양도 → 예정신고기한 2027-01-31(일) → 02-01, 기산 02-02 → 2027-03-10 납부: 02-02~03-10 = 37일(납부일까지)
const b = rows({ transferDate: '2026-11-15', filingDate: '2027-03-10', paidDate: '2027-03-10' });
ok(b && b.length && b[0].기한 === '2027-02-01' && b[0].일수 === 37, '2027 이후 기한 몫은 납부일까지 37일: ' + JSON.stringify(b && b.map(x => [x.기한, x.기산일, x.일수])));
// ③ 같은 기한 몫이 하루 차이면 가산세도 1일분만큼 — 36일 셈과 견줌(돈 차이 확인)
const c = W.calculateTransferTaxSingleJS(Object.assign({}, base, { transferDate: '2026-11-15', filingDate: '2027-03-10', paidDate: '2027-03-09' }));
const c1 = c && (c.납부지연가산세_몫별 || [])[0];
ok(c1 && c1.일수 === 36 && b[0].가산세 > c1.가산세, '하루 일찍 내면 36일·가산세 적음: ' + (c1 && c1.가산세) + ' < ' + (b && b[0] && b[0].가산세));
console.log((fail ? '✗' : '✓') + ' 납부지연 날수 2027 개정 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
