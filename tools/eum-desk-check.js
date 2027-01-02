// [2026-12-23 차례 3] netax.kr 창구 — 세무사님 쪽 의뢰 처리 시험(EumDesk.js + 진짜 Code.js·EumChat.js·EumAsk.js·Telegram.js를 흉내 시트·달력 위에서)
//  세무사님 「완전 자동모드로 만들고 커푸배하라」 · 계획서 7절 차례 3의 「확인」 칸 그대로. 실제 고객 이름·번호는 넣지 않는다.
//  쓰는 법: node tools/eum-desk-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const G = path.join(__dirname, '..', 'gs-backend');
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('✗ ' + m); } else if (process.env.V) console.log('✓ ' + m); };
let NOW = new Date('2026-12-21T09:30:00+09:00').getTime(); // 월요일
const props = {}, cache = {}, exp = {}, books = {}, SMS = [], TG = [], TGAPI = [], NOTI = []; let CAL = [], evN = 0;
// ── 흉내 시트
function mkSheet(name) {
  const g = []; const cell = (r, c) => (g[r - 1] && g[r - 1][c - 1] !== undefined ? g[r - 1][c - 1] : '');
  const set = (r, c, v) => { while (g.length < r) g.push([]); const row = g[r - 1]; while (row.length < c) row.push(''); row[c - 1] = v; };
  const width = () => g.reduce((m, r) => Math.max(m, r.length), 1);
  const range = (r, c, h = 1, w = 1) => { const R = {
    getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, k) => cell(r + i, c + k))), getValue: () => cell(r, c), getDisplayValues: () => R.getValues().map(x => x.map(String)),
    setValues: v => { v.forEach((row, i) => row.forEach((x, k) => set(r + i, c + k, x))); return R; }, setValue: v => { set(r, c, v); return R; }, setNumberFormat: () => R, clearContent: () => { for (let i = 0; i < h; i++) for (let k = 0; k < w; k++) set(r + i, c + k, ''); return R; } };
    return new Proxy(R, { get: (t, k) => k in t ? t[k] : () => R }); };
  const S = { getName: () => name, getRange: (r, c, h, w) => range(r, c, h, w), getLastRow: () => { for (let i = g.length; i > 0; i--) if (g[i - 1].some(x => x !== '' && x != null)) return i; return 0; }, getLastColumn: width, getMaxColumns: () => 40, getMaxRows: () => 1000,
    getDataRange: () => range(1, 1, Math.max(1, S.getLastRow()), width()), appendRow: v => { const r = S.getLastRow() + 1; v.forEach((x, k) => set(r, k + 1, x)); }, deleteRow: r => g.splice(r - 1, 1), _g: g };
  return new Proxy(S, { get: (t, k) => k in t ? t[k] : () => S });
}
function mkBook(id) { const sh = {}; const B = { getSheetByName: x => sh[x] || null, insertSheet: x => (sh[x] = mkSheet(x)), getSheets: () => Object.values(sh), getId: () => id, _sh: sh }; return new Proxy(B, { get: (t, k) => k in t ? t[k] : () => B }); }
const openById = id => books[id] || (books[id] = mkBook(id));
// ── 흉내 달력
const mkEv = (title, s, e, o) => { const E = { id: 'ev' + (++evN), title, s, e, desc: (o && o.description) || '', color: '' }; CAL.push(E); return wrap(E); };
const wrap = E => ({ getId: () => E.id, getStartTime: () => E.s, getEndTime: () => E.e, getTitle: () => E.title, setTitle: t => { E.title = t; }, setDescription: t => { E.desc = t; }, getDescription: () => E.desc, setColor: c => { E.color = c; }, addPopupReminder: () => {}, getTransparency: () => 'OPAQUE', deleteEvent: () => { CAL = CAL.filter(x => x !== E); } });
const cal = { getEvents: (a, b) => CAL.filter(E => E.s < b && E.e > a).map(wrap), createEvent: mkEv, getEventById: id => { const E = CAL.find(x => x.id === id); return E ? wrap(E) : null; } };
const fmt = (d, tz, f) => { const k = new Date(new Date(d).getTime() + 9 * 3600000), p = (x) => String(x).padStart(2, '0'); const m = { yyyy: k.getUTCFullYear(), yy: String(k.getUTCFullYear()).slice(2), MM: p(k.getUTCMonth() + 1), dd: p(k.getUTCDate()), HH: p(k.getUTCHours()), mm: p(k.getUTCMinutes()), ss: p(k.getUTCSeconds()), u: k.getUTCDay() || 7, H: k.getUTCHours(), M: k.getUTCMonth() + 1, d: k.getUTCDate() }; return f.replace(/yyyy|yy|MM|dd|HH|mm|ss|u|H|M|d/g, x => m[x]); };
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : any(), apply: () => any() });
const ctx = { console: { log() {}, error() {}, warn() {} }, Date: FD,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, setProperties: o => Object.assign(props, o), deleteProperty: k => { delete props[k]; }, getProperties: () => props, getKeys: () => Object.keys(props) }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache && !(exp[k] <= NOW) ? cache[k] : null), put: (k, v, t) => { cache[k] = v; exp[k] = NOW + (t || 600) * 1000; }, putAll: o => Object.assign(cache, o), getAll: ks => Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])), remove: k => { delete cache[k]; }, removeAll: ks => ks.forEach(k => delete cache[k]) }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {}, hasLock: () => true }) },
  Utilities: { formatDate: fmt, getUuid: () => crypto.randomUUID(), sleep: () => {}, base64Encode: b => Buffer.from(b).toString('base64'), computeDigest: (a, s) => [...crypto.createHash('sha256').update(String(s)).digest()], DigestAlgorithm: { SHA_256: 1, MD5: 2 }, Charset: { UTF_8: 1 } },
  SpreadsheetApp: { openById, flush: () => {} }, CalendarApp: { getCalendarById: () => cal, EventTransparency: { TRANSPARENT: 'TRANSPARENT' } },
  UrlFetchApp: { fetch: u => { throw new Error('바깥 호출 ' + String(u).slice(0, 60)); } }, DriveApp: any(), ScriptApp: any(), Session: any(), HtmlService: any(), ContentService: any(), GmailApp: any(), MailApp: any(), Logger: { log() {} }, Drive: any() };
