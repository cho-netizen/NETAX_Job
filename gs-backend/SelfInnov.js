// ============================================================
// [2026-12-03 셀프혁신] 세무사님 「스스로 성장하는 셀프혁신기능을 구현하고 싶다 … 즉시 또는 야간작업으로 … 하루단위로 대응」
//  → 검토서(총괄관리자/_기록/셀프혁신_검토서_20261203.html 일곱째 판) → 「권장대로 만들고 커푸배 하라」
//  → 「내가 더이상 시스템 업그레이드에 신경쓰지 않을 수준으로 구현하라」.
// 이 파일(서버, AI 비용 0): 셀프혁신 고리의 「재기·모으기」와 「세무사님 단추」를 맡는다. 고치는 손은 이 PC의 밤 작업(Claude 예약 작업).
//  ① 심장박동 — 밤 일(2·3·4·5시·1분 틱·아침 브리핑)과 PC 밤 작업이 제때 돌았나. 빠지면 셀프개선 장부에 급함 1 줄(si_cands_ 끝에서 sv_cands_).
//  ② 말씀 대장 — PC가 대화 기록에서 센 세무사님 방향 말씀 18 갈래(_말씀대장.json). 최근 7일 같은 갈래가 3번 넘게 다시 나오면 장부 줄
//     (세무사님이 같은 말씀을 또 하시기 전에 시스템이 알아채기 — 검토서 3-1·5-3).
//  ③ 고칠 준비 → 텔레그램 [반영]/[보류] — PC 밤 작업이 고친 판을 시험까지 마쳐 _셀프혁신_준비.json에 적으면, 1분 틱(10분마다)이 한 건씩 단추로 보낸다.
//     누르신 답은 _셀프혁신_반영.json에 적고, 다음 PC 밤 작업이 [반영]만 정해진 배포 차례대로 올린다(㉤). 올린 결과도 한 번 알린다.
//  ④ 성적표 한 줄 — 위 셋과 장부를 모아 _셀프혁신_성적표.json(30일)·아침 브리핑 한 줄·속성 SV_CARD.
// 세법 문장·세액 값·고객 자료는 이 고리가 고치지 않는다(PC 밤 작업 지시문에 ✕로 박음 — 검토서 9절 처방 네 단계).
// ============================================================
var SV_DIR_FILES_ = { words: '_말씀대장.json', ready: '_셀프혁신_준비.json', decide: '_셀프혁신_반영.json', card: '_셀프혁신_성적표.json' };
// 밤에 꼭 돌아야 하는 일 — 이름표는 UsageWatch.js uwAddRun_ 이름 그대로. today = 5시 맞추기 때 이미 돈 것, yday = 어제 돈 것
var SV_BEATS_ = [
  { label: '밤 점검(2시)', when: 'today' }, { label: '규칙·AI 점검', when: 'today' }, { label: '밤 감시(4시)', when: 'today' },
  { label: '1분 틱', when: 'today' }, { label: '아침 브리핑', when: 'yday' }, { label: 'AI 명단 점검', when: 'yday' }
];
var SV_PC_LATE_H_ = 30;      // PC 밤 작업 준비 파일이 이만큼 안 바뀌면 「안 돎」
var SV_WORD_HOT_ = 8, SV_WORD_RISE_ = 1.5; // 최근 7일 같은 갈래 방향 말씀이 8번 넘고, 그 주 말씀 가운데 그 갈래 몫이 앞 기간 몫의 1.5배를 넘으면 장부 줄(말씀 많은 주에 모든 갈래가 함께 걸리지 않게)

function sv_now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
function sv_ymd_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Seoul', 'yyyyMMdd'); }
function sv_file_(name) { var it = ai_convFolder_().getFilesByName(name); return it.hasNext() ? it.next() : null; }
function sv_readJson_(name) { var f = sv_file_(name); if (!f) return null; try { return { j: JSON.parse(f.getBlob().getDataAsString('UTF-8') || 'null'), at: f.getLastUpdated() }; } catch (e) { return { j: null, at: f.getLastUpdated(), bad: true }; } }
function sv_writeJson_(name, obj) { var f = sv_file_(name), t = JSON.stringify(obj); if (f) f.setContent(t); else ai_convFolder_().createFile(name, t, 'application/json'); }

