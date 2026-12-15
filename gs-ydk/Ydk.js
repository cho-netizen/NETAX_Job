// ============================================================
// [2026-12-11] 양도코리아 서버 — PC에 깔린 양도코리아(윈도 프로그램)를 넥스 도구로 읽는 GAS 프로젝트
// ------------------------------------------------------------
// 세무사님 12-11 「양도코리아관련하여 허락한다」 → 「양도코리아관련을 홈택스서버에 붙인다고? 별도서버에 해야 하는 거 아닌가?」 → 「별도서버에 구축하라」
// 홈택스·위택스(세무관청 서버 gs-gov)와 섞지 않고 따로 둔다 — 양도코리아는 관청 누리집이 아니라 PC 프로그램이고, 손도 크롬 커넥터가 아니라
// PC의 「넥스 양도코리아 손」(C:\Program Files\NX_YDK\nx_ydk_hand.ps1, 작업 스케줄러 「NX 양도코리아 손」)이다. 고침·배포·고장이 서로 번지지 않게.
//
// 들어오는 길 둘:
//  ① job 서버 → 여기 { __ydklink: { lk, fn, a } } — 연결 열쇠(lk)가 맞을 때만, YDK_FNS_ 안의 함수만.
//     처음 보는 열쇠는 job 서버에 한 번 물어(action:'__ydklink', op:'verify') 맞으면 지문을 기억(YDK_LINK_HASH).
//  ② PC 손 프로그램 { action:'ydk_take' | 'ydk_give', key, … } — 손 열쇠 지문이 맞을 때만(ydk_hand_).
//     손 열쇠는 PC C:\ProgramData\NX_YDK\conn.json 에만 있고, 이 서버엔 지문(SHA-256, base64url)만 둔다(YDK_HAND_HASHES_ 또는 스크립트 속성 YDK_HAND_HASH).
// 하는 일 — 넥스가 양도코리아를 부림(12-15 세무사님 「모두 알아서 해야 하는데」·「을지문덕 사건 처리하면서 양도코리아로 신고하라 라고 하면
//   임무 완수를 할 수 있나?」 → 「맞다」): 창 목록(windows)·글자 읽기(read)·자식 창(children)·화면 읽기(uia)·살아 있나(ping)·켜기(start)
//   · 누르기 open(글자)·tap(자리) · 칸 넣기 fill(칸 이름)·type · 고르기 pick · 글쇠 key · 창 닫기 close · esc · 굴리기 wheel.
//   문(손 프로그램 Gate와 두 겹): 원격·이택스·결제·구독·로그아웃·비밀번호·인증서는 늘 안 누름 /
//   마감(마감저장·해제)·전자신고 파일·지우기·백업/복원/초기화·업데이트는 세무사님 [실행] 표(ydk_approve_, 10분·한 번)가 있어야.
//   비밀번호·인증서 칸에는 글자를 넣지 않는다(파일 비밀번호·인증서 암호는 세무사님).
// 고객 자료를 시트·드라이브에 남기지 않는다(읽은 결과는 캐시 5분 — 넥스가 받아 가면 지움).
// 파일: Ydk.js 하나
// ============================================================
var YDK_VERSION_ = '2026-12-15d';
var YDK_JOB_URL_ = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';
var YDK_FNS_ = ['ydk_put_', 'ydk_wait_', 'ydk_status_', 'ydk_approve_'];
// 손 열쇠 지문(SHA-256 base64url) — 열쇠 자체는 PC conn.json 에만. 바꾸려면 새 열쇠를 PC에 두고 여기 지문을 바꾸거나 스크립트 속성 YDK_HAND_HASH 에 넣는다.
var YDK_HAND_HASHES_ = ['LuNQ5esKmFVZuATShERx3N8enPSFa4FSufWMQGYCmlc']; // 12-15 사무실 PC(세무사님 「권장대로」) — 지문만, 열쇠는 PC conn.json 에만
var YDK_OPS_ = { ping: 1, windows: 1, read: 1, children: 1, uia: 1, gettext: 1, start: 1, open: 1, tap: 1, fill: 1, type: 1, pick: 1, key: 1, close: 1, esc: 1, wheel: 1 };
// 문 — 손 프로그램 $NEVER·$NEEDOK 와 같게(두 겹)
var YDK_NEVER_ = /원격|이택스|결제|구독|인증취소|로그아웃|탈퇴|비밀번호|암호|인증서/;
var YDK_NEEDOK_ = /마감|전자신고\s*파일|전자신고파일|파일\s*작성|파일을\s*생성|삭제|지우기|초기화|백업|복원|업데이트|데이터\s*관리/;
var YDK_KEYS_ = ['TAB', 'SHIFT+TAB', 'ENTER', 'ESC', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'PGUP', 'PGDN', 'HOME', 'END', 'SPACE'];
var YDK_AP_TTL_ = 600;         // 세무사님 [실행] 표 10분·한 번
var YDK_Q_ = 'ydk_q';          // 걸어 둔 일감(캐시 120초)
var YDK_WAIT_CAP_ = 40000;     // 한 번에 기다리는 한도(ms) — job 바깥 호출 60초 한도 안
var YDK_SEEN_ = 'ydk_seen';    // 손 프로그램이 다녀간 때(캐시 120초)