vm.createContext(ctx);
for (const f of ['HolidayDates.js', 'FileSafe.js', 'Code.js', 'EumChat.js', 'EumWork.js', 'EumSign.js', 'EumAsk.js', 'EumDesk.js', 'EumDocs.js', 'EumReport.js', 'Telegram.js']) { try { vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), ctx, { filename: f }); } catch (e) { ok(false, f + ' 싣기: ' + e.message); } }
const J = x => JSON.stringify(x), run = c => vm.runInContext(c, ctx);
// 바깥으로 나가는 것·사건 목록만 흉내
let CASES = [], CLIENTS = [];
Object.assign(ctx, {
  __sms: (to, m) => { SMS.push({ to, m }); return true; }, __tg: (t, o) => { TG.push({ t, o }); return { ok: true, key: 'k', mid: TG.length }; }, __api: (m, b) => { TGAPI.push({ m, b }); return { ok: true }; }, __noti: (l, t) => { NOTI.push(t); }, __cases: () => CASES,
  __cl: (name, phone) => { let c = CLIENTS.find(x => x.성명 === name); if (!c) { c = { id: 'cl' + (CLIENTS.length + 1), 성명: name, 전화번호: phone || '' }; CLIENTS.push(c); } return { id: c.id }; },
  __byId: id => { const c = CLIENTS.find(x => x.id === id); return c ? { id: c.id, name: c.성명, phone: c.전화번호, _row: 2, _col: { 전화번호: 1 }, _sh: mkSheet('c') } : null; }, __upd: p => { const c = CLIENTS.find(x => x.id === p.id); if (!c) return { success: false }; Object.assign(c, p); return { success: true }; } });
