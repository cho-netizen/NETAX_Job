// [2026-12-03 서버 여는 시간 ㉠·㉡] 텔레그램 받는 길을 관리 서버로 — 시험
//  세무사님 「권장대로, 커푸배」(총괄관리자/_기록/서버여는시간_줄이기_검토서_20261203.html).
//  관리 서버 코드 그대로(gs-light/Generated.js + Light.js)와 job 서버 Telegram.js를 흉내 낸 구글 서비스 위에서 돌린다.
//  텔레그램으로 나간 것(sendMessage 등)·job 서버로 넘긴 것(?tg=)을 세어 「어디서 답했나」를 본다.
//  쓰는 법: node tools/build-light.js gs-light && node tools/tg-light-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
class TestDate extends Date { constructor(...a) { if (a.length) super(...a); else super(TestDate.now()); } static now() { return Date.parse('2026-12-03T10:00:00+09:00'); } }
globalThis.Date = TestDate; // 시험 자료(예약·법정일·거울 파일)가 모두 같은 날을 보게
const ROOT = path.join(__dirname, '..');
let fail = 0, pass = 0; const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else { pass++; console.log('  ✓ ' + m); } };
const JOB = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';
const SEC = 'f'.repeat(32), CHAT = '7001', OWNER = '7001';

// ── 흉내 구글 서비스(두 서버가 같이 보는 것: 드라이브 거울 파일·작업관리 시트 칸 / 따로인 것: 속성·캐시)
function shared() { return { mirror: { props: {} }, cells: {}, sheetMade: 0 }; }
function services(S, own) {
  const props = own.props, cache = own.cache;
  const sheet = name => ({ getRange: a => ({ getValue: () => S.cells[name + '!' + a] || '', setValue: v => { S.cells[name + '!' + a] = String(v); } }), hideSheet() {} });
  return {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props), setProperties: o => Object.assign(props, o) }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'MM-dd HH:mm' ? k.slice(5, 10) + ' ' + k.slice(11, 16) : k.slice(0, 10) + ' ' + k.slice(11, 19); }, getUuid: () => ('' + Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2) + '0'.repeat(32)).slice(0, 32) },
    HtmlService: { createHtmlOutput: t => ({ html: t }) },
    ContentService: { createTextOutput: t => ({ text: t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    DriveApp: { getFilesByName: n => { let used = false; return { hasNext: () => n === '_속성거울.json' && !used, next: () => { used = true; return { getId: () => 'mir', getBlob: () => ({ getDataAsString: () => JSON.stringify(S.mirror) }) }; } }; }, getFileById: () => ({ getBlob: () => ({ getDataAsString: () => JSON.stringify(S.mirror) }) }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: n => (S.cells.__tabs && S.cells.__tabs[n] ? sheet(n) : null), insertSheet: n => { S.cells.__tabs = S.cells.__tabs || {}; S.cells.__tabs[n] = 1; S.sheetMade++; return sheet(n); }, getName: () => 'w' }), flush() {} },
  };
}
// 텔레그램·서버 사이 바깥 호출을 세는 UrlFetchApp
function fetcher(log, onJob) {
  return { fetch: (url, o) => {
    const body = o && o.payload ? JSON.parse(o.payload) : null;
    if (/api\.telegram\.org/.test(url)) { const method = url.split('/').pop(); log.tg.push({ method, body }); const failSend = log.failSend && method === 'sendMessage'; return { getResponseCode: () => (failSend ? 400 : 200), getContentText: () => JSON.stringify(failSend ? { ok: false, description: 'x' } : { ok: true, result: { message_id: 55, username: 'nexbot', url: log.hookUrl || '' } }) }; }
    if (url.indexOf(JOB) === 0) { log.job.push({ url, body }); return { getResponseCode: () => 200, getContentText: () => (onJob ? onJob(url, body) : 'ok') }; }
    log.other.push(url); return { getResponseCode: () => 200, getContentText: () => '{}' };
  } };
}
const CASES = [{ id: 'k1', 사건명: '홍길동(홍부친)_상속_세무조사', 고객명: '홍길동', 상태: '진행', 법정일: '2026-12-04', 작업일지: ['12-01 서류 받음'] },
  { id: 'k2', 사건명: '홍길동(홍길동)_양도_신고', 고객명: '홍길동', 상태: '진행', 세목: 'transfer', 법정일: '2026-12-03' },
  { id: 'k3', 사건명: '김영희(김영희)_증여_신고', 고객명: '김영희', 상태: '진행', 세목: 'gift', 법정일: '2026-12-20' }];

