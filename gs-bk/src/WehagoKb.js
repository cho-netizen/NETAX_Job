// ============================================================
// [2026-12-05] 위하고 도우미 — 위하고 공식 도움말(고객센터 FAQ·가이드)을 넥스가 찾아 쓰고, 위하고 새 공지·업데이트를 밤에 지켜봄
// ------------------------------------------------------------
// 세무사님 12-05 「위하고를 정밀분석하여, 위하고를 제대로 사용하기 위한 도우미 기능과 위하고의 앞뒤 보조기능과 본기능중 빠진 기능을 구현하라」
//  / 「기장프로그램을 만들지 않는 것으로 결정하였으므로 위하고 사용을 최대한 보좌해야 한다」
//  · 자료: app/wehago-kb.json — tools/build-wehago-kb.js가 위하고 T 고객센터(wehagothelp.zendesk.com)·위하고 고객센터(wehagohelp.zendesk.com)의
//    공개 도움말 API에서 세무 FAQ·가이드만 골라 만든 것(배포할 때 job.netax.kr/app/ 에 함께 올라감). 고객 자료는 들어 있지 않다.
//  · 화면(manage/bookkeep.html 「위하고 도우미」·순서표 단계 「위하고 도움말」)은 같은 파일을 바로 읽어 화면 안에서 찾는다(서버를 안 거침).
//  · 넥스: job_lookup kind=wehago, search=오류 문구·메뉴 이름 → 공식 답 몇 개(원문 주소와 함께). 넥스는 이 답을 근거로 쓰되 원문 주소를 밝힌다.
//  · 밤 감시(EnvWatch.js runEnvWatch_ → envWatchWehago_): 위하고 공지·업데이트 내역에 새 글(서식 개정·신고 기한 연장·긴급 점검·전자신고 등)이 올라오면
//    아침 브리핑 📒 기장에 한 줄, 도움말 글이 바뀐 수가 많으면 「도우미 자료 다시 만들 때」 한 줄(개선 후보 보고서).
// 찾는 셈(wkbSearch_)은 화면 bookkeep.html의 wkbSearchC_와 같은 셈이다 — 한쪽을 고치면 다른 쪽도(시험 tools/wehago-kb-check.js가 둘을 맞댐).
// 0원. 바깥 호출: 넥스가 부를 때 job.netax.kr 한 번, 밤 감시 때 zendesk 두 번.
// ============================================================
var WKB_URL_ = 'https://job.netax.kr/app/wehago-kb.json';
var WKB_HOSTS_ = { T: 'https://wehagothelp.zendesk.com', W: 'https://wehagohelp.zendesk.com' };

