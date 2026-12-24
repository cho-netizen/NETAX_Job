// ============================================================
// [2026-12-11] 넥스 도구 「위택스」 — 세무관청 서버 쪽(홈택스 길을 같이 씀)
// 세무사님 12-11 「홈택스든 위텍스든 모두 넥스시스템에서 제어한다」 · 「이 홈택스관련서버에 위택스도 넣어도 되겠지?」
//   · 「물어야 하나? 그냥 하자」(위택스 사전 협의 묻지 않음) · 「속행하라」 · 「위텍스에 시스템 문의하지 말고 진행하라」
// 계획서: 총괄관리자/_기록/위택스_2단계_계획서_20261211.html
//  · 일감은 홈택스와 같은 줄(HTX_Q_)에 site:'wetax'를 붙여 건다 — 커넥터는 물음 하나로 둘 다 받는다(hometax-bg.js → wetax-bg.js).
//  · 답·승인 표·로그인 풀림 알림도 홈택스와 같은 캐시 열쇠 모양(htx_r_·htx_ap_)을 쓴다. 위택스 로그인 풀림 알림은 따로 한 번.
//  · 화면은 메뉴 번호가 아니라 주소(/etr·/etq·/tcp/….do) — 화면 사전 app/wetax-screens.json(12-11 세무대리인 차림표 147화면).
//  · 등급: 가 읽기(status·open·read) · 나 칸 채우기(fill) · 다 신고·신청·등록·발급 단추(press — 승인 표 10분·한 번). 「안 함」 화면은 열지 않는다(설정 바꾸기). 납부·결제는 커넥터가 거절.
// ============================================================
var WTX_DICT_URL_ = 'https://job.netax.kr/app/wetax-screens.json';
var WTX_OPS_ = { status: '가', open: '가', read: '가', fill: '나', step: '나', press: '다' }; // step = 작성 화면 안 넘기기 단추만(다음·이전·세액계산·조회) — 12-25 세무사님 「위택스는 신고앞」
var WTX_STEP_OK_ = /^(다음|다음\s*단계|이전|이전\s*단계|세액\s*계산(하기)?|계산(하기)?|조회(하기)?|검색|확인)$/, WTX_STEP_NO_ = /신고|제출|납부|신청|발급|등록|저장|삭제|취소|결제|전송/;
var WTX_PATH_RE_ = /^\/(etr|etq|tcp)\/[A-Za-z0-9\/]+\.do$/;

function wtx_put_(job) {
  job = job || {};
  var op = String(job.op || '');
  if (!WTX_OPS_[op]) return { ok: false, error: '위택스 도구가 모르는 동작: ' + op };
  var url = String(job.url || '');
  if (url && !WTX_PATH_RE_.test(url)) return { ok: false, error: '위택스 화면 주소 모양이 아님: ' + url.slice(0, 80) };
  if (op === 'open' && !url) return { ok: false, error: 'open에는 url(화면 사전의 주소)이 필요' };
  if (url) {
    var sc = wtx_screen_(url);
    if (!sc) return { ok: false, error: '화면 사전에 없는 주소라 열지 않습니다: ' + url };
    if (sc.grade === '안 함') return { ok: false, error: '「' + sc.name + '」는 설정을 바꾸는 화면이라 넥스가 열지 않습니다' };
  }
  if (op === 'step') {
    var sb = String(job.button || '').replace(/\s+/g, ' ').trim();
    if (!WTX_STEP_OK_.test(sb) || WTX_STEP_NO_.test(sb)) return { ok: false, error: '넘기기 단추(다음·이전·세액계산·조회)만 누를 수 있습니다 — 신고·납부·신청은 세무사님 몫: ' + sb.slice(0, 30) };
    job.button = sb;
  }
  if (op === 'press') {
    var ap = htx_apTake_(job.ticket);
    if (!ap) return { ok: false, error: '승인 표가 없거나 지났습니다 — 신고·신청·등록·발급 단추는 세무사님 [승인] 뒤 10분 안에 한 번만 누릅니다' };
    if (ap.site !== 'wetax' || ap.menu !== url || ap.button !== String(job.button || '')) return { ok: false, error: '승인 표와 화면·단추가 다릅니다' };
    job.ticket = ap.t;
  }
  var id = 'w' + htx_id_().slice(1), c = CacheService.getScriptCache();
  var q = htx_qGet_(c);
  q.push({ id: id, site: 'wetax', op: op, menu: url, url: url, cond: job.cond || null, search: job.search || '', rows: job.rows || 60, fields: job.fields || null, button: job.button || '', ticket: job.ticket || '', at: Date.now() });
  c.put(HTX_Q_, JSON.stringify(q.slice(-10)), 120);
  return { ok: true, id: id, connSeen: !!c.get('htx_conn_seen') };
}
function wtx_wait_(id) { return htx_wait_(id); }

