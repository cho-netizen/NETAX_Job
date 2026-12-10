// [2026-12-04] 기장 원천세 셋째 묶음 — 지급명세서·간이지급명세서 모음(0원, GAS만)
//  세무사님 12-03 「권장대로, 커푸배」(기장조정_위하고_계획서_20261203 요소 22 원천세·급여·연말정산) → 12-04 「계속」(지급명세서·간이지급명세서)
//  하는 일: 진행판 「간이지급명세서(…)」·「지급명세서 제출(…)」 줄 하나를 고르면, 같은 거래처의 그 기간 「원천세 신고·납부」 줄마다
//   기간 폴더에 저장해 둔 원천세 계산(원천세계산_기간.json — keep.명세 = 사람별 급여대장)을 모아 사람 × 지급월로 합친다.
//   지급명세서 제출 줄이면 같은 해 연말정산 저장본(연말정산계산_…json)과 사람마다 총급여·기납부세액을 맞댄다.
//  근거(원문 — 업무관리자/법령/읽기용(md)/소득세법):
//   소득세법 §164① 「지급명세서를 그 지급일 … 이 속하는 과세기간의 다음 연도 2월 말일(제3호에 따른 사업소득과 제4호에 따른 근로소득 또는 퇴직소득, … 다음 연도 3월 10일 …)까지」
//    — 단서: 「제4호의 근로소득 중 대통령령으로 정하는 일용근로자의 근로소득의 경우에는 그 지급일이 속하는 달의 다음 달 말일 … 까지」
//   소득세법 §164⑦ 「제164조의3제1항제2호(…) 또는 제3호의 소득에 대한 간이지급명세서를 제출한 경우에는 그 제출한 부분에 대하여 지급명세서를 제출한 것으로 본다.」
//   소득세법 §164의3① 1. 일용근로자가 아닌 근로자에게 지급하는 근로소득 2. 원천징수대상 사업소득 3. 제21조제1항제19호에 해당하는 기타소득
//    — 제출 기한 「그 소득 지급일 … 이 속하는 달의 다음 달 말일」, 2026.7.1 시행판 [시행일] 주석: 1호(근로)의 개정부분은 아직 시행 전(2027.1.1 시행판에서 주석 없어짐)
//   서식 소득세법 시행규칙 [별지 제24호의4서식(1)] 간이지급명세서(근로소득)(개정 2021.5.17.) 작성방법 2·8:
//    「해당 연도의 반기 마지막 달의 다음 달 말일 … 까지 제출」 · 「⑱ 급여 등란에는 「소득세법」 제20조제2항에 따른 "총급여액"에서 같은 조 제1항제3호의 「법인세법」에 따라 상여로 처분된 금액을 제외한 금액」
//   서식 [별지 제24호의4서식(2)] 간이지급명세서(거주자의 사업소득)(개정 2026.3.20.) — 귀속연도·귀속월·업종구분·성명·등록번호·지급액·세율·소득세·지방소득세
//  모으지 못하는 것(화면·넥스가 그대로 알림): 주민등록번호·업종구분 코드(저장본에 없음 — 위하고·홈택스에서 고름) · 인정상여(⑲) · 반기 원천세 저장본의 달 나눔
//  쓰는 곳: 화면 진행판 「모음」(bookkeep.html) · 넥스 biz_pay_collect(Code.js) · 이음매 점검 줄(Federation.js)

var BKPAY_KINDS_ = { 근로: '근로소득(상용)', 일용: '일용근로소득', 퇴직: '퇴직소득', 사업: '원천징수대상 사업소득', 기타: '기타소득', 이자: '이자소득', 배당: '배당소득' };

// 진행판 줄의 기간 글자 → { year, months:[…], semi:'H1'|'H2'|'' }
function bkpay_period_(period) {
  var s = String(period || ''), m;
  if ((m = /(\d{4})\D+상반기/.exec(s))) return { year: +m[1], months: [1, 2, 3, 4, 5, 6], semi: 'H1' };
  if ((m = /(\d{4})\D+하반기/.exec(s))) return { year: +m[1], months: [7, 8, 9, 10, 11, 12], semi: 'H2' };
  if ((m = /(\d{4})\D(\d{1,2})월/.exec(s))) return { year: +m[1], months: [+m[2]], semi: '' };
  if ((m = /(\d{4})년/.exec(s))) return { year: +m[1], months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], semi: '' };
  return null;
}
// 고른 줄 → 모을 소득 종류
function bkpay_kinds_(tax) {
  var t = String(tax || '');
  if (/간이지급명세서/.test(t)) return /근로/.test(t) ? ['근로'] : /사업/.test(t) ? ['사업'] : /기타/.test(t) ? ['기타'] : ['사업', '기타'];
  if (/지급명세서/.test(t)) return ['근로', '퇴직', '사업', '기타', '일용', '이자', '배당'];
  return null;
}

