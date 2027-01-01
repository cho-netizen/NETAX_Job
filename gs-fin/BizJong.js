// [2026-12-04] 사업 엔진 — 종합부동산세(주택분·종합합산토지분·별도합산토지분) + 농어촌특별세 + 분납
//  세무사님 12-03 「결국 모든 세목 토탈서비스가 되는구나」 → 계획서 ㉯ 「종합부동산세도 넣는다 — 4대보험 다음 차례」 → 12-04 「계속」
//  계산 차례·칸 번호는 종합부동산세법 시행규칙 별지 제31호서식(신고서·과세표준 계산명세서)·제35호서식(세부담 상한 초과세액 계산명세서·직전연도 계산서) 작성방법 그대로
//  근거(원문 — 업무관리자/법령/읽기용(md) 종합부동산세법_20260101 · 시행령_20261203 · 시행규칙_20260320 · 지방세법_20260701 · 지방세법시행령_20261001 · 농어촌특별세법_20260512):
//   종부세법 §8①(주택 과세표준 = (공시가격 합 − 1세대1주택 12억 / 단일세율 법인 0원 / 그 밖 9억) × 공정시장가액비율, 영보다 작으면 영)
//   §9①(2주택 이하·3주택 이상 누진세율) · §9②(법인 — 1호 공공주택사업자 등·2호 공익법인등은 누진, 3호 그 밖 2주택 이하 1천분의 27·3주택 이상 1천분의 50)
//   §9③(주택분 재산세로 부과된 세액 공제) · §9⑤(1세대1주택 공제율 합계 100분의 80) · §9⑥(만 60~65 20·65~70 30·70 이상 40) · §9⑦·⑨(§8④ 주택분 산출세액 제외 = 공시가격 안분) · §9⑧(5~10년 20·10~15년 40·15년 이상 50)
//   §10(주택 세부담 상한 — 직전 총세액상당액의 100분의 150, 단 §9②3호 법인은 적용 안 함)
//   §12①(토지 납세의무 — 종합합산 공시가격 합 5억 초과·별도합산 80억 초과) · §13①②(토지 과세표준 = (합 − 5억 / 80억) × 공정시장가액비율) · §14①④(토지 세율) · §14③⑥(토지분 재산세 공제) · §15①②(토지 세부담 상한 150%)
//   §16①(12월 1일~15일 부과·징수)·③(신고납부) · §20(250만원 초과 분납, 납부기한이 지난 날부터 6개월 이내)
//   시행령 §2의4(공정시장가액비율 — 주택 100분의 60, 토지 100분의 100, 2019~2021 연도별) · §4의3①(공제할 재산세 산식)·③(세율 적용 주택 수 계산) · §5(주택 세부담 상한 계산) · §5의3(토지 재산세 공제 산식) · §6·§7(토지 세부담 상한) · §16①(분납할 세액 — 250만~500만은 250만 넘는 금액, 500만 넘으면 50% 이하)
//   지방세법 §111①(재산세 표준세율 — 토지 종합합산·별도합산·주택) · 지방세법 시행령 §109①(재산세 공정시장가액비율 — 토지 70%, 주택 60%, 2026년 1세대1주택 43·44·45%)
//   농어촌특별세법 §5①8호(종합부동산세액의 100분의 20) · §9①(본세 분납 비율대로 분납)·②(본세가 분납 기준에 못 미쳐도 농특세 500만원 넘으면 분납 — 시행령 §8)
//   서식 31호 작성방법 6 ⑦ 과세표준 표준세율 재산세액 = (공시가격 − 공제) × 종부 공정 × 재산세 공정 × 0.4%(주택)·0.5%(종합합산)·0.4%(별도합산), 단일세율 법인은 (공시가격 × 종부 공정 × 재산세 공정) × 재산세율 − 누진공제
//    7 ⑧ 총표준세율 재산세액 = (공시가격 × 재산세 공정) × 재산세율 − 누진공제 · ⑨ 공제할 재산세액 = 해당 연도 재산세액 × ⑦ ÷ ⑧
//   서식 32호 작성방법 18(직전 연도 표준세율 재산세액 — 주택마다) · 33·34호(토지 — 시·군·구마다)
//  하지 않는 것(입력): 합산배제·주택 수 제외 판정(판정 서버 묶음 「종부합산배제」·「종부주택」이 판정, 결과는 행을 지우거나 「주택 수 제외」 표시) · 가산세 — (12-05) 납부유예(§20의2)·이자상당가산액 추징(§17⑤)은 넣음(아래 bjDefer_·bjRecap_)
//   · 끝수: 국고금 관리법 §47② 「국세의 과세표준액을 산정할 때 1원 미만의 끝수가 있으면 이를 계산하지 아니한다」 → 과세표준·세액은 원 단위 버림,
//     §47① 「10원 미만의 끝수가 있을 때에는 그 끝수는 계산하지 아니하고」 → 납부할 세액 10원 미만 버림 · 분납은 시행령 §109의2① — 끝수를 처음 낼 몫에 더함
//  (12-05) 공동명의 1주택자 특례(§10의2·시행령 §5의2)는 넣음 — 아래 bizJongCalc가 부부 각자 과세와 특례를 둘 다 셈해 견줌
//  쓰는 곳: 금융 서버 fin_biz_jong(넥스 biz_jong_calc) · 화면 「세액계산 › 종합부동산세」 — 한 벌.
var BIZJONG_VERSION_ = '2026-12-29a';
function bjFl_(v) { return Math.floor(Number(v) || 0); }
function bjFl10_(v) { return Math.floor((Number(v) || 0) / 10) * 10; } // 국고금 관리법 §47①
function bjProg_(x, T) { // T = [[상한, 율(1천분의), 기초세액]] — 법 표의 「기초 + 초과 금액의 율」 그대로
  x = Math.max(0, Number(x) || 0); var lo = 0;
  for (var i = 0; i < T.length; i++) { var t = T[i]; if (t[0] == null || x <= t[0]) return t[2] + (x - lo) * t[1] / 1000; lo = t[0]; }
  return 0;
}
// 종부세법 §9①1호·2호 · §14①④ (단위: 원, 율은 1천분의)
var BJ_HOUSE2_ = [[3e8, 5, 0], [6e8, 7, 1500000], [12e8, 10, 3600000], [25e8, 13, 9600000], [50e8, 15, 26500000], [94e8, 20, 64000000], [null, 27, 152000000]];
var BJ_HOUSE3_ = [[3e8, 5, 0], [6e8, 7, 1500000], [12e8, 10, 3600000], [25e8, 20, 9600000], [50e8, 30, 35600000], [94e8, 40, 110600000], [null, 50, 286600000]];
var BJ_LANDG_ = [[15e8, 10, 0], [45e8, 20, 15000000], [null, 30, 75000000]];
// [2026-12-29] 2026.12.22 공포 법률 제22153호(2027.1.1 시행 · 부칙 §2 시행 뒤 납세의무가 성립하는 분부터) — 귀속연도로 가름, 2026년까지는 위 표 그대로
//  §9①1호가목(2027년 2주택 이하) / §9①1호나목(2027년 3주택 이상)·2호(2028년 이후, 주택 수 무관) / §14① 45억 초과 1천분의 40은 2028.1.1 시행
var BJ_HOUSE27_ = [[3e8, 5, 0], [6e8, 7, 1500000], [12e8, 13, 3600000], [25e8, 15, 11400000], [50e8, 20, 30900000], [94e8, 27, 80900000], [null, 35, 199700000]];
var BJ_HOUSE28_ = [[3e8, 5, 0], [6e8, 7, 1500000], [12e8, 13, 3600000], [25e8, 20, 11400000], [50e8, 30, 37400000], [94e8, 40, 112400000], [null, 50, 288400000]];
var BJ_LANDG28_ = [[15e8, 10, 0], [45e8, 20, 15000000], [null, 40, 75000000]];
// 거주 — true·'거주'·'예' / false·'비거주'·'아니오' / 그 밖(빈칸·모름) null
function bjLive_(v) { return v === true || v === '거주' || v === '예' || v === 'true' ? true : v === false || v === '비거주' || v === '아니오' || v === 'false' ? false : null; }
// 주택 공정시장가액비율 직접 넣기 — 2027년 뒤 §8① 「100분의 70부터 100분의 100까지의 범위에서 대통령령으로 정하는」, 범위 밖이면 안 씀
function bjFairIn_(v) { v = bvNum_(v); return v >= 70 && v <= 100 ? v : 0; }
function bjLiveRate_(h) { h = Number(h) || 0; return h >= 15 ? 50 : h >= 10 ? 40 : h >= 5 ? 20 : 0; } // 2027년 뒤 §9⑧ 거주기간별
function bjHold27_(h) { h = Number(h) || 0; return h >= 15 ? 25 : h >= 10 ? 20 : h >= 5 ? 10 : 0; } // §9⑨2호 보유기간별(2027년만)
var BJ_LANDS_ = [[200e8, 5, 0], [400e8, 6, 100000000], [null, 7, 220000000]];
// 지방세법 §111① 재산세 표준세율(1천분의)
var BJ_PT_HOUSE_ = [[6e7, 1, 0], [15e7, 1.5, 60000], [3e8, 2.5, 195000], [null, 4, 570000]];
var BJ_PT_LANDG_ = [[5e7, 2, 0], [1e8, 3, 100000], [null, 5, 250000]];
var BJ_PT_LANDS_ = [[2e8, 2, 0], [10e8, 3, 400000], [null, 4, 2800000]];
function bjFair_(y, kind) { // 시행령 §2의4 — 2022년부터 주택 60%·토지 100% (2022년 주택 60은 서식 31호 표)
  var t = { 2019: 85, 2020: 90, 2021: 95 }; if (t[y]) return t[y];
  return kind === '주택' ? (y >= 2027 ? 70 : 60) : 100; // 2027년 뒤 주택은 시행령 공포 전 — 법률 하한 70%(잠정)
}
// 재산세 공정시장가액비율(1세대1주택) — 지방세법 시행령 §109①2호 단서, 연도마다 그 해 글자(12-04 법제처 연혁 원문):
//  2022년 「100분의 45」(2022.6.30 시행판) · 2023년(2023.6.30)·2024년(2024.5.28)·2025년(2025.5.27)·2026년(2026.6.1 시행판) 「가. 3억원 이하 100분의 43 나. 3억원 초과 6억원 이하 100분의 44 다. 6억원 초과 100분의 45」
//  2027년 뒤는 그 해 시행령이 나오기 전이라 2026년 값(잠정 — 행의 「재산세 공정비율」로 고침)
function bjOneHouseRatio_(price, y) { y = Number(y) || 2026; if (y < 2022) return 60; if (y === 2022) return 45; return price <= 3e8 ? 43 : price <= 6e8 ? 44 : 45; }
function bjAgeRate_(a) { a = Number(a) || 0; return a >= 70 ? 40 : a >= 65 ? 30 : a >= 60 ? 20 : 0; } // §9⑥
function bjHoldRate_(h) { h = Number(h) || 0; return h >= 15 ? 50 : h >= 10 ? 40 : h >= 5 ? 20 : 0; } // §9⑧