function lightServer(S, opt) {
  opt = opt || {};
  const own = { props: { TG_BOT_TOKEN: '1:abc', TG_HOOK_SECRET: SEC, TG_CHAT_ID: CHAT, TG_OWNER_ID: OWNER }, cache: {} };
  if (opt.noProps) own.props = {};
  const log = { tg: [], job: [], other: [], failSend: !!opt.failSend };
  const ctx = vm.createContext(Object.assign({ console: { log() {} }, JSON, Date, Math, String, Number, Object, Array, RegExp, Error, isNaN, parseInt, parseFloat, encodeURIComponent, decodeURIComponent }, services(S, own), { UrlFetchApp: fetcher(log) }));
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-light', 'Generated.js'), 'utf8'), ctx, { filename: 'Generated.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-light', 'Light.js'), 'utf8'), ctx, { filename: 'Light.js' });
  ctx.work_getCases = () => ({ cases: JSON.parse(JSON.stringify(CASES)) });
  ctx.booking_getBookings = () => ({ getContent: () => JSON.stringify({ bookings: [{ status: '확정', reservedDate: '2026-12-03', reservedTime: '14:00', name: '박민수' }] }) });
  ctx.toolLookupCalendarEvents = opt.calFail ? () => ({ error: '권한 없음' }) : (a) => ({ 일정: [{ 시작: a + ' 09:30', 종료: a + ' 10:30', 제목: '세무서 방문' }] });
  const post = (body, tg) => { ctx.LIGHT_PROPS_MEMO_ = null; ctx.LIGHT_TG_NOTES_ = []; return ctx.doPost({ parameter: tg === undefined ? { tg: SEC } : (tg ? { tg } : {}), postData: { contents: JSON.stringify(body) } }); }; // 구글은 부를 때마다 새로 실행 — 실행 안 기억은 매번 비움
  return { ctx, own, log, post };
}
let uid = 100;
const msg = (text, extra) => Object.assign({ update_id: ++uid, message: Object.assign({ message_id: uid, chat: { id: Number(CHAT), type: 'private' }, from: { id: Number(OWNER) }, text }, extra || {}) });
const sends = L => L.log.tg.filter(x => x.method === 'sendMessage');
const fwd = L => L.log.job.filter(x => x.body && x.body.update_id != null);
const notesOut = L => L.log.job.filter(x => x.body && x.body.__tgNotes);