function doGet(e) {
  // 편집기에서 doGet 을 한 번 실행하면(e 없음) 구글 권한 승인 창이 뜬다 — 처음 설치할 때 한 번만.
  if (!e) { UrlFetchApp.fetch(YDK_JOB_URL_ + '?ping=1', { muteHttpExceptions: true }); CacheService.getScriptCache().put('ydk_ping', '1', 60); PropertiesService.getScriptProperties().getProperty('x'); return; }
  return ydkJson_({ status: 'ok', server: 'job-ydk', version: YDK_VERSION_ });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return ydkJson_({ error: '요청 형식 오류' }); }
  if (body && body.__ydklink) return ydkJson_(ydkLinkIn_(body.__ydklink));
  if (body && (body.action === 'ydk_take' || body.action === 'ydk_give')) return ydkJson_(ydk_hand_(body));
  return ydkJson_({ error: '허용되지 않은 요청입니다.' });
}

function ydkJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function ydkHash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))).replace(/=+$/, ''); } // 끝 「=」는 떼고 견줌(PC·node 는 붙이지 않음)
function ydkNow_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }

// ---- ① job 서버 연결 ----
function ydkLinkIn_(L) {
  if (!L || typeof L.lk !== 'string' || L.lk.length < 32 || L.lk.length > 200) return { error: '인증 실패' };
  if (!ydkLinkOk_(L.lk)) return { error: '인증 실패' };
  var fn = String(L.fn || ''), a = Array.isArray(L.a) ? L.a : [];
  if (fn === '__ver') return { r: YDK_VERSION_ };
  if (YDK_FNS_.indexOf(fn) === -1 || typeof globalThis[fn] !== 'function') return { error: '양도코리아 서버에 없는 함수: ' + fn };
  try { return { r: JSON.parse(JSON.stringify(globalThis[fn].apply(null, a)) || 'null') }; }
  catch (e) { return { error: String(e && e.message || e).slice(0, 300) }; }
}
function ydkLinkOk_(lk) {
  var P = PropertiesService.getScriptProperties(), h = ydkHash_(lk);
  if (P.getProperty('YDK_LINK_HASH') === h) return true;
  var c = CacheService.getScriptCache(), n = Number(c.get('ydk_link_try') || 0);
  if (n >= 10) return false;
  c.put('ydk_link_try', String(n + 1), 600);
  var d;
  try { d = JSON.parse(UrlFetchApp.fetch(YDK_JOB_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ action: '__ydklink', op: 'verify', lk: lk }), muteHttpExceptions: true }).getContentText()); }
  catch (e) { return false; }
  if (!d || d.ok !== true) return false;
  P.setProperty('YDK_LINK_HASH', h);
  return true;
}

