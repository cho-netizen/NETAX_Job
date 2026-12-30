// [2026.12.04] 사건 상태 「취소」 흉내 시험 — 진짜 서버 코드(gs-backend/*.js 전부)를 가짜 시트 위에서 돌린다.
//  세무사님 「사건 진행,보류,완료가 있는데, 취소로 분류할 수 있는 기능이 없다」 → 「권커푸배」(계획서 _기록/사건상태_취소_계획서_20261204.html)
//  보는 것: 끝난 사건 잣대 · 진행→취소(질문 닫기·로봇 공유 거둠·작업일지 사유·법정일 그대로·달력 서명) · 취소→진행(되돌림 줄) · 완료→취소(법정일 되살림)
//           기한 알림·이음챗·텔레그램·브리핑에서 빠짐 · 미수에서 청구액 빠짐 · 넥스 취소는 확인 카드(상태 도구·화면 일 대행 둘 다) · 이음매 점검 줄
// 실행: node tools/case-cancel-check.js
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
const logs = id => JSON.parse(cell(id, '작업일지') || '[]');

console.log('1. 끝난 사건 잣대');
const C = ctx.caseClosed_;
ok(C({ 상태: '완료' }) && C({ 상태: '취소' }) && C('취소') && C(' 완료 '), '완료·취소 = 끝난 사건(글자·사건 둘 다)');
ok(!C({ 상태: '진행' }) && !C({ 상태: '보류' }) && !C('') && !C(null), '진행·보류·빈칸 = 끝나지 않음');
ok(JSON.stringify(ctx.CASE_STATUS_LIST_ || vm.runInContext('CASE_STATUS_LIST_', ctx)) === JSON.stringify(['진행', '보류', '완료', '취소']), '상태 넷');

console.log('2. 진행 → 취소');
addCase({ id: 'K1', 고객명: '갑', 사건명: '갑_양도_신고', 세목: 'transfer', 업무유형: '신고', 상태: '진행', 법정일: '2027-01-31', 작업일지: '[]', 폴더ID: 'F1' });
const sigBefore = ctx.work_calSig_(ctx.work_readRow_(col, data[1].slice()));
let r = ctx.work_updateCase0_({ id: 'K1', 상태: '취소', 취소사유: '고객 철회' });
ok(r && r.success !== false, '저장 성공');
ok(cell('K1', '상태') === '취소', '상태 = 취소');
ok(cell('K1', '법정일') === '2027-01-31' && !cell('K1', '완료전법정일'), '법정일 그대로(완료처럼 바꾸지 않음)');
ok(calls.close.some(x => x[0] === 'K1' && x[1] === '사건 취소'), '남은 질문 닫음(사유 「사건 취소」)');
ok(calls.unshare.some(x => x[0] === 'K1' && /취소/.test(x[1])), '시험 로봇 폴더 공유 거둠');
ok(logs('K1').some(l => l.text === '사건 취소 — 고객 철회'), '작업일지 「사건 취소 — 고객 철회」');
ok(ctx.work_calSig_(ctx.work_readRow_(col, data[1].slice())) !== sigBefore && ctx.work_calSig_({ 상태: '취소', 법정일: '2027-01-31' }) === '["취소"]', '달력 서명이 바뀜 → 뒤에서 달력 일정 지움');
const n0 = logs('K1').length, c0 = calls.close.length;
ctx.work_updateCase0_({ id: 'K1', 상태: '취소' });
ok(logs('K1').length === n0 && calls.close.length === c0, '이미 취소인 사건을 다시 저장 — 줄·질문 닫기 안 늘어남');

console.log('3. 취소 → 진행(되돌림)');
ctx.work_updateCase0_({ id: 'K1', 상태: '진행' });
ok(cell('K1', '상태') === '진행' && cell('K1', '법정일') === '2027-01-31', '진행으로 돌아옴·법정일 그대로');
ok(logs('K1').slice(-1)[0].text === '취소 되돌림 → 진행', '작업일지 「취소 되돌림 → 진행」');
ok(ctx.work_calSig_(ctx.work_readRow_(col, data[1].slice())) === sigBefore, '달력 서명이 처음과 같음 → 달력 일정 다시 올림');