run(`booking_smsLater_ = __sms; tg_ready_ = () => true; tg_send_ = __tg; tg_api_ = __api; tge_api_ = __api; notifyOwner_ = __noti; eumCases_ = __cases; client_findOrCreateByName_ = __cl; client_updateClient = __upd; eumClientById_ = __byId;
  eumClientByPhone_ = () => null; eumNoPhoneSameName_ = () => []; eumInvite_ = () => ({ inv: 'x' }); eumOpenBtn_ = () => ({ text: '이음챗 열기', url: 'https://example.invalid' });
  if (typeof booking_notifyOwner_ === 'function') booking_notifyOwner_ = () => {}; bgEnqueue_ = (k, a) => { __BG.push([k, a]); return true; }; __BG = []; __LOGS = []; __realLog = client_addConsultLog; `);
// 상담기록 쓰기는 진짜 첫 줄(영수증 → 일감 닫기)만 보고 나머지는 적어 둔다
run(`client_addConsultLog = function (p) { const dk = eumPayReceiptIn_(p); if (dk) return dk; __LOGS.push(p); return { success: true }; };`);
ok(/eumPayReceiptIn_/.test(String(run('__realLog'))), '진짜 client_addConsultLog가 영수증 일감을 먼저 본다');
const app = openById(run('BOOKING_SHEET_ID')).insertSheet('Applications'); app.appendRow(['신청일시', '성함', '연락처', '유형', '세무', '상황', '예약일', '예약시간', '출처', '상태', '확정일', '이벤트ID', '연결사건ID']);
const NAMES = { a: ['가나다', '010-0000-0001'], b: ['라마바', '010-0000-0002'], c: ['사아자', '010-0000-0003'], d: ['가나다', '010-0000-0004'], e: ['차카타', '010-0000-0005'] };
const RS = run('eumSheet_(EUM_R_, EUM_RH_)');
for (const k in NAMES) RS.appendRow(['r' + k, NAMES[k][0], NAMES[k][1], '', NOW, NOW, 0, 0, '새 문의', '{}']);
const room = k => run(`eumRoom_('r${k}').room`), memo = k => JSON.parse(room(k).메모 || '{}'), au = k => J({ pid: 'r' + k, hash: 'h' });
const adm = (op, b) => run(`eumDeskOp_(${J(op)}, ${J(b || {})})`), msgs = k => run('eumRows_(EUM_M_, EUM_MH_).rows').filter(m => m.pid === 'r' + k);
const bookRow = k => { for (let r = app.getLastRow(); r > 1; r--) if (app.getRange(r, 20).getValue() === 'r' + k) return app.getRange(r, 1, 1, 23).getValues()[0]; return null; };
const ask = (k, o) => run(`eumAsk_(${au(k)}, ${J(Object.assign({ field: '증여', text: '자녀에게 아파트 증여', ok4: [true, true, true, true], consent: true, mode: 'review' }, o || {}))})`);

// ① 검토 뒤 의뢰 → 입금 확인 → 검토 대기·수금·영수증 일감 → 두 번 누르기 → 영수증 들어오면 닫힘
let r = ask('a'); ok(r.ok, '① 의뢰 ' + J(r));
ok(TG.slice(-1)[0] && J(TG.slice(-1)[0].o.buttons).includes('ep|d|ra'), '① 봇 알림에 「입금 확인」 단추');
ok(!/\d원/.test(TG.slice(-1)[0].t), '① 봇 글에 금액 없음(거르개에 가려질 글)');
r = run(`eumPropose = eumAdmPropose_({ pid: 'ra', slots: [{ d: '2026-12-23', t: '10:00' }] })`); ok(r.unpaid, '① 입금 전 일정 제안은 여쭘');
r = adm('deskPay', { pid: 'ra', kind: '착수금' }); ok(r.success && r.amt === 100000 && r.state === '검토 대기' && r.needCase, '① 입금 확인 ' + J(r));
ok(bookRow('a')[22] === '입금 확인' && memo('a').ask.paidAt === NOW, '① 예약 줄·방 메모');
ok(run('__LOGS').length === 1 && run('__LOGS')[0].금액 === 100000 && run('__LOGS')[0].유형 === '수금', '① 수금 기록 한 줄');
ok(adm('deskReceipts').list.length === 1, '① 현금영수증 일감');
ok(!adm('deskPay', { pid: 'ra', kind: '착수금' }).success && adm('deskReceipts').list.length === 1, '① 두 번 눌러도 한 번');
r = run(`client_addConsultLog({ 고객명: '가나다', 날짜: '2026-12-21', 금액: 100000, 수취증빙: '현금영수증', 승인번호: 'N1' })`);
ok(r.already && adm('deskReceipts').list.length === 0 && run('__LOGS').length === 1, '① 영수증이 들어오면 새 줄 없이 일감만 닫힘 ' + J(r));
r = run(`client_addConsultLog({ 고객명: '가나다', 날짜: '2026-12-21', 금액: 100000, 수취증빙: '현금영수증' })`); ok(run('__LOGS').length === 2, '① 다른 영수증(이미 닫힌 뒤)은 예전처럼 새 줄');
r = run(`eumRead_(${au('a')}, {})`); ok(r.askState === '검토 대기', '① 고객 읽기 답에 의뢰 상태 ' + r.askState);