// ---- 넥스(job) → 일감 걸기·기다리기 ----
function ydk_put_(job) {
  job = job || {};
  var op = String(job.op || '');
  if (!YDK_OPS_[op]) return { ok: false, error: '양도코리아 도구가 모르는 동작: ' + op };
  var j = { id: 'y' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), op: op, at: Date.now() };
  if (op !== 'ping' && op !== 'windows' && op !== 'start') {
    var h = Number(job.hwnd);
    if (!(h > 0) || h !== Math.floor(h)) return { ok: false, error: '창 번호(hwnd)가 필요 — 먼저 windows 로 창 목록을 보세요' };
    j.hwnd = h;
  }
  var num = function (k, lo, hi) { if (job[k] != null && isFinite(Number(job[k]))) j[k] = Math.max(lo, Math.min(hi, Math.round(Number(job[k])))); };
  if (job.wait != null) num('wait', 200, 15000);
  if (op === 'open' || op === 'pick') {
    var tx = String(op === 'open' ? job.text || '' : job.option || '').trim(), tw = tx.replace(/\s/g, '');
    if (!tw) return { ok: false, error: op === 'open' ? '누를 글자(text)가 필요 — read lines:true 로 화면 글자를 먼저 보세요' : '고를 글자(option)가 필요' };
    if (tw.length > 60) return { ok: false, error: '글자가 너무 김' };
    if (YDK_NEVER_.test(tw)) return { ok: false, error: '「' + tx + '」는 넥스가 누르지 않습니다(원격·바깥·결제·로그아웃·비밀번호류)' };
    if (op === 'open') j.text = tx; else { j.option = tx; if (job.label) j.label = String(job.label).slice(0, 40); else { num('x', 0, 4000); num('y', 0, 4000); if (j.x == null) return { ok: false, error: 'pick 은 칸 이름(label) 또는 자리(x·y)가 필요' }; } }
    if (job.nth && Number(job.nth) >= 1 && Number(job.nth) <= 20) j.nth = Math.floor(Number(job.nth));
    if (job.double) j.double = true;
    ['x0', 'x1', 'y0', 'y1'].forEach(function (k) { num(k, 0, 4000); });
  }
  if (op === 'tap') { num('x', 0, 4000); num('y', 0, 4000); if (j.x == null || j.y == null) return { ok: false, error: 'tap 은 창 안 자리 x·y 가 필요(read lines:true 의 글자 자리 또는 화면 사전)' }; if (job.double) j.double = true; }
  if (op === 'fill') {
    var lb = String(job.label || '').trim(); if (!lb) return { ok: false, error: 'fill 은 칸 이름(label)이 필요' };
    if (YDK_NEVER_.test(lb.replace(/\s/g, ''))) return { ok: false, error: '비밀번호·인증서 칸은 넥스가 넣지 않습니다(세무사님)' };
    j.label = lb.slice(0, 40); j.value = String(job.value == null ? '' : job.value).slice(0, 300); if (job.tab) j.tab = true;
    if (job.nth && Number(job.nth) >= 1 && Number(job.nth) <= 20) j.nth = Math.floor(Number(job.nth));
    ['x0', 'x1', 'y0', 'y1'].forEach(function (k) { num(k, 0, 4000); });
  }
  if (op === 'type') { j.text = String(job.text == null ? '' : job.text).slice(0, 300); if (job.tab) j.tab = true; if (job.clear) j.clear = true; }
  if (op === 'key') { var ky = String(job.key || '').toUpperCase(); if (YDK_KEYS_.indexOf(ky) === -1) return { ok: false, error: 'key 는 ' + YDK_KEYS_.join('·') + ' 가운데 하나' }; j.key = ky; num('n', 1, 20); }
  // 세무사님 [실행] 표 — 마감·전자신고 파일·지우기처럼 문에서 멈추는 일(ydk_approve_ 가 만든 표, 10분·한 번)
  if (job.ticket) {
    var ap = ydkApTake_(job.ticket); if (!ap) return { ok: false, error: '세무사님 [실행] 표가 없거나 지났습니다(10분·한 번) — 카드를 다시' };
    j.approved = true; j.aptext = ap.text || '';
  } else if (op === 'open' && YDK_NEEDOK_.test(j.text.replace(/\s/g, ''))) return { ok: false, need: 'approval', error: '「' + j.text + '」는 세무사님 [실행] 뒤에만 누릅니다(마감·전자신고 파일·지우기·백업/복원·업데이트) — job_propose_action yangdo_press 카드로' };
  if (op === 'wheel') {
    var nn = Math.round(Number(job.n) || 0); if (!nn) return { ok: false, error: '굴릴 칸 수(n)가 필요 — 아래로 −, 위로 +' };
    j.n = Math.max(-30, Math.min(30, nn));
    ['x', 'y'].forEach(function (k) { if (job[k] != null && isFinite(Number(job[k]))) j[k] = Math.max(0, Math.round(Number(job[k]))); });
  }
  if (op === 'read') {
    ['x0', 'x1', 'y0', 'y1'].forEach(function (k) { if (job[k] != null && isFinite(Number(job[k]))) j[k] = Math.max(0, Math.round(Number(job[k]))); });
    if (job.lines) j.lines = true;
    if (job.scale && Number(job.scale) >= 1 && Number(job.scale) <= 4) j.scale = Number(job.scale);
  }
  var c = CacheService.getScriptCache(), q = ydkQ_(c);
  q.push(j);
  c.put(YDK_Q_, JSON.stringify(q.slice(-10)), 120);
  return { ok: true, id: j.id, handSeen: !!c.get(YDK_SEEN_) };
}
// 세무사님 [실행] 표 — job 서버가 로그인 표 확인 뒤(카드 [실행]) 부른다. 10분·한 번
function ydk_approve_(p) {
  p = p || {};
  var tx = String(p.text || '').trim().slice(0, 60); if (!tx) return { ok: false, error: '누를 곳 글자가 필요' };
  if (YDK_NEVER_.test(tx.replace(/\s/g, ''))) return { ok: false, error: '그 곳은 [실행]으로도 누르지 않습니다' };
  var t = 'ya' + Utilities.getUuid().replace(/-/g, '').slice(0, 20);
  CacheService.getScriptCache().put('ydk_ap_' + t, JSON.stringify({ text: tx, what: String(p.what || '').slice(0, 300), by: String(p.by || '세무사님'), at: ydkNow_() }), YDK_AP_TTL_);
  return { ok: true, ticket: t };
}
function ydkApTake_(t) {
  t = String(t || ''); if (!/^ya[0-9a-f]{20}$/.test(t)) return null;
  var c = CacheService.getScriptCache(), v = c.get('ydk_ap_' + t); if (!v) return null;
  c.remove('ydk_ap_' + t); try { return JSON.parse(v); } catch (e) { return null; }
}
function ydkQ_(c) { try { var a = JSON.parse(c.get(YDK_Q_) || '[]'); return Array.isArray(a) ? a.filter(function (j) { return Date.now() - j.at < 120000; }) : []; } catch (e) { return []; } }

