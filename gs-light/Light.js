// ============================================================
// [2026.10.17] job 관리 서버 — 가벼운 조회만 받는 작은 GAS 프로젝트
// ------------------------------------------------------------
// 왜: job 서버(gs-backend)는 코드가 3MB라 빈 호출도 3~5초, 사건처리·AI 같은 무거운 일과 한 줄에 서서 10~30초씩
// 튀었다(2026-10-17 측정). 관리 메뉴(대시보드·작업관리·고객관리·수금관리·예약관리)와 사이드바가 화면을 열 때마다
// 기다리는 조회 4가지만 여기서 한다. 저장·수정은 전부 job 서버 그대로다(잠금이 프로젝트마다 따로라 둘이 같은
// 시트에 쓰면 꼬일 수 있음). 조회는 시트를 그때그때 새로 읽으므로 job 서버에서 저장한 내용이 바로 보인다.
//
// 화면(gs-backend/manage/gasbridge.html)이 이 조회들을 먼저 여기로 보내고, 여기서 실패하면 job 서버로 다시 보낸다.
// 조회 함수 본체는 Generated.js(tools/build-light.js가 gs-backend/*.js에서 자동으로 복사)에 있다 — 여기서 고치지 말 것.
//
// 로그인: 화면이 실어 보내는 세션 토큰을 job 서버에 한 번 물어 확인하고(manageApp_checkToken), 맞으면 토큰이 끝날
// 때까지(최대 6시간) 기억한다. 그래서 이 프로젝트에는 비밀값(API_SECRET 등)을 따로 넣을 필요가 없다.
// ============================================================
var LIGHT_MAIN_URL_ = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';
var LIGHT_ACTIONS_ = {
  work_get_cases: function (body) { return work_getCases(body); },
  client_get_clients: function (body) { return client_getClients(body); },
  client_get_consult_logs: function (body) { return client_getConsultLogs(body); },
  list_bookings: function (body) { return JSON.parse(booking_getBookings().getContent()); },
  // [2026-11-13 job 서버 나누기] 세무사님 "권장대로"(docs/_기록/job서버_나누기_계획서_20261113.html) — job 서버를 여는 데만 7.5~8.4초라,
  //  자주 부르는 읽기 셋을 여기서도 답한다. 쓰기는 하지 않는다(readonly-overrides.txt) — 쓸 일이 생기면 「job 서버로 넘김」.
  todo_list: function (body) { return todoList_(); },
  case_proc: function (body) { return light_caseProcLedgerRead_(body); }
};
var LIGHT_FALLBACK_ACTIONS_ = { todo_list: 1, case_proc: 1 };
// job 서버 caseProc0_ → ledgerApi_와 같은 순서(사건 줄 찾기 → 처리 세목 바꾸기 → 장부 보기/띠)로 같은 답을 낸다. 다른 단계는 받지 않는다.
function light_caseProcLedgerRead_(body) {
  const t0 = Date.now();
  if (!body || (body.step !== 'ledger' && body.step !== 'ledgerFlow')) throw new Error('NX_LIGHT_WRITE 장부 보기·띠만 받음');
  const caseId = String(body.caseId || '').trim();
  if (!caseId) return { error: '사건이 필요합니다.' };
  CP_SHEET_MEMO_ON_ = true; WORK_DATA_MEMO_ = null;
  const sheet = work_getSheet_();
  const col = work_colMap_(work_values_(sheet)[0]);
  const found = work_findCaseRow_(sheet, col, caseId);
  if (!found) return { error: '사건을 찾지 못했습니다.' };
  const c = work_readRow_(col, found.row);
  try { const rt = caseProcRouteTax_(c); if (rt) { c._세목작업관리 = c.세목; c.세목 = rt; } } catch (e) {}
  const r = body.step === 'ledgerFlow' ? ledgerFlowBrief_(c) : ledgerView_(c);
  if (r && typeof r === 'object' && !Array.isArray(r)) r._ms = Date.now() - t0;
  return r;
}
// job 서버의 스크립트 속성은 이 프로젝트에서 보이지 않는다 — job 서버가 바꿀 때마다 적어 두는 거울 파일(_속성거울.json, Code.js nxPropsMirrorWrite_)을 읽는다.
// 거울에 없는 이름은 빈 값. 쓰기는 하지 않는다. 거울 파일을 못 찾으면 「job 서버로 넘김」(job 서버가 그때 거울을 새로 적음).
var LIGHT_PROPS_MEMO_ = null;
function lightProps_() {
  if (!LIGHT_PROPS_MEMO_) {
    const cache = CacheService.getScriptCache();
    let id = cache.get('nx_props_mirror_id');
    let f = null;
    if (id) { try { f = DriveApp.getFileById(id); } catch (e) { f = null; } }
    if (!f) { const it = DriveApp.getFilesByName('_속성거울.json'); if (!it.hasNext()) throw new Error('NX_LIGHT_WRITE 거울 파일 없음'); f = it.next(); cache.put('nx_props_mirror_id', f.getId(), 21600); }
    let o = {}; try { o = JSON.parse(f.getBlob().getDataAsString()) || {}; } catch (e) { throw new Error('NX_LIGHT_WRITE 거울 파일 읽기 실패'); }
    LIGHT_PROPS_MEMO_ = o.props || {};
  }
  const P = LIGHT_PROPS_MEMO_;
  return {
    getProperty: function (k) { return Object.prototype.hasOwnProperty.call(P, k) ? P[k] : null; },
    getProperties: function () { return Object.assign({}, P); },
    getKeys: function () { return Object.keys(P); },
    setProperty: function () { nxLightWrite_('속성 쓰기'); },
    setProperties: function () { nxLightWrite_('속성 쓰기'); },
    deleteProperty: function () { nxLightWrite_('속성 지우기'); }
  };
}