// ② 방문 일정 제안 셋 → 고름 → 확정·나머지 풀림·달력·문자
r = adm('deskSlots'); ok(r.success && r.days.length === 10 && r.days.every(d => new Date(d.d + 'T00:00:00Z').getUTCDay() % 6 !== 0), '② 빈 시간 열흘(평일)');
const S3 = [{ d: '2026-12-23', t: '14:00' }, { d: '2026-12-23', t: '10:00' }, { d: '2026-12-24', t: '10:00' }];
r = adm('deskPropose', { pid: 'ra', slots: S3 }); ok(r.success && CAL.length === 3, '② 제안 → 달력 셋 붙잡음 ' + J(r)); const vid = r.id;
ok(msgs('a').slice(-1)[0].표시.includes('visit:' + vid), '② 방에 제안 글');
ok(run(`eumRead_(${au('a')}, {})`).visit.slots.length === 3 && !/ev\d/.test(J(run(`eumRead_(${au('a')}, {})`).visit)), '② 고객 답에 시간 셋(달력 번호는 안 감)');
ok(run(`booking_isSlotBusy_(CalendarApp.getCalendarById(''), new Date('2026-12-23T10:00:00+09:00'), new Date('2026-12-23T11:00:00+09:00'))`), '② 붙잡은 시간은 다른 분이 못 잡음');
r = adm('deskPropose', { pid: 'rb', slots: [{ d: '2026-12-23', t: '10:00' }], force: 1 }); ok(!r.success && CAL.length === 3, '② 다른 방에 같은 시간 제안도 막힘 ' + J(r));
const s0 = SMS.length; r = run(`eumVisitPick_(${au('a')}, { vid: '${vid}', i: 0 })`);
ok(r.ok && r.visit.state === '확정' && CAL.length === 1 && CAL[0].s.getTime() === new Date('2026-12-23T10:00:00+09:00').getTime() && CAL[0].title === '가나다', '② 고르면 확정·하나만 남음 ' + J(r) + CAL.map(c => c.title));
ok(bookRow('a')[9] === '확정' && SMS.length > s0, '② 예약 줄 확정·확정 문자'); ok(msgs('a').slice(-1)[0].누가 === 'c' && /12월 23일\(수\) 10:00/.test(msgs('a').slice(-1)[0].글), '② 방에 고객 줄 ' + msgs('a').slice(-1)[0].글);
ok(!run(`eumVisitPick_(${au('a')}, { vid: '${vid}', i: 1 })`).ok, '② 다시 고르기 막힘');

