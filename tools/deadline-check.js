// [2026-12-30] 기한 셈 점검 — 고치기 전과 뒤를 날짜 예로 견준다. 진짜 서버 코드(gs-backend/*.js)를 가짜 시트 위에서, 세액계산 엔진은 그대로 불러 돌린다.
//  고친 것: ① 양도·증여·상속·불복·경정청구 기한 끝 날이 토·일·공휴일이면 다음 날(국세기본법 §5①, 행정소송은 §4 → 민법 §161)
//           ② 경정청구 — 결정·경정으로 늘어난 세액은 통지 받은 날부터 3개월(5년 안에서만, §45의2① 단서), 뒤늦게 생긴 사유는 안 날부터 3개월(②), 날을 모르면 3개월 기한이 있을 수 있다고 알림
// 실행: node tools/deadline-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend');
let pass = 0, fail = 0;
function ok(c, m) { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } }

// ── 바깥 서비스는 무엇을 불러도 조용히 돌아오는 흉내
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : stub), apply: () => stub, construct: () => stub });
const calls = { close: [], unshare: [], bg: [] };
const ctx = {
  console: { log() {}, warn() {}, error() {} }, Logger: { log() {} },
  PropertiesService: stub, CacheService: stub, DriveApp: stub, CalendarApp: stub, LockService: stub, ScriptApp: stub, UrlFetchApp: stub,
  HtmlService: stub, ContentService: stub, Session: { getScriptTimeZone: () => 'Asia/Seoul', getActiveUser: () => stub, getEffectiveUser: () => stub },
  SpreadsheetApp: stub, GmailApp: stub, DocumentApp: stub, MailApp: stub, Drive: stub, Calendar: stub, BigQuery: stub, Sheets: stub, Docs: stub, Slides: stub,
  Utilities: {
    formatDate: (d, tz, f) => { const x = new Date(d.getTime() + 9 * 3600000); const p = n => String(n).padStart(2, '0'); return f.replace('yyyy', x.getUTCFullYear()).replace('MM', p(x.getUTCMonth() + 1)).replace('dd', p(x.getUTCDate())).replace('HH', p(x.getUTCHours())).replace('mm', p(x.getUTCMinutes())).replace('ss', p(x.getUTCSeconds())); },
    sleep() {}, getUuid: () => 'u' + Math.random(), newBlob: () => stub, base64Encode: s => Buffer.from(String(s)).toString('base64'), computeDigest: () => [], Charset: {}, DigestAlgorithm: {}
  }
};
vm.createContext(ctx);
fs.readdirSync(G).filter(f => /\.js$/.test(f)).forEach(f => { try { vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), ctx, { filename: f }); } catch (e) { console.log('  (읽기 건너뜀 ' + f + ': ' + String(e.message).slice(0, 80) + ')'); } });

// ── 가짜 작업관리 시트
const H = ctx.WORK_HEADERS || vm.runInContext('WORK_HEADERS', ctx);
const data = [H.slice()];
function addCase(o) { data.push(H.map(h => (o[h] !== undefined ? o[h] : ''))); }
const sheet = {
  getDataRange: () => ({ getValues: () => data.map(r => r.slice()) }),
  getSheetId: () => 1, getLastRow: () => data.length, getLastColumn: () => H.length,
  getRange: (r, c, nr, nc) => ({
    getValues: () => data.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))),
    setValues: vals => vals.forEach((row, i) => row.forEach((v, j) => { data[r - 1 + i][c - 1 + j] = v; })),
    setValue: v => { data[r - 1][c - 1] = v; },
    getValue: () => data[r - 1][c - 1], setNumberFormat() {}, setNote() {}
  })
};
vm.runInContext('work_getSheet_ = function () { return __sheet; }; withLock_ = function (ms, fn) { return fn(); };'
  + ' ledgerCloseAllOpen_ = function (id, why, by) { __calls.close.push([id, why, by]); return 0; };'
  + ' t6UnshareCaseFolder_ = function (c, why) { __calls.unshare.push([c.id, why]); return {}; };'
  + ' bgEnqueue_ = function (k, p) { __calls.bg.push([k, p]); return true; };'
  + ' my_setExpiryByReportId_ = function () {}; my_setCaseNamesByReportId_ = function () {}; rh_loadReportIndex_ = function () { return {}; }; rh_saveReportIndex_ = function () {};'
  + ' work_getOrCreateCaseFolder_ = function () { return null; }; work_linkPartyClientIds_ = function () {}; client_findOrCreateByName_ = function () { return null; };', Object.assign(ctx, { __sheet: sheet, __calls: calls }));
