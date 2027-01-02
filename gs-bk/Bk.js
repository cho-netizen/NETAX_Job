// ============================================================
// [2026-12-10] 기장 서버 — 기장대행·위하고(Bookkeep*.js·Wehago*.js·BizVatJob.js)만 도는 GAS 프로젝트
// ------------------------------------------------------------
// 세무사님 「분리하라」(12-10) — job 서버가 구글 코드 크기 한도(약 10MB)에 닿아 위하고 7단계를 못 올림. 기장 몫을 떼어 이곳으로.
// 사업 세액계산(일반 서비스)은 job 서버에 남는다(세무사님 12-08 「사업자의 세액계산은 기존 서비스의 확장차원」).
//
// 들어오는 길 넷:
//  ① job 서버 → 여기 { __bklink: { lk, fn, a } } — 연결 열쇠(lk)가 맞을 때만, BK_FNS_ 안의 함수만(job 서버 bk-remote/BkRemote.js bkRemote_)
//     처음 보는 열쇠는 job 서버에 한 번 물어 맞으면 그 지문을 기억(BK_LINK_HASH). 그 열쇠로 job 서버에도 되묻는다(bkJob_).
//  ② 화면(job.netax.kr/app/) → 여기 { __manageBatch: [{ fn:'manageApp_call', args:[action, payload, token] }] } — 로그인 표를 job 서버에 물어 확인(금융 서버와 같음)
//  ③ 자기 예약 — 5분마다 bkTickRun_(서류 읽기·기장 이음챗·대장 서류), 새벽 2시 bkNightRun_(사업자 상태)
//  ④ PC 크롬 NX 커넥터 직통 { action:'bkwt_conn' } — 커넥터 열쇠 지문이 맞을 때만(12-10, 1.9.64~)
// 처음 연결 때 한 번: job 서버의 기장 스크립트 속성(BK·bk로 시작 + BK_PROP_NAMES_)을 옮겨 오고(bkMigrate_), 예약을 건다(bkEnsureTriggers_).
// 이 프로젝트에 비밀값은 없다(연결 열쇠는 job 서버가 처음 보낼 때 받아 이 서버 속성에만 둠).
// 파일: Bk.js(입구, 손으로 고침) · Generated.js·Seams.js·src/*(node tools/build-bk.js 가 gs-backend에서 만듦 — 직접 고치지 말 것)
// ============================================================
var BK_VERSION_ = '2026-12-10b';

function doGet(e) {
  // 편집기에서 doGet을 한 번 실행하면(e 없음) 구글 권한 승인 창이 뜬다 — 처음 설치할 때 한 번만. 예약도 이때 걸린다.
  if (!e) {
    DriveApp.getRootFolder().getName(); Drive.Files.list({ pageSize: 1 }); SpreadsheetApp.getActiveSpreadsheet();
    try { DocumentApp.getActiveDocument(); } catch (x) {} try { SlidesApp.getActivePresentation(); } catch (x) {}
    UrlFetchApp.fetch(BK_JOB_URL_ + '?ping=1', { muteHttpExceptions: true });
    bkEnsureTriggers_();
    return;
  }
  return bkJson_({ status: 'ok', server: 'job-bk', version: BK_VERSION_, build: BK_BUILD_ });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return bkJson_({ error: '요청 형식 오류' }); }
  if (body && body.__bklink) return bkJson_(bkLinkIn_(body.__bklink));
  // [2026-12-10] ④ PC 크롬 NX 커넥터 직통 — 커넥터(1.9.64~)가 job 서버를 거치지 않고 여기로 바로 묻는다(job 서버를 거치면 한 바퀴 5.5~10.6초, 12-10 잼).
  //  로그인 없는 입구지만 하는 일은 job 서버 입구와 같다 — 커넥터 열쇠 지문이 맞을 때만, 일감 받기·답 돌려주기(WehagoTool.js bkwt_conn_).
  //  job 서버 입구(Code.js bkwt_conn → 대리 함수)는 옛 커넥터를 위해 그대로 둔다.
  if (body && body.action === 'bkwt_conn') {
    try { bkReady_(); } catch (e) { return bkJson_({ ok: false, error: '기장 서버 준비 실패' }); }
    return bkJson_(bkwt_conn_(body));
  }
  var items = body && Array.isArray(body.__manageBatch) ? body.__manageBatch.slice(0, 5) : null;
  if (!items) return bkJson_({ error: '허용되지 않은 요청입니다.' });
  return bkJson_({ __results: items.map(bkScreen_), server: 'job-bk', version: BK_VERSION_ });
}

function bkJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function bkHash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))); }