console.log('4. 사유 없이 취소 · 완료 → 취소');
addCase({ id: 'K2', 고객명: '을', 사건명: '을_증여_자문', 세목: 'gift', 업무유형: '자문', 상태: '진행', 법정일: '2027-02-28', 작업일지: '[]' });
ctx.work_updateCase0_({ id: 'K2', 상태: '완료', 완료일: '2026-12-01' });
ok(cell('K2', '법정일') === '2026-12-01' && cell('K2', '완료전법정일') === '2027-02-28', '완료 — 법정일이 완료일로·원래 날짜 보관(예전과 같음)');
ok(calls.close.some(x => x[0] === 'K2' && x[1] === '사건 완료'), '완료 — 남은 질문 닫음(그 사건 id로)');
vm.runInContext('__wl = withLock_; withLock_ = function () { return { error: "바쁨" }; };', ctx);
let thrown = ''; try { ctx.work_updateCaseMust_({ id: 'K2', 상태: '진행' }); } catch (e) { thrown = String(e.message); }
vm.runInContext('withLock_ = __wl;', ctx);
ok(/바쁨/.test(thrown) && cell('K2', '상태') === '완료', '저장 잠금을 못 얻으면 예외로 알림(조용히 넘어가지 않음)');
const u0 = calls.unshare.length;
ctx.work_updateCase0_({ id: 'K2', 상태: '취소' });
ok(cell('K2', '상태') === '취소' && cell('K2', '법정일') === '2027-02-28' && !cell('K2', '완료전법정일'), '완료 → 취소: 원래 법정일 되살림');
ok(logs('K2').slice(-1)[0].text === '사건 취소', '사유 없으면 「사건 취소」만');
ok(calls.unshare.length === u0, '완료 → 취소는 이미 끝난 사건이라 공유 거두기 다시 안 함');

console.log('5. 끝난 사건이 빠지는 자리');
const cases = [{ id: 'a', 사건명: '진행건', 상태: '진행', 법정일: '2026-12-10' }, { id: 'b', 사건명: '취소건', 상태: '취소', 법정일: '2026-12-10' }, { id: 'c', 사건명: '완료건', 상태: '완료', 법정일: '2026-12-10' }];
ok(cases.filter(ctx.awOpen_).map(c => c.id).join() === 'a', '기한·멈춘 사건 알림(awOpen_) — 진행만');
ok(cases.filter(ctx.eumCaseOpen_).map(c => c.id).join() === 'a', '이음챗 진행 사건(eumCaseOpen_) — 진행만');
ok(!/caseClosed_/.test('') && /caseClosed_/.test(String(ctx.brfDeadline_)), '아침 브리핑 마감 — 끝난 사건 잣대를 씀');
['tg_dayText_', 'todoList_', 'cpWatchCase_', 'caseProcBasicItems_'].forEach(fn => { if (typeof ctx[fn] === 'function') ok(!/\.상태 !== '완료'|상태 \|\| ''\)\s*!== '완료'/.test(String(ctx[fn])), fn + ' — 「완료가 아니면 진행 중」 남지 않음'); });
// 서버 전체에서 사건 상태를 '완료'와 직접 견주는 곳 — 남겨 둔 것(완료일 셈·완료 처리 순간·노하우)만
const all = fs.readdirSync(G).filter(f => /\.js$/.test(f) && f !== 'Generated.js').map(f => fs.readFileSync(path.join(G, f), 'utf8').split('\n').map((l, i) => [f, i + 1, l])).flat();
const raw = all.filter(([f, n, l]) => /(\.상태|상태\])( \|\| ''\))?(\.trim\(\))?\)? *(!==|===) *'완료'/.test(l) && !/wasCompleted|완료일 보정|params\.상태 ===|r\.상태 === '완료' && r\.폴더ID|'완료'\/\.test/.test(l));
ok(raw.length === 0, '사건 상태를 「완료」와 직접 견주는 곳 0' + (raw.length ? ' — ' + raw.map(x => x[0] + ':' + x[1]).join(', ') : ''));

console.log('6. 미수');
const logs6 = [{ 고객ID: 'P1', 금액: 100000 }];
vm.runInContext('client_getConsultLogs = function () { return { logs: __l6 }; }; awNoticeAdd_ = function (k, t) { __n6.push(t); };', Object.assign(ctx, { __l6: logs6, __n6: [] }));
const old = '2026-01-01';
const due = ctx.awUnpaidCheck_([
  { 고객ID: 'P1', 고객명: '병', 사건명: '병_양도_신고', 상태: '진행', 사건개요: JSON.stringify({ 청구액: '500,000' }), 수정일: old },
  { 고객ID: 'P1', 고객명: '병', 사건명: '병_증여_자문', 상태: '취소', 사건개요: JSON.stringify({ 청구액: '3,000,000' }), 수정일: old }
], 30);
ok(due.length === 1 && due[0].미수 === 400000, '취소 사건 청구액 300만원은 미수에서 빠짐 — 미수 40만원(진행 건 청구 50만 − 받은 10만)');

