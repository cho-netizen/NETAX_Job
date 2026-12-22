// [2026-12-17] 이음챗 새 문의 방 ↔ 같은 이름 고객 사건 잇기 시험 — 세무사님 「왜 노가람사건이 이음챗과 넥스창이 자동연결되지 않나?」 → 권장 (나) 「권커푸배」
//  (사건 이름이 「가상·모의·시험」으로 시작하면 진행 사건으로 안 치므로 시험 이름은 보통 이름으로 — 실제 고객 이름·번호는 넣지 않는다)
//  진짜 서버 코드(EumChat.js 전체·Telegram.js 두 봇 받는 길·CommSeams.js 이음매 줄)를 흉내 시트 위에서 돌린다.
//  ① 고객이 스스로 들어와 「새 문의」가 된 방 + 고객관리 같은 이름(번호 없음)·진행 사건 → 5분 틱이 텔레그램 단추 한 번
//  ② 다시 돌려도 또 보내지 않음 ③ 세무사님이 여신 방·「잇지 않음」 방·이어진 방·한 달 넘게 조용한 방은 안 물음
//  ④ 후보 없으면 표시만 하고 6시간 뒤 다시 봄 ⑤ 봇이 안 되면 표시하지 않음(다음 틱에 다시)
//  ⑥ 단추 → 화면과 같은 길(eumAdmLink_ same → eumAdmAdopt_)·번호가 고객관리에 적힘·방이 사건에 이어짐 ⑦ 같은 단추 다시 → 「이미 이어짐」
//  ⑧ 「잇지 않음」 ⑨ 사건 이름 속 이름(part) → 새 고객으로 올려 공동 의뢰인 ⑩ 두 봇 받는 길이 'el'을 받음 ⑪ 이음매 줄 통과
//  쓰는 법: node tools/eum-namelink-check.js   (고치기 전 판으로: EUM_SRC_DIR=옛 gs-backend — 그러면 실패해야 맞다)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.EUM_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
const read = (f) => { try { return fs.readFileSync(path.join(G, f), 'utf8'); } catch (e) { return ''; } };