// ---- ① 심장박동 ----
function sv_beats_(now) {
  now = now || new Date();
  var props = PropertiesService.getScriptProperties().getProperties(), today = sv_ymd_(now), yday = sv_ymd_(new Date(now.getTime() - 86400000));
  var miss = [], ok = [];
  SV_BEATS_.forEach(function (b) {
    var k = (typeof UW_RT_PREFIX_ !== 'undefined' ? UW_RT_PREFIX_ : 'UW_RT_') + (b.when === 'today' ? today : yday) + '_' + b.label;
    var a = null; try { a = JSON.parse(props[k] || 'null'); } catch (e) { a = null; }
    if (a && a[0] > 0) ok.push(b.label); else miss.push(b.label);
  });
  var pc = null, rd = null;
  try { rd = sv_readJson_(SV_DIR_FILES_.ready); } catch (e) { rd = null; }
  if (rd && rd.at) { var h = Math.round((now.getTime() - rd.at.getTime()) / 3600000); pc = { hours: h, late: h > SV_PC_LATE_H_, at: Utilities.formatDate(rd.at, 'Asia/Seoul', 'MM-dd HH:mm') }; }
  else pc = { hours: null, late: true, at: '' };
  return { ok: ok, miss: miss, pc: pc };
}

// ---- ② 말씀 대장 ----
function sv_words_() {
  var r = null; try { r = sv_readJson_(SV_DIR_FILES_.words); } catch (e) { r = null; }
  if (!r || !r.j || !r.j.themes) return null;
  var hot = (r.j.themes || []).filter(function (t) { var n = +t.recent7 || 0; return n >= SV_WORD_HOT_ && (+t.shareRise || 0) >= SV_WORD_RISE_; })
    .sort(function (a, b) { return (b.shareRise || 0) - (a.shareRise || 0); });
  return { at: r.j.at || '', total: r.j.total || 0, hot: hot, themes: r.j.themes };
}

// ---- 셀프개선 장부 후보(si_cands_ 끝에서 부름) ----
function sv_cands_() {
  var out = [], b = sv_beats_(), w = null;
  b.miss.forEach(function (l) {
    out.push({ src: '셀프혁신 심장박동', fp: 'sv:hb:' + l, text: '밤 일 「' + l + '」이 제때 돌지 않음(예약 실행 기록 없음)', who: 'Claude', pri: 1, effect: '그 일 7일 동안 날마다 돎' });
  });
  if (b.pc && b.pc.late) out.push({ src: '셀프혁신 심장박동', fp: 'sv:hb:pc', text: 'PC 밤 셀프혁신 작업이 ' + (b.pc.hours == null ? '한 번도' : b.pc.hours + '시간째') + ' 안 돎 — 노트북·Claude 앱이 밤에 켜져 있어야 돎', who: '세무사님', pri: 2, effect: 'PC 밤 작업 날마다 돎' });
  try { w = sv_words_(); } catch (e) { w = null; }
  ((w && w.hot) || []).forEach(function (t) {
    out.push({ src: '말씀 대장', fp: 'sv:word:' + t.name, text: '세무사님 「' + t.name + '」 말씀이 최근 7일 ' + t.recent7 + '번 — 말씀 가운데 몫이 앞 기간의 ' + t.shareRise + '배(한 주 평균 ' + (t.prevWeekly || 0) + '번, 처음 ' + (t.first || '') + ') — 이 갈래가 아직 덜 이루어짐', who: 'Claude', pri: ((+t.shareRise || 0) >= 2.5 ? 1 : 2), effect: '그 갈래 몫이 앞 기간 몫으로 돌아감' });
  });
  return out;
}