// 합치기(Drive 없이 — 시험·넥스 같은 길). saves: [{ key, period, keep(원천세계산 저장본) | null }], ye: 연말정산 저장본 또는 null
function bkpay_build_(target, saves, ye) {
  var P = bkpay_period_(target.period), kinds = bkpay_kinds_(target.tax);
  if (!P || !kinds) return { ok: false, error: '이 줄(' + (target.tax || '') + ' ' + (target.period || '') + ')은 모음을 만들 수 없습니다 — 간이지급명세서·지급명세서 제출 줄만' };
  var want = {}; P.months.forEach(function (m) { want[m] = 1; });
  var out = { 근로: {}, 일용: {}, 퇴직: {}, 사업: {}, 기타: {}, 이자: {}, 배당: {} }, missing = [], used = [], notes = [], warn = [];
  var num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; };
  function slot(kind, name, extra) {
    var nm = String(name || '').trim() || '(이름 없음)', o = out[kind];
    if (!o[nm]) { o[nm] = { 이름: nm, 달: {}, 합계: {} }; Object.keys(extra || {}).forEach(function (k) { o[nm][k] = extra[k]; }); }
    return o[nm];
  }
  function add(p, monthKey, vals) {
    var d = p.달[monthKey] || (p.달[monthKey] = {});
    Object.keys(vals).forEach(function (k) { d[k] = num(d[k]) + num(vals[k]); p.합계[k] = num(p.합계[k]) + num(vals[k]); });
  }
  (saves || []).forEach(function (s) {
    var q = bkpay_period_(s.period); if (!q || q.year !== P.year) return;
    var hit = q.months.filter(function (m) { return want[m]; }); if (!hit.length) return;
    if (!s.keep || !s.keep.명세) { missing.push({ key: s.key, 기간: s.period, 까닭: s.err ? '저장본을 읽지 못함 — ' + s.err : s.keep ? '원천세 계산 저장본에 사람별 명세가 없음(예전 판)' : '원천세 계산 저장본 없음 — 세액계산 › 원천세로 계산·저장' }); return; }
    used.push(s.period);
    var mk = q.semi ? q.semi : String(q.months[0]), det = s.keep.명세;
    if (q.semi && hit.length < q.months.length) warn.push(s.period + ' — 반기 원천세 저장본이라 달을 나눌 수 없어 반기 칸에 통째로 넣었습니다');
    if (kinds.indexOf('근로') >= 0) (det.근로 || []).forEach(function (r) {
      var mo = Math.max(1, num(r.월수) || 1);
      add(slot('근로', r.이름), mk, { 급여등: num(r.과세급여) * mo, 비과세: num(r.비과세) * mo, 소득세: num(r.소득세), 지방소득세: num(r.지방합) });
    });
    if (kinds.indexOf('일용') >= 0) (det.일용 || []).forEach(function (r) { add(slot('일용', r.이름), mk, { 인원: num(r.인원), 지급액: num(r.총지급), 소득세: num(r.소득세), 지방소득세: num(r.지방합) }); });
    if (kinds.indexOf('퇴직') >= 0) (det.퇴직 || []).forEach(function (r) { add(slot('퇴직', r.이름), mk, { 퇴직급여: num(r.퇴직급여), 비과세: num(r.비과세), 소득세: num(r.소득세), 이연세액: num(r.이연세액), 지방소득세: num(r.지방합) }); });
    if (kinds.indexOf('사업') >= 0) (det.사업 || []).forEach(function (r) { add(slot('사업', r.이름, { 세율: num(r.율) || 3 }), mk, { 지급액: num(r.지급액), 소득세: num(r.소득세), 지방소득세: num(r.지방합) }); });
    if (kinds.indexOf('기타') >= 0) (det.기타 || []).forEach(function (r) {
      if (/간이지급명세서/.test(target.tax) && !r.인적용역) return; // §164의3①3호 = §21①19호(인적용역)만
      add(slot('기타', r.이름, { 인적용역: !!r.인적용역 }), mk, { 지급액: num(r.지급액), 필요경비: num(r.필요경비), 소득금액: num(r.소득금액), 소득세: num(r.소득세), 지방소득세: num(r.지방합) });
    });
    ['이자', '배당'].forEach(function (k) { if (kinds.indexOf(k) >= 0) (det[k] || []).forEach(function (r) { add(slot(k, r.이름, { 세율: num(r.세율) }), mk, { 지급액: num(r.지급액), 소득세: num(r.소득세), 지방소득세: num(r.지방합) }); }); });
  });
  var list = {}, count = 0;
  Object.keys(out).forEach(function (k) {
    list[k] = Object.keys(out[k]).sort().map(function (n) { return out[k][n]; }); count += list[k].length;
    var seen = {}; list[k].forEach(function (p) { var b = p.이름.replace(/\s+/g, ''); if (seen[b]) warn.push(BKPAY_KINDS_[k] + ' — 「' + p.이름 + '」 이름이 띄어쓰기만 다르게 둘 — 같은 사람이면 원천세 계산에서 이름을 맞추세요'); seen[b] = 1; });
  });
  // 연말정산 맞대기 — 지급명세서 제출 줄만(근로 지급명세서 = 원천징수영수증 24호(1))
  var cmp = [];
  if (ye && ye.직원 && kinds.indexOf('근로') >= 0 && /지급명세서 제출/.test(target.tax)) {
    var byName = {}; list.근로.forEach(function (p) { byName[p.이름.replace(/\s+/g, '')] = p; });
    ye.직원.forEach(function (e) {
      if (!e || !e.요약) return; var nm = String(e.이름 || '').replace(/\s+/g, ''), p = byName[nm];
      var row = { 이름: e.이름 || '', 연말정산총급여: num(e.요약.총급여), 매월급여등: p ? num(p.합계.급여등) : 0, 연말정산기납부: num(e.요약.기납부), 매월소득세: p ? num(p.합계.소득세) : 0 };
      row.급여차이 = row.연말정산총급여 - row.매월급여등; row.세액차이 = row.연말정산기납부 - row.매월소득세;
      if (!p) row.알림 = '원천세 매월 명세에 이 이름이 없음';
      else if (row.급여차이 || row.세액차이) row.알림 = '다름 — 종전근무지·상여·연말 지급분·이름 차이를 보세요';
      if (p) delete byName[nm];
      cmp.push(row);
    });
    Object.keys(byName).forEach(function (k) { cmp.push({ 이름: byName[k].이름, 연말정산총급여: 0, 매월급여등: num(byName[k].합계.급여등), 연말정산기납부: 0, 매월소득세: num(byName[k].합계.소득세), 급여차이: -num(byName[k].합계.급여등), 세액차이: -num(byName[k].합계.소득세), 알림: '연말정산 저장본에 이 이름이 없음 — 중도퇴사자면 퇴사 때 연말정산(A02)' }); });
  } else if (/지급명세서 제출/.test(target.tax) && kinds.indexOf('근로') >= 0 && list.근로.length) notes.push('같은 해 연말정산 저장본이 없어 총급여·기납부세액 맞대기를 못 했습니다 — 이 줄에서 「계산」(연말정산)을 먼저 저장하면 맞댑니다');
  if (missing.length) warn.push('원천세 계산 저장본이 빠진 달 ' + missing.length + '개 — 모음이 그만큼 모자랍니다');
  if (/간이지급명세서\(근로\)/.test(target.tax)) notes.push('⑱ 급여 등 = 비과세를 뺀 총급여액(서식 작성방법 8) — 인정상여(⑲)는 원천세 계산에 없어 0으로 둡니다');
  if (list.사업.length || list.기타.length) notes.push('사업·기타 간이지급명세서의 주민(사업자)등록번호·업종구분 코드는 저장본에 없습니다 — 위하고·홈택스에서 고르세요');
  if (/지급명세서 제출/.test(target.tax)) notes.push('간이지급명세서를 낸 사업소득·인적용역 기타소득은 그 부분 지급명세서를 낸 것으로 봅니다(소득세법 §164⑦) · 일용근로 지급명세서는 매달 다음 달 말일(§164① 단서)');
  return { ok: true, 대상: { 줄: target.key || '', 신고: target.tax, 기간: target.period, 연도: P.year, 달: P.months, 소득: kinds.map(function (k) { return BKPAY_KINDS_[k]; }) },
    근로: list.근로, 일용: list.일용, 퇴직: list.퇴직, 사업: list.사업, 기타: list.기타, 이자: list.이자, 배당: list.배당,
    사람수: count, 모은기간: used, 빠진기간: missing, 연말정산맞대기: cmp, 알림: notes, 경고: warn };
}