// ① job 서버 → 기장 서버
function bkLinkIn_(L) {
  if (!L || typeof L.lk !== 'string' || L.lk.length < 32 || L.lk.length > 200) return { error: '인증 실패' };
  if (!bkLinkOk_(L.lk)) return { error: '인증 실패' };
  try { bkReady_(); } catch (e) { return { error: '기장 서버 준비 실패: ' + String(e && e.message || e).slice(0, 200) }; }
  var fn = String(L.fn || ''), a = Array.isArray(L.a) ? L.a : [];
  if (fn === '__ver') return { r: BK_BUILD_ };
  if (fn === '__seams') return { r: bkSeamsRun_() };
  if (fn === '__runs') return { r: bkRuns_() }; // [2026.12.24] 예약 실행 하루 합 — job 「무료 몫」 카드(UsageWatch.js)
  if (BK_FNS_.indexOf(fn) === -1 || typeof globalThis[fn] !== 'function') return { error: '기장 서버에 없는 함수: ' + fn };
  BKWT_WAIT_CAP_ = 40000; // 넥스 위하고 일감은 40초씩 나눠 기다린다(job 서버 바깥 호출 60초 한도) — WehagoTool.js bkwt_nexWait_
  try { return { r: JSON.parse(JSON.stringify(globalThis[fn].apply(null, a)) || 'null') }; }
  catch (e) { return { error: String(e && e.message || e).slice(0, 300) }; }
}

// 연결 열쇠 — 지문이 기억과 같으면 통과. 처음 보거나 바뀐 열쇠는 job 서버에 물어 본다(10분에 10번까지)
function bkLinkOk_(lk) {
  var P = PropertiesService.getScriptProperties(), h = bkHash_(lk);
  if (P.getProperty('BK_LINK_HASH') === h) return true;
  var c = CacheService.getScriptCache(), n = Number(c.get('bk_link_try') || 0);
  if (n >= 10) return false;
  c.put('bk_link_try', String(n + 1), 600);
  var d = bkJobPost_({ action: '__bklink', op: 'verify', lk: lk });
  if (!d || d.ok !== true) return false;
  P.setProperties({ BK_LINK_HASH: h, BK_LINK_KEY: lk });
  return true;
}

function bkJobPost_(payload) {
  try {
    var res = UrlFetchApp.fetch(BK_JOB_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify(payload), muteHttpExceptions: true });
    return JSON.parse(res.getContentText());
  } catch (e) { return { error: 'job 서버에 닿지 못함: ' + String(e && e.message || e).slice(0, 120) }; }
}

// 기장 파일이 쓰는 job 서버 함수(고객관리·이음챗·텔레그램·작업관리 등)는 연결 열쇠로 되묻는다 — Generated.js 대리 함수가 부름
function bkJob_(fn, args) {
  var lk = PropertiesService.getScriptProperties().getProperty('BK_LINK_KEY');
  if (!lk) throw new Error('job 서버와 아직 연결되지 않음(job 서버가 먼저 한 번 불러야 함)');
  var d = bkJobPost_({ action: '__bklink', op: 'call', lk: lk, fn: fn, a: args || [] });
  if (!d || d.error) throw new Error('job 서버: ' + String(d && d.error || '답 없음'));
  return d.r;
}

// 처음 한 번 — 속성 옮기기·예약 걸기
function bkReady_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('BK_MIGRATED')) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('다른 요청이 준비 중 — 잠시 뒤 다시');
  try {
    if (P.getProperty('BK_MIGRATED')) return;
    var lk = P.getProperty('BK_LINK_KEY');
    var d = bkJobPost_({ action: '__bklink', op: 'props', lk: lk, names: BK_PROP_NAMES_ });
    if (!d || d.ok !== true || !d.props) throw new Error('job 서버 속성을 못 받음: ' + String(d && d.error || '답 없음'));
    var put = {}; Object.keys(d.props).forEach(function (k) { if (k !== 'BK_LINK_KEY' && k !== 'BK_LINK_HASH' && k !== 'BK_MIGRATED') put[k] = d.props[k]; });
    put.BK_MIGRATED = new Date().toISOString() + ' · ' + Object.keys(put).length + '개';
    P.setProperties(put);
  } finally { lock.releaseLock(); }
  try { bkEnsureTriggers_(); } catch (e) { console.warn('[기장 서버] 예약 걸기 실패 — 편집기에서 doGet 한 번: ' + e.message); }
}

function bkEnsureTriggers_() {
  var have = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (have.indexOf('bkTickRun_') === -1) ScriptApp.newTrigger('bkTickRun_').timeBased().everyMinutes(5).create();
  if (have.indexOf('bkNightRun_') === -1) ScriptApp.newTrigger('bkNightRun_').timeBased().atHour(2).everyDays(1).inTimezone('Asia/Seoul').create();
}