// 재산세 부과액을 비워 둔 주택의 재산세(잠정) — 지방세법 §111①3호 표준세율. 과세표준은 공시가격 × 공정시장가액비율이되
//  §110③·시행령 §109의2(2024년부터) 과세표준상한 = 직전 공시가격 × 올해 공정비율 + 올해 과세표준 × 100분의 5 를 넘지 못함(2026.12.17 양코 시험 C1)
//  (2026.12.17 양코 흡수) one = 1세대 1주택이면 시가표준액(공시가격) 9억원 이하는 지방세법 §111의2① 특례세율(1천분의 0.5~3.5)
var BJ_PT_HOUSE_ONE_ = [[6e7, 0.5, 0], [15e7, 1, 30000], [3e8, 2, 120000], [null, 3.5, 420000]];
function bjPtGuess_(p, ratio, prev, y, one) {
  var base = Math.round(Math.max(0, Number(p) || 0) * ratio / 100);
  if ((Number(y) || 0) >= 2024 && Number(prev) > 0) base = Math.min(base, Math.round(Number(prev) * ratio / 100) + Math.round(base * 0.05));
  return bjFl_(bjProg_(base, one && (Number(p) || 0) <= 9e8 ? BJ_PT_HOUSE_ONE_ : BJ_PT_HOUSE_));
}
// 보유세 연도별 예상(2026.12.17 양코 흡수 — 양도코리아 「보유세 예상」: 공시가격 예상 상승률로 몇 해 재산세·종부세·합계·증감률)
//  i.예상 = { 연수(1~10), 상승률(%/해, 음수 가능) } — 첫 해는 넣은 그대로, 그 뒤 해는 공시가격 × (1+상승률)^k, 직전 공시가격 = 앞 해 값,
//  재산세 부과액·공정비율은 비워 잠정(지방세법 §110③ 과세표준상한·§111·§111의2) · 나이·보유연수는 해마다 1씩 · 직전 총세액상당액은 첫 해만.
//  재산세는 본세(잠정)만 — 도시지역분(§112)·지방교육세는 빠짐. 공시가격이 해마다 같은 비율로 오른다는 가정일 뿐 예측이 아님.
function bjForecast_(i) {
  var n = bvNum_, F = i.예상 || {}, yrs = Math.min(10, Math.max(1, Math.floor(n(F.연수) || 5))), r = n(F.상승률) / 100;
  var y0 = parseInt(i.연도, 10) || new Date().getFullYear(), rows = [], prev = null;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function grow(arr, k) {
    return (arr || []).map(function (h) {
      var b = Math.max(0, n(h && h.공시가격)); if (!h || k === 0) return h;
      var x = clone(h); x.공시가격 = Math.floor(b * Math.pow(1 + r, k)); x.직전공시가격 = Math.floor(b * Math.pow(1 + r, k - 1));
      x.재산세부과액 = ''; x.재산세공정비율 = ''; x.직전재산세공정비율 = ''; return x;
    });
  }
  for (var k = 0; k < yrs; k++) {
    var A = clone(i); delete A.예상; delete A.납부유예; delete A.추징; delete A.추징줄;
    A.연도 = y0 + k; A.주택 = grow(i.주택, k); A.종합합산 = grow(i.종합합산, k); A.별도합산 = grow(i.별도합산, k);
    if (k > 0) { delete A.직전; if (n(i.나이) > 0) A.나이 = n(i.나이) + k; if (n(i.보유연수) > 0) A.보유연수 = n(i.보유연수) + k; if (bjLive_(i.거주) && i.거주연수 !== '' && i.거주연수 != null) A.거주연수 = n(i.거주연수) + k; }
    var R = bjMain_(A);
    if (!R || !R.ok) { rows.push({ 연도: y0 + k, 오류: (R && R.error) || '셈 못 함' }); continue; }
    var pt = 0, pub = 0; ['주택', '종합합산', '별도합산'].forEach(function (kk) { var o = R.구분 && R.구분[kk]; if (o) { pt += n(o.해당재산세액); pub += n(o.공시가격); } });
    var jb = R.합계.결정세액, ntax = R.합계.농어촌특별세, tot = pt + jb + ntax;
    rows.push({ 연도: y0 + k, 공시가격합계: pub, 재산세: pt, 종부세: jb, 농어촌특별세: ntax, 합계: tot,
      증감률: prev > 0 ? Math.round((tot - prev) / prev * 10000) / 100 : null, 재산세잠정: !!(R.구분 && R.구분.주택 && R.구분.주택.재산세잠정) || k > 0 });
    prev = tot;
  }
  return { 상승률: n(F.상승률), 연수: yrs, 행: rows,
    알림: ['공시가격이 해마다 ' + n(F.상승률) + '%씩 바뀐다고 본 가정 셈입니다(예측이 아님) — 첫 해 다음부터 재산세는 표준세율 잠정(§110③ 과세표준상한·1세대1주택 §111의2 특례세율 포함), 도시지역분·지방교육세 빠짐',
      '1세대 1주택 재산세 공정시장가액비율 43·44·45%는 2026년 시행령 글자 — 그 뒤 해는 같은 값으로 둠(잠정)'] };
}
// 주택분 한 해 셈(해당 연도·직전 연도 모두 이 함수) — 서식 35호 (1)(2)
function bjHouseYear_(H, o) {
  // H: [{공시, 재산세율(%), 특례, 제외}], o: {연도, 납세자, 일세대, 나이, 보유, 주택수, 재산세(부과·상당), 직전}
  var A = 0, ptBase = 0, oneP = 0, specP = 0;
  H.forEach(function (h) { A += h.공시; ptBase += h.공시 * h.재산세율 / 100; if (h.특례) specP += h.공시; else oneP += h.공시; });
  var single = o.납세자 === '법인단일', one = !single && o.일세대 && o.납세자 === '개인';
  var ded = single ? 0 : one ? 12e8 : 9e8, nu = o.연도 >= 2027;
  if (nu && !single && o.납세자 === '개인') { // §8①1·2·4호 — 거주를 모르면 거주하지 않는 쪽으로
    if (one) ded = o.거주 ? 14e8 : 12e8;
    else if (o.공동각자) ded = o.거주 ? 9e8 : 6e8;
    else { var liveP = 0; H.forEach(function (h) { if (h.거주) liveP += h.공시; }); ded = A > 0 ? Math.floor(4e8 + 5e8 * liveP / A) : 4e8; }
  }
  var fair = (nu && bjFairIn_(o.공정)) || bjFair_(o.연도, '주택');
  // [2027-01-02] 납세의무 기준금액(2027년 귀속부터 — 종부세법 §7①, 법률 제22153호 부칙 §2): 공시가격 합계가 1세대 1주택자 14억원·그 밖의 개인 9억원 이하면 납세의무 없음(공제금액과 따로 봄)
  var duty = nu && o.납세자 === '개인' ? (one ? 14e8 : 9e8) : 0, noDuty = duty > 0 && A <= duty;
  var tb = noDuty ? 0 : bjFl_(Math.max(0, A - ded) * fair / 100); // ③
  var many = o.주택수 >= 3, rate = single ? (many || o.연도 >= 2028 ? 50 : nu ? 35 : 27) : null; // 2027년 뒤 §9②3호
  var tax = bjFl_(single ? tb * rate / 1000 : bjProg_(tb, nu ? (many || o.연도 >= 2028 ? BJ_HOUSE28_ : BJ_HOUSE27_) : many ? BJ_HOUSE3_ : BJ_HOUSE2_)); // ⑤
  var rAvg = A > 0 ? ptBase / A * 100 : 60;
  var std7 = single ? bjProg_(A * fair / 100 * rAvg / 100, BJ_PT_HOUSE_) : Math.max(0, A - ded) * fair / 100 * rAvg / 100 * 4 / 1000; // 서식 31호 작성방법 6
  var std8 = bjProg_(ptBase, BJ_PT_HOUSE_); // 작성방법 7 — 합산해 표준세율
  var pt = o.재산세;
  var ptDed = tb > 0 && std8 > 0 ? bjFl_(pt * Math.min(1, std7 / std8)) : 0; // ⑥ 시행령 §4의3①
  var calc = Math.max(0, tax - ptDed); // ⑦
  var ageR = one ? bjAgeRate_(o.나이) : 0, holdR = one ? (nu ? Math.max(bjLiveRate_(o.거주연수), o.연도 === 2027 ? bjHold27_(o.보유) : 0) : bjHoldRate_(o.보유)) : 0, cr = Math.min(80, ageR + holdR); // §9⑤
  var share = A > 0 ? oneP / A : 0; // §9⑦·⑨ 공시가격 안분
  var credit = one && cr > 0 ? bjFl_(calc * share * cr / 100) : 0, creditMax = nu ? (o.연도 === 2027 ? 8e6 : 6e6) : null, creditRaw = credit; // ⑧
  if (creditMax && credit > creditMax) credit = creditMax; // 2027년 뒤 §9⑤ 단서 — 600만원(2027년 800만원)
  return { 공시가격: A, 공제금액: ded, 공정시장가액비율: fair, 과세표준: tb, 세율: single ? (rate / 10) + '%' : (o.연도 >= 2028 ? '누진(주택 수 무관)' : many ? '3주택 이상 누진' : '2주택 이하 누진'), 주택수: o.주택수,
    종부세액: tax, 재산세과세표준: bjFl_(ptBase), 과세표준표준세율재산세액: bjFl_(std7), 총표준세율재산세액: bjFl_(std8), 해당재산세액: pt, 공제할재산세액: ptDed,
    산출세액: calc, 고령공제율: ageR, 장기공제율: holdR, 공제율: cr, 안분비율: Math.round(share * 10000) / 10000, 일세대공제액: credit, 일세대공제한도: creditMax, 일세대공제한도전: creditRaw, 상한전: Math.max(0, calc - credit), 납세의무기준금액: duty, 납세의무없음: noDuty };
}
// 토지 한 해 셈 — kind '종합합산'·'별도합산'
function bjLandYear_(L, kind, y, pt) {
  var A = 0; L.forEach(function (l) { A += l.공시; });
  var ded = kind === '종합합산' ? 5e8 : 80e8, fair = bjFair_(y, kind);
  if (A <= ded) return { 공시가격: A, 공제금액: ded, 공정시장가액비율: fair, 과세표준: 0, 종부세액: 0, 공제할재산세액: 0, 산출세액: 0, 상한전: 0, 해당재산세액: pt, 대상아님: true };
  var tb = bjFl_((A - ded) * fair / 100);
  var tax = bjFl_(bjProg_(tb, kind === '종합합산' ? (y >= 2028 ? BJ_LANDG28_ : BJ_LANDG_) : BJ_LANDS_));
  var std7 = (A - ded) * fair / 100 * 70 / 100 * (kind === '종합합산' ? 5 : 4) / 1000; // 서식 31호 작성방법 6 — 재산세 공정 70%(지방세법 시행령 §109①1호)
  var std8 = bjProg_(A * 70 / 100, kind === '종합합산' ? BJ_PT_LANDG_ : BJ_PT_LANDS_);
  var ptDed = std8 > 0 ? bjFl_(pt * Math.min(1, std7 / std8)) : 0;
  var calc = Math.max(0, tax - ptDed);
  return { 공시가격: A, 공제금액: ded, 공정시장가액비율: fair, 과세표준: tb, 세율: kind === '종합합산' ? '1~3% 누진' : '0.5~0.7% 누진', 종부세액: tax,
    재산세과세표준: bjFl_(A * 0.7), 과세표준표준세율재산세액: bjFl_(std7), 총표준세율재산세액: bjFl_(std8), 해당재산세액: pt, 공제할재산세액: ptDed, 산출세액: calc, 일세대공제액: 0, 상한전: calc };
}