let NOW = new Date('2026-12-17T12:00:00+09:00').getTime();
const DAY = 86400000;
const props = {}, cache = {};
const SENT = [], EDITS = [], ANSWERS = [], LINKCASE = [], ADOPT = [];
let TG_READY = true;
const CLIENTS = [
  ['id', '성명', '전화번호'],
  ['cl-gap', '노가람', ''],
  ['cl-kim', '김사건', ''],
  ['cl-lee', '이동명', ''],
];
const CASES = [
  { id: 'case-gap', 사건명: '노가람(노바다,노하늘)_증여_신고', 고객명: '노가람', 고객ID: 'cl-gap', 상태: '진행', 폴더ID: 'F1', 사건개요: {} },
  { id: 'case-old', 사건명: '이동명_양도_신고', 고객명: '이동명', 고객ID: 'cl-lee', 상태: '완료', 폴더ID: 'F2', 사건개요: {} },
];
const room = (pid, name, phone, memo, extra) => Object.assign({ _r: 2, pid, 이름: name, 휴대폰: phone, 고객ID: '', 만든때: NOW - DAY, 마지막때: NOW - 3600000, 고객안읽음: 0, 세무사안읽음: 0, 상태: '새 문의', 메모: JSON.stringify(memo || {}) }, extra || {});
let ROOMS = [];
const reset = () => {
  ROOMS = [
    room('r-gap', '노가람', '010-0000-0001', { typed: '노가람', cur: '01000000001' }),   // ① 고객이 스스로 들어온 방
    room('r-byt', '노가람', '010-0000-0002', { byT: NOW - DAY, cur: '01000000002' }),     // 세무사님이 연 방
    room('r-no', '노가람', '010-0000-0003', { typed: '노가람', nlNo: 1 }),                 // 「잇지 않음」 하신 방
    room('r-done', '김사건', '010-0000-0004', { typed: '김사건' }, { 고객ID: 'cl-kim', 상태: '고객' }),
    room('r-old', '노가람', '010-0000-0005', { typed: '노가람' }, { 마지막때: NOW - 40 * DAY, 만든때: NOW - 40 * DAY }),
    room('r-none', '아무개', '010-0000-0006', { typed: '아무개' }),                        // 후보 없음
    room('r-part', '노바다', '010-0000-0007', { typed: '노바다' }),                        // 사건 이름 속 이름
  ];
  SENT.length = 0; EDITS.length = 0; ANSWERS.length = 0; LINKCASE.length = 0; ADOPT.length = 0;
  CLIENTS[1][2] = '';
};
const fakeSh = { getRange: () => ({ setValues: () => {}, setNumberFormat: function () { return this; }, setValue: () => {} }) };
const ctx = {
  JSON, Math, Object, Array, String, Number, RegExp, console, Date,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(),
  tg_ready_: () => TG_READY,
  tg_send_: (text, opt) => { if (!TG_READY) return { ok: false }; SENT.push({ text, opt }); return { ok: true, bot: 'eum', mid: 100 + SENT.length }; },
  tg_edit_: () => ({ ok: true }),
  tg_openBtn_: (cid, scr, label) => ({ text: label, app: 'https://job.netax.kr/app/?s=' + scr }),
  tg_filter_: s => s,
  caseClosed_: c => /완료|취소/.test(String(c.상태 || '')),
  work_getCases: () => ({ cases: CASES }),
  client_getSheets_: () => ({ clients: { getDataRange: () => ({ getValues: () => CLIENTS.map(r => r.slice()) }) } }),
  CLIENT_HEADERS: ['id', '성명', '전화번호'],
  client_colMap_: (hdr) => { const o = {}; hdr.forEach((h, i) => { o[h] = i; }); return o; },
  client_splitPhoneNumbers_: s => String(s || '').split(/[,\s]+/).filter(Boolean),
  client_findOrCreateByName_: (name, phone) => { const id = 'cl-new-' + name; CLIENTS.push([id, name, phone]); return { id }; },
  client_linkClientToCaseOverview_: (caseId, clientId) => { LINKCASE.push([caseId, clientId]); const c = CASES.find(x => x.id === caseId); (c.사건개요.고객추가ID목록 = c.사건개요.고객추가ID목록 || []).push(clientId); },
  MY_SHEET_ID: 'x', SpreadsheetApp: { openById: () => { throw new Error('시트를 열면 안 됨'); } },
};
vm.createContext(ctx);
const eumSrc = read('EumChat.js'), tgSrc = read('Telegram.js'), seamSrc = read('CommSeams.js');
ok(!!eumSrc && !!tgSrc, 'EumChat.js·Telegram.js가 있다');
try { vm.runInContext(eumSrc, ctx); } catch (e) { ok(false, 'EumChat.js 싣기: ' + e.message); }
try { vm.runInContext(tgSrc, ctx); } catch (e) { ok(false, 'Telegram.js 싣기: ' + e.message); }
// 시트 대신 흉내 줄(같은 객체를 돌려주므로 eumPut_은 할 일이 없다)
ctx.eumRows_ = (name) => ({ sh: fakeSh, rows: name === ctx.EUM_R_ ? ROOMS : [] });
ctx.eumPut_ = () => {}; ctx.eumAdd_ = () => {};
// Telegram.js를 실으면 진짜 tg_* 가 흉내를 덮으므로 다시 건다
ctx.tg_ready_ = () => TG_READY;
ctx.tg_send_ = (text, opt) => { if (!TG_READY) return { ok: false }; SENT.push({ text, opt }); return { ok: true, bot: 'eum', mid: 100 + SENT.length }; };
ctx.tg_edit_ = () => ({ ok: true });
ctx.tg_openBtn_ = (cid, scr, label) => ({ text: label, app: 'https://job.netax.kr/app/?s=' + scr });
ctx.tg_filter_ = s => s;
ctx.eumNow_ = () => NOW;
ctx.eumClientById_ = (id) => { const i = CLIENTS.findIndex(r => r[0] === id); if (i < 1) return null; return { id, name: CLIENTS[i][1], phone: CLIENTS[i][2], _row: i + 1, _col: { 전화번호: 2 }, _sh: { getRange: () => ({ setNumberFormat: function () { return this; }, setValue: v => { CLIENTS[i][2] = v; } }) } }; };
ctx.eumCaseSync_ = () => ({ moved: 0 });
ctx.eumAdmAdopt_ = (b) => { ADOPT.push(b); return { success: true, moved: 2 }; };
const has = n => typeof ctx[n] === 'function';
ok(has('eumNameAskTick_') && has('eumTgNameLink_'), '새 함수 eumNameAskTick_·eumTgNameLink_가 있다');
if (!has('eumNameAskTick_')) { console.log('\n실패 ' + fail); process.exit(1); }
const memo = pid => JSON.parse(ROOMS.find(r => r.pid === pid).메모 || '{}');
const btnsOf = s => (s.opt && s.opt.buttons || []).map(row => row[0]);

