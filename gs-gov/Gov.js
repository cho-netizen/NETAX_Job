// ============================================================
// [2026-12-11] 세무관청 서버 — 홈택스(뒤에 위택스)를 넥스 도구로 부리는 GAS 프로젝트
// ------------------------------------------------------------
// 세무사님 12-11 「별도서버 승인」 · 「이 홈택스관련서버에 위택스도 넣어도 되겠지?」(위택스는 사전 협의 답 전엔 회계파일 만들기만) · 「홈택스관련만 모두 진행하라」
// job 서버가 구글 코드 크기 한도 가까이라(9.07MB) 홈택스 몫을 처음부터 이곳에 둔다. job 서버엔 가벼운 대리(gs-backend/HtxJob.js)만.
//
// 들어오는 길 둘:
//  ① job 서버 → 여기 { __govlink: { lk, fn, a } } — 연결 열쇠(lk)가 맞을 때만, GOV_FNS_ 안의 함수만.
//     처음 보는 열쇠는 job 서버에 한 번 물어(op:'verify') 맞으면 지문을 기억(GOV_LINK_HASH). 그 열쇠로 job 서버에도 되묻는다(govJob_ — GOV_JOB_FNS_만).
//  ② PC 크롬 NX 커넥터(1.10.0~) 직통 { action:'htx_conn' } — 커넥터 열쇠 지문이 맞을 때만(HometaxGov.js htx_conn_)
// 이 프로젝트에 비밀값은 없다(연결 열쇠는 job 서버가 처음 보낼 때 받아 이 서버 속성에만 둠). 고객 자료를 시트·드라이브에 남기지 않는다(답은 캐시 5분).
// 파일: Gov.js(입구) · HometaxGov.js(홈택스 도구 서버 쪽) · WetaxGov.js(위택스 도구 — 12-11 「속행하라」, 같은 일감 줄·커넥터 직통)
// ============================================================
var GOV_VERSION_ = '2026-12-11b';
var GOV_JOB_URL_ = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';
var GOV_FNS_ = ['htx_put_', 'htx_wait_', 'htx_find_', 'htx_status_', 'htx_approve_', 'wtx_put_', 'wtx_wait_', 'wtx_find_', 'wtx_menus_', 'wtx_status_', 'wtx_approve_'];
var GOV_JOB_FNS_ = ['htx_keyHas_', 'tg_send_', 'tg_ready_'];

function doGet(e) {
  // 편집기에서 doGet을 한 번 실행하면(e 없음) 구글 권한 승인 창이 뜬다 — 처음 설치할 때 한 번만.
  if (!e) { UrlFetchApp.fetch(GOV_JOB_URL_ + '?ping=1', { muteHttpExceptions: true }); CacheService.getScriptCache().put('gov_ping', '1', 60); PropertiesService.getScriptProperties().getProperty('x'); return; }
  return govJson_({ status: 'ok', server: 'job-gov', version: GOV_VERSION_ });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return govJson_({ error: '요청 형식 오류' }); }
  if (body && body.__govlink) return govJson_(govLinkIn_(body.__govlink));
  if (body && body.action === 'htx_conn') return govJson_(htx_conn_(body));
  return govJson_({ error: '허용되지 않은 요청입니다.' });
}

function govJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function govHash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))); }

function govLinkIn_(L) {
  if (!L || typeof L.lk !== 'string' || L.lk.length < 32 || L.lk.length > 200) return { error: '인증 실패' };
  if (!govLinkOk_(L.lk)) return { error: '인증 실패' };
  var fn = String(L.fn || ''), a = Array.isArray(L.a) ? L.a : [];
  if (fn === '__ver') return { r: GOV_VERSION_ };
  if (GOV_FNS_.indexOf(fn) === -1 || typeof globalThis[fn] !== 'function') return { error: '세무관청 서버에 없는 함수: ' + fn };
  try { return { r: JSON.parse(JSON.stringify(globalThis[fn].apply(null, a)) || 'null') }; }
  catch (e) { return { error: String(e && e.message || e).slice(0, 300) }; }
}

function govLinkOk_(lk) {
  var P = PropertiesService.getScriptProperties(), h = govHash_(lk);
  if (P.getProperty('GOV_LINK_HASH') === h) return true;
  var c = CacheService.getScriptCache(), n = Number(c.get('gov_link_try') || 0);
  if (n >= 10) return false;
  c.put('gov_link_try', String(n + 1), 600);
  var d = govJobPost_({ action: '__govlink', op: 'verify', lk: lk });
  if (!d || d.ok !== true) return false;
  P.setProperties({ GOV_LINK_HASH: h, GOV_LINK_KEY: lk });
  return true;
}

function govJobPost_(payload) {
  try {
    var res = UrlFetchApp.fetch(GOV_JOB_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify(payload), muteHttpExceptions: true });
    return JSON.parse(res.getContentText());
  } catch (e) { return { error: 'job 서버에 닿지 못함: ' + String(e && e.message || e).slice(0, 120) }; }
}

function govJob_(fn, args) {
  if (GOV_JOB_FNS_.indexOf(fn) === -1) throw new Error('job 서버에 되묻지 않는 함수: ' + fn);
  var lk = PropertiesService.getScriptProperties().getProperty('GOV_LINK_KEY');
  if (!lk) throw new Error('job 서버와 아직 연결되지 않음(job 서버가 먼저 한 번 불러야 함)');
  var d = govJobPost_({ action: '__govlink', op: 'call', lk: lk, fn: fn, a: args || [] });
  if (!d || d.error) throw new Error('job 서버: ' + String(d && d.error || '답 없음'));
  return d.r;
}