function bjCore_(i) {
  i = i || {}; var n = bvNum_, warn = [], note = [];
  var y = parseInt(i.연도, 10) || new Date().getFullYear();
  if (y < 2023) return { error: '2023년 이전 귀속 종합부동산세는 세율이 달라 넣지 않았습니다(2022.12.31 개정 전 세율 — 법령 원문 확인 뒤 더함)' };
  var who = /단일/.test(i.납세자) ? '법인단일' : /법인/.test(i.납세자) ? '법인누진' : '개인';
  var one = who === '개인' && !!i.일세대일주택;
  // 주택 행
  var H = (i.주택 || []).filter(function (h) { return h && (n(h.공시가격) > 0 || n(h.직전공시가격) > 0); }).map(function (h, k) {
    var p = Math.max(0, n(h.공시가격)), pr = n(h.재산세공정비율) || (one ? bjOneHouseRatio_(p, y) : 60);
    return { 이름: String(h.이름 || ('주택' + (k + 1))), 공시: p, 재산세율: pr, 부과: n(h.재산세부과액), 직전공시: Math.max(0, n(h.직전공시가격)),
      직전재산세율: n(h.직전재산세공정비율) || (one ? bjOneHouseRatio_(n(h.직전공시가격), y - 1) : 60), 특례: one && !!h.특례구분 && h.특례구분 !== '없음', 특례구분: h.특례구분 || '', 제외: !!h.주택수제외, 거주: bjLive_(h.거주) === true };
  });
  var cnt = n(i.주택수) > 0 ? n(i.주택수) : H.filter(function (h) { return !h.제외 && h.공시 > 0; }).length; // 시행령 §4의3③
  if (one && H.filter(function (h) { return !h.특례 && h.공시 > 0; }).length > 1) warn.push('1세대 1주택자로 두었는데 특례(부속토지·대체취득·상속·지방 저가) 아닌 주택이 둘 이상입니다 — 종부세법 §8' + (y >= 2027 ? '⑤' : '④') + '·시행령 §2의3을 다시 보세요');
  if (i.일세대일주택 && who !== '개인') warn.push('법인은 1세대 1주택자가 될 수 없어 12억 공제·고령·장기보유 공제를 넣지 않았습니다(§8①1호·시행령 §2의3① 거주자)');
  var live = bjLive_(i.거주); if (live === null && one && H.some(function (h) { return h.거주; })) live = true;
  if (y >= 2027 && H.some(function (h) { return h.공시 > 0; })) bjNew27_(i, { y: y, who: who, one: one, live: live, H: H, cnt: cnt }, warn, note);
  var hPt = 0, hPtMissing = false; H.forEach(function (h) { if (h.공시 > 0 && !(h.부과 > 0)) hPtMissing = true; hPt += h.부과; });
  var house = null;
  if (H.some(function (h) { return h.공시 > 0; })) {
    var cur = H.filter(function (h) { return h.공시 > 0; }).map(function (h) { return { 공시: h.공시, 재산세율: h.재산세율, 특례: h.특례, 거주: h.거주 }; });
    var ptGuess = hPtMissing ? H.reduce(function (s, h) { return s + (h.부과 > 0 ? h.부과 : bjPtGuess_(h.공시, h.재산세율, h.직전공시, y, one)); }, 0) : hPt;
    if (hPtMissing) note.push('주택분 재산세 부과액이 빈 주택은 표준세율로 셈한 재산세(잠정)로 공제했습니다 — 7·9월 재산세 고지서의 주택분 금액(지방교육세·도시지역분 빼고)을 넣으세요(서식 32호 작성방법 16)');
    house = bjHouseYear_(cur, { 연도: y, 납세자: who, 일세대: one, 나이: i.나이, 보유: i.보유연수, 주택수: cnt, 재산세: ptGuess, 거주: live, 거주연수: i.거주연수, 공동각자: !!i.공동명의각자, 공정: i.주택공정비율 });
    house.재산세잠정 = hPtMissing;
    if (house.납세의무없음) note.push('주택 공시가격 합계 ' + house.공시가격.toLocaleString() + '원이 납세의무 기준금액 ' + (house.납세의무기준금액 / 1e8) + '억원 이하라 주택분 종합부동산세가 없습니다(종부세법 §7① — 2027년 귀속부터)');
  }
  // 토지 행
  function landRows(arr) { return (arr || []).filter(function (l) { return l && (n(l.공시가격) > 0 || n(l.직전공시가격) > 0); }).map(function (l, k) {
    return { 시군구: String(l.시군구 || l.이름 || ('토지' + (k + 1))), 공시: Math.max(0, n(l.공시가격)), 부과: n(l.재산세부과액), 직전공시: Math.max(0, n(l.직전공시가격)) }; }); }
  var LG = landRows(i.종합합산), LS = landRows(i.별도합산), lands = {};
  [['종합합산', LG], ['별도합산', LS]].forEach(function (x) {
    var rows = x[1].filter(function (l) { return l.공시 > 0; }); if (!rows.length) return;
    var miss = rows.some(function (l) { return !(l.부과 > 0); });
    var ptG = rows.reduce(function (s, l) { return s + l.부과; }, 0);
    if (miss) { // 시·군·구마다 합산해 표준세율(지방세법 §113①) — 잠정
      var g = {}; rows.forEach(function (l) { if (!(l.부과 > 0)) g[l.시군구] = (g[l.시군구] || 0) + l.공시; });
      Object.keys(g).forEach(function (k) { ptG += bjFl_(bjProg_(g[k] * 0.7, x[0] === '종합합산' ? BJ_PT_LANDG_ : BJ_PT_LANDS_)); });
      note.push(x[0] + '토지 재산세 부과액이 빈 곳은 시·군·구마다 표준세율로 셈한 재산세(잠정)로 공제했습니다 — 9월 재산세(토지) 고지서 금액을 넣으세요');
    }
    lands[x[0]] = bjLandYear_(rows, x[0], y, ptG); lands[x[0]].재산세잠정 = miss;
  });
  // 세부담 상한 — §10·§15, 시행령 §5·§6·§7 (직전 연도 = 해당 연도 대상을 직전 과세기준일에 가졌다고 보고 직전 법으로)
  var P = i.직전 || {}, py = y - 1;
  function capOne(key, curObj, prevTotal, prevCalc) {
    if (!curObj) return null;
    if (key === '주택' && who === '법인단일') { curObj.세부담상한 = { 적용: false, 까닭: '§9②3호 단일세율 법인은 세부담 상한 없음(§10 단서)' }; return; }
    var total = (curObj.해당재산세액 || 0) + curObj.상한전, prev = null, how = '';
    if (n(prevTotal) > 0) { prev = n(prevTotal); how = '직전 연도 총세액상당액을 넣은 값'; }
    else if (prevCalc) { prev = prevCalc.합계; how = '직전 공시가격으로 셈(서식 35호 부표)'; }
    if (prev == null) { curObj.세부담상한 = { 적용: false, 까닭: '직전 연도 공시가격(또는 직전 총세액상당액)이 없어 셈하지 못함 — 고지서·세부담상한 계산명세서로 넣으면 셈' }; return; }
    var cap = bjFl_(prev * 1.5), over = Math.min(curObj.상한전, Math.max(0, total - cap));
    curObj.세부담상한 = { 적용: true, 방법: how, 직전재산세상당: prevCalc ? prevCalc.재산세 : null, 직전종부상당: prevCalc ? prevCalc.종부 : null, 직전합계: prev, 상한액: cap, 해당총세액: total, 초과세액: over };
  }
  if (house) {
    var hp = null;
    if (py >= 2023 && H.every(function (h) { return !(h.공시 > 0) || h.직전공시 > 0; })) {
      var prevRows = H.filter(function (h) { return h.공시 > 0; });
      var pPt = prevRows.reduce(function (s, h) { return s + bjFl_(bjProg_(h.직전공시 * h.직전재산세율 / 100, BJ_PT_HOUSE_)); }, 0); // 서식 32호 작성방법 18 — 주택마다
      var pr = bjHouseYear_(prevRows.map(function (h) { return { 공시: h.직전공시, 재산세율: h.직전재산세율, 특례: h.특례, 거주: h.거주 }; }),
        { 연도: py, 납세자: who, 일세대: one, 나이: (n(i.나이) || 0) - 1, 거주: live, 거주연수: Math.max(0, n(i.거주연수) - (live ? 1 : 0)), 공동각자: !!i.공동명의각자, 공정: i.직전주택공정비율, 보유: (n(i.보유연수) || 0) - 1, 주택수: cnt, 재산세: pPt }); // 시행령 §5②2호 — 직전 연령·보유기간
      hp = { 재산세: pPt, 종부: pr.상한전, 합계: pPt + pr.상한전, 셈: pr };
    }
    capOne('주택', house, P.주택총세액상당액, hp);
  }
  ['종합합산', '별도합산'].forEach(function (k) {
    var o = lands[k]; if (!o) return; var rows = (k === '종합합산' ? LG : LS).filter(function (l) { return l.공시 > 0; }), lp = null;
    if (py >= 2023 && rows.every(function (l) { return l.직전공시 > 0; })) {
      var g = {}; rows.forEach(function (l) { g[l.시군구] = (g[l.시군구] || 0) + l.직전공시; }); // 서식 33·34호 — 시·군·구마다
      var pPt = Object.keys(g).reduce(function (s, kk) { return s + bjFl_(bjProg_(g[kk] * 0.7, k === '종합합산' ? BJ_PT_LANDG_ : BJ_PT_LANDS_)); }, 0);
      var pr = bjLandYear_(rows.map(function (l) { return { 공시: l.직전공시 }; }), k, py, pPt);
      lp = { 재산세: pPt, 종부: pr.상한전, 합계: pPt + pr.상한전, 셈: pr };
    }
    capOne(k, o, P[k + '총세액상당액'], lp);
  });
  // ⑩ 결정세액
  var parts = { 주택: house, 종합합산: lands.종합합산 || null, 별도합산: lands.별도합산 || null }, tot = 0;
  Object.keys(parts).forEach(function (k) { var o = parts[k]; if (!o) return; var cap = o.세부담상한 && o.세부담상한.적용 ? o.세부담상한.초과세액 : 0; o.세부담상한초과세액 = cap; o.결정세액 = Math.max(0, o.상한전 - cap); tot += o.결정세액; });
  var 농특 = bjFl_(tot * 20 / 100); // 농어촌특별세법 §5①8호
  var payJ = bjFl10_(tot), payN = bjFl10_(농특);
  var spJ = payJ > 5000000 ? bjFl10_(payJ / 2) : payJ > 2500000 ? payJ - 2500000 : 0; // §20·시행령 §16①
  var spN = spJ > 0 && payJ > 0 ? bjFl10_(payN * spJ / payJ) : 0; // 농특세법 §9①
  if (!spJ && payN > 5000000) { spN = payN <= 10000000 ? payN - 5000000 : bjFl10_(payN / 2); note.push('종부세는 분납 대상이 아니어도 농어촌특별세가 500만원을 넘어 분납할 수 있습니다 — ' + spN.toLocaleString() + '원(농어촌특별세법 §9② · 시행령 §8: 1천만원 이하면 500만원 넘는 금액, 넘으면 100분의 50 이하)'); }
  if (!house && !lands.종합합산 && !lands.별도합산) warn.push('공시가격을 넣은 주택·토지가 없습니다');
  if (lands.종합합산 && lands.종합합산.대상아님) note.push('종합합산토지 공시가격 합계가 5억원 이하라 토지분(종합합산) 납세의무가 없습니다(§12①1호)');
  if (lands.별도합산 && lands.별도합산.대상아님) note.push('별도합산토지 공시가격 합계가 80억원 이하라 토지분(별도합산) 납세의무가 없습니다(§12①2호)');
  if (house && house.과세표준 === 0) note.push('주택 공시가격 합계가 공제금액(' + (house.공제금액 / 1e8) + '억원) 이하라 주택분 종합부동산세가 없습니다(§8①)');
  if (one && y > 2026 && H.some(function (h) { return !(n(h.재산세공정비율) > 0); })) note.push('1세대 1주택 재산세 공정시장가액비율 43·44·45%는 2026년까지의 글자입니다(지방세법 시행령 §109①2호 단서는 해마다 그 해 글자) — ' + y + '년은 고지서의 비율을 행에 넣으세요(지금은 2026년 값, 잠정)');
  if (one && y - 1 === 2022) note.push('직전 연도(2022년) 1세대 1주택 재산세 공정시장가액비율은 100분의 45(2022.6.30 시행 지방세법 시행령 §109①2호 단서)');
  var unknownExcl = H.some(function (h) { return h.제외; });
  if (unknownExcl) note.push('「주택 수 제외」로 둔 주택은 세율 주택 수에서만 뺐고 과세표준에는 넣었습니다(시행령 §4의3③ — 합산배제(' + (y >= 2027 ? '§8③' : '§8②') + ')는 행을 지우세요). 제외 신청서(서식 27호)는 9월 16일~30일');
  return { ok: true, 세목: '종합부동산세', 판: BIZJONG_VERSION_, 버전: BIZJONG_VERSION_, 연도: y, 납세자: who, 일세대일주택: one, 주택수: cnt, 구분: parts,
    합계: { 결정세액: tot, 농어촌특별세: 농특, 납부할종부세: payJ, 납부할농특세: payN, 분납종부세: spJ, 분납농특세: spN,
      기한내종부세: payJ - spJ, 기한내농특세: payN - spN, 합계납부: payJ + payN, 기한: y + '-12-15', 분납기한: (y + 1) + '-06-15' },
    경고: warn, 메모: note, 근거: '종부세법 §8~§10·§12~§15·§20 · 시행령 §2의4·§4의3·§5~§7·§16 · 지방세법 §111① · 지방세법 시행령 §109① · 농어촌특별세법 §5①8호·§9① · 서식 31·35호 작성방법' };
}