// ③ 48시간 뒤 풀림 · 다른 시간이 필요합니다
r = adm('deskPropose', { pid: 'rb', slots: [{ d: '2026-12-28', t: '10:00' }, { d: '2026-12-28', t: '11:00' }], force: 1 }); ok(r.success && CAL.length === 3, '③ 제안(의뢰 없는 방) ' + J(r));
NOW += 47 * 3600000; run('eumVisitSweep_(eumRows_(EUM_R_, EUM_RH_).rows)'); ok(CAL.length === 3, '③ 47시간엔 그대로');
NOW += 2 * 3600000; run('eumVisitSweep_(eumRows_(EUM_R_, EUM_RH_).rows)'); ok(CAL.length === 1 && memo('b').visit.state === '때 지남', '③ 48시간 지나면 풀림');
ok(!run(`eumVisitPick_(${au('b')}, { vid: '${r.id}', i: 0 })`).ok, '③ 지난 제안은 못 고름');
r = adm('deskPropose', { pid: 'rb', slots: [{ d: '2026-12-29', t: '10:00' }], force: 1 }); r = run(`eumVisitPick_(${au('b')}, { vid: '${r.id}', other: '오후가 좋습니다' })`);
ok(r.ok && CAL.length === 1 && /오후가/.test(msgs('b').slice(-1)[0].글), '③ 다른 시간 → 풀고 방에 한 줄');

// ④ 먼저 방문 — 입금 전 확정 막힘 → 입금 → 확정 / 자료부터 / 거절
r = ask('c', { mode: 'meet', date: '2026-12-30', time: '10:00' }); ok(r.ok, '④ 먼저 방문 의뢰 ' + J(r));
r = adm('deskMeet', { pid: 'rc', act: 'ok' }); ok(r.unpaid, '④ 입금 전 확정 막힘 ' + J(r));
let row = app.getLastRow(); while (app.getRange(row, 20).getValue() !== 'rc') row--;
adm('deskPay', { pid: 'rc', kind: '착수금', how: '현금' }); ok(memo('c').ask.state === '방문 확정 대기', '④ 입금 → 방문 확정 대기');
r = adm('deskMeet', { pid: 'rc', act: 'ok' }); ok(r.success && bookRow('c')[9] === '확정' && /확정되었습니다/.test(msgs('c').slice(-1)[0].글), '④ 확정·방 한 줄 ' + J(r));
r = ask('e', { mode: 'meet', date: '2026-12-31', time: '10:00' }); const c0 = CAL.length; r = adm('deskMeet', { pid: 're', act: 'later' });
ok(r.success && (CAL.length === c0 - 1 || J(run('__BG')).includes('del')) && bookRow('e')[9] === '의뢰' && memo('e').ask.mode === 'review', '④ 자료부터 → 달력 대기 지움 ' + J(r) + CAL.length);
ok(!adm('deskMeet', { pid: 're', act: 'no' }).success, '④ 거절은 글이 있어야'); r = adm('deskMeet', { pid: 're', act: 'no', text: '지금은 일정상 새 의뢰를 받기 어렵습니다.' }); ok(r.success && !r.refund && memo('e').ask.state === '끝' && bookRow('e')[9] === '거절', '④ 거절');

// ⑤ 검토 시작 → 환불 막힘 · 정산 안내 · 정산 입금
adm('deskAsk', { pid: 'ra', act: 'review' }); ok(memo('a').ask.revAt && adm('deskRefund', { pid: 'ra' }).review, '⑤ 검토 시작 뒤 환불은 여쭘');
ok(!adm('deskPay', { pid: 'ra', kind: '정산' }).success, '⑤ 정산 안내 전 정산 입금 막힘');
ok(!adm('deskFin', { pid: 'ra', total: '50,000' }).success, '⑤ 총보수가 착수금보다 적으면 막힘');
r = adm('deskFin', { pid: 'ra', total: '1,100,000' }); ok(r.success && r.bal === 1000000 && memo('a').ask.state === '정산 대기' && /정산 1,000,000원/.test(msgs('a').slice(-1)[0].글), '⑤ 정산 안내 ' + J(r));
r = run(`eumTgPay_('f', 'ra')`); ok(r.ok && memo('a').ask.state === '정산 완료' && adm('deskReceipts').list.some(p => p.kind === '정산' && p.amt === 1000000), '⑤ 봇 단추로 정산 입금 ' + J(r));
r = adm('deskRefund', { pid: 'rc' }); ok(r.success && r.amt === 100000 && !adm('deskReceipts').list.some(p => p.pid === 'rc') && run('__LOGS').slice(-1)[0].금액 === -100000, '⑤ 검토 전 환불 → 수금 되돌림 줄·발급 일감 걷음 ' + J(r));