// ===== [2026-12-03 서버 여는 시간 ㉠] 텔레그램 봇 받는 길 =====
// 세무사님 「권장대로, 커푸배」(총괄관리자/_기록/서버여는시간_줄이기_검토서_20261203.html) — job 서버는 여는 데만 약 7.6초라 「오늘 일정은?」이 10초쯤 걸렸다.
//  텔레그램이 말을 이 서버로 보내고, 읽기만 하는 짧은 명령(도움·오늘·내일·마감·예약·진행·상태·사건 고르기·일반)은 여기서 바로 답한다.
//  그 밖(알림 단추 답·메모 적기·서류 받음·넥스 질문·이음챗 답장·음성·고친 글·민감한 말 지우기)과 여기서 하다 막힌 것은
//  받은 그대로 job 서버(같은 비밀 표 ?tg=)로 넘긴다 — 처리 규칙은 job 서버 한 곳(Telegram.js tg_handleUpdate_).
//  봇 설정(열쇠·비밀 표·대화방)은 job 서버가 받는 길을 걸 때 넣어 준다(light_tgCfg_). 「지금 사건」은 작업관리 시트 「_봇상태」 칸(두 서버 같이).
var LIGHT_TG_KEYS_ = ['TG_BOT_TOKEN', 'TG_HOOK_SECRET', 'TG_CHAT_ID', 'TG_OWNER_ID', 'TG_TOPIC_WORK', 'TG_TOPIC_SYS'];
var LIGHT_TG_READ_ = { help: 1, today: 1, tomorrow: 1, deadline: 1, bookings: 1, active: 1, status: 1, 'case': 1, general: 1 };
var LIGHT_TG_NOTES_ = []; // 답한 뒤 job 서버 넥스 대화에 남길 줄(readonly-overrides.txt의 tg_convNote_가 여기에 모음)
// 봇 코드(Generated.js tg_*)가 보는 속성 — 이 서버 속성의 봇 설정만, 쓰기는 하지 않는다
function light_tgProps_() {
  var P = PropertiesService.getScriptProperties();
  return {
    getProperty: function (k) { return LIGHT_TG_KEYS_.indexOf(k) !== -1 ? P.getProperty(k) : null; },
    setProperty: function () { nxLightWrite_('속성 쓰기'); },
    deleteProperty: function () { nxLightWrite_('속성 지우기'); }
  };
}
// job 서버가 봇 설정을 넣음 — 거울 파일(_속성거울.json)에 job 서버가 잠깐 적은 일회용 표와 같고 3분 안일 때만
function light_tgCfg_(body) {
  var want = String(body.nonce || '');
  if (!/^[0-9a-f]{32}$/.test(want)) return { ok: false, error: '표 형식 오류' };
  var got = [];
  try { got = String(lightProps_().getProperty('TG_LIGHT_NONCE') || '').split('|'); } catch (e) { return { ok: false, error: '거울 파일을 못 읽음' }; }
  if (got[0] !== want || !(Date.now() - Number(got[1] || 0) < 180000)) return { ok: false, error: '표가 맞지 않음' };
  var P = PropertiesService.getScriptProperties(), cfg = body.__tgCfg || {}, n = 0;
  LIGHT_TG_KEYS_.forEach(function (k) { if (cfg[k]) { P.setProperty(k, String(cfg[k])); n++; } else P.deleteProperty(k); });
  return { ok: true, keys: n };
}
// 마지막으로 여기서 답한 때·걸린 시간(설정 칸 표시용 — 비밀값 없음)
function light_tgStat_() {
  var last = null; try { last = JSON.parse(CacheService.getScriptCache().get('tg_last') || 'null'); } catch (e) { last = null; }
  return { ok: true, ready: !!PropertiesService.getScriptProperties().getProperty('TG_HOOK_SECRET'), last: last };
}
function light_tg_(e, body) {
  var out = HtmlService.createHtmlOutput('ok'); // 글자 응답은 구글이 302로 돌려 텔레그램이 실패로 센다(job 서버 tg_webhook_와 같은 까닭)
  try {
    var sec = PropertiesService.getScriptProperties().getProperty('TG_HOOK_SECRET');
    if (!sec || !body || e.parameter.tg !== sec || body.update_id == null) return out;
    var cache = CacheService.getScriptCache(), uk = 'tgu_' + body.update_id;
    if (cache.get(uk)) return out; // 같은 갱신이 다시 오면 한 번만
    cache.put(uk, '1', 21600);
    var t0 = Date.now(), r = null;
    try { r = light_tgHandle_(body); } catch (err) { console.log('봇 짧은 명령 — 여기서 못 함: ' + (err && err.message || err)); r = null; }
    if (!r) { light_tgForward_(sec, body); return out; }
    try { cache.put('tg_last', JSON.stringify({ at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'), ms: Date.now() - t0, k: r.k }), 21600); } catch (x) {}
    if (LIGHT_TG_NOTES_.length) light_tgForward_(sec, { __tgNotes: LIGHT_TG_NOTES_ }); // 답은 이미 나감 — 넥스 대화 기록은 job 서버가
  } catch (err) { console.log('봇 받는 길 오류: ' + (err && err.message || err)); }
  return out;
}
// 여기서 답하면 {k}, 못 하면(넘길 것) null. 답을 보내기 전에는 아무것도 바꾸지 않는다(「사건 고르기」의 지금 사건 칸만 예외 — 넘겨도 같은 값).
function light_tgHandle_(u) {
  if (u.callback_query) {
    var cq = u.callback_query, parts = String(cq.data || '').split('|');
    if (parts[0] !== 'cs') return null; // 알림 답·메모 적기·시험·이음챗 단추는 job 서버
    var pend = null; try { pend = JSON.parse(CacheService.getScriptCache().get('tgpk_' + parts[2]) || 'null'); } catch (x) { pend = null; }
    if (!pend || !LIGHT_TG_READ_[pend.k]) return null; // job 서버가 낸 사건 후보(서류 받음 등)
    var chat = String(cq.message && cq.message.chat && cq.message.chat.id || '');
    if (!tg_isOwner_(chat, cq.from && cq.from.id)) return null;
    var c = tg_caseById_(parts[1]);
    var rc = c ? tg_runOnCase_(pend, c) : { text: '그 사건을 찾지 못했습니다(완료됐거나 지워졌을 수 있음).' };
    tg_api_('answerCallbackQuery', { callback_query_id: cq.id });
    tg_api_('editMessageReplyMarkup', { chat_id: chat, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
    return light_tgReply_(rc, cq.message && cq.message.message_thread_id ? String(cq.message.message_thread_id) : '') ? { k: 'cs' } : null;
  }
  var m = u.message; // 고친 글(edited_message)·답장·음성·사진 글은 job 서버
  if (!m || !m.chat || !m.text || m.reply_to_message) return null;
  if (!tg_isOwner_(m.chat.id, m.from && m.from.id)) return null;
  var text = String(m.text);
  if (tg_filter_(text) !== text || /^\/start\b/.test(text)) return null; // 민감한 말 지우기·시작 인사는 job 서버
  var cmd = tg_parseCmd_(text);
  if (!cmd || !LIGHT_TG_READ_[cmd.k]) return null;
  var r = tg_runCmd_(cmd);
  if (!r || !r.text || /을 읽지 못함/.test(r.text)) return null; // 여기서 달력·예약·사건을 못 읽었으면 job 서버가 다시
  return light_tgReply_(r, m.message_thread_id ? String(m.message_thread_id) : '') ? { k: cmd.k } : null;
}
function light_tgReply_(r, thread) {
  var s = tg_send_(r.text, { thread: thread, buttons: r.buttons || null });
  if (!s.ok) return false; // 보내지 못했으면 job 서버가 다시(열쇠가 아직 없을 때 등)
  if (r.note) LIGHT_TG_NOTES_.push({ caseId: r.note.caseId || '', name: r.note.name || '', q: r.note.q || '', a: r.text });
  return true;
}
function light_tgForward_(sec, body) {
  try { UrlFetchApp.fetch(LIGHT_MAIN_URL_ + '?tg=' + encodeURIComponent(sec), { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true }); }
  catch (err) { console.log('job 서버로 넘기기 실패: ' + (err && err.message || err)); }
}

function doGet(e) {
  // 편집기에서 doGet을 한 번 실행하면(e 없음) 구글 권한 승인 창이 뜬다 — 처음 설치할 때 한 번만.
  // [2026-12-03] 텔레그램 「오늘」·「내일」이 달력을 읽으므로 달력 읽기 권한도 여기서 승인받는다(appsscript.json calendar.readonly)
  if (!e) { SpreadsheetApp.openById(WORK_SHEET_ID).getName(); CalendarApp.getDefaultCalendar().getName(); UrlFetchApp.fetch(LIGHT_MAIN_URL_ + '?ping=1', { muteHttpExceptions: true }); return; }
  return jsonResponse({ status: 'ok', server: 'job-light' });
}

// [2026-12-01 📊 무료 몫] 세무사님 「무료 용량에 여유가 있을 경우 다른 기능까지 추가로 반영할 지 여부도 판단해야」 — 앱스스크립트 동시 실행은 사무소 계정 한 몫 30개.
//  이음챗 「새 글 기다려 받기」는 열린 화면마다 이 서버 실행 하나를 20초씩 붙잡으므로, 시작·끝에 「지금 몇 개」를 세어 하루 가장 많던 수를 캐시에 둔다
//  (이 서버는 속성을 못 씀). job 1분 틱이 30분마다 __uwStats로 받아 적는다 — 숫자만, 고객 자료 없음.
function doPost(e) {
  var b0 = null; try { b0 = JSON.parse(e.postData.contents); } catch (err) { b0 = null; }
  // [2026-12-03 서버 여는 시간 ㉠] 텔레그램 봇 받는 길 — 아래 「텔레그램 봇」 묶음
  if (e && e.parameter && e.parameter.tg) return light_tg_(e, b0);
  if (b0 && b0.__tgCfg) return jsonResponse(light_tgCfg_(b0));
  if (b0 && b0.__tgStat) return jsonResponse(light_tgStat_());
  if (b0 && b0.__card) return jsonResponse(light_cardHit_(b0.__card));       // [2026-12-24] 전자명함 쓰임 — 아래 light_cardHit_
  if (b0 && b0.__cardStats) return jsonResponse(light_cardStats_());
  if (b0 && b0.__uwStats) return jsonResponse(light_uwStats_());
  var isWait = !!(b0 && (b0.action === 'eum_wait' || (b0.__eumAdm && b0.__eumAdm.op === 'wait')));
  if (!isWait) return light_doPostCore_(e);
  var k = light_uwBegin_();
  try { return light_doPostCore_(e); } finally { light_uwEnd_(k); }
}
// [2026-12-24] 전자명함(netax.kr/card) 쓰임 — 명함 쪽이 「무엇을(k)·어느 길로(t)」 두 낱말만 보내면 그달 횟수에 하나 더한다. 로그인 없는 입구라
//  정해진 낱말만 받고, 하루 3,000번을 넘으면 더 세지 않는다. 사람·기기를 알 수 있는 값은 받지도 적지도 않는다. 보는 곳: 설정 › 점검·쓰임 탭 「이음챗·전자명함 쓰임」 카드.
var LIGHT_CARD_K_ = ['open', 'save', 'call', 'sms', 'mail', 'way', 'room', 'ask', 'paper', 'share'];
var LIGHT_CARD_T_ = ['qr', 'nfc', 'desk', 'share', 'sms', 'mail', 'visit', 'report'];
function light_cardHit_(h) {
  var k = String(h && h.k || ''), t = String(h && h.t || '');
  if (LIGHT_CARD_K_.indexOf(k) === -1) return { ok: false };
  if (LIGHT_CARD_T_.indexOf(t) === -1) t = 'etc';
  var lock = LockService.getScriptLock(); if (!lock.tryLock(3000)) return { ok: false };
  try {
    var c = CacheService.getScriptCache(), dk = 'card_day_' + light_uwYmd_(), n = Number(c.get(dk) || 0); if (n >= 3000) return { ok: false };
    c.put(dk, String(n + 1), 21600);
    var P = PropertiesService.getScriptProperties(), pk = 'CARD_N_' + light_uwYmd_().slice(0, 6), o = {}; try { o = JSON.parse(P.getProperty(pk) || '{}') || {}; } catch (e) { o = {}; }
    var f = k === 'open' ? 'open_' + t : k; o[f] = Number(o[f] || 0) + 1; P.setProperty(pk, JSON.stringify(o));
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function light_cardStats_() {
  var P = PropertiesService.getScriptProperties(), now = new Date(), months = [];
  for (var i = 0; i < 3; i++) { var k = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth() - i, 1), 'Asia/Seoul', 'yyyyMM'), o = {}; try { o = JSON.parse(P.getProperty('CARD_N_' + k) || '{}') || {}; } catch (e) { o = {}; } months.push({ month: k, n: o }); }
  return { ok: true, months: months };
}

function light_uwYmd_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'); }
function light_uwMap_(c) { var m = {}; try { m = JSON.parse(c.get('uw_cmap') || '{}') || {}; } catch (e) { m = {}; } var now = Date.now(); Object.keys(m).forEach(function (k) { if (m[k] < now) delete m[k]; }); return m; }
function light_uwBegin_() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(400)) return null;
  try {
    var c = CacheService.getScriptCache(), m = light_uwMap_(c), id = Utilities.getUuid().slice(0, 8);
    m[id] = Date.now() + 30000; c.put('uw_cmap', JSON.stringify(m), 300);
    var dk = 'uw_cday_' + light_uwYmd_(), d = {}; try { d = JSON.parse(c.get(dk) || '{}') || {}; } catch (e) { d = {}; }
    d.n = (d.n || 0) + 1; d.max = Math.max(d.max || 0, Object.keys(m).length); c.put(dk, JSON.stringify(d), 21600);
    return id;
  } catch (e) { return null; } finally { lock.releaseLock(); }
}
function light_uwEnd_(id) {
  if (!id) return;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(400)) return;
  try { var c = CacheService.getScriptCache(), m = light_uwMap_(c); delete m[id]; c.put('uw_cmap', JSON.stringify(m), 300); } catch (e) {} finally { lock.releaseLock(); }
}
function light_uwStats_() {
  var c = CacheService.getScriptCache(), days = {}, now = new Date();
  [0, 1].forEach(function (back) { var ymd = Utilities.formatDate(new Date(now.getTime() - back * 86400000), 'Asia/Seoul', 'yyyyMMdd'); try { var d = JSON.parse(c.get('uw_cday_' + ymd) || 'null'); if (d) days[ymd] = { max: Number(d.max) || 0, n: Number(d.n) || 0 }; } catch (e) {} });
  return { ok: true, now: Object.keys(light_uwMap_(c)).length, days: days };
}

function light_doPostCore_(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return jsonResponse({ error: '요청 형식 오류' }); }
  // [2026-12-01] 이음챗 고객 화면 빠른 길 — 세무사님 「고객화면에서 느리면 절대로 용납할 수 없는 거다」. job 서버는 부를 때마다 5~10초라
  //  고객의 새 글 읽기·글 보내기만 여기서 답한다(기기표는 시트 「이음챗_기기」로 검사 — job 서버와 같은 함수 eumAuth_).
  //  보낸 글의 마무리(방 줄·사건 꼬리표·봇 알림)는 고객 화면이 곧바로 job 서버 eum_after를 부르고, 놓치면 job 1분 틱이 한다.
  //  여기서 못 하면 { fallback:true } — 고객 화면이 같은 요청을 job 서버로 다시 보낸다.
  if (body && (body.action === 'eum_read' || body.action === 'eum_send' || body.action === 'eum_wait' || body.action === 'eum_fbok' || body.action === 'eum_seen' || body.action === 'eum_docs')) return jsonResponse(light_eum_(body)); // [2026-12-03] eum_seen = 고객 화면의 「여기까지 봤음」
  // [2026-12-01 최고 속도] 세무사님 이음챗 화면 — 목록·방 읽기, 새 글 기다려 받기, 글 빠른 길(로그인 표 확인 뒤). 그 밖은 화면이 job 서버로
  if (body && body.__eumAdm) return jsonResponse(light_eumAdm_(body.__eumAdm));
  const items = Array.isArray(body.__manageBatch) ? body.__manageBatch.slice(0, 30) : null;
  if (!items) return jsonResponse({ error: '허용되지 않은 요청입니다.' });
  return jsonResponse({ __results: items.map(light_dispatch_) });
}

// 화면이 보내는 모양: { fn: 'manageApp_call', args: [action, payload, sessionToken] } — job 서버 manageApp_call과 같은 답을 낸다.
function light_dispatch_(req) {
  if (!req || req.fn !== 'manageApp_call' || !Array.isArray(req.args)) return { error: '허용되지 않은 요청입니다.' };
  const action = req.args[0], payload = req.args[1], token = req.args[2];
  if (action === 'bk_sess_ping') return { __result: { sess: light_tokenOk_(token) } }; // job 서버가 로그인을 끊은 뒤 알림(Code.js sessTell_)
  const run = LIGHT_ACTIONS_[action];
  if (!run) return { error: '관리 서버가 받지 않는 요청입니다: ' + action };
  // 토큰을 확인하지 못하면(틀렸든 job 서버에 못 물어봤든) 오류로 답한다 — 화면은 오류를 받으면 같은 요청을 job 서버로
  // 다시 보내므로, 로그인 만료 여부는 언제나 job 서버가 판단한다(여기서 잘못 "만료"라고 해 로그아웃되는 일이 없게).
  if (!light_tokenOk_(token)) return { error: 'LIGHT_TOKEN_UNCHECKED' };
  const body = Object.assign({}, payload || {}, { action: action });
  try {
    // job 서버는 결과를 JSON 글자로 바꿨다가 다시 읽어 돌려준다(날짜가 글자가 됨) — 똑같이 맞춘다.
    return { __result: JSON.parse(JSON.stringify(run(body))) };
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    // [2026-11-13] 읽기만 하는 이 서버가 쓸 일을 만났거나(옛 기록 옮기기 등) 드라이브 읽기 전용 권한에 막힘 — 고장이 아니라 「job 서버로 넘김」.
    //  화면(gasbridge)은 __fallback으로 시작하는 오류를 실패로 세지 않고(두 번 실패 시 끄기에 안 셈) 같은 요청을 job 서버로 보낸다.
    //  11-13에 더한 읽기(오늘 할 일·장부)는 어떤 오류든 넘김 — 여기서 못 쓰는 고급 서비스(서류 읽기 등)를 드물게 건드려도 job 서버가 답한다.
    if (LIGHT_FALLBACK_ACTIONS_[action] || /NX_LIGHT_WRITE|읽기 전용|permission|권한|Access denied|insufficient/i.test(msg)) return { error: '__fallback ' + msg.slice(0, 200) };
    return { error: '관리 서버 처리 중 오류: ' + msg };
  }
}

function light_tokenOk_(token) {
  if (!token || typeof token !== 'string' || token.length > 200) return false;
  const expiresAt = Number(token.split('.')[0]);
  if (!expiresAt || Date.now() > expiresAt) return false;
  const cache = CacheService.getScriptCache();
  const key = 'ltok_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  if (expiresAt - 43200000 < Number(cache.get('sess_rev') || 0)) return false; // [2027-01-02] 모두 로그아웃·비밀번호 바꾸기 전에 만든 표(로그인 12시간)
  if (cache.get(key) === '1') return true;
  let ok = false;
  try {
    const res = UrlFetchApp.fetch(LIGHT_MAIN_URL_, {
      method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true,
      payload: JSON.stringify({ __manage: { fn: 'manageApp_checkToken', args: [token] } })
    });
    const data = JSON.parse(res.getContentText());
    ok = !!(data && data.__result && data.__result.ok === true);
    if (ok && data.__result.revokedAt) cache.put('sess_rev', String(data.__result.revokedAt), 21600);
  } catch (err) { ok = false; }
  if (ok) {
    const sec = Math.floor(Math.min(21600, (expiresAt - Date.now()) / 1000));
    if (sec > 60) cache.put(key, '1', sec);
  }
  return ok;
}

// [2026-12-01] 이음챗 고객 읽기·보내기(위 doPost). 공개 입구 — 기기표(휴대폰 확인 뒤 받은 표)가 맞아야만 그 방 글을 준다.
function light_eum_(body) {
  try {
    var au = eumAuth_(body.token);
    if (!au) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
    var r = body.action === 'eum_fbok' ? eumFbCheck_(au) : body.action === 'eum_seen' ? eumSeenMark_(au, body) : body.action === 'eum_docs' ? eumDocsPub_(au) : body.action === 'eum_read' ? eumRead_(au, body) : body.action === 'eum_wait' ? eumWait_(au, body) : eumFastSend_(au, body);
    if (r && typeof r === 'object') r.fast = 1;
    return r;
  } catch (e) {
    try { console.error('이음챗 빠른 길: ' + (e && e.message || e)); } catch (e2) {}
    return { ok: false, fallback: true };
  }
}

// [2026-12-01 최고 속도] 세무사님 이음챗 화면의 빠른 길 — 로그인 표(job 서버에 한 번 물어 6시간 기억)를 지난 호출만.
//  여기서 못 하면 { fallback:true } — 화면이 같은 일을 job 서버로 다시 한다(eumchat.html ecLight_).
function light_eumAdm_(b) {
  try {
    if (!b || !light_tokenOk_(b.token)) return { success: false, fallback: true, error: 'LIGHT_TOKEN_UNCHECKED' };
    var r = eumAdmLight_(b);
    if (r && typeof r === 'object') r.fast = 1;
    return JSON.parse(JSON.stringify(r));
  } catch (e) {
    try { console.error('이음챗 세무사님 빠른 길: ' + (e && e.message || e)); } catch (e2) {}
    return { success: false, fallback: true, error: String(e && e.message || e).slice(0, 200) };
  }
}