// ---- ③ 고칠 준비 → 텔레그램 단추 ----
function sv_decisions_() { var r = null; try { r = sv_readJson_(SV_DIR_FILES_.decide); } catch (e) { r = null; } return (r && r.j && r.j.d) || {}; }
function sv_decide_(key, what) {
  return withLock_(10000, function () {
    var d = sv_decisions_();
    d[key] = { d: what, at: sv_now_() };
    var keys = Object.keys(d).sort(function (a, b) { return d[a].at < d[b].at ? 1 : -1; }).slice(0, 200), o = {};
    keys.forEach(function (k) { o[k] = d[k]; });
    sv_writeJson_(SV_DIR_FILES_.decide, { at: sv_now_(), d: o });
    return o[key];
  });
}
function sv_itemText_(it) {
  return '🛠 셀프혁신 — 고칠 준비 됨' + (it.sid ? ' (' + it.sid + ')' : '') + '\n' + String(it.title || '').slice(0, 200) +
    (it.why ? '\n· 까닭: ' + String(it.why).slice(0, 200) : '') + (it.what ? '\n· 고친 것: ' + String(it.what).slice(0, 300) : '') +
    (it.tests ? '\n· 시험: ' + String(it.tests).slice(0, 160) : '') + (it.risk ? '\n· 조심할 것: ' + String(it.risk).slice(0, 160) : '') +
    '\n[반영]을 누르시면 다음 밤 작업이 정해진 배포 차례대로 올립니다. [보류]는 올리지 않고 까닭과 함께 남깁니다.';
}
// 1분 틱이 부름 — 10분에 한 번만 준비 파일을 본다(0원)
function sv_tick_(force) {
  var c = CacheService.getScriptCache();
  if (!force && c.get('sv_tick')) return null;
  var hh = +Utilities.formatDate(new Date(), 'Asia/Seoul', 'H');
  if (!force && (hh < 8 || hh >= 22)) return { skip: '밤 — 아침 8시부터 보냄' }; // 밤에 휴대폰을 울리지 않게(밤 작업이 준비한 것은 아침에)
  c.put('sv_tick', '1', 600);
  if (typeof tg_ready_ !== 'function' || !tg_ready_()) return { skip: '봇 없음' };
  var r = sv_readJson_(SV_DIR_FILES_.ready);
  if (!r || !r.j) return { skip: '준비 파일 없음' };
  var p = PropertiesService.getScriptProperties(), sent = {}; try { sent = JSON.parse(p.getProperty('SV_SENT') || '{}'); } catch (e) { sent = {}; }
  var dec = sv_decisions_(), n = 0;
  (r.j.items || []).forEach(function (it) {
    if (!it || !it.key || sent['i:' + it.key] || dec[it.key] || n >= 3) return;
    var s = tg_send_(sv_itemText_(it), { topic: 'sys', buttons: [[{ text: '반영', data: 'sv|ok|' + it.key }, { text: '보류', data: 'sv|no|' + it.key }]] });
    if (s && s.ok !== false) { sent['i:' + it.key] = sv_now_(); n++; }
  });
  (r.j.applied || []).forEach(function (a) {
    if (!a || !a.key || sent['a:' + a.key]) return;
    var s = tg_send_((a.ok ? '✅ 셀프혁신 반영 — ' : '⚠ 셀프혁신 반영 못 함 — ') + String(a.title || a.key).slice(0, 160) + (a.note ? '\n' + String(a.note).slice(0, 300) : ''), { topic: 'sys', silent: !!a.ok });
    if (s && s.ok !== false) { sent['a:' + a.key] = sv_now_(); n++; }
  });
  // [2026-12-17 봇 글 줄이기 ⑬] 밤 작업 문제(메모리 부족·밤 작업 안 돎)는 알기만 하면 되는 것 — 봇으로 보내지 않고 아침 8시 브리핑 셀프혁신 줄에(sv_briefLine_)
  if (r.j.problem && !sent['p:' + r.j.at]) { p.setProperty('SV_PROBLEM', JSON.stringify({ at: sv_now_(), t: String(r.j.problem).slice(0, 200) })); sent['p:' + r.j.at] = sv_now_(); }
  var ks = Object.keys(sent); if (ks.length > 300) ks.sort(function (a, b) { return sent[a] < sent[b] ? -1 : 1; }).slice(0, ks.length - 300).forEach(function (k) { delete sent[k]; });
  p.setProperty('SV_SENT', JSON.stringify(sent));
  return { sent: n };
}
// 텔레그램 단추(Telegram.js tg_handleUpdate_ 'sv'가 부름)
function sv_tgButton_(parts, cq, chat) {
  var key = String(parts[2] || ''), what = parts[1] === 'ok' ? '반영' : '보류';
  if (!/^[\w.-]{3,50}$/.test(key)) return { ok: false, text: '알 수 없는 단추' };
  var got = sv_decide_(key, what);
  try { tg_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(String(cq.message.text || '').split('\n[반영]을 누르시면')[0] + '\n→ ' + what + ' (' + got.at + ')' + (what === '반영' ? ' — 다음 밤 작업이 올립니다' : '')), reply_markup: { inline_keyboard: [] } }); } catch (e) {}
  return { ok: true, text: what + ' — 적었습니다' };
}