// [2026.12.24] 예약 실행 하루 합(번·ms·가장 긴 것) — 예약 시간 몫은 사무소 계정 하나를 job 서버와 나눠 쓴다. 이틀치만
function bkRuns_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('BK_RUNS') || '{}') || {}; } catch (e) { return {}; } }
function bkRunAdd_(ms) {
  try {
    var o = bkRuns_(), d = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'), a = o[d] || [0, 0, 0];
    o[d] = [a[0] + 1, a[1] + ms, Math.max(a[2], ms)];
    Object.keys(o).sort().slice(0, -2).forEach(function (k) { delete o[k]; });
    PropertiesService.getScriptProperties().setProperty('BK_RUNS', JSON.stringify(o));
  } catch (e) {}
}
function bkTickRun_() {
  var P = PropertiesService.getScriptProperties();
  if (!P.getProperty('BK_MIGRATED')) return; // 연결·속성 옮기기 전엔 쉼
  var lock = LockService.getScriptLock(), runT0 = Date.now(); if (!lock.tryLock(1000)) return;
  try {
    var started = Date.now(), lines = bkTick_(started, 240000);
    P.setProperty('BK_TICK_LAST', new Date().toISOString() + ' ' + Math.round((Date.now() - started) / 1000) + '초' + (lines.length ? ' · ' + lines.join(' / ').slice(0, 400) : ''));
  } finally { lock.releaseLock(); bkRunAdd_(Date.now() - runT0); }
}

function bkNightRun_() {
  if (!PropertiesService.getScriptProperties().getProperty('BK_MIGRATED')) return;
  var t0 = Date.now();
  try {
    var r = bkNight_();
    PropertiesService.getScriptProperties().setProperty('BK_NIGHT_LAST', new Date().toISOString() + (r ? ' · ' + r : ''));
  } finally { bkRunAdd_(Date.now() - t0); }
}

// 이음매 점검 — 기장 서버에서 도는 줄(Seams.js)을 돌려 줄마다 답을 job 서버에 넘김(job 서버 bkSeamFilter_)
function bkSeamsRun_() {
  var out = BK_SEAMS_.map(function (s) {
    var msg; try { var r = s.fn(); msg = r === true || r === '' || r == null ? '' : String(r); } catch (e) { msg = '점검 오류: ' + String(e && e.message || e).slice(0, 200); }
    return { 길: s.길, msg: msg };
  });
  var P = PropertiesService.getScriptProperties(), last = P.getProperty('BK_TICK_LAST') || '';
  var t = last ? Date.parse(last.split(' ')[0]) : 0;
  out.push({ 길: '기장 서버 5분 예약(서류 읽기·기장 이음챗·대장 서류)', msg: !P.getProperty('BK_MIGRATED') ? '아직 연결 전' : (!t || Date.now() - t > 20 * 60000) ? '5분 예약이 20분 넘게 안 돎(마지막 ' + (last || '없음') + ') — 편집기에서 doGet 한 번' : '' });
  return out;
}

// ② 화면 → 기장 서버. 모양: { fn: 'manageApp_call', args: [action, payload, sessionToken] } — job 서버 manageApp_call과 같음
function bkScreen_(req) {
  if (!req || req.fn !== 'manageApp_call' || !Array.isArray(req.args)) return { error: '허용되지 않은 요청입니다.' };
  var action = String(req.args[0] || ''), payload = req.args[1] || {}, token = req.args[2];
  if (!/^bk[a-z]*_/.test(action)) return { error: '기장 서버가 받지 않는 요청입니다: ' + action };
  if (action === 'bk_sess_ping') return { __result: { sess: bkTokenOk_(token) } }; // job 서버가 로그인을 끊은 뒤 알림(Code.js sessTell_)
  if (!bkTokenOk_(token)) return { __result: { error: 'AUTH_REQUIRED' } };
  if (!PropertiesService.getScriptProperties().getProperty('BK_LINK_KEY')) return { error: '기장 서버가 job 서버와 아직 연결되지 않았습니다 — 잠시 뒤 다시(job 서버 배포 직후 점검이 연결함)' };
  try { bkReady_(); } catch (e) { return { error: '기장 서버 준비 실패: ' + String(e && e.message || e).slice(0, 200) }; }
  try { return { __result: JSON.parse(JSON.stringify(bkDispatch_(Object.assign({}, payload, { action: action }))) || 'null') }; }
  catch (err) { return { error: '기장 서버 처리 중 오류: ' + String(err && err.message ? err.message : err).slice(0, 300) }; }
}

// 로그인 표 — job 서버(manageApp_checkToken)에 한 번 묻고, 맞으면 표가 끝날 때까지 기억(금융 서버 fin_tokenOk_와 같음)
function bkTokenOk_(token) {
  if (!token || typeof token !== 'string' || token.length > 200) return false;
  var expiresAt = Number(token.split('.')[0]);
  if (!expiresAt || Date.now() > expiresAt) return false;
  var cache = CacheService.getScriptCache(), key = 'btok_' + bkHash_(token).slice(0, 40);
  if (expiresAt - 43200000 < Number(cache.get('sess_rev') || 0)) return false; // [2027-01-02] 모두 로그아웃·비밀번호 바꾸기 전에 만든 표(로그인 12시간)
  if (cache.get(key) === '1') return true;
  var d = bkJobPost_({ __manage: { fn: 'manageApp_checkToken', args: [token] } });
  var ok = !!(d && d.__result && d.__result.ok === true);
  if (ok && d.__result.revokedAt) cache.put('sess_rev', String(d.__result.revokedAt), 21600);
  if (ok) { var sec = Math.floor(Math.min(21600, (expiresAt - Date.now()) / 1000)); if (sec > 60) cache.put(key, '1', sec); }
  return ok;
}
