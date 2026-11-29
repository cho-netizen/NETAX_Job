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
//  AI 호출 없음(0원).

var TG_TOKEN_PROP_ = 'TG_BOT_TOKEN';
var TG_CHAT_PROP_ = 'TG_CHAT_ID';
var TG_SECRET_PROP_ = 'TG_HOOK_SECRET';
var TG_PENDING_PROP_ = 'TG_PENDING';      // 단추를 아직 안 누른 급한 알림 [{nid, mid, at, text, re}]
var TG_REMIND_MS_ = 30 * 60000;           // 정할 것 ㉢ 권장 — 30분 안 누르시면 한 번 더
var TG_PENDING_KEEP_MS_ = 24 * 3600000;   // 하루 지난 것은 목록에서 뺀다(알림 기록에는 남음)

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
function tg_filter_(text) {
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
  s = s.replace(/(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?:조|억|천만|백만|만|천)?(?:\s*\d+(?:,\d{3})*\s*(?:천만|백만|만|천)?)*\s*원/g, '[금액]');
  s = s.replace(/\b\d+(?:\.\d+)?\s*억(?:\s*\d+(?:,\d{3})*\s*만)?/g, '[금액]');
  return s;
}

// 보내기 — opt: { buttons:[[{text,data}]], silent }. 성공하면 {ok, mid}
function tg_send_(text, opt) {
  opt = opt || {};
  var chat = tg_props_().getProperty(TG_CHAT_PROP_);
  if (!chat) return { ok: false, error: '대화방이 이어져 있지 않음' };
  var body = { chat_id: chat, text: tg_filter_(text).slice(0, 3900), disable_web_page_preview: true };
  if (opt.silent) body.disable_notification = true;
  if (opt.buttons) body.reply_markup = { inline_keyboard: opt.buttons.map(function (row) { return row.map(function (b) { return b.url ? { text: b.text, url: b.url } : { text: b.text, callback_data: String(b.data).slice(0, 64) }; }); }) };
  var r = tg_api_('sendMessage', body);
  if (!r.ok) { tg_failLog_('보내기', r.error); return { ok: false, error: r.error }; }
  return { ok: true, mid: r.result && r.result.message_id };
}
// 봇 실패를 오류 기록에 남긴다(그 알림은 부른 쪽이 문자로 대신 보냄)
function tg_failLog_(where, msg) {
  try { ai_logBug({ entry: { kind: 'server', where: '텔레그램 봇 · ' + where, message: tg_scrub_(msg).replace(/01[016789]-?\d{3,4}-?\d{4}/g, '[전화]').slice(0, 300) } }); } catch (e) {}
}

// 세무사님께 알림 하나 — 봇 먼저, 안 되면 smsFallback()(지금 쓰던 문자). 봇 준비 전이면 바로 문자.
function ownerAlert_(text, smsFallback, opt) {
  if (tg_ready_()) {
    var r = tg_send_(text, opt);
    if (r.ok) return { ok: true, via: 'telegram', mid: r.mid };
  }
  if (typeof smsFallback === 'function') { try { return { ok: true, via: 'sms', sms: smsFallback() }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; } }
  return { ok: false, via: '' };
}

