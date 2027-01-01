// =========================================================
// [2026-12-01] 📊 무료 몫 지켜보기 — 세무사님 「파이어베이스를 포함하여 이와 유사한 무료 사용량을 모니터링하는 기능을 별도로 구현해야 하는 것 아닌가?」
//  목적(원문): 「왜 사용량을 모니터링해야 하냐면, 무료 용량에 여유가 있을 경우 다른 기능까지 추가로 반영할 지 여부도 판단해야 하기 때문이다」
//  계획서: 총괄관리자/_기록/넥스_무료사용량_지켜보기_계획서_20261201.html(둘째 판) — 세무사님 「권장대로 만들고 커푸배」(㉠~㉨ 권장안).
//  ① 여유 보기: 서비스마다 몫·쓴 양·남은 몫·30일 흐름·언제 참·더 얹을 수 있는 크기 → 설정 「📊 무료 몫」 표·예산실 주간보고(월요일 6시)·넥스 조회(usage)
//  ② 넘기 전 알리기(㉠): 70% 넘으면 아침 브리핑 한 줄, 90%·넘음·한도 오류는 텔레그램 시스템 주제 + 대시보드 알림(하루 한 번)
//  0원 — 바깥 AI를 부르지 않는다. 새 권한을 쓰지 않는다(㉡ 1단계 — 실행 기록·클라우드 지켜보기 권한 없이, 예약 실행은 스스로 잰 하루 합).
// =========================================================

var UW_RESULT_NAME_ = '_무료몫결과.json';   // 밤 감시와 같은 폴더(envFolder_)
var UW_HIST_NAME_ = '_무료몫기록.json';     // 날마다 한 줄, 35일
var UW_SET_PROP_ = 'UW_SET';                // {budgetKrw, quotas:{gemini, molit}, manual:{id:{used, quota, at}}}
var UW_RT_PREFIX_ = 'UW_RT_';               // 예약 실행 하루 합: UW_RT_yyyyMMdd_이름 = [번, ms, 가장 긴 ms]
var UW_CT_PREFIX_ = 'UW_CT_';               // 하루 센 것: UW_CT_yyyyMMdd_종류 = 번
var UW_LIGHT_URL_ = 'https://script.google.com/macros/s/AKfycbxnruhEVQURJupt1eM7K8Iyn_EDDwSJ6mcmdvQhGqxF7rxB1VLxZkxJMi5jAYuj8e9woQ/exec'; // 관리 서버(gs-light) — 이음챗 기다려 받기 동시 수
var UW_KRW_ = 1400;                         // 넥스 비용 기록과 같은 환율(AI_COST_KRW_)
// 구글 클라우드 쪽(새 권한 없이 서버가 못 읽는 것) — Claude가 gcloud로 잰 값. 설정 표에서 고쳐 적으면(manual) 그 값이 먼저.
var UW_STATIC_ = {
  cloudbuild: { used: 127.3, at: '2026-12-24', note: '12월 1~24일 빌드 153번(한 번 평균 0.8분)' },
  artifact: { used: 1.04, at: '2026-12-24', note: '저장소 둘(직결 721MB·처음 배포 때 것 345MB) — 무료 0.5GiB, 넘는 몫 GiB 한 달 약 0.10달러 · 정리 규칙(최근 10개만)이 돌아 12-01 5.4GiB에서 줄어듦' },
  cloudrun: { used: null, at: '2026-12-01', note: '1분 깨우기 한 달 약 4.3만 번 + 사건 읽기 — 계산 시간은 결제 화면에서' },
  firestore: { used: 0, at: '2026-12-01', note: '이미 켜짐(12-01 21:55, 서울) — 쓰는 코드는 이음챗 파이어베이스 확정 뒤' }
};
// 몫 오류 문구(오류 기록·텔레그램) — 구글 몫·AI 한도·공공 API 트래픽
var UW_QUOTA_ERR_RE_ = /(Service using too much computer time|Service invoked too many times|too many scripts running|too many times per second|Limit exceeded|RESOURCE_EXHAUSTED|rate[_ ]?limit|spend (?:cap|limit)|specified API usage limits|credit balance is too low|LIMITED_NUMBER_OF_SERVICE_REQUESTS|LIMITED|트래픽 초과)/i;

function uwYmd_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Seoul', 'yyyyMMdd'); }
function uwDash_(ymd) { return String(ymd).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'); }
function uwSet_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(UW_SET_PROP_) || '{}') || {}; } catch (e) { return {}; } }

// [2026.12.24 서버·속도 점검] 서버 여는 시간 — 빈 요청 한 번씩(밤에만 재고, 「지금 재기」는 지난 밤 값). 느려진 서버가 카드·아침 브리핑에 먼저 보이게
var UW_OPEN_PROP_ = 'UW_OPEN', UW_OPEN_WARN_SEC_ = 8;
function uwServers_() {
  var u = function (f) { try { return f(); } catch (e) { return ''; } };
  return [['job', u(function () { return 'https://script.google.com/macros/s/' + GH_DEPLOY_ID_ + '/exec'; })], ['관리', UW_LIGHT_URL_],
    ['판정', u(function () { return JUDGE_SERVER_URL_; })], ['금융', u(function () { return FIN_SERVER_URL_; })], ['기장', u(function () { return BK_SERVER_URL_; })],
    ['부가', 'https://script.google.com/macros/s/AKfycbxZhdrTsjYg5NaX1lg3YnLozI0d3pGcLmXVVfZTC52qkmIhMSiujgfwo3IoxXO-6SPB/exec'],
    ['세무관청', u(function () { return GOV_SERVER_URL_; })], ['양도코리아', u(function () { return YDK_SERVER_URL_; })]].filter(function (x) { return !!x[1]; });
}
function uwOpenMeasure_() {
  var t = {};
  uwServers_().forEach(function (s) {
    var best = null, err = '';
    for (var i = 0; i < 2 && (best == null || best > UW_OPEN_WARN_SEC_); i++) { // 느리게 나오면 한 번 더 — 한 번 튄 값으로 알리지 않게
      var t0 = Date.now();
      try { var c = UrlFetchApp.fetch(s[1], { method: 'get', muteHttpExceptions: true }).getResponseCode(), sec = Math.round((Date.now() - t0) / 100) / 10; if (c >= 400) err = 'HTTP ' + c; else { err = ''; best = best == null ? sec : Math.min(best, sec); } }
      catch (e) { err = String(e && e.message || e).slice(0, 60); }
    }
    t[s[0]] = err && best == null ? { err: err } : { sec: best };
  });
  var o = { at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM-dd HH:mm'), t: t };
  PropertiesService.getScriptProperties().setProperty(UW_OPEN_PROP_, JSON.stringify(o));
  return o;
}

// ---------- 틈틈이 세기(0원) ----------
// 예약 실행 하루 합 — 이름마다 따로 적어 두 실행이 겹쳐도 서로 덮지 않게(같은 이름은 앞 틱 겹침 막기가 있음)
function uwAddRun_(label, ms) {
  try {
    var p = PropertiesService.getScriptProperties(), k = UW_RT_PREFIX_ + uwYmd_() + '_' + String(label).slice(0, 20);
    var a = []; try { a = JSON.parse(p.getProperty(k) || '[]'); } catch (e) { a = []; }
    a = [(a[0] || 0) + 1, (a[1] || 0) + Math.max(0, Math.round(ms)), Math.max(a[2] || 0, Math.round(ms))];
    p.setProperty(k, JSON.stringify(a));
  } catch (e) {}
}
// [2026.12.23 설정 탭 일소 ㉡ 라] 1분 틱 안 일별 하루 합 — UW_TP_yyyyMMdd = {이름: [번, ms]}. 틱 끝에 한 번만 쓴다(속성 쓰기 한도)
var UW_TP_PREFIX_ = 'UW_TP_';
function uwTickParts_(parts) {
  try {
    var p = PropertiesService.getScriptProperties(), k = UW_TP_PREFIX_ + uwYmd_(), o = {};
    try { o = JSON.parse(p.getProperty(k) || '{}') || {}; } catch (e) { o = {}; }
    Object.keys(parts || {}).forEach(function (n) { var ms = Math.round(Number(parts[n]) || 0); if (ms < 50) return; var a = o[n] || [0, 0]; o[n] = [a[0] + 1, a[1] + ms]; });
    p.setProperty(k, JSON.stringify(o).slice(0, 8000));
  } catch (e) {}
}
// 예약 실행이 부르는 이름 그대로 감싸 걸린 시간을 더한다(본체는 이름 끝에 Body_)
function uwTimed_(label, fn, self, args) {
  var t0 = Date.now();
  try { return fn.apply(self, args || []); }
  finally { uwAddRun_(label, Date.now() - t0); }
}
function uwCount_(kind, n) {
  try {
    var p = PropertiesService.getScriptProperties(), k = UW_CT_PREFIX_ + uwYmd_() + '_' + kind;
    p.setProperty(k, String((Number(p.getProperty(k)) || 0) + (n || 1)));
  } catch (e) {}
}
function uwReadDay_(props, prefix, ymd) {
  var out = {}, pre = prefix + ymd + '_';
  Object.keys(props).forEach(function (k) { if (k.indexOf(pre) === 0) { try { out[k.slice(pre.length)] = JSON.parse(props[k]); } catch (e) { out[k.slice(pre.length)] = props[k]; } } });
  return out;
}
// 1분 틱이 30분마다 — 관리 서버의 「이음챗 기다려 받기」 동시 수(그 서버는 속성을 못 써 캐시에만 둠 → 6시간 안에 job이 받아 적음)
function uwPollLight_(force) {
  try {
    var c = CacheService.getScriptCache();
    if (!force && c.get('uw_light_polled')) return null;
    c.put('uw_light_polled', '1', 1800);
    var r = UrlFetchApp.fetch(UW_LIGHT_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, payload: JSON.stringify({ __uwStats: 1 }) });
    if (r.getResponseCode() !== 200) return null;
    var j = JSON.parse(r.getContentText() || '{}');
    if (!j || !j.days) return null;
    var p = PropertiesService.getScriptProperties();
    Object.keys(j.days).forEach(function (ymd) {
      var d = j.days[ymd] || {}, k = UW_CT_PREFIX_ + ymd + '_lightMax', kn = UW_CT_PREFIX_ + ymd + '_lightWaits';
      if (!/^\d{8}$/.test(ymd)) return;
      if ((Number(d.max) || 0) > (Number(p.getProperty(k)) || 0)) p.setProperty(k, String(Number(d.max) || 0));
      if ((Number(d.n) || 0) > (Number(p.getProperty(kn)) || 0)) p.setProperty(kn, String(Number(d.n) || 0));
    });
    return j;
  } catch (e) { return null; }
}

