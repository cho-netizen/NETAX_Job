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
// 하는 일은 읽기뿐: 창 목록(windows)·창 그림 글자 읽기(read)·자식 창 목록(children)·화면 읽기 목록(uia)·살아 있나(ping).
//   누르기·글쇠·글자 넣기는 이 서버가 일감으로 받지 않고, 손 프로그램도 넥스 서버 일감으로는 거절한다(손 프로그램 REMOTE_OK).
// 고객 자료를 시트·드라이브에 남기지 않는다(읽은 결과는 캐시 5분 — 넥스가 받아 가면 지움).
// 파일: Ydk.js 하나
// ============================================================
var YDK_VERSION_ = '2026-12-15a';
var YDK_JOB_URL_ = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';
var YDK_FNS_ = ['ydk_put_', 'ydk_wait_', 'ydk_status_'];
// 손 열쇠 지문(SHA-256 base64url) — 열쇠 자체는 PC conn.json 에만. 바꾸려면 새 열쇠를 PC에 두고 여기 지문을 바꾸거나 스크립트 속성 YDK_HAND_HASH 에 넣는다.
var YDK_HAND_HASHES_ = ['LuNQ5esKmFVZuATShERx3N8enPSFa4FSufWMQGYCmlc']; // 12-15 사무실 PC(세무사님 「권장대로」) — 지문만, 열쇠는 PC conn.json 에만
var YDK_OPS_ = { ping: 1, windows: 1, read: 1, children: 1, uia: 1, start: 1 }; // start = 꺼져 있는 양도코리아 켜기(12-15 세무사님 「꺼져있는 양코를 넥스가 켤 수 있어야 한다」)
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
  if (!YDK_OPS_[op]) return { ok: false, error: '양도코리아 도구는 읽기만 합니다 — 모르는 동작: ' + op };
  var j = { id: 'y' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), op: op, at: Date.now() };
  if (op !== 'ping' && op !== 'windows' && op !== 'start') {
    var h = Number(job.hwnd);
    if (!(h > 0) || h !== Math.floor(h)) return { ok: false, error: '창 번호(hwnd)가 필요 — 먼저 windows 로 창 목록을 보세요' };
    j.hwnd = h;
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