// 서버 — body: { key: 진행판 줄 }
function bkpay_collect_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_(), rows = bkcal_rows_(book), x = rows.filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var P = bkpay_period_(x.period); if (!P || !bkpay_kinds_(x.tax)) return bkpay_build_(x, [], null);
  var saves = rows.filter(function (r) { return r.bid === x.bid && /^원천세 신고/.test(r.tax); }).map(function (r) {
    var q = bkpay_period_(r.period), keep = null, err = ''; if (!q || q.year !== P.year) return null;
    if (r.fid) { try { var it = DriveApp.getFolderById(r.fid).getFilesByName(bkvat_fileName_(r, { 세목: '원천세' })); if (it.hasNext()) keep = JSON.parse(it.next().getBlob().getDataAsString()); } catch (e) { err = String(e && e.message || e).slice(0, 80); } }
    return { key: r.key, period: r.period, keep: keep, err: err };
  }).filter(function (s) { return s; });
  var ye = null, yeErr = '';
  if (/지급명세서 제출/.test(x.tax) && x.fid) { try { var it2 = DriveApp.getFolderById(x.fid).getFilesByName(bkvat_fileName_(x, { 세목: '연말정산' })); if (it2.hasNext()) ye = JSON.parse(it2.next().getBlob().getDataAsString()); } catch (e) { yeErr = String(e && e.message || e).slice(0, 80); } }
  var out = bkpay_build_(x, saves, ye);
  if (yeErr && out.ok) out.경고.push('연말정산 저장본을 읽지 못함 — ' + yeErr);
  if (out.ok) { out.거래처 = x.name; out.기한 = x.due; }
  return out;
}
// 넥스 biz_pay_collect — 읽기만(저장 없음, 토큰 0)
function bkpay_nexCollect_(input) { if (input && input.wehago_excel) return bkpay_wehagoPay_({ key: input.key }); return bkpay_collect_({ key: input && input.key }); } // [2026-12-05] wehago_excel이면 위하고 급여자료 엑셀