// ① 급한 알림 — [확인][보류][나중에] 단추. nid = 알림 기록 번호(notifyLogAdd_)
function tg_naButtons_(nid) { return [[{ text: '확인', data: 'na|' + nid + '|확인' }, { text: '보류', data: 'na|' + nid + '|보류' }, { text: '나중에', data: 'na|' + nid + '|나중에' }]]; }
function tg_sendUrgent_(text, nid) {
  var r = tg_send_('🔔 ' + text, { buttons: nid ? tg_naButtons_(nid) : null });
  if (r.ok && nid) tg_pendingAdd_({ nid: nid, mid: r.mid, at: Date.now(), text: String(text).slice(0, 200), re: 0 });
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
  var a = tg_pending_(); if (!a.length) return;
  var now = Date.now(), keep = [], changed = false;
  a.forEach(function (x) {
    var item = null; try { item = typeof notifyGet_ === 'function' ? notifyGet_(x.nid) : null; } catch (e) { item = null; }
    if (item && item.status) { tg_markAnswered_(x.mid, x.text, item.status, item.answeredAt); changed = true; return; }
    if (now - x.at > TG_PENDING_KEEP_MS_) { changed = true; return; }
    if (!x.re && now - x.at >= TG_REMIND_MS_) {
      tg_api_('editMessageReplyMarkup', { chat_id: tg_props_().getProperty(TG_CHAT_PROP_), message_id: x.mid, reply_markup: { inline_keyboard: [] } }); // 앞 글의 단추는 걷고
      var r = tg_send_('🔁 다시 알림 — ' + x.text, { buttons: tg_naButtons_(x.nid) });                                                                // 새 글에 다시 붙인다
      if (r.ok) { keep.push({ nid: x.nid, mid: r.mid, at: x.at, text: x.text, re: 1 }); changed = true; return; }
    }
    keep.push(x);
  });
  if (changed) { try { withLockStrict_(5000, function () { tg_pendingSave_(keep); }); } catch (e) {} }
}
function tg_markAnswered_(mid, text, status, at) {
  if (!mid) return;
  tg_api_('editMessageText', { chat_id: tg_props_().getProperty(TG_CHAT_PROP_), message_id: mid, text: tg_filter_('🔔 ' + text + '\n— ' + status + ' (' + (at ? String(at).slice(5) : tg_now_()) + ')').slice(0, 3900), reply_markup: { inline_keyboard: [] } });
}

// ---------- 받는 길 ----------
// doPost가 텔레그램 갱신(update_id)을 받으면 여기로. 주소의 비밀 표가 맞고 세무사님 대화방일 때만 처리한다.
function tg_webhook_(e, body) {
  var out = ContentService.createTextOutput('ok');
  try {
    var p = tg_props_(), secret = p.getProperty(TG_SECRET_PROP_);
    if (!secret || !e || !e.parameter || e.parameter.tg !== secret) return out;
    var cache = CacheService.getScriptCache(), uk = 'tgu_' + body.update_id;
    if (cache.get(uk)) return out; // 같은 갱신이 다시 오면 한 번만
    cache.put(uk, '1', 21600);
    tg_handleUpdate_(body);
  } catch (err) { tg_failLog_('받기', err && err.message || err); }
  return out;
}
function tg_handleUpdate_(u) {
  var chat = String(tg_props_().getProperty(TG_CHAT_PROP_) || '');
  if (u.callback_query) {
    var cq = u.callback_query, from = String(cq.message && cq.message.chat && cq.message.chat.id || '');
    if (!chat || from !== chat) { tg_api_('answerCallbackQuery', { callback_query_id: cq.id }); return { ignored: true }; }
    var parts = String(cq.data || '').split('|');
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
    tg_api_('answerCallbackQuery', { callback_query_id: cq.id });
    return { ignored: true };
  }
  var m = u.message || u.edited_message;
  if (!m || !m.chat) return { ignored: true };
  if (!chat || String(m.chat.id) !== chat) return { ignored: true }; // 세무사님 대화방이 아니면 대답하지 않는다
  var text = String(m.text || m.caption || '');
  // 민감한 무늬(주민번호·전화번호·계좌·금액)가 든 말은 봇 대화방에서 지우고 넥스 화면으로 안내(계획서 4절 2번)
  if (text && tg_filter_(text) !== text) {
    tg_api_('deleteMessage', { chat_id: chat, message_id: m.message_id });
    tg_send_('방금 보내신 글에 주민번호·전화번호·계좌·금액이 들어 있어 이 대화방에서 지웠습니다. 그런 값은 넥스 화면에 적어 주세요.');
    return { deleted: true };
  }
  if (/^\/start\b/.test(text)) { tg_send_('넥스 알림 봇에 이어져 있습니다. 급한 알림·아침 9시 알림·상담신청·예약 확정이 여기로 옵니다.'); return { start: true }; }
  tg_send_('지금은 알림과 단추만 받습니다. 지시는 넥스 화면에서 해 주세요.', { buttons: [[{ text: '넥스 열기', url: 'https://job.netax.kr/app/' }]] });
  return { other: true };
}

