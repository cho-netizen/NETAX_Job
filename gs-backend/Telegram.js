// [2026-11-29] 텔레그램 알림 봇 1단계 — 세무사님 휴대폰으로 가던 문자 알림을 봇으로 옮긴다.
//  세무사님 「텔레그램봇을 이용하는 기능을 구현하고 싶다. 필요성 등 다양하게 분석하여 계획서를 작성하라」
//  → 「우선 현재 시스템에서 내 휴대폰문자로 알림보내는 것을 봇으로 전환해야 하는 것 부터 반영해야 하는 것 아닌가?」
//  → 「예약상황에 전화번호는 필요없다」 / 「고객정보 중에서 이름은 전부 실어야 소통이 원활해 진다」 → 「권장대로 하자」
//  계획서 총괄관리자/_기록/텔레그램봇_계획서_20261129.html(둘째 판) 5-3절·8절 1단계.
//
//  옮기는 문자(세무사님 번호로 가던 다섯 곳 중 넷):
//   ① 급한 알림(notifyOwner_ 'urgent' — 고객 서류 도착 등) → 봇 + [확인][보류][나중에] 단추(지금 답하기 주소와 같은 처리 notifyAnswer_)
//   ② 아침 9시 알림(sendDailyDeadlineDigest) → 봇. 보통 알림(notifyOwner_ 'normal'·'digest')은 9시 묶음 그대로 + 그때그때 소리 없이 봇으로
//   ③ 새 상담신청 · ④ 예약 확정 → 봇(전화번호 뺌, 이름은 그대로)
//   ⑤ 영수증 문자 시험 보내기는 문자 길 자체의 시험이라 그대로 문자.
//  봇 보내기가 실패하면(열쇠 없음·텔레그램 장애) 그 알림만 지금처럼 문자로 — 문자 서비스(솔라피)는 예비로 남는다.
//
//  지키는 것(계획서 4절):
//   · 봇으로 나가는 글은 거르개(tg_filter_)를 거친다 — 주민번호·전화번호·계좌번호·금액은 지우고 이름은 그대로(세무사님 11-29 결정).
//   · 받는 말은 세무사님 대화방(TG_CHAT_ID) 하나만. 받는 주소에는 비밀 표(TG_HOOK_SECRET)를 붙인다.
//   · 봇 열쇠(TG_BOT_TOKEN)는 스크립트 속성에만, 오류 글에 열쇠가 섞이지 않게 지운다.
//   · 봇은 읽음 표시를 알 수 없으므로(텔레그램 봇 규격) 「안 읽으면 문자」가 아니라 「30분 안에 단추를 안 누르시면 봇으로 한 번 더」.
//  1단계는 AI 호출 없음(0원).
//
// [2026-11-29 2~5단계] 세무사님 「일단 국외이전 비밀엄수 법률확인은 보류하고, 5단계까지 몽땅 구현하고 커푸배하라」
//  (총괄관리자/_기록/텔레그램봇_다음단계_20261129.html)
//   2단계 봇에 짧게 시키기(0원) — 오늘·마감·예약·진행·상태 ○○·사건 ○○·일반·메모 ○○·○○ 서류 받았음·도움. 사건은 이름 일부 → 후보 단추.
//         메모·서류 받음은 복창 뒤 [적기]로 그 사건 작업일지에. 봇에서 한 말과 답은 넥스 대화(사건 대화·일반 대화)에도 남긴다.
//   3단계 명령표에 없는 말은 넥스 일감(NexJob.js)으로 맡기고 곧바로 「받았습니다」 → 끝나면 봇으로 짧은 답(넥스 호출만큼 돈).
//         화면에서 맡긴 넥스 일도 창이 닫혀 결과를 못 받으셨으면 봇으로 「끝났습니다」.
//   4단계 세무사님과 봇만 든 그룹에 주제(토픽) 「업무」·「시스템」 — 그 주제에서 /work·/sys(또는 「업무」·「시스템」)를 한 번 쓰면 번호를 적고,
//         업무 알림은 업무 주제로, 시스템 알림(넥스 긴급 신고·문자 실패·밤 감시 경고)은 시스템 주제로 소리 없이.
//   5단계 텔레그램 음성 메시지 → 상담 녹음과 같은 받아쓰기(제미니, 무료 등급이면 고객 자료를 보내지 않는 같은 잠금) → 받아쓴 글로 2·3단계.

var TG_TOKEN_PROP_ = 'TG_BOT_TOKEN';
var TG_OWNER_PROP_ = 'TG_OWNER_ID';       // 세무사님 텔레그램 사람 번호 — 그룹에서도 이분 말만 받는다
var TG_CUR_PROP_ = 'TG_CUR_CASE';         // 봇의 「지금 사건」 {id, name}
var TG_TOPIC_WORK_PROP_ = 'TG_TOPIC_WORK';
var TG_TOPIC_SYS_PROP_ = 'TG_TOPIC_SYS';
var TG_JOBS_PROP_ = 'TG_JOBS';            // 봇이 맡긴 넥스 일감 번호(곧바로 돌릴 것)
var TG_CHAT_PROP_ = 'TG_CHAT_ID';
var TG_SECRET_PROP_ = 'TG_HOOK_SECRET';
var TG_PENDING_PROP_ = 'TG_PENDING';      // 단추를 아직 안 누른 급한 알림 [{nid, mid, at, text, re}]
// [2026-12-03 서버 여는 시간 ㉠] 세무사님 「권장대로, 커푸배」(서버여는시간_줄이기_검토서_20261203.html) — job 서버는 코드가 커서 여는 데만
//  약 7.6초라, 텔레그램 받는 길을 관리 서버(gs-light, 약 1.7초)로 옮긴다. 읽기만 하는 짧은 명령은 관리 서버가 바로 답하고
//  (gs-light/Light.js light_tg_), 그 밖(단추 답·메모 적기·넥스 질문·이음챗 답장·음성)은 관리 서버가 받아 이 서버로 그대로 넘긴다.
//  관리 서버가 안 되면 받는 길을 이 서버(job)로 건다(tg_setHook_ — 설정 칸 「job 서버로 받기」로도).
var TG_LIGHT_ID_ = 'AKfycbxnruhEVQURJupt1eM7K8Iyn_EDDwSJ6mcmdvQhGqxF7rxB1VLxZkxJMi5jAYuj8e9woQ';
var TG_HOOK_AT_PROP_ = 'TG_HOOK_AT';      // 받는 곳 'light'(관리 서버) | 'job'
var TG_NONCE_PROP_ = 'TG_LIGHT_NONCE';    // 관리 서버에 봇 설정을 넣을 때만 잠깐 — 거울 파일로 관리 서버가 같은 표인지 본다
var TG_REMIND_MS_ = 30 * 60000;           // 정할 것 ㉢ 권장 — 30분 안 누르시면 한 번 더
var TG_PENDING_KEEP_MS_ = 24 * 3600000;   // 하루 지난 것은 목록에서 뺀다(알림 기록에는 남음)
// [2026-12-17] 이음챗 봇 따로 — 세무사님 「고객글과 넥스글을 직관적으로 구분하는 방법은 없나?」 → 「권장대로 하자」
//  (총괄관리자/_기록/텔레그램_봇글_전수검토_20261217.html — 17일 389통 중 고객 글 143통이 넥스 글과 한 대화방에 섞임).
//  고객 글·고객 서류·답 없음·서명본은 이음챗 봇 대화방으로(대화방 목록에 따로 · 소리를 따로 정할 수 있음). 넥스 답·시스템 알림은 지금 봇 그대로.
//  이음챗 봇이 아직 없으면 지금처럼 넥스 봇으로 간다(끊김 없음). 받는 길은 job 서버(?tge=) — 고객 답장·「어느 사건?」 단추·「이음챗 열기」만 받는다.
var TG_EUM_TOKEN_PROP_ = 'TG_EUM_TOKEN';
var TG_EUM_CHAT_PROP_ = 'TG_EUM_CHAT';
var TG_EUM_SECRET_PROP_ = 'TG_EUM_SECRET';
var TG_EUM_MENU_PROP_ = 'TG_EUM_MENU';
var TG_ACKQ_PROP_ = 'TG_ACKQ';            // 「받았습니다」를 미뤄 둔 넥스 일감 [{id, at, thread, name}] — 1분 넘게 걸릴 때만 보낸다
var TG_ACK_AFTER_MS_ = 60000;
function tge_ready_() { var p = tg_props_(); return !!(p.getProperty(TG_EUM_TOKEN_PROP_) && p.getProperty(TG_EUM_CHAT_PROP_)); }
function tge_api_(method, payload) { var t = tg_props_().getProperty(TG_EUM_TOKEN_PROP_); return t ? tg_api_(method, payload, t) : { ok: false, code: 0, error: '이음챗 봇 열쇠 없음' }; }

function tg_props_() { return PropertiesService.getScriptProperties(); }
function tg_ready_() { var p = tg_props_(); return !!(p.getProperty(TG_TOKEN_PROP_) && p.getProperty(TG_CHAT_PROP_)); }
function tg_scrub_(s) { return String(s || '').replace(/bot\d+:[\w-]+/g, 'bot[열쇠]').replace(/\d{6,}:[\w-]{20,}/g, '[열쇠]'); }
function tg_now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'); }

// 텔레그램 봇 입구 한 번 부르기 — {ok, result, code, error}
function tg_api_(method, payload, token) {
  token = token || tg_props_().getProperty(TG_TOKEN_PROP_);
  if (!token) return { ok: false, code: 0, error: '봇 열쇠 없음' };
  try {
    var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}), muteHttpExceptions: true
    });
    var code = res.getResponseCode(), j = {};
    try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) { j = {}; }
    if (code === 200 && j.ok) return { ok: true, code: code, result: j.result };
    return { ok: false, code: code, error: tg_scrub_(j.description || ('응답 ' + code)) };
  } catch (e) {
    return { ok: false, code: 0, error: tg_scrub_(e && e.message || e) };
  }
}

