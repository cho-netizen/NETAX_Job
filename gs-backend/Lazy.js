// ============================================================
// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음
// ------------------------------------------------------------
// 세무사님 12-17 「권장대로 4가지 모두 나누자」 → 「권커푸배」(docs/_기록/세액계산엔진_분리_계획서_20261217.html 셋째 판).
// job 서버는 부를 때마다 올려 둔 코드 전체를 싣는다(1MB마다 약 0.8~1초, 12-03 잼). 늘 쓰지 않는 네 묶음 —
// ① 넥스 도구 설명표(NexTools.html) ② 세액계산 엔진(manage/taxcalc-engine.html) ③ 밤 점검(KnowHow·EnvWatch·SysAudit·
// SelfImprove·SelfInnov·CommSeams) ④ 서류 읽기(DocRead.js) — 은 job 서버에 올리지 않고(.claspignore), 처음 쓰는 순간
// job.netax.kr/app/lazy/에서 받아와 job 서버 안에서 그대로 돈다(서버 사이를 오가지 않음).
//  · 받아온 글은 지문(SHA-256)이 gs-backend/lazy-stubs/LazyStubs.js에 적힌 값과 같을 때만 쓴다 — 바꿔치기한 글은 실행하지 않는다.
//  · 묶음 밖에서 부르는 함수마다 같은 이름의 대리(LazyStubs.js)가 있어, 처음 부르면 묶음을 받아 풀고 진짜 함수를 부른다.
//  · 받아온 글은 6시간 캐시에 둔다(다음 실행은 받아오지 않음). 한 실행 안에서는 한 번만 푼다.
//  · 대리·지문·받아올 파일은 tools/build-lazy.js가 저절로 만든다(손으로 적지 않음 — tools/lazy-mods.json에 켠 묶음만).
//  · 직결 서버(Cloud Run)·시험 도구는 원본 파일을 그대로 읽으므로 이 장치를 거치지 않는다(LAZY_MODS_가 없음).
//  · 엔진은 받아오지 못하면 판정 서버(같은 원본 엔진 사본)에 물어 계산한다(그때만 한 번에 약 3초).
// ============================================================
var LAZY_TEXT_ = {};
var LAZY_EXPORTS_ = {};

function lazyOn_(mod) { return typeof LAZY_MODS_ !== 'undefined' && !!LAZY_MODS_ && !!LAZY_MODS_[mod]; }

function lazyHex_(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i++) { var b = (bytes[i] + 256) % 256; s += (b < 16 ? '0' : '') + b.toString(16); }
  return s;
}

// 묶음 글 — 캐시(6시간) → 없으면 job.netax.kr에서 받아 지문 맞대기. 못 받거나 지문이 다르면 오류로 드러냄(빈 글로 넘어가지 않음)
function lazyText_(mod) {
  if (LAZY_TEXT_[mod] != null) return LAZY_TEXT_[mod];
  if (!lazyOn_(mod)) throw new Error('코드 묶음 「' + mod + '」이 없음');
  var m = LAZY_MODS_[mod], key = 'lz_' + m.h.slice(0, 20), txt = null, cache = null;
  try { cache = CacheService.getScriptCache(); } catch (e) { cache = null; }
  if (cache) {
    try {
      var n = Number(cache.get(key + '_n') || 0);
      if (n > 0) {
        var ks = []; for (var i = 0; i < n; i++) ks.push(key + '_' + i);
        var got = cache.getAll(ks), parts = [];
        for (var j = 0; j < n; j++) { if (got[ks[j]] == null) { parts = null; break; } parts.push(got[ks[j]]); }
        if (parts) txt = parts.join('');
        if (txt != null && txt.length !== m.c) txt = null; // 글자 수가 다르면 캐시를 믿지 않음
      }
    } catch (e) { txt = null; }
  }
  if (txt == null) {
    var res;
    try { res = UrlFetchApp.fetch(LAZY_BASE_ + m.f, { muteHttpExceptions: true }); }
    catch (e) { throw new Error('코드 묶음 「' + mod + '」을 받아오지 못함: ' + String(e && e.message || e).slice(0, 120)); }
    if (res.getResponseCode() !== 200) throw new Error('코드 묶음 「' + mod + '」을 받아오지 못함(HTTP ' + res.getResponseCode() + ') — 배포 직후면 1~2분 뒤 다시');
    txt = res.getContentText('UTF-8');
    var h = lazyHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, txt, Utilities.Charset.UTF_8));
    if (h !== m.h) throw new Error('코드 묶음 「' + mod + '」의 지문이 서버에 적힌 것과 다름 — 실행하지 않음');
    if (cache) {
      try {
        var put = {}, CH = 30000, k = 0; // 한 칸 100KB 한도 — 글자 3바이트여도 넘지 않게 3만 자씩
        for (var p = 0; p < txt.length; p += CH) put[key + '_' + (k++)] = txt.slice(p, p + CH);
        put[key + '_n'] = String(k);
        cache.putAll(put, 21600);
      } catch (e) { /* 캐시에 못 넣어도 이번 실행은 그대로 씀 */ }
    }
  }
  LAZY_TEXT_[mod] = txt;
  return txt;
}