const col = {}; H.forEach((h, i) => { col[h] = i; });
const cell = (id, h) => data.find(r => r[col.id] === id)[col[h]];
const read = id => ctx.work_readRow_(col, data.find(r => r[col.id] === id).slice());

// 고치기 전 셈(2026-12-30 전 work_calcDeadline_에서 양도·증여·상속·불복·경정청구 부분만 그대로 옮김) — 견주기용
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function before(seMok, up, base) {
  const b = new Date(base + 'T00:00:00'), D = { 이의신청: 90, 심사청구: 90, 심판청구: 90, 행정소송: 90, 과세적부: 30 }[up];
  if (D) { b.setDate(b.getDate() + D); return ymd(b); }
  if (up === '경정청구') return ymd(new Date(b.getFullYear() + 5, b.getMonth(), b.getDate()));
  return ymd(new Date(b.getFullYear(), b.getMonth() + { transfer: 2, gift: 3, inheritance: 6 }[seMok] + 1, 0));
}
const wd = s => '일월화수목금토'[new Date(s + 'T00:00:00Z').getUTCDay()];
console.log('1. 고침 전 → 뒤 (기준일로 셈한 법정일)');
[ // 세목, 업무, 기준일, 개요, 고침 전, 고침 뒤, 까닭
  ['transfer', '신고', '2026-11-10', null, '2027-01-31', '2027-02-01', '일요일'],
  ['transfer', '신고', '2026-10-15', null, '2026-12-31', '2026-12-31', '평일 — 그대로'],
  ['gift', '신고', '2026-10-05', null, '2027-01-31', '2027-02-01', '일요일'],
  ['gift', '신고', '2026-02-10', null, '2026-05-31', '2026-06-01', '일요일'],
  ['inheritance', '신고', '2026-07-03', null, '2027-01-31', '2027-02-01', '일요일'],
  ['inheritance', '신고', '2026-04-20', null, '2026-10-31', '2026-11-02', '토요일'],
  ['objection', '이의신청', '2026-10-12', null, '2027-01-10', '2027-01-11', '일요일'],
  ['objection', '심사청구', '2026-10-03', null, '2027-01-01', '2027-01-04', '신정 금 → 토·일 지나 월'],
  ['objection', '심판청구', '2026-11-03', null, '2027-02-01', '2027-02-01', '평일 — 그대로'],
  ['objection', '행정소송', '2026-11-10', null, '2027-02-08', '2027-02-10', '설 대체공휴일·연휴'],
  ['objection', '과세적부', '2026-11-25', null, '2026-12-25', '2026-12-28', '성탄절 금'],
  ['objection', '경정청구', '2022-01-31', null, '2027-01-31', '2027-02-01', '5년 끝이 일요일'],
  ['objection', '경정청구', '2024-05-31', null, '2029-05-31', '2029-05-31', '평일 — 그대로'],
  ['objection', '경정청구', '2024-03-01', null, '2029-03-01', '2029-03-02', '공휴일 표 밖 해의 삼일절'],
  ['objection', '경정청구', '2024-05-31', { 처분통지일: '2026-10-20' }, '2029-05-31', '2027-01-20', '늘어난 세액 — 통지 받은 날부터 3개월'],
  ['objection', '경정청구', '2024-05-31', { 처분통지일: '2026-10-31' }, '2029-05-31', '2027-02-01', '3개월 끝이 일요일'],
  ['objection', '경정청구', '2022-01-12', { 처분통지일: '2026-11-20' }, '2027-01-12', '2027-01-12', '3개월보다 5년이 먼저 끝남'],
  ['objection', '경정청구', '2019-05-31', { 후발사유안날: '2026-12-01' }, '2024-05-31', '2027-03-02', '뒤늦은 사유 — 5년이 지나도 3개월(3-1 삼일절 → 3-2)'],
  ['objection', '경정청구', '2024-05-31', { 처분통지일: '2026-12-15', 후발사유안날: '2026-11-19' }, '2029-05-31', '2027-02-19', '둘 다면 이른 날']
].forEach(t => {
  const b = before(t[0], t[1], t[2]), n = ctx.work_calcDeadline_(t[0], t[1], t[2], t[3]);
  ok(b === t[4] && n === t[5], t[0] + ' ' + t[1] + ' 기준일 ' + t[2] + (t[3] ? ' ' + JSON.stringify(t[3]) : '') + ' : ' + b + '(' + wd(b) + ') → ' + n + '(' + wd(n) + ') — ' + t[6]);
});
ok(ctx.work_calcDeadline_('objection', '경정청구', '', { 처분통지일: '2026-10-20' }) === '2027-01-20', '법정신고기한을 몰라도 통지 받은 날이 있으면 3개월(임시 7일이 아님)');
ok(ctx.work_calcDeadline_('jong', '신고', '2024-06-01') === '2024-12-16' && ctx.work_calcDeadline_('vat', '신고', '2026-06-30') === '2026-07-27' && ctx.work_calcDeadline_('income', '신고', '2026-12-31') === '2027-05-31' && ctx.work_calcDeadline_('corp', '성실신고확인', '2026-12-31') === '2027-04-30', '종부·부가·종소·법인은 전과 같음');
ok(ctx.work_calcDeadline_('transfer', '자문', '2026-11-10') === ctx.work_calcDeadline_('transfer', '신고', '2026-11-10') && ctx.work_calcDeadline_('jong', '자문', '2026-06-01') === '' && ctx.work_calcDeadline_('business', '신고', '2026-06-01') === '', '규칙 없는 업무는 전처럼 빈칸');