// 거르개 — 봇으로 나가기 직전에. 이름은 그대로 두고(세무사님 11-29 「이름은 전부 실어야 소통이 원활해 진다」)
//  주민번호·전화번호·계좌번호·금액만 지운다. 날짜(2026-11-29)·사건번호처럼 짧은 숫자 묶음은 건드리지 않는다.
function tg_filter_(text, money) { // money: 세무사님이 봇에서 물으신 답 — 금액은 그대로 보인다(12-31 「금액 보이기」)
  var s = String(text || '');
  s = s.replace(/\b\d{6}\s*-\s*[1-8]\d{6}\b/g, '[주민번호]');
  s = s.replace(/\b\d{6}[1-8]\d{6}\b/g, '[주민번호]');
  s = s.replace(/\(?\b01[016789][-. ]?\d{3,4}[-. ]?\d{4}\b\)?/g, '[전화]');
  s = s.replace(/\(?\b0(?:2|[3-6][1-5]|70)[-. ]?\d{3,4}[-. ]?\d{4}\b\)?/g, '[전화]');
  s = s.replace(/\b\d{2,6}(?:-\d{2,7}){2,3}\b/g, function (m) {
    var digits = m.replace(/-/g, '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(m)) return m; // 날짜
    return digits.length >= 10 ? '[계좌]' : m;
  });
  if (money) return s;
  s = s.replace(/(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?:조|억|천만|백만|만|천)?(?:\s*\d+(?:,\d{3})*\s*(?:천만|백만|만|천)?)*\s*원/g, '[금액]');
  s = s.replace(/\b\d+(?:\.\d+)?\s*억(?:\s*\d+(?:,\d{3})*\s*만)?/g, '[금액]');
  return s;
}

// ---------- 마지막 다듬기(휴대폰으로 나가기 직전, 한 곳) ----------
// [2026-12-23] 세무사님 「알림 종류만 정할 것이 아니라 알림내용까지 … 원시알림을 줄일지, 같은 알림을 넥스알림할때 다시 짧게 보정할지」 → 「권커푸배」
//  자세한 글(기록)은 넥스에 그대로 남고, 휴대폰 알림은 여기서 마지막으로 줄인다. 세무사님이 봇에 물으신 답·이음챗 봇 글·안내 초안 전문에는 쓰지 않는다(opt.alert를 준 알림만).
//  화면 길(「설정 › …」 괄호)·판 번호·커밋 번호·요청 번호는 휴대폰에서 쓸모가 없어 뺀다. 넘치면 줄 끝에서 자르고 [넥스에서 열기]를 붙인다.
var TG_ALERT_LINES_ = 6, TG_ALERT_CHARS_ = 150;
function tg_trim_(text, a) {
  a = a && typeof a === 'object' ? a : {};
  var maxL = a.lines || TG_ALERT_LINES_, maxC = a.chars || TG_ALERT_CHARS_;
  var s = String(text || '')
    .replace(/\s*\(\s*설정\s*›[^()]*\)/g, '')
    .replace(/\s*\[?요청#R\d{6,}\]?/g, '').replace(/\bR\d{8,}\b/g, '')
    .replace(/(?:운영\s*)?@\d{3,5}\b/g, '')
    .replace(/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/g, '')
    .replace(/\(\s*[·,\s]*\)/g, '').replace(/(?:\s*·){2,}/g, ' ·').replace(/[ \t]{2,}/g, ' ');
  var lines = s.split('\n').map(function (x) { return x.replace(/\s+$/, '').replace(/\s*[·—]$/, ''); });
  var out = [], n = 0, c = 0, cut = false;
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    if (!l.trim()) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    if (n >= maxL) { cut = true; break; }
    if (c + l.length > maxC) { cut = true; var left = maxC - c - 1; if (!n || left >= 24) out.push(l.slice(0, Math.max(left, 1)).replace(/\s+$/, '') + '…'); break; }
    out.push(l); n++; c += l.length;
  }
  return { text: out.join('\n').trim(), cut: cut };
}
function tg_hasOpen_(buttons) { return (buttons || []).some(function (row) { return (row || []).some(function (b) { return b && (b.app || b.url); }); }); }
// 밤 10시~아침 8시 — 저절로 한 일의 알림은 소리 없이
function tg_quiet_() { var h = Number(Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss').slice(11, 13)); return h >= 22 || h < 8; }

// 보내기 — opt: { buttons:[[{text,data}]], silent, alert }. 성공하면 {ok, mid}. alert(true 또는 {lines, chars}) = 알림이라 마지막 다듬기를 거친다
// opt.bot === 'eum'이면 이음챗 봇 대화방으로(이음챗 봇이 아직 없으면 넥스 봇으로). 돌려주는 bot = 실제로 보낸 봇('eum' | 'main')
function tg_send_(text, opt) {
  opt = opt || {};
  var eum = opt.bot === 'eum' && tge_ready_();
  var chat = tg_props_().getProperty(eum ? TG_EUM_CHAT_PROP_ : TG_CHAT_PROP_);
  if (!chat) return { ok: false, error: '대화방이 이어져 있지 않음' };
  var outText = tg_filter_(text, opt.money), btns = opt.buttons;
  if (opt.alert && !eum) { var tr = tg_trim_(outText, opt.alert); outText = tr.text; if (tr.cut && !tg_hasOpen_(btns)) btns = (btns || []).concat([[tg_openBtn_('')]]); }
  var body = { chat_id: chat, text: outText.slice(0, 3900), disable_web_page_preview: true };
  if (opt.silent) body.disable_notification = true;
  // [4단계] 그룹 주제 — opt.thread(받은 말의 주제에 답)가 먼저, 없으면 opt.topic('work'|'sys')로 적어 둔 주제(이음챗 봇은 주제 없음)
  var thread = eum ? '' : opt.thread || (opt.topic === 'sys' ? tg_props_().getProperty(TG_TOPIC_SYS_PROP_) : opt.topic === 'work' ? tg_props_().getProperty(TG_TOPIC_WORK_PROP_) : '');
  if (thread && /^-/.test(chat)) body.message_thread_id = Number(thread);
  if (btns) body.reply_markup = tg_markup_(btns, chat);
  var r = eum ? tge_api_('sendMessage', body) : tg_api_('sendMessage', body);
  if (!r.ok) { tg_failLog_(eum ? '이음챗 봇 보내기' : '보내기', r.error); return { ok: false, error: r.error }; }
  return { ok: true, mid: r.result && r.result.message_id, bot: eum ? 'eum' : 'main' };
}
function tg_markup_(buttons, chat) {
  return { inline_keyboard: buttons.map(function (row) { return row.map(function (b) { return b.app ? (/^-/.test(String(chat)) ? { text: b.text, url: b.app } : { text: b.text, web_app: { url: b.app } }) : b.url ? { text: b.text, url: b.url } : { text: b.text, callback_data: String(b.data).slice(0, 64) }; }); }) };
}
// 보낸 글 고치기(묶기) — 고친 글은 휴대폰을 다시 울리지 않는다. bot 'eum'|'main'
function tg_edit_(bot, mid, text, buttons) {
  var chat = tg_props_().getProperty(bot === 'eum' ? TG_EUM_CHAT_PROP_ : TG_CHAT_PROP_);
  var body = { chat_id: chat, message_id: Number(mid), text: tg_filter_(text).slice(0, 3900), disable_web_page_preview: true };
  if (buttons) body.reply_markup = tg_markup_(buttons, chat);
  return bot === 'eum' ? tge_api_('editMessageText', body) : tg_api_('editMessageText', body);
}
// 봇 실패를 오류 기록에 남긴다(그 알림은 부른 쪽이 문자로 대신 보냄)
function tg_failLog_(where, msg) {
  try { ai_logBug({ entry: { kind: 'server', where: '텔레그램 봇 · ' + where, message: tg_scrub_(msg).replace(/01[016789]-?\d{3,4}-?\d{4}/g, '[전화]').slice(0, 300) } }); } catch (e) {}
}

// 세무사님께 알림 하나 — 봇 먼저, 안 되면 smsFallback()(지금 쓰던 문자). 봇 준비 전이면 바로 문자.
function ownerAlert_(text, smsFallback, opt) {
  if (tg_ready_()) {
    var r = tg_send_(text, Object.assign({ topic: 'work' }, opt || {}));
    if (r.ok) return { ok: true, via: 'telegram', mid: r.mid };
  }
  if (typeof smsFallback === 'function') { try { return { ok: true, via: 'sms', sms: smsFallback() }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; } }
  return { ok: false, via: '' };
}

// ① 급한 알림 — [확인][보류][나중에] 단추. nid = 알림 기록 번호(notifyLogAdd_)
function tg_naButtons_(nid) { return [[{ text: '확인', data: 'na|' + nid + '|확인' }, { text: '보류', data: 'na|' + nid + '|보류' }, { text: '나중에', data: 'na|' + nid + '|나중에' }]]; }
var TG_URGENT_CAP_ = { lines: 2, chars: 120 }; // 급한 알림은 두 줄·120자까지(자세한 것은 단추로)
function tg_sendUrgent_(text, nid, caseId) {
  // [미니앱] 사건이 딸린 알림이면 단추 아래 줄에 [넥스에서 열기] — 그 사건 화면이 바로 뜬다
  var open = caseId ? [tg_openBtn_(caseId)] : null;
  var r = tg_send_('🔔 ' + text, { buttons: nid ? tg_naButtons_(nid).concat(open ? [open] : []) : (open ? [open] : null), topic: 'work', alert: TG_URGENT_CAP_ });
  if (r.ok && nid) tg_pendingAdd_({ nid: nid, mid: r.mid, at: Date.now(), text: String(text).slice(0, 200), re: 0, c: caseId ? String(caseId) : '' });
  return r;
}
function tg_pending_() { try { return JSON.parse(tg_props_().getProperty(TG_PENDING_PROP_) || '[]'); } catch (e) { return []; } }
function tg_pendingSave_(a) { tg_props_().setProperty(TG_PENDING_PROP_, JSON.stringify(a.slice(0, 40))); }
function tg_pendingAdd_(x) {
  try { withLockStrict_(5000, function () { var a = tg_pending_().filter(function (y) { return y.nid !== x.nid; }); a.unshift(x); tg_pendingSave_(a); }); } catch (e) {}
}
function tg_pendingDrop_(nid) {
  try { withLockStrict_(5000, function () { tg_pendingSave_(tg_pending_().filter(function (y) { return y.nid !== nid; })); }); } catch (e) {}
}

// 1분 틱 — 30분 안에 단추를 안 누르신 급한 알림을 한 번 더. 다른 길(문자 주소·화면)로 답하셨으면 단추를 걷고 답을 적어 둔다.
function tg_remindTick_() {
  if (!tg_ready_()) return;
  try { tg_menuEnsure_(); } catch (e) {} // 늘 떠 있는 「넥스 열기」 단추 — 아직 안 달았으면 한 번
  try { tg_ackTick_(); } catch (e) {} // [2026-12-17] 1분 넘게 걸리는 넥스 일만 「받았습니다」
  var a = tg_pending_(); if (!a.length) return;
  var now = Date.now(), keep = [], changed = false;
  a.forEach(function (x) {
    var item = null; try { item = typeof notifyGet_ === 'function' ? notifyGet_(x.nid) : null; } catch (e) { item = null; }
    if (item && item.status) { tg_markAnswered_(x.mid, x.text, item.status, item.answeredAt); changed = true; return; }
    if (now - x.at > TG_PENDING_KEEP_MS_) { changed = true; return; }
    if (!x.re && now - x.at >= TG_REMIND_MS_) {
      tg_api_('editMessageReplyMarkup', { chat_id: tg_props_().getProperty(TG_CHAT_PROP_), message_id: x.mid, reply_markup: { inline_keyboard: [] } }); // 앞 글의 단추는 걷고
      var r = tg_send_('🔁 다시 알림 — ' + x.text, { buttons: tg_naButtons_(x.nid).concat(x.c ? [[tg_openBtn_(x.c)]] : []), topic: 'work', alert: TG_URGENT_CAP_ });                                                 // 새 글에 다시 붙인다
      if (r.ok) { keep.push({ nid: x.nid, mid: r.mid, at: x.at, text: x.text, re: 1, c: x.c || '' }); changed = true; return; }
    }
    keep.push(x);
  });
  if (changed) { try { withLockStrict_(5000, function () { tg_pendingSave_(keep); }); } catch (e) {} }
}
function tg_markAnswered_(mid, text, status, at) {
  if (!mid) return;
  tg_api_('editMessageText', { chat_id: tg_props_().getProperty(TG_CHAT_PROP_), message_id: mid, text: tg_filter_('🔔 ' + text + '\n— ' + status + ' (' + (at ? String(at).slice(5) : tg_now_()) + ')').slice(0, 3900), reply_markup: { inline_keyboard: [] } });
}

// ---------- 미니앱(넥스 화면을 텔레그램 안에서) ----------
// [2026-11-30] 세무사님 「미니앱를 권장대로 만들로 커푸배하라」 — 봇 글의 [넥스에서 열기]를 텔레그램 미니앱 단추로.
//  누르면 텔레그램 안에서 넥스 화면(job.netax.kr/app/)이 뜨고, 텔레그램이 서명해 준 실행 값(initData)을 서버가 확인해
//  비밀번호 없이 로그인 표를 준다. 주소의 c(사건)·v(화면)로 그 알림의 사건 화면이 바로 열린다.
//  · 미니앱 단추는 봇과의 1:1 대화방에서만 된다(텔레그램 규격) — 그룹이면 지금처럼 브라우저로 연다(비밀번호 로그인).
//  · 로그인 표는 ① 서명이 이 봇 열쇠로 맞고 ② 10분 안에 연 것이고 ③ 연 사람이 세무사님(TG_OWNER_ID)일 때만.
var TG_APP_URL_ = 'https://job.netax.kr/app/';
var TG_INITDATA_MAX_AGE_S_ = 600;
function tg_openUrl_(caseId, view) {
  var q = [];
  if (caseId) q.push('c=' + encodeURIComponent(String(caseId)));
  if (view) q.push('v=' + encodeURIComponent(String(view)));
  return TG_APP_URL_ + (q.length ? '?' + q.join('&') : '');
}
// [2026-11-30] 세무사님 「넥스열기 단추도 만들고 나머지는 권장대로 하자」 — 봇 대화방 글 입력칸 옆에 늘 떠 있는 「넥스 열기」 단추(텔레그램 메뉴 단추).
//  봇 글이 없어도 누르면 텔레그램 안에서 넥스가 열린다(오늘 화면). 1:1 대화방에서만 되는 규격이라 그룹이면 달지 않는다.
//  1분 틱이 한 번 달고 적어 둔다(대화방이 바뀌면 다시). 못 달면 적어 두고 되풀이하지 않는다 — 「대화방 잇기」·「받는 길 다시 걸기」 때 다시 해 본다.
var TG_MENU_PROP_ = 'TG_MENU_SET';
function tg_menuEnsure_(force) {
  var p = tg_props_(), chat = String(p.getProperty(TG_CHAT_PROP_) || '');
  if (!chat || /^-/.test(chat) || !p.getProperty(TG_TOKEN_PROP_)) return;
  var was = String(p.getProperty(TG_MENU_PROP_) || '');
  if (!force && (was === chat || was === 'fail:' + chat)) return;
  var r = tg_api_('setChatMenuButton', { chat_id: chat, menu_button: { type: 'web_app', text: '넥스 열기', web_app: { url: TG_APP_URL_ } } });
  p.setProperty(TG_MENU_PROP_, r.ok ? chat : 'fail:' + chat);
  if (!r.ok) tg_failLog_('넥스 열기 단추', r.error);
}
function tg_menuOff_() {
  var p = tg_props_(), chat = String(p.getProperty(TG_CHAT_PROP_) || '');
  if (chat && !/^-/.test(chat) && p.getProperty(TG_TOKEN_PROP_)) tg_api_('setChatMenuButton', { chat_id: chat, menu_button: { type: 'default' } });
  p.deleteProperty(TG_MENU_PROP_);
}
function tg_openBtn_(caseId, view, label) { return { text: label || '넥스에서 열기', app: tg_openUrl_(caseId, view) }; }
function tg_hex_(bytes) { return bytes.map(function (b) { return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'); }).join(''); }
// 텔레그램 실행 값(initData) 서명 확인 — 텔레그램 규격: 열쇠 = HMAC_SHA256(봇 열쇠, 'WebAppData'), 서명 = HMAC_SHA256(hash 뺀 칸을 이름순 key=value 줄바꿈으로 이은 글, 열쇠)
// [2026-12-17] 이음챗 봇 대화방의 [넥스에서 열기]·「이음챗 열기」는 이음챗 봇 열쇠로 서명된다 — 두 열쇠로 차례로 맞대 본다
function tg_initDataCheck_(initData) {
  var p = tg_props_(), first = null;
  [p.getProperty(TG_TOKEN_PROP_), p.getProperty(TG_EUM_TOKEN_PROP_)].filter(Boolean).some(function (t) { var r = tg_initDataCheckWith_(initData, t); if (!first || r.ok) first = r; return r.ok; });
  return first || { ok: false, why: '봇 열쇠 없음' };
}
function tg_initDataCheckWith_(initData, token) {
  if (!token) return { ok: false, why: '봇 열쇠 없음' };
  var raw = String(initData || '');
  if (!raw || raw.length > 4096) return { ok: false, why: '실행 값 없음' };
  var kv = {}, bad = false;
  raw.split('&').forEach(function (part) {
    var i = part.indexOf('='); if (i < 1) return;
    try { kv[decodeURIComponent(part.slice(0, i))] = decodeURIComponent(part.slice(i + 1).replace(/\+/g, '%20')); } catch (e) { bad = true; }
  });
  if (bad || !kv.hash || !kv.auth_date || !kv.user) return { ok: false, why: '실행 값 모양이 다름' };
  var dcs = Object.keys(kv).filter(function (k) { return k !== 'hash'; }).sort().map(function (k) { return k + '=' + kv[k]; }).join('\n');
  var bytes = function (s) { return Utilities.newBlob(s).getBytes(); };
  var secret = Utilities.computeHmacSha256Signature(bytes(token), bytes('WebAppData'));
  var want = tg_hex_(Utilities.computeHmacSha256Signature(bytes(dcs), secret)), got = String(kv.hash).toLowerCase();
  var diff = want.length ^ got.length; for (var j = 0; j < want.length; j++) diff |= want.charCodeAt(j) ^ (got.charCodeAt(j) || 0);
  if (diff !== 0) return { ok: false, why: '서명이 맞지 않음' };
  var age = Date.now() / 1000 - Number(kv.auth_date);
  if (!(age > -60 && age < TG_INITDATA_MAX_AGE_S_)) return { ok: false, why: '연 지 오래됨' };
  var user = null; try { user = JSON.parse(kv.user); } catch (e) { user = null; }
  if (!user || !user.id) return { ok: false, why: '사람 번호 없음' };
  return { ok: true, userId: String(user.id) };
}
// 미니앱 로그인 — 화면(script.html 로그인 관문)이 주소 뒤 실행 값을 보내면 세무사님일 때만 로그인 표(12시간)를 준다.
function tg_webappLogin_(initData) {
  var no = { ok: false, message: '텔레그램으로 들어오지 못했습니다. 비밀번호로 들어와 주세요.' };
  try {
    var c = tg_initDataCheck_(initData);
    if (!c.ok) { if (c.why === '서명이 맞지 않음') tg_failLog_('미니앱 로그인', c.why); return no; }
    var p = tg_props_(), chat = String(p.getProperty(TG_CHAT_PROP_) || ''), owner = String(p.getProperty(TG_OWNER_PROP_) || '') || (/^-/.test(chat) ? '' : chat);
    if (!owner || c.userId !== owner) { tg_failLog_('미니앱 로그인', '세무사님이 아닌 사람이 엶'); return no; }
    var token = manageApp_issueSessionToken_();
    return token ? { ok: true, token: token } : { ok: false, message: '로그인 표를 만들지 못했습니다.' };
  } catch (e) { return no; }
}

// ---------- 받는 길 ----------
// doPost가 텔레그램 갱신(update_id)을 받으면 여기로. 주소의 비밀 표가 맞고 세무사님 대화방일 때만 처리한다.
function tg_webhook_(e, body) {
  // [2026-11-30] 세무사님 「아무 대답도 하지 않는다?」 — 글자 응답(ContentService)은 구글이 302(다른 주소로)로 돌려주는데 텔레그램은 따라가지 않고
  //  「실패」로 센다. 그래서 같은 말을 되풀이 보내다 뒤에 온 말을 점점 미뤘다(11-30 00:58·01:00 말이 서버에 닿지 않음 — 운영 주소로 재어 302 확인).
  //  화면 응답(HtmlService)은 302 없이 바로 답하므로 받는 길 응답만 이 모양으로 한다.
  var out = HtmlService.createHtmlOutput('ok');
  try {
    var p = tg_props_(), secret = p.getProperty(TG_SECRET_PROP_);
    if (!secret || !e || !e.parameter || e.parameter.tg !== secret) return out;
    // [2026-12-03 서버 여는 시간 ㉠] 관리 서버가 짧은 명령에 답한 뒤 넘기는 「넥스 대화에 남길 줄」(봇에서 한 말·답 — 넥스는 하나)
    if (body && Array.isArray(body.__tgNotes)) {
      body.__tgNotes.slice(0, 5).forEach(function (n) { try { tg_convNote_(String(n.caseId || ''), String(n.name || ''), String(n.q || ''), String(n.a || '')); } catch (x) {} });
      return out;
    }
    var cache = CacheService.getScriptCache(), uk = 'tgu_' + body.update_id;
    if (cache.get(uk)) return out; // 같은 갱신이 다시 오면 한 번만
    cache.put(uk, '1', 21600);
    tg_handleUpdate_(body);
  } catch (err) { tg_failLog_('받기', err && err.message || err); }
  return out;
}
// 세무사님인가 — 이어 둔 대화방이고, 사람 번호를 적어 두었으면 그 사람의 말만(그룹에 다른 사람이 들어와도 무시)
function tg_isOwner_(chatId, fromId) {
  var p = tg_props_(), chat = String(p.getProperty(TG_CHAT_PROP_) || ''), owner = String(p.getProperty(TG_OWNER_PROP_) || '');
  if (!chat || String(chatId) !== chat) return false;
  if (owner) return String(fromId || '') === owner;
  return !/^-/.test(chat) && String(fromId || chatId) === chat; // 1:1 대화방은 대화방 번호 = 사람 번호
}
function tg_handleUpdate_(u) {
  var chat = String(tg_props_().getProperty(TG_CHAT_PROP_) || '');
  if (u.callback_query) {
    var cq = u.callback_query, from = String(cq.message && cq.message.chat && cq.message.chat.id || '');
    if (!tg_isOwner_(from, cq.from && cq.from.id)) { tg_api_('answerCallbackQuery', { callback_query_id: cq.id }); return { ignored: true }; }
    var parts = String(cq.data || '').split('|');
    var thread = cq.message && cq.message.message_thread_id ? String(cq.message.message_thread_id) : '';
    if (parts[0] === 'na') {
      var r = notifyAnswer_({ id: parts[1], answer: parts[2] });
      if (r && r.success) {
        tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: parts[2] + ' — 적었습니다' });
        var item = notifyGet_(parts[1]);
        tg_markAnswered_(cq.message.message_id, item ? item.text : String(cq.message.text || '').replace(/^🔁 다시 알림 — |^🔔 /, ''), parts[2], item && item.answeredAt);
        tg_pendingDrop_(parts[1]);
      } else {
        tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: (r && (r.error || r.message)) || '처리하지 못했습니다', show_alert: true });
      }
      return { answered: !!(r && r.success) };
    }
    if (parts[0] === 'tst') { // 설정 화면 「시험 알림」의 단추 — 받는 길 확인용(알림 기록에는 안 남김)
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: '단추 받음 — 받는 길이 됩니다' });
      tg_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: '🧪 시험 알림 — 「' + (parts[2] || '') + '」 단추를 받았습니다(' + tg_now_() + '). 받는 길이 됩니다.', reply_markup: { inline_keyboard: [] } });
      try { tg_props_().setProperty('TG_LAST_BUTTON', Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss')); } catch (e) {}
      return { test: true };
    }
    if (parts[0] === 'cs') { // [2단계] 사건 후보 단추 — 고른 사건으로 하던 일(지금 사건 바꾸기·상태·메모)을 마저
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id });
      tg_api_('editMessageReplyMarkup', { chat_id: chat, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
      var picked = tg_caseById_(parts[1]);
      if (!picked) { tg_send_('그 사건을 찾지 못했습니다(완료됐거나 지워졌을 수 있음).', { thread: thread }); return { picked: false }; }
      var pend = null; try { pend = JSON.parse(CacheService.getScriptCache().get('tgpk_' + parts[2]) || 'null'); } catch (e) { pend = null; }
      tg_reply_(tg_runOnCase_(pend || { k: 'case' }, picked), thread);
      return { picked: true };
    }
    if (parts[0] === 'mm') { // [2단계] 메모·서류 받음 복창 — [적기]면 그 사건 작업일지에
      var key = 'tgmm_' + parts[1], memo = null;
      try { memo = JSON.parse(CacheService.getScriptCache().get(key) || 'null'); } catch (e) { memo = null; }
      tg_api_('editMessageReplyMarkup', { chat_id: chat, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
      if (!memo) { tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: '시간이 지나 사라졌습니다 — 다시 보내 주세요', show_alert: true }); return { memo: 'gone' }; }
      CacheService.getScriptCache().remove(key);
      if (parts[2] !== 'ok') { tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: '적지 않았습니다' }); return { memo: 'cancel' }; }
      var w = workAppendLog_({ caseId: memo.caseId, text: '[텔레그램] ' + memo.text });
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: w && w.success ? '적었습니다' : '적지 못했습니다' });
      var done = w && w.success ? '✅ ' + (w.caseName || memo.name) + ' 작업일지에 적었습니다 — 「' + memo.text + '」' : '⚠ 적지 못했습니다: ' + ((w && w.error) || '');
      tg_send_(done, { thread: thread });
      if (w && w.success) tg_convNote_(memo.caseId, memo.name, '메모 ' + memo.text, done);
      return { memo: w && w.success ? 'saved' : 'fail' };
    }
    if (parts[0] === 'ep') { // [2026-12-23 차례 3] 창구 「입금 확인」(EumDesk.js eumTgPay_)
      var pr = typeof eumTgPay_ === 'function' ? eumTgPay_(parts[1], parts[2]) : { ok: false, text: '창구가 없습니다' };
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: pr.text.slice(0, 190), show_alert: !pr.ok });
      if (pr.ok) tg_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(String(cq.message.text || '') + '\n✅ ' + pr.text), reply_markup: { inline_keyboard: [] } });
      return { eum: pr.ok };
    }
    if (parts[0] === 'el') { // [2026-12-17] 이음챗 새 문의 방 — 같은 이름 고객 「이 사건으로 잇기」/「잇지 않음」(EumChat.js eumTgNameLink_)
      var lr = typeof eumTgNameLink_ === 'function' ? eumTgNameLink_(parts[1], parts[2]) : { ok: false, text: '이음챗이 없습니다' };
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: lr.text, show_alert: !lr.ok });
      if (lr.ok) tg_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(String(cq.message.text || '') + '\n✅ ' + lr.text), reply_markup: { inline_keyboard: [] } });
      return { eum: lr.ok };
    }
    if (parts[0] === 'ec') { // [2026-11-30 이음챗] 「어느 사건입니까?」 단추 — 받은 자리에 둔 고객 파일을 고른 사건의 제출자료로
      var er = typeof eumTgPick_ === 'function' ? eumTgPick_(parts[1], parts[2]) : { ok: false, text: '이음챗이 없습니다' };
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: er.text, show_alert: !er.ok });
      if (er.ok) tg_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(String(cq.message.text || '').split('\n어느 사건입니까?').join('') + '\n✅ ' + er.text), reply_markup: { inline_keyboard: [] } });
      return { eum: er.ok };
    }
    if (parts[0] === 'bk') { // [2026-12-08 기장대행 × 이음챗] 안내 [보내기]/[건너뛰기]·「어느 업체?」 — BookkeepEum.js
      var br = typeof bke_tgButton_ === 'function' ? bke_tgButton_(parts) : { ok: false, text: '기장 안내가 없습니다' };
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: String(br.text || '').slice(0, 190), show_alert: !br.ok });
      if (br.ok && !br.keep && cq.message) { try { tg_api_('editMessageReplyMarkup', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [[{ text: '✔ ' + String(br.text || '').slice(0, 30), callback_data: 'na' }]] } }); } catch (e) {} }
      return { bk: br.ok };
    }
    if (parts[0] === 'gl') { // [2026-12-24] 구글 할 일·메일 첨부 여쭘 — GoogleLink.js
      var gr = typeof gl_tgButton_ === 'function' ? gl_tgButton_(parts) : { ok: false, text: '구글 잇기가 없습니다' };
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: String(gr.text || '').slice(0, 190), show_alert: !gr.ok });
      if (gr.ok && cq.message) { try { tg_api_('editMessageReplyMarkup', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [[{ text: '✔ ' + String(gr.text || '').slice(0, 30), callback_data: 'gl:done' }]] } }); } catch (e) {} }
      return { gl: gr.ok };
    }
    if (parts[0] === 'fl') { // [2026-12-09 위하고 7단계 뒤쪽] 신고 승인 카드 [신고]/[보류] — WehagoFile.js
      var fr = typeof bkfile_tgButton_ === 'function' ? bkfile_tgButton_(parts) : { ok: false, text: '신고 승인 길이 없습니다' };
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: String(fr.text || '').slice(0, 190), show_alert: !fr.ok });
      if (fr.ok && !fr.keep && cq.message) { try { tg_api_('editMessageReplyMarkup', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [[{ text: '✔ ' + String(fr.text || '').slice(0, 30), callback_data: 'na' }]] } }); } catch (e) {} }
      return { file: fr.ok };
    }
    if (parts[0] === 'sv') { // [2026-12-03 셀프혁신] 고칠 준비 [반영]/[보류] — SelfInnov.js
      var sr = typeof sv_tgButton_ === 'function' ? sv_tgButton_(parts, cq, chat) : { ok: false, text: '셀프혁신이 없습니다' };
      tg_api_('answerCallbackQuery', { callback_query_id: cq.id, text: sr.text, show_alert: !sr.ok });
      return { innov: sr.ok };
    }
    tg_api_('answerCallbackQuery', { callback_query_id: cq.id });
    return { ignored: true };
  }
  var m = u.message || u.edited_message;
  if (!m || !m.chat) return { ignored: true };
  if (!u.message) { if (tg_isOwner_(m.chat.id, m.from && m.from.id)) tg_send_('고치신 글로는 다시 일하지 않습니다. 새 글로 보내 주세요.', { thread: m.message_thread_id ? String(m.message_thread_id) : '', silent: true }); return { ignored: true, edited: true }; } // [2026-12-31] 글을 고치시면 같은 일을 두 번 하던 것
  if (!tg_isOwner_(m.chat.id, m.from && m.from.id)) return { ignored: true }; // 세무사님 말이 아니면 대답하지 않는다
  var mThread = m.message_thread_id ? String(m.message_thread_id) : '';
  // [5단계] 음성 메시지 — 받아써서 글로(받아쓴 글이 아래 차례를 그대로 탄다)
  var text = String(m.text || m.caption || '');
  var heard = false;
  if (!text && (m.voice || m.audio)) {
    var tr = tg_transcribe_(m.voice || m.audio);
    if (!tr.ok) { tg_send_('🎤 ' + tr.error, { thread: mThread }); return { voice: 'fail' }; }
    text = tr.text; heard = true;
  }
  if (!text) {
    if (m.photo || m.document || m.video) tg_send_('사진과 파일은 이 봇으로 받지 못합니다. 넥스 창에서 올려 주세요.', { thread: mThread });
    return { ignored: true };
  }
  // 민감한 무늬(주민번호·전화번호·계좌·금액)가 든 말은 봇 대화방에서 지운다(계획서 4절 2번). 넥스는 원래 글로 처리하고, 봇이 내보내는 글은 거르개를 거친다.
  if (tg_filter_(text) !== text) {
    tg_api_('deleteMessage', { chat_id: chat, message_id: m.message_id });
    tg_send_('방금 보내신 ' + (heard ? '음성' : '글') + '에 주민번호·전화번호·계좌·금액이 들어 있어 이 대화방에서 지웠습니다. 내용은 넥스가 받아 그대로 처리합니다.', { thread: mThread, silent: true });
  }
  if (heard) tg_send_('🎤 받아쓴 글: ' + text, { thread: mThread, silent: true });
  // [2026-11-30 이음챗] 고객 글 알림에 「답장」으로 쓰신 말은 그 고객 대화방으로 간다(답장이 아닌 말은 아래 평소 차례 — 고객에게 가지 않는다).
  //  나간 뒤 누구에게 갔는지 한 줄 — 넥스에게 한 말이 고객에게 가는 사고를 눈으로 막는다. 고친 글(edited)은 다시 보내지 않는다.
  if (u.message && m.reply_to_message && m.reply_to_message.message_id && typeof eumTgReply_ === 'function') {
    var eu = null; try { eu = eumTgReply_(m.reply_to_message.message_id, text); } catch (e) { eu = { ok: false, error: String(e && e.message || e) }; }
    if (eu) { tg_send_(eu.ok ? '✅ ' + eu.name + ' 님께 보냈습니다' : '⚠ 고객께 보내지 못했습니다: ' + eu.error, { thread: mThread, silent: true }); return { eum: eu.ok ? 'sent' : 'fail' }; }
  }
  // [2026-12-31] 맡긴 일의 결과·여쭘에 「답장」 — 그 팀에 바로 전한다(0원). 봇이 보낸 ❓·✅·업무지시 알림 글만
  if (u.message && m.reply_to_message && m.reply_to_message.from && m.reply_to_message.from.is_bot) {
    var oid = /^(?:❓|✅|업무지시)[^\n]*(지시-\d+)/.exec(String(m.reply_to_message.text || ''));
    if (oid) { var oa = or_answer_(oid[1], text); tg_send_((oa.success ? '✅ ' : '⚠ ') + oa.message, { thread: mThread, silent: true }); return { order: oid[1], ok: !!oa.success }; }
  }
  if (/^\/start\b/.test(text)) { tg_send_('넥스 봇에 이어져 있습니다. 알림이 여기로 오고, 짧은 지시(「도움」으로 목록)와 넥스 질문도 여기서 하실 수 있습니다.', { thread: mThread }); return { start: true }; }
  var cmd = tg_parseCmd_(text);
  if (cmd && (cmd.k === 'work' || cmd.k === 'sys')) return tg_setTopic_(cmd.k, m);
  if (cmd && cmd.k === 'stop') { tg_reply_(tg_stop_(), mThread); return { cmd: 'stop' }; } // tg_runCmd_에 두면 관리 서버 묶음이 일감 코드까지 끌고 간다
  if (cmd) { tg_reply_(tg_runCmd_(cmd), mThread); return { cmd: cmd.k }; }
  return tg_nexAsk_(text, mThread, heard); // [3단계] 명령표에 없는 말은 넥스에게
}
function tg_reply_(r, thread) {
  if (!r) return;
  tg_send_(r.text, { thread: thread, buttons: r.buttons || null });
  if (r.note) tg_convNote_(r.note.caseId, r.note.name, r.note.q, r.text);
}