// ① ~ ③
reset();
let t = ctx.eumCaseTick_(true);
ok(t && t.ask, '5분 틱(eumCaseTick_)이 같은 이름 여쭘을 부른다');
const toHwang = SENT.filter(s => /010-····-0001/.test(s.text));
ok(toHwang.length === 1, '① 노가람 새 문의 방 → 텔레그램 한 통');
const hb = toHwang[0] ? btnsOf(toHwang[0]) : [];
ok(hb.some(b => b.data === 'el|r-gap|0' && /노가람\(노바다,노하늘\)_증여_신고/.test(b.text)), '① 「사건으로 잇기」 단추(사건 이름)');
ok(hb.some(b => b.data === 'el|r-gap|x'), '① 「다른 분 — 잇지 않음」 단추');
ok(hb.some(b => b.app), '① 「넥스에서 열기」 단추');
ok(toHwang[0] && /고객관리에 이 번호가 없어/.test(toHwang[0].text) && toHwang[0].opt.bot === 'eum', '① 까닭 글·이음챗 봇으로');
ok((memo('r-gap').nlAsk || {}).opts.length === 1 && memo('r-gap').nlAsk.opts[0].c === 'cl-gap', '① 방 메모에 여쭌 것(고객·사건) 적음');
ok(!SENT.some(s => /0002|0003|0004|0005/.test(s.text) && !/0001/.test(s.text)), '③ 세무사님이 연 방·잇지 않음 방·이어진 방·옛 방에는 안 보냄');
ok(!memo('r-byt').nlAsk && !memo('r-done').nlAsk && !memo('r-old').nlAsk, '③ 그 방들 메모도 그대로');
ok(memo('r-none').nlAsk && memo('r-none').nlAsk.opts.length === 0 && !SENT.some(s => /0006/.test(s.text)), '④ 후보 없는 방 — 보내지 않고 본 때만 적음');
const partMsg = SENT.find(s => /0007/.test(s.text));
ok(!!partMsg && memo('r-part').nlAsk.opts[0].p === 1, '⑨ 사건 이름 속 이름(노바다) — 공동 의뢰인으로 잇는 단추');
const n1 = SENT.length;
ctx.eumCaseTick_(true);
ok(SENT.length === n1, '② 다시 돌려도 또 보내지 않음');
NOW += 7 * 3600000; ctx.eumCaseTick_(true);
ok(SENT.length === n1 && memo('r-none').nlAsk.at === NOW, '④ 6시간 지나면 후보 없던 방만 다시 봄(여쭌 방은 다시 안 보냄)');

// ⑤ 봇이 안 되면
reset(); TG_READY = false; ctx.eumCaseTick_(true);
ok(!memo('r-gap').nlAsk, '⑤ 봇이 안 되면 표시하지 않음(다음 틱에 다시)');
TG_READY = true; ctx.eumCaseTick_(true);
ok(SENT.some(s => /0001/.test(s.text)), '⑤ 봇이 되면 그때 보냄');

// ⑥ ⑦ 단추
let r = ctx.eumTgNameLink_('r-gap', '0');
const h = ROOMS.find(x => x.pid === 'r-gap');
ok(r.ok && /이었습니다/.test(r.text) && /파일 2개/.test(r.text), '⑥ 단추 → 이었습니다·파일 옮김 알림');
ok(h.고객ID === 'cl-gap' && h.상태 === '고객', '⑥ 방이 고객 노가람 님과 이어짐(새 문의 → 고객)');
ok(/010-0000-0001/.test(CLIENTS[1][2]), '⑥ 이 번호가 고객관리 노가람 님 전화번호에 적힘');
ok(ADOPT.length === 1 && ADOPT[0].caseId === 'case-gap', '⑥ 받아 둔 글·파일을 그 사건으로(화면과 같은 eumAdmAdopt_)');
const own = ctx.eumCasesOf_('cl-gap', CASES).own.map(c => c.id);
ok(own.length === 1 && own[0] === 'case-gap', '⑥ 이제 방의 진행 사건 1건 — 넥스 창·이음챗이 서로 따라가는 조건');
r = ctx.eumTgNameLink_('r-gap', '0');
ok(!r.ok && /이미/.test(r.text), '⑦ 같은 단추 다시 → 「이미 이어져 있습니다」');
ok(!ctx.eumTgNameLink_('r-none', '0').ok, '⑦ 여쭙지 않은 단추 번호 → 지난 단추');