console.log('2. 안내 글');
const note = o => ctx.work_deadlineNote_(Object.assign({ 세목: 'objection', 업무유형: '경정청구', 상태: '진행', 사건개요: {} }, o));
const n1 = note({ 기준일: '2024-05-31', 법정일: '2029-05-31' });
ok(/5년 — 2029-05-31까지/.test(n1) && /3개월 기한이 먼저 올 수 있음/.test(n1), '날을 모르면 5년만 단정하지 않음: ' + n1);
const n2 = note({ 기준일: '2024-05-31', 법정일: '2027-01-20', 사건개요: { 처분통지일: '2026-10-20' } });
ok(/3개월 — 2027-01-20까지/.test(n2) && /5년 — 2029-05-31까지/.test(n2) && !/먼저 올 수/.test(n2), '통지 받은 날이 있으면 3개월과 5년을 함께: ' + n2);
ok(/3개월 기한이 먼저/.test(note({ 기준일: '', 법정일: '2027-01-06' })), '법정신고기한이 비어도 3개월 알림');
const old1 = { 세목: 'transfer', 업무유형: '신고', 상태: '진행', 기준일: '2026-11-10', 법정일: '2027-01-31', 사건개요: {} };
ok(/실제 기한은 2027-02-01/.test(ctx.work_deadlineNote_(old1)) && ctx.work_dueEffective_(old1) === '2027-02-01', '전에 저장된 일요일 법정일 — 시트는 그대로, 안내와 「지남」 판단은 2027-02-01');
ok(ctx.work_dueEffective_(Object.assign({}, old1, { 법정일: '2027-01-15' })) === '2027-01-15' && ctx.work_deadlineNote_(Object.assign({}, old1, { 법정일: '2027-01-15' })) === '', '직접 적으신 날(2027-01-15)은 그대로');
ok(/민법 §161/.test(ctx.work_deadlineNote_({ 세목: 'objection', 업무유형: '행정소송', 상태: '진행', 기준일: '2026-11-10', 법정일: '2027-02-10', 사건개요: {} })), '행정소송은 근거를 민법 §161로');
ok(note({ 기준일: '2024-05-31', 법정일: '2029-05-31', 상태: '완료' }) === '' && ctx.work_deadlineNote_({ 세목: 'transfer', 업무유형: '자문', 상태: '진행', 기준일: '2026-11-10', 법정일: '2027-01-31' }) === '', '끝난 사건·처리시한 사건엔 안내 없음');

