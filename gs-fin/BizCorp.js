// [2026-12-04] 사업 세액 엔진 — 법인세(영리 내국법인 각 사업연도 소득, 1단계)
//  세무사님 12-03 「권장대로, 커푸배」(기장조정_위하고_계획서_20261203 ㉠~㉸ — ㉭ 사업 엔진은 job 서버가 아닌 작은 서버) → 12-04 「계속」(B 법인세)
//  기준: 법인세법 시행규칙 [별지 제3호서식] 법인세 과세표준 및 세액조정계산서(개정 2024.3.22.) 칸 101~155(서식의 동그라미 번호 그대로)
//  근거: 지침 업무관리자/법인_계산구조_기본흐름.md(원문 인용판) · 조견표 2부-69
//  쓰는 곳: 금융 서버 fin_biz_corp(넥스 biz_corp_calc가 finProxyCall_로 부름) · 화면 「세액계산」(build-app이 같은 파일을 화면에 넣음) — 한 벌.
//  같은 서버의 BizVat.js 도우미(bvNum_·bvFloor_·bvDate_·bvAddMonths_·bvKibon_)를 그대로 씀.
//  넣지 않은 것: 세무조정 하나하나(위하고 조정 결과의 합계를 받음)·선박표준이익(159)·지점유보소득(116~118)·미환류소득(161~166)·연결·청산·외국법인 —
//   0으로 두고 알림. 최저한세는 대상 세액공제감면에서만 줄인다(대상 소득공제까지 배제할 때·배제 순서는 별지 제4호서식으로).
var BIZCORP_VERSION_ = '2026-12-29a';