// ---- ④ 성적표 한 줄(5시 맞추기 뒤) ----
function sv_card_(sum) {
  var b = sv_beats_(), w = null, r = null; try { w = sv_words_(); } catch (e) {}
  try { r = sv_readJson_(SV_DIR_FILES_.ready); } catch (e) {}
  var dec = sv_decisions_(), items = (r && r.j && r.j.items) || [];
  var waiting = items.filter(function (it) { return it && it.key && !dec[it.key]; }).length;
  var toApply = Object.keys(dec).filter(function (k) { return dec[k].d === '반영' && !((r && r.j && r.j.applied) || []).some(function (a) { return a.key === k; }); }).length;
  var card = { at: sv_now_(), beatsMiss: b.miss, pc: b.pc, open: sum ? sum.open : null, urgent: sum ? sum.urgent : null, again: sum ? sum.again : null,
    okMonth: sum ? sum.okMonth : null, wordsHot: ((w && w.hot) || []).slice(0, 3).map(function (t) { return t.name + ' ' + t.shareRise + '배'; }), waiting: waiting, toApply: toApply };
  try { PropertiesService.getScriptProperties().setProperty('SV_CARD', JSON.stringify(card)); } catch (e) {}
  try {
    var old = sv_readJson_(SV_DIR_FILES_.card), hist = (old && old.j && old.j.days) || [];
    hist = hist.filter(function (x) { return String(x.at).slice(0, 10) !== String(card.at).slice(0, 10); }); hist.push(card);
    sv_writeJson_(SV_DIR_FILES_.card, { at: card.at, days: hist.slice(-30) });
  } catch (e) {}
  return card;
}
function sv_briefLine_() {
  var c = null; try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('SV_CARD') || 'null'); } catch (e) { c = null; }
  var bits = [], pr = null, now = new Date(), d0 = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd'), d1 = Utilities.formatDate(new Date(now.getTime() - 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  try { pr = JSON.parse(PropertiesService.getScriptProperties().getProperty('SV_PROBLEM') || 'null'); } catch (e) { pr = null; }
  if (pr && pr.t && (String(pr.at).slice(0, 10) === d0 || String(pr.at).slice(0, 10) === d1)) bits.push('밤 작업 문제 — ' + String(pr.t).slice(0, 120)); // [2026-12-17] 봇 대신 여기
  if (!c || String(c.at).slice(0, 10) !== d0) return bits.length ? '· 🌱 셀프혁신: ' + bits.join(' · ') : '';
  if (c.beatsMiss && c.beatsMiss.length) bits.push('밤 일 빠짐 ' + c.beatsMiss.join('·'));
  if (c.pc && c.pc.late) bits.push('PC 밤 작업 안 돎');
  if (c.waiting) bits.push('반영 기다림 ' + c.waiting + '건(텔레그램 단추)');
  if (c.toApply) bits.push('오늘 밤 반영 ' + c.toApply + '건');
  if (c.wordsHot && c.wordsHot.length) bits.push('다시 나온 말씀 ' + c.wordsHot.join(', '));
  return bits.length ? '· 🌱 셀프혁신: ' + bits.join(' · ') : '';
}
// 넥스·화면 조회용
function sv_get_() {
  var c = null; try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('SV_CARD') || 'null'); } catch (e) {}
  return { ok: true, card: c, beats: sv_beats_(), words: sv_words_(), decisions: sv_decisions_() };
}