console.log('1. 관리 서버가 짧은 명령에 바로 답함');
{
  const S = shared(), L = lightServer(S);
  const out = L.post(msg('오늘 일정은?'));
  ok(out && out.html === 'ok', '받는 길 응답은 화면 응답(302 없음)');
  ok(sends(L).length === 1 && /09:30 세무서 방문/.test(sends(L)[0].body.text) && /14:00 상담 예약 — 박민수/.test(sends(L)[0].body.text), '「오늘 일정은?」 → 관리 서버가 달력·예약으로 바로 답');
  ok(fwd(L).length === 0, 'job 서버로 넘기지 않음');
  ok(notesOut(L).length === 1 && notesOut(L)[0].body.__tgNotes[0].q === '오늘' && /세무서 방문/.test(notesOut(L)[0].body.__tgNotes[0].a), '답한 뒤 넥스 대화 줄만 job 서버로(__tgNotes)');
  ok(notesOut(L)[0].url === JOB + '?tg=' + SEC, '넘기는 주소 = job 서버 + 같은 비밀 표');
  const last = JSON.parse(L.own.cache.tg_last || 'null'); ok(last && last.k === 'today' && last.ms >= 0, '마지막 답 때·걸린 시간 기록(설정 칸 표시)');
  const before = L.log.tg.length; L.post({ update_id: uid, message: { message_id: 1, chat: { id: 7001 }, from: { id: 7001 }, text: '오늘' } });
  ok(L.log.tg.length === before && fwd(L).length === 0, '같은 갱신 번호가 다시 오면 한 번만');
  ['내일', '마감', '예약', '진행', '도움'].forEach(t => { const n = sends(L).length; L.post(msg(t)); ok(sends(L).length === n + 1 && fwd(L).length === 0, '「' + t + '」 → 관리 서버가 답'); });
}
console.log('2. 비밀 표·사람 확인');
{
  const S = shared(), L = lightServer(S);
  L.post(msg('오늘'), 'g'.repeat(32)); L.post(msg('오늘'), '');
  ok(L.log.tg.length === 0 && L.log.job.length === 0, '비밀 표가 틀리거나 없으면 아무것도 안 함');
  const L2 = lightServer(S, { noProps: true }); L2.post(msg('오늘'));
  ok(L2.log.tg.length === 0 && L2.log.job.length === 0, '봇 설정을 아직 안 받은 관리 서버는 아무것도 안 함');
  L.post(msg('오늘', { from: { id: 9999 } }));
  ok(sends(L).length === 0 && fwd(L).length === 1, '세무사님 말이 아니면 답하지 않고 job 서버로(거기서 무시)');
}
console.log('3. 그 밖은 job 서버로 그대로');
{
  const S = shared(), L = lightServer(S);
  const cases = [['메모 오늘 통화함', '메모(작업일지 적기)'], ['홍길동 서류 받았음', '서류 받음'], ['이 사건 검토해 줘', '넥스 질문'], ['/start', '시작 인사'], ['브리핑', '브리핑(job 서버가 만듦)'], ['오늘 010-1234-5678 전화', '민감한 말(지우기)']];
  cases.forEach(([t, d]) => { const n = fwd(L).length; L.post(msg(t)); ok(fwd(L).length === n + 1 && sends(L).length === 0, d + ' → job 서버로'); });
  let n = fwd(L).length; L.post({ update_id: ++uid, edited_message: { message_id: 1, chat: { id: 7001 }, from: { id: 7001 }, text: '오늘' } }); ok(fwd(L).length === n + 1, '고친 글 → job 서버로');
  n = fwd(L).length; L.post(msg('네', { reply_to_message: { message_id: 3 } })); ok(fwd(L).length === n + 1, '이음챗 답장 → job 서버로');
  n = fwd(L).length; L.post({ update_id: ++uid, message: { message_id: 1, chat: { id: 7001 }, from: { id: 7001 }, voice: { file_id: 'v' } } }); ok(fwd(L).length === n + 1, '음성 → job 서버로');
  n = fwd(L).length; L.post({ update_id: ++uid, callback_query: { id: 'q', data: 'na|abc|확인', from: { id: 7001 }, message: { message_id: 9, chat: { id: 7001 } } } }); ok(fwd(L).length === n + 1 && sends(L).length === 0, '알림 단추 답 → job 서버로');
  n = fwd(L).length; L.post({ update_id: ++uid, callback_query: { id: 'q', data: 'cs|k1|nopk', from: { id: 7001 }, message: { message_id: 9, chat: { id: 7001 } } } }); ok(fwd(L).length === n + 1, 'job 서버가 낸 사건 후보 단추 → job 서버로');
  ok(fwd(L).every(x => x.url === JOB + '?tg=' + SEC), '넘길 때 같은 비밀 표');
}
console.log('4. 여기서 막히면 job 서버가 다시');
{
  const S = shared(), L = lightServer(S, { calFail: true });
  L.post(msg('오늘 일정은?'));
  ok(sends(L).length === 0 && fwd(L).length === 1, '달력을 못 읽으면(권한 승인 전 등) 답하지 않고 job 서버로');
  const L2 = lightServer(S, { failSend: true }); L2.post(msg('진행'));
  ok(fwd(L2).length === 1, '봇 보내기가 실패하면 job 서버로');
  const L3 = lightServer(S); L3.ctx.work_getCases = () => { throw new Error('시트 못 읽음'); }; L3.post(msg('진행'));
  ok(sends(L3).length === 0 && fwd(L3).length === 1, '사건을 못 읽으면(오류) job 서버로');
}
console.log('5. ㉡ 「지금 사건」 — 두 서버가 같은 칸');
{
  const S = shared(), L = lightServer(S);
  L.post(msg('사건 김영희'));
  ok(S.sheetMade === 1 && JSON.parse(S.cells['_봇상태!A1']).id === 'k3', '「사건 김영희」 → 작업관리 시트 「_봇상태」 칸에(관리 서버가 씀)');
  L.post(msg('/상태'));
  ok(/김영희\(김영희\)_증여_신고/.test(sends(L).slice(-1)[0].body.text) && fwd(L).length === 0, '「/상태」(이름 없이) → 그 칸의 사건');
  L.post(msg('사건 홍길동'));
  const last = sends(L).slice(-1)[0].body, btns = last.reply_markup && last.reply_markup.inline_keyboard;
  ok(btns && btns.length === 2 && /^cs\|k1\|/.test(btns[0][0].callback_data), '두 사건이 걸리면 고르는 단추');
  const pk = btns[0][0].callback_data.split('|')[2];
  L.post({ update_id: ++uid, callback_query: { id: 'q1', data: 'cs|k1|' + pk, from: { id: 7001 }, message: { message_id: 55, chat: { id: 7001 } } } });
  ok(JSON.parse(S.cells['_봇상태!A1']).id === 'k1' && fwd(L).length === 0, '관리 서버가 낸 단추 → 관리 서버가 받아 지금 사건 바꿈');
  ok(L.log.tg.some(x => x.method === 'answerCallbackQuery') && L.log.tg.some(x => x.method === 'editMessageReplyMarkup'), '단추 누름 알림·단추 걷기');
  L.post(msg('일반'));
  ok(S.cells['_봇상태!A1'] === '', '「일반」 → 칸 비움');
  L.post(msg('홍길동')); ok(/고르세요/.test(sends(L).slice(-1)[0].body.text) || /홍길동/.test(sends(L).slice(-1)[0].body.text), '사건 이름만 → 관리 서버가 답');
}
console.log('6. 봇 설정 넣기 — 일회용 표가 맞을 때만');
{
  const S = shared(), L = lightServer(S, { noProps: true });
  const nonce = 'a'.repeat(32), cfg = { TG_BOT_TOKEN: '1:abc', TG_HOOK_SECRET: SEC, TG_CHAT_ID: CHAT, TG_OWNER_ID: OWNER };
  S.mirror.props.TG_LIGHT_NONCE = nonce + '|' + Date.now();
  let r = JSON.parse(L.post({ __tgCfg: cfg, nonce: 'b'.repeat(32) }, null).text);
  ok(!r.ok && !L.own.props.TG_BOT_TOKEN, '표가 다르면 안 넣음');
  S.mirror.props.TG_LIGHT_NONCE = nonce + '|' + (Date.now() - 4 * 60000);
  r = JSON.parse(L.post({ __tgCfg: cfg, nonce }, null).text);
  ok(!r.ok, '3분 지난 표는 안 받음');
  S.mirror.props.TG_LIGHT_NONCE = nonce + '|' + Date.now();
  r = JSON.parse(L.post({ __tgCfg: Object.assign({ GEMINI_API_KEY: 'x' }, cfg), nonce }, null).text);
  ok(r.ok && L.own.props.TG_BOT_TOKEN === '1:abc' && L.own.props.TG_HOOK_SECRET === SEC && !L.own.props.GEMINI_API_KEY, '맞는 표 → 봇 설정 넷만 넣음(다른 열쇠는 안 받음)');
  r = JSON.parse(L.post({ __tgCfg: {}, nonce }, null).text);
  ok(r.ok && !L.own.props.TG_BOT_TOKEN && !L.own.props.TG_HOOK_SECRET, '빈 설정(끊기) → 다 지움');
  const st = JSON.parse(L.post({ __tgStat: 1 }, null).text); ok(st.ok && st.ready === false && !/abc/.test(JSON.stringify(st)), '상태 물음에 비밀값 없이 답');
  ok(!/function ai_convSave|function brfBuild_\(opt/.test(fs.readFileSync(path.join(ROOT, 'gs-light', 'Generated.js'), 'utf8')), '관리 서버에 넥스 대화 저장·브리핑 본체를 싣지 않음');
}
console.log('7. job 서버 쪽 — 넘어온 넥스 대화 줄·받는 곳 바꾸기');
{
  const S = shared(), own = { props: { TG_BOT_TOKEN: '1:abc', TG_HOOK_SECRET: SEC, TG_CHAT_ID: CHAT, TG_OWNER_ID: OWNER, TG_CUR_CASE: JSON.stringify({ id: 'k2', name: '옛' }) }, cache: {} };
  const log = { tg: [], job: [], other: [] };
  let lightAnswer = { ok: true };
  const ctx = vm.createContext(Object.assign({ console: { log() {} }, JSON, Date, Math, String, Number, Object, Array, RegExp, Error, encodeURIComponent }, services(S, own), { UrlFetchApp: { fetch: (url, o) => { if (/api\.telegram/.test(url)) { log.tg.push({ method: url.split('/').pop(), body: JSON.parse(o.payload) }); return { getResponseCode: () => 200, getContentText: () => '{"ok":true,"result":{}}' }; } log.other.push({ url, body: JSON.parse(o.payload) }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(lightAnswer) }; } } }));
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-backend', 'Telegram.js'), 'utf8'), ctx);
  const noted = []; ctx.tg_convNote_ = (a, b, q, t) => { noted.push({ a, b, q, t }); }; ctx.handled = 0; ctx.tg_handleUpdate_ = () => { ctx.handled++; };
  ctx.GH_DEPLOY_ID_ = 'AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s'; ctx.WORK_SHEET_ID = 'w';
  const mirrorWrites = []; ctx.nxPropsMirrorWrite_ = () => { mirrorWrites.push(own.props.TG_LIGHT_NONCE || ''); S.mirror.props = own.props.TG_LIGHT_NONCE ? { TG_LIGHT_NONCE: own.props.TG_LIGHT_NONCE } : {}; };
  ctx.tg_menuEnsure_ = () => {};
  ctx.tg_webhook_({ parameter: { tg: SEC } }, { __tgNotes: [{ caseId: 'k1', name: '홍', q: '상태', a: '답' }] });
  ok(noted.length === 1 && noted[0].q === '상태' && ctx.handled === 0, '관리 서버가 넘긴 넥스 대화 줄 → 넥스 대화에 남김(갱신으로 처리 안 함)');
  ctx.tg_webhook_({ parameter: { tg: 'x' } }, { __tgNotes: [{ caseId: 'k1', q: '나쁜' }] });
  ok(noted.length === 1, '비밀 표가 틀리면 넥스 대화 줄도 안 받음');
  ctx.tg_webhook_({ parameter: { tg: SEC } }, { update_id: 900 }); ok(ctx.handled === 1, '넘어온 갱신은 예전처럼 처리');
  ok(ctx.tg_cur_().id === 'k2', '시트 칸이 아직 없으면 옛 속성의 「지금 사건」을 읽음');
  let r = ctx.tg_setHook_('light', true);
  const hook = log.tg.filter(x => x.method === 'setWebhook').pop();
  ok(r.ok && r.at === 'light' && hook.body.url.indexOf('AKfycbxnruhEVQURJupt1eM7K8Iyn') !== -1 && hook.body.url.indexOf('?tg=' + SEC) !== -1 && hook.body.drop_pending_updates === false, '받는 길 다시 걸기 → 관리 서버 주소(밀린 말은 안 버림)');
  const push = log.other.filter(x => x.body && x.body.__tgCfg).pop();
  ok(push && push.body.__tgCfg.TG_BOT_TOKEN === '1:abc' && /^[0-9a-f]{32}$/.test(push.body.nonce) && mirrorWrites[0].indexOf(push.body.nonce) === 0, '관리 서버에 설정을 넣으며 같은 일회용 표를 거울 파일에');
  ok(!own.props.TG_LIGHT_NONCE && mirrorWrites.slice(-1)[0] === '', '보낸 뒤 표를 지우고 거울 파일도 다시 적음');
  ok(own.props.TG_HOOK_AT === 'light' && JSON.parse(S.cells['_봇상태!A1']).id === 'k2' && !own.props.TG_CUR_CASE, '받는 곳 기록·옛 「지금 사건」을 시트 칸으로 옮기고 옛 속성 지움');
  lightAnswer = { ok: false, error: '권한 승인 필요' };
  r = ctx.tg_setHook_('light', true);
  ok(r.ok && r.at === 'job' && /job 서버로 받습니다/.test(r.note) && log.tg.filter(x => x.method === 'setWebhook').pop().body.url.indexOf(ctx.GH_DEPLOY_ID_) !== -1, '관리 서버가 설정을 못 받으면 job 서버로 걸림(받는 길이 안 끊김)');
  r = ctx.tg_doPost_({ action: 'tg_hook', to: 'job' });
  ok(r.success && r.at === 'job' && own.props.TG_HOOK_AT === 'job', '「job 서버로 받기」');
  const c0 = ctx.tg_connect_; ok(/tg_setHook_\(\)/.test(String(c0)), '대화방 잇기는 예전대로 옛 말을 버리고 받는 길을 검');
  lightAnswer = { ok: true };
  ctx.tg_disconnect_();
  const clear = log.other.filter(x => x.body && x.body.__tgCfg).pop();
  ok(clear && Object.keys(clear.body.__tgCfg).length === 0 && S.cells['_봇상태!A1'] === '' && !own.props.TG_HOOK_AT, '끊기 → 관리 서버 설정도 지우고 칸 비움');
}
console.log('\n통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