function wkbNorm_(s) { return String(s || '').toLowerCase().replace(/[\s\[\]()<>「」『』'"`.,:;!?·•*\-_\/\\|=+~^%$#@&{}…○●■▶※]+/g, ''); }
function wkbBig_(s) { var o = {}; for (var i = 0; i < s.length - 1; i++) o[s.substr(i, 2)] = 1; return o; }
// kb = { 글:[{i,h,g,t,a,d}] } · q = 찾을 말(오류 문구·메뉴 이름) · opt.n(기본 8)·opt.group(갈래 낱말)
function wkbSearch_(kb, q, opt) {
  opt = opt || {}; q = String(q || '').trim(); if (!q || !kb || !kb.글) return [];
  var words = q.split(/[\s,·\[\]()「」<>"']+/).map(wkbNorm_).filter(function (w) { return w.length >= 2; });
  var nq = wkbNorm_(q), bq = wkbBig_(nq), nb = Object.keys(bq).length, out = [];
  kb.글.forEach(function (a) {
    if (opt.group && String(a.g).indexOf(opt.group) === -1) return;
    var nt = a._nt || (a._nt = wkbNorm_(a.t)), na = a._na || (a._na = wkbNorm_(a.a)), s = 0;
    words.forEach(function (w) { if (nt.indexOf(w) !== -1) s += 3; else if (na.indexOf(w) !== -1) s += 1; });
    if (nb >= 4) { var bt = a._bt || (a._bt = wkbBig_(nt)), hit = 0; for (var k in bq) if (bt[k]) hit++; s += 6 * hit / nb; }
    if (nq.length >= 4 && nt.indexOf(nq) !== -1) s += 6; // 오류 문구를 통째로 붙였으면 그 글이 맨 위
    if (s >= 3) out.push({ a: a, s: s });
  });
  out.sort(function (x, y) { return y.s - x.s || (y.a.d > x.a.d ? 1 : y.a.d < x.a.d ? -1 : 0); });
  return out.slice(0, opt.n || 8).map(function (x) { return x.a; });
}
function wkbUrl_(kb, a) { return ((kb && kb.주소 && kb.주소[a.h]) || (WKB_HOSTS_[a.h] || WKB_HOSTS_.T) + '/hc/ko/articles/') + a.i; }
function wkbLoad_() {
  var r = UrlFetchApp.fetch(WKB_URL_ + '?t=' + Math.floor(Date.now() / 3600000), { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) throw new Error('위하고 도우미 자료를 읽지 못했습니다(' + r.getResponseCode() + ')');
  return JSON.parse(r.getContentText('UTF-8'));
}
// 넥스 job_lookup kind=wehago
function wkbNexLookup_(input) {
  var q = String((input && (input.search || input.query)) || '').trim();
  if (!q) return { error: 'search에 위하고 오류 문구나 메뉴 이름을 넣으세요(예: 「신용카드매출전표등수령명세서 레코드길이 오류」·「급여자료입력 엑셀업로드」)' };
  var kb; try { kb = wkbLoad_(); } catch (e) { return { error: String(e && e.message || e) }; }
  var hits = wkbSearch_(kb, q, { n: 6 });
  return { ok: true, 자료: kb.출처 + ' · ' + kb.글.length + '개 · 만든 날 ' + kb.만든날, 찾은말: q,
    답: hits.map(function (a) { return { 제목: a.t, 갈래: a.g, 답: String(a.a).slice(0, 500), 고친날: a.d, 원문: wkbUrl_(kb, a) }; }),
    안내: hits.length ? '위하고 공식 답입니다 — 세무사님께 옮길 때 원문 주소를 함께 드리고, 메뉴·단추 이름은 답에 적힌 그대로 쓴다. 세법 판단은 이 답이 아니라 법령 원문으로.' : '맞는 글을 찾지 못했습니다 — 낱말을 줄이거나(메뉴 이름만) 위하고 T 고객센터 검색(' + WKB_HOSTS_.T + '/hc/ko/search?query=' + encodeURIComponent(q) + ')을 권합니다.' };
}

// ---- 밤 감시: 위하고 새 공지·업데이트 ----
var WKB_NOTICE_KEEP_ = /신고|서식|개정|업데이트|점검|장애|전자신고|연말정산|부가|원천|법인|종합소득|지급명세|간이|사업장현황|기한|연장|홈택스|수집|세무조정|조정|급여|4대보험|보수총액|위택스|지방소득세/;
var WKB_FAQ_TITLE_ = /^\s*\[(사용방법|변환오류|마감오류|기타)\]/;
function wkbRecent_(host) {
  var r = UrlFetchApp.fetch(host + '/api/v2/help_center/ko/articles.json?sort_by=created_at&sort_order=desc&per_page=60', { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error(host + ' 응답 ' + r.getResponseCode());
  return JSON.parse(r.getContentText('UTF-8')).articles || [];
}
function envWatchWehago_(state) {
  var since = state.wehagoAt ? new Date(state.wehagoAt).getTime() : Date.now() - 3 * 86400000, items = [], faqNew = 0, errs = [];
  ['T', 'W'].forEach(function (k) {
    var arts; try { arts = wkbRecent_(WKB_HOSTS_[k]); } catch (e) { errs.push(String(e && e.message || e)); return; }
    arts.forEach(function (a) {
      if (a.draft || new Date(a.created_at).getTime() <= since) return;
      var t = String(a.title || '').trim();
      if (WKB_FAQ_TITLE_.test(t)) { faqNew++; return; } // 새 FAQ는 도우미 자료를 다시 만들 때 들어감
      if (!WKB_NOTICE_KEEP_.test(t)) return;
      items.push({ 제목: t.slice(0, 120), 날짜: String(a.created_at).slice(0, 10), 원문: a.html_url || (WKB_HOSTS_[k] + '/hc/ko/articles/' + a.id) });
    });
  });
  if (!errs.length) state.wehagoAt = new Date().toISOString();
  return { items: items, faqNew: faqNew, error: errs.join(' / ') || undefined };
}
// 아침 브리핑 📒 기장 줄(BookkeepCal.js bkcal_brief_) — 어젯밤 감시가 찾은 새 공지
function wkbBriefLines_() {
  var r = typeof envWatchLast_ === 'function' ? envWatchLast_() : null, w = r && r.wehago;
  if (!w || !(w.items || []).length) return [];
  var today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), at = String(r.at || '').slice(0, 10);
  if (at && at < Utilities.formatDate(new Date(Date.now() - 86400000), 'Asia/Seoul', 'yyyy-MM-dd') && at !== today) return []; // 하루 지난 결과는 다시 안 보임
  return ['· 위하고 새 공지 ' + w.items.length + '건: ' + w.items.slice(0, 3).map(function (x) { return x.제목; }).join(' / ')];
}