// ---------- 2단계: 봇에 짧게 시키기(0원) ----------
// 넥스 명령표(설정 › 조직·지침 › 넥스 명령)의 GAS 명령 가운데 서버에서 바로 답할 수 있는 것과 봇 전용 넷(일반·메모·서류 받음·주제).
//  빗금(/)으로 시작하면 늘 명령, 빗금이 없으면 말 전체가 명령 이름이거나(오늘·마감·예약·진행·도움·일반) 「이름 + 내용」(상태·사건·메모)일 때만.
var TG_CMDS_ = [
  { k: 'help', names: ['도움', '명령', '목록', 'help'] },
  { k: 'today', names: ['오늘', 'today'] },
  { k: 'tomorrow', names: ['내일', 'tomorrow'] }, // [2026-12-03 넥스작업의 GAS화 T1] 「내일 일정은?」이 넥스로 가던 것
  { k: 'brief', names: ['브리핑', '아침브리핑', '보고'] }, // [2026-11-30] 아침 브리핑을 지금 기준으로 다시
  { k: 'deadline', names: ['마감', '기한'] },
  { k: 'bookings', names: ['예약'] },
  { k: 'active', names: ['진행', '진행사건'] },
  { k: 'status', names: ['상태', '진행상황'], arg: 1 },
  { k: 'case', names: ['사건'], arg: 1 },
  { k: 'general', names: ['일반', '일반대화'] },
  { k: 'memo', names: ['메모'], arg: 1 },
  { k: 'stop', names: ['그만', '멈춰', '멈춤', '중지', '스톱', 'stop'] }, // [2026-12-31] 봇이 하던 일 멈추기
  { k: 'work', names: ['업무', 'work'] },
  { k: 'sys', names: ['시스템', 'sys'] }
];
function tg_parseCmd_(text) {
  var t = String(text || '').trim(), slash = /^\//.test(t);
  if (slash) t = t.slice(1);
  var mm = /^(\S+)\s*([\s\S]*)$/.exec(t); if (!mm) return null;
  var first = mm[1].replace(/@\w+$/, ''), rest = mm[2].trim();
  // [2026-12-03 넥스작업의 GAS화 T1] 「오늘 일정은?」·「내일 일정 알려줘」처럼 날짜 낱말 + 일정 낱말 + 말끝뿐이면 그 명령(0원) — 11-30 세 말이 넥스로 가 1,115원.
  //  「오늘 강남 상담 어땠어?」처럼 다른 낱말이 섞이면 예전처럼 넥스 질문
  var dayQ = /^(오늘|내일)\s*(의\s*)?(일정|스케줄|예약|할\s*일|뭐)?\s*(은|는|이|가|을|를)?\s*(뭐야|뭐지|뭐|어때|있어|있나|있니|있지|알려\s*(줘|주라|주세요|줄래)|보여\s*(줘|주라|주세요)|말해\s*(줘|주라))?\s*[?？!.~]*$/.exec(t);
  if (!slash && dayQ) return { k: dayQ[1] === '내일' ? 'tomorrow' : 'today', arg: '' };
  for (var i = 0; i < TG_CMDS_.length; i++) {
    var c = TG_CMDS_[i];
    if (c.names.indexOf(first) === -1) continue;
    if (!slash && !c.arg && rest) return null;            // 「오늘 강남 상담 어땠어?」는 명령이 아니라 넥스 질문
    if (!slash && c.arg && !rest && c.k !== 'case') return null;
    return { k: c.k, arg: rest };
  }
  // 「홍길동 양도 서류 받았음」·「서류 받았어 매매계약서」 — 작업일지에 서류 받음 한 줄
  if (/서류\s*(를|을)?\s*받(았|음|아)/.test(t)) return { k: 'doc', arg: t };
  // [2026-12-03 넥스작업의 GAS화 T1] 사건 이름만(「고객N26」·「홍길동 양도」) — 진행 중 사건과 맞으면 그 사건 상태(0원). 낱말 셋까지·물음표 없이,
  //  세목·업무 낱말(양도·증여…)만 있는 말은 사건이 너무 많이 걸려 넥스 질문으로 둔다
  if (!slash && /^[가-힣A-Za-z0-9()_·\s]{2,30}$/.test(t)) {
    var ws = t.split(/\s+/).filter(Boolean);
    if (ws.length <= 3 && ws.some(function (w) { return !/^(양도|증여|상속|신고|자문|세무조사|조사|불복|경정|사건)$/.test(w); })) {
      try { if (tg_findCases_(t).length) return { k: 'status', arg: t }; } catch (e) {}
    }
  }
  return null;
}
function tg_cases_() {
  var r = work_getCases({}); var o = r && r.getContent ? JSON.parse(r.getContent()) : r;
  return ((o && o.cases) || []);
}
function tg_bookings_() {
  var r = booking_getBookings(); var o = r && r.getContent ? JSON.parse(r.getContent()) : r;
  return ((o && o.bookings) || []);
}
function tg_today_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function tg_caseName_(c) { return String(c.사건명 || c.고객명 || ''); }
function tg_caseById_(id) { return tg_cases_().filter(function (c) { return String(c.id) === String(id); })[0] || null; }
// 이름 일부로 진행 중(완료 아닌) 사건 찾기 — 낱말이 모두 사건명·고객명·세목에 들어 있는 것
function tg_findCases_(q) {
  var words = String(q || '').replace(/[_·,]/g, ' ').split(/\s+/).filter(function (w) { return w && !/^(사건|님|의|건)$/.test(w); });
  if (!words.length) return [];
  var 세목 = { 양도: 'transfer', 증여: 'gift', 상속: 'inheritance' };
  return tg_cases_().filter(function (c) {
    if (caseClosed_(c)) return false;
    var hay = [c.사건명, c.고객명, c.업무유형, c.세목].join(' ');
    return words.every(function (w) { return hay.indexOf(w) !== -1 || (세목[w] && c.세목 === 세목[w]); });
  }).slice(0, 8);
}
// [2026-12-03 서버 여는 시간 ㉡] 「지금 사건」 — job 서버·관리 서버가 같이 보도록 작업관리 시트의 숨은 탭 「_봇상태」 A1 한 칸(세무사님 「권장대로」).
//  예전엔 job 서버 속성(TG_CUR_CASE)이라 관리 서버가 못 봤다. 탭이 아직 없으면 옛 속성을 읽고, 처음 쓸 때 탭을 만들고 옛 속성을 지운다.
var TG_CUR_SHEET_ = '_봇상태';
function tg_curSheet_(make) {
  var ss = SpreadsheetApp.openById(WORK_SHEET_ID), sh = ss.getSheetByName(TG_CUR_SHEET_);
  if (!sh && make) {
    sh = ss.insertSheet(TG_CUR_SHEET_);
    sh.getRange('A2').setValue('텔레그램 봇 「지금 사건」 — job 서버·관리 서버가 같이 읽는 칸(A1). 손대지 마세요.');
    try { sh.hideSheet(); } catch (e) {}
  }
  return sh;
}
function tg_cur_() {
  try {
    var sh = tg_curSheet_(false);
    if (!sh) return JSON.parse(tg_props_().getProperty(TG_CUR_PROP_) || 'null');
    var v = String(sh.getRange('A1').getValue() || ''), o = v ? JSON.parse(v) : null;
    // [2026-12-31] 고르신 지 하루가 지나면 풀린다 — 며칠 전에 고른 사건에 새 말씀이 붙던 것. 때가 없는 것(관리 서버가 적은 것)은 처음 본 때부터 센다
    if (o && o.id && !o.at) { o.at = Date.now(); try { sh.getRange('A1').setValue(JSON.stringify(o)); } catch (e) {} }
    return o && Date.now() - o.at > 86400000 ? null : o;
  } catch (e) { return null; }
}
function tg_curSet_(v) {
  tg_curSheet_(true).getRange('A1').setValue(v && v.id ? JSON.stringify({ id: String(v.id), name: String(v.name || ''), at: Date.now() }) : '');
  try { tg_props_().deleteProperty(TG_CUR_PROP_); } catch (e) {} // 관리 서버에서는 속성을 못 지움(괜찮음 — 탭이 생기면 옛 속성은 안 읽힘)
}
// 사건이 필요한 명령 — 이름이 있으면 찾고(하나면 바로, 여럿이면 단추), 없으면 지금 사건
function tg_withCase_(job, q) {
  var cur = tg_cur_();
  if (!q) {
    if (cur && cur.id) { var c0 = tg_caseById_(cur.id); if (c0) return tg_runOnCase_(job, c0); }
    return { text: '어느 사건인지 알려 주세요 — 예: 「사건 홍길동 양도」로 먼저 고르시면 그다음부터는 이름 없이 됩니다.' };
  }
  var list = tg_findCases_(q);
  if (!list.length) return { text: '「' + q + '」에 맞는 진행 중 사건을 찾지 못했습니다.' };
  if (list.length === 1) return tg_runOnCase_(job, list[0]);
  var pk = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  CacheService.getScriptCache().put('tgpk_' + pk, JSON.stringify(job), 3600);
  return { text: '「' + q + '」 사건이 ' + list.length + '개입니다. 고르세요.', buttons: list.map(function (c) { return [{ text: tg_caseName_(c).slice(0, 40), data: 'cs|' + c.id + '|' + pk }]; }) };
}
function tg_runOnCase_(job, c) {
  var name = tg_caseName_(c);
  if (job.k === 'case') {
    tg_curSet_({ id: String(c.id), name: name });
    return { text: '📁 지금 사건: ' + name + ' — 이제 메모·질문이 이 사건으로 갑니다(「일반」이면 풉니다).' };
  }
  if (job.k === 'status') {
    var log = Array.isArray(c.작업일지) ? c.작업일지.map(function (x) { return typeof x === 'string' ? x : [x.date || x.날짜, x.text || x.내용].filter(Boolean).join(' '); }) : String(c.작업일지 || '').split(/\n+/);
    log = log.map(function (s) { return String(s).trim(); }).filter(Boolean).slice(-3);
    return { text: '📁 ' + name + '\n상태 ' + (c.상태 || '-') + (c.법정일 ? ' · 법정일 ' + c.법정일 : '') + (log.length ? '\n최근: ' + log.map(function (s) { return s.slice(0, 60); }).join(' / ') : ''),
      buttons: [[tg_openBtn_(c.id)]], note: { caseId: String(c.id), name: name, q: '상태' } };
  }
  if (job.k === 'memo' || job.k === 'doc') {
    var t = String(job.text || '').trim();
    if (!t) return { text: '적을 내용이 없습니다.' };
    var key = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    CacheService.getScriptCache().put('tgmm_' + key, JSON.stringify({ caseId: String(c.id), name: name, text: t.slice(0, 400) }), 3600);
    return { text: '📝 ' + name + ' 작업일지에 적을까요?\n「' + t.slice(0, 400) + '」', buttons: [[{ text: '적기', data: 'mm|' + key + '|ok' }, { text: '고치기(취소)', data: 'mm|' + key + '|no' }]] };
  }
  return { text: '📁 ' + name };
}
// [2026-12-03 넥스작업의 GAS화 T1] 「오늘」·「내일」 — 그날 일정(구글 달력 + 확정 상담 예약, 겹친 것은 한 번)·법정일, 오늘이면 기한 지남·승인 대기까지(0원).
//  예전 「오늘」은 예약·법정일만 보여 「오늘 일정은?」에 달력 일정이 빠졌고, 「내일」은 명령이 없어 넥스로 갔다
function tg_dayText_(plus) {
  var base = new Date(Date.now() + (plus || 0) * 86400000);
  var day = Utilities.formatDate(base, 'Asia/Seoul', 'yyyy-MM-dd'), next = Utilities.formatDate(new Date(base.getTime() + 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  var word = plus ? '내일' : '오늘', rows = [], warn = [];
  var ev = null; try { ev = toolLookupCalendarEvents(day, next); } catch (e) { ev = { error: String(e && e.message || e) }; }
  if (!ev || ev.error) warn.push('달력을 읽지 못함');
  else (ev.일정 || []).forEach(function (x) {
    var s = String(x.시작 || ''), e = String(x.종료 || '');
    if (!(s.slice(0, 10) <= day && e > day + ' 00:00')) return; // 그날 걸친 일정(종일 일정은 끝이 다음 날 0시)
    var carried = s.slice(0, 10) < day;
    rows.push({ k: x.종일일정 || carried ? '00:00' : s.slice(11, 16), t: '· ' + (x.종일일정 ? '종일' : carried ? '(이어짐)' : s.slice(11, 16)) + ' ' + String(x.제목 || '(제목 없음)').slice(0, 50) });
  });
  var bks = []; try { bks = tg_bookings_(); } catch (e) { warn.push('예약을 읽지 못함'); }
  bks.filter(function (b) { return b.status === '확정' && b.reservedDate === day; }).forEach(function (b) {
    var nm = String(b.name || ''), tm = String(b.reservedTime || '').slice(0, 5);
    if (nm && rows.some(function (r) { return r.t.indexOf(nm) !== -1 && (!tm || r.k === tm); })) return; // 달력에 같은 시각·이름으로 있으면 한 번만
    rows.push({ k: tm || '99:99', t: '· ' + tm + ' 상담 예약 — ' + nm });
  });
  rows.sort(function (a, b) { return a.k.localeCompare(b.k); });
  var cs = []; try { cs = tg_cases_(); } catch (e) { warn.push('사건을 읽지 못함'); }
  var open = cs.filter(function (k) { return !caseClosed_(k) && k.법정일; });
  var due = open.filter(function (k) { return k.법정일 === day; }), over = plus ? [] : open.filter(function (k) { return k.법정일 < day; });
  var waiting = plus ? [] : bks.filter(function (b) { return b.status !== '확정' && b.status !== '거절' && b.status !== '취소'; });
  var text = '📅 ' + word + '(' + day.slice(5) + ') 일정 ' + rows.length + '건' + (rows.length ? '\n' + rows.slice(0, 14).map(function (r) { return r.t; }).join('\n') + (rows.length > 14 ? '\n· … 그 밖 ' + (rows.length - 14) + '건' : '') : '')
    + '\n' + word + ' 법정일 ' + due.length + '건' + (due.length ? ': ' + due.map(tg_caseName_).join(', ') : '')
    + (plus ? '' : '\n기한 지남 ' + over.length + '건' + (over.length ? ': ' + over.slice(0, 5).map(function (k) { return k.법정일.slice(5) + ' ' + tg_caseName_(k); }).join(', ') : ''))
    + (waiting.length ? '\n예약 승인 대기 ' + waiting.length + '건' : '')
    + (warn.length ? '\n⚠ ' + warn.join(' · ') : '');
  return { text: text, note: { caseId: '', name: '', q: word } };
}
function tg_runCmd_(cmd) {
  var today = tg_today_();
  if (cmd.k === 'help') {
    var cur = tg_cur_();
    return { text: '넥스 봇에서 쓰는 말' + (cur && cur.name ? ' (지금 사건: ' + cur.name + ')' : '') + '\n'
      + '· 브리핑 — 밤 점검·오늘 할 일·오늘 일정·마감 한꺼번에(매일 아침 6시에 저절로 옴)\n· 오늘 — 오늘 일정(달력·상담 예약)·법정일·기한 지난 것(「오늘 일정은?」도 됨)\n· 내일 — 내일 일정·법정일(「내일 일정은?」도 됨)\n· 마감 — 14일 안 마감·기한 지남\n· 예약 — 승인 대기·앞으로 확정\n· 진행 — 진행 중 사건\n'
      + '· 상태 홍길동 — 그 사건 상태·최근 작업(사건 이름만 「홍길동」도 됨)\n· 사건 홍길동 양도 — 지금 사건으로(그다음부터 이름 없이)\n· 일반 — 지금 사건 풀기\n'
      + '· 메모 오늘 통화함 — 지금 사건 작업일지에(적기 전에 여쭘)\n· 홍길동 서류 받았음 — 작업일지에 서류 받음 한 줄\n'
      + '· 그 밖의 말 — 넥스에게 맡기고 끝나면 여기로 답(넥스 호출만큼 비용)\n· 그만 — 넥스가 하던 일 멈추기\n· 맡긴 일의 결과나 여쭘에 「답장」 — 그 팀이 이어서 함\n· 음성 메시지도 받아써서 같은 차례로\n'
      + '· 글 아래 [넥스에서 열기] — 텔레그램 안에서 비밀번호 없이 그 사건 화면(1:1 대화방. 그룹은 브라우저로)' };
  }
  if (cmd.k === 'general') { tg_curSet_(null); return { text: '💬 지금 사건을 풀었습니다 — 질문은 넥스 일반 대화로 갑니다.' }; }
  if (cmd.k === 'case') return tg_withCase_({ k: 'case' }, cmd.arg);
  if (cmd.k === 'status') return tg_withCase_({ k: 'status' }, cmd.arg);
  if (cmd.k === 'memo') return tg_withCase_({ k: 'memo', text: cmd.arg }, '');
  if (cmd.k === 'doc') {
    var before = cmd.arg.split(/서류/)[0].trim(), list = before ? tg_findCases_(before) : [];
    var what = cmd.arg.replace(/^.*?서류\s*(를|을)?\s*받(았|음|아)\S*\s*/, '').trim();
    var job = { k: 'doc', text: '서류 받음' + (what ? ': ' + what : '') + ' (' + cmd.arg + ')' };
    return list.length ? tg_withCase_(job, before) : tg_withCase_(job, '');
  }
  if (cmd.k === 'brief') { // [2026-11-30] 아침 브리핑(밤 점검·오늘 할 일·오늘 일정·마감)을 지금 기준으로 — 알림 묶음은 꺼내지 않고 보기만
    var bf = brfBuild_({ take: false });
    return { text: bf.text, buttons: [[tg_openBtn_('')]], note: { caseId: '', name: '', q: '브리핑' } };
  }
  if (cmd.k === 'today' || cmd.k === 'tomorrow') return tg_dayText_(cmd.k === 'tomorrow' ? 1 : 0);
  if (cmd.k === 'deadline' || cmd.k === 'active') {
    var all = tg_cases_().filter(function (c) { return !caseClosed_(c); });
    if (cmd.k === 'active') {
      var act = all.filter(function (c) { return c.상태 === '진행'; }).sort(function (a, b) { return String(a.법정일 || '9').localeCompare(String(b.법정일 || '9')); });
      return { text: '진행 중 ' + act.length + '건\n' + act.slice(0, 12).map(function (c) { return '· ' + tg_caseName_(c) + (c.법정일 ? ' (' + c.법정일.slice(5) + ')' : ''); }).join('\n'), note: { caseId: '', name: '', q: '진행' } };
    }
    var lim = Utilities.formatDate(new Date(Date.now() + 14 * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
    var due = all.filter(function (c) { return c.법정일 && c.법정일 <= lim; }).sort(function (a, b) { return String(a.법정일).localeCompare(String(b.법정일)); });
    return { text: '⏰ 14일 안 마감·기한 지남 ' + due.length + '건\n' + due.slice(0, 12).map(function (c) { return (c.법정일 < today ? '⚠ ' : '· ') + c.법정일.slice(5) + ' ' + tg_caseName_(c); }).join('\n'), note: { caseId: '', name: '', q: '마감' } };
  }
  if (cmd.k === 'bookings') {
    var b2 = tg_bookings_();
    var wt = b2.filter(function (b) { return b.status !== '확정' && b.status !== '거절' && b.status !== '취소'; });
    var up = b2.filter(function (b) { return b.status === '확정' && b.reservedDate >= today; }).sort(function (a, b) { return String(a.reservedDate + a.reservedTime).localeCompare(String(b.reservedDate + b.reservedTime)); });
    return { text: '예약 승인 대기 ' + wt.length + '건' + (wt.length ? '\n' + wt.slice(0, 6).map(function (b) { return '· ' + b.name + ' ' + String(b.reservedDate || '').slice(5) + ' ' + (b.reservedTime || ''); }).join('\n') : '')
      + '\n앞으로 확정 ' + up.length + '건' + (up.length ? '\n' + up.slice(0, 8).map(function (b) { return '· ' + String(b.reservedDate).slice(5) + ' ' + b.reservedTime + ' ' + b.name; }).join('\n') : ''),
      buttons: wt.length ? [[tg_openBtn_('', 'booking', '넥스에서 승인하기')]] : null, note: { caseId: '', name: '', q: '예약' } };
  }
  return null;
}
// 봇에서 한 말·답을 넥스 대화에도 — 사건이면 그 사건 대화, 아니면 일반 대화(넥스는 하나). 뒤 일 저장(bg)이라 화면 저장과 합쳐진다.
function tg_convIdFor_(caseId, caseName) {
  var list = ai_convReadIndex_(ai_convFolder_()).list.filter(function (e) { return String(e.caseId || '') === String(caseId || '') && !e.archived; });
  list.sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
  if (list.length) return list[0].id;
  var s = ai_convSave({ bg: true, conversation: { caseId: caseId || '', caseName: caseName || '', title: caseId ? (caseName || '사건 대화') : '일반 대화', messages: [] } });
  return s && s.id || '';
}
function tg_convNote_(caseId, caseName, q, a) {
  try {
    var id = tg_convIdFor_(caseId, caseName); if (!id) return;
    var ld = ai_convLoad({ id: id }), conv = ld && ld.conversation; if (!conv) return;
    var msgs = (conv.messages || []).concat([{ role: 'user', content: String(q), via: 'telegram' }, { role: 'assistant', content: '[⚡바로 처리 · 텔레그램] ' + String(a), via: 'telegram' }]);
    ai_convSave({ bg: true, conversation: Object.assign({}, conv, { messages: msgs, baseUpdatedAt: '' }) });
  } catch (e) { tg_failLog_('넥스 대화에 남기기', e && e.message || e); }
}

// ---------- 3단계: 넥스에게 맡기기 ----------
// 봇에서 일하는 넥스에게 주는 가림 규칙(Code.js 지시문 ③) — 세무사님이 물으신 답은 금액이 보인다
function tg_maskRule_(body) {
  return body.tg && !body.tg.auto ? '\n③ 고객 주민번호·전화번호·계좌번호는 텔레그램 글에서 지워진다. 금액은 그대로 보인다.'
    : '\n③ 고객 주민번호·전화번호·계좌번호·금액은 텔레그램 글에서 지워진다 — 금액은 "약 3억"처럼 어림으로 말하고 정확한 값은 파일에.';
}
// 명령표에 없는 말 → 넥스 일감(11-27 「끊겨도 이어 가기」의 서버 일감)으로 맡기고 곧바로 「받았습니다」. 텔레그램이 기다리지 않게
//  일감은 여기서 만들기만 하고, 1초 뒤 도는 예약 실행(tgJobKick)이 돌린다(못 걸면 1분 틱이 이어 감). 끝나면 tg_jobDone_이 봇으로 답한다.
// [2026-12-31] 대화의 지난 말씀 여덟 개와 이번 말씀 — 넥스에게 보낼 글
function tg_hist_(convId, text) {
  var hist = [];
  if (convId) {
    try {
      var conv = (ai_convLoad({ id: convId }) || {}).conversation;
      hist = ((conv && conv.messages) || []).filter(function (x) { return x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string' && x.content.trim(); }).slice(-8)
        .map(function (x) { return { role: x.role, content: x.content.slice(0, 4000) }; });
      while (hist.length && hist[0].role !== 'user') hist.shift();
      // 연속된 같은 역할은 하나로(넥스 입력 규칙)
      hist = hist.reduce(function (acc, x) { if (acc.length && acc[acc.length - 1].role === x.role) acc[acc.length - 1].content += '\n' + x.content; else acc.push(x); return acc; }, []);
      if (hist.length && hist[hist.length - 1].role === 'user') hist.pop();
    } catch (e) { hist = []; }
  }
  return hist.concat([{ role: 'user', content: text }]);
}
// [2026-12-31] 같은 대화의 앞 말씀을 아직 하는 중이면 기다린다(두 일이 같은 장부를 함께 고치지 않게). 차례가 오면 앞 답까지 실어 시작한다
function tg_waitPrev_(id) {
  var j = nxJob_load_(id); if (!j || j.status !== 'run' || j.round || !j.base || !j.base.tg || j.base.tg.auto || !j.convId) return false;
  var c = CacheService.getScriptCache(), busy = tg_jobs_().some(function (x) { if (x === id) return false; var o = nxJob_load_(x); return !!o && o.status === 'run' && o.convId === j.convId && (o.createdMs || 0) < (j.createdMs || 0) && Date.now() - (o.createdMs || 0) < 2 * 3600000; });
  if (busy) { c.put('tgw_' + id, '1', 21600); return true; }
  if (c.get('tgw_' + id)) { c.remove('tgw_' + id); withLockStrict_(10000, function () { var k = nxJob_load_(id); if (k && k.status === 'run' && !k.round && !(k.lease && k.lease.until > Date.now())) { k.messages = tg_hist_(k.convId, k.q); if (k.n0) k.n0 = k.messages.length; nxJob_save_(k); } }); }
  return false;
}
function tg_stop_() {
  var on = tg_jobs_().map(function (id) { return nxJob_load_(id); }).filter(function (j) { return j && j.status === 'run' && j.base && j.base.tg && !j.base.tg.auto; });
  if (!on.length) return { text: '지금 봇에서 시키신 일 가운데 하는 중인 것이 없습니다.' };
  on.forEach(function (j) { nxJob_stop_(j.id, 'voice'); tg_ackDrop_(j.id); });
  return { text: '멈췄습니다 — ' + on.map(function (j) { return '「' + String(j.q || '').slice(0, 30) + '」'; }).join(', ') };
}
function tg_nexAsk_(text, thread, heard) {
  var cur = tg_cur_(), caseId = cur && cur.id ? String(cur.id) : '', caseName = cur && cur.name ? String(cur.name) : '', named = '';
  // [2026-12-31] 「지금 사건」은 풀 때까지 남는다 — 말씀에 다른 고객 이름이 있으면 이번 말씀만 그 사건으로(여럿이면 사건 없이 넥스가 가림). 예전에는 며칠 전에 고른 사건에 붙었다
  try {
    var hit = glCasesNamed_(tg_cases_(), text);
    if (hit.length && !hit.some(function (c) { return String(c.id) === caseId; })) { caseId = hit.length === 1 ? String(hit[0].id) : ''; caseName = caseId ? tg_caseName_(hit[0]) : ''; named = caseName; }
  } catch (e) { console.error('텔레그램 — 말씀 속 고객 이름을 찾지 못함: ' + (e && e.message || e)); }
  var convId = '';
  try { convId = tg_convIdFor_(caseId, caseName); } catch (e) { convId = ''; }
  var id = 'tg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  var body = { jobId: id, convId: convId, q: text, kind: 'telegram', messages: tg_hist_(convId, text), desk: true, maxRounds: caseId ? 80 : undefined, // [2026-12-31] 사건 일은 사건 넥스창과 같은 단계까지, 사건 없는 말씀은 총괄실장이 먼저
    context: { telegram: true, aiPanel: 'telegram', currentView: '텔레그램 봇', linkedCase: caseId ? { id: caseId, name: caseName } : null },
    tg: { thread: thread || '', heard: !!heard, named: named } };
  var made = nxJob_create_(body);
  if (made && made.error) { tg_send_('⚠ 넥스에게 맡기지 못했습니다: ' + made.error, { thread: thread }); return { nex: 'fail' }; }
  if (made && made.done) { nxJob_end_(nxJob_load_(id)); return { nex: id, zero: true }; } // GAS가 바로 맡기거나 답함(0원)
  tg_jobsAdd_(id);
  // [2026-12-17 봇 글 줄이기 ⑪] 「받았습니다」는 곧 답이 오면 겹친다 — 1분 넘게 걸릴 때만 1분 틱(tg_ackTick_)이 보낸다
  tg_ackAdd_({ id: id, at: Date.now(), thread: thread || '', name: caseName });
  tg_kickSoon_();
  return { nex: id };
}
function tg_ackq_() { try { return JSON.parse(tg_props_().getProperty(TG_ACKQ_PROP_) || '[]'); } catch (e) { return []; } }
function tg_ackAdd_(x) { try { withLockStrict_(5000, function () { var a = tg_ackq_().filter(function (y) { return y.id !== x.id; }); a.push(x); tg_props_().setProperty(TG_ACKQ_PROP_, JSON.stringify(a.slice(-20))); }); } catch (e) {} }
function tg_ackDrop_(id) { try { withLockStrict_(5000, function () { tg_props_().setProperty(TG_ACKQ_PROP_, JSON.stringify(tg_ackq_().filter(function (y) { return y.id !== id; }))); }); } catch (e) {} }
// 1분 틱 — 맡긴 지 1분이 지났는데 아직 일하는 중이면 「받았습니다」 한 번(끝났으면 보내지 않고 지움)
function tg_ackTick_() {
  var a = tg_ackq_(); if (!a.length) return 0;
  var now = Date.now(), sent = 0;
  a.forEach(function (x) {
    if (now - Number(x.at || 0) < TG_ACK_AFTER_MS_) return;
    var job = null; try { job = typeof nxJob_load_ === 'function' ? nxJob_load_(x.id) : null; } catch (e) { job = null; }
    if (job && job.status === 'run' && !job.tgSent) { tg_send_('🤖 받았습니다' + (x.name ? ' (' + x.name + ')' : ' (일반 대화)') + ' — 넥스가 처리하고 있습니다. 끝나면 여기로 답합니다.', { thread: x.thread, silent: true }); sent++; }
    tg_ackDrop_(x.id);
  });
  return sent;
}
function tg_jobs_() { try { return JSON.parse(tg_props_().getProperty(TG_JOBS_PROP_) || '[]'); } catch (e) { return []; } }
function tg_jobsAdd_(id) { try { withLockStrict_(5000, function () { var a = tg_jobs_(); a.push(id); tg_props_().setProperty(TG_JOBS_PROP_, JSON.stringify(a.slice(-20))); }); } catch (e) {} }
function tg_jobsDrop_(id) { try { withLockStrict_(5000, function () { tg_props_().setProperty(TG_JOBS_PROP_, JSON.stringify(tg_jobs_().filter(function (x) { return x !== id; }))); }); } catch (e) {} }
function tg_kickSoon_() {
  try {
    soonTrigger_('tgJobKick', 1000); // [2026.12.24] 「사용 중지됨」으로 남은 예약은 지우고 다시 겁니다(BgQueue.js)
  } catch (e) { console.log('텔레그램 넥스 일감 바로 돌리기 못 걸음(1분 틱이 이어 감): ' + (e && e.message)); }
}
// 트리거가 부르는 이름(끝에 _ 없음) — 봇이 맡긴 일감을 돌린다. 못 끝낸 것은 1분 틱(nxJob_tick_)이 이어 간다.
function tgJobKickBody_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tgJobKick') { try { ScriptApp.deleteTrigger(t); } catch (e) {} } });
  var t0 = Date.now();
  tg_jobs_().forEach(function (id) {
    var left = 300000 - (Date.now() - t0); if (left < 40000) return;
    try { var s = nxJob_run_(id, 'tg', left - 30000); if (!s || s.missing || s.status !== 'run') tg_jobsDrop_(id); } catch (e) { tg_failLog_('넥스 일감 돌리기', e && e.message || e); }
  });
}
// 넥스 일감이 끝나면(NexJob.js nxJob_run_ 끝에서) — 봇이 맡긴 것이면 봇으로 답. job.tgSent로 한 번만.
function tg_jobDone_(job) {
  if (!job || !job.base || !job.base.tg || job.tgSent || job.status === 'run') return;
  job.tgSent = true;
  var th = job.base.tg.thread || '';
  // [2026-12-02 저절로 이어 하기(NexFollow.js)] 세무사님이 봇으로 물으신 것이 아니라 새 서류가 들어와 넥스가 검토를 이은 것 — 머리에 무슨 사건·무슨 서류인지 적어 업무 주제로 보고한다
  var auto = !!job.base.tg.auto;
  tg_ackDrop_(job.id); // 답이 왔으니 미뤄 둔 「받았습니다」는 보내지 않는다
  if (auto) {
    // [2026-12-23 넥스 봇 글 재검토] 자세한 보고는 넥스 대화에 남고, 텔레그램에는 넥스가 따로 쓴 「알림:」 한 줄만(NexFollow.js nfTakeAlert_).
    //  「그대로」(바뀐 것도 여쭐 것도 없음)는 보내지 않는다. 밤 10시~아침 8시에 끝난 것은 소리 없이 보내고 아침 브리핑에 건수 한 줄.
    //  세무사님이 직접 멈추신 것은 알리지 않는다.
    var okA = job.status === 'done';
    if (!okA && /멈추셨습니다/.test(String(job.error || ''))) { tg_jobsDrop_(job.id); return; }
    var al = okA ? (job.alert || nfTakeAlert_(job)) : { k: '멈춤', t: '넥스가 일하다 멈췄습니다. 넥스에서 「이어서」로 이어 가실 수 있습니다.' };
    var night = tg_quiet_();
    if (night) tg_nightNote_(al.k);
    if (al.k !== '그대로') tg_send_(tg_autoHead_(job.base.tg.head) + ' — ' + al.k + '\n' + al.t, { topic: 'work', silent: night, alert: true, buttons: [[tg_openBtn_(job.caseId || '')]] });
    tg_jobsDrop_(job.id);
    return;
  }
  if (job.status === 'stopped') { tg_jobsDrop_(job.id); tg_append_(job); tg_kickMore_(); return; } // 세무사님이 멈추신 것 — 「멈췄습니다」는 이미 답함
  var lcT = job.base.context && job.base.context.linkedCase, nmT = (lcT && lcT.name) || job.base.tg.named || ''; // 답마다 어느 사건인지 보인다
  if (job.status === 'done') {
    var reply = String(job.reply || '').replace(/\n{3,}/g, '\n\n').trim();
    if (reply.length > 1500) reply = reply.slice(0, 1500) + ' …(넥스 화면에서 이어 보기)';
    var screenOnly = (job.actions || []).filter(function (a) { return a && /^(edit_document|diagram_mermaid|navigate_to|open_view|confirm_action|preview_reload)$/.test(a.type); }).length;
    tg_send_('🤖 ' + (nmT ? '(' + nmT + ') ' : '') + reply + (screenOnly ? '\n\n(화면에서 할 일 ' + screenOnly + '건은 넥스 화면에서 다시 시켜 주세요)' : ''), { thread: th, money: true, buttons: [[tg_openBtn_(job.caseId || '')]] });
  } else {
    tg_send_('⚠ 넥스가 일하다 멈췄습니다: ' + String(job.error || job.status).slice(0, 200) + ' — 넥스 화면에서 「이어서」로 이어 가실 수 있습니다.', { thread: th });
  }
  tg_jobsDrop_(job.id); tg_append_(job); tg_kickMore_();
}
// [2026-12-31] 봇의 답을 대화에 바로 — 1분을 기다리면 곧바로 하신 「응」에 앞말이 실리지 않았다. 못 넣으면 1분 점검이 넣는다. 저장은 부른 쪽(nxJob_end_)이
function tg_append_(job) { try { if (!job.appended) nxJob_appendToConv_(job); } catch (e) { console.error('봇 답을 대화에 바로 못 넣음(1분 점검이 넣음): ' + (e && e.message || e)); } }
function tg_kickMore_() { if (tg_jobs_().length) tg_kickSoon_(); }
// 화면에서 맡긴 넥스 일이 끝났는데 화면이 받아 가지 못해 대화에 넣었을 때(NexJob.js 1분 틱) — 봇으로 알린다
// 저절로 이어 하기 머리 — 📎는 고객 서류 도착(이음챗)에만 쓴다. 넥스가 한 일은 🤖로(12-17 「고객글과 넥스글을 직관적으로 구분」)
function tg_autoHead_(h) { return '🤖 ' + String(h || '저절로 이어 하기').replace(/^\s*(📎|💬|🤖)\s*/, ''); }
// 넥스 답이 「관련 없음」으로 끝난 것인가(NexFollow 지시 ② 「관련 없음 — 까닭 한 줄」)
function tg_unrelated_(reply) { var s = String(reply || ''); return /^\s*(🤖\s*)?(관련\s*없음|무관합니다|무관\s*[—\-:])/.test(s) || /^[^\n]{0,40}관련\s*없음\s*[—\-:]/.test(s); }
// 밤사이(밤 10시~아침 8시) 넥스가 저절로 한 일 — 어제 브리핑(아침 6시) 뒤로 적힌 것. 6~8시에 한 일은 다음 날 브리핑에 실린다. 아침 브리핑 한 줄 「밤사이 넥스가 한 일 n건」
var TG_NIGHT_PROP_ = 'TG_NIGHT_DONE';
function tg_nightList_() { try { return JSON.parse(tg_props_().getProperty(TG_NIGHT_PROP_) || '[]'); } catch (e) { return []; } }
function tg_nightNote_(k) { try { withLockStrict_(5000, function () { tg_props_().setProperty(TG_NIGHT_PROP_, JSON.stringify(tg_nightList_().concat([{ at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss').slice(0, 16), k: k }]).slice(-40))); }); } catch (e) {} }
function tg_nightBrief_(yest) {
  var a = tg_nightList_().filter(function (x) { return x && String(x.at) >= yest + BRF_SINCE_; }); if (!a.length) return '';
  var by = {}; a.forEach(function (x) { by[x.k] = (by[x.k] || 0) + 1; });
  return '밤사이 넥스가 한 일 ' + a.length + '건(' + Object.keys(by).map(function (k) { return k + ' ' + by[k]; }).join(' · ') + ')';
}
function tg_jobUnseen_(job) {
  if (!job || (job.base && job.base.tg) || !tg_ready_()) return;
  if (job.kind === 'order') return; // [2026-12-25 업무지시] 「오늘」 카드와 아침 브리핑이 알림
  if (job.status !== 'done' && /멈추셨습니다/.test(String(job.error || ''))) return; // [2026-12-17] 세무사님이 직접 멈추신 것은 알리지 않는다
  var head = String(job.status === 'done' ? (job.reply || '') : ('멈춤 — ' + (job.error || job.status))).split('\n').filter(Boolean)[0] || '';
  tg_send_('🤖 넥스 일이 끝났습니다 — ' + String(job.q || '').slice(0, 40) + '\n' + head.slice(0, 160), { topic: 'work', alert: true, buttons: [[tg_openBtn_(job.caseId || '')]] });
}

// ---------- 4단계: 그룹 주제(업무·시스템) ----------
function tg_setTopic_(k, m) {
  var p = tg_props_(), thread = m.message_thread_id ? String(m.message_thread_id) : '';
  if (!/^-/.test(String(m.chat.id))) { tg_send_('주제 나누기는 그룹에서 합니다 — 세무사님과 봇만 든 그룹을 만들고 주제를 켠 뒤, 그 그룹에서 「대화방 잇기」를 다시 누르세요.'); return { topic: 'private' }; }
  if (!thread) { tg_send_('주제(토픽) 안에서 써 주세요 — 「업무」 주제에서 /work, 「시스템」 주제에서 /sys.'); return { topic: 'none' }; }
  p.setProperty(k === 'sys' ? TG_TOPIC_SYS_PROP_ : TG_TOPIC_WORK_PROP_, thread);
  tg_send_(k === 'sys' ? '⚙ 이 주제를 「시스템」으로 정했습니다 — 넥스 긴급 신고·문자 실패·밤 감시 경고가 소리 없이 여기로 옵니다.' : '📌 이 주제를 「업무」로 정했습니다 — 급한 알림·아침 9시 알림·상담신청·예약·넥스 답이 여기로 옵니다.', { thread: thread });
  return { topic: k };
}
// 시스템 알림 — 시스템 주제가 있으면 거기로, 없으면 같은 대화방에 소리 없이
function tg_sys_(text) { try { if (tg_ready_()) tg_send_('⚙ ' + text, { topic: 'sys', silent: true }); } catch (e) {} }

// ---------- 5단계: 음성 메시지 받아쓰기 ----------
// 상담 녹음과 같은 받아쓰기(제미니). 무료 등급 키면 고객 자료를 보내지 않는 같은 잠금(geminiClientDataAllowed_)을 따른다.
function tg_transcribe_(v) {
  if (!v || !v.file_id) return { ok: false, error: '음성 파일이 없습니다.' };
  if (v.file_size && v.file_size > 19 * 1024 * 1024) return { ok: false, error: '음성이 너무 깁니다(20MB 넘음) — 나눠 보내 주세요.' };
  if (typeof geminiClientDataAllowed_ === 'function' && !geminiClientDataAllowed_()) return { ok: false, error: '받아쓰기(제미니) 키가 무료 등급이라 음성을 보내지 않습니다 — 워치·키보드 받아쓰기로 글로 보내 주세요.' };
  var key = tg_props_().getProperty('GEMINI_API_KEY'); if (!key) return { ok: false, error: '받아쓰기 열쇠(GEMINI_API_KEY)가 없습니다.' };
  var f = tg_api_('getFile', { file_id: v.file_id }); if (!f.ok || !f.result || !f.result.file_path) return { ok: false, error: '음성 파일을 받지 못했습니다: ' + (f.error || '') };
  var blob;
  try {
    var res = UrlFetchApp.fetch('https://api.telegram.org/file/bot' + tg_props_().getProperty(TG_TOKEN_PROP_) + '/' + f.result.file_path, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return { ok: false, error: '음성 파일을 받지 못했습니다(응답 ' + res.getResponseCode() + ')' };
    blob = res.getBlob();
  } catch (e) { return { ok: false, error: '음성 파일을 받지 못했습니다: ' + tg_scrub_(e && e.message || e) }; }
  var mime = String(v.mime_type || 'audio/ogg');
  var prompt = '세무사가 텔레그램으로 남긴 짧은 음성 지시다. 한국어로 들린 그대로 받아써라. 이름·지번·금액·날짜는 들린 그대로 정확히, 잘 안 들리면 [불명확]. 요약·설명 없이 받아쓴 글만.';
  try {
    var out = consult_gemini_([{ inline_data: { mime_type: mime, data: Utilities.base64Encode(blob.getBytes()) } }, { text: prompt }], key, 2000);
    try { ai_logPaid_({ entry: { kind: 'tg_voice', model: CONSULT_MODEL_, usd: out.usd || 0, q: '텔레그램 음성 받아쓰기 ' + (v.duration || '') + '초' } }); } catch (e) {}
    var text = String(out.text || '').trim();
    return text ? { ok: true, text: text } : { ok: false, error: '받아쓴 글이 비었습니다 — 다시 말씀해 주세요.' };
  } catch (e) { return { ok: false, error: '받아쓰기 실패: ' + String(e && e.message || e).slice(0, 160) }; }
}

// ---------- 설정 화면(설정 › 연결·열쇠 › 텔레그램 알림 봇) ----------
function tg_execUrl_(at) { return 'https://script.google.com/macros/s/' + (at === 'light' ? TG_LIGHT_ID_ : GH_DEPLOY_ID_) + '/exec'; }
function tg_hookUrl_(secret, at) { return tg_execUrl_(at) + '?tg=' + encodeURIComponent(secret); }
// [2026-12-03 서버 여는 시간 ㉠] 관리 서버에 봇 설정(열쇠·비밀 표·대화방·주제 번호)을 넣는다. clear면 지운다.
//  관리 서버는 job 서버 속성을 못 보므로 이 서버가 보내 주되, 아무나 넣지 못하게 일회용 표를 거울 파일(_속성거울.json — 세무사님 드라이브)에
//  잠깐 적고 같은 표를 함께 보낸다(관리 서버 Light.js light_tgCfg_가 거울의 표와 맞대 봄, 3분). 보낸 뒤 표는 지운다 — 열쇠는 거울 파일에 안 남는다.
function tg_lightPush_(clear) {
  var p = tg_props_(), nonce = Utilities.getUuid().replace(/-/g, '');
  try {
    p.setProperty(TG_NONCE_PROP_, nonce + '|' + Date.now());
    nxPropsMirrorWrite_();
    var cfg = {};
    if (!clear) [TG_TOKEN_PROP_, TG_SECRET_PROP_, TG_CHAT_PROP_, TG_OWNER_PROP_, TG_TOPIC_WORK_PROP_, TG_TOPIC_SYS_PROP_].forEach(function (k) { var v = p.getProperty(k); if (v) cfg[k] = v; });
    var res = UrlFetchApp.fetch(tg_execUrl_('light'), { method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, payload: JSON.stringify({ __tgCfg: cfg, nonce: nonce }) });
    var j = null; try { j = JSON.parse(res.getContentText()); } catch (e) { j = null; }
    return j && j.ok ? { ok: true } : { ok: false, error: tg_scrub_((j && j.error) || ('관리 서버 응답 ' + res.getResponseCode())).slice(0, 160) };
  } catch (e) {
    return { ok: false, error: tg_scrub_(e && e.message || e).slice(0, 160) };
  } finally {
    try { p.deleteProperty(TG_NONCE_PROP_); nxPropsMirrorWrite_(); } catch (e) {}
  }
}
// 관리 서버가 마지막으로 짧은 명령에 답한 때·걸린 시간(관리 서버 캐시 — 비밀값 없음). 설정 칸에서 「빨라졌나」를 보는 용도.
function tg_lightLast_() {
  try {
    var res = UrlFetchApp.fetch(tg_execUrl_('light'), { method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, payload: JSON.stringify({ __tgStat: 1 }) });
    var j = JSON.parse(res.getContentText()); return j && j.ok ? j : null;
  } catch (e) { return null; }
}
function tg_status_() {
  var p = tg_props_(), token = p.getProperty(TG_TOKEN_PROP_), chatId = String(p.getProperty(TG_CHAT_PROP_) || ''), cur = tg_cur_();
  var out = { success: true, token: !!token, chat: !!chatId, pending: tg_pending_().length, lastButton: p.getProperty('TG_LAST_BUTTON') || '',
    group: /^-/.test(chatId), topicWork: !!p.getProperty(TG_TOPIC_WORK_PROP_), topicSys: !!p.getProperty(TG_TOPIC_SYS_PROP_), curCase: cur && cur.name ? cur.name : '', jobs: tg_jobs_().length,
    voice: typeof geminiClientDataAllowed_ === 'function' ? geminiClientDataAllowed_() : false };
  var menuWas = String(p.getProperty(TG_MENU_PROP_) || '');
  out.menu = menuWas && menuWas === chatId ? 'on' : /^fail:/.test(menuWas) ? 'fail' : ''; // 늘 떠 있는 「넥스 열기」 단추
  try { out.eum = tge_status_(); } catch (e) { out.eum = { error: String(e && e.message || e) }; } // [2026-12-17] 이음챗 봇
  if (!token) return out;
  var me = tg_api_('getMe', {});
  out.botOk = me.ok; out.bot = me.ok ? ('@' + me.result.username) : ''; out.botError = me.ok ? '' : me.error;
  if (me.ok) {
    var w = tg_api_('getWebhookInfo', {});
    if (w.ok) {
      var url = String(w.result.url || ''), sec = p.getProperty(TG_SECRET_PROP_);
      out.hookAt = sec && url === tg_hookUrl_(sec, 'light') ? 'light' : sec && url === tg_hookUrl_(sec, 'job') ? 'job' : '';
      out.hook = !!out.hookAt;
      if (out.hookAt === 'light') { var ll = tg_lightLast_(); if (ll && ll.last) out.lightLast = ll.last; }
      out.hookPending = w.result.pending_update_count || 0;
      out.hookError = w.result.last_error_message ? (tg_scrub_(w.result.last_error_message) + (w.result.last_error_date ? ' (' + Utilities.formatDate(new Date(w.result.last_error_date * 1000), 'Asia/Seoul', 'MM-dd HH:mm') + ')' : '')) : '';
    }
  }
  return out;
}
// 대화방 잇기 — 세무사님이 봇에게 「시작」을 누르신 뒤. 받는 길을 잠깐 풀고 최근 말에서 대화방 번호를 찾아 적은 뒤 받는 길을 다시 건다.
function tg_connect_() {
  var p = tg_props_();
  if (!p.getProperty(TG_TOKEN_PROP_)) return { success: false, message: '봇 열쇠를 먼저 넣으세요.' };
  var me = tg_api_('getMe', {}); if (!me.ok) return { success: false, message: '봇 열쇠가 맞지 않습니다: ' + me.error };
  tg_api_('deleteWebhook', { drop_pending_updates: false });
  var up = tg_api_('getUpdates', { limit: 50, timeout: 0 });
  if (!up.ok) return { success: false, message: '최근 말을 읽지 못했습니다: ' + up.error };
  // [4단계] 1:1 대화방 또는 세무사님과 봇만 든 그룹 — 가장 최근에 세무사님이 말한 곳으로. 이미 세무사님 번호를 알면 그분 말만 본다.
  var oldChat = String(p.getProperty(TG_CHAT_PROP_) || ''), known = String(p.getProperty(TG_OWNER_PROP_) || (/^\d+$/.test(oldChat) ? oldChat : ''));
  var found = null, foundFrom = '';
  (up.result || []).forEach(function (u) {
    var m = u.message || u.edited_message;
    if (!m || !m.chat || !/^(private|group|supergroup)$/.test(m.chat.type)) return;
    var fromId = String(m.from && m.from.id || '');
    if (known && fromId !== known) return;
    found = m.chat; foundFrom = fromId;
  });
  if (!found) { tg_setHook_(); return { success: false, message: '봇에게 온 말을 찾지 못했습니다. 텔레그램에서 ' + '@' + me.result.username + ' 대화방(또는 봇을 넣은 그룹)을 열고 「시작」(또는 아무 말)을 보낸 뒤 다시 누르세요.' }; }
  p.setProperty(TG_CHAT_PROP_, String(found.id));
  if (foundFrom) p.setProperty(TG_OWNER_PROP_, foundFrom);
  if (String(found.id) !== oldChat) { p.deleteProperty(TG_TOPIC_WORK_PROP_); p.deleteProperty(TG_TOPIC_SYS_PROP_); } // 대화방이 바뀌면 주제 번호는 새로
  var h = tg_setHook_();
  var group = found.type !== 'private';
  tg_send_('넥스 봇에 이어졌습니다. 급한 알림·아침 6시 브리핑·상담신청·예약 확정이 문자 대신 여기로 오고, 「도움」으로 시킬 수 있는 말을 보실 수 있습니다.'
    + (group ? '\n그룹 주제를 쓰시려면 「업무」 주제에서 /work, 「시스템」 주제에서 /sys를 한 번씩 보내 주세요(봇이 그룹 관리자여야 일반 말도 받습니다).' : ''));
  return { success: true, message: (group ? '그룹(' + (found.title || '') + ')' : '대화방(' + (found.first_name || '') + ')') + '을 이었습니다.' + (h.ok ? '' : ' 받는 길 걸기 실패: ' + h.error) };
}
// at: 'job'이면 job 서버로, 아니면 관리 서버로(관리 서버에 설정을 못 넣으면 job 서버로 — 받는 길이 끊기지 않게). 결과 {ok, at, note, error}
//  keepPending: 받는 곳만 바꿀 때는 밀린 말을 버리지 않음(대화방 잇기 때는 예전대로 옛 말을 버림)
function tg_setHook_(at, keepPending) {
  var p = tg_props_(), sec = p.getProperty(TG_SECRET_PROP_);
  if (!sec) { sec = Utilities.getUuid().replace(/-/g, ''); p.setProperty(TG_SECRET_PROP_, sec); }
  try { tg_menuEnsure_(true); } catch (e) {} // 받는 길을 걸 때(대화방 잇기·다시 걸기) 「넥스 열기」 단추도 다시 단다
  try { var old = p.getProperty(TG_CUR_PROP_); if (old) tg_curSet_(JSON.parse(old)); } catch (e) {} // ㉡ 옛 속성의 「지금 사건」을 시트 칸으로
  var want = at === 'job' ? 'job' : 'light', note = '';
  if (want === 'light') { var pu = tg_lightPush_(false); if (!pu.ok) { want = 'job'; note = '관리 서버에 봇 설정을 넣지 못해 job 서버로 받습니다(' + pu.error + ')'; } }
  var r = tg_api_('setWebhook', { url: tg_hookUrl_(sec, want), allowed_updates: ['message', 'edited_message', 'callback_query'], drop_pending_updates: !keepPending });
  if (r.ok) p.setProperty(TG_HOOK_AT_PROP_, want);
  r.at = want; r.note = note;
  return r;
}
function tg_test_() {
  if (!tg_ready_()) return { success: false, message: '봇 열쇠·대화방이 아직 이어지지 않았습니다.' };
  var r = tg_send_('🧪 시험 알림 (' + tg_now_() + ') — 아래 단추를 하나 눌러 보세요. 넥스가 받으면 이 글이 바뀝니다.', { buttons: [[{ text: '확인', data: 'tst|' + Date.now() + '|확인' }, { text: '보류', data: 'tst|' + Date.now() + '|보류' }], [tg_openBtn_('')]] });
  return r.ok ? { success: true, message: '봇으로 시험 알림을 보냈습니다. 단추를 눌러 글이 바뀌면 받는 길도 됩니다.' } : { success: false, message: '보내지 못했습니다: ' + r.error };
}
function tg_disconnect_() {
  var p = tg_props_();
  try { tg_menuOff_(); } catch (e) {} // 「넥스 열기」 단추 걷기(끊으면 그 길로 들어올 수도 없음)
  if (p.getProperty(TG_TOKEN_PROP_)) tg_api_('deleteWebhook', { drop_pending_updates: true });
  try { tg_lightPush_(true); } catch (e) {} // 관리 서버의 봇 설정도 지움
  try { if (tg_curSheet_(false)) tg_curSet_(null); } catch (e) {}
  [TG_CHAT_PROP_, TG_PENDING_PROP_, TG_OWNER_PROP_, TG_TOPIC_WORK_PROP_, TG_TOPIC_SYS_PROP_, TG_CUR_PROP_, TG_HOOK_AT_PROP_].forEach(function (k) { p.deleteProperty(k); });
  return { success: true, message: '봇을 끊었습니다. 알림은 다시 문자로 갑니다(봇 열쇠는 열쇠 관리에 남아 있음).' };
}
// ---------- 이음챗 봇(2026-12-17) ----------
// 받는 길 — doPost가 ?tge= 비밀 표로 넘긴다. 받는 것: 고객 글 알림에 「답장」(→ 그 고객에게) · 「어느 사건?」 단추 · /start.
//  그 밖의 말은 넥스에게 가지 않는다(이 방은 고객 글 전용) — 넥스 방을 안내만 한다.
function tge_webhook_(e, body) {
  var out = HtmlService.createHtmlOutput('ok'); // 302 없이(tg_webhook_와 같은 까닭)
  try {
    var sec = tg_props_().getProperty(TG_EUM_SECRET_PROP_);
    if (!sec || !e || !e.parameter || e.parameter.tge !== sec || !body || body.update_id == null) return out;
    var cache = CacheService.getScriptCache(), uk = 'tgeu_' + body.update_id;
    if (cache.get(uk)) return out;
    cache.put(uk, '1', 21600);
    tge_handleUpdate_(body);
  } catch (err) { tg_failLog_('이음챗 봇 받기', err && err.message || err); }
  return out;
}
// 세무사님 텔레그램 사람 번호 — 넥스 봇을 이을 때 적어 둔 것(없으면 1:1 대화방 번호 = 사람 번호)
function tge_owner_() { var p = tg_props_(), o = String(p.getProperty(TG_OWNER_PROP_) || ''), c = String(p.getProperty(TG_CHAT_PROP_) || ''); return o || (/^\d+$/.test(c) ? c : ''); }
// [2026-12-17] 대화방이 아직 안 이어졌을 때 세무사님이 이음챗 봇에 말을 보내시면 그 자리에서 잇는다(「대화방 잇기」가 말을 못 찾은 뒤에도)
function tge_autoConnect_(m) {
  var p = tg_props_(), who = String(m.from && m.from.id || ''), owner = tge_owner_();
  p.setProperty('TG_EUM_SEEN', JSON.stringify({ at: tg_now_(), type: m.chat.type, match: !!(owner && who === owner) }));
  if (m.chat.type !== 'private' || !owner || who !== owner) return false;
  p.setProperty(TG_EUM_CHAT_PROP_, String(m.chat.id));
  try { tge_menuEnsure_(true); } catch (e) {}
  tg_send_('이음챗 봇에 이어졌습니다. 이제 고객 글·고객 서류·답 없음 알림·서명본이 넥스 봇 대신 여기로 옵니다. 고객 글에 「답장」으로 쓰시면 그 고객에게 갑니다.', { bot: 'eum' });
  return true;
}
function tge_isOwner_(chatId, fromId) {
  var p = tg_props_(), chat = String(p.getProperty(TG_EUM_CHAT_PROP_) || ''), owner = String(p.getProperty(TG_OWNER_PROP_) || '');
  if (!chat || String(chatId) !== chat) return false;
  return String(fromId || chatId) === (owner || chat);
}
function tge_handleUpdate_(u) {
  var chat = String(tg_props_().getProperty(TG_EUM_CHAT_PROP_) || '');
  if (u.callback_query) {
    var cq = u.callback_query, parts = String(cq.data || '').split('|');
    if (!tge_isOwner_(cq.message && cq.message.chat && cq.message.chat.id, cq.from && cq.from.id)) { tge_api_('answerCallbackQuery', { callback_query_id: cq.id }); return { ignored: true }; }
    if (parts[0] === 'ep') { // [2026-12-23 차례 3] 창구 「입금 확인」(EumDesk.js eumTgPay_)
      var pr = typeof eumTgPay_ === 'function' ? eumTgPay_(parts[1], parts[2]) : { ok: false, text: '창구가 없습니다' };
      tge_api_('answerCallbackQuery', { callback_query_id: cq.id, text: pr.text.slice(0, 190), show_alert: !pr.ok });
      if (pr.ok) tge_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(String(cq.message.text || '') + '\n✅ ' + pr.text), reply_markup: { inline_keyboard: [] } });
      return { eum: pr.ok };
    }
    if (parts[0] === 'el') { // [2026-12-17] 새 문의 방 — 같은 이름 고객 「이 사건으로 잇기」/「잇지 않음」
      var lr = typeof eumTgNameLink_ === 'function' ? eumTgNameLink_(parts[1], parts[2]) : { ok: false, text: '이음챗이 없습니다' };
      tge_api_('answerCallbackQuery', { callback_query_id: cq.id, text: lr.text, show_alert: !lr.ok });
      if (lr.ok) tge_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(String(cq.message.text || '') + '\n✅ ' + lr.text), reply_markup: { inline_keyboard: [] } });
      return { eum: lr.ok };
    }
    if (parts[0] === 'ec') { // 「어느 사건입니까?」
      var er = typeof eumTgPick_ === 'function' ? eumTgPick_(parts[1], parts[2]) : { ok: false, text: '이음챗이 없습니다' };
      tge_api_('answerCallbackQuery', { callback_query_id: cq.id, text: er.text, show_alert: !er.ok });
      if (er.ok) tge_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(String(cq.message.text || '').split('\n어느 사건입니까?').join('') + '\n✅ ' + er.text), reply_markup: { inline_keyboard: [] } });
      return { eum: er.ok };
    }
    if (parts[0] === 'tst') {
      tge_api_('answerCallbackQuery', { callback_query_id: cq.id, text: '단추 받음 — 받는 길이 됩니다' });
      tge_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: '🧪 이음챗 봇 시험 — 단추를 받았습니다(' + tg_now_() + '). 받는 길이 됩니다.', reply_markup: { inline_keyboard: [] } });
      return { test: true };
    }
    tge_api_('answerCallbackQuery', { callback_query_id: cq.id });
    return { ignored: true };
  }
  var m = u.message; // 고친 글(edited_message)은 고객에게 다시 보내지 않는다
  if (m && m.chat && !chat) return { connected: tge_autoConnect_(m) };
  if (!m || !m.chat || !tge_isOwner_(m.chat.id, m.from && m.from.id)) return { ignored: true };
  var text = String(m.text || m.caption || '');
  if (/^\/start\b/.test(text)) { tg_send_('이음챗 봇입니다. 고객 글·고객 서류가 여기로 옵니다. 고객 글에 「답장」으로 쓰시면 그 고객에게 갑니다.', { bot: 'eum' }); return { start: true }; }
  if (!text) { tg_send_('고객에게는 글만 보낼 수 있습니다(파일은 넥스 이음챗 화면에서).', { bot: 'eum', silent: true }); return { ignored: true }; }
  if (tg_filter_(text) !== text) tge_api_('deleteMessage', { chat_id: chat, message_id: m.message_id }); // 민감한 무늬는 이 대화방에서 지운다(고객에게는 원래 글로)
  if (m.reply_to_message && m.reply_to_message.message_id && typeof eumTgReply_ === 'function') {
    var eu = null; try { eu = eumTgReply_('e:' + m.reply_to_message.message_id, text); } catch (e) { eu = { ok: false, error: String(e && e.message || e) }; }
    if (eu) { tg_send_(eu.ok ? '✅ ' + eu.name + ' 님께 보냈습니다' : '⚠ 고객께 보내지 못했습니다: ' + eu.error, { bot: 'eum', silent: true }); return { eum: eu.ok ? 'sent' : 'fail' }; }
  }
  tg_send_('고객에게 보내시려면 그 고객 글을 길게 눌러 「답장」으로 써 주세요. 넥스에게 시키실 말은 「넥스」 대화방에서 해 주세요.', { bot: 'eum', silent: true });
  return { guide: true };
}
function tge_hookUrl_(sec) { return tg_execUrl_('job') + '?tge=' + encodeURIComponent(sec); }
function tge_menuEnsure_(force) { // 입력칸 옆 「이음챗 열기」 — 넥스 이음챗 화면이 텔레그램 안에서 뜬다
  var p = tg_props_(), chat = String(p.getProperty(TG_EUM_CHAT_PROP_) || '');
  if (!chat || !p.getProperty(TG_EUM_TOKEN_PROP_)) return;
  var was = String(p.getProperty(TG_EUM_MENU_PROP_) || '');
  if (!force && (was === chat || was === 'fail:' + chat)) return;
  var r = tge_api_('setChatMenuButton', { chat_id: chat, menu_button: { type: 'web_app', text: '이음챗 열기', web_app: { url: tg_openUrl_('', 'eumchat') } } });
  p.setProperty(TG_EUM_MENU_PROP_, r.ok ? chat : 'fail:' + chat);
  if (!r.ok) tg_failLog_('이음챗 열기 단추', r.error);
}
function tge_setHook_(keep) {
  var p = tg_props_(), sec = p.getProperty(TG_EUM_SECRET_PROP_);
  if (!sec) { sec = Utilities.getUuid().replace(/-/g, ''); p.setProperty(TG_EUM_SECRET_PROP_, sec); }
  try { tge_menuEnsure_(true); } catch (e) {}
  return tge_api_('setWebhook', { url: tge_hookUrl_(sec), allowed_updates: ['message', 'callback_query'], drop_pending_updates: !keep });
}
// 대화방 잇기 — 세무사님이 이음챗 봇에게 「시작」을 누르신 뒤. 넥스 봇과 같은 분(TG_OWNER_ID)의 1:1 대화방만 잇는다.
function tge_connect_() {
  var p = tg_props_();
  if (!p.getProperty(TG_EUM_TOKEN_PROP_)) return { success: false, message: '이음챗 봇 열쇠를 먼저 넣으세요.' };
  var me = tge_api_('getMe', {}); if (!me.ok) return { success: false, message: '이음챗 봇 열쇠가 맞지 않습니다: ' + me.error };
  var mainMe = p.getProperty(TG_TOKEN_PROP_) ? tg_api_('getMe', {}) : null;
  if (mainMe && mainMe.ok && String(mainMe.result.id) === String(me.result.id)) return { success: false, message: '넥스 봇과 같은 봇입니다 — BotFather에서 새 봇을 만들어 그 열쇠를 넣어 주세요.' };
  tge_api_('deleteWebhook', { drop_pending_updates: false });
  var up = tge_api_('getUpdates', { limit: 50, timeout: 0 });
  if (!up.ok) return { success: false, message: '최근 말을 읽지 못했습니다: ' + up.error };
  var known = tge_owner_(), found = null, nAll = 0, nPriv = 0;
  (up.result || []).forEach(function (u) {
    var m = u.message; nAll++; if (!m || !m.chat || m.chat.type !== 'private') return;
    nPriv++; if (!known || String(m.from && m.from.id || '') !== known) return;
    found = m.chat;
  });
  if (!found) {
    tge_setHook_(true); // 쌓인 말은 버리지 않는다 — 세무사님이 봇에 말을 보내시면 받는 길(tge_autoConnect_)이 그 자리에서 잇는다
    var why = !known ? ' (넥스 봇의 세무사님 번호를 모릅니다 — 넥스 봇 「대화방 잇기」부터)' : nPriv ? ' (봇이 받은 1:1 말 ' + nPriv + '개가 모두 넥스 봇과 다른 텔레그램 계정에서 왔습니다 — 넥스 봇과 같은 계정으로 보내 주세요)' : ' (봇이 받은 말 ' + nAll + '개)';
    return { success: false, message: '이음챗 봇에게 온 세무사님 말을 찾지 못했습니다' + why + '. 텔레그램 @' + me.result.username + ' 대화방에 아무 말이나 한 번 보내 주시면 저절로 이어집니다.' };
  }
  p.setProperty(TG_EUM_CHAT_PROP_, String(found.id));
  var h = tge_setHook_(false);
  tg_send_('이음챗 봇에 이어졌습니다. 이제 고객 글·고객 서류·답 없음 알림·서명본이 넥스 봇 대신 여기로 옵니다. 고객 글에 「답장」으로 쓰시면 그 고객에게 갑니다.', { bot: 'eum' });
  return { success: true, message: '이음챗 봇 대화방을 이었습니다.' + (h.ok ? '' : ' 받는 길 걸기 실패: ' + h.error) };
}
function tge_status_() {
  var p = tg_props_(), token = p.getProperty(TG_EUM_TOKEN_PROP_), out = { token: !!token, chat: !!p.getProperty(TG_EUM_CHAT_PROP_) };
  try { out.seen = JSON.parse(p.getProperty('TG_EUM_SEEN') || 'null'); } catch (e) { out.seen = null; }
  if (!token) return out;
  var me = tge_api_('getMe', {}); out.botOk = me.ok; out.bot = me.ok ? '@' + me.result.username : ''; out.botError = me.ok ? '' : me.error;
  if (me.ok) {
    var w = tge_api_('getWebhookInfo', {}), sec = p.getProperty(TG_EUM_SECRET_PROP_);
    if (w.ok) { out.hook = !!(sec && String(w.result.url || '') === tge_hookUrl_(sec)); out.hookError = w.result.last_error_message ? tg_scrub_(w.result.last_error_message) : ''; }
    var mw = String(p.getProperty(TG_EUM_MENU_PROP_) || ''); out.menu = mw && mw === String(p.getProperty(TG_EUM_CHAT_PROP_) || '') ? 'on' : /^fail:/.test(mw) ? 'fail' : '';
  }
  return out;
}
function tge_test_() {
  if (!tge_ready_()) return { success: false, message: '이음챗 봇 열쇠·대화방이 아직 이어지지 않았습니다.' };
  var r = tg_send_('🧪 이음챗 봇 시험 (' + tg_now_() + ') — 아래 단추를 눌러 보세요. 받으면 이 글이 바뀝니다.', { bot: 'eum', buttons: [[{ text: '확인', data: 'tst|' + Date.now() }], [tg_openBtn_('', 'eumchat', '이음챗 열기')]] });
  return r.ok ? { success: true, message: '이음챗 봇으로 시험 글을 보냈습니다.' } : { success: false, message: '보내지 못했습니다: ' + r.error };
}
function tge_disconnect_() {
  var p = tg_props_(), chat = String(p.getProperty(TG_EUM_CHAT_PROP_) || '');
  if (p.getProperty(TG_EUM_TOKEN_PROP_)) { if (chat) tge_api_('setChatMenuButton', { chat_id: chat, menu_button: { type: 'default' } }); tge_api_('deleteWebhook', { drop_pending_updates: true }); }
  [TG_EUM_CHAT_PROP_, TG_EUM_MENU_PROP_].forEach(function (k) { p.deleteProperty(k); });
  return { success: true, message: '이음챗 봇을 끊었습니다. 고객 글은 다시 넥스 봇으로 갑니다(열쇠는 열쇠 관리에 남아 있음).' };
}
function tg_doPost_(body) {
  switch (body.action) {
    case 'tge_connect': return tge_connect_();
    case 'tge_test': return tge_test_();
    case 'tge_disconnect': return tge_disconnect_();
    case 'tg_status': return tg_status_();
    case 'tg_connect': return tg_connect_();
    case 'tg_hook': {
      var h = tg_setHook_(body.to === 'job' ? 'job' : 'light', true);
      return h.ok ? { success: true, at: h.at, message: '받는 길을 다시 걸었습니다 — ' + (h.at === 'light' ? '관리 서버가 받습니다(짧은 명령이 빨라짐).' : 'job 서버가 받습니다.') + (h.note ? ' ' + h.note : '') } : { success: false, message: '받는 길 걸기 실패: ' + h.error };
    }
    case 'tg_test': return tg_test_();
    case 'tg_disconnect': return tg_disconnect_();
  }
  return { success: false, message: '알 수 없는 작업' };
}