// ---------- 설정 화면(설정 › 기본 › 텔레그램 알림 봇) ----------
function tg_hookUrl_(secret) { return 'https://script.google.com/macros/s/' + GH_DEPLOY_ID_ + '/exec?tg=' + encodeURIComponent(secret); }
function tg_status_() {
  var p = tg_props_(), token = p.getProperty(TG_TOKEN_PROP_), out = { success: true, token: !!token, chat: !!p.getProperty(TG_CHAT_PROP_), pending: tg_pending_().length, lastButton: p.getProperty('TG_LAST_BUTTON') || '' };
  if (!token) return out;
  var me = tg_api_('getMe', {});
  out.botOk = me.ok; out.bot = me.ok ? ('@' + me.result.username) : ''; out.botError = me.ok ? '' : me.error;
  if (me.ok) {
    var w = tg_api_('getWebhookInfo', {});
    if (w.ok) {
      var url = String(w.result.url || ''), sec = p.getProperty(TG_SECRET_PROP_);
      out.hook = !!url && !!sec && url === tg_hookUrl_(sec);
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
  var found = null;
  (up.result || []).forEach(function (u) { var m = u.message || u.edited_message; if (m && m.chat && m.chat.type === 'private') found = m.chat; });
  if (!found) { tg_setHook_(); return { success: false, message: '봇에게 온 말을 찾지 못했습니다. 텔레그램에서 ' + '@' + me.result.username + ' 대화방을 열고 「시작」(또는 아무 말)을 보낸 뒤 다시 누르세요.' }; }
  p.setProperty(TG_CHAT_PROP_, String(found.id));
  var h = tg_setHook_();
  tg_send_('넥스 알림 봇에 이어졌습니다. 이제 급한 알림·아침 9시 알림·상담신청·예약 확정이 문자 대신 여기로 옵니다.');
  return { success: true, message: '대화방을 이었습니다(' + (found.first_name || '') + ').' + (h.ok ? '' : ' 받는 길 걸기 실패: ' + h.error) };
}
function tg_setHook_() {
  var p = tg_props_(), sec = p.getProperty(TG_SECRET_PROP_);
  if (!sec) { sec = Utilities.getUuid().replace(/-/g, ''); p.setProperty(TG_SECRET_PROP_, sec); }
  return tg_api_('setWebhook', { url: tg_hookUrl_(sec), allowed_updates: ['message', 'edited_message', 'callback_query'], drop_pending_updates: true });
}
function tg_test_() {
  if (!tg_ready_()) return { success: false, message: '봇 열쇠·대화방이 아직 이어지지 않았습니다.' };
  var r = tg_send_('🧪 시험 알림 (' + tg_now_() + ') — 아래 단추를 하나 눌러 보세요. 넥스가 받으면 이 글이 바뀝니다.', { buttons: [[{ text: '확인', data: 'tst|' + Date.now() + '|확인' }, { text: '보류', data: 'tst|' + Date.now() + '|보류' }]] });
  return r.ok ? { success: true, message: '봇으로 시험 알림을 보냈습니다. 단추를 눌러 글이 바뀌면 받는 길도 됩니다.' } : { success: false, message: '보내지 못했습니다: ' + r.error };
}
function tg_disconnect_() {
  var p = tg_props_();
  if (p.getProperty(TG_TOKEN_PROP_)) tg_api_('deleteWebhook', { drop_pending_updates: true });
  p.deleteProperty(TG_CHAT_PROP_); p.deleteProperty(TG_PENDING_PROP_);
  return { success: true, message: '봇을 끊었습니다. 알림은 다시 문자로 갑니다(봇 열쇠는 열쇠 관리에 남아 있음).' };
}
function tg_doPost_(body) {
  switch (body.action) {
    case 'tg_status': return tg_status_();
    case 'tg_connect': return tg_connect_();
    case 'tg_hook': { var h = tg_setHook_(); return h.ok ? { success: true, message: '받는 길을 다시 걸었습니다.' } : { success: false, message: '받는 길 걸기 실패: ' + h.error }; }
    case 'tg_test': return tg_test_();
    case 'tg_disconnect': return tg_disconnect_();
  }
  return { success: false, message: '알 수 없는 작업' };
}
