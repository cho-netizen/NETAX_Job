// ============================================================
// [2026-12-11] 넥스 도구 「홈택스」 — 세무관청 서버 쪽(일감 줄·커넥터 입구·화면 사전·승인 표)
// 세무사님 12-10 「홈택스든 위텍스든 모두 넥스시스템에서 제어한다」 → 12-11 「별도서버 승인」 → 「홈택스관련만 모두 진행하라」
//  · 넥스(job 서버 htx_nex_) → 여기 htx_put_ 으로 일감을 캐시에 걸고 htx_wait_ 로 40초씩 기다림(job 바깥 호출 60초 한도).
//  · PC 크롬 NX 커넥터(1.10.0~) → 여기 htx_conn_ 직통: 열쇠 지문이 맞을 때만 일감 받기(poll)·답 돌려주기(done)·승인 표 받기(apv).
//    열쇠는 위하고 직통 열쇠(whk_)와 같은 것 — 지문을 job 서버(→ 기장 서버 bkwt_keyHas_)에 한 번 물어 6시간 기억.
//  · 등급(계획서 2-3): 가 읽기(status·menu·open·read) / 나 되돌릴 수 있는 쓰기(fill — 칸 채우기·임시저장 전까지) / 다 늘 승인(press — 발급·제출 단추).
//    다 등급은 세무사님이 넥스 창 카드·텔레그램 [승인]으로 표를 만들어야(htx_approve_, 10분·한 번) 커넥터가 누른다. 개발 중 실제 제출 0건(12-09 원칙).
//  · 세무사님 계정은 세무사님 것 — 로그인·인증서 암호·비밀번호·주민번호는 넣지 않는다(커넥터에 그 길이 없음).
// ============================================================
var HTX_Q_ = 'htx_q';          // 걸어 둔 일감(캐시, 120초)
var HTX_WAIT_CAP_ = 40000;     // 한 번에 기다리는 한도(ms)
var HTX_KEYS_ = 'HTX_KEY_OK';  // 확인된 커넥터 열쇠 지문(스크립트 속성, 6시간)
var HTX_LAST_ = 'HTX_LAST';    // 마지막으로 커넥터가 다녀간 때·홈택스 상태
var HTX_AP_TTL_ = 600;         // 승인 표 10분
var HTX_DICT_URL_ = 'https://job.netax.kr/app/hometax-screens.json';
var HTX_OPS_ = { status: '가', menu: '가', open: '가', read: '가', fill: '나', upload: '나', verify: '나', press: '다' }; // verify = 검증 단추만(12-25 세무사님 「홈택스는 파일검증까지 만이다」)
var HTX_VERIFY_OK_ = /^(형식|내용|전자\s*파일|파일)?\s*(검증|검증하기|검증결과\s*(조회|보기)?|오류\s*(내역\s*)?(조회|보기))$/, HTX_VERIFY_NO_ = /제출|신고하기|발급|납부|신청|전송|취소|삭제|저장/; // upload = 파일 칸에 PC 파일 넣기(제출은 press) — 12-15 양도코리아 전자신고 파일·첨부서류
// 올릴 수 있는 파일 — 양도코리아 전자신고 파일(C:\ERSDATA)과 드라이브 고객사건 폴더 파일만(다른 PC 파일은 거절)
var HTX_UP_OK_ = /^(C:\\ERSDATA\\[^\\\/:*?"<>|]{1,120}|J:\\내 드라이브\\고객사건\\[^:*?"<>|]{1,400})$/;