// 법인세법 §55① 세율표 — [상한, 율(1/1000), 앞 구간까지 세액]. 사업연도 「시작일」로 고른다(부칙: 시행 이후 개시하는 사업연도부터).
var BC_RATES_ = {
  y2026: [[200000000, 100, 0], [20000000000, 200, 20000000], [300000000000, 220, 3980000000], [Infinity, 250, 65580000000]],
  y2026s: [[20000000000, 200, 0], [300000000000, 220, 4000000000], [Infinity, 250, 65600000000]], // §55①2호(§60의2①1호 소규모 성실신고 법인)
  y2025: [[200000000, 90, 0], [20000000000, 190, 18000000], [300000000000, 210, 3780000000], [Infinity, 240, 62580000000]],
  y2025s: [[20000000000, 190, 0], [300000000000, 210, 3800000000], [Infinity, 240, 62600000000]],
  y2024: [[200000000, 90, 0], [20000000000, 190, 18000000], [300000000000, 210, 3780000000], [Infinity, 240, 62580000000]], // 2023.1.1 시행판(2022.12.31 개정)과 글자 같음
  // [2026-12-04] 2018.1.1~2022.12.31 개시 사업연도 — §55①(2017.12.19 개정, 부칙 제2조 「시행 이후 개시하는 사업연도분부터」; 2018.1.1·2022.1.1 시행판 원문 맞대 같음)
  y2018: [[200000000, 100, 0], [20000000000, 200, 20000000], [300000000000, 220, 3980000000], [Infinity, 250, 65580000000]]
};
function bcTable_(start, small) {
  var y = start ? start.getFullYear() : 2026;
  if (y >= 2026) return { 표: small ? BC_RATES_.y2026s : BC_RATES_.y2026, 이름: '2026년 1월 1일 이후 시작 사업연도' + (small ? ' · 소규모 성실신고 법인(§55①2호)' : ''), 조: '법인세법 §55①(2025.12.23 개정, 부칙 제5조)' };
  if (y === 2025) return { 표: small ? BC_RATES_.y2025s : BC_RATES_.y2025, 이름: '2025년 시작 사업연도' + (small ? ' · 소규모 성실신고 법인(§55①2호)' : ''), 조: '법인세법 §55①(2024.12.31 개정, 부칙 제5조)' };
  if (y >= 2023) return { 표: BC_RATES_.y2024, 이름: y + '년 시작 사업연도', 조: '법인세법 §55①(2022.12.31 개정, 부칙 제2조 — 2023.1.1 이후 개시 사업연도)' };
  if (y >= 2018) return { 표: BC_RATES_.y2018, 이름: y + '년 시작 사업연도', 조: '법인세법 §55①(2017.12.19 개정, 부칙 제2조 — 2018.1.1~2022.12.31 개시 사업연도)' };
  return { 표: BC_RATES_.y2018, 이름: y + '년 시작 사업연도 — 2018년 표로 셈(잠정)', 조: '법인세법 §55①(2018.1.1 시행판)', 옛: true };
}
function bcRateTax_(base, tbl) {
  base = Math.max(0, Math.floor(base)); var prev = 0;
  for (var k = 0; k < tbl.length; k++) {
    if (base <= tbl[k][0]) return { 세액: tbl[k][2] + Math.floor((base - prev) * tbl[k][1] / 1000), 율: tbl[k][1] / 10 };
    prev = tbl[k][0];
  }
  return { 세액: 0, 율: 0 };
}
// 사업연도 월수 — 시행령 §92: 태양력에 따라 계산, 1개월 미만의 일수는 1개월
function bcMonths_(s, e) {
  if (!s || !e || e < s) return 12;
  var end1 = new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1), m = 0;
  while (m < 12 && bvAddMonths_(s, m + 1) <= end1) m++;
  if (m < 12 && bvAddMonths_(s, m) < end1) m++;
  return Math.max(1, Math.min(12, m));
}
// 조특법 §132① 법인세 최저한세율 — 과세표준 구간별(중소기업은 한 율)
function bcMinTax_(base, sme, gradYr) {
  base = Math.max(0, Math.floor(base));
  if (sme) return { 세액: Math.floor(base * 7 / 100), 율: '7%' };
  if (gradYr >= 1 && gradYr <= 3) return { 세액: Math.floor(base * 8 / 100), 율: '8%(중소기업 졸업 뒤 3년 안)' };
  if (gradYr >= 4 && gradYr <= 5) return { 세액: Math.floor(base * 9 / 100), 율: '9%(그다음 2년 안)' };
  var a = Math.min(base, 10000000000), b = Math.min(Math.max(0, base - 10000000000), 90000000000), c = Math.max(0, base - 100000000000);
  return { 세액: Math.floor(a * 10 / 100) + Math.floor(b * 12 / 100) + Math.floor(c * 17 / 100), 율: '10%(100억원 이하)·12%(1천억원 이하)·17%(초과)' };
}
// 지방세법 §103의20①(2026년 이후) 법인지방소득세 표준세율 — 1천분의 10·20·22·25(소규모 성실신고 법인 20·22·25)
// [2026-12-04] 옛 판 — 지방세법 §103의20① 원문(법제처 연혁)·부칙: 2018.1.1 이후 납세의무 성립(사업연도 종료) 1천분의 10·20·22·25(법률 15335 부칙 제2조) → 2023.1.1 이후 성립 9·19·21·24(법률 19230 부칙 제2조 단서) → 2025.1.1 이후 개시 사업연도 소규모 성실 19·21·24(법률 20621 부칙 제4조) → 2026.1.1 이후 개시 사업연도 지금 표(2025.12.31 개정 부칙 제11조)
var BC_LOCAL_OLD_ = { y2023: [[200000000, 9, 0], [20000000000, 19, 1800000], [300000000000, 21, 378000000], [Infinity, 24, 6258000000]],
  y2025s: [[20000000000, 19, 0], [300000000000, 21, 380000000], [Infinity, 24, 6260000000]],
  y2018: [[200000000, 10, 0], [20000000000, 20, 2000000], [300000000000, 22, 398000000], [Infinity, 25, 6558000000]] };
var BC_LOCAL_ = { 일반: [[200000000, 10, 0], [20000000000, 20, 2000000], [300000000000, 22, 398000000], [Infinity, 25, 6558000000]],
  소규모: [[20000000000, 20, 0], [300000000000, 22, 400000000], [Infinity, 25, 6560000000]] };