console.log('7. 넥스 도구·이음매');
const tools = fs.readFileSync(path.join(G, 'NexTools.html'), 'utf8');
ok(/enum: \['진행', '보류', '완료', '취소'\], description: '바꿀 상태' \},\s*\n?\s*cancelReason/.test(tools.replace(/\r/g, '')), '넥스 상태 바꾸기 도구에 취소·사유');
const code = fs.readFileSync(path.join(G, 'Code.js'), 'utf8');
ok(/String\(input\.status \|\| ''\)\.trim\(\) === '취소'\) \{[\s\S]{0,300}aiCaseCancelCard_\(input, targetPath\)[\s\S]{0,400}aiConfirmToolCard_\(block, clientActions, 'case_cancel'/.test(code), '넥스가 취소로 바꾸면 [실행] 확인 카드');
// [2026.12.30] 화면 일 대행(screen_action work_update_case)의 취소도 카드로 — 저장 입구에 닿은 것을 세어 본다
const saved = []; Object.assign(ctx, { __saved: saved });
vm.runInContext('dispatchClientAction_ = function (b) { __saved.push(Object.assign({}, b)); var r = work_doPost(b); return { getContent: function () { return JSON.stringify(r); } }; };', ctx);
addCase({ id: 'K7', 고객명: '정', 사건명: '정_양도_신고', 세목: 'transfer', 업무유형: '신고', 상태: '진행', 법정일: '2027-03-31', 작업일지: '[]' });
const scr = p => ctx.nexScreenRun_({ action: 'work_update_case', payload: p }, '');
let s1 = scr({ id: 'K7', 상태: ' 취소 ', 취소사유: '고객 철회', 담당자: '무' });
ok(s1.card && !s1.result && saved.length === 0 && cell('K7', '상태') === '진행' && cell('K7', '담당자') === '' && logs('K7').length === 0, '화면 일 대행으로 취소 — 저장하지 않고 카드만');
const same = ctx.aiCaseCancelCard_({ caseId: 'K7', cancelReason: '고객 철회' }, []);
ok(s1.card && s1.card.type === 'confirm_action' && s1.card.kind === 'case_cancel' && s1.card.label === '사건 취소' && s1.card.gasAction === 'work_update_case' && s1.card.summary === same.summary && JSON.stringify(s1.card.payload) === JSON.stringify({ id: 'K7', 상태: '취소', 취소사유: '고객 철회' }), '이미 있는 취소 카드와 글·내용이 같음(다른 칸은 안 실음)');
ok(/정_양도_신고/.test(same.summary) && /고객 철회/.test(same.summary) && /이미 했다고 말하지 마라/.test(s1.note) && /담당자/.test(s1.note), '넥스에게 「아직 안 했다」와 저장 안 한 칸을 알림');
ok(/if \(sr\.card\) \{[^\n]*status: 'proposed', note: sr\.note \|\|/.test(code), '그 알림이 넥스 답으로 이어짐');
ok(scr({ 상태: '취소' }).error && scr({ id: '없음', 상태: '취소' }).error && saved.length === 0, '사건 번호가 없거나 틀리면 거절');
let s2 = scr({ id: 'K7', 상태: '보류', 담당자: '무' });
ok(s2.result && s2.result.success !== false && saved.length === 1 && saved[0]._by === '넥스' && cell('K7', '상태') === '보류' && cell('K7', '담당자') === '무', '취소가 아닌 고치기는 바로 저장(넥스 값으로)');
ctx.work_doPost(Object.assign({ action: s1.card.gasAction }, s1.card.payload));
ok(cell('K7', '상태') === '취소' && logs('K7').slice(-1)[0].text === '사건 취소 — 고객 철회', '카드의 [실행]을 누르면 취소되고 사유가 남음');
s2 = scr({ id: 'K7', 상태: '취소' });
ok(s2.result && /이미 취소/.test(s2.result.note) && saved.length === 1, '이미 취소인 사건 — 카드 없이 알림만');
s2 = scr({ id: 'K7', 상태: '취소', 담당자: '기' });
ok(s2.result && !s2.card && saved.length === 2 && saved[1].상태 === undefined && cell('K7', '담당자') === '기' && cell('K7', '상태') === '취소', '이미 취소인 사건의 다른 칸 고치기는 그대로');
s2 = scr({ id: 'K7', 상태: '진행' });
ok(s2.result && cell('K7', '상태') === '진행', '취소 되돌리기는 그대로');
ctx.work_doPost({ action: 'work_update_case', id: 'K7', 상태: '취소', 취소사유: '중복' });
ok(cell('K7', '상태') === '취소' && logs('K7').slice(-1)[0].text === '사건 취소 — 중복', '세무사님 화면 저장은 카드 없이 바로 취소');
const seam = (ctx.commSeamList_ ? ctx.commSeamList_() : []).find(s => /사건 상태 「취소」/.test(s.길));
let sr = 'x'; try { sr = seam && seam.fn(); } catch (e) { sr = 'error ' + e.message; }
ok(seam && sr === '', '이음매 점검 줄 통과' + (sr ? ' — ' + sr : ''));

console.log('\n' + (fail ? '실패 ' + fail + ' · 통과 ' + pass : '모두 통과 ' + pass));
process.exit(fail ? 1 : 0);