// [2026-12-05] 공동명의 1주택자 특례 — 종부세법 §10의2(2026.1.1 시행판 원문)·시행령 §5의2(2026.12.3 시행판)
//  §10의2① 「과세기준일 현재 세대원 중 1인이 그 배우자와 공동으로 1주택을 소유하고 해당 세대원 및 다른 세대원이 다른 주택(…)을 소유하지 아니한 경우로서 대통령령으로 정하는 경우에는 … 공동명의 1주택자 … 를 해당 1주택에 대한 납세의무자로 할 수 있다.」
//  ② 「당해 연도 9월 16일부터 9월 30일까지 … 신청하여야 한다.」 ③ 「공동명의 1주택자를 1세대 1주택자로 보아 제8조에 따른 과세표준과 제9조에 따른 세율 및 세액을 계산한다.」
//  시행령 §5의2⑥ 「그 배우자 소유의 주택지분을 합산하여 계산한다.」 ⑦ 재산세 부과액·재산세상당액은 「해당 과세대상 1주택 지분 전체에 대하여 계산한 금액」 ⑧ 고령·장기보유 공제는 「공동명의 1주택자의 연령 및 보유기간을 기준으로」
//  신청하지 않으면 부부 각자가 지분 공시가격으로 납세의무자(§7①) — 1세대 1주택자가 아니어서 9억 공제(§8①3호)·고령·장기보유 공제 없음 · 공동소유 주택은 각자 1주택(시행령 §4의3③1호)
//  재산세 공정시장가액비율은 두 길 모두 1세대 1주택(지방세법 시행령 §110의2① 「1세대가 … 주택을 1개만 소유하는 경우」 — 공동소유도 세대가 가진 1개)
//  i.공동명의1주택 = { 사용:true, 본인지분(%, 비우면 50), 선택:''|'특례'|'각자' } — 이때 주택 줄은 집 전체 공시가격·부부 재산세 부과액 합, 나이·보유연수는 공동명의 1주택자(특례로 신청할 사람)
// [2026-12-05] 납부유예(§20의2)·이자상당가산액 추징(§17⑤) — 종부세법 2026.1.1 시행판 · 시행령 2026.12.3 시행판 원문
function bizJongCalc(i) {
  i = i || {}; var R = bjMain_(i);
  if (!R || !R.ok) return R;
  if (i.납부유예 && i.납부유예.사용) {
    var D = R.납부유예 = bjDefer_(i, R);
    R.메모.push(D.가능 ? '납부유예(§20의2) 요건 맞음 — 유예할 수 있는 세액: 주택분 종부세 ' + D.유예종부세.toLocaleString() + '원 + 농특세 ' + D.유예농특세.toLocaleString() + '원 · 신청 ' + D.신청기한 : D.안됨.length ? '납부유예(§20의2) 안 됨 — ' + D.안됨.join(' · ') : '납부유예(§20의2) — ' + D.모름.join(' · '));
    D.알림.forEach(function (x) { R.메모.push(x); });
  }
  var T = i.추징 || {}; if (Array.isArray(i.추징줄)) T = { 고지일: T.고지일, 줄: i.추징줄 }; // 화면은 표(추징줄)·고지일 칸 따로
  if (Array.isArray(T.줄) && T.줄.length) {
    var C = R.추징 = bjRecap_(T);
    if (C.오류) R.경고.push('이자상당가산액 추징(§17⑤) — ' + C.오류);
    else { R.메모.push('이자상당가산액 추징(§17⑤): 경감받은 세액 ' + C.추징세액.toLocaleString() + '원 + 이자상당가산액 ' + C.이자상당가산액.toLocaleString() + '원 = ' + C.합계.toLocaleString() + '원(고지일 ' + C.고지일 + ') — ' + C.줄.map(function (x) { return x.연도 + '년 ' + x.경감세액.toLocaleString() + '원 × ' + x.일수 + '일 → ' + x.이자상당가산액.toLocaleString() + '원'; }).join(' · ')); C.알림.forEach(function (x) { R.메모.push(x); }); }
  }
  if (i.예상 && bvNum_(i.예상.연수) > 0) R.연도별예상 = bjForecast_(i);
  return R;
}
// 날짜 'YYYY-MM-DD' → Date(없으면 null) · 일수 차이
function bjDate_(s) { var m = String(s || '').replace(/[.\/]/g, '-').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
function bjDays_(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); }
function bjYmd_(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
// 납부기한 — §16① 「12월 1일부터 12월 15일까지」, 토·일이면 다음 날(국세기본법 §5①) — 공휴일은 넣은 날짜로
function bjDue_(y, given) { var d = bjDate_(given); if (d) return { d: d, 넣음: true }; d = new Date(y, 11, 15); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return { d: d, 넣음: false }; }
// 국세기본법 시행령 §43의3② 본문 「기본이자율」 = 국세기본법 시행규칙 §19의3(법제처 연혁 원문 12-05 확인)
var BJ_REFUND_RATE_ = [['2022-03-18', 12], ['2023-03-20', 29], ['2024-03-22', 35], ['2025-03-21', 31]]; // 연 1천분의
function bjRateOn_(d) { var r = null; BJ_REFUND_RATE_.forEach(function (x) { if (bjDate_(x[0]) <= d) r = x[1]; }); return r; }
//  §20의2① 「1. 과세기준일 현재 1세대 1주택자(제10조의2에 따른 공동명의 1주택자를 포함한다)일 것 2. 과세기준일 현재 만 60세 이상이거나 해당 주택을 5년 이상 보유하고 있을 것
//   3. … 가. 직전 과세기간의 총급여액이 7천만원 이하일 것(직전 과세기간에 근로소득만 있거나 근로소득 및 종합소득과세표준에 합산되지 아니하는 종합소득이 있는 자로 한정한다)
//      나. 직전 과세기간의 종합소득과세표준에 합산되는 종합소득금액이 6천만원 이하일 것(직전 과세기간의 총급여액이 7천만원을 초과하지 아니하는 자로 한정한다) 4. 해당 연도의 주택분 종합부동산세액이 100만원을 초과할 것」
//   ① 뒤 문장 담보 · 신청은 「납부기한 만료 3일 전까지」 · ⑥ 유예 기간엔 납부지연가산세 없음 · 농어촌특별세법 §9의2 농특세도 본세 납부유예의 예에 따라
//  취소 때 징수(§20의2⑤ · 시행령 §16의2③) = (허가 금액 − 납부한 금액) + 그 금액 × (허가 연도 납부기한이 지난 날부터 고지일까지의 기간) × 국세기본법 시행령 §43의3② 본문 이자율
// 2027년 귀속부터의 요건(법률 제22153호 §20의2① — 1호(60세·5년 보유 + 소득 8천만/7천만) 또는 2호(65세·10년 거주 + 보유세가 소득의 10% 이상)). no·unk·note에 채움
function bjDeferNeed27_(i, R, D, no, unk, note) {
  var n = bvNum_, h = (R.구분 && R.구분.주택) || {}, f = function (v) { return Math.round(v).toLocaleString(); };
  var noG = D.직전총급여 === '' || D.직전총급여 == null, noI = D.직전종합소득금액 === '' || D.직전종합소득금액 == null, g = n(D.직전총급여), inc = n(D.직전종합소득금액), blind = noG && noI;
  var age5 = n(i.나이) >= 60 || n(i.보유연수) >= 5, gOk = g <= 80000000, ok1 = age5 && !blind && (D.근로소득만 ? gOk : gOk && inc <= 70000000);
  if (ok1) { note.push('§20의2①1호(60세 이상 또는 5년 이상 보유 + 직전 총급여 8천만원·종합소득금액 7천만원 이하)로 요건을 채움'); return; }
  var why1 = !age5 ? '60세 이상도 5년 이상 보유도 아님' : (blind ? '직전 해 소득을 넣지 않음' : (!gOk ? '직전 총급여 ' + f(g) + '원이 8천만원 초과' : '직전 종합소득금액 ' + f(inc) + '원이 7천만원 초과'));
  var liveBlank = i.거주연수 === '' || i.거주연수 == null, old = n(i.나이) >= 65, live10 = n(i.거주연수) >= 10;
  var pt = n(h.해당재산세액), edu = bjFl_(pt * 20 / 100), hJ = n(h.결정세액), hold = pt + edu + hJ + bjFl_(hJ * 20 / 100), incs = [];
  if (!noG && g > 0) incs.push(g); if (!noI && inc > 0) incs.push(inc);
  var why2 = '';
  if (!old) why2 = '65세 이상이 아님';
  else if (liveBlank) { unk.push('1호 요건이 안 되고(' + why1 + '), 2호(65세·10년 이상 거주)는 거주연수를 넣지 않아 보지 못했습니다 — §20의2①2호'); return; }
  else if (!live10) why2 = '그 주택 거주 ' + n(i.거주연수) + '년(10년 미만)';
  else if (blind) { unk.push('직전 해 소득(총급여·종합소득금액)을 넣지 않아 소득 요건(§20의2①1호·2호)을 보지 못했습니다'); return; }
  else {
    var hit = incs.filter(function (v) { return hold * 10 >= v; }).length;
    note.push('2호 셈: 주택분 재산세 ' + f(pt) + ' + 지방교육세 ' + f(edu) + ' + 주택분 종부세 ' + f(hJ) + ' + 농특세 ' + f(bjFl_(hJ * 20 / 100)) + ' = ' + f(hold) + '원을 직전 소득의 10%와 견줌' + (h.재산세잠정 ? ' — 재산세가 잠정이라 고지 금액을 넣어 다시 보세요' : ''));
    if (!incs.length || hit === incs.length) return;
    if (hit) { unk.push('보유세 합계가 총급여·종합소득금액 가운데 한쪽의 10%만 넘습니다 — 어느 쪽으로 보는지 [확인 필요: §20의2①2호 「총급여액 또는 종합소득금액」]'); return; }
    why2 = '보유세 합계 ' + f(hold) + '원이 직전 소득의 10%(' + f(Math.min.apply(null, incs) / 10) + '원)에 못 미침';
  }
  if (blind && age5) { unk.push('직전 해 소득(총급여·종합소득금액)을 넣지 않아 소득 요건(§20의2①1호)을 보지 못했습니다'); return; }
  no.push('1호 — ' + why1 + ' / 2호 — ' + why2 + ' (§20의2①1호·2호, 둘 중 하나는 채워야 함)');
}
function bjDefer_(i, R) {
  var n = bvNum_, D = i.납부유예 || {}, y = R.연도, no = [], unk = [], note = [];
  var spec = R.일세대일주택 || (R.공동명의비교 && R.공동명의비교.고름 === '특례');
  if (!spec) no.push('과세기준일 현재 1세대 1주택자(공동명의 1주택자 특례 포함)가 아님 — §20의2①' + (y >= 2027 ? '' : '1호'));
  var n27 = y >= 2027; if (n27) bjDeferNeed27_(i, R, D, no, unk, note); else {
  if (!(n(i.나이) >= 60 || n(i.보유연수) >= 5)) no.push('만 60세 이상도 5년 이상 보유도 아님(나이 ' + (n(i.나이) || '—') + ' · 보유 ' + (n(i.보유연수) || '—') + '년) — §20의2①2호');
  var g = D.직전총급여, inc = D.직전종합소득금액;
  if (g === '' || g == null) { if (inc === '' || inc == null) unk.push('직전 해 소득(총급여·종합소득금액)을 넣지 않아 소득 요건(§20의2①3호)을 보지 못했습니다'); g = 0; }
  if (!unk.length) {
    var gOk = n(g) <= 70000000, aOk = D.근로소득만 && gOk, bOk = gOk && !D.근로소득만 && n(inc) <= 60000000;
    if (!(aOk || bOk)) no.push(D.근로소득만 ? '직전 총급여 ' + n(g).toLocaleString() + '원이 7천만원 초과 — §20의2①3호가목' : (!gOk ? '직전 총급여 ' + n(g).toLocaleString() + '원이 7천만원 초과 — §20의2①3호나목 괄호' : '직전 종합소득금액(합산되는 것) ' + n(inc).toLocaleString() + '원이 6천만원 초과 — §20의2①3호나목'));
  }
  }
  var hJ = R.구분 && R.구분.주택 ? R.구분.주택.결정세액 : 0, hN = bjFl_(hJ * 20 / 100); // 주택분 몫 — 공동명의 특례면 그 사람 몫 그대로
  if (!(hJ > 1000000)) no.push('주택분 종합부동산세액 ' + hJ.toLocaleString() + '원이 100만원 이하 — §20의2①' + (n27 ? '' : '4호'));
  var due = bjDue_(y, D.납부기한), apply = new Date(due.d.getFullYear(), due.d.getMonth(), due.d.getDate() - 3);
  var out = { 가능: no.length === 0 && unk.length === 0, 안됨: no, 모름: unk, 유예종부세: hJ, 유예농특세: hN, 납부기한: bjYmd_(due.d), 신청기한: bjYmd_(apply) + '(납부기한 만료 3일 전까지 — §20의2①)', 알림: note };
  if (!due.넣음) note.push('납부기한 ' + out.납부기한 + '는 12월 15일(토·일이면 다음 날)로 셈 — 공휴일이면 「납부기한」 칸에 넣으세요(국세기본법 §5①)');
  note.push('유예는 신청하고 허가받아야 하며 유예할 세액만큼 담보를 내야 합니다(§20의2① 뒤 문장). 유예 기간엔 납부지연가산세가 없고(' + (n27 ? '⑦' : '⑥') + '), 농어촌특별세도 같이 유예받을 수 있습니다(농어촌특별세법 §9의2).');
  note.push('주택을 팔거나 증여·상속이 시작되거나 1세대 1주택이 아니게 되면(또는 유예 세액을 내려 하면) 허가가 취소되고 유예 세액과 이자상당가산액을 냅니다(§20의2③⑤).');
  if (n27) note.push('담보로 납세보증보험증권을 내면 이자상당가산액을 감면받습니다 — 보험료를 넘는 금액은 감면되지 않음(§20의2⑥, 2027년부터). 아래 이자는 감면 전 금액입니다.');
  var at = bjDate_(D.고지일);
  if (at) { // 취소 뒤 징수
    var paid = Math.max(0, n(D.납부한금액)), base = Math.max(0, hJ + hN - paid), from = new Date(due.d.getFullYear(), due.d.getMonth(), due.d.getDate() + 1), days = bjDays_(due.d, at);
    if (days <= 0) { out.이자 = { 오류: '고지일이 납부기한 뒤가 아닙니다' }; return out; }
    // (12-05 원문 맞대기) 시행령 §16의2③2호나목은 「이자율」 하나만 말하고 바뀐 때를 나누는 단서가 없음 — 같은 납부유예인 상증법 시행령 §69의3③3호·⑤3호(가업상속 납부유예)와
    //  §69②(연부연납 가산금)는 「이자율이 1회 이상 변경된 경우 그 변경 전의 기간에 대해서는 변경 전의 이자율」 단서를 따로 둠 → 단서가 없는 종부는 한 율(징수할 세액의 고지일 이자율)로 셈(반대해석), 나눠 셈한 값은 참고로 보임
    var segs = [], cur = from, acc = 0;
    while (cur <= at) {
      var r = bjRateOn_(cur), nextChange = null;
      BJ_REFUND_RATE_.forEach(function (x) { var d = bjDate_(x[0]); if (d > cur && (!nextChange || d < nextChange)) nextChange = d; });
      var end = nextChange && nextChange <= at ? new Date(nextChange.getFullYear(), nextChange.getMonth(), nextChange.getDate() - 1) : at;
      var dd = bjDays_(cur, end) + 1; segs.push({ 부터: bjYmd_(cur), 까지: bjYmd_(end), 일수: dd, 율: r }); acc += base * (r || 0) / 1000 * dd / 365;
      cur = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
    }
    var intSplit = bjFl_(acc), rAt = bjRateOn_(at), intAt = bjFl_(base * rAt / 1000 * days / 365);
    out.이자 = { 고지일: bjYmd_(at), 기간: bjYmd_(from) + ' ~ ' + bjYmd_(at), 일수: days, 대상세액: base, 이자상당가산액: intAt, 적용이자율: rAt / 10, 기간별: segs, 나눠셈참고: intSplit, 고지일이자율로: intAt, 징수합계: bjFl10_(base + intAt) };
    note.push('이자상당가산액 = (유예 세액 ' + (hJ + hN).toLocaleString() + (paid ? ' − 납부 ' + paid.toLocaleString() : '') + ') × ' + days + '일 × 국세환급가산금 이자율(국세기본법 시행령 §43의3② 본문 · 시행규칙 §19의3) = ' + intAt.toLocaleString() + '원(고지일 이자율 연 ' + (rAt / 10) + '%) — 기간 중 이자율이 바뀌어도 한 율: 시행령 §16의2③2호나목에는 상증법 시행령 §69의3③3호 단서(변경 전 기간은 변경 전 이자율) 같은 글이 없음' + (intSplit !== intAt ? ' · 바뀐 날로 나눠 셈하면 ' + intSplit.toLocaleString() + '원(참고)' : ''));
  }
  return out;
}
// 이자상당가산액 추징 — §17⑤ · 시행령 §10①②(합산배제 임대주택등)·⑤⑥(§8④2호 1세대 1주택자로 본 경우)
//  추징 세액 = 매 과세연도마다 (넣어 셈한 세액 − 빼고 셈한 세액) · 이자 = 그 금액 × (그 해 납부기한 다음 날부터 고지일까지) × 1일 10만분의 22
//  i.추징 = { 고지일, 줄:[{연도, 경감세액, 납부기한(비우면 12-15·토일 다음 날)}] } — 경감세액은 그 해를 이 계산기로 넣고/빼고 두 번 셈한 차이
function bjRecap_(T) {
  var n = bvNum_, at = bjDate_(T.고지일), rows = [], sumT = 0, sumI = 0, note = [];
  if (!at) return { 오류: '고지일(추징 세액 고지일)을 넣으세요 — 이자는 그날까지 셉니다(시행령 §10②1호·⑥1호)' };
  (T.줄 || []).forEach(function (x) {
    var y = parseInt(x.연도, 10), amt = Math.max(0, n(x.경감세액)); if (!y || !amt) return;
    var due = bjDue_(y, x.납부기한), days = Math.max(0, bjDays_(due.d, at)), it = bjFl_(amt * days * 22 / 100000);
    rows.push({ 연도: y, 경감세액: amt, 납부기한: bjYmd_(due.d), 일수: days, 이자상당가산액: it }); sumT += amt; sumI += it;
  });
  note.push('경감받은 세액은 그 해마다 그 주택을 넣고 셈한 세액에서 빼고 셈한 세액을 뺀 것(시행령 §10①·⑤) — 이 계산기로 그 해를 두 번 셈해 차이를 넣으세요. 최소 임대의무기간 뒤 요건이 깨진 경우 등은 추징하지 않습니다(§10③).');
  note.push('이자 = 경감세액 × (그 해 납부기한 다음 날부터 고지일까지 일수) × 1일 10만분의 22(시행령 §10②·⑥) — 납부기한은 12월 15일(토·일이면 다음 날)로 셈, 공휴일이면 줄의 「납부기한」에 넣으세요');
  return { 고지일: bjYmd_(at), 줄: rows, 추징세액: sumT, 이자상당가산액: sumI, 합계: bjFl10_(sumT + sumI), 알림: note };
}
// 2027년 뒤 귀속 — 무엇으로 셈했는지와 아직 정해지지 않은 것(법률 제22153호, 시행령 공포 전)
function bjNew27_(i, c, warn, note) {
  var y = c.y, f = bvNum_(i.주택공정비율);
  if (f && !bjFairIn_(f)) warn.push('주택 공정시장가액비율 ' + f + '%는 법률 범위(70~100% — §8①) 밖이라 쓰지 않고 70%로 셈했습니다');
  if (!bjFairIn_(f)) warn.push('[확인 필요] ' + y + '년 주택 공정시장가액비율은 시행령이 공포되기 전이라 법률 범위 70~100%의 하한 70%로 셈한 잠정치입니다(§8①) — 정해지면 「주택 공정비율」에 넣으세요');
  if (c.who === '개인') {
    if (c.one) {
      if (c.live === null) warn.push('과세기준일 현재 그 주택에 거주하는지 비어 있어 거주하지 않는 것으로 보고 12억원을 공제했습니다(§8①1호나목) — 거주하면 14억원(가목)');
      if (i.거주연수 === '' || i.거주연수 == null) warn.push('거주기간이 비어 있어 거주기간별 공제(§9⑧ — 5년 20%·10년 40%·15년 50%)는 넣지 않았습니다' + (y === 2027 ? '. 2027년은 보유기간별 공제(§9⑨2호 — 10·20·25%)와 견주어 큰 쪽입니다' : ' — 2028년부터 보유기간으로는 공제하지 않습니다'));
      note.push('고령·거주(보유)기간 공제액은 합계 80%, ' + (y === 2027 ? '800만원' : '600만원') + '까지(§9⑤ 단서) · 거주기간 공제는 9월 16일~30일 신청(§9⑫) · 1년 이상 거주한 뒤 취학·요양·근무 형편 등으로 못 산 기간은 4년까지 거주기간에 넣음(§9⑩) — 사유는 시행령 공포 뒤 [확인 필요]');
    } else if (i.공동명의각자) {
      if (c.live === null) warn.push('공동명의 1주택 — 거주 여부가 비어 있어 거주하지 않는 것으로 보고 각자 6억원을 공제했습니다(§8①2호나목) — 거주하면 각자 9억원(가목)');
    } else if (!c.H.some(function (h) { return h.거주; })) warn.push('거주하는 주택으로 표시한 줄이 없어 4억원만 공제했습니다(§8①4호 — 4억원 + 5억원 × 거주주택가액 ÷ 주택가액합계액) — 거주하는 주택이 있으면 그 줄의 「거주」를 켜세요');
    note.push('거주하지 않아도 거주로 보는 경우(§8② — 1년 이상 계속 거주한 뒤 취학·요양·근무 형편 등, 모두 4회까지)는 9월 16일~30일 신청(§8⑥) — 사유는 시행령 공포 뒤 [확인 필요], 해당하면 「거주」로 두고 셈하세요');
  } else if (c.who === '법인누진' && y === 2027 && c.cnt >= 3) warn.push('법인 누진세율 — 3주택 이상 표로 셈했습니다(§9②2호 공익법인등). 직접 공익목적에 쓰는 주택만 가진 공익법인등·공공주택사업자 등(§9②1호)이면 2027년은 2주택 이하 표(§9①1호가목)이니 「세율 주택 수」에 2를 넣으세요');
  if (y >= 2028) note.push('직전 연도(' + (y - 1) + '년) 세액은 그 해 법으로, 거주 여부는 올해와 같은 것으로 보고 셈했습니다' + (bjFairIn_(i.직전주택공정비율) ? '' : '(직전 주택 공정비율은 하한 70% 잠정)'));
}
function bjMain_(i) {
  i = i || {}; var n = bvNum_, J = i.공동명의1주택;
  if (!J || !J.사용) return bjCore_(i);
  var who = /법인/.test(i.납세자 || '') ? '법인' : '개인';
  var rows = (i.주택 || []).filter(function (h) { return h && (n(h.공시가격) > 0 || n(h.직전공시가격) > 0); });
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  if (who !== '개인' || rows.length !== 1) {
    var R0 = bjCore_(i);
    R0.경고.unshift('공동명의 1주택자 특례(§10의2)는 개인 부부가 주택 하나만 가질 때만 — ' + (who !== '개인' ? '법인이라' : '주택 줄이 ' + rows.length + '개라') + ' 적용하지 않고 넣은 대로 셈했습니다.');
    return R0;
  }
  var y = parseInt(i.연도, 10) || new Date().getFullYear();
  var sh = n(J.본인지분) > 0 && n(J.본인지분) < 100 ? n(J.본인지분) : 50;
  var h0 = rows[0], whole = Math.max(0, n(h0.공시가격)), wholePrev = Math.max(0, n(h0.직전공시가격));
  var pr = n(h0.재산세공정비율) || bjOneHouseRatio_(whole, y), prPrev = n(h0.직전재산세공정비율) || bjOneHouseRatio_(wholePrev, y - 1);
  // 특례 — 1세대 1주택자로 집 전체
  var A = clone(i); delete A.공동명의1주택; A.일세대일주택 = true; A.주택 = [clone(h0)];
  var RS = bjCore_(A);
  // 각자 — 지분만큼 나눠 두 사람
  function part(pct, mine) {
    var B = mine ? clone(i) : { 연도: i.연도, 납세자: '개인' }; delete B.공동명의1주택; B.일세대일주택 = false; B.주택수 = 1;
    // 재산세는 집 전체로 셈해 지분만큼(공동소유 주택 — 종부 시행령 §4의3①의 「재산세로 부과된 세액」) — 부과액을 비우면 집 전체 잠정 재산세 × 지분(2026.12.17 양코 시험 C3-a)
    var wholePt = n(h0.재산세부과액) > 0 ? n(h0.재산세부과액) : bjPtGuess_(whole, pr, wholePrev, y, true);
    B.주택 = [{ 이름: (h0.이름 || '주택') + ' 지분 ' + pct + '%', 공시가격: Math.floor(whole * pct / 100), 재산세부과액: Math.floor(wholePt * pct / 100),
      재산세공정비율: pr, 직전공시가격: wholePrev ? Math.floor(wholePrev * pct / 100) : '', 직전재산세공정비율: prPrev }];
    B.공동명의각자 = true; B.거주 = mine || bjLive_(J.배우자거주) === null ? i.거주 : J.배우자거주; B.주택공정비율 = i.주택공정비율; B.직전주택공정비율 = i.직전주택공정비율; // 2027년 뒤 §8①2호 — 각자 거주 9억·비거주 6억
    if (B.직전) { B.직전 = clone(B.직전); delete B.직전.주택총세액상당액; }
    return bjCore_(B);
  }
  var R1 = part(sh, true), R2 = part(100 - sh, false);
  var splitPay = R1.합계.합계납부 + R2.합계.합계납부, specPay = RS.합계.합계납부;
  var pick = J.선택 === '특례' ? 'S' : J.선택 === '각자' ? 'P' : (specPay <= splitPay ? 'S' : 'P');
  var cmp = { 특례: { 결정세액: RS.합계.결정세액, 농어촌특별세: RS.합계.농어촌특별세, 합계납부: specPay },
    각자: { 본인: { 지분: sh, 결정세액: R1.합계.결정세액, 합계납부: R1.합계.합계납부 }, 배우자: { 지분: 100 - sh, 결정세액: R2.합계.결정세액, 합계납부: R2.합계.합계납부, 결과: R2 }, 합계납부: splitPay },
    고름: pick === 'S' ? '특례' : '각자' };
  var line = '부부 공동명의 1주택 — 각자 과세(본인 지분 ' + sh + '% · 배우자 ' + (100 - sh) + '%, ' + (y >= 2027 ? '거주 9억·비거주 6억' : '각 9억') + ' 공제) 종부세+농특세 ' + splitPay.toLocaleString() + '원 / 공동명의 1주택자 특례(§10의2 — ' + (y >= 2027 ? '거주 14억·비거주 12억' : '12억') + ' 공제·고령·장기보유 공제) ' + specPay.toLocaleString() + '원 → ' + (J.선택 ? '고르신 ' : '적은 쪽 ') + (pick === 'S' ? '특례' : '각자 과세') + '.';
  var R;
  if (pick === 'S') {
    R = RS; R.메모.unshift(line);
    R.메모.push('특례는 그 해 9월 16일~30일에 공동명의 1주택자 신청서를 내야 합니다(§10의2②·시행령 §5의2④) — 다음 해부터는 바뀐 것이 있을 때만 변경신청(⑤). 고령·장기보유 공제는 신청한 사람의 나이·보유기간으로 셈(⑧).');
    R.메모.push('공동명의 1주택자가 되려면 부부 둘 다 거주자이고 세대원 누구도 다른 주택(합산배제 제외)이 없어야 하며, 배우자가 다른 주택의 부속토지를 가지면 안 됩니다(시행령 §5의2②).');
  } else {
    R = R1; R.메모.unshift(line);
    R.메모.push('아래 칸은 본인 지분 몫입니다. 배우자 몫(지분 ' + (100 - sh) + '%) 결정세액 ' + R2.합계.결정세액.toLocaleString() + '원·농특세 ' + R2.합계.농어촌특별세.toLocaleString() + '원은 배우자 고지서로 따로 나오고, 맨 위 「합계」는 두 사람 몫을 더한 값입니다.');
    var T = R.합계, U = R2.합계; ['결정세액', '농어촌특별세', '납부할종부세', '납부할농특세', '분납종부세', '분납농특세', '기한내종부세', '기한내농특세', '합계납부'].forEach(function (k) { T[k] = (T[k] || 0) + (U[k] || 0); });
    T.두사람합계 = true;
  }
  R.공동명의비교 = cmp;
  if (y >= 2027) R.메모.push('2027년부터는 9월 16일~30일에 신청하면 세무서장이 두 값 가운데 적은 쪽으로 결정·부과할 수 있습니다(§10의2②③) — 고지서를 두 값과 맞대 보세요');
  if (!(n(h0.재산세부과액) > 0)) R.메모.push('재산세 부과액을 비워 두어 각자 과세 쪽 공제할 재산세는 집 전체 재산세(잠정 — 공시가격 × 1세대1주택 공정비율, 직전 공시가격이 있으면 지방세법 §110③ 과세표준상한까지)를 지분으로 나눠 셈했습니다 — 9월 재산세 고지서 금액(집 전체)을 넣으면 그 값으로 다시 셈합니다.');
  return R;
}
