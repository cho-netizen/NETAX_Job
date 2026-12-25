// 위하고 급여자료입력 사원별 급여·공제 ↔ 넥스 원천세 계산 맞대기(gs-backend/BookkeepPay.js bkpay_whCompare_·bkpay_fromWh_) — node tools/bk-paywh-check.js
// 커넥터(payRead) 답 모양은 12-09 시험 거래처 위하고 급여자료입력에서 읽은 모양 그대로, 이름·금액은 가짜 값
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } }
const rows = [
  { key: 'w1', bid: 'B-1', name: '가나상사', tax: '원천세 신고·납부', period: '2026-06월 지급분', stage: '', amt: '', calc: '', check: '앞 검토', read: '납부서 1,000원', fid: 'F1' },
  { key: 'w2', bid: 'B-1', name: '가나상사', tax: '원천세 신고·납부', period: '2026-07월 지급분', stage: '', amt: '', calc: '', check: '', read: '', fid: '' },
  { key: 'v1', bid: 'B-1', name: '가나상사', tax: '부가가치세 확정신고', period: '2026-1기(1~6월)', stage: '', amt: '', calc: '', check: '', read: '', fid: '' }
];
const put = [], files = {};
const keep = { 명세: { 근로: [{ 이름: '김직원', 월급여: 3200000, 비과세: 200000, 간이세액: 74350, 지방소득세: 7430 }, { 이름: '박직원', 월급여: 3800000, 비과세: 0, 간이세액: 110650, 지방소득세: 11060 }] },
  보험: { 직원: [{ 이름: '김직원', 본인: { 국민연금: 142500, 건강: 107850, 장기요양: 14170, 고용: 27000 } }, { 이름: '박직원', 본인: { 국민연금: 171000, 건강: 136610, 장기요양: 17950, 고용: 34200 } }] } };
const folder = { getFilesByName: (n) => { const f = files[n] || (/원천세계산/.test(n) ? { getBlob: () => ({ getDataAsString: () => JSON.stringify(keep) }) } : null); let g = !!f; return { hasNext: () => g, next: () => { g = false; return f; } }; },
  createFile: (n, t) => { files[n] = { txt: t, setContent: (s) => { files[n].txt = s; }, getUrl: () => 'u:' + n }; return files[n]; } };
const ctx = { console, Utilities: { getUuid: () => 'x' }, DriveApp: { getFolderById: () => folder }, MimeType: { PLAIN_TEXT: 't' }, SpreadsheetApp: {}, UrlFetchApp: {}, ScriptApp: {},
  bk_str_: (v, n) => String(v == null ? '' : v).slice(0, n), bk_book_: () => ({}), bkcal_tab_: () => ({}), bk_today_: () => '2026-12-09',
  bkcal_rows_: () => rows.map((r, i) => Object.assign({ _row: i + 2 }, r)), bkcal_put_: (sh, at, y) => { put.push(y); Object.assign(rows[at - 2], y); },
  bkvat_fileName_: (x, o) => o.세목 + '계산_' + x.period + '.json', withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn() };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BookkeepPay.js'), 'utf8'), ctx);

const emp = (nm, pay, ded) => ({ code: '1', 이름: nm, 지급합계: pay, 공제: ded, 읽힘: true });
const whSame = { '202606': { kind: '2. 급여+상여', payDate: '2026.06.25', emps: [
  emp('김직원', 3200000, [{ 항목: '국민연금', 금액: 142500 }, { 항목: '건강보험', 금액: 107850 }, { 항목: '장기요양보험료', 금액: 14170 }, { 항목: '고용보험', 금액: 27000 }, { 항목: '소득세', 금액: 74350 }, { 항목: '지방소득세', 금액: 7430 }]),
  emp('박 직원', 3800000, [{ 항목: '국민연금', 금액: 171000 }, { 항목: '건강보험', 금액: 136610 }, { 항목: '장기요양보험료', 금액: 17950 }, { 항목: '고용보험', 금액: 34200 }, { 항목: '소득세', 금액: 110650 }, { 항목: '지방소득세', 금액: 11065 }])] } };

// 급여 엑셀 머리글이 위하고 수당·공제 이름 그대로인지(위하고 엑셀업로드는 이름이 같은 칸만 짝짓는다 — 12-09 실제 화면)
['사원번호', '성명', '기본급', '식대', '국민연금', '건강보험', '장기요양보험료', '고용보험', '소득세', '지방소득세'].forEach((h) => eq('급여 엑셀 머리글 ' + h, ctx.BKPAY_WH_HEAD_.indexOf(h) >= 0, true));