function htx_now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }
function htx_hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8).map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join(''); }
function htx_id_() { return 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

// ---- 넥스(job 서버) → 일감 걸기 ----
function htx_put_(job) {
  job = job || {};
  var op = String(job.op || '');
  if (!HTX_OPS_[op]) return { ok: false, error: '홈택스 도구가 모르는 동작: ' + op };
  if (op === 'press') {
    var ap = htx_apTake_(job.ticket);
    if (!ap) return { ok: false, error: '승인 표가 없거나 지났습니다 — 발급·제출 단추는 세무사님 [승인] 뒤 10분 안에 한 번만 누릅니다' };
    if (ap.menu !== String(job.menu || '') || ap.button !== String(job.button || '')) return { ok: false, error: '승인 표와 화면·단추가 다릅니다' };
    job.ticket = ap.t;
  }
  if (op === 'verify') {
    var vb = String(job.button || '').replace(/\s+/g, ' ').trim();
    if (!HTX_VERIFY_OK_.test(vb) || HTX_VERIFY_NO_.test(vb)) return { ok: false, error: '검증 단추만 누를 수 있습니다(제출·신고·발급은 승인 카드) — ' + vb.slice(0, 30) };
    job.button = vb;
  }
  if (op === 'upload') {
    var fl = (Array.isArray(job.files) ? job.files : []).map(String).filter(function (p) { return HTX_UP_OK_.test(p) && p.indexOf('..') < 0; });
    if (!fl.length || fl.length !== (job.files || []).length) return { ok: false, error: '올릴 파일은 C:\\ERSDATA(양도코리아 전자신고 파일)와 드라이브 고객사건 폴더 것만' };
    job.fields = { files: fl.slice(0, 10), near: String(job.near || '').slice(0, 40) };
  }
  var id = htx_id_(), c = CacheService.getScriptCache();
  var q = htx_qGet_(c); q.push({ id: id, op: op, menu: job.menu || '', cond: job.cond || null, search: job.search || '', rows: job.rows || 60, q: job.q || '', fields: job.fields || null, button: job.button || '', ticket: job.ticket || '', at: Date.now() });
  c.put(HTX_Q_, JSON.stringify(q.slice(-10)), 120);
  return { ok: true, id: id, connSeen: !!c.get('htx_conn_seen') };
}
function htx_qGet_(c) { try { var a = JSON.parse(c.get(HTX_Q_) || '[]'); return Array.isArray(a) ? a.filter(function (j) { return Date.now() - j.at < 120000; }) : []; } catch (e) { return []; } }

// 답 기다리기 — 40초씩. 못 받으면 { __htwait: id } (job 서버가 이어 기다림)
function htx_wait_(id) {
  var c = CacheService.getScriptCache(), end = Date.now() + HTX_WAIT_CAP_;
  while (Date.now() < end) {
    var r = c.get('htx_r_' + id);
    if (r) { c.remove('htx_r_' + id); try { return JSON.parse(r); } catch (e) { return { ok: false, error: '답 모양이 틀림' }; } }
    Utilities.sleep(1000);
  }
  var still = htx_qGet_(c).some(function (j) { return j.id === id; });
  if (still && !c.get('htx_conn_seen')) return { ok: false, need: 'connector', error: '커넥터가 오지 않습니다 — 사무실 PC 크롬이 켜져 있고 NX 커넥터 1.10.0 이상이 깔려 있어야 합니다' };
  return { __htwait: id };
}

// ---- 커넥터 → 직통 입구 ----
function htx_conn_(body) {
  var ck = String(body && body.ckey || '');
  if (!/^whk_[0-9a-f]{64}$/.test(ck)) return { ok: false, error: '열쇠가 없음' };
  if (!htx_keyOk_(htx_hash_(ck))) return { ok: false, error: '열쇠가 맞지 않음' };
  var c = CacheService.getScriptCache();
  c.put('htx_conn_seen', String(Date.now()), 90);
  var op = String(body.op || '');
  if (op === 'poll') {
    var end = Date.now() + 15000;
    while (true) {
      var q = htx_qGet_(c);
      if (q.length) { var job = q.shift(); c.put(HTX_Q_, JSON.stringify(q), 120); return { ok: true, job: job }; }
      if (Date.now() >= end) return { ok: true, job: null };
      Utilities.sleep(1500);
    }
  }
  if (op === 'done') {
    var id = String(body.id || '').slice(0, 40); if (!id) return { ok: false, error: 'id 없음' };
    var res = body.result || {};
    c.put('htx_r_' + id, JSON.stringify(res).slice(0, 95000), 300);
    if (res && res.site === 'wetax' && typeof wtx_note_ === 'function') wtx_note_(res); else htx_note_(res); // [12-11] 위택스 일감 답은 위택스 알림으로
    return { ok: true };
  }
  if (op === 'apv') { // 커넥터가 다 등급 단추를 누르기 직전 — 표가 지금도 살아 있는지(한 번 쓰면 없어짐)
    var t = String(body.ticket || ''); var v = c.get('htx_apused_' + t);
    return v ? { ok: true, ap: JSON.parse(v) } : { ok: false, error: '승인 표 없음' };
  }
  return { ok: false, error: '모르는 요청' };
}

// 커넥터 열쇠 — 지문이 6시간 안에 확인된 것이면 통과. 처음 보는 지문은 job 서버에 묻는다(10분에 20번까지)
function htx_keyOk_(h) {
  var P = PropertiesService.getScriptProperties(), now = Date.now(), list = [];
  try { list = JSON.parse(P.getProperty(HTX_KEYS_) || '[]'); } catch (e) {}
  list = list.filter(function (k) { return now - k.at < 6 * 3600000; });
  if (list.some(function (k) { return k.h === h; })) return true;
  var c = CacheService.getScriptCache(), n = Number(c.get('htx_key_try') || 0);
  if (n >= 20) return false;
  c.put('htx_key_try', String(n + 1), 600);
  var ok = false; try { ok = govJob_('htx_keyHas_', [h]) === true; } catch (e) { ok = false; }
  if (ok) { list.push({ h: h, at: now }); P.setProperty(HTX_KEYS_, JSON.stringify(list.slice(-5))); }
  return ok;
}

// 홈택스 로그인이 풀렸으면 텔레그램 한 번(계획서 ㉱ — 넥스는 아무것도 누르지 않음)
function htx_note_(res) {
  var P = PropertiesService.getScriptProperties();
  var st = res && res.need === 'login' ? 'login' : (res && res.ok ? 'ok' : 'err');
  P.setProperty(HTX_LAST_, htx_now_() + ' ' + st);
  if (st !== 'login') { P.deleteProperty('HTX_LOGIN_TOLD'); return; }
  if (P.getProperty('HTX_LOGIN_TOLD')) return;
  P.setProperty('HTX_LOGIN_TOLD', htx_now_());
  try { if (govJob_('tg_ready_', [])) govJob_('tg_send_', ['🏛 홈택스 로그인이 풀려 있어 넥스가 홈택스를 읽지 못했습니다. 사무실 PC 크롬에서 세무대리인으로 다시 로그인해 주세요(인증서 암호는 넥스가 넣지 않습니다).', { silent: true }]); } catch (e) {}
}

// ---- 승인 표(다 등급) — 세무사님이 넥스 창 카드·텔레그램 [승인]으로 만듦(job 서버가 로그인 표 확인 뒤 부름) ----
function htx_approve_(p) {
  p = p || {};
  var menu = String(p.menu || '').replace(/\D/g, ''), button = String(p.button || '').slice(0, 30);
  if (!menu || !button) return { ok: false, error: '화면·단추가 필요' };
  var t = 'ap' + Utilities.getUuid().replace(/-/g, '').slice(0, 20);
  var ap = { t: t, menu: menu, button: button, what: String(p.what || '').slice(0, 200), by: String(p.by || '세무사님'), at: htx_now_() };
  CacheService.getScriptCache().put('htx_ap_' + t, JSON.stringify(ap), HTX_AP_TTL_);
  return { ok: true, ticket: t, ap: ap };
}
function htx_apTake_(t) {
  t = String(t || ''); if (!t) return null;
  var c = CacheService.getScriptCache(), v = c.get('htx_ap_' + t); if (!v) return null;
  c.remove('htx_ap_' + t); c.put('htx_apused_' + t, v, 300);
  try { return JSON.parse(v); } catch (e) { return null; }
}

// ---- 화면 사전(app/hometax-screens.json — 12-10 깊은 훑기, 칸·단추·표 칸 이름과 등급만) ----
function htx_dict_() {
  var c = CacheService.getScriptCache(), parts = [], n = Number(c.get('htx_dict_n') || 0);
  if (n) { for (var i = 0; i < n; i++) { var p = c.get('htx_dict_' + i); if (p == null) { parts = null; break; } parts.push(p); } if (parts) try { return JSON.parse(parts.join('')); } catch (e) {} }
  var txt = UrlFetchApp.fetch(HTX_DICT_URL_ + '?v=' + Date.now(), { muteHttpExceptions: true }).getContentText();
  var d = JSON.parse(txt), step = 90000, k = Math.ceil(txt.length / step);
  try { for (var j = 0; j < k; j++) c.put('htx_dict_' + j, txt.slice(j * step, (j + 1) * step), 21600); c.put('htx_dict_n', String(k), 21600); } catch (e) {}
  return d;
}
function htx_find_(q) {
  var d = htx_dict_(), s = String(q || '').trim(); if (!s) return { ok: false, error: 'q(화면 이름 일부나 메뉴 번호)가 필요' };
  var hits = d.screens.filter(function (x) { return x.id === s || x.name.indexOf(s) >= 0 || x.path.indexOf(s) >= 0; }).slice(0, 15);
  var grade = function (b) { var m = /\[(가|나|다|\?)\]$/.exec(b); return m ? m[1] : '?'; };
  return { ok: true, count: hits.length, screens: hits.map(function (x) { return { menu: x.id, name: x.name, path: x.path, conds: x.sel.concat(x.inp.filter(function (s) { return !/주민|비밀/.test(s); })), grid: x.grid, tabs: x.tabs, buttons: x.btn.map(function (b) { return { name: b.replace(/\s*\[[^\]]*\]$/, ''), grade: grade(b) }; }) }; }), unread: d.unread.filter(function (u) { return u[0] === s || u[1].indexOf(s) >= 0; }).slice(0, 5) };
}
function htx_status_() {
  var P = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
  return { ok: true, last: P.getProperty(HTX_LAST_) || '', connRecent: !!c.get('htx_conn_seen'), loginTold: P.getProperty('HTX_LOGIN_TOLD') || '' };
}