// ---------- 밤에 재기 ----------
function uwLevel_(pct) { return pct == null ? '모름' : pct >= 90 ? '경고' : pct >= 70 ? '주의' : '정상'; }
function uwRoom_(pct) { return pct == null ? '모름' : pct >= 80 ? '적음' : pct >= 50 ? '보통' : '큼'; }
function uwItem_(o) {
  var pct = (o.used != null && o.quota) ? Math.round(o.used / o.quota * 1000) / 10 : null;
  o.pct = pct; o.left = (o.used != null && o.quota) ? Math.max(0, Math.round((o.quota - o.used) * 100) / 100) : null;
  o.level = o.level || uwLevel_(pct); o.room = o.room || uwRoom_(pct);
  return o;
}
function uwGh_() {
  var gt = PropertiesService.getScriptProperties().getProperty('GH_TOKEN'); if (!gt) return null;
  var r = UrlFetchApp.fetch('https://api.github.com/rate_limit', { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + gt, 'User-Agent': 'netax-job' } });
  if (r.getResponseCode() !== 200) return null;
  var c = (JSON.parse(r.getContentText() || '{}').resources || {}).core || {};
  return { limit: Number(c.limit) || 0, remaining: Number(c.remaining) || 0 };
}
function uwSolapiBalance_() {
  var p = PropertiesService.getScriptProperties(), sk = p.getProperty('SOLAPI_API_KEY'), ss = p.getProperty('SOLAPI_API_SECRET');
  if (!sk || !ss) return null;
  var sdate = new Date().toISOString(), ssalt = Utilities.getUuid();
  var ssig = Utilities.computeHmacSha256Signature(sdate + ssalt, ss).map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
  var r = UrlFetchApp.fetch('https://api.solapi.com/cash/v1/balance', { muteHttpExceptions: true, headers: { Authorization: 'HMAC-SHA256 apiKey=' + sk + ', date=' + sdate + ', salt=' + ssalt + ', signature=' + ssig } });
  if (r.getResponseCode() !== 200) return null;
  var j = JSON.parse(r.getContentText() || '{}');
  return Number(j.balance || 0) + Number(j.point || 0);
}
function uwVersions_() {
  var id = ScriptApp.getScriptId(), tok = ScriptApp.getOAuthToken(), n = 0, page = '';
  for (var i = 0; i < 6; i++) {
    var r = UrlFetchApp.fetch('https://script.googleapis.com/v1/projects/' + id + '/versions?pageSize=50' + (page ? '&pageToken=' + encodeURIComponent(page) : ''), { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + tok } });
    if (r.getResponseCode() !== 200) return null;
    var j = JSON.parse(r.getContentText() || '{}');
    n += (j.versions || []).length;
    if (!j.nextPageToken) break; page = j.nextPageToken;
  }
  return n;
}
// 넥스(Anthropic) 그달 합계(원) — 넥스 비용 기록 AI_USAGE_yyyy-MM(모델별 usd)에서 claude 모델만
function uwAiMonthKrw_(props, ym) {
  var d = {}; try { d = JSON.parse(props['AI_USAGE_' + ym] || '{}'); } catch (e) { d = {}; }
  var usd = 0; Object.keys(d).forEach(function (m) { if (/^claude/.test(m)) usd += Number(d[m] && d[m].usd) || 0; });
  return Math.round(usd * UW_KRW_);
}
// 오류 기록(_오류기록.json)에서 그날 몫 오류 문구 — 서비스별 건수
function uwQuotaErrs_(ymdDash) {
  var out = {}, arr = [];
  try { arr = JSON.parse(ai_bugLogFile_().getBlob().getDataAsString('UTF-8') || '[]'); } catch (e) { return null; }
  arr.forEach(function (x) {
    if (!x || String(x.at || '').slice(0, 10) !== ymdDash) return;
    var t = String(x.message || '') + ' ' + String(x.detail || '');
    if (!UW_QUOTA_ERR_RE_.test(t)) return;
    var svc = /anthropic|claude|spend|credit balance|usage limits/i.test(t) ? '넥스(Anthropic)' : /gemini|RESOURCE_EXHAUSTED|generativelanguage/i.test(t) ? '제미니' : /LIMITED|트래픽|data\.go\.kr|MOLIT/i.test(t) ? '공공데이터포털' : '앱스스크립트';
    out[svc] = (out[svc] || 0) + 1;
  });
  return out;
}