// ---- [2026-12-05] 위하고 [급여자료입력] 엑셀 — 원천세 계산 저장본(사람별 급여대장)을 위하고에 올릴 엑셀로 ----
//  세무사님 12-05 「위하고의 앞뒤 보조기능 … 위하고 사용을 최대한 보좌해야 한다」. 위하고 T 고객센터 「[급여자료입력] 엑셀업로드 적용 방법」:
//  [인사관리] › [급여자료입력] › 귀속·지급연월 조회 › 더보기 › 엑셀불러오기 → 엑셀업로드 창에서 사원번호·성명·수당·공제 항목 짝짓기(머리글이 자유)
//  → 사원코드연결(엑셀과 위하고 사원코드가 다르면). 그래서 머리글은 위하고 항목 이름에 가깝게 두고, 짝짓기는 위하고에서.
//  · 금액은 넥스 원천세 계산 그대로(소득세 = 근로소득 간이세액, 지방소득세 = 그 10%, 4대보험 = 같이 셈한 근로자 몫에서 두루누리 지원 뺀 것)
//  · 사원번호는 넥스에 없어 비워 둠(위하고 사원코드연결로). 주민등록번호는 넣지 않음. 0원(GAS만).
//  · [12-09] 머리글은 위하고 수당·공제 이름 그대로 — 위하고 「엑셀업로드」가 이름이 같은 칸만 저절로 짝짓는다(실제 화면 확인: 「비과세(식대 등)」·「장기요양보험」은 짝이 안 잡혀 빠짐 → 「식대」·「장기요양보험료」)
var BKPAY_WH_HEAD_ = ['사원번호', '성명', '귀속연월', '지급연월', '기본급', '식대', '지급합계', '국민연금', '건강보험', '장기요양보험료', '고용보험', '소득세', '지방소득세', '공제합계', '차인지급액'];
function bkpay_wehagoRows_(keep, period) {
  var num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; }, rows = [], notes = [];
  var det = (keep && keep.명세 && keep.명세.근로) || [], ins = {};
  ((keep && keep.보험 && keep.보험.직원) || []).forEach(function (p) { if (p && p.이름) ins[String(p.이름).trim()] = p; });
  var P = bkpay_period_(period), ym = P ? P.year + '-' + ('0' + (P.semi ? P.months[P.months.length - 1] : P.months[0])).slice(-2) : '';
  if (P && P.semi) notes.push('반기 원천세 저장본 — 한 달 치 급여로 만들었습니다(직원마다 「월수」만큼 같은 급여). 달마다 다르면 위하고에서 달마다 고치세요');
  det.forEach(function (r) {
    var nm = String(r.이름 || '').trim(); if (!nm) return;
    var gross = num(r.월급여), nt = num(r.비과세), base = Math.max(0, gross - nt), p = ins[nm], b = p && p.본인 ? p.본인 : null, d = p && p.두루누리 && p.두루누리.줄 ? p.두루누리.줄 : {};
    var nps = b ? Math.max(0, num(b.국민연금) - num(d.국민연금본인)) : '', hi = b ? num(b.건강) : '', ltc = b ? num(b.장기요양) : '', ui = b ? Math.max(0, num(b.고용) - num(d.고용본인)) : '';
    var tax = num(r.간이세액 != null ? r.간이세액 : r.소득세 / Math.max(1, num(r.월수) || 1)), loc = num(r.지방소득세 != null ? r.지방소득세 : Math.floor(tax / 10));
    var ded = (b ? nps + hi + ltc + ui : num(r.공제기타)) + tax + loc;
    if (!b && num(r.공제기타)) notes.push(nm + ' — 4대보험을 따로 셈하지 않고 「공제기타」 ' + num(r.공제기타).toLocaleString('ko-KR') + '원만 있어 보험 칸은 비우고 공제합계에만 넣었습니다');
    rows.push(['', nm, ym, ym, base, nt, gross, nps, hi, ltc, ui, tax, loc, ded, gross - ded]);
  });
  return { rows: rows, notes: notes };
}
// ---- [2026-12-10] 위하고 [사업소득자료입력](SWBU0102) 엑셀 — 원천세 계산 저장본의 원천징수대상 사업소득(3%) 사람별 줄 ----
//  세무사님 12-10 「5번을 네가 할 수 없나?」 → 「ㅇ」: 위하고 기능 › 엑셀서식 내려받기로 받은 saup_excel.xls(업무관리자/위하고서식)를 그대로 읽어 맞춤.
//  그 서식: 1행 제목 · 2행 안내 · 3행 머리글(B~O) · 4행부터 A 번호 + 자료. 칸 메모(위하고 원문 요약) — 귀속년월 「2015.01」(귀속·지급 연도가 다르면 연도 필수) ·
//  지급년월일 「2015.01.25」 · 주민등록번호 숫자 13자리 · 소득구분은 목록에서 고름(병의원·저술가·화가관련 … 서식 안 목록) · 영수일자 「2015.01.25」 ·
//  세율은 % 빼고(3) · 내.외국인구분 0.내국인 1.외국인(비우면 내국인). 서식은 「서식명·형태를 바꾸면 올라가지 않음」이라 행·열 자리를 그대로 둔다.
//  · 주소는 비움. 주민등록번호·소득구분·내외국인은 커넥터가 읽은 위하고 [사업소득자등록]에서(아래 people), 지급년월일은 지급월 말일.
var BKPAY_WH_SAUP_HEAD_ = ['귀속년월', '지급년월일', '소득자명', '주민등록번호', '기본주소', '상세주소', '소득구분', '영수일자', '지급총액', '세율(%)', '소득세', '지방소득세', '내.외국인구분', '연말정산'];
var BKPAY_WH_SAUP_GUIDE_ = '위하고 [인사관리] › [사업소득자료입력]에서 지급년월 조회 → 기능 › 엑셀서식 불러오기(「기존 데이터 삭제안하고 추가불러오기」)로 이 엑셀을 올립니다. 주민등록번호·소득구분은 커넥터가 위하고 [사업소득자등록]에서 읽어 채웠습니다 — 등록에 없는 사람은 먼저 등록하세요';
// [2026-12-10] 세무사님 「커넥터로 읽어서 하라」 — 12-10 송원 위하고에 올려 보니 지급년월일·주민등록번호·소득구분이 비면 「잘못되었습니다」로 거절(저장 0).
//  people = 화면이 커넥터(1.9.65 saupPeople)로 읽은 위하고 [사업소득자등록] 목록 [{name, social(숫자 13), foreign, incName}] — 이름(띄어쓰기 무시)으로 짝짓는다.
//  주민번호는 이 엑셀(거래처 기간 폴더)에만 쓰고 기록·캐시·답에는 남기지 않는다. 지급년월일은 저장본에 없어 지급월 말일로(알림에 적음).
function bkpay_wehagoSaupRows_(keep, period, people) {
  var num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; }, rows = [], notes = [], miss = [];
  var det = (keep && keep.명세 && keep.명세.사업) || [], P = bkpay_period_(period);
  var mo = P ? (P.semi ? P.months[P.months.length - 1] : P.months[0]) : 0;
  var ym = P ? P.year + '.' + ('0' + mo).slice(-2) : '';
  var payDay = P ? ym + '.' + ('0' + new Date(P.year, mo, 0).getDate()).slice(-2) : '';
  if (P && P.semi && det.length) notes.push('반기 원천세 저장본 — 사업소득을 반기 마지막 달(' + ym + ') 한 줄로 넣었습니다. 달마다 지급했으면 위하고에서 나누세요');
  var key = function (s) { return String(s || '').replace(/\s+/g, ''); }, book = {};
  (Array.isArray(people) ? people : []).forEach(function (p) { if (p && p.name) (book[key(p.name)] = book[key(p.name)] || []).push(p); });
  var hasBook = Array.isArray(people);
  det.forEach(function (r) {
    var nm = String(r.이름 || '').trim(); if (!nm) return;
    var hit = book[key(nm)] || [], p = hit.length === 1 ? hit[0] : null, soc = p ? String(p.social || '').replace(/\D/g, '') : '';
    if (soc.length !== 13) { p = null; soc = ''; }
    if (!p) miss.push(nm + (hit.length > 1 ? '(같은 이름 ' + hit.length + '명)' : ''));
    rows.push([ym, payDay, nm, soc, '', '', p ? String(p.incName || '').replace(/\s+/g, '') : '', '', num(r.지급액), num(r.율) || 3, num(r.소득세), num(r.지방합), p && p.foreign ? '1' : (p ? '0' : ''), '']);
  });
  if (rows.length && payDay) notes.push('지급년월일은 저장본에 없어 지급월 말일(' + payDay + ')로 넣었습니다 — 실제 지급일이 다르면 위하고에서 고치세요');
  if (rows.length && !hasBook) notes.push('위하고 [사업소득자등록]을 읽지 못해 주민등록번호·소득구분이 비었습니다 — 이대로는 위하고가 받지 않습니다(커넥터·위하고 로그인 확인 뒤 다시)');
  else if (miss.length) notes.push('위하고 [사업소득자등록]에 없는 사람: ' + miss.join(', ') + ' — 먼저 등록하세요(그 줄은 주민등록번호·소득구분이 비어 위하고가 받지 않습니다)');
  return { rows: rows, notes: notes, matched: rows.length - miss.length };
}
function bkpay_xlsxSaup_(folder, name, rows) {
  var old = folder.getFilesByName(name); while (old.hasNext()) { try { old.next().setTrashed(true); } catch (e) {} }
  var ss = SpreadsheetApp.create('_bkpay_saup_' + Date.now()), id = ss.getId(), H = BKPAY_WH_SAUP_HEAD_;
  try {
    var sh = ss.getSheets()[0]; sh.setName('Sheet1');
    sh.getRange(1, 1).setValue(' 사업소득자료입력 ※ 본 서식은 SmartA 인사급여 사업소득자료입력 메뉴 엑셀 업로드용 서식입니다(넥스가 원천세 계산 저장본으로 만듦)');
    sh.getRange(2, 1).setValue('◈ 사업소득자료입력으로 엑셀 데이터를 반영하기 전 사업소득자입력의 사원정보를 먼저 등록하세요');
    sh.getRange(3, 2, 1, H.length).setValues([H]).setFontWeight('bold');
    if (rows.length) {
      sh.getRange(4, 1, rows.length, 9).setNumberFormat('@'); sh.getRange(4, 14, rows.length, 2).setNumberFormat('@');
      sh.getRange(4, 1, rows.length, H.length + 1).setValues(rows.map(function (r, i) { return [String(i + 1)].concat(r); }));
      sh.getRange(4, 10, rows.length, 4).setNumberFormat('#,##0');
    }
    SpreadsheetApp.flush();
    var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + id + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('엑셀로 내보내기 실패(HTTP ' + res.getResponseCode() + ')');
    var f = folder.createFile(res.getBlob().setName(name));
    return { 파일: name, id: f.getId(), url: f.getUrl() };
  } finally { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
}
function bkpay_xlsx_(folder, name, head, rows) {
  var old = folder.getFilesByName(name); while (old.hasNext()) { try { old.next().setTrashed(true); } catch (e) {} }
  var ss = SpreadsheetApp.create('_bkpay_tmp_' + Date.now()), id = ss.getId();
  try {
    var sh = ss.getSheets()[0]; sh.setName('급여자료');
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8eef7');
    if (rows.length) { sh.getRange(2, 1, rows.length, 4).setNumberFormat('@'); sh.getRange(2, 1, rows.length, head.length).setValues(rows); sh.getRange(2, 5, rows.length, head.length - 4).setNumberFormat('#,##0'); }
    sh.setFrozenRows(1); SpreadsheetApp.flush();
    var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + id + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('엑셀로 내보내기 실패(HTTP ' + res.getResponseCode() + ')');
    var f = folder.createFile(res.getBlob().setName(name));
    return { 파일: name, id: f.getId(), url: f.getUrl() };
  } finally { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
}
// ---- [2026-12-09 위하고 5단계 급여] 위하고 [급여자료입력](SWSA0101) 사원별 급여·공제 ↔ 넥스 원천세 계산(사람별 급여대장) 맞대기 ----
//  세무사님 12-09 「권커푸배」(위하고_5단계_급여4대보험_계획서_20261209 「가」). 커넥터가 귀속연월마다 읽은 것(읽기만 — 재계산·완료·삭제 안 누름)을
//  넥스 원천세 계산 저장본과 사람(이름)마다 맞댄다. 10원 넘게 다르면 진행판 「검토」 칸·답하실 것. 넥스 저장본이 없으면 위하고 값만 보여 준다. 0원(GAS만).
var BKPAY_WH_KEYS_ = [['지급합계', 6, function (e) { return e.지급합계; }], ['국민연금', 7, function (e) { return bkpay_whDed_(e, /국민연금/); }], ['건강보험', 8, function (e) { return bkpay_whDed_(e, /^건강/); }],
  ['장기요양', 9, function (e) { return bkpay_whDed_(e, /장기요양/); }], ['고용보험', 10, function (e) { return bkpay_whDed_(e, /고용/); }], ['소득세', 11, function (e) { return bkpay_whDed_(e, /^소득세/); }], ['지방소득세', 12, function (e) { return bkpay_whDed_(e, /지방소득세/); }]];
function bkpay_whDed_(e, re) { return ((e && e.공제) || []).filter(function (d) { return re.test(String(d.항목 || '')); }).reduce(function (s, d) { return s + (Number(d.금액) || 0); }, 0); }
// nexRows: bkpay_wehagoRows_().rows(사람마다 한 달 치) 또는 [] · months: { 'YYYYMM': 커넥터 pay 결과 }
function bkpay_whCompare_(nexRows, months) {
  var nex = {}; (nexRows || []).forEach(function (r) { nex[String(r[1]).replace(/\s+/g, '')] = r; });
  var hasNex = Object.keys(nex).length > 0, out = [], diffs = [], none = [];
  Object.keys(months || {}).sort().forEach(function (ym) {
    var m = months[ym] || {}, emps = Array.isArray(m.emps) ? m.emps : [];
    if (m.none || !emps.length) { none.push(ym); return; }
    var seen = {};
    emps.forEach(function (e) {
      var nm = String(e.이름 || '').replace(/\s+/g, ''); seen[nm] = 1;
      var n = nex[nm], line = { ym: ym, 이름: e.이름, 위하고: {}, 넥스: {}, 다름: [] };
      BKPAY_WH_KEYS_.forEach(function (k) {
        var wv = Math.round(Number(k[2](e)) || 0); line.위하고[k[0]] = wv;
        if (!n) return; var nv = n[k[1]] === '' ? null : Math.round(Number(n[k[1]]) || 0); line.넥스[k[0]] = nv;
        if (nv != null && Math.abs(nv - wv) >= 10) line.다름.push(k[0] + ' 넥스 ' + nv.toLocaleString('ko-KR') + ' ≠ 위하고 ' + wv.toLocaleString('ko-KR'));
      });
      if (hasNex && !n) line.다름.push('넥스 원천세 계산에 없는 사람');
      if (line.다름.length) diffs.push(ym.slice(0, 4) + '-' + ym.slice(4) + ' ' + e.이름 + ': ' + line.다름.join(', '));
      out.push(line);
    });
    if (hasNex) Object.keys(nex).forEach(function (nm) { if (!seen[nm]) diffs.push(ym.slice(0, 4) + '-' + ym.slice(4) + ' ' + nex[nm][1] + ': 위하고 급여자료에 없는 사람'); });
  });
  return { lines: out, diffs: diffs, none: none, hasNex: hasNex };
}
// body: { key: 진행판 원천세 신고 줄, wh: { months: { 'YYYYMM': pay 결과 } }, by }
function bkpay_fromWh_(body) {
  var key = bk_str_(body && body.key, 200), wh = (body && body.wh) || {}, months = wh.months || {};
  if (!key) return { ok: false, error: '진행판 줄이 정해지지 않았습니다' };
  var book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^원천세 신고/.test(x.tax)) return { ok: false, error: '원천세 신고 줄에서만 맞댑니다(' + x.tax + ')' };
  if (!Object.keys(months).length) return { ok: false, error: '위하고에서 읽은 달이 없습니다' };
  var keep = null;
  if (x.fid) { try { var it = DriveApp.getFolderById(x.fid).getFilesByName(bkvat_fileName_(x, { 세목: '원천세' })); if (it.hasNext()) keep = JSON.parse(it.next().getBlob().getDataAsString()); } catch (e) {} }
  var nexRows = keep ? bkpay_wehagoRows_(keep, x.period).rows : [], c = bkpay_whCompare_(nexRows, months);
  var people = {}; c.lines.forEach(function (l) { people[l.이름] = 1; });
  var flag = c.diffs.length ? x.name + ' ' + x.period + ' 위하고 급여대장 — ' + c.diffs.slice(0, 8).join(' · ') /* 검토 칸은 ' / '로 나뉘므로 깃발 안은 ' · ' — 다시 같으면 통째로 걷힘 */ + (c.diffs.length > 8 ? ' 외 ' + (c.diffs.length - 8) + '건' : '') : '';
  var file = null;
  if (x.fid) { try {
    var folder = DriveApp.getFolderById(x.fid), name = '위하고_급여대장_' + String(x.period).replace(/[^\w가-힣~-]/g, '') + '.json';
    var txt = JSON.stringify({ 읽은때: new Date().toISOString(), 읽은이: String(body.by || '세무사님'), 달: Object.keys(months), 맞대기: c }, null, 1);
    var f2 = folder.getFilesByName(name); if (f2.hasNext()) { file = f2.next(); file.setContent(txt); } else file = folder.createFile(name, txt, MimeType.PLAIN_TEXT);
  } catch (e) {} }
  var out = withLock_(15000, function () {
    var b2 = bk_book_(), sh = bkcal_tab_(b2), y = bkcal_rows_(b2).filter(function (r) { return r.key === key; })[0];
    if (!y) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    var note = '위하고 급여대장 ' + Object.keys(months).length + '개월(' + (c.none.length ? '급여 없음 ' + c.none.length + '개월 · ' : '') + Object.keys(people).length + '명) — ' + (!c.hasNex ? '넥스 원천세 계산 저장본 없음' : c.diffs.length ? '다름 ' + c.diffs.length + '건' : '넥스 계산과 같음');
    y.read = [note].concat(String(y.read || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 급여대장') !== 0; })).join(' / ').slice(0, 1000);
    y.check = String(y.check || '').split(' / ').filter(function (s) { return s && s.indexOf('위하고 급여대장') === -1; }).concat(flag ? [flag] : []).join(' / ').slice(0, 1000);
    y.updated = bk_today_(); y.by = String(body.by || '세무사님');
    var at = y._row; delete y._row; bkcal_put_(sh, at, y);
    return { ok: true, row: y, flag: flag };
  });
  if (out && out.ok) { out.cmp = c; if (file) out.fileUrl = file.getUrl();
    if (flag) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', flag, '', 'bkpay|' + key); } catch (e) {} } }
  return out;
}
function bkpay_whApi_(body) { return bkpay_fromWh_({ key: body && body.key, wh: body && body.wh, by: '세무사님' }); }
// 서버 — body: { key: 진행판 원천세 신고 줄 }
function bkpay_wehagoPay_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_(), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
  if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^원천세 신고/.test(x.tax)) return { ok: false, error: '원천세 신고 줄에서만 만듭니다' };
  if (!x.fid) return { ok: false, error: '이 줄의 기간 폴더가 아직 없습니다 — 먼저 「계산」에서 원천세를 셈해 저장하세요' };
  var folder = DriveApp.getFolderById(x.fid), it = folder.getFilesByName(bkvat_fileName_(x, { 세목: '원천세' }));
  if (!it.hasNext()) return { ok: false, error: '원천세 계산 저장본이 없습니다 — 「계산」 › 원천세에서 직원 급여를 넣고 「진행판에 저장」을 먼저 하세요' };
  var keep = JSON.parse(it.next().getBlob().getDataAsString()), b = bkpay_wehagoRows_(keep, x.period), sp = bkpay_wehagoSaupRows_(keep, x.period, body && body.people);
  if (!b.rows.length && !sp.rows.length) return { ok: false, error: '저장본에 직원 급여(근로)·사업소득 줄이 없습니다' };
  var tag = String(x.period).replace(/[\/:*?"<>|\s]+/g, '_'), f = null, saup = null;
  if (b.rows.length) f = bkpay_xlsx_(folder, '위하고_급여자료_' + tag + '.xlsx', BKPAY_WH_HEAD_, b.rows);
  if (sp.rows.length) { var sf = bkpay_xlsxSaup_(folder, '위하고_사업소득_' + tag + '.xlsx', sp.rows); saup = { 파일: sf.파일, url: sf.url, 사람수: sp.rows.length, 채운사람: sp.matched, 알림: sp.notes, 안내: BKPAY_WH_SAUP_GUIDE_ }; }
  if (!f) return { ok: true, 파일: '', url: '', 사람수: 0, 알림: [], 사업소득: saup, 거래처: x.name, 기간: x.period, 안내: '이 저장본에는 직원 급여(근로) 줄이 없어 사업소득 엑셀만 만들었습니다' };
  return { ok: true, 파일: f.파일, url: f.url, 사람수: b.rows.length, 알림: b.notes, 사업소득: saup, 거래처: x.name, 기간: x.period,
    안내: '위하고 [인사관리] › [급여자료입력]에서 귀속·지급연월을 고르고 조회 → 더보기 › 엑셀불러오기 → 엑셀업로드 창에서 사원번호·성명·수당·공제 칸을 짝짓기 → 사원코드연결(사원번호가 비어 있어 성명으로 이음) → 올라온 금액을 이 엑셀과 맞대기(위하고 T 고객센터 「[급여자료입력] 엑셀업로드 적용 방법」)' };
}