// ⑥ 하루 50개
NOW += 86400000; let sent = 0, last = null; for (let i = 0; i < 52; i++) { NOW += 61000; last = run(`eumSend_(${au('b')}, { text: '글 ${i}' })`); if (last.ok) sent++; }
ok(sent === 50 && last.limit && last.message === '오늘은 더 보내실 수 없습니다. 내일 이어서 보내 주세요.', '⑥ 51번째 막힘 — 보낸 ' + sent + ' ' + J(last));
ok(TG.filter(x => /오늘 글/.test(x.t)).length === 1, '⑥ 세무사님께 한 번 알림 ' + TG.filter(x => /오늘 글/.test(x.t)).length);
NOW += 86400000; ok(run(`eumSend_(${au('b')}, { text: '다음 날' })`).ok, '⑥ 다음 날은 다시 됨');

// ⑦ 주의·차단
r = adm('deskGuard', { pid: 'rb', level: '주의', memo: '말씀 되풀이' }); ok(r.success && memo('b').guard, '⑦ 주의'); ok(/주의로 두신 분/.test(run(`eumGuardLine_(eumRoom_('rb').room)`)), '⑦ 알림 첫 줄 ⚠');
r = adm('deskGuard', { pid: 'rb', level: '차단' }); ok(r.success, '⑦ 차단'); r = run(`eumSend_(${au('b')}, { text: 'x' })`); ok(!r.ok && !/차단|주의/.test(r.message), '⑦ 차단한 방 글 막힘·고객에게 그 낱말 안 보임 ' + J(r));
r = ask('b'); ok(!r.ok && r.blocked, '⑦ 차단한 분 의뢰 막힘'); ok(run(`eumFbOk_(eumRoom_('rb').room)`) === false, '⑦ 실시간 길도 닫힘');
adm('deskGuard', { pid: 'rb', level: '' }); ok(run(`eumSend_(${au('b')}, { text: '풀림' })`).ok, '⑦ 풀기');
CASES = [{ id: 'c1', 고객ID: 'cl9', 고객명: '라마바', 사건명: '라마바_증여', 상태: '진행' }]; run(`eumMemoSet_('rb', function (m, room) { room.고객ID = 'cl9'; })`); CLIENTS.push({ id: 'cl9', 성명: '라마바', 전화번호: '' });
r = adm('deskGuard', { pid: 'rb', level: '차단' }); ok(!r.success && r.active, '⑦ 진행 사건 있는 분은 차단 안 됨');
adm('deskGuard', { pid: 'ra', level: '주의' }); ok(/같은 이름/.test(run(`eumGuardLine_(eumRoom_('rd').room)`)), '⑦ 같은 이름 다른 번호 한 줄'); adm('deskGuard', { pid: 'ra', level: '' });

// ⑧ 노쇼 → 먼저 방문 안 보임 → 풀기
app.getRange(row, 15).setValue('노쇼'); app.getRange(row, 16).setValue(new Date(NOW));
ok(run(`eumAskInfo_(${au('c')})`).noMeet === 1 && memo('c').ns === 1, '⑧ 노쇼 번호'); ok(ask('c', { mode: 'meet', date: '2026-12-29', time: '10:00' }).noMeet === 1, '⑧ 노쇼 번호는 먼저 방문 거절'); NOW += 1000; adm('deskNoShowOk', { pid: 'rc' }); ok(!run(`eumAskInfo_(${au('c')})`).noMeet, '⑧ 풀기');