// 승인 표 — 화면 주소·단추 이름에 묶임(홈택스 표와 같은 캐시 모양 — 커넥터 apv가 그대로 확인)
function wtx_approve_(p) {
  p = p || {};
  var url = String(p.url || p.menu || ''), button = String(p.button || '').slice(0, 30);
  if (!WTX_PATH_RE_.test(url) || !button) return { ok: false, error: '화면 주소·단추가 필요' };
  if (/납부|결제|이체|로그아웃|회원정보/.test(button)) return { ok: false, error: '납부·결제·이체·로그아웃·회원정보 단추는 승인 표를 만들지 않습니다' };
  var sc = wtx_screen_(url); if (!sc || sc.grade === '안 함') return { ok: false, error: '넥스가 다루지 않는 화면입니다' };
  var t = 'ap' + Utilities.getUuid().replace(/-/g, '').slice(0, 20);
  var ap = { t: t, site: 'wetax', menu: url, button: button, what: String(p.what || '').slice(0, 200), by: String(p.by || '세무사님'), at: htx_now_() };
  CacheService.getScriptCache().put('htx_ap_' + t, JSON.stringify(ap), HTX_AP_TTL_);
  return { ok: true, ticket: t, ap: ap };
}

// 위택스 로그인이 풀렸으면 텔레그램 한 번(홈택스 알림과 따로)
function wtx_note_(res) {
  var P = PropertiesService.getScriptProperties();
  var st = res && res.need === 'login' ? 'login' : (res && res.ok ? 'ok' : 'err');
  P.setProperty('WTX_LAST', htx_now_() + ' ' + st);
  if (st !== 'login') { P.deleteProperty('WTX_LOGIN_TOLD'); return; }
  if (P.getProperty('WTX_LOGIN_TOLD')) return;
  P.setProperty('WTX_LOGIN_TOLD', htx_now_());
  try { if (govJob_('tg_ready_', [])) govJob_('tg_send_', ['🏛 위택스 로그인이 풀려 있어 넥스가 위택스를 읽지 못했습니다. 사무실 PC 크롬에서 세무대리인으로 다시 로그인해 주세요(인증서 암호는 넥스가 넣지 않습니다).', { silent: true }]); } catch (e) {}
}

// ---- 화면 사전 ----
function wtx_dict_() {
  var c = CacheService.getScriptCache(), v = c.get('wtx_dict');
  if (v) try { return JSON.parse(v); } catch (e) {}
  var txt = UrlFetchApp.fetch(WTX_DICT_URL_ + '?v=' + Date.now(), { muteHttpExceptions: true }).getContentText();
  var d = JSON.parse(txt);
  try { if (txt.length < 95000) c.put('wtx_dict', txt, 21600); } catch (e) {}
  return d;
}
function wtx_screen_(url) { var d = wtx_dict_(); return (d.screens || []).filter(function (s) { return s.url === url; })[0] || null; }
function wtx_find_(q) {
  var s = String(q || '').trim(); if (!s) return { ok: false, error: 'q(화면 이름 일부나 주소)가 필요' };
  var hits = (wtx_dict_().screens || []).filter(function (x) { return x.id === s || x.url === s || x.name.indexOf(s) >= 0 || x.path.indexOf(s) >= 0; }).slice(0, 15);
  return { ok: true, count: hits.length, screens: hits.map(function (x) { return { url: x.url, id: x.id, name: x.name, path: x.path, grade: x.grade, kind: x.kind, note: x.note || '' }; }) };
}
function wtx_menus_(part) {
  var p = String(part || '').trim(), out = {};
  (wtx_dict_().screens || []).forEach(function (x) { if (x.grade === '안 함') return; var top = x.path.split(' > ')[0]; if (p && top !== p && x.path.indexOf(p) < 0) return; (out[top] = out[top] || []).push(x.name + ' (' + x.grade + ')'); });
  return { ok: true, menus: out };
}
function wtx_status_() {
  var P = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
  return { ok: true, last: P.getProperty('WTX_LAST') || '', connRecent: !!c.get('htx_conn_seen'), loginTold: P.getProperty('WTX_LOGIN_TOLD') || '' };
}