// 하루 한 번(밤 감시 앞) — 결과 한 장 + 기록 한 줄. 한 곳이 실패해도 나머지는 돈다(「읽지 못함」)
function uwMeasure_() {
  var budgetNow = null;
  var P = PropertiesService.getScriptProperties(), props = P.getProperties(), set = uwSet_(), man = set.manual || {}, q = set.quotas || {};
  var now = new Date(), today = uwYmd_(now), yest = uwYmd_(new Date(now.getTime() - 86400000)), ym = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM');
  var items = [], errs = [];
  var safe = function (name, fn) { try { var it = fn(); if (it) items.push(uwItem_(it)); } catch (e) { errs.push(name + ': ' + String(e && e.message || e).slice(0, 100)); items.push(uwItem_({ id: name, name: name, level: '모름', note: '읽지 못함 — ' + String(e && e.message || e).slice(0, 80) })); } };
  var ov = function (id, it) { var m = man[id]; if (m && m.used != null && m.used !== '') { it.used = Number(m.used); it.note = (it.note ? it.note + ' · ' : '') + '세무사님이 적은 값(' + (m.at || '') + ')'; } if (m && m.quota) it.quota = Number(m.quota); return it; };

  // ① 앱스스크립트(사무소 계정 한 몫 — job·관리·부가·판정·금융 함께)
  safe('gas_runtime', function () {
    var y = uwReadDay_(props, UW_RT_PREFIX_, yest), t = uwReadDay_(props, UW_RT_PREFIX_, today), ms = 0, top = [];
    Object.keys(y).forEach(function (k) { ms += Number(y[k][1]) || 0; top.push([k, Number(y[k][1]) || 0, Number(y[k][0]) || 0]); });
    var tms = 0; Object.keys(t).forEach(function (k) { tms += Number(t[k][1]) || 0; });
    top.sort(function (a, b) { return b[1] - a[1]; });
    var has = Object.keys(y).length > 0, mins = Math.round(ms / 600) / 100;
    var tick = y['1분 틱'], tickAvg = tick && tick[0] ? Math.round(tick[1] / tick[0] / 100) / 10 : null;
    return { id: 'gas_runtime', group: '앱스스크립트', name: '예약 실행 시간(어제, job 서버)', unit: '분/일', quota: 360, used: has ? mins : null,
      note: has ? top.slice(0, 3).map(function (x) { return x[0] + ' ' + Math.round(x[1] / 6000) / 10 + '분(' + x[2] + '번)'; }).join(' · ') + ' · 오늘 지금까지 ' + Math.round(tms / 6000) / 10 + '분' : '어제 기록 없음 — 이 판을 올린 다음 날부터 셈',
      stops: '모든 예약 실행(1분 틱·밤 점검·아침 브리핑·달력)', more: has ? function (l) { return l == null ? '' : '하루 ' + Math.round(l) + '분 더 — 1분마다 도는 일이라면 한 번 ' + Math.floor(l * 60 / 1440 * 10) / 10 + '초까지'; } : null,
      extra: { tickAvgSec: tickAvg } };
  });
  // [2026.12.24] 나머지 서버의 예약(기장 5분·밤) — 같은 사무소 계정 몫이라 함께 봐야 한다. 기장 서버가 제 하루 합을 적고 여기서 물어 온다
  safe('gas_runtime_bk', function () {
    if (typeof bkRemote_ !== 'function') return null;
    var r = bkRemote_('__runs', []) || {}, y = r[yest], t = r[today], m = function (a) { return Math.round((Number(a && a[1]) || 0) / 600) / 100; };
    return { id: 'gas_runtime_bk', group: '앱스스크립트', name: '예약 실행 시간(어제, 기장 서버)', unit: '분/일', quota: 360, used: y ? m(y) : null, level: y ? null : '정상',
      note: (y ? y[0] + '번 · 가장 긴 것 ' + Math.round((y[2] || 0) / 1000) + '초' : '어제 기록 없음 — 이 판을 올린 다음 날부터 셈') + (t ? ' · 오늘 지금까지 ' + m(t) + '분' : '') + ' — job 서버와 같은 하루 몫을 나눠 씀',
      stops: '기장 서류 읽기·기장 이음챗 안내' };
  });
  safe('gas_open', function () {
    var o = null; try { o = JSON.parse(P.getProperty(UW_OPEN_PROP_) || 'null'); } catch (e) { o = null; }
    if (!o || !o.t) return { id: 'gas_open', group: '앱스스크립트', name: '서버 여는 시간(빈 요청)', unit: '초', used: null, quota: null, level: '정상', note: '아직 안 잼 — 오늘 밤부터' };
    var ks = Object.keys(o.t), slow = ks.filter(function (k) { return o.t[k].err || o.t[k].sec > UW_OPEN_WARN_SEC_; }), job = o.t.job && o.t.job.sec;
    return { id: 'gas_open', group: '앱스스크립트', name: '서버 여는 시간(빈 요청, 큰 수가 job)', unit: '초', used: job != null ? job : null, quota: null, level: slow.length ? '주의' : '정상', room: '—',
      note: ks.map(function (k) { return k + ' ' + (o.t[k].err ? '못 엶(' + o.t[k].err + ')' : o.t[k].sec + '초'); }).join(' · ') + ' · 잰 때 ' + o.at + (slow.length ? ' · ' + UW_OPEN_WARN_SEC_ + '초 넘거나 못 엶: ' + slow.join(', ') : ''), stops: '화면·저장이 그만큼 늦게 열림' };
  });
  // [2026.12.23 ㉡ 라] 1분 틱 안 일별 시간(어제) — 문턱·돌아가며 보기를 고친 뒤 무엇이 줄었는지 숫자로
  safe('gas_tick_parts', function () {
    var rd = function (ymd) { try { return JSON.parse(P.getProperty(UW_TP_PREFIX_ + ymd) || '{}') || {}; } catch (e) { return {}; } };
    var y = rd(yest), t = rd(today), ky = Object.keys(y), sum = 0;
    if (!ky.length && !Object.keys(t).length) return { id: 'gas_tick_parts', group: '앱스스크립트', name: '1분 틱 — 일별 시간(어제)', unit: '분/일', quota: null, used: null, level: '정상', note: '기록 없음 — 이 판을 올린 다음 날부터 셈' };
    ky.forEach(function (n) { sum += Number(y[n][1]) || 0; });
    var line = function (o) { return Object.keys(o).sort(function (a, b) { return (o[b][1] || 0) - (o[a][1] || 0); }).slice(0, 6).map(function (n) { return n + ' ' + Math.round((o[n][1] || 0) / 6000) / 10 + '분(' + (o[n][0] || 0) + '번)'; }).join(' · '); };
    return { id: 'gas_tick_parts', group: '앱스스크립트', name: '1분 틱 — 일별 시간(어제)', unit: '분/일', quota: null, used: ky.length ? Math.round(sum / 600) / 100 : null, level: '정상',
      note: (ky.length ? line(y) : '어제 기록 없음') + (Object.keys(t).length ? ' / 오늘 지금까지: ' + line(t) : '') };
  });
  safe('gas_conc', function () {
    uwPollLight_(true);
    var p2 = PropertiesService.getScriptProperties();
    var mx = Number(p2.getProperty(UW_CT_PREFIX_ + yest + '_lightMax')) || 0, mt = Number(p2.getProperty(UW_CT_PREFIX_ + today + '_lightMax')) || 0, nw = Number(p2.getProperty(UW_CT_PREFIX_ + yest + '_lightWaits')) || 0;
    var used = Math.max(mx, mt);
    return { id: 'gas_conc', group: '앱스스크립트', name: '동시 실행(이음챗 기다려 받기, 가장 많을 때)', unit: '개', quota: 30, used: used || (nw ? 0 : null),
      note: '어제 ' + mx + '개 · 오늘 ' + mt + '개 · 어제 기다려 받기 ' + nw + '번 — 1분 틱·화면 저장도 같은 30개 몫을 씀(이 수에는 안 들어감)', stops: '새 실행 거절 — 화면 저장·이음챗·틱',
      more: function (l) { return l == null ? '' : '열린 이음챗 화면 약 ' + Math.max(0, Math.floor(l) - 5) + '개 더(틱·저장 몫 5개 남겨 둠)'; } };
  });
  safe('gas_props', function () {
    var bytes = Utilities.newBlob(JSON.stringify(props)).getBytes().length;
    return { id: 'gas_props', group: '앱스스크립트', name: '속성 저장소 크기(job 서버)', unit: 'KB', quota: 500, used: Math.round(bytes / 102.4) / 10,
      note: '속성 ' + Object.keys(props).length + '개', stops: '속성 쓰기 실패 — 대기열·마지막 틱 기록·넥스 하루 셈이 조용히 안 남음', more: function (l) { return l == null ? '' : Math.round(l) + 'KB 더'; } };
  });
  safe('gas_triggers', function () {
    var n = ScriptApp.getProjectTriggers().length;
    return { id: 'gas_triggers', group: '앱스스크립트', name: '걸어 둔 예약 실행 수(job 서버)', unit: '개', quota: 20, used: n, stops: '새 예약을 못 걺(1분 틱 다시 걸기 등)', more: function (l) { return l == null ? '' : '예약 ' + Math.floor(l) + '개 더'; } };
  });
  safe('gas_versions', function () {
    var n = uwVersions_();
    return { id: 'gas_versions', group: '앱스스크립트', name: '판(버전) 수(job 서버)', unit: '개', quota: 200, used: n, note: n == null ? '판 목록을 읽지 못함' : '', stops: '배포 실패 「Cannot create more versions」', more: function (l) { return l == null ? '' : '배포 ' + Math.floor(l) + '번 더(편집기에서 지난 판 지우면 늘어남)'; } };
  });
  safe('gas_fetch', function () {
    var t = uwReadDay_(props, UW_CT_PREFIX_, yest), ticks = (uwReadDay_(props, UW_RT_PREFIX_, yest)['1분 틱'] || [0])[0] || 0;
    var known = ticks + (Number(t.molit) || 0);
    return { id: 'gas_fetch', group: '앱스스크립트', name: '바깥 호출(어제, 셀 수 있는 것만)', unit: '번/일', quota: 100000, used: known || null,
      note: '1분 틱 직결 깨우기 ' + ticks + '번 + 실거래가 ' + (Number(t.molit) || 0) + '번 — 나머지 90여 곳은 세지 않고 몫 오류 문구로 지킴', level: known ? null : '모름', stops: '바깥 호출 전부(AI·문자·직결·법령·실거래가)',
      more: function (l) { return l == null ? '' : '적어도 하루 ' + Math.floor(l).toLocaleString() + '번 더(센 것 밖의 호출 빼야 함)'; } };
  });
  // ② 구글 드라이브·구글 클라우드
  safe('drive', function () {
    var used = DriveApp.getStorageUsed(), lim = DriveApp.getStorageLimit(), gib = function (b) { return Math.round(b / 1073741824 * 10) / 10; };
    var it = { id: 'drive', group: '드라이브·클라우드', name: '구글 드라이브 저장 공간(사무소 계정)', unit: 'GiB', used: gib(used), quota: lim > 0 && lim < 1e15 ? gib(lim) : null,
      stops: '새 파일 저장 안 됨 — 서류·보고서·장부·이음챗 파일', note: lim > 0 && lim < 1e15 ? '' : '계정 몫을 드라이브가 알려 주지 않음(공유 몫이거나 무제한) — 설정 표에 몫을 적으면 견줌',
      more: function (l) { return l == null ? '' : l + 'GiB 더'; } };
    return ov('drive', it);
  });
  ['cloudbuild', 'artifact', 'cloudrun', 'firestore'].forEach(function (id) {
    safe(id, function () {
      // [2026-12-02 파이어베이스 지킴이] 출입증 서버가 구글 사용량 기록에서 잰 오늘 몫(10분마다)이 있으면 그 줄 — 없으면 옛 고정값 줄
      if (id === 'firestore' && typeof eumFs_uwItem_ === 'function') { var fsIt = eumFs_uwItem_(); if (fsIt) return ov(id, fsIt); }
      var s = UW_STATIC_[id] || {}, it;
      if (id === 'cloudrun' && typeof eumFs_get_ === 'function') { var cl = (eumFs_get_() || {}).cloud; if (cl && cl.at) s = { used: Math.round((Number(cl.run) || 0) / 1000) / 10, at: Utilities.formatDate(new Date(cl.at), 'Asia/Seoul', 'yyyy-MM-dd'), note: cl.ym + ' 요청 ' + (Number(cl.run) || 0).toLocaleString() + '번 — ' + Object.keys(cl.by || {}).map(function (k) { return k.replace(/^netax-/, '') + ' ' + Number(cl.by[k]).toLocaleString(); }).join(' · ') }; }
      if (id === 'cloudbuild') it = { name: '빌드(Cloud Build, 한 달)', unit: '분/월', quota: 2500, stops: '돈(멈추지 않음)', more: function (l) { return l == null ? '' : '한 달 배포 약 ' + Math.floor(l / 0.83).toLocaleString() + '번 더'; } };
      if (id === 'artifact') it = { name: '직결 이미지 저장소', unit: 'GiB', quota: 0.5, stops: '돈이 달마다 조금씩(멈추지 않음)', level: '정상', room: '없음(돈)', more: function () { return '무료 몫 없음 — 정리 규칙(최근 10개만)으로 더 늘지 않게'; } };
      if (id === 'cloudrun') it = { name: '직결 서비스(Cloud Run) 요청·계산', unit: '만 번/월', quota: 200, stops: '돈(멈추지 않음 — 최대 1대가 지붕)', more: function (l) { return l == null ? '요청은 큼(깨우기 약 4.3만 번/월 = 2%) · 계산 시간은 결제 화면' : '요청 ' + Math.floor(l) + '만 번 더 · 계산 시간은 아래 줄'; } };
      if (id === 'firestore') it = { name: '파이어베이스 저장소(Firestore, 하루 읽기)', unit: '번/일', quota: 50000, stops: '돈(읽기 10만 번 0.038달러)', more: function (l) { return l == null ? '' : '하루 읽기 ' + Math.floor(l).toLocaleString() + '번 더(이음챗 「보통」 경우 약 4,900번)'; } };
      it.id = id; it.group = '드라이브·클라우드'; it.used = s.used; it.note = s.note + ' (잰 날 ' + s.at + ')';
      return ov(id, it);
    });
  });
  // [2026-12-02 넥스 대화 Cloud Run] 넥스 대화·직결이 이번 달 쓴 Cloud Run 무료 몫 — 90%에서 넥스 대화는 지금 길로(NexTalk.js 지킴이)
  safe('cloudrun_free', function () { return typeof nxTalk_uwItem_ === 'function' ? ov('cloudrun_free', nxTalk_uwItem_()) : null; });
  safe('consult_stt', function () { return typeof consult_sttUwItem_ === 'function' ? ov('consult_stt', consult_sttUwItem_()) : null; }); // [2026-12-30 다-1] 상담 녹음 받아쓰기 한 달 15시간
  // ③ AI·문자·공공 자료·깃허브
  safe('ai_month', function () {
    var used = uwAiMonthKrw_(props, ym), past = [];
    for (var i = 1; i <= 3; i++) { var d = new Date(now.getFullYear(), now.getMonth() - i, 15); past.push(uwAiMonthKrw_(props, Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM'))); }
    var mx = Math.max.apply(null, past), propose = mx ? Math.ceil(mx * 1.5 / 10000) * 10000 : null, budget = uwGoalKrw_(set);
    var day = Number(Utilities.formatDate(now, 'Asia/Seoul', 'd')), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    var pace = day >= 7 ? Math.round(used / day * dim) : null; // 이레 전엔 빠르기가 크게 흔들려(1~2일 값으로 한 달 셈) 견주지 않음
    try { budgetNow = uwBudget_(ym); if (budgetNow.forecast != null) pace = budgetNow.forecast; used = budgetNow.used; } catch (e) { errs.push('예산 셈: ' + String(e && e.message || e).slice(0, 80)); } // [2026-12-31] 예산실 보고와 같은 전망
    return { id: 'ai_month', group: 'AI·문자·공공', name: '넥스(Anthropic) 이번 달 비용', unit: '원', quota: budget, used: used, 
      level: budget ? (pace && pace >= budget ? (used >= budget * 0.9 ? '경고' : '주의') : null) : '정상',
      note: '지난 석 달 ' + past.map(function (x) { return x.toLocaleString() + '원'; }).join(' · ') + (pace != null ? ' · 이 빠르기면 이 달 약 ' + pace.toLocaleString() + '원' : ' · 기록이 쌓이면 이 달 전망으로도 견줌') + (set.budgetKrw ? '' : ' · 월 예산을 적지 않으셔서 목표 ' + UW_GOAL_USD_ + '달러로 견줌'),
      stops: '넥스 대화·사건처리 판단(Anthropic 콘솔 월 한도에 닿으면 다음 달 1일 9시까지 멈춤)', more: function (l) { return l == null ? '' : '이 달 ' + Math.floor(l).toLocaleString() + '원 더'; }, extra: { propose: propose, pace: pace } };
  });
  safe('gemini_day', function () {
    var u = typeof aiUsage_ === 'function' ? aiUsage_() : {}, n = 0;
    (typeof AI_REGISTRY_ !== 'undefined' ? AI_REGISTRY_ : []).forEach(function (e) { if (e.provider === 'gemini') n += Number(u[e.id] || 0); });
    return { id: 'gemini_day', group: 'AI·문자·공공', name: '제미니 무료 등급(오늘 부른 수)', unit: '번/일', quota: Number(q.gemini) || null, used: n,
      note: q.gemini ? '' : '모델별 하루 몫은 AI Studio에서만 보임 — 설정 표에 적으면 견줌', stops: '음성 받아쓰기·무료 점검·AI 회의(429)', more: function (l) { return l == null ? '' : '하루 ' + Math.floor(l) + '번 더'; } };
  });
  // [2026-12-30 라-2] 예비 AI(Cloudflare) 오늘 쓴 뉴런 — 열쇠를 넣었을 때만 보임. 아침 9시에 새로 센다. 9,000에서 스스로 멈춤(FreeAi.js)
  safe('cf_neuron', function () {
    if (!props.CF_AI_TOKEN || !props.CF_ACCOUNT_ID) return null;
    var u = JSON.parse(props.FREE_CF_USE || '{}'), t = u.d === new Date(now.getTime()).toISOString().slice(0, 10);
    return { id: 'cf_neuron', group: 'AI·문자·공공', name: '예비 AI(Cloudflare) 오늘 쓴 양', unit: '뉴런/일', quota: 10000, used: t ? Number(u.n) || 0 : 0,
      note: (t ? Number(u.c) || 0 : 0) + '번 부름 · 9,000에서 스스로 멈춤 · 아침 9시에 새로 셈', stops: '무료 제미니가 막혔을 때의 팀 일(돈은 안 나감)', more: function (l) { return l == null ? '' : '하루 ' + Math.floor(l).toLocaleString() + '뉴런 더'; } };
  });
  safe('solapi', function () {
    var bal = uwSolapiBalance_(); if (bal == null) return { id: 'solapi', group: 'AI·문자·공공', name: '문자(솔라피) 잔액', unit: '원', level: '모름', note: '잔액을 읽지 못함(열쇠 확인)' };
    return { id: 'solapi', group: 'AI·문자·공공', name: '문자(솔라피) 잔액', unit: '원', used: null, quota: null, extra: { balance: bal }, level: bal < 3000 ? '경고' : '정상',
      note: '잔액 ' + Math.round(bal).toLocaleString() + '원', stops: '예약·마감 알림·고객 문자·이음챗 인증번호' };
  });
  safe('molit', function () {
    var n = Number(uwReadDay_(props, UW_CT_PREFIX_, yest).molit) || 0;
    return { id: 'molit', group: 'AI·문자·공공', name: '공공데이터포털 실거래가(어제)', unit: '건/일', quota: Number(q.molit) || 10000, used: n, note: '개발 계정 하루 1만 건(마이페이지에서 운영 계정이면 설정 표에 고쳐 적기)', stops: '실거래가 조회 도구', more: function (l) { return l == null ? '' : '하루 ' + Math.floor(l).toLocaleString() + '건 더'; } };
  });
  safe('github', function () {
    var g = uwGh_(); if (!g) return { id: 'github', group: 'AI·문자·공공', name: '깃허브 호출(시간당)', unit: '번/시간', level: '모름', note: '열쇠 없음 또는 읽지 못함' };
    return { id: 'github', group: 'AI·문자·공공', name: '깃허브 호출(시간당)', unit: '번/시간', quota: g.limit, used: g.limit - g.remaining, stops: '「수정 반영」·✅ 승인', more: function (l) { return l == null ? '' : '이 시간 ' + Math.floor(l) + '번 더'; } };
  });
  safe('quota_errs', function () {
    var e = uwQuotaErrs_(uwDash_(yest)), te = uwQuotaErrs_(uwDash_(today)); if (!e) return null;
    var tot = 0, parts = []; Object.keys(e).forEach(function (k) { tot += e[k]; parts.push(k + ' ' + e[k]); });
    var tt = 0; Object.keys(te || {}).forEach(function (k) { tt += te[k]; });
    return { id: 'quota_errs', group: 'AI·문자·공공', name: '몫·한도 오류(어제, 오류 기록)', unit: '건', used: tot, quota: null, level: tot >= 3 ? '경고' : tot ? '주의' : '정상', room: '—',
      note: (parts.join(' · ') || '없음') + (tt ? ' · 오늘 지금까지 ' + tt + '건' : ''), stops: '그 서비스 기능' };
  });

  // 흐름(30일) — 기록에 오늘 줄을 더하고 7일·30일 평균·날마다 늘어남·언제 참
  var hist = []; try { hist = envReadJson_(UW_HIST_NAME_, []) || []; } catch (e) { hist = []; }
  hist = hist.filter(function (h) { return h && h.d !== today; });
  var row = { d: today, v: {} };
  items.forEach(function (it) { if (it.used != null) row.v[it.id] = it.used; if (it.id === 'solapi' && it.extra) row.v.solapi = it.extra.balance; });
  hist.push(row); hist = hist.slice(-35);
  items.forEach(function (it) {
    var key = it.id, pts = hist.filter(function (h) { return h.v && h.v[key] != null; }).map(function (h) { return [h.d, Number(h.v[key])]; });
    if (pts.length < 2) { it.trend = pts.length ? '기록 1일' : ''; }
    else {
      var avg = function (a) { return a.length ? Math.round(a.reduce(function (s, x) { return s + x[1]; }, 0) / a.length * 100) / 100 : null; };
      var l7 = pts.slice(-7), l30 = pts.slice(-30), first = l30[0], last = l30[l30.length - 1];
      var days = Math.max(1, (new Date(uwDash_(last[0])) - new Date(uwDash_(first[0]))) / 86400000), slope = (last[1] - first[1]) / days;
      it.avg7 = avg(l7); it.avg30 = avg(l30); it.perDay = Math.round(slope * 100) / 100;
      // 쌓이는 것(드라이브·속성·판·이미지)만 「언제 참」 — 하루 몫(실행 시간·호출)은 평균으로 봄
      if (/^(drive|gas_props|gas_versions|artifact)$/.test(key) && it.left != null && slope > 0) it.fullIn = Math.round(it.left / slope);
      it.trend = '7일 평균 ' + it.avg7 + ' · 30일 평균 ' + it.avg30 + (Math.abs(slope) >= 0.01 ? ' · 날마다 ' + (slope > 0 ? '+' : '') + it.perDay : ' · 그대로') + (it.fullIn != null ? ' · 이 빠르기면 약 ' + it.fullIn + '일 뒤 참' : '');
    }
    if (it.id === 'solapi' && it.extra) {
      var bs = hist.filter(function (h) { return h.v && h.v.solapi != null; }).slice(-8), drop = 0, dn = 0;
      for (var i = 1; i < bs.length; i++) { var dd = bs[i - 1].v.solapi - bs[i].v.solapi; if (dd > 0) { drop += dd; } dn++; }
      var perDay = dn ? drop / dn : 0; it.daysLeft = perDay > 0 ? Math.floor(it.extra.balance / perDay) : null;
      if (it.daysLeft != null) { it.trend = '하루 평균 ' + Math.round(perDay).toLocaleString() + '원 씀'; it.note += ' · 약 ' + it.daysLeft + '일 남음'; if (it.daysLeft < 7 && it.level !== '경고') it.level = '주의'; }
      it.room = it.level === '경고' ? '적음' : '돈으로 봄';
    }
    it.moreText = typeof it.more === 'function' ? it.more(it.left) : (it.more || '');
    delete it.more;
  });
  try { envWriteJson_(UW_HIST_NAME_, hist); } catch (e) { errs.push('기록 저장: ' + String(e && e.message || e).slice(0, 80)); }
  // 지난 날 틈틈이 센 속성 정리(오늘·어제만 남김 — 속성 개수·크기 보호)
  try { Object.keys(props).forEach(function (k) { var m = k.match(/^UW_(?:RT|CT)_(\d{8})_/) || k.match(/^UW_TP_(\d{8})$/); if (m && m[1] !== today && m[1] !== yest) P.deleteProperty(k); }); } catch (e) {}
  var res = { at: Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), d: today, items: items, errors: errs };
  if (budgetNow) res.budget = { line: uwBudgetLine_(budgetNow), over: budgetNow.over, spent: budgetNow.used > budgetNow.goal, used: budgetNow.used, ym: ym };
  try { envWriteJson_(UW_RESULT_NAME_, res); } catch (e) {}
  return res;
}
function uwLast_() { try { return envReadJson_(UW_RESULT_NAME_, null); } catch (e) { return null; } }

// ---------- [2026-12-31] 예산실 — 세무사님 「요금제는 뭐고, 요금은 어떻게 지출되었고, 사용량은 어떻게 되고, 월말까지 전망 등등 다양한 분석보고를 예산담당으로부터 받아야」 → 「예산실을 만들자」 ----------
//  모두 GAS가 비용 기록 시트(aiCostSheet_)와 AI_USAGE에서 셈한다(0원). 요금제·크레딧 잔액·구독 사용량은 서버가 읽을 길이 없어 설정 카드에 적은 값만 쓴다.
//  봇으로 나가는 줄은 달러로 적는다(봇 거르개가 원 금액을 지운다). 사건명은 화면과 넥스 조회에만.
var UW_PLANS_ = { '프로': { fee: 20, credit: 0 }, '맥스': { fee: 100, credit: 100 }, '울트라': { fee: 200, credit: 200 } }; // 달러/월 — 월 요금과 딸린 API 크레딧
var UW_GOAL_USD_ = 150; // 넥스 월 목표 100~150달러의 윗값 — 「넥스 월 예산」을 적으시면 그 값이 먼저
function uwGoalKrw_(set) { return Number(set && set.budgetKrw) || UW_GOAL_USD_ * UW_KRW_; }
function uwPlansOf_(usd, plan) { return Object.keys(UW_PLANS_).map(function (k) { var p = UW_PLANS_[k], over = Math.max(0, usd - p.credit); return { name: k, fee: p.fee, credit: p.credit, over: Math.round(over * 10) / 10, total: Math.round((p.fee + over) * 10) / 10, now: k === plan }; }); }
function uwUsd_(won) { return Math.round((Number(won) || 0) / UW_KRW_ * 10) / 10; }
// 그달 요금제 — 바꾸신 달부터 적히고, 적은 것이 없으면 울트라
function uwPlanOf_(set, ym) {
  var p = (set && set.plans) || {}, k = Object.keys(p).filter(function (m) { return m <= ym && UW_PLANS_[p[m]]; }).sort().pop();
  return k ? p[k] : '울트라';
}
function uwYmPrev_(ym) { var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1; if (!m) { m = 12; y--; } return y + '-' + ('0' + m).slice(-2); }
// 비용 기록 시트의 그달 줄(claude 모델만) — 시트가 없으면 null(새로 만들지 않는다). memo를 주면 한 번 읽은 달은 다시 읽지 않는다
function uwCostRows_(ym, memo) { if (!memo) return uwCostRead_(ym); if (!(ym in memo)) memo[ym] = uwCostRead_(ym); return memo[ym]; }
function uwCostRead_(ym) {
  var id = PropertiesService.getScriptProperties().getProperty('AI_COST_SHEET_ID'); if (!id) return null;
  var sh = SpreadsheetApp.openById(id).getSheetByName(ym); if (!sh) return null;
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 20).getValues().filter(function (r) { return /^claude/.test(String(r[5])); }).map(function (r) {
    return { d: r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Seoul', 'yyyy-MM-dd') : String(r[0]).slice(0, 10), caseId: String(r[1] || ''), caseName: String(r[2] || ''), kind: String(r[4] || '그 밖'), model: String(r[5]),
      fresh: (+r[10] || 0) + (+r[11] || 0), cr: +r[12] || 0, out: +r[13] || 0, won: +r[15] || 0, q: String(r[17] || ''), team: String(r[18] || ''), order: String(r[19] || '') };
  });
}
// [2026-12-31] 팀이 적히지 않은 넥스 대화는 「세무사님 직접」 — 총괄실장 접수는 총괄실장, 사건 대화는 그 사건 담당으로 따로 적힌다
// 업무지시로 한 일은 적힌 팀, 지시 없이 한 일은 그 일을 맡은 팀(업무분장표)
var UW_KIND_TEAM_ = { '넥스 대화': '세무사님 직접', '넥스 대화 마무리': '세무사님 직접', '넥스 미리 읽기': '사건 담당', '판단 쪽지': '{{judge}}', '사실조사': '{{facts}}', '검토서 심사': '{{review}}', 'AI 회의': '세무사님 직접', '서류 판단': '{{docs}}', '고객 이름 찾기': '{{docs}}', '세액 2중 검증': '{{calc}}', '상담 녹음 요약': '{{client}}', '모델 견주기': '{{hr}}', '블로그 글감': '{{content}}', '쇼츠 대본': '{{content}}', '보고서': '{{report}}', '지침 점검': '{{law}}', '템플릿 점검': '{{law}}' };
function uwTeamOf_(x) { return x.kind === '모델 견주기' ? og_nm_('hr') : og_now_(x.team) || og_tx_(UW_KIND_TEAM_[x.kind] || '') || '팀을 모름'; }
function uwTeams_(rows, prev) {
  var pt = {}; uwGroup_(prev, uwTeamOf_).forEach(function (x) { pt[x.name] = x.won; });
  return uwGroup_(rows, uwTeamOf_).map(function (t) {
    var mine = rows.filter(function (x) { return uwTeamOf_(x) === t.name; });
    t.prev = pt[t.name] || 0; t.order = Math.round(mine.reduce(function (s, x) { return s + (x.order ? x.won : 0); }, 0));
    t.works = uwGroup_(mine, function (x) { return x.order ? '업무지시' : x.kind; }).slice(0, 4);
    return t;
  });
}
function uwOrders_(rows) {
  var m = {}; (rows || []).forEach(function (x) { if (x.order && !m[x.order]) m[x.order] = { team: uwTeamOf_(x), q: x.q }; });
  return uwGroup_(rows, function (x) { return x.order; }).slice(0, 10).map(function (o) { o.team = m[o.name].team; o.q = m[o.name].q; return o; });
}
function uwGroup_(rows, key) {
  var g = {}; (rows || []).forEach(function (x) { var k = key(x); if (!k) return; g[k] = g[k] || { won: 0, n: 0 }; g[k].won += x.won; g[k].n++; });
  return Object.keys(g).map(function (k) { return { name: k, won: Math.round(g[k].won), n: g[k].n }; }).sort(function (a, b) { return b.won - a.won; });
}
// 그달 예산 보고 — 이번 달이면 월말 전망까지, 지난달이면 확정 합계
function uwBudget_(ym, memo) {
  var now = new Date(), P = PropertiesService.getScriptProperties(), set = uwSet_(), cur = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM');
  ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym || '')) ? String(ym) : cur;
  var pym = uwYmPrev_(ym), notes = [], rows = null, prev = null;
  try { rows = uwCostRows_(ym, memo); prev = uwCostRows_(pym, memo); } catch (e) { notes.push('비용 기록 시트를 읽지 못함: ' + String(e && e.message || e).slice(0, 80)); }
  var use = {}; use['AI_USAGE_' + ym] = P.getProperty('AI_USAGE_' + ym); use['AI_USAGE_' + pym] = P.getProperty('AI_USAGE_' + pym);
  var sum = function (a) { return Math.round((a || []).reduce(function (s, x) { return s + x.won; }, 0)); };
  var a = sum(rows), b = uwAiMonthKrw_(use, ym), used = Math.max(a, b), prevUsed = Math.max(sum(prev), uwAiMonthKrw_(use, pym));
  if (used && Math.abs(a - b) > used * 0.05) notes.push('두 기록이 다름 — 비용 시트 ' + a.toLocaleString() + '원, 모델별 합계 ' + b.toLocaleString() + '원. 큰 쪽으로 셈함');
  var dim = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate(), forecast = null, how = '', perDay = null;
  if (ym < cur) { forecast = used; how = '지난 달이라 확정 합계'; }
  else if (ym === cur) {
    var gone = Number(Utilities.formatDate(now, 'Asia/Seoul', 'd')) - 1 + (Number(Utilities.formatDate(now, 'Asia/Seoul', 'HH')) || 0) / 24;
    // 지난 이레(오늘 빼고) 하루 평균 × 남은 날 — 기록이 사흘도 안 되면 셈하지 않는다
    var all = (prev || []).concat(rows || []), today = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd'), day = function (n) { return Utilities.formatDate(new Date(now.getTime() - n * 86400000), 'Asia/Seoul', 'yyyy-MM-dd'); };
    var first = all.reduce(function (m, x) { return !m || x.d < m ? x.d : m; }, ''), span = 0; for (var i = 1; i <= 7; i++) if (first && day(i) >= first) span++;
    if (span >= 3) { perDay = Math.round(sum(all.filter(function (x) { return x.d >= day(span) && x.d < today; })) / span); forecast = Math.round(used + perDay * (dim - gone)); how = '지난 ' + span + '일 하루 평균 × 남은 날'; }
    else if (gone >= 6) { perDay = Math.round(used / gone); forecast = Math.round(perDay * dim); how = '이 달 하루 평균 × 한 달'; }
    else how = '기록이 사흘이 안 돼 아직 셈하지 않음';
  }
  var goal = uwGoalKrw_(set), n = uwUsd_(forecast == null ? used : forecast), plan = uwPlanOf_(set, ym);
  var plans = uwPlansOf_(n, plan);
  var pk = {}; uwGroup_(prev, function (x) { return x.kind; }).forEach(function (x) { pk[x.name] = x.won; });
  var kinds = uwGroup_(rows, function (x) { return x.kind; }); kinds.forEach(function (x) { x.prev = pk[x.name] || 0; });
  var part = function (k) { return Math.round((rows || []).reduce(function (s, x) { return s + x[k]; }, 0)); };
  return { ok: true, ym: ym, cur: ym === cur, plan: plan, plans: plans, used: used, prevYm: pym, prevUsed: prevUsed, forecast: forecast, how: how, perDay: perDay, goal: goal, left: goal - used, over: forecast != null && forecast > goal,
    teams: uwTeams_(rows, prev), orders: uwOrders_(rows), kinds: kinds.slice(0, 10), models: uwGroup_(rows, function (x) { return x.model; }).slice(0, 6), cases: uwGroup_(rows, function (x) { return x.caseId && (x.caseName || x.caseId); }).slice(0, 5), days: uwGroup_(rows, function (x) { return x.d; }).slice(0, 3),
    parts: { fresh: part('fresh'), cacheRead: part('cr'), out: part('out') }, manual: { credit: set.credit || null, sub: set.sub || null }, set: { budgetKrw: set.budgetKrw || null }, notes: notes };
}
// 봇·알림에 나가는 한 줄(달러, 사건명 없음)
function uwBudgetLine_(b) {
  var mx = (b.plans || []).filter(function (p) { return p.name === '맥스'; })[0];
  return '💰 예산 — ' + (b.cur ? '이번 달' : b.ym) + ' 넥스 ' + uwUsd_(b.used) + '달러' + (b.cur ? (b.forecast != null ? ', 월말 전망 ' + uwUsd_(b.forecast) + '달러' : ', 월말 전망은 아직') : '')
    + ' / 목표 ' + uwUsd_(b.goal) + '달러' + (b.over ? ' 넘음' : b.cur ? ', 남은 돈 ' + uwUsd_(b.left) + '달러' : ' 안') + (!b.cur && mx ? ' · 맥스였다면 총 ' + mx.total + '달러' : '')
    + (b.teams && b.teams[0] ? ' · 가장 많이 쓴 팀 ' + b.teams[0].name + ' ' + uwUsd_(b.teams[0].won) + '달러' : '');
}
// ---------- [2026-12-31] 예산실 주간보고 — 세무사님 「팀별 업무별 예산사용현황을 모니터링해서 보고서에 반영해야 한다」 「주간보고로서 월요일 아침 6시이다」 ----------
//  지난주 월~일을 그 앞주와 견준다. 1분 틱이 월요일 6시에 한 번 부른다(예약 실행을 새로 걸지 않음). 틱이 쉬었으면 정오 전까지 늦게라도, 못 보내면 세 번까지.
var UW_WEEK_PROP_ = 'UW_WEEKLY', UW_WEEK_HOUR_ = 6;
function uwWeek_() {
  var now = new Date(), day = function (n) { return Utilities.formatDate(new Date(now.getTime() - n * 86400000), 'Asia/Seoul', 'yyyy-MM-dd'); }, memo = {};
  var dow = (new Date(day(0) + 'T12:00:00Z').getUTCDay() + 6) % 7; // 월요일 0
  var from = day(dow + 7), to = day(dow + 1), pfrom = day(dow + 14), pto = day(dow + 8), seen = {}, rows = [];
  [pfrom, pto, from, to].forEach(function (d) { var ym = d.slice(0, 7); if (seen[ym]) return; seen[ym] = 1; rows = rows.concat(uwCostRows_(ym, memo) || []); });
  var cut = function (a, b) { return rows.filter(function (x) { return x.d >= a && x.d <= b; }); }, sum = function (l) { return Math.round(l.reduce(function (s, x) { return s + x.won; }, 0)); };
  var cur = cut(from, to), prev = cut(pfrom, pto), pk = {}; uwGroup_(prev, function (x) { return x.kind; }).forEach(function (x) { pk[x.name] = x.won; });
  var kinds = uwGroup_(cur, function (x) { return x.kind; }); kinds.forEach(function (x) { x.prev = pk[x.name] || 0; });
  // 그달 첫 월요일 보고에는 지난달 결산도(예전 매달 1일 보고 자리)
  var mon = day(dow), last = Number(mon.slice(8, 10)) <= 7 ? uwBudget_(uwYmPrev_(mon.slice(0, 7)), memo) : null;
  return { ok: true, week: true, lastMonth: last && last.used ? last : null, room: uwRoomWeek_(), from: from, to: to, used: sum(cur), prevUsed: sum(prev), teams: uwTeams_(cur, prev), kinds: kinds, orders: uwOrders_(cur), month: uwBudget_('', memo), watch: uwWatchSafe_(memo) };
}
// 무료 사용량·서버용량 여유 — 세무사님 12-31 「이 업무는 비서실업무에서 신설된 예산실장의 업무로 이관되었다. 보고는 주간업무보고에 포함하라」(예전 매달 1일 브리핑 줄). 어젯밤 잰 것을 읽기만 한다
function uwRoomWeek_() {
  var r = uwLast_(), its = (r && r.items) || [], nm = function (x) { return x.name.replace(/\(.*$/, '').trim(); }, pick = function (k) { return its.filter(function (x) { return x.room === k; }).map(nm); };
  var old = !r || !r.d || uwDash_(r.d) < Utilities.formatDate(new Date(Date.now() - 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  return { at: (r && r.at) || '', old: old, big: pick('큼'), tight: pick('적음'), unknown: pick('모름').length, warn: its.filter(function (x) { return (x.level === '경고' || x.level === '주의') && x.id !== 'ai_month'; }).map(function (x) { return nm(x) + ' ' + (x.daysLeft != null ? '약 ' + x.daysLeft + '일 남음' : x.pct != null ? x.pct + '%' : x.level); }) }; // 돈은 위 예산 줄에 — 원 금액은 싣지 않는다
}
// 예산실 보고 원본 글(비서실장 요약에는 줄여서 들어간다) — 달러로, 사건명과 지시 말씀은 싣지 않는다
function uwWeekText_(w) {
  var u = function (v) { return uwUsd_(v) + '달러'; }, m = w.month, md = function (d) { return Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)); };
  var out = ['💰 예산 주간보고 (' + md(w.from) + '~' + md(w.to) + ')', '지난주 ' + u(w.used) + ' · 그 앞주 ' + u(w.prevUsed),
    '이번 달 ' + u(m.used) + (m.forecast != null ? ' · 월말 전망 ' + u(m.forecast) : ' · 월말 전망은 아직') + ' · 목표 ' + u(m.goal) + (m.over ? ' ⚠ 넘음' : ''), '요금제 ' + m.plan + ' · 총지출 ' + m.plans.map(function (p) { return p.name + ' ' + p.total + '달러'; }).join(', ')];
  if (w.watch) out.push(uwWatchLine_(w.watch));
  if (w.lastMonth) out.push('', '■ 지난달 결산', uwBudgetLine_(w.lastMonth).replace('💰 예산 — ', '· '));
  if (w.room) {
    out.push('', '■ 무료 사용량·서버용량' + (w.room.at ? '(잰 때 ' + w.room.at + ')' : ''));
    if (w.room.old) out.push('· ⚠ 어젯밤 재지 못함' + (w.room.at ? '' : ' — 기록 없음'));
    if (w.room.at) out.push('· 여유 큼: ' + (w.room.big.join(', ') || '없음'), '· 여유 적음: ' + (w.room.tight.join(', ') || '없음') + (w.room.unknown ? ' · 모름 ' + w.room.unknown + '곳' : ''));
    w.room.warn.forEach(function (t) { out.push('· △ ' + t); });
  }
  if (!w.teams.length) return out.concat('', '지난주 비용 기록이 없습니다.').join('\n');
  out.push('', '■ 팀별(괄호는 그 앞주)'); w.teams.slice(0, 8).forEach(function (t) { out.push('· ' + t.name + ' ' + u(t.won) + ' (' + uwUsd_(t.prev) + ')'); });
  out.push('', '■ 업무별(괄호는 그 앞주)'); w.kinds.slice(0, 6).forEach(function (k) { out.push('· ' + k.name + ' ' + u(k.won) + ' (' + uwUsd_(k.prev) + ')'); });
  if (w.orders.length) { out.push('', '■ 많이 든 업무지시'); w.orders.slice(0, 5).forEach(function (o) { out.push('· ' + o.name + ' ' + o.team + ' ' + u(o.won)); }); }
  return out.join('\n');
}
function uwWeeklyTick_() {
  var now = new Date(), h = Number(Utilities.formatDate(now, 'Asia/Seoul', 'HH')), today = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd');
  if (h < UW_WEEK_HOUR_ || h >= 12 || new Date(today + 'T12:00:00Z').getUTCDay() !== 1) return false;
  var P = PropertiesService.getScriptProperties(), st = {}; try { st = JSON.parse(P.getProperty(UW_WEEK_PROP_) || '{}'); } catch (e) { st = {}; }
  if (st.d !== today) st = { d: today, n: 0 };
  if (st.ok || st.n >= 3) return false;
  st.n++; P.setProperty(UW_WEEK_PROP_, JSON.stringify(st));
  // 비서실장 요약 한 통 — 팀장·부장 보고와 예산실 보고의 원본은 or_weekKeep_이 파일로 굳혀 두고, 단추가 그 화면을 연다
  try {
    var r = tg_send_(or_weekKeep_(uwWeek_()).text, { topic: 'work', buttons: [[tg_openBtn_('', 'weekly', '원본 보고 보기')]] });
    if (r && r.ok) st.ok = 1; else st.err = String(r && r.error || '보내지 못함').slice(0, 160);
  } catch (e) { st.err = String(e && e.message || e).slice(0, 160); }
  P.setProperty(UW_WEEK_PROP_, JSON.stringify(st));
  if (!st.ok && st.n >= 3) awNoticeAdd_('주간보고', '주간보고를 보내지 못함: ' + st.err + ' — 「대시보드」 메뉴의 「주간」에서 보실 수 있음', '', 'uwweek:' + today, false);
  return !!st.ok;
}
function uwBudgetSet_(body) {
  var set = uwSet_(), b = body || {}, day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), num = function (v) { v = String(v).replace(/[^\d.]/g, ''); return v === '' || isNaN(Number(v)) ? null : Number(v); };
  if (b.plan !== undefined) { if (!UW_PLANS_[b.plan]) return { ok: false, error: '모르는 요금제: ' + b.plan }; if (uwPlanOf_(set, day.slice(0, 7)) !== b.plan) { set.plans = set.plans || {}; set.plans[day.slice(0, 7)] = b.plan; } }
  [['creditUsd', 'credit', 'usd'], ['subPct', 'sub', 'pct']].forEach(function (k) {
    if (b[k[0]] === undefined) return;
    var v = num(b[k[0]]); if (v == null) { delete set[k[1]]; return; }
    if (set[k[1]] && set[k[1]][k[2]] === v) return; // 안 바꾼 값은 본 날을 그대로 둔다
    set[k[1]] = { at: day, hm: Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm') }; set[k[1]][k[2]] = v;
  });
  // [2027-01-01] 결제일·주간 한도가 차는 때·재기 시작한 날·지켜보기 — 비우면 지운다(짐작해 채우지 않음), 틀린 값이면 아무것도 저장하지 않는다
  var s = function (v) { return String(v == null ? '' : v).trim(); };
  if (b.payDay !== undefined) { var pd = s(b.payDay).replace(/일$/, ''); if (!pd) delete set.payDay; else if (/^\d{1,2}$/.test(pd) && +pd >= 1 && +pd <= 31) set.payDay = +pd; else return { ok: false, error: '결제일은 1에서 31 사이로 적어 주세요' }; }
  if (b.resetDow !== undefined || b.resetHm !== undefined) {
    var rd = s(b.resetDow), rh = s(b.resetHm); if (!rd && !rh) delete set.reset;
    else if (/^[0-6]$/.test(rd) && /^([01]\d|2[0-3]):[0-5]\d$/.test(rh)) { if (set.reset || +rd !== UW_RESET_.dow || rh !== UW_RESET_.hm) set.reset = { dow: +rd, hm: rh }; } else return { ok: false, error: '주간 한도가 새로 차는 요일과 시각을 함께 적어 주세요' };
  }
  if (b.since !== undefined) { var sc = s(b.since); if (!sc) delete set.since; else if (!/^\d{4}-\d\d-\d\d$/.test(sc) || isNaN(Date.parse(sc)) || uwAddD_(sc, 0) !== sc) return { ok: false, error: '재기 시작한 날의 날짜 모양이 아닙니다' }; else if (sc < UW_SINCE_MIN_) return { ok: false, error: '2026년 12월까지의 기록은 기준으로 쓰지 않습니다. 2027-01-01부터 적어 주세요' }; else set.since = sc; }
  if (b.subWork !== undefined) { if (b.subWork !== '끔' && b.subWork !== '지켜보기') return { ok: false, error: '「구독으로 일하기」는 끔과 지켜보기만 있습니다' }; set.subWork = b.subWork; }
  PropertiesService.getScriptProperties().setProperty(UW_SET_PROP_, JSON.stringify(set));
  return uwBudgetView_(b.ym);
}
// 화면에 보일 예산 보고 — 이번 달이면 지켜보기까지
function uwBudgetView_(ym) { var memo = {}, b = uwBudget_(ym, memo); if (b.cur) b.watch = uwWatchSafe_(memo); return b; }

// [2027-01-01] 구독 지켜보기 — 셈과 기록은 BudgetWatch.js(쓸 때 받아오는 묶음 ⑥). 묶음을 못 받아도 예산 보고와 주간보고는 나가도록 감싸는 것과 한 줄 글은 여기 둔다
function uwMd_(d) { return Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)); }
function uwWatchSafe_(memo) { try { return uwWatch_(memo); } catch (e) { return { error: String(e && e.message || e).slice(0, 160) }; } } // 지켜보기가 막혀도 예산 보고는 나간다
// 월요일 예산보고 한 줄 — 달러만, 사건은 수만
function uwWatchLine_(w) {
  if (!w) return '';
  if (w.error) return '구독 지켜보기: ⚠ 셈하지 못함';
  if (w.mode === '끔') return '구독 지켜보기: 꺼 두심';
  var ch = (w.log || []).filter(function (x) { return x.from; })[0], g = w.guide;
  return '구독 지켜보기: ' + (w.stage ? '지금 ' + w.stage + '단계 ' + w.stageName + '(전망 ' + w.usd + '달러' + (w.solid ? '' : ', 잠정') + ') · 구독으로 보냈을지 ' + w.send : '재는 중(' + w.measuring + ')') + ' · ' + (w.cycle.byPay ? '결제일(' + uwMd_(w.cycle.to) + ')' : '월말') + '까지 마감될 사건 ' + (w.due == null ? '모름' : w.due + '건')
    + (ch ? ' · ' + uwMd_(ch.d) + '에 ' + ch.from + '단계에서 ' + ch.stage + '단계로 바뀜' : '') + (g && g.needs ? ' · 하실 것: ' + g.todo[0] : '');
}