// ⑧ 잇지 않음
r = ctx.eumTgNameLink_('r-part', 'x');
ok(r.ok && memo('r-part').nlNo === 1 && !ROOMS.find(x => x.pid === 'r-part').고객ID, '⑧ 「잇지 않음」 → 다시 안 묻는 표시·잇지 않음');
// ⑨ part 잇기
reset(); ctx.eumCaseTick_(true);
r = ctx.eumTgNameLink_('r-part', '0');
const p = ROOMS.find(x => x.pid === 'r-part');
ok(r.ok && p.고객ID === 'cl-new-노바다' && LINKCASE.some(x => x[0] === 'case-gap' && x[1] === 'cl-new-노바다'), '⑨ 노바다 님을 새 고객으로 올려 증여 사건 공동 의뢰인으로');

// ⑩ 두 봇 받는 길
const route = (fnName, api) => {
  const calls = []; const keep = ctx[api]; ctx[api] = (m, b) => { calls.push([m, b]); return { ok: true }; };
  const kOwn = ctx.tge_isOwner_, kOwn2 = ctx.tg_isOwner_; ctx.tge_isOwner_ = () => true; ctx.tg_isOwner_ = () => true;
  const kp = ctx.tg_props_; ctx.tg_props_ = () => ({ getProperty: () => '123' });
  reset(); ctx.eumCaseTick_(true);
  let out = null; try { out = ctx[fnName]({ callback_query: { id: 'q1', data: 'el|r-gap|0', from: { id: 123 }, message: { message_id: 9, chat: { id: 123 }, text: '🔗 노가람' } } }); } catch (e) { out = { err: e.message }; }
  ctx[api] = keep; ctx.tge_isOwner_ = kOwn; ctx.tg_isOwner_ = kOwn2; ctx.tg_props_ = kp;
  return { out, calls, linked: ROOMS.find(x => x.pid === 'r-gap').고객ID === 'cl-gap' };
};
let e1 = route('tge_handleUpdate_', 'tge_api_');
ok(e1.linked && e1.calls.some(c => c[0] === 'editMessageText' && /✅/.test(c[1].text)), '⑩ 이음챗 봇 단추 → 잇고 글에 ✅' + (e1.out && e1.out.err ? ' (' + e1.out.err + ')' : ''));
let e2 = route('tg_handleUpdate_', 'tg_api_');
ok(e2.linked && e2.calls.some(c => c[0] === 'answerCallbackQuery'), '⑩ 넥스 봇 단추 → 잇기' + (e2.out && e2.out.err ? ' (' + e2.out.err + ')' : ''));

// ⑫ [2026-12-22 ㉠] 번호·이름 둘 다 같은 새 문의 방은 묻지 않고 저절로 잇는다 — 이름만 같거나 번호만 같으면 안 잇는다
CLIENTS.length = 4; reset(); CLIENTS[1][2] = '010-0000-0001'; CLIENTS[2][2] = '010-0000-0006';
t = ctx.eumCaseTick_(true);
const g12 = ROOMS.find(x => x.pid === 'r-gap');
ok(t && t.auto && t.auto.n === 1 && g12.고객ID === 'cl-gap', '⑫ 번호·이름 같은 방(노가람) → 묻지 않고 그분으로 이음');
ok(ADOPT.length === 1 && ADOPT[0].caseId === 'case-gap', '⑫ 진행 사건 하나 → 받아 둔 글·파일을 그 사건으로');
ok(SENT.some(s => /저절로 이었습니다/.test(s.text)) && !SENT.some(s => /0001/.test(s.text) && /고객관리에 이 번호가 없어/.test(s.text)), '⑫ 봇에는 「저절로 이었습니다」 알림만(여쭘 단추 없음)');
ok(!ROOMS.find(x => x.pid === 'r-none').고객ID, '⑫ 번호만 같고 이름이 다른 방(아무개 ↔ 김사건) — 안 이음');
ok(!ROOMS.find(x => x.pid === 'r-part').고객ID && !ROOMS.find(x => x.pid === 'r-byt').고객ID && !ROOMS.find(x => x.pid === 'r-no').고객ID, '⑫ 이름만 같은 방·잇지 않음 방 — 안 이음');
CLIENTS[1][2] = ''; CLIENTS[2][2] = '';
// ⑪ 이음매 줄
let seamFn = null;
try { vm.runInContext(seamSrc, ctx); const L = ctx.commSeamList_(); seamFn = L.find(x => /같은 이름 고객 사건/.test(x.길)); } catch (e) { console.log('  이음매 표 싣기: ' + e.message); }
ok(!!seamFn, '⑪ 이음매 점검표에 새 줄이 있다');
if (seamFn) { let msg; try { msg = seamFn.fn(); } catch (e) { msg = 'throw ' + e.message; } ok(msg === '', '⑪ 이음매 줄 통과' + (msg ? ' — ' + msg : '')); }

console.log('\n' + (fail ? '실패 ' + fail : '모두 통과'));
process.exit(fail ? 1 : 0);