// 맞대기 셈(Drive 없이)
const nexRows = ctx.bkpay_wehagoRows_(keep, '2026-06월 지급분').rows;
let c = ctx.bkpay_whCompare_(nexRows, whSame);
eq('같으면 다름 없음(끝수 5원·띄어쓰기 이름)', c.diffs, []); eq('사람 둘', c.lines.length, 2); eq('넥스 있음', c.hasNex, true);
eq('위하고 값 칸', c.lines[0].위하고, { 지급합계: 3200000, 국민연금: 142500, 건강보험: 107850, 장기요양: 14170, 고용보험: 27000, 소득세: 74350, 지방소득세: 7430 });
const whDiff = JSON.parse(JSON.stringify(whSame)); whDiff['202606'].emps[0].공제[0].금액 = 135000; whDiff['202606'].emps[1].지급합계 = 3900000;
c = ctx.bkpay_whCompare_(nexRows, whDiff);
eq('다름 둘', c.diffs.length, 2); eq('국민연금 다름 글', /김직원: 국민연금 넥스 142,500 ≠ 위하고 135,000/.test(c.diffs[0]), true); eq('지급합계 다름', /박 직원: 지급합계 넥스 3,800,000 ≠ 위하고 3,900,000/.test(c.diffs[1]), true);
c = ctx.bkpay_whCompare_(nexRows, { '202606': { emps: [whSame['202606'].emps[0]] } });
eq('위하고에 없는 사람', c.diffs, ['2026-06 박직원: 위하고 급여자료에 없는 사람']);
c = ctx.bkpay_whCompare_([nexRows[0]], whSame);
eq('넥스에 없는 사람', c.diffs, ['2026-06 박 직원: 넥스 원천세 계산에 없는 사람']);
c = ctx.bkpay_whCompare_(nexRows, { '202606': whSame['202606'], '202607': { none: true, emps: [] } });
eq('급여 없는 달', c.none, ['202607']); eq('급여 없는 달은 다름 아님', c.diffs, []);
c = ctx.bkpay_whCompare_([], whSame);
eq('넥스 없으면 위하고 값만', [c.hasNex, c.diffs.length, c.lines.length, c.lines[0].넥스], [false, 0, 2, {}]);

// 진행판 줄 끝까지(Drive·시트 흉내)
let r = ctx.bkpay_fromWh_({ key: 'w1', wh: { months: whSame }, by: '세무사님' });
eq('같음 ok', r.ok, true); eq('같음 깃발 없음', r.flag, '');
eq('읽음 칸 앞에', /^위하고 급여대장 1개월\(2명\) — 넥스 계산과 같음/.test(rows[0].read), true); eq('앞 읽음 남김', /납부서 1,000원/.test(rows[0].read), true);
eq('앞 검토 남김', rows[0].check, '앞 검토'); eq('세액 칸 안 건드림', rows[0].amt, '');
eq('읽은 값 파일', Object.keys(files).filter((n) => /^위하고_급여대장_/.test(n)).length, 1);
r = ctx.bkpay_fromWh_({ key: 'w1', wh: { months: whDiff } });
eq('다름 깃발', /위하고 급여대장 — 2026-06 김직원: 국민연금/.test(r.flag), true);
eq('검토 칸에 깃발 하나', (rows[0].check.match(/위하고 급여대장/g) || []).length, 1); eq('앞 검토 그대로', /^앞 검토/.test(rows[0].check), true);
eq('읽음 줄 하나만', (rows[0].read.match(/위하고 급여대장/g) || []).length, 1);
r = ctx.bkpay_fromWh_({ key: 'w1', wh: { months: whSame } });
eq('다시 같으면 깃발 걷힘', rows[0].check, '앞 검토');
r = ctx.bkpay_fromWh_({ key: 'w2', wh: { months: whSame } });
eq('기간 폴더 없으면 넥스 없음 글', /넥스 원천세 계산 저장본 없음/.test(rows[1].read), true);
eq('부가세 줄 거절', ctx.bkpay_fromWh_({ key: 'v1', wh: { months: whSame } }).ok, false);
eq('달 없음 거절', ctx.bkpay_fromWh_({ key: 'w1', wh: { months: {} } }).ok, false);
eq('줄 없음 거절', ctx.bkpay_fromWh_({ key: 'zz', wh: { months: whSame } }).ok, false);

console.log(bad ? '✗ 위하고 급여자료 맞대기 시험 ' + ok + ' 통과 · ' + bad + ' 실패' : '위하고 급여자료 맞대기 시험 ' + ok + ' 통과');
process.exit(bad ? 1 : 0);