// 밤 — 재고, 경고(90%·넘음·한도 오류)만 텔레그램 시스템 주제 + 대시보드 알림(같은 날 같은 것은 한 번)
function uwRunNightly_() {
  try { uwOpenMeasure_(); } catch (e) { console.error('서버 여는 시간 못 잼: ' + (e && e.message)); }
  var r = uwMeasure_(), bad = (r.items || []).filter(function (x) { return x.level === '경고'; });
  bad.forEach(function (x) {
    var line = '📊 ' + x.name + ' — ' + uwShort_(x);
    try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('무료 몫', line, '', 'uw:' + x.id + ':' + r.d, false); } catch (e) {}
  });
  // [2026-12-31 예산실] 월말 전망이 목표를 넘으면 그달에 한 번, 쓴 돈이 정말 넘으면 한 번 더
  try { var bg = r.budget; if (bg && (bg.over || bg.spent) && typeof awNoticeAdd_ === 'function') awNoticeAdd_('예산', bg.line, '', 'uwbg:' + bg.ym + (bg.spent ? ':넘음' : ':전망'), false); } catch (e) {}
  try { uwWatchNightly_(); } catch (e) { console.error('구독 지켜보기를 적지 못함: ' + (e && e.message)); try { awNoticeAdd_('예산', '구독 지켜보기를 적지 못함: ' + String(e && e.message || e).slice(0, 120), '', 'uwwatch:' + r.d, false); } catch (e2) {} }
  // [2026-12-17 봇 글 줄이기 ⑨] 봇으로 새벽에 보내지 않는다 — 대시보드 「답하실 것」(위)과 아침 6시 브리핑(uwBrief_ — 70% 넘은 몫 한 줄씩)에 나온다.
  return r;
}
function uwShort_(x) {
  var s = x.pct != null ? x.used + '/' + x.quota + (x.unit ? x.unit.replace(/\/.*$/, '') : '') + '(' + x.pct + '%)' : (x.note || '');
  if (x.daysLeft != null) s = x.note;
  return String(s).slice(0, 110) + (x.stops && x.level === '경고' ? ' — 넘으면: ' + String(x.stops).slice(0, 40) : '');
}