// i: {
//   기간: { 개시일:'2026-01-01', 종료일:'2026-12-31', 법정신고기한:'2027-03-31', 신고일:'' },
//   법인: { 중소기업:bool, 중소졸업연차:0~5(최초로 중소기업이 아니게 된 과세연도부터 몇 번째 해), 회생등:bool(이월결손금 100% — §13① 단서),
//           소규모성실:bool(§60의2①1호 — 부동산임대업 주업 등, 2025년 이후 시작 사업연도 §55①2호 세율), 성실신고대상:bool, 비영리:bool },
//   소득: { 당기순손익, 익금산입, 손금산입, 기부금한도초과, 기부금이월손금산입, 수입금액 },
//   과세표준: { 이월결손금(공제할 수 있는 잔액 — 별지 제50호서식), 비과세, 소득공제, 최저한세대상소득공제(소득공제·손금산입 중 최저한세 대상) },
//   세액: { 최저한세대상감면, 최저한세제외감면, 신고납부전가산세, 감면분추가납부, 사실과다른회계처리경정세액공제 },
//   토지등: { 항목:[{ 구분:'주택'|'별장'|'비사업용토지'|'조합원입주권'|'분양권', 양도소득, 미등기:bool, 양도일:'YYYY-MM-DD'(비사업용토지 — 2028.1.1. 이후 20%) }], 비과세, 감면, 공제, 가산세, 수시부과 },
//   가산세: { 국기: bvKibon_ 입력(기준세액 비우면 이 신고의 공제감면 뒤 세액), 무기장:bool, 성실신고확인서미제출:bool, 기타가산세(가산세액계산서 별지 제9호 합) },
//   기납부: { 중간예납, 수시부과, 원천납부, 간접투자외국납부 },
//   분납: { 희망액(비우면 할 수 있는 최대) },
//   농특: { 대상감면 }
// }
function bizCorpCalc(i) {
  i = i || {}; var n = bvNum_, fl = bvFloor_;
  var P = i.기간 || {}, C = i.법인 || {}, S = i.소득 || {}, X = i.과세표준 || {}, T = i.세액 || {}, L = i.토지등 || {}, A = i.가산세 || {}, K = i.기납부 || {}, D = i.분납 || {};
  var c = {}, notes = [], warn = [], rows = [];
  function put(k, v, name, basis) { var x = typeof v === 'number' ? fl(v) : v; c[k] = x; rows.push({ 칸: k, 이름: name, 금액: x, 근거: basis || '' }); return x; }
  var start = bvDate_(P.개시일), end = bvDate_(P.종료일);
  if (!start) notes.push('사업연도 개시일이 없어 2026년 1월 1일 이후 시작 사업연도의 세율(§55①)로 셈했습니다.');
  if (C.비영리) warn.push('비영리법인은 수익사업 소득만 과세(§4③)·고유목적사업준비금(§29) 등이 따로 있습니다 — 이 계산기는 세무조정이 끝난 합계로만 셉니다.');

  // ── ① 각 사업연도 소득금액 101~107
  var ni = put('101', n(S.당기순손익), '결산서상 당기순손익(손실은 −)', '작성방법 1');
  var add = put('102', Math.max(0, n(S.익금산입)), '익금산입(익금산입·손금불산입 합계 — 별지 제15호)', '작성방법 2');
  var sub = put('103', Math.max(0, n(S.손금산입)), '손금산입(손금산입·익금불산입 합계 — 별지 제15호)', '작성방법 2');
  var v104 = put('104', ni + add - sub, '차가감소득금액(101+102−103)', '');
  var v105 = put('105', Math.max(0, n(S.기부금한도초과)), '기부금 한도초과액(별지 제21호)', '법인세법 §24');
  var v106 = put('106', Math.max(0, n(S.기부금이월손금산입)), '기부금 한도초과 이월액 손금산입', '법인세법 §24⑤');
  var inc = put('107', v104 + v105 - v106, '각 사업연도 소득금액(104+105−106)', '법인세법 §14①');
  if (inc < 0) warn.push('각 사업연도 소득이 결손(' + inc.toLocaleString() + '원)입니다 — 서식대로 ⑩⑧·⑪②·⑪③에 결손을 음수로 적고 산출세액은 0이며, 이 결손금은 다음 사업연도부터 15년 안에 공제합니다(§13①1호).');

  // ── ② 과세표준 108~112 — §13①
  // [2026-12-04 비교(20)] 결손 법인은 ⑩⑧=⑩⑦(서식 산식)대로 음수를 적는다 — 위하고 세무조정계산서·홈택스 법인세 신고서가 과세표준을 결손 그대로 적음(실제 신고서 맞대기). 세액은 0 이상으로만 셈.
  var v108 = put('108', inc, '각 사업연도 소득금액(108=107)', '');
  var pos108 = Math.max(0, v108);
  var full = !!(C.중소기업 || C.회생등), lossCap = full ? pos108 : fl(pos108 * 80 / 100);
  var lossIn = Math.max(0, n(X.이월결손금)), v109 = Math.min(lossIn, lossCap);
  if (lossIn > v109) notes.push('이월결손금 ' + lossIn.toLocaleString() + '원 중 ' + v109.toLocaleString() + '원만 — 각 사업연도 소득의 ' + (full ? '100%' : '80%') + ' 한도(§13① 단서). 남은 ' + (lossIn - v109).toLocaleString() + '원은 다음 사업연도로.');
  put('109', v109, '이월결손금(별지 제50호서식(갑) 당기공제액)', '법인세법 §13①1호' + (full ? '(중소기업·회생 등 100%)' : '(80% 한도)'));
  var room = Math.max(0, pos108 - v109);
  var ntIn = Math.max(0, n(X.비과세)), v110 = Math.min(ntIn, room); room -= v110;
  var sdIn = Math.max(0, n(X.소득공제)), v111 = Math.min(sdIn, room); room -= v111;
  if (ntIn > v110 || sdIn > v111) notes.push('비과세소득·소득공제 가운데 공제되지 않은 ' + ((ntIn - v110) + (sdIn - v111)).toLocaleString() + '원은 다음 사업연도로 넘기지 못합니다(§13②1호).');
  put('110', v110, '비과세소득', '§13①2호');
  put('111', v111, '소득공제', '§13①3호');
  var base = put('112', v108 - v109 - v110 - v111, '과세표준(108−109−110−111)', '§13①');
  put('159', 0, '선박표준이익(이 계산기 범위 밖)', '조세특례제한법 §104의10');
  put('113', base, '과세표준(112+159)', '');

  // ── ③ 산출세액 114~120 — §55①·②
  var taxBase = Math.max(0, base);
  var tb = bcTable_(start, !!C.소규모성실 && (!start || start.getFullYear() >= 2025));
  if (C.소규모성실 && start && start.getFullYear() < 2025) notes.push('2024년 이전 시작 사업연도에는 소규모 성실신고 법인 세율표(§55①2호)가 없어 일반 표로 셈했습니다.');
  if (tb.옛) warn.push(tb.이름 + ' — 2017년 이전 시작 사업연도 세율은 이 계산기 범위 밖입니다(그 해 법인세법 §55 판으로 따로 셈하세요).');
  var months = bcMonths_(start, end), t115, rate;
  if (months < 12) {
    var b12 = fl(taxBase * 12 / months), r12 = bcRateTax_(b12, tb.표);
    t115 = fl(r12.세액 * months / 12); rate = r12.율;
    rows.push({ 칸: '§55②', 이름: '사업연도 ' + months + '개월 — 과세표준 ' + taxBase.toLocaleString() + ' × 12/' + months + ' = ' + b12.toLocaleString() + ' → 세액 ' + r12.세액.toLocaleString() + ' × ' + months + '/12', 금액: t115, 근거: '법인세법 §55②·시행령 §92' });
  } else { var r = bcRateTax_(taxBase, tb.표); t115 = r.세액; rate = r.율; }
  put('114', rate, '세율(%) — 적용한 최고세율(작성방법 8)', tb.조 + ' · ' + tb.이름);
  var tax = put('115', t115, '산출세액', tb.조 + (months < 12 ? '·§55②' : ''));
  put('116', 0, '지점유보소득(§96 — 이 계산기 범위 밖)', ''); put('117', 0, '세율', ''); put('118', 0, '산출세액', '');
  put('119', tax, '합계(115+118)', '');
  put('120', tax, '산출세액(120=119)', '');

  // ── ④ 최저한세·공제감면 121~123 — 조특법 §132①③
  var mBase = taxBase + Math.max(0, n(X.최저한세대상소득공제));
  var mt = bcMinTax_(mBase, !!C.중소기업, n(C.중소졸업연차));
  var wantA = Math.max(0, n(T.최저한세대상감면)), allowA = Math.min(wantA, Math.max(0, tax - mt.세액), tax);
  rows.push({ 칸: '최저한세', 이름: '최저한세 = (과세표준 ' + taxBase.toLocaleString() + ' + 대상 소득공제·손금산입 ' + Math.max(0, n(X.최저한세대상소득공제)).toLocaleString() + ') × ' + mt.율 + ' = ' + mt.세액.toLocaleString(), 금액: mt.세액, 근거: '조세특례제한법 §132①' });
  if (allowA < wantA) {
    notes.push('최저한세 대상 공제감면 ' + wantA.toLocaleString() + '원 중 ' + allowA.toLocaleString() + '원만 — 감면 뒤 세액이 최저한세 ' + mt.세액.toLocaleString() + '원 아래로 내려가지 않게(조특법 §132①). 배제한 ' + (wantA - allowA).toLocaleString() + '원은 별지 제4호서식에 적습니다.');
  }
  if (mt.세액 > tax && n(X.최저한세대상소득공제) > 0) warn.push('최저한세(' + mt.세액.toLocaleString() + '원)가 산출세액(' + tax.toLocaleString() + '원)보다 큽니다 — 최저한세 대상 소득공제·손금산입까지 배제해야 하니 별지 제4호서식으로 과세표준부터 다시 셈하세요(조특법 §132①). 배제 차례 — 경정 때는 조특령 §126⑤: ① 손금산입·익금불산입(2호의2) → ② 세액공제(3호, 같은 조문 이월분은 나중에 생긴 것부터) → ③ 면제·감면(4호) → ④ 소득공제·비과세(5호), 같은 호 안은 §132① 각 호 조문 차례. (§126⑤는 신고한 세액이 최저한세에 못 미쳐 경정하는 경우의 차례)');
  var v121 = put('121', allowA, '최저한세 적용대상 공제감면세액', '조세특례제한법 §132①·별지 제8호서식(갑)');
  var v122 = put('122', tax - v121, '차감세액(120−121)', '');
  var wantB = Math.max(0, n(T.최저한세제외감면)), v123 = Math.min(wantB, v122);
  if (wantB > v123) notes.push('최저한세 적용제외 공제감면 ' + wantB.toLocaleString() + '원 중 ' + v123.toLocaleString() + '원만 — 차감세액 한도.');
  put('123', v123, '최저한세 적용제외 공제감면세액', '조세특례제한법 §132③(대상 감면 먼저)');
  var netTax = v122 - v123;

  // ── ⑤ 토지등 양도소득에 대한 법인세 135~150 — §55의2
  // [2026.12.29 2027 개정 S-0233] 비사업용 토지(①3호) 10% → 2028.1.1. 이후 양도분 20%(법률 제22148호 부칙 제1조 단서·제8조). 미등기 40% 그대로.
  //   양도일이 없으면 사업연도로 가림 — 2027년까지 끝나면 10%, 2028년 이후 시작하면 20%, 걸치거나 모르면 10%로 두고 알림.
  function idleRate_(it) {
    var d = bvDate_(it && it.양도일), cut = bvDate_('2028-01-01');
    if (d) return d >= cut ? 20 : 10;
    if (start && start >= cut) return 20;
    if (!(end && end < cut) && !(!end && start && start < bvDate_('2027-01-02'))) warn.push('비사업용 토지 양도일이 없어 10%로 셈했습니다 — 2028.1.1. 이후 양도분은 20%입니다(법인세법 §55의2①3호, 법률 제22148호 부칙 제8조).');
    return 10;
  }
  var items = Array.isArray(L.항목) ? L.항목 : [], reg = 0, unreg = 0, landTax = 0, topRate = 0;
  var lt = items.map(function (it) {
    var amt = Math.max(0, n(it && it.양도소득)), kind = String(it && it.구분 || ''), ur = !!(it && it.미등기);
    var r = /입주권|분양권/.test(kind) ? 20 : ur ? 40 : (/비사업용/.test(kind) ? idleRate_(it) : 20);
    if (!/주택|별장|비사업용|입주권|분양권/.test(kind)) warn.push('토지등 구분 「' + kind + '」을 모릅니다 — 주택·별장·비사업용토지·조합원입주권·분양권 가운데 하나로(§55의2①). 20%로 셈했습니다.');
    if (ur && /입주권|분양권/.test(kind)) notes.push('조합원입주권·분양권은 미등기 구분 없이 20%(§55의2①4호)로 셈했습니다.');
    if (ur) unreg += amt; else reg += amt;
    return { 구분: kind, 양도소득: amt, 미등기: ur, 율: r };
  });
  var landNt = Math.min(Math.max(0, n(L.비과세)), reg + unreg), landBase = reg + unreg - landNt;
  if (lt.length) {
    var sumAmt = reg + unreg;
    lt.forEach(function (x) { var share = sumAmt > 0 ? x.양도소득 - fl(landNt * x.양도소득 / sumAmt) : 0; landTax += fl(Math.max(0, share) * x.율 / 100); if (x.율 > topRate) topRate = x.율; });
    if (landNt > 0) notes.push('토지등 비과세 ' + landNt.toLocaleString() + '원은 자산별 양도소득 비율로 나눠 뺐습니다.');
  }
  put('135', reg, '토지등 양도차익 — 등기자산', '§55의2'); put('136', unreg, '토지등 양도차익 — 미등기자산', '§55의2①·⑤');
  put('137', landNt, '비과세소득', ''); put('138', landBase, '과세표준(135+136−137)', '');
  put('139', topRate, '세율(%) — 가장 높은 율', '§55의2①');
  var v140 = put('140', landTax, '산출세액', '§55의2①');
  var v141 = put('141', Math.min(Math.max(0, n(L.감면)), v140), '감면세액', '');
  var v142 = put('142', v140 - v141, '차감세액(140−141)', '');
  var v143 = put('143', Math.min(Math.max(0, n(L.공제)), v142), '공제세액', '');
  put('144', 0, '동업기업 법인세 배분액(이 계산기 범위 밖)', '');

  // ── 가산세 124(일반)·145(토지등) — 국기 §47의2~§47의4, 법인세법 §75·§75의3
  var addRows = [], gen = 0, landAdd = 0, kb = A.국기 || {}, sales = Math.max(0, n(S.수입금액));
  var b1 = netTax, b2 = v142 - v143, autoBase = (kb.기준세액 == null || kb.기준세액 === '');
  var k1 = {}, q; for (q in kb) k1[q] = kb[q];
  if (autoBase) k1.기준세액 = b1;
  var kr = bvKibon_(k1), genRow = null, lateRows = [];
  kr.줄.forEach(function (r) { if (/무신고|과소/.test(r.이름)) { genRow = r; gen += r.금액; } else lateRows.push(r); });
  if (genRow && autoBase && b2 > 0) { // 토지등 몫은 같은 율로 145에
    var k2 = {}; for (q in kb) k2[q] = kb[q]; k2.기준세액 = b2; delete k2.미납세액;
    landAdd = bvKibon_(k2).합;
  }
  if (genRow && k1.신고 === '무신고' && sales > 0) { // 국세기본법 §47의2②1호 — 법인은 수입금액 1만분의 7(부정 14)과 큰 것
    var alt = fl(sales * (k1.부정 ? 14 : 7) / 10000), whole = genRow.가산세 + (landAdd ? fl(b2 * genRow.율) : 0);
    if (alt > whole) {
      var cut = fl(alt * (genRow.감면율 || 0)), altNet = alt - cut;
      gen = altNet - landAdd; if (gen < 0) { landAdd = altNet; gen = 0; }
      genRow = { 이름: '무신고(법인 수입금액 ' + (k1.부정 ? '14' : '7') + '/10,000이 더 큼)', 금액: altNet, 근거: '국세기본법 §47의2②1호' + (cut ? '·§48②' : '') };
    }
  }
  if (!autoBase && genRow) notes.push('무신고·과소신고 가산세 기준세액을 직접 넣으셔서 토지등 몫(145)을 나누지 않고 124에 모두 넣었습니다.');
  // 무기장 §75의3 — 산출세액(토지등 제외, §75①1호 괄호)의 20%와 수입금액 7/10,000 중 큰 것, 산출세액이 없어도
  var noBook = 0;
  if (A.무기장) {
    if (C.비영리) notes.push('비영리내국법인은 무기장 가산세 대상이 아닙니다(§75의3① 괄호) — 빼었습니다.');
    else noBook = Math.max(fl(tax * 20 / 100), fl(sales * 7 / 10000));
  }
  if (genRow && /무신고/.test(genRow.이름) && noBook > 0) { // 국세기본법 §47의2⑥ — 큰 것만
    var genAll = gen + landAdd;
    if (noBook > genAll) { notes.push('무신고가산세 ' + genAll.toLocaleString() + '원과 무기장 가산세 ' + noBook.toLocaleString() + '원이 겹쳐 큰 무기장만(국세기본법 §47의2⑥).'); genRow = null; gen = 0; landAdd = 0; }
    else { notes.push('무신고가산세와 무기장 가산세가 겹쳐 큰 무신고만(국세기본법 §47의2⑥).'); noBook = 0; }
  }
  if (genRow) addRows.push({ 칸: '124', 이름: genRow.이름, 금액: gen, 근거: genRow.근거 });
  lateRows.forEach(function (r) { addRows.push({ 칸: '124', 이름: r.이름, 금액: r.금액, 근거: r.근거 }); });
  if (noBook > 0) addRows.push({ 칸: '124', 이름: '장부의 기록·보관 불성실(무기장)', 금액: noBook, 근거: '법인세법 §75의3' });
  if (A.성실신고확인서미제출) {
    if (!C.성실신고대상) notes.push('성실신고확인서 미제출 가산세는 성실신고 확인대상 법인(§60의2①)만 — 법인 칸 「성실신고대상」을 확인하세요.');
    else { var sm = Math.max(fl(tax * 5 / 100), fl(sales * 2 / 10000)); addRows.push({ 칸: '124', 이름: '성실신고확인서 제출 불성실', 금액: sm, 근거: '법인세법 §75①(산출세액이 없어도 ③)' }); }
  }
  var etc = Math.max(0, n(A.기타가산세)); if (etc > 0) addRows.push({ 칸: '124', 이름: '그 밖의 가산세(가산세액계산서 별지 제9호)', 금액: etc, 근거: '법인세법 §75의2~§75의9 등' });
  var landEtc = Math.max(0, n(L.가산세)); if (landAdd > 0) addRows.push({ 칸: '145', 이름: '토지등 몫 ' + ((genRow && genRow.이름) || '무신고·과소신고'), 금액: landAdd, 근거: '국세기본법 §47의2·§47의3' });
  if (landEtc > 0) addRows.push({ 칸: '145', 이름: '토지등 그 밖의 가산세(넣은 금액)', 금액: landEtc, 근거: '' });
  var v124 = addRows.filter(function (x) { return x.칸 === '124'; }).reduce(function (s, x) { return s + x.금액; }, 0);
  put('124', v124, '가산세', addRows.filter(function (x) { return x.칸 === '124'; }).map(function (x) { return x.이름 + ' ' + x.금액; }).join(' · ') || '없음');
  var v125 = put('125', v122 - v123 + v124, '가감계(122−123+124)', '');

  // ── 기납부세액 126~134
  var v126 = put('126', Math.max(0, n(K.중간예납)), '중간예납세액', '§63·§63의2');
  var v127 = put('127', Math.max(0, n(K.수시부과)), '수시부과세액', '§69');
  var v128 = put('128', Math.max(0, n(K.원천납부)), '원천납부세액', '§73·§73의2');
  var v129 = put('129', Math.max(0, n(K.간접투자외국납부)), '간접투자회사등의 외국납부세액', '§57의2');
  var v130 = put('130', v126 + v127 + v128 + v129, '소계(126+127+128+129)', '');
  var v131 = put('131', Math.max(0, n(T.신고납부전가산세)), '신고납부전가산세액', '');
  var v132 = put('132', v130 + v131, '합계(130+131)', '');
  var v133 = put('133', Math.max(0, n(T.감면분추가납부)), '감면분추가납부세액', '');
  var v134 = put('134', v125 - v132 + v133, '차감납부할세액(125−132+133)', '§64①');

  var v145 = put('145', landAdd + landEtc, '토지등 가산세', '');
  var v146 = put('146', v142 - v143 + 0 + v145, '토지등 가감계(142−143+144+145)', '');
  var v147 = put('147', Math.max(0, n(L.수시부과)), '토지등 수시부과세액', ''); put('148', 0, '( )세액', '');
  var v149 = put('149', v147, '토지등 기납부 계(147+148)', '');
  var v150 = put('150', v146 - v149, '토지등 차감납부할세액(146−149)', '');
  put('166', 0, '미환류소득 법인세 납부할세액(이 계산기 범위 밖)', '조세특례제한법 §100의32');

  // ── ⑦ 세액계 151~155 — §64②·시행령 §101②
  var v151 = put('151', v134 + v150, '차감납부할 세액계(134+150+166)', '');
  var v152 = put('152', Math.min(Math.max(0, n(T.사실과다른회계처리경정세액공제)), Math.max(0, v151)), '사실과 다른 회계처리 경정세액공제', '§58의3');
  var v153 = put('153', v151 - v124 - v133 - v145 - v152 + v131, '분납세액 계산범위액(151−124−133−145−152+131)', '작성방법');
  var maxSplit = v153 <= 10000000 ? 0 : (v153 <= 20000000 ? v153 - 10000000 : fl(v153 * 50 / 100));
  var want = D.희망액 == null || D.희망액 === '' ? maxSplit : Math.max(0, n(D.희망액));
  if (want > maxSplit) notes.push('분납 희망액 ' + want.toLocaleString() + '원은 한도 ' + maxSplit.toLocaleString() + '원으로 줄였습니다(시행령 §101②).');
  var v154 = put('154', Math.min(want, maxSplit), '분납할 세액', '법인세법 §64②·시행령 §101②');
  var v155 = put('155', v151 - v152 - v154, '차감납부세액(151−152−154)', '');
  if (v154 > 0) notes.push('분납 ' + v154.toLocaleString() + '원은 납부기한이 지난 날부터 ' + (C.중소기업 ? '2개월' : '1개월') + ' 안에(§64②).');

  // ── 농어촌특별세·법인지방소득세 어림(지방세 신고서식은 만들지 않음 — 11-12)
  var ag = Math.max(0, n((i.농특 || {}).대상감면)), agTax = fl(ag * 20 / 100);
  if (ag > 0) notes.push('농어촌특별세 어림 ' + agTax.toLocaleString() + '원 = 대상 감면세액 ' + ag.toLocaleString() + ' × 100분의 20(농어촌특별세법 §5①1호 — 이자·배당소득 감면분은 2호 100분의 10이라 넣지 마세요).');
  var localT = null, localNm = '', local = 0, endD = end || start;
  if (!start || start.getFullYear() >= 2026) { localT = tb.표 === BC_RATES_.y2026s ? BC_LOCAL_.소규모 : BC_LOCAL_.일반; localNm = '1천분의 10·20·22·25' + (tb.표 === BC_RATES_.y2026s ? '(소규모 성실 20·22·25)' : ''); }
  else if (start.getFullYear() === 2025 && tb.표 === BC_RATES_.y2025s) { localT = BC_LOCAL_OLD_.y2025s; localNm = '1천분의 19·21·24(2025년 시작 소규모 성실)'; }
  else if (endD && endD >= new Date(2023, 0, 1)) { localT = BC_LOCAL_OLD_.y2023; localNm = '1천분의 9·19·21·24(사업연도 종료 2023.1.1 이후 — 법률 19230 부칙 제2조 단서)'; }
  else if (endD && endD >= new Date(2018, 0, 1)) { localT = BC_LOCAL_OLD_.y2018; localNm = '1천분의 10·20·22·25(사업연도 종료 2018~2022)'; }
  if (localT) {
    if (months < 12) { var lb = fl(taxBase * 12 / months); local = fl(bcRateTax_(lb, localT).세액 * months / 12); } else local = bcRateTax_(taxBase, localT).세액;
    notes.push('법인지방소득세 어림 ' + local.toLocaleString() + '원 — 같은 과세표준에 지방세법 §103의20① 표준세율 ' + localNm + '. 지방세 공제·감면·가산세·토지등 몫은 따로.');
  } else notes.push('2017년 이전에 끝난 사업연도의 법인지방소득세 세율은 이 계산기가 셈하지 않습니다(그 해 지방세법 §103의20 판으로).');
  if (base > 0 && !C.중소기업 && !n(C.중소졸업연차)) notes.push('중소기업(조특법 §6①)이면 「중소기업」을 켜세요 — 이월결손금 100%·최저한세 7%·분납 2개월이 달라집니다.');
  if (autoBase && genRow) notes.push('무신고·과소신고 가산세 기준세액은 공제감면 뒤 세액(122−123, 토지등 142−143)으로 셈했습니다 — 「그 신고로 납부하여야 할 세액」(국세기본법 §47의2①)으로 다르게 보시면 기준세액 칸에 넣으세요.');

  return { ok: true, 판: BIZCORP_VERSION_, 세목: '법인세', 칸: c, 줄: rows, 토지등줄: lt, 가산세줄: addRows, 알림: notes, 경고: warn,
    요약: { 각사업연도소득: inc, 과세표준: base, 사업연도월수: months, 세율표: tb.이름, 산출세액: tax, 최저한세: mt.세액, 공제감면: v121 + v123, 총부담세액: netTax,
      토지등법인세: v142 - v143, 가산세: v124 + v145, 기납부: v130 + v149, 차감납부할세액: v134, 납부할세액계: v151, 분납: v154, 낼세액: v155,
      지방소득세어림: local, 농특세: agTax } };
}