// 코드 묶음(③·④) — 받아온 글은 「(function () { …원본… return {이름: 함수…}; })」 모양. 한 실행에 한 번만 푼다
function lazyExports_(mod) {
  if (LAZY_EXPORTS_[mod]) return LAZY_EXPORTS_[mod];
  var mk = (new Function('return ' + lazyText_(mod) + ';'))();
  var ex = mk();
  if (!ex || typeof ex !== 'object') throw new Error('코드 묶음 「' + mod + '」을 풀지 못함');
  LAZY_EXPORTS_[mod] = ex;
  return ex;
}
function lazyFn_(mod, name) {
  var f = lazyExports_(mod)[name];
  if (typeof f !== 'function') throw new Error('코드 묶음 「' + mod + '」에 ' + name + '이(가) 없음');
  return f;
}
function lazyCall_(mod, name, self, args) { return lazyFn_(mod, name).apply(self, args); }

// 엔진을 받아오지 못할 때 — 엔진이 내놓는 이름 그대로, 판정 서버(같은 원본 엔진 사본)에 물어 계산하는 대리
function engineRemote_(why) {
  var w = { __remote: true, __why: String(why && why.message || why || '').slice(0, 160) };
  (typeof LAZY_ENGINE_NAMES_ !== 'undefined' ? LAZY_ENGINE_NAMES_ : []).forEach(function (n) {
    w[n] = function () { return jmRemote_({ eng: n, a: JSON.parse(JSON.stringify(Array.prototype.slice.call(arguments))) }); };
  });
  return w;
}

// 배포 직후 점검 — 켠 묶음마다 받아와 지문이 맞고 풀리는지, 대리 이름이 모두 진짜 함수로 있는지
function lazyCheck_() {
  if (typeof LAZY_MODS_ === 'undefined') return [];
  return Object.keys(LAZY_MODS_).map(function (mod) {
    try {
      var t = lazyText_(mod), miss = [];
      if (LAZY_MODS_[mod].k === 'js') {
        var ex = lazyExports_(mod);
        (LAZY_NAMES_[mod] || []).forEach(function (n) { if (typeof ex[n] !== 'function') miss.push(n); });
      }
      return { mod: mod, ok: !miss.length, 글자: t.length, 없는이름: miss.slice(0, 5) };
    } catch (e) { return { mod: mod, ok: false, 오류: String(e && e.message || e).slice(0, 160) }; }
  });
}
// [2026-12-17] 받아오는 묶음만 따로 보는 가벼운 점검(입구 lazy_check, 열쇠 있는 PC 도구만) — 배포 직후 점검 전체가 구글 6분 한도를 넘겨
//  끊기는 동안(12-08부터 결과가 안 남음)에도 이 묶음이 운영에서 받아와지고 풀리는지 바로 본다. seams:true면 이음매 줄마다 걸린 시간도(느린 줄 찾기, 5분에서 멈춤).
function lazyCheckRun_(body) {
  var t0 = Date.now(), out = { 묶음: lazyCheck_(), 켠묶음: typeof LAZY_MODS_ === 'undefined' ? [] : Object.keys(LAZY_MODS_) };
  try { out.도구수 = DRIVE_TOOLS.length; } catch (e) { out.도구수 = '오류: ' + String(e && e.message || e).slice(0, 160); }
  try { var w = getUiCalcEngine_(); out.엔진 = w && w.__remote ? '판정 서버 길' : '이 서버 안'; out.환급율 = typeof nxRefundRateAt_ === 'function' ? nxRefundRateAt_('2026-06-30') : null; } catch (e) { out.엔진 = '오류: ' + String(e && e.message || e).slice(0, 160); }
  try { var line = commSeamList_().filter(function (s) { return /^쓸 때 받아오는 코드 묶음/.test(s.길); })[0]; out.이음매줄 = line ? (line.fn() || '정상') : '줄 없음'; } catch (e) { out.이음매줄 = '오류: ' + String(e && e.message || e).slice(0, 200); }
  if (body && body.seams) {
    var times = [], list = commSeamList_();
    for (var i = 0; i < list.length && Date.now() - t0 < 300000; i++) { var a = Date.now(), m = ''; try { m = list[i].fn(); } catch (e) { m = '오류'; } times.push({ 길: String(list[i].길).slice(0, 60), 초: (Date.now() - a) / 1000 }); }
    out.이음매수 = list.length; out.잰수 = times.length; out.느린줄 = times.sort(function (x, y) { return y.초 - x.초; }).slice(0, 12);
  }
  // 배포 직후 점검 이음매 이어 보기(Code.js deploySeamCont_)가 어디까지 왔나·예약 실행이 걸려 있나
  try { out.이어보기 = JSON.parse(PropertiesService.getScriptProperties().getProperty('DEPLOY_SEAM_STATE') || 'null'); } catch (e) { out.이어보기 = '오류'; }
  try { out.예약 = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).filter(function (h) { return /deploy|Seam/i.test(h); }); } catch (e) { out.예약 = '오류: ' + String(e && e.message || e).slice(0, 120); }
  out.걸린초 = (Date.now() - t0) / 1000;
  return out;
}