// 답 기다리기 — 40초씩. 못 받으면 { __ydkwait: id } (job 서버가 이어 기다림)
function ydk_wait_(id) {
  var c = CacheService.getScriptCache(), end = Date.now() + YDK_WAIT_CAP_;
  while (Date.now() < end) {
    var r = c.get('ydk_r_' + id);
    if (r) { c.remove('ydk_r_' + id); try { return JSON.parse(r); } catch (e) { return { ok: false, error: '답 모양이 틀림' }; } }
    Utilities.sleep(1000);
  }
  var still = ydkQ_(c).some(function (j) { return j.id === id; });
  if (still && !c.get(YDK_SEEN_)) return { ok: false, need: 'hand', error: 'PC 손 프로그램이 오지 않습니다 — 손은 양도코리아가 켜져 있으면 30초마다, 꺼져 있으면 1분마다 묻습니다. 사무실 PC가 켜져 있고 작업 스케줄러 「NX 양도코리아 손」이 돌고 있는지 확인' };
  return { __ydkwait: id };
}

function ydk_status_() {
  var P = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
  var last = {}; try { last = JSON.parse(P.getProperty('YDK_LAST') || '{}'); } catch (e) {}
  return { ok: true, version: YDK_VERSION_, handRecent: !!c.get(YDK_SEEN_), last: last, keyed: ydkHandHashes_().length > 0, queued: ydkQ_(c).length };
}

// ---- ② PC 손 프로그램 입구 ----
function ydkHandHashes_() {
  var p = PropertiesService.getScriptProperties().getProperty('YDK_HAND_HASH');
  return YDK_HAND_HASHES_.concat(p ? String(p).split(',').map(function (s) { return s.trim(); }).filter(String) : []);
}
function ydk_hand_(body) {
  var key = String(body && body.key || '');
  if (!/^[A-Za-z0-9_-]{40,128}$/.test(key)) return { ok: false, error: '열쇠가 없음' };
  var c = CacheService.getScriptCache();
  var n = Number(c.get('ydk_key_bad') || 0);
  if (n >= 30) return { ok: false, error: '잠시 뒤 다시' };
  if (ydkHandHashes_().indexOf(ydkHash_(key)) === -1) { c.put('ydk_key_bad', String(n + 1), 600); return { ok: false, error: '열쇠가 맞지 않음' }; }
  c.put(YDK_SEEN_, String(Date.now()), 120);
  if (body.action === 'ydk_take') {
    PropertiesService.getScriptProperties().setProperty('YDK_LAST', JSON.stringify({ at: ydkNow_(), pc: String(body.pc || '').slice(0, 40), ver: String(body.ver || '').slice(0, 20), ydk: Number(body.ydk) || 0 }));
    var q = ydkQ_(c);
    if (!q.length) return { ok: true, jobs: [] };
    var take = q.slice(0, 3);
    c.put(YDK_Q_, JSON.stringify(q.slice(3)), 120);
    return { ok: true, jobs: take.map(function (j) { var o = {}; Object.keys(j).forEach(function (k) { if (k !== 'at') o[k] = j[k]; }); return o; }) };
  }
  // ydk_give
  var id = String(body.id || '');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return { ok: false, error: 'id 없음' };
  var res = body.result || {}, s = JSON.stringify(res);
  if (s.length > 95000) { // 캐시 한 칸 한도(100KB) — 잘라서 깨진 글을 넘기지 않고, 줄을 덜어 낸 뒤 「잘림」 표시
    delete res.lines;
    ['rows', 'items', 'children', 'windows'].forEach(function (k) { while (Array.isArray(res[k]) && res[k].length && JSON.stringify(res).length > 95000) { res[k] = res[k].slice(0, Math.floor(res[k].length * 0.7)); res.cut = true; } });
    s = JSON.stringify(res);
    if (s.length > 95000) s = JSON.stringify({ id: id, ok: false, err: '결과가 너무 큼 — 범위(x0·x1·y0·y1)를 좁혀 다시' });
  }
  c.put('ydk_r_' + id, s, 300);
  return { ok: true };
}