// ⑨ 은행 알림
ok(!run(`eumDeposit_({ key: 'x', text: '입금 100,000원 가나다' })`).ok, '⑨ 열쇠 만들기 전 닫힘');
const key = adm('deskDepKey', { make: 1 }).key; ok(!run(`eumDeposit_({ key: 'bad', text: '입금 100,000원' })`).ok, '⑨ 틀린 열쇠');
ask('d'); ask('e'); const dep = (t, at) => run(`eumDeposit_(${J({ key, text: t, at })})`);
ok(dep('[신한] 12/27 출금 100,000원 잔액 5,000,000원', 1).skip, '⑨ 출금은 버림');
r = dep('신한 12/27 10:01 110-***-687068 입금 100,000원 가나다 잔액 9,100,000원', 2); ok(r.paid && memo('d').ask.paidAt && memo('d').ask.paidAmt === 100000, '⑨ 금액·이름 맞음 → 저절로 ' + J(r));
ok(dep('신한 12/27 10:01 110-***-687068 입금 100,000원 가나다 잔액 9,100,000원', 2).dup, '⑨ 같은 알림 두 번');
r = dep('신한 입금 100,000원 (주)모름 잔액 1원', 3); ok(r.asked === 1 && J(TG.slice(-1)[0].o.buttons).includes('ep|d|re'), '⑨ 이름이 다르면 후보 단추 ' + J(r));
r = dep('신한 입금 777,000원 홍', 4); ok(r.none, '⑨ 맞는 의뢰 없음'); ok(!memo('e').ask.paidAt, '⑨ 후보는 저절로 확인 안 함');
run(`tge_handleUpdate_ = tge_handleUpdate_`); ok(/'ep'/.test(String(run('tg_handleUpdate_'))) && /'ep'/.test(String(run('tge_handleUpdate_'))), '⑨ 두 봇 받는 길');