console.log('3. 사건 저장');
const mk = (id, o) => addCase(Object.assign({ id: id, 고객명: '갑', 사건명: '갑_불복_경정청구', 세목: 'objection', 업무유형: '경정청구', 상태: '진행', 기준일: '2024-05-31', 법정일: '2029-05-31', 작업일지: '[]', 사건개요: '{}', 생성일: '2026-12-01', 수정일: '' }, o));
const save = p => { const r = ctx.work_updateCase0_(p); if (!r || r.success === false) console.log('    저장 답: ' + JSON.stringify(r).slice(0, 200)); return r; };
mk('D1', {});
save({ id: 'D1', 사건개요: { 처분통지일: '2026-10-20' }, 기준일: '2024-05-31' });
ok(cell('D1', '법정일') === '2027-01-20' && read('D1').법정일안내.indexOf('2027-01-20까지') > 0, '통지 받은 날을 적으면 법정일 2029-05-31 → ' + cell('D1', '법정일'));
save({ id: 'D1', 사건개요: {}, 기준일: '2024-05-31' });
ok(cell('D1', '법정일') === '2029-05-31', '지우면 다시 5년');
mk('D2', { 법정일: '2027-03-15' });
save({ id: 'D2', 사건개요: { 처분통지일: '2026-10-20' }, 기준일: '2024-05-31' });
ok(cell('D2', '법정일') === '2027-03-15' && /그대로 둠\(셈한 기한 2027-01-20\)/.test(read('D2').법정일안내), '직접 적으신 법정일(2027-03-15)은 그대로, 셈한 날은 안내로');
mk('D3', { 기준일: '', 법정일: '2026-12-08' });
save({ id: 'D3', 사건개요: { 후발사유안날: '2026-12-01' } });
ok(cell('D3', '법정일') === '2027-03-02', '임시 법정일(만든 날+7일)은 안 날부터 3개월로 바뀜');
mk('D4', { 세목: 'transfer', 업무유형: '신고', 사건명: '갑_양도_신고', 기준일: '2026-11-10', 법정일: '2027-01-31' });
save({ id: 'D4', 처리방향: '검토' });
ok(cell('D4', '법정일') === '2027-01-31', '전에 저장된 사건 — 다른 칸만 고치면 시트의 법정일은 안 바뀜');
save({ id: 'D4', 기준일: '2026-11-11' });
ok(cell('D4', '법정일') === '2027-02-01', '기준일을 고치면 휴일을 미룬 날로');
save({ id: 'D4', 법정일: '2027-01-31' });
ok(cell('D4', '법정일') === '2027-01-31', '직접 적으시면 일요일이어도 그대로');
mk('D6', { 세목: 'transfer', 업무유형: '신고', 사건명: '갑_양도_신고', 기준일: vm.runInContext("new Date('2026-11-10T00:00:00+09:00')", ctx), 법정일: '2027-01-15' });
save({ id: 'D6', 기준일: '2026-11-10', 처리방향: '검토' });
ok(cell('D6', '법정일') === '2027-01-15', '시트가 기준일을 날짜로 돌려줘도(운영 모습) 같은 기준일로 저장하면 직접 적으신 날 그대로 — 받은 ' + cell('D6', '법정일'));
mk('D5', { 법정일: '2026-12-20', 상태: '완료' });
save({ id: 'D5', 사건개요: { 처분통지일: '2026-10-20' } });
ok(cell('D5', '법정일') === '2026-12-20', '완료 사건의 완료일은 안 바뀜');

console.log('4. 날짜 대조 질문');
vm.runInContext('caseProcLoad_ = function () { return {}; };', ctx);
const asks = c => { const items = []; ctx.caseProcDateCheck_(Object.assign({ id: 'X', 사건개요: {}, 세액계산결과: [] }, c), {}, items); return items.length; };
ok(asks(old1) === 0 && asks(Object.assign({}, old1, { 법정일: '2027-02-01' })) === 0, '휴일만 다른 옛 법정일은 「날짜가 안 맞음」으로 묻지 않음');
ok(asks(Object.assign({}, old1, { 법정일: '2027-03-31' })) === 1, '정말 다르면 전처럼 물음');