// 아침 브리핑 「🌙 밤 점검」 안 — 이상만 한 줄씩, 정상은 개수만. 여유 요약(㉨)과 지난달 결산은 예산실 주간보고에(uwWeekText_)
function uwBrief_(today, yest) {
  var r = uwLast_(), bad = [], extra = [];
  if (!r || !r.d || uwDash_(r.d) < yest) return { bad: ['· ⚠ 📊 무료 몫 재기: 어젯밤 돌지 않음(마지막 ' + (r && r.at ? r.at : '기록 없음') + ')'], ok: 0, extra: [] };
  var its = r.items || [], ok = 0;
  its.forEach(function (x) { if (x.level === '경고' || x.level === '주의') bad.push('· ' + (x.level === '경고' ? '⚠' : '△') + ' 📊 ' + x.name + ' ' + uwShort_(x)); else if (x.level === '정상') ok++; });
  return { bad: bad.slice(0, 5), ok: ok, extra: extra };
}

// ---------- 화면·넥스 ----------
function uwStatus_() {
  var r = uwLast_(), hist = []; try { hist = envReadJson_(UW_HIST_NAME_, []) || []; } catch (e) {}
  return { ok: true, result: r, hist: hist.slice(-30), set: uwSet_() };
}
function uwSetSave_(body) {
  var cur = uwSet_(), b = body || {};
  if (b.budgetKrw !== undefined) { var v = Number(String(b.budgetKrw).replace(/[^\d]/g, '')); if (v) cur.budgetKrw = v; else delete cur.budgetKrw; }
  if (b.quotas && typeof b.quotas === 'object') { cur.quotas = cur.quotas || {}; Object.keys(b.quotas).forEach(function (k) { var v = Number(String(b.quotas[k]).replace(/[^\d.]/g, '')); if (v) cur.quotas[k] = v; else delete cur.quotas[k]; }); }
  if (b.manual && typeof b.manual === 'object') { cur.manual = cur.manual || {}; Object.keys(b.manual).forEach(function (k) { var m = b.manual[k] || {}; if (m.used === '' && !m.quota) { delete cur.manual[k]; return; } cur.manual[k] = { used: m.used === '' ? null : Number(m.used), quota: Number(m.quota) || null, at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd') }; }); }
  PropertiesService.getScriptProperties().setProperty(UW_SET_PROP_, JSON.stringify(cur));
  return { ok: true, set: cur };
}
function uwDispatch_(body) {
  var a = String(body && body.action || '');
  if (a === 'uw_status') return uwStatus_();
  if (a === 'uw_run') { var r = uwMeasure_(); return { ok: true, result: r }; }
  if (a === 'uw_set') { var s = uwSetSave_(body); try { uwMeasure_(); } catch (e) {} return Object.assign(s, uwStatus_()); }
  if (a === 'uw_budget') return body.week ? uwWeek_() : uwBudgetView_(body.ym);
  if (a === 'uw_budget_set') return uwBudgetSet_(body);
  return { ok: false, error: '모르는 요청: ' + a };
}
// 넥스 조회 job_lookup(kind=usage) — 「몫 어때?」·「○○ 기능 얹어도 되나?」에 같은 표를 읽어 답한다(0원)
function uwNexLookup_() {
  var r = uwLast_(); if (!r) return { 안내: '무료 몫을 아직 잰 적이 없다 — 설정 › 점검·쓰임 탭 「무료 몫」에서 「지금 재기」' };
  var bud = null; try { var b = uwBudgetView_(), w = b.watch || {}, won = function (l) { return l.map(function (x) { return x.name + ' ' + x.won.toLocaleString() + '원(' + x.n + '번)'; }); };
    bud = { 달: b.ym, 요금제: b.plan, 쓴돈원: b.used, 월말전망원: b.forecast, 전망방법: b.how, 목표원: b.goal, 지난달원: b.prevUsed, 요금제별총지출달러: b.plans, 팀별: won(b.teams), 업무지시별: b.orders.map(function (o) { return o.name + ' ' + o.team + ' 「' + o.q + '」 ' + o.won.toLocaleString() + '원'; }), 일종류별: won(b.kinds), 모델별: won(b.models), 많이든사건: won(b.cases), 돈나눔원: { 새로읽기와저장: b.parts.fresh, 다시읽기: b.parts.cacheRead, 쓴글: b.parts.out }, 크레딧잔액: b.manual.credit || '모름(설정에 적어야 함)', 구독사용량: b.manual.sub || '모름(설정에 적어야 함)', 메모: b.notes,
      구독지켜보기: w.error ? { 오류: w.error } : { 한줄: uwWatchLine_(w), 결제일: w.payDay || '적혀 있지 않음', 주기: w.cycle, 구독새로차는때: w.reset && w.reset.nextText, 주마다마감될사건: w.weeks, 안내: w.guide, 주의: '지켜보기라 구독으로 보낸 일은 없다. 요금제는 넥스 값만 본 것이고 대표가 바꾸신다' } };
  } catch (e) { bud = { 오류: String(e && e.message || e).slice(0, 120) }; }
  return { 잰때: r.at, 예산: bud, 서비스: (r.items || []).map(function (x) { return { 이름: x.name, 쓴양: x.used, 몫: x.quota, 단위: x.unit, 퍼센트: x.pct, 남은몫: x.left, 흐름: x.trend || '', 더얹을크기: x.moreText || '', 여유: x.room, 수준: x.level, 넘으면: x.stops || '', 메모: x.note || '' }; }),
    안내: '새 기능을 얹어도 되는지 물으시면 그 기능이 어느 몫을 하루(한 달) 얼마나 쓰는지 어림해 「남은몫·더얹을크기」와 견줘 답하라(여유 안/빠듯/넘음). 「모름」 칸은 모른다고 밝힌다.' };
}

// ---------- 예약 실행 이름 그대로 감싸기(본체는 이름 끝 Body_) — 걸린 시간을 「오늘 합계」에 ----------
// 1분 틱(cpPrereadTick)·아침 브리핑(sendDailyDeadlineDigest)·새벽 2시 묶음(runNightlyChiefManager)은 배포 점검이 본문 글자를 읽으므로 본문 안에서 직접 더한다(Code.js).
function booking_checkCalendarSync() { return uwTimed_('달력 맞추기', booking_checkCalendarSyncBody_, this, arguments); }
function cpOcrBatchTick() { return uwTimed_('글자인식 묶음', cpOcrBatchTickBody_, this, arguments); }
function nrNightTick() { return uwTimed_('밤 모으기', nrNightTickBody_, this, arguments); }
function bgqRunSoon() { return uwTimed_('뒤에서 할 일', bgqRunSoonBody_, this, arguments); }
function tgJobKick() { return uwTimed_('텔레그램 넥스 일', tgJobKickBody_, this, arguments); }
function aiFederationNightly() { return uwTimed_('AI 명단 점검', aiFederationNightlyBody_, this, arguments); }
function runSysAuditAiNightly() { return uwTimed_('규칙·AI 점검', runSysAuditAiNightlyBody_, this, arguments); }
function runSysAuditAiRetry() { return uwTimed_('규칙·AI 점검 다시', runSysAuditAiRetryBody_, this, arguments); }
function runEnvWatchMore() { return uwTimed_('밤 감시 이어서', runEnvWatchMoreBody_, this, arguments); }
// 밤 감시(4시) — 무료 몫 재기를 먼저(빠름, 0원) 하고 환경 감시를 돈다
function runEnvWatchNightly() {
  return uwTimed_('밤 감시(4시)', function () {
    try { uwRunNightly_(); } catch (e) { console.error('무료 몫 재기 실패: ' + (e && e.message)); }
    return runEnvWatchNightlyBody_();
  }, this, arguments);
}