// ⑩ 현장 접수 끝까지 · 착수금 안내 문자 · 이름 고치기
r = adm('deskWalkIn', { name: '현장손님', phone: '010-0000-0009', field: '양도', situation: '예고 없이 방문', paid: 1, how: '현금' });
ok(r.success && r.paid && r.needCase && room.call && run(`eumRoom_('${r.pid}').room`).고객ID, '⑩ 현장 접수 ' + J(r)); const wp = r.pid;
ok(adm('deskReceipts').list.some(p => p.pid === wp) && JSON.parse(run(`eumRoom_('${wp}').room`).메모).ask.state === '검토 대기', '⑩ 영수증 일감·검토 대기');
r = adm('deskSms', { preview: 1 }); ok(/착수금 100,000원/.test(r.text) && /netax\.kr/.test(r.text), '⑩ 안내 문자 글'); const s1 = SMS.length; ok(adm('deskSms', { name: '전화손님', phone: '01000000008' }).success && SMS.length === s1 + 1, '⑩ 안내 문자 보냄');
r = adm('deskName', { pid: 'rb', name: '새이름', client: 1 }); ok(r.success && r.client && room('b').이름 === '새이름' && memo('b').aka.includes('라마바') && CLIENTS.find(c => c.id === 'cl9').성명 === '새이름', '⑩ 이름·고객 고치기 ' + J(r));
CLIENTS.push({ id: 'cl8', 성명: '옛이름', 전화번호: '' }); r = run(`eumAdmLink_({ pid: 'rd', mode: 'same', clientId: 'cl8' })`); ok(r && r.success && room('d').이름 === '가나다' && memo('d').aka.includes('옛이름'), '⑩ 고객에 이어도 적으신 방 이름 그대로 ' + J(r) + room('d').이름);
// ⑪ 직권등록 줄 「방 열기」·예약 화면 승인 길
r = run(`eumBookAdd_({ name: '직권손님', phone: '010-0000-0007', status: '확정', source: '직권', pid: '' })`); const op = adm('deskOpenRow', { row: r, name: '직권손님' }); ok(op.success && app.getRange(r, 20).getValue() === op.pid, '⑪ 줄에서 방 열기 ' + J(op)); ok(adm('deskOpenRow', { row: r }).was, '⑪ 두 번째는 그 방');
// ⑫ 대답 초안 다섯이 한 번만
r = run('eumQuickRead_()').filter(x => /^거절|자문 의뢰 안내/.test(x.t)); ok(r.length === 5 && run('eumQuickRead_()').filter(x => /^거절/.test(x.t)).length === 4, '⑫ 대답 초안 ' + r.length);
ok(run('eumDeskBrief_()').join().includes('현금영수증 발급 대기'), '⑫ 아침 브리핑 줄 ' + run('eumDeskBrief_()').join(' · '));
// ⑬ [2026-12-24] 화상 상담 — 세무사님이 화상으로 제안 → 고객이 고름 → 미트 주소가 문자·고객 답에 / 못 만들면 확정은 그대로·알림·다시 만들기
{
  const euc = s => [...String(s)].reduce((k, c) => k + (c.charCodeAt(0) > 127 ? 2 : 1), 0), smsTxt = k => J(SMS.slice(k));
  let mt = 'ok', calls = [];
  ctx.Calendar = { Events: { patch: (body, cal, id, o) => { calls.push([body, id, o]); if (mt === 'err') throw new Error('권한'); return mt === 'late' ? {} : { hangoutLink: 'https://meet.google.com/abc-defg-hij' }; }, get: () => mt === 'late' ? { hangoutLink: 'https://meet.google.com/lat-elat-ela' } : {} } };
  const go = (slot, mode) => { const p = adm('deskPropose', { pid: 'rb', slots: [slot], mode, force: 1 }); ok(p.success, '⑬ 제안 ' + J(p)); return p.id; };
  const pick = v => run(`eumVisitPick_(${au('b')}, { vid: '${v}', i: 0 })`);
  let k = SMS.length, g = TG.length, v = go({ d: '2026-12-28', t: '10:00' }, 'video');
  ok(/화상으로/.test(msgs('b').slice(-1)[0].글), '⑬ 화상 기본 글'); ok(run(`eumRead_(${au('b')}, {})`).visit.mode === 'video' && !run(`eumRead_(${au('b')}, {})`).visit.meet, '⑬ 고르기 전엔 주소 없음');
  let q = pick(v); ok(q.ok && q.visit.meet === 'https://meet.google.com/abc-defg-hij' && calls.length === 1 && calls[0][2].conferenceDataVersion === 1 && !/@/.test(calls[0][1]), '⑬ 고르면 주소 ' + J(q));
  ok(/화상 상담 meet\.google\.com\/abc-defg-hij/.test(smsTxt(k)) && !/오시는 길/.test(smsTxt(k)), '⑬ 문자에 참여 주소 ' + smsTxt(k));
  ok(euc('상담신청이 확정되었습니다. 2026-12-28 10:00\n화상 상담 meet.google.com/abc-defg-hij') <= 90, '⑬ 단문 90바이트 안');
  ok(/^\[화상 상담 일정\]/.test(msgs('b').slice(-1)[0].글), '⑬ 방에 화상 줄'); ok(memo('b').visit.meet, '⑬ 방에 주소 기억');
  mt = 'late'; q = pick(go({ d: '2026-12-28', t: '14:00' }, 'video')); ok(q.visit.meet.endsWith('lat-elat-ela'), '⑬ 늦게 생긴 방도 받음');
  mt = 'err'; k = SMS.length; g = TG.length; q = pick(go({ d: '2026-12-29', t: '10:00' }, 'video'));
  ok(q.ok && q.visit.state === '확정' && !q.visit.meet && /이음챗으로 보냅니다/.test(smsTxt(k)) && /주소를 만들지 못했습니다/.test(J(TG.slice(g))), '⑬ 실패해도 확정·알림 ' + smsTxt(k));
  ok(!adm('deskMeetUrl', { pid: 'rb' }).success, '⑬ 다시 만들기 실패는 알림'); mt = 'ok'; q = adm('deskMeetUrl', { pid: 'rb' });
  ok(q.success && q.sent && /meet\.google\.com/.test(msgs('b').slice(-1)[0].글) && memo('b').visit.meet, '⑬ 다시 만들면 방에 글 ' + J(q)); ok(adm('deskMeetUrl', { pid: 'rb' }).already, '⑬ 두 번 눌러도 한 번');
  k = SMS.length; const c0 = calls.length; q = pick(go({ d: '2026-12-29', t: '14:00' })); ok(q.ok && calls.length === c0 && !q.visit.meet && /오시는 길/.test(smsTxt(k)) && !/화상/.test(smsTxt(k)), '⑬ 방문은 예전 그대로 ' + smsTxt(k));
}
console.log(fail ? '실패 ' + fail + ' / ' + n : '창구 의뢰 처리 시험 ' + n + '가지 통과'); process.exit(fail ? 1 : 0);