console.log('5. 넥스 경정청구 도구(세액계산 엔진)');
const W = { NX_HOLIDAY_DATES_: vm.runInContext('NX_HOLIDAY_DATES_', ctx) };
new Function('window', fs.readFileSync(path.join(G, 'manage/taxcalc-engine.html'), 'utf8').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, ''))(W);
const E = p => W.checkCorrectionClaimEligibilityJS(Object.assign({ today: '2026-12-30' }, p));
const e1 = E({ statutoryFilingDeadline: '2022-01-31' });
ok(e1.통상경정청구기한_5년 === '2027-02-01' && /3개월 기한이 먼저/.test(e1.안내.join()), '5년 끝 2027-01-31(일) → 2027-02-01, 날을 안 주면 3개월 알림');
const e2 = E({ statutoryFilingDeadline: '2024-05-31', wasIncreasedByCorrection: true, noticeReceivedDate: '2026-10-31' });
ok(e2.증액경정분_청구기한_5년상한적용후 === '2027-02-01' && !/먼저 올 수/.test(e2.안내.join()), '늘어난 세액 3개월 끝 2027-01-31(일) → 2027-02-01');
ok(E({ statutoryFilingDeadline: '2019-05-31', subsequentEventType: 'litigation_result_different', subsequentEventKnownDate: '2026-12-01' }).후발적사유_청구기한_3개월 === '2027-03-02', '뒤늦은 사유 3개월 끝 삼일절 → 2027-03-02');
let diff = [];
for (let i = 0; i < 1500; i++) { const d = ymd(new Date(2021, 0, 1 + i)), x = ctx.work_calcDeadline_('objection', '경정청구', d), y = E({ statutoryFilingDeadline: d }).통상경정청구기한_5년; if (x !== y) diff.push(d + ':' + x + '/' + y); }
ok(!diff.length, '사건 법정일과 엔진의 5년 기한이 같음(2021년부터 1,500일)' + (diff.length ? ' — 다름 ' + diff.slice(0, 5).join(', ') : ''));

diff = [];
for (let i = 0; i < 800; i++) { const d = ymd(new Date(2025, 6, 1 + i)), x = ctx.work_calcDeadline_('objection', '경정청구', '', { 처분통지일: d }), y = E({ statutoryFilingDeadline: '2025-05-31', wasIncreasedByCorrection: true, noticeReceivedDate: d }).증액경정분_통지일부터3개월; if (x !== y) diff.push(d + ':' + x + '/' + y); }
ok(!diff.length, '사건 법정일과 엔진의 3개월 기한이 같음(800일)' + (diff.length ? ' — 다름 ' + diff.slice(0, 5).join(', ') : ''));

console.log('6. 처리개요 화면 칸');
const ch = fs.readFileSync(path.join(G, 'manage/casehandling.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const i = ch.indexOf(a); return ch.slice(i, ch.indexOf(b, i)); };
const S = vm.createContext({ escapeHtml: s => String(s) });
vm.runInContext(cut('  var CH_OBJECTION_BASE_LABELS_', '  // [2026.09] "양도·상속') + cut('  function chBuildObjectionBlockHtml_', '  // [2026-12-08] 부가'), S);
const h1 = S.chBuildObjectionBlockHtml_({ 업무유형: '경정청구', 기준일: '2024-05-31', 사건개요: { 처분통지일: '2026-10-20' } }), h2 = S.chBuildObjectionBlockHtml_({ 업무유형: '이의신청', 기준일: '2026-10-12' });
ok(/id="chOv_처분통지일"[^>]*value="2026-10-20"/.test(h1) && /id="chOv_후발사유안날"/.test(h1), '경정청구 사건엔 두 날짜 칸이 보이고 적은 값이 들어 있음');
ok(!/처분통지일|후발사유안날/.test(h2), '다른 불복 업무엔 안 보임');

console.log((fail ? '✗' : '✓') + ' 기한 셈 점검 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
