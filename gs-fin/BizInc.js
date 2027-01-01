// [2026-12-03] 사업 세액 엔진 — 종합소득세(일반 종합과세, 1단계)
//  세무사님 12-03 「권장대로, 커푸배」(기장조정_위하고_계획서_20261203 ㉠~㉸ — ㉭ 사업 엔진은 job 서버가 아닌 작은 서버) → 「계속」(B 종합소득세)
//  기준: 소득세법 시행규칙 [별지 제40호서식(1)] 제3쪽 「❹ 세액의 계산」 칸 ⑲~㊾(개정 2026.3.20.)
//  근거: 지침 업무관리자/종소_계산구조_기본흐름.md(원문 인용판) · 조견표 2부-68
//  쓰는 곳: 금융 서버 fin_biz_inc(넥스 biz_inc_calc가 finProxyCall_로 부름) · 화면 「세액계산」(build-app이 같은 파일을 화면에 넣음) — 한 벌.
//  같은 서버의 BizVat.js 도우미(bvNum_·bvFloor_·bvKibon_)를 그대로 씀.
//  넣지 않은 것: 외국인 단일세율 — 알림으로 알림. (12-05: 결손금 소급공제세액 환급(§85의2·시행령 §149의2·별지 제40호의4서식, 사업장 하나)은 넣음 — 결과 「결손금소급공제」) (12-05: 부동산매매업자 주택등매매차익 비교과세(§64)·연금소득 15% 분리 선택(§64의4)은 넣음) (12-04 넷째: 결손금·이월결손금(§45)·분리과세 주택임대(§64의2)는 넣음) (12-04: 비영업대금 25%·소득공제 종합한도·출자공동사업자 배당은 넣음)
var BIZINC_VERSION_ = '2027-01-01a'; // 2027년 귀속 — 배당가산 11%(소득세법 §17③)·출산입양 공제 삭제(§59의2③)·청년 퇴직연금 15%(§59의3①)·기본공제 소득요건 300만원(§50①) — 법률 제22151호

// 소득세법 §55① 기본세율(2023년 귀속부터) — 서식 제2쪽 세율표 누진공제액과 같은 값
var BI_RATES_ = [[14000000, 0.06, 0], [50000000, 0.15, 1260000], [88000000, 0.24, 5760000], [150000000, 0.35, 15440000],
  [300000000, 0.38, 19940000], [500000000, 0.40, 25940000], [1000000000, 0.42, 35940000], [Infinity, 0.45, 65940000]];
function biTax_(base) {
  base = Math.max(0, Math.floor(base));
  for (var k = 0; k < BI_RATES_.length; k++) if (base <= BI_RATES_[k][0]) return { 세액: Math.floor(base * Math.round(BI_RATES_[k][1] * 100) / 100 - BI_RATES_[k][2]), 율: BI_RATES_[k][1] }; // 소수 오차 없게 정수 %로 곱함
  return { 세액: 0, 율: 0 };
}
// §47① 근로소득공제(한도 2천만원·③ 총급여를 넘지 않음)
function biWageDed_(g) {
  g = Math.max(0, g); var d;
  if (g <= 5000000) d = g * 0.7; else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.4; else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
  else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05; else d = 14750000 + (g - 100000000) * 0.02;
  return Math.floor(Math.min(d, 20000000, g) + 1e-6);
}
// §47의2① 연금소득공제(한도 900만원)
function biPensionDed_(p) {
  p = Math.max(0, p); var d;
  if (p <= 3500000) d = p; else if (p <= 7000000) d = 3500000 + (p - 3500000) * 0.4; else if (p <= 14000000) d = 4900000 + (p - 7000000) * 0.2; else d = 6300000 + (p - 14000000) * 0.1;
  return Math.floor(Math.min(d, 9000000) + 1e-6);
}
// §59② 근로소득세액공제 한도
function biWageCreditCap_(g) {
  if (g <= 33000000) return 740000;
  if (g <= 70000000) return Math.max(660000, Math.floor(740000 - (g - 33000000) * 8 / 1000));
  if (g <= 120000000) return Math.max(500000, Math.floor(660000 - (g - 70000000) / 2));
  return Math.max(200000, Math.floor(500000 - (g - 120000000) / 2));
}

// [2026-12-04 ㉪] 추계 소득금액 — 소득세법 §80③ 단서 · 시행령 §143③④⑦ · 시행규칙 §67 · 국세청 경비율 고시(gs-fin/BizRate.js, 조견표 2부-74)
//  e: { 업종코드, 방법:'단순'|'기준'|''(비우면 아래로 가림), 신규:bool, 직전수입금액, 업종군:'가'|'나'|'다'(시행령 §143④2호·§208⑤2호 각 목),
//       주요경비(매입비용·사업용 자산 임차료 — 증빙분, §143③1호 가목), 인건비(§143③1호 나목) }
//  단순경비율: 수입 − 수입×단순경비율(§143③1호의2). 인적용역(940***)은 수입 4천만원까지 기본율, 넘는 부분 초과율(고시 제4조).
//  기준경비율: 수입 − (주요경비 + 인건비 + 수입×기준경비율(복식부기의무자는 ½)) — 공제 합계는 수입을 넘지 않음(§143③1호).
//   단서: 그 금액이 단순경비율 소득금액 × 배율(3.4, 간편장부대상자 2.8 — 시행규칙 §67) 이상이면 2027.12.31 속하는 과세기간까지 배율 금액으로 결정할 수 있음 → 적은 쪽.
function biPct_(x, pct, div) { return Math.floor(x * Math.round(pct * 10) / (1000 * (div || 1))); } // 경비율은 소수 한 자리 — 정수로 곱해 0.1원 오차 막음
var BI_EST_LIMIT_ = { 가: [300000000, 60000000], 나: [150000000, 36000000], 다: [75000000, 24000000] }; // [§208⑤2호(신규 사업자 기준), §143④2호(직전 수입 기준)]
function biEstimate_(rev, e, B, P, notes, warn) {
  var code = String(e.업종코드 || '').replace(/\D/g, '');
  var T = typeof BIZ_RATE_TABLES_ !== 'undefined' ? BIZ_RATE_TABLES_ : null;
  if (!T) { warn.push('경비율 표(BizRate.js)가 이 판에 없어 추계를 셈하지 못했습니다 — 총수입금액 − 필요경비로 셈했습니다.'); return null; }
  var yr = String(P.연 || ''), yrs = Object.keys(T).sort(), use = T[yr] ? yr : yrs[yrs.length - 1];
  if (use !== yr) warn.push((yr || '귀속연도 없음') + ' 경비율 고시가 표에 없어 ' + use + '년 귀속 경비율(' + T[use].고시 + ')로 잠정 셈 — 그해 고시가 나오면 다시 셉니다.');
  var r = T[use].표[code];
  if (!r) { warn.push('업종코드 ' + code + '가 ' + use + '년 귀속 경비율 고시에 없습니다 — 총수입금액 − 필요경비로 셈했습니다.'); return null; }
  var name = r[0], sRate = r[1], sOver = r[2], kRate = r[3], book = B.기장의무 === '복식부기';
  var how = /단순|기준/.test(e.방법 || '') ? (/단순/.test(e.방법) ? '단순' : '기준') : '', why = '고른 대로';
  if (!how) {
    var L = BI_EST_LIMIT_[e.업종군 || ''];
    if (!L) { how = '기준'; why = '업종군(가·나·다)이 없어 기준경비율로(단순경비율 대상인지 가리려면 업종군·직전 수입금액을 넣으십시오)'; warn.push('추계 방법을 가리지 못해 기준경비율로 셈했습니다 — 업종군(시행령 §143④2호 가·나·다)과 직전 수입금액(신규면 「신규」)을 넣으십시오.'); }
    else if (e.신규) { how = rev < L[0] ? '단순' : '기준'; why = '신규 사업자 · 수입금액 ' + rev.toLocaleString() + '원이 ' + L[0].toLocaleString() + '원 ' + (how === '단순' ? '미만' : '이상') + '(시행령 §143④1호·§208⑤2호 ' + e.업종군 + '목)'; }
    else { var prev = Math.max(0, bvNum_(e.직전수입금액)); how = prev < L[1] ? '단순' : '기준'; why = '직전 과세기간 수입금액 ' + prev.toLocaleString() + '원이 ' + L[1].toLocaleString() + '원 ' + (how === '단순' ? '미만' : '이상') + '(시행령 §143④2호 ' + e.업종군 + '목)'; if (how === '단순' && rev >= L[0]) { how = '기준'; why += ' — 그러나 이번 수입금액이 ' + L[0].toLocaleString() + '원 이상이라 기준경비율(§143④ 본문)'; } }
  }
  if (how === '단순' && sRate == null) { warn.push('업종코드 ' + code + '은 단순경비율이 고시되지 않았습니다 — 기준경비율로 셈했습니다.'); how = '기준'; }
  var simple940 = /^940/.test(code) && sOver != null;
  var sCost = simple940 ? biPct_(Math.min(rev, 40000000), sRate) + biPct_(Math.max(0, rev - 40000000), sOver) : biPct_(rev, sRate || 0);
  var sInc = rev - sCost, out = { 업종코드: code, 업종명: name, 귀속: use, 고시: T[use].고시, 단순경비율: sRate, 단순초과율: sOver, 기준경비율: kRate, 방법: how, 까닭: why };
  if (how === '단순') { out.소득금액 = sInc; out.줄 = [{ 이름: '단순경비율 필요경비' + (simple940 && rev > 40000000 ? '(4천만원까지 ' + sRate + '% · 넘는 부분 ' + sOver + '% — 고시 제4조)' : '(' + sRate + '%)'), 금액: sCost }, { 이름: '추계 소득금액(단순경비율)', 금액: sInc }]; }
  else {
    var main = Math.max(0, bvNum_(e.주요경비)), pay = Math.max(0, bvNum_(e.인건비)), kCost = biPct_(rev, kRate || 0, book ? 2 : 1);
    var ded = Math.min(rev, main + pay + kCost), kInc = rev - ded, mult = book ? 3.4 : 2.8, cap = Math.floor(sInc * mult + 1e-6); // [2026.12.17 양코 시험 사건 B3] 85,920,000 × 2.8 = 240,575,999.99…(소수 오차)로 1원 덜 나오던 것 — 작은 여유를 두고 원 미만 버림
    out.기준소득금액 = kInc; out.배율 = mult; out.배율소득금액 = sRate == null ? null : cap;
    out.소득금액 = sRate != null && kInc >= cap ? cap : kInc;
    out.줄 = [{ 이름: '주요경비(매입비용·임차료)', 금액: main }, { 이름: '인건비', 금액: pay }, { 이름: '수입금액 × 기준경비율 ' + kRate + '%' + (book ? ' × ½(복식부기의무자)' : ''), 금액: kCost }, { 이름: '기준소득금액(수입 − 공제 합계)', 금액: kInc }];
    if (sRate != null) out.줄.push({ 이름: '단순경비율 소득금액 × 배율 ' + mult + (book ? '' : '(간편장부대상자)'), 금액: cap });
    out.줄.push({ 이름: '추계 소득금액(기준경비율' + (sRate != null && kInc >= cap ? ' — 배율 금액이 적어 배율로, §143③1호 단서' : '') + ')', 금액: out.소득금액 });
    if (!main && !pay) notes.push('기준경비율 추계는 주요경비(매입비용·임차료)·인건비를 증빙대로 넣어야 맞습니다 — 비어 있어 0으로 셈했습니다(시행령 §143③1호 가·나목, 증빙 없으면 주요경비지출명세서 §143⑨).');
  }
  notes.push('추계 — 업종 ' + code + ' ' + name + ' · ' + use + '년 귀속 경비율(단순 ' + (sRate == null ? '없음' : sRate + '%') + (sOver != null ? '/초과 ' + sOver + '%' : '') + ' · 기준 ' + kRate + '%) · ' + (how === '단순' ? '단순경비율' : '기준경비율') + ' — ' + why + '.');
  notes.push('단순경비율 대상이 아닌 사업자: 의료업·수의업·약국(시행령 §147의2)·부가가치세법 시행령 §109②7호 사업·현금영수증 가맹 의무 위반 등(§143⑦) — 해당하면 「기준」으로 고르십시오. 추계 신고는 무기장 가산세(§81의5)와 복식부기의무자 무신고 가산세가 따로 붙을 수 있습니다.');
  return out;
}

// [2026-12-04] 결손금·이월결손금 공제 — 소득세법 §45(2026.7.1 시행판 원문) · 별지 제40호서식(1)(2026.3.20 개정) 제13쪽 작성방법
//  ① 「사업자가 비치ㆍ기록한 장부에 의하여 해당 과세기간의 사업소득금액을 계산할 때 발생한 결손금은 … 근로소득금액ㆍ연금소득금액ㆍ기타소득금액ㆍ이자소득금액ㆍ배당소득금액에서 순서대로 공제」
//   서식 작성방법 2: 부동산임대업 외 사업소득(주택임대업 포함) 결손금 → 「부동산임대업의 사업소득금액(주택임대업 제외)ㆍ근로ㆍ연금ㆍ기타 … 종합과세되는 이자ㆍ배당(원천징수세율 적용분 공제 불가)에서 순차로」
//  ② 부동산임대업(주택임대업 제외) 결손금은 다른 소득에서 공제하지 않음 → 이월(③2호 — 부동산임대업 소득에서만)
//  ③ 이월결손금은 「발생한 과세기간의 종료일부터 15년 이내」(서식 이월결손금명세서 작성방법 1: 2020.1.1 이후 개시 과세기간 발생분부터, 그 전은 10년) · 먼저 발생한 것부터
//   1호(작성방법 3): 부동산임대업 외 사업소득 → 부동산임대업 → 근로 → 연금 → 기타 → 종합과세 이자·배당
//  ④ 추계신고·추계결정이면 이월결손금 공제 안 함(천재지변 등 불가항력 멸실은 예외)
//  ⑤ 종합과세 이자·배당 가운데 원천징수세율 몫(2천만원)은 공제 대상 아님, 기본세율 몫은 공제 여부·금액을 납세자가 정함 — 「결손금금융공제」 false면 공제 안 함
//  ⑥ 그 해 결손금을 먼저 공제하고 이월결손금
//  넣지 않은 것: 결손금 소급공제(§85의2 — 별지 제40호의4서식 환급 신청, 지난 해 세액을 돌려받는 일)
function biLoss_(inc, S, P, est, notes, warn) {
  var n = bvNum_, a = {}, k; for (k in inc) a[k] = inc[k];
  var ded2 = {}, ded3 = {}, ded4 = 0, finUse = S.결손금금융공제 !== false && !S.결손금금융공제안함;
  var rentNew = a.임대 < 0 ? -a.임대 : 0; if (a.임대 < 0) a.임대 = 0;
  var bizNew = a.사업 < 0 ? -a.사업 : 0; if (a.사업 < 0) a.사업 = 0;
  function eat(left, keys, book) { keys.forEach(function (q) { if (left <= 0 || !(a[q] > 0)) return; if (q === '금융기본' || q === '출자공동') { if (!finUse) return; } var g = Math.min(left, a[q]); a[q] -= g; left -= g; book[q] = (book[q] || 0) + g; }); return left; }
  var bizLeft = eat(bizNew, ['임대', '근로', '연금', '기타', '금융기본', '출자공동'], ded2); // ⑥ 그 해 결손금 먼저 · 작성방법 2 차례
  // 이월결손금 — 배열 [{발생연도, 금액(남은 잔액), 부동산임대:bool}] 또는 화면 칸(이월결손금일반·이월결손금일반연도·이월결손금임대·이월결손금임대연도)
  var list = Array.isArray(S.이월결손금) ? S.이월결손금.slice() : [];
  if (!list.length) {
    if (n(S.이월결손금일반) > 0) list.push({ 발생연도: S.이월결손금일반연도, 금액: S.이월결손금일반, 부동산임대: false });
    if (n(S.이월결손금임대) > 0) list.push({ 발생연도: S.이월결손금임대연도, 금액: S.이월결손금임대, 부동산임대: true });
  }
  list = list.filter(function (x) { return n(x.금액) > 0; }).map(function (x) { var y = parseInt(String(x.발생연도 || '').replace(/\D/g, ''), 10); return { 연: y > 1900 ? y : 0, 금액: n(x.금액), 임대: !!x.부동산임대 }; });
  list.sort(function (x, y) { return (x.연 || 9999) - (y.연 || 9999); });
  var yr = parseInt(P.연, 10) || 0, carry = [], block = !!est && !S.이월결손금불가항력;
  if (block && list.length) warn.push('추계로 셈한 해 — 이월결손금은 공제하지 않습니다(§45④ 본문 — 천재지변 등으로 장부가 없어진 때만 예외: 「이월결손금 불가항력」).');
  list.forEach(function (x) {
    var life = x.연 && x.연 < 2020 ? 10 : 15, over = !!(x.연 && yr && yr > x.연 + life), got = 0;
    if (!block && !over) {
      var keys = x.임대 ? ['임대'] : ['사업', '임대', '근로', '연금', '기타', '금융기본', '출자공동'], book = {};
      var left = eat(x.금액, keys, book); got = x.금액 - left;
      if (x.임대) ded4 += got; else for (var q in book) ded3[q] = (ded3[q] || 0) + book[q];
    }
    if (over) notes.push((x.연 || '') + '년 ' + (x.임대 ? '부동산임대업' : '사업') + ' 이월결손금 ' + x.금액.toLocaleString() + '원은 공제 기간(' + life + '년, §45③·서식 작성방법) 지남 — 공제하지 않음.');
    if (!x.연) notes.push('발생연도가 없는 이월결손금 ' + x.금액.toLocaleString() + '원 — 공제 기간 안으로 보고 맨 뒤에 공제(잠정). 발생연도를 넣으십시오.');
    carry.push({ 발생연도: x.연 || '', 종류: x.임대 ? '부동산임대업(주택임대업 제외)' : '부동산임대업 외(주택임대업 포함)', 공제전잔액: x.금액, 당기공제: got, 잔액: over ? 0 : x.금액 - got, 기간지남: over });
  });
  var fin = (ded2.금융기본 || 0) + (ded3.금융기본 || 0);
  var any = bizNew || rentNew || list.length;
  if (bizNew) notes.push('그 해 사업 결손금 ' + bizNew.toLocaleString() + '원 — 부동산임대업·근로·연금·기타·종합과세 이자·배당 차례로 공제(§45①·서식 제13쪽 ②)' + (bizLeft > 0 ? ' · 남은 ' + bizLeft.toLocaleString() + '원은 다음 해로 이월(이월결손금명세서 ②)' : '') + '.');
  if (rentNew) notes.push('부동산임대업(주택임대업 제외) 결손금 ' + rentNew.toLocaleString() + '원 — 다른 소득에서 공제하지 않고 이월, 뒤 해 부동산임대업 소득에서만 공제(§45②·③2호).');
  if (fin > 0) notes.push('결손금 ' + fin.toLocaleString() + '원을 종합과세 이자·배당의 기본세율 몫에서 공제 — 공제할지·얼마를 할지는 납세자가 정함(§45⑤). 안 하려면 「결손금 금융소득 공제」를 끄십시오.');
  return { 후: a, 금융공제: fin, 명세: any ? { 당기결손: { 사업: bizNew, 부동산임대: rentNew }, 결손금공제: ded2, 이월결손금공제: ded3, 임대이월결손금공제: ded4, 이월명세: carry, 다음해이월: { 사업: bizLeft, 부동산임대: rentNew } } : null };
}

// [2026-12-05] 부동산매매업자 주택등매매차익 — 소득세법 §64(2026.7.1 시행판 원문)·시행령 §122②·별지 제40호서식(1) 제27쪽 「종합소득산출세액계산서(주택등매매업자용)」·제29쪽(금융소득자용)
//  §64① 「… 주택등매매차익 … 이 있는 자의 종합소득 산출세액은 다음 각 호의 세액 중 많은 것으로 한다. 1. 종합소득 산출세액 2. … 가. 주택등매매차익에 제104조에 따른 세율을 적용하여 산출한 세액의 합계액 나. 종합소득과세표준에서 주택등매매차익의 해당 과세기간 합계액을 공제한 금액을 과세표준으로 하고 이에 제55조에 따른 세율을 적용하여 산출한 세액」
//  시행령 §122② 주택등매매차익 = 매매가액 − 시행령 §163①~③·⑤ 필요경비 − §103 양도소득 기본공제 − §95② 장기보유 특별공제
//  서식 작성방법 4·5·6: ③(주택등매매차익 외) 과세표준 = 종합소득과세표준 − ④ 「소득금액」(장기보유특별공제 뒤·기본공제 전) · ⑤~⑫ 세율별로 나눠 셈(누진·누진+10%·+20%·+30%·40%·50%·60%·70%) · 미등기는 기본공제 없음 · 8. 큰 금액
//  제29쪽: 금융소득 종합과세와 함께면 §62 각 갈래의 「그 밖 소득」 과세표준에 같은 비교를 함(「주택등매매차익 외의 과세표준」·「주택등매매차익세액」 줄)
//  S.주택등매매차익 = [{ 세율:'누진'|'누진10'|'누진20'|'누진30'|'40'|'50'|'60'|'70', 매매가액, 필요경비, 장기보유특별공제, 소득금액(직접 넣으면 이것), 기본공제(직접 넣으면 이것), 미등기:bool }] — 양도한 차례로
var BI_DEAL_RATES_ = { '누진': 0, '누진10': 10, '누진20': 20, '누진30': 30, '40': -40, '50': -50, '60': -60, '70': -70 };
function biDeal_(list, notes, warn) {
  var n = bvNum_; if (list && !Array.isArray(list) && typeof list === 'object') list = Object.keys(list).sort(function (x, y) { return Number(x) - Number(y); }).map(function (k) { return list[k]; }); // 화면 칸은 { 1:{…}, 2:{…} }
  list = (Array.isArray(list) ? list : []).filter(function (r) { return r && (n(r.매매가액) || n(r.소득금액)); });
  if (!list.length) return null;
  var left = 2500000, cols = {}, rows = [];
  list.forEach(function (r, k) {
    var key = String(r.세율 == null || r.세율 === '' ? '누진' : r.세율).replace(/\s|%|퍼센트/g, '').replace(/^누진\+?/, '누진'); if (key === '누진0') key = '누진';
    if (!(key in BI_DEAL_RATES_)) { warn.push('주택등매매차익 ' + (k + 1) + '번째 줄 세율 「' + r.세율 + '」을 몰라 누진으로 셈 — 누진·누진10·누진20·누진30·40·50·60·70 가운데 고르십시오.'); key = '누진'; }
    var amt = (r.소득금액 != null && r.소득금액 !== '') ? n(r.소득금액) : n(r.매매가액) - n(r.필요경비) - Math.max(0, n(r.장기보유특별공제));
    var ded;
    if (r.기본공제 != null && r.기본공제 !== '') ded = Math.max(0, Math.min(n(r.기본공제), Math.max(0, amt)));
    else ded = (r.미등기 || amt <= 0) ? 0 : Math.min(left, amt);
    left = Math.max(0, left - ded);
    if (!cols[key]) cols[key] = { 세율: key, 소득금액: 0, 기본공제: 0, 과세표준: 0, 산출세액: 0, 건수: 0 };
    cols[key].소득금액 += amt; cols[key].기본공제 += ded; cols[key].건수++;
    rows.push({ 차례: k + 1, 세율: key, 소득금액: amt, 기본공제: ded, 미등기: !!r.미등기 });
  });
  var sumAmt = 0, sumTax = 0, out = [];
  Object.keys(BI_DEAL_RATES_).forEach(function (key) {
    var c = cols[key]; if (!c) return;
    c.과세표준 = Math.max(0, c.소득금액 - c.기본공제);
    var r = BI_DEAL_RATES_[key];
    c.산출세액 = r >= 0 ? biTax_(c.과세표준).세액 + Math.floor(c.과세표준 * r / 100) : Math.floor(c.과세표준 * -r / 100);
    sumAmt += Math.max(0, c.소득금액); sumTax += c.산출세액; out.push(c);
  });
  notes.push('주택등매매차익(부동산매매업자 §64) — 세율별 ' + out.map(function (c) { return c.세율 + ' 과세표준 ' + c.과세표준.toLocaleString() + ' → ' + c.산출세액.toLocaleString(); }).join(' · ') + '원 · 기본공제(§103 연 250만원, 미등기 없음)는 넣은 차례대로.');
  notes.push('한 자산에 §104 세율이 둘 이상 맞으면(예: 중과 주택을 2년 안에 판 경우 §104⑦ 후단) 큰 세액이 나오는 세율 칸 하나로 넣으십시오 — 계산기는 고르신 칸대로만 셈.');
  return { 차익: sumAmt, 세액: sumTax, 칸: out, 줄: rows };
}

// [2026-12-05] 중소기업 결손금 소급공제세액 환급 — 소득세법 §85의2(2026.7.1 시행판 원문)·시행령 §149의2②·별지 제40호의4서식 작성방법 4~9(사업장 하나)
//  §85의2① 「… 해당 과세기간의 이월결손금(부동산임대업에서 발생한 이월결손금은 제외한다 …)이 발생한 경우에는 직전 과세기간의 그 중소기업의 사업소득에 부과된 종합소득 결정세액을 한도로 하여 … 환급신청할 수 있다.」
//  시행령 §149의2② 1. 직전 과세기간의 당해 중소기업에 대한 종합소득산출세액 − 2. (직전 종합소득과세표준 − 소급공제 받으려는 이월결손금(직전 과세표준 한도)) × 직전 과세기간 세율로 계산한 해당 중소기업 종합소득산출세액
//  서식 작성방법 4·5 사업장 몫 = 직전 산출(결정)세액 × 사업장 소득금액 ÷ 직전 종합소득금액 · 6 소급공제 후 = (직전 과세표준 − 소급공제 결손금) × 직전 세율 × (사업장 소득금액 − 소급공제 결손금) ÷ 직전 종합소득금액 · 7 환급대상 = MIN(4 − 6, 5) · 9 − 기환급세액
//  S.소급공제 = { 중소기업:bool, 직전: { 연도(비우면 그 해 − 1), 종합소득금액, 과세표준, 산출세액, 결정세액, 사업소득금액(그 중소기업 사업장) }, 금액(소급공제 받을 결손금 — 비우면 환급이 가장 큰 가장 적은 금액), 기환급세액 }
var BI_RATES_2122_ = [[12000000, 0.06, 0], [46000000, 0.15, 1080000], [88000000, 0.24, 5220000], [150000000, 0.35, 14900000], [300000000, 0.38, 19400000], [500000000, 0.40, 25400000], [1000000000, 0.42, 35400000], [Infinity, 0.45, 65400000]]; // 2021~2022년 귀속 §55①(원천세 엔진 BW_RATES_2122_와 같은 원문)
var BI_RATES_1820_ = [[12000000, 0.06, 0], [46000000, 0.15, 1080000], [88000000, 0.24, 5220000], [150000000, 0.35, 14900000], [300000000, 0.38, 19400000], [500000000, 0.40, 25400000], [Infinity, 0.42, 35400000]]; // 2018~2020년 귀속
function biTaxYr_(base, y) {
  if (!y || y >= 2023) return biTax_(base).세액;
  var T = y >= 2021 ? BI_RATES_2122_ : y >= 2018 ? BI_RATES_1820_ : null; if (!T) return null;
  base = Math.max(0, Math.floor(base));
  for (var k = 0; k < T.length; k++) if (base <= T[k][0]) return Math.floor(base * Math.round(T[k][1] * 100) / 100 - T[k][2]);
  return 0;
}
function biCarryback_(C, L, P, notes, warn) {
  var n = bvNum_; if (!C || typeof C !== 'object') return null;
  var Q = C.직전 || {}, loss = L && L.다음해이월 ? n(L.다음해이월.사업) : 0;
  if (!(n(Q.과세표준) > 0 || n(Q.산출세액) > 0)) return null;
  if (!(loss > 0)) { notes.push('결손금 소급공제: 그 해 사업(부동산임대업 외) 이월결손금이 없어 환급할 것이 없습니다(§85의2①).'); return { 대상: false, 까닭: '그 해 이월결손금 없음' }; }
  if (!C.중소기업) { warn.push('결손금 소급공제는 조세특례제한법 §6①의 중소기업만 — 「중소기업」을 켜야 셈합니다(§85의2①).'); return { 대상: false, 까닭: '중소기업 아님' }; }
  var y = n(Q.연도) || (n(P.연) ? n(P.연) - 1 : 0), inc = n(Q.종합소득금액), base = n(Q.과세표준), calc = n(Q.산출세액), det = n(Q.결정세액), biz = n(Q.사업소득금액);
  if (!(inc > 0) || !(biz > 0)) { warn.push('결손금 소급공제: 직전 과세기간 종합소득금액·그 사업장 소득금액을 넣어야 셈합니다(서식 제40호의4 작성방법 3).'); return { 대상: false, 까닭: '직전 자료 모자람' }; }
  if (biTaxYr_(1, y) == null) { warn.push('결손금 소급공제: 직전 과세기간 ' + y + '년 세율표가 계산기에 없어(2018년 귀속부터) 셈하지 못했습니다.'); return { 대상: false, 까닭: '직전 세율표 없음' }; }
  var share = Math.min(1, biz / inc), cA = Math.floor(calc * share), cB = Math.floor(det * share); // 작성방법 4·5
  var maxAmt = Math.min(loss, base, biz);
  function after(a) { return Math.floor(biTaxYr_(Math.max(0, base - a), y) * Math.max(0, biz - a) / inc); } // 작성방법 6
  function refund(a) { return Math.min(Math.max(0, cA - after(a)), cB); } // 7
  var amt;
  if (C.금액 != null && C.금액 !== '') amt = Math.max(0, Math.min(n(C.금액), maxAmt));
  else if (cA - after(maxAmt) <= cB) amt = maxAmt; // 한도에 안 닿으면 결손금 모두(1원마다 환급이 늘어남)
  else { var top = refund(maxAmt), lo = 0, hi = maxAmt; /* 한도에 닿으면 한도를 채우는 가장 적은 금액 — 나머지는 이월 */ while (lo < hi) { var mid = Math.floor((lo + hi) / 2); if (refund(mid) >= top) hi = mid; else lo = mid + 1; } amt = lo; }
  var got = refund(amt), pre = Math.max(0, n(C.기환급세액)), ask = Math.max(0, got - pre);
  var out = { 대상: true, 직전연도: y, 사업장소득금액: biz, 직전종합소득금액: inc, 직전과세표준: base, 사업장산출세액: cA, 사업장결정세액: cB, 소급공제결손금: amt, 소급공제후산출세액: after(amt), 소급공제가능액: Math.max(0, cA - after(amt)), 한도: cB, 환급대상세액: got, 기환급세액: pre, 환급신청세액: ask, 남는이월결손금: loss - amt };
  var alt = Math.floor(biTaxYr_(Math.max(0, base - amt), y) * Math.max(0, biz - amt) / Math.max(1, inc - amt)), altGot = Math.min(Math.max(0, cA - alt), cB);
  out.다른안분 = { 소급공제후산출세액: alt, 환급대상세액: altGot }; // 참고 — 분모는 서식 작성방법 6대로(법령은 안분 방법을 정하지 않아 서식이 기준)
  notes.push('결손금 소급공제(§85의2 — 별지 제40호의4서식): 그 해 사업 이월결손금 ' + loss.toLocaleString() + '원 가운데 ' + amt.toLocaleString() + '원을 ' + y + '년으로 소급 — 사업장 산출세액 ' + cA.toLocaleString() + ' − 소급공제 후 ' + out.소급공제후산출세액.toLocaleString() + ' = ' + out.소급공제가능액.toLocaleString() + '원, 한도(사업장 결정세액) ' + cB.toLocaleString() + '원 → 환급신청세액 ' + ask.toLocaleString() + '원' + (pre ? '(기환급 ' + pre.toLocaleString() + '원 뺌)' : '') + ' · 남는 ' + out.남는이월결손금.toLocaleString() + '원은 다음 해로 이월(소급공제한 결손금은 공제받은 것으로 봄 — §85의2① 뒤 문장).');
  if (altGot !== got) notes.push('소급공제 후 사업장 산출세액의 안분 분모는 서식 제40호의4 작성방법 6대로 「직전과세기간의 종합소득금액」(소급공제 전) — 시행령 §149의2②2호는 안분 방법을 정하지 않아 서식이 기준. 분모를 소급공제 뒤 금액으로 하면 ' + alt.toLocaleString() + '원·환급대상 ' + altGot.toLocaleString() + '원(참고).');
  notes.push('결손금 소급공제는 그 해와 직전 해를 모두 신고기한 안에 신고했을 때만(§85의2④), 확정신고기한까지 결손금소급공제세액환급신청서로(②·시행령 §149의2③) — 이 종합소득세 신고서의 낼 세액과는 따로 돌려받음.');
  return out;
}

// i: {
//   기간: { 연:2026, 법정신고기한:'2027-05-31', 신고일:'' },
//   사업자: { 기장의무:'복식부기'|'간편장부'|'비사업자', 복식기장:bool(간편장부대상자가 복식부기로 신고 — 기장세액공제), 소규모:bool(신규·직전 수입 4,800만원 미만 — 무기장 가산세 제외), 성실신고대상:bool, 성실사업자:bool },
//   소득: { 이자, 비영업대금(이자 가운데 §16①11호 비영업대금의 이익 — §129①1호나목 25%, 온라인투자연계금융업자를 통한 것은 같은 목 단서 14%라 넣지 않음), 배당일반, 배당Gross(법인세 과세된 배당 — §17③ 단서), 출자공동배당(§17①8호 — 늘 종합과세 §14③6호 괄호, Gross-up 없음, 이자소득등 아님 §62), 금융원천징수:true(기본),
//           사업: { 총수입금액, 필요경비, 소득금액(직접 넣으면 이것), 무기장소득금액 }, 근로: { 총급여 }, 연금: { 총연금액 }, 기타: { 소득금액 } },
//   공제: { 배우자:bool, 부양가족:수, 경로:수, 장애인:수, 부녀자:bool, 한부모:bool, 연금보험료, 특별소득공제, 조특소득공제, 종합한도대상(특별·조특 가운데 조특법 §132의2① 각 호 공제 합계) },
//   세액공제: { 외국납부, 자녀:수, 출산첫째:수, 출산둘째:수, 출산셋째이상:수, 연금저축, 퇴직연금, 청년:bool(2027년~ 퇴직연금 15%), 특별세액공제(넣으면 표준세액공제 안 함), 성실신고확인비용, 기장세액공제신청:bool },
//   감면: { 세액감면, 농특대상감면 },
//   가산세: { 국기: bvKibon_ 입력(신고:'무신고'|'과소', 부정, 기준세액(비우면 이 신고의 결정세액), 감면:'수정'|'기한후', 법정신고기한, 신고일, 미납세액, 법정납부기한, 납부일),
//            무기장:bool, 성실신고확인서미제출:bool },
//   기납부: { 중간예납, 원천징수, 수시부과, 예정신고(토지등 매매차익 예정신고납부·예정고지세액 — 서식 제21쪽 ②·③) }
// }
function biIncCore_(i, sep, sepP) {
  i = i || {}; var n = bvNum_, fl = function (x) { return bvFloor_(x >= 0 ? x + 1e-6 : x - 1e-6); }; // 0.35×… 같은 소수 오차로 1원 덜 나오지 않게
  var P = i.기간 || {}, B = i.사업자 || {}, S = i.소득 || {}, D = i.공제 || {}, T = i.세액공제 || {}, R = i.감면 || {}, A = i.가산세 || {}, K = i.기납부 || {};
  var c = {}, notes = [], warn = [], rows = [];
  function put(k, v, name, basis) { c[k] = fl(v); rows.push({ 칸: k, 이름: name, 금액: fl(v), 근거: basis || '' }); return fl(v); }

  // ── 소득금액
  var biz = S.사업 || {}, bizAmt, est = null;
  if (biz.소득금액 != null && biz.소득금액 !== '') bizAmt = n(biz.소득금액);
  else if (biz.추계 && String(biz.추계.업종코드 || '').trim()) { est = biEstimate_(n(biz.총수입금액), biz.추계, B, P, notes, warn); bizAmt = est ? est.소득금액 : n(biz.총수입금액) - n(biz.필요경비); }
  else bizAmt = n(biz.총수입금액) - n(biz.필요경비);
  bizAmt += n(S.주택임대종합); // §64의2① 1호 — 분리과세를 고르지 않은 주택임대 사업소득(주택임대업은 「부동산임대업 외」 쪽, 서식 제13쪽 작성방법 1.마)
  // 부동산임대업(주택임대업 제외 — 서식 소득구분 30·31) — §45② 결손금은 다른 소득에서 공제하지 않음
  var rent = S.부동산임대 || {}, rentAmt = 0;
  if (rent.소득금액 != null && rent.소득금액 !== '') rentAmt = n(rent.소득금액); else rentAmt = n(rent.총수입금액) - n(rent.필요경비);
  var gross = n((S.근로 || {}).총급여), wageDed = gross > 0 ? biWageDed_(gross) : 0, wageAmt = Math.max(0, gross - wageDed);
  var pen = n((S.연금 || {}).총연금액), penDed = pen > 0 ? biPensionDed_(pen) : 0, penAmt = Math.max(0, pen - penDed);
  var etcAmt = Math.max(0, n((S.기타 || {}).소득금액));
  // 금융소득 — §14③6호(2천만원)·§17③(Gross-up 10%, 2027년 귀속부터 11%)·시행령 §116의2(이자 → 일반배당 → Gross-up 배당 차례)
  var intr = Math.max(0, n(S.이자)), divN = Math.max(0, n(S.배당일반)), divG = Math.max(0, n(S.배당Gross));
  var fin = intr + divN + divG, TH = 20000000, finIn = false, grossUp = 0, finAmt = 0;
  var withheld = S.금융원천징수 !== false;
  if (fin > TH || (fin > 0 && !withheld)) {
    finIn = true;
    var room = TH, rest;
    rest = Math.max(0, intr - room); room = Math.max(0, room - intr);
    rest = Math.max(0, divN - room); room = Math.max(0, room - divN);
    var gOver = Math.max(0, divG - room); // 2천만원을 넘는 쪽에 남은 Gross-up 배당
    grossUp = fl(gOver * (n(P.연) >= 2027 ? 11 : 10) / 100);
    finAmt = fin + grossUp;
    if (!withheld) notes.push('원천징수되지 않은 이자·배당 — §62 2호 가목 단서 2)·3): 비영업대금의 이익은 §129①1호나목(25%), 그 밖은 같은 호 라목(14%) — 「비영업대금」 칸 금액을 25%로 셈');
  } else if (fin > 0) notes.push('이자·배당 ' + fin.toLocaleString() + '원은 2천만원 이하·원천징수라 종합과세하지 않음(§14③6호) — 원천징수로 끝.');
  // §17①8호 출자공동사업자 배당 — §14③6호 괄호 「제17조제1항제8호에 따른 배당소득은 제외한다」(2천만원 이하여도 종합과세) · §17③ Gross-up 대상(1~4호·5호 일부) 아님
  var cj = Math.max(0, n(S.출자공동배당));
  // ── 결손금·이월결손금 공제 — §45 · 서식 제13쪽 「종합소득금액 및 결손금ㆍ이월결손금공제명세서」·「이월결손금명세서」 작성방법
  var ls = biLoss_({ 사업: bizAmt, 임대: rentAmt, 근로: wageAmt, 연금: penAmt, 기타: etcAmt, 금융기본: finIn ? Math.max(0, finAmt - TH) : 0, 출자공동: cj }, S, P, est, notes, warn);
  bizAmt = ls.후.사업; rentAmt = ls.후.임대; wageAmt = ls.후.근로; penAmt = ls.후.연금; etcAmt = ls.후.기타; cj = ls.후.출자공동;
  finAmt -= ls.금융공제;
  var total = bizAmt + rentAmt + wageAmt + penAmt + etcAmt + finAmt + cj;
  var bizAll = bizAmt + rentAmt; // 사업소득금액(부동산임대업 포함) — 기장세액공제·무기장·성실신고 비율
  if (ls.명세) { var L = ls.명세, sm = function (o) { var t = 0; for (var q in o) t += o[q]; return t; }, d2 = sm(L.결손금공제), d3 = sm(L.이월결손금공제);
    rows.push({ 칸: '결손', 이름: '결손금 공제(서식 제13쪽) — ② 그 해 사업 결손금 ' + d2 + ' · ③ 이월결손금(부동산임대업 외) ' + d3 + ' · ④ 이월결손금(부동산임대업) ' + L.임대이월결손금공제 + ' · 그 해 생겨 다음 해로 넘어가는 결손: 사업 ' + L.다음해이월.사업 + ' · 부동산임대 ' + L.다음해이월.부동산임대, 금액: d2 + d3 + L.임대이월결손금공제, 근거: '소득세법 §45' }); }
  rows.push({ 칸: '소득', 이름: '소득금액 — 금융 ' + finAmt + ' · 사업 ' + bizAmt + (rentAmt || rent.총수입금액 || rent.소득금액 ? ' · 부동산임대(주택 외) ' + rentAmt : '') + ' · 근로 ' + wageAmt + '(총급여 ' + gross + ' − 공제 ' + wageDed + ') · 연금 ' + penAmt + '(총연금 ' + pen + ' − 공제 ' + penDed + ') · 기타 ' + etcAmt + (cj ? ' · 출자공동사업자 배당 ' + cj : ''), 금액: total, 근거: '§14·§17③·§47·§47의2' });
  put('⑲', total, '종합소득금액', '소득세법 §14②');

  // ── 소득공제 ⑳
  if (n(P.연) >= 2027 && (D.배우자 || n(D.부양가족) > 0)) notes.push('2027년 귀속 — 배우자·부양가족은 연 소득금액 300만원(근로소득만 있으면 총급여 750만원)까지 기본공제(소득세법 §50①2·3호, 2026년까지는 100만원·500만원).');
  var people = 1 + (D.배우자 ? 1 : 0) + Math.max(0, n(D.부양가족));
  var basic = people * 1500000;
  var add = Math.max(0, n(D.경로)) * 1000000 + Math.max(0, n(D.장애인)) * 2000000;
  if (D.한부모) add += 1000000; else if (D.부녀자) { if (total <= 30000000) add += 500000; else notes.push('부녀자공제는 종합소득금액 3천만원 이하만(§51①3호) — 빼었습니다.'); }
  var human = Math.min(basic + add, total);
  var others = Math.max(0, n(D.특별소득공제)) + Math.max(0, n(D.조특소득공제));
  // 조특법 §132의2① 「… 공제금액 및 필요경비의 합계액이 2천500만원을 초과하는 경우에는 그 초과하는 금액은 없는 것으로 한다」 — 대상: 2호 §52 특별소득공제(보험료 빼고)·3호 §16①(3·4·6호 출자·투자 빼고)·4호 §86의3 공제부금·5호 §87② 청약저축·6호 §88의4① 우리사주 출자·7호 §91의16 장기집합투자증권저축·7의2호 §91의28②·9호 §126의2 신용카드 등
  var lim = Math.min(Math.max(0, n(D.종합한도대상)), others);
  if (lim > 25000000) { others -= lim - 25000000; notes.push('소득공제 종합한도 — 대상 공제 ' + lim.toLocaleString() + '원 가운데 2천500만원을 넘는 ' + (lim - 25000000).toLocaleString() + '원은 없는 것(조특법 §132의2①)'); }
  var penIns = Math.max(0, n(D.연금보험료));
  var over = Math.max(0, human + penIns + others - total);
  var penInsOk = Math.max(0, penIns - over); // §51의3③
  var ded = Math.min(total, human + penInsOk + others);
  rows.push({ 칸: '공제', 이름: '인적공제 ' + human + '(기본 ' + people + '명 ' + basic + ' + 추가 ' + add + ') · 연금보험료 ' + penInsOk + ' · 특별·조특 ' + others, 금액: ded, 근거: '§50·§51·§51의3' });
  put('⑳', ded, '소득공제', '소득세법 §50~§52·조세특례제한법');
  var base = put('㉑', Math.max(0, total - ded), '과세표준(⑲−⑳)', '§14②');

  // ── 산출세액 ㉓ — §55①, 금융소득 종합과세면 §62 비교 · 부동산매매업자 주택등매매차익이면 §64 비교(서식 제27쪽·제29쪽 — §62 각 갈래의 그 밖 소득 과세표준에도)
  var calc, rateShow, form2 = 0, finWithheld = 0;
  var deal = biDeal_(S.주택등매매차익, notes, warn), dealHit = 0;
  if (deal && deal.차익 > bizAmt) warn.push('주택등매매차익 ' + deal.차익.toLocaleString() + '원이 사업소득금액 ' + bizAmt.toLocaleString() + '원보다 큼 — 차익은 부동산매매업 사업소득금액 안에 들어 있어야 합니다(서식 제27쪽 ①·④).');
  function T55(B) { var a = biTax_(B).세액; if (!deal) return a; var b = biTax_(Math.max(0, B - deal.차익)).세액 + deal.세액; if (b > a) { dealHit = Math.max(dealHit, b - a); return b; } return a; }
  if (finIn) {
    var t1 = T55(Math.max(0, base - TH)) + fl(TH * 0.14);              // §62 1호
    // §62 2호 가목 「이자소득등에 대하여 제129조제1항제1호 및 제2호의 세율」 — 비영업대금의 이익은 §129①1호나목 100분의 25, 그 밖 이자·배당은 라목·2호나목 100분의 14
    var npl = Math.min(Math.max(0, n(S.비영업대금)), intr);
    var t2b = T55(Math.max(0, base - finAmt)), cmp = cj ? fl(cj * 0.14) + T55(Math.max(0, base - finAmt - cj)) : 0;
    if (cmp > t2b) t2b = cmp; // §62 2호 나목 단서 — 종합소득 비교세액
    var t2 = fl(npl * 0.25) + fl((fin - npl) * 0.14) + t2b; // §62 2호(가: 25%·14% / 나: 그 밖 소득)
    calc = Math.max(t1, t2); form2 = t2; rateShow = biTax_(base).율;
    finWithheld = fin; // 원천징수세율 적용 이자·배당(§119의3②) — Gross-up 전 금액으로 셈
    rows.push({ 칸: '§62', 이름: '금융소득 비교과세 — 1호 ' + t1 + ' / 2호 ' + t2 + (npl ? '(비영업대금 ' + npl + ' × 25%)' : '') + (cmp ? '(출자공동사업자 배당 비교세액 ' + cmp + ')' : '') + ' → 큰 쪽', 금액: calc, 근거: '소득세법 §62·§129①1호나목(25%)·라목(14%)' });
  } else if (cj) {
    // 이자소득등이 종합과세기준금액 이하(또는 없음) — §62 각 호 외의 부분 「… 초과하지 아니하는 경우에는 제2호의 금액으로 한다」: 가목 0 + 나목(단서 — 출자공동사업자 배당 × §129①1호라목 14% + 나머지 소득 산출세액과 큰 쪽)
    var tn = biTax_(base), tc = fl(cj * 0.14) + T55(Math.max(0, base - cj));
    calc = Math.max(T55(base), tc); rateShow = tn.율;
    rows.push({ 칸: '§62', 이름: '출자공동사업자 배당 비교세액 — 종합 ' + tn.세액 + ' / 비교(' + cj + ' × 14% + 나머지) ' + tc + ' → 큰 쪽', 금액: calc, 근거: '소득세법 §62 2호 나목 단서·§129①1호라목' });
  } else { var t = biTax_(base); calc = T55(base); rateShow = t.율; }
  if (deal) rows.push({ 칸: '§64', 이름: '부동산매매업자 비교산출세액 — ② 주택등매매차익 외 과세표준 ' + Math.max(0, base - deal.차익) + '(과세표준 − 차익 ' + deal.차익 + ') 기본세율 + 주택등매매차익 세액 ' + deal.세액 + (dealHit ? ' → ①보다 커서 이쪽(+' + dealHit + ')' : ' → ① 종합소득 산출세액이 크거나 같아 ①'), 금액: calc, 근거: '소득세법 §64①·시행령 §122②·서식 제27쪽' + (finIn || cj ? '·제29쪽' : '') });
  put('㉒', Math.round(rateShow * 100), '세율(%) — 과세표준이 속한 구간', '§55①');
  var tax = put('㉓', calc, '산출세액', '§55①' + (finIn ? '·§62' : '') + (deal ? '·§64' : ''));

  // ── 세액공제 ㉕ — §15 2호 차례: 배당 → 기장·외국납부·근로·자녀·연금계좌·특별(표준)·성실신고 → 감면
  var credit = [], left = tax;
  function take(name, want, cap, basis) {
    want = Math.max(0, fl(want)); var lim = cap == null ? left : Math.min(left, Math.max(0, cap)); var got = Math.min(want, lim);
    if (got < want && tax > 0) notes.push(name + ' ' + want.toLocaleString() + '원 중 ' + got.toLocaleString() + '원만 — 한도·남은 세액(' + basis + ').');
    left -= got; credit.push({ 이름: name, 금액: got, 근거: basis }); return got;
  }
  if (grossUp > 0) take('배당세액공제', grossUp, Math.max(0, tax - form2), '§56·§15 2호 후단');
  if (T.기장세액공제신청 || (B.기장의무 === '간편장부' && B.복식기장)) {
    if (B.기장의무 === '간편장부' && B.복식기장) take('기장세액공제', Math.min(1000000, total > 0 ? tax * bizAll / total * 0.2 : 0), null, '§56의2①');
    else warn.push('기장세액공제는 간편장부대상자가 복식부기로 기장·신고한 때만(§56의2①) — 거래처 기장의무를 확인하세요.');
  }
  var fx = Math.max(0, n(T.외국납부)); if (fx > 0) take('외국납부세액공제', fx, null, '§57① — 한도는 국외원천소득 비율로 따로 확인');
  if (gross > 0) {
    var wageTax = total > 0 ? fl(tax * wageAmt / total) : 0; // 시행령 §119의3①과 같은 비율
    var wc = wageTax <= 1300000 ? wageTax * 0.55 : 715000 + (wageTax - 1300000) * 0.3;
    take('근로소득세액공제', Math.min(fl(wc), biWageCreditCap_(gross)), null, '§59①·②');
  }
  // §61② 공제기준산출세액 — 원천징수세율 적용 이자·배당 몫을 뺀 산출세액
  var baseFor61 = total > 0 ? tax - fl(tax * finWithheld / total) : tax;
  var used61 = 0;
  function take61(name, want, basis) { var cap = Math.max(0, baseFor61 - used61); var got = take(name, want, cap, basis + '·§61②'); used61 += got; return got; }
  var kids = Math.max(0, n(T.자녀)), kc = kids <= 0 ? 0 : kids === 1 ? 250000 : kids === 2 ? 550000 : 550000 + (kids - 2) * 400000;
  if (n(P.연) >= 2027) { if (n(T.출산첫째) + n(T.출산둘째) + n(T.출산셋째이상) > 0) notes.push('출산·입양 세액공제는 2027.1.1 이후 출산·입양분부터 없어져 빼었습니다(소득세법 §59의2③ 삭제, 법률 제22151호 부칙 §21).'); }
  else kc += Math.max(0, n(T.출산첫째)) * 300000 + Math.max(0, n(T.출산둘째)) * 500000 + Math.max(0, n(T.출산셋째이상)) * 700000;
  if (kc > 0) take61('자녀세액공제', kc, '§59의2');
  var pa = Math.min(Math.max(0, n(T.연금저축)), 6000000), pr = Math.max(0, n(T.퇴직연금));
  var pAmt = Math.min(pa + pr, 9000000);
  if (pAmt > 0) { var prate = (gross > 0 && total === wageAmt) ? (gross <= 55000000 ? 0.15 : 0.12) : (total <= 45000000 ? 0.15 : 0.12); var yPr = n(P.연) >= 2027 && T.청년 ? Math.min(pr, pAmt - pa) : 0; // 청년의 퇴직연금계좌 납입액 15%(2027.1.1 이후 납입)
    take61('연금계좌세액공제', (pAmt - yPr) * prate + yPr * 0.15, '§59의3①(' + Math.round(prate * 100) + '%' + (yPr && prate < 0.15 ? ' · 청년 퇴직연금 15%' : '') + ')'); }
  var sp = Math.max(0, n(T.특별세액공제));
  if (sp > 0) take61('특별세액공제', sp, '§59의4①~④(넣은 금액)');
  else { var std = gross > 0 ? 130000 : (B.성실사업자 ? 120000 : 70000); take61('표준세액공제', std, '§59의4⑨'); }
  var sv = Math.max(0, n(T.성실신고확인비용));
  if (sv > 0) take('성실신고 확인비용 세액공제', Math.min(sv * 0.6, 1200000, total > 0 ? tax * bizAll / total : 0), null, '조세특례제한법 §126의6①(사업소득에 대한 세액만)');
  var creditSum = credit.reduce(function (s, x) { return s + x.금액; }, 0);
  // ── 세액감면 ㉔ — §15 2호 끝·§61③
  var redu = Math.min(Math.max(0, n(R.세액감면)), left); left -= redu;
  if (n(R.세액감면) > redu) notes.push('세액감면 ' + n(R.세액감면).toLocaleString() + '원 중 ' + redu.toLocaleString() + '원만(산출세액 한도 §61③).');
  put('㉔', redu, '세액감면', '§59의5·조세특례제한법');
  put('㉕', creditSum, '세액공제', credit.map(function (x) { return x.이름 + ' ' + x.금액; }).join(' · ') || '없음');
  var det = put('㉖', Math.max(0, tax - redu - creditSum), '결정세액 — 종합과세(㉓−㉔−㉕)', '§15 2호');
  var sepDet = (sep ? sep.결정세액 : 0) + (sepP ? sepP.결정세액 : 0), sepTxt = [];
  if (sep) sepTxt.push('주택임대 ' + sep.소득금액 + ' × 14% − 감면 ' + sep.세액감면);
  if (sepP) sepTxt.push('연금소득 ' + sepP.소득금액 + ' × 15%');
  put('㉗', sepDet, '결정세액 — 분리과세' + (sepTxt.length ? '(분리과세 소득 결정세액 계산서 ⑧ — ' + sepTxt.join(' · ') + ')' : ''), [sep ? '소득세법 §64의2①2호가목' : '', sepP ? '§64의4 2호가목' : ''].filter(Boolean).join('·'));
  var detAll = put('㉘', det + sepDet, '결정세액 합계(㉖+㉗)', '');

  // ── 가산세 ㉙
  var addRows = [], addSum = 0;
  var kb = A.국기 || {};
  var kibonIn = {}; for (var q in kb) kibonIn[q] = kb[q];
  if (kibonIn.기준세액 == null || kibonIn.기준세액 === '') kibonIn.기준세액 = detAll;
  var kres = bvKibon_(kibonIn);
  var gen = 0, genRow = null;
  kres.줄.forEach(function (r) { if (/무신고|과소/.test(r.이름)) { gen += r.금액; genRow = r; } else { addRows.push({ 이름: r.이름, 금액: r.금액, 근거: r.근거 }); addSum += r.금액; } });
  var sales = Math.max(0, n(biz.총수입금액));
  if (genRow && kibonIn.신고 === '무신고' && B.기장의무 === '복식부기' && sales > 0) { // 국세기본법 §47의2②1호
    var alt = fl(sales * (kibonIn.부정 ? 14 : 7) / 10000);
    if (alt > genRow.가산세) { var cut2 = fl(alt * (genRow.감면율 || 0)); gen = alt - cut2; genRow = { 이름: '무신고(복식부기의무자 수입금액 ' + (kibonIn.부정 ? '14' : '7') + '/10,000)', 금액: gen, 근거: '국세기본법 §47의2②1호' + (cut2 ? '·§48②' : '') }; }
  }
  var noBook = 0;
  if (A.무기장 && !B.소규모 && B.기장의무 !== '비사업자') {
    var nb = biz.무기장소득금액 != null && biz.무기장소득금액 !== '' ? n(biz.무기장소득금액) : bizAll;
    var ratio = total > 0 ? Math.min(1, Math.max(0, nb / total)) : 0;
    noBook = fl(tax * ratio * 0.2);
  } else if (A.무기장 && B.소규모) notes.push('소규모사업자(신규·직전 수입금액 4,800만원 미만)는 무기장 가산세 제외(§81의5 본문 괄호·서식 제1쪽 안내).');
  if (genRow && /무신고/.test(genRow.이름) && noBook > 0) { // 국세기본법 §47의2⑥ — 큰 것만
    if (noBook > gen) { notes.push('무신고가산세 ' + gen + '원과 무기장 가산세 ' + noBook + '원이 겹쳐 큰 무기장만(국세기본법 §47의2⑥).'); genRow = null; gen = 0; }
    else { notes.push('무신고가산세와 무기장 가산세가 겹쳐 큰 무신고만(국세기본법 §47의2⑥).'); noBook = 0; }
  }
  if (genRow) { addRows.unshift({ 이름: genRow.이름, 금액: gen, 근거: genRow.근거 }); addSum += gen; }
  if (noBook > 0) { addRows.push({ 이름: '장부의 기록·보관 불성실(무기장)', 금액: noBook, 근거: '소득세법 §81의5' }); addSum += noBook; }
  if (A.성실신고확인서미제출 && B.성실신고대상) {
    var s1 = total > 0 ? fl(tax * Math.min(1, bizAll / total) * 0.05) : 0, s2 = fl(sales * 2 / 10000), sgPen = Math.max(s1, s2);
    addRows.push({ 이름: '성실신고확인서 제출 불성실', 금액: sgPen, 근거: '소득세법 §81의2①' }); addSum += sgPen;
  }
  put('㉙', addSum, '가산세', addRows.map(function (x) { return x.이름 + ' ' + x.금액; }).join(' · ') || '없음');
  put('㉚', 0, '추가납부세액', '');
  var sum31 = put('㉛', detAll + addSum, '합계(㉘+㉙+㉚)', '');
  var pre = Math.max(0, n(K.중간예납)) + Math.max(0, n(K.원천징수)) + Math.max(0, n(K.수시부과)) + Math.max(0, n(K.예정신고)); // 예정신고 = 제21쪽 ②·③ 토지등 매매차익 예정신고납부·예정고지세액(§69)
  put('㉜', pre, '기납부세액(중간예납 ' + n(K.중간예납) + ' · 원천징수 ' + n(K.원천징수) + ' · 수시부과 ' + n(K.수시부과) + (n(K.예정신고) ? ' · 토지등 매매차익 예정신고 ' + n(K.예정신고) : '') + ')', '제21쪽 ⓰');
  var due = put('㉝', sum31 - pre, '납부(환급)할 총세액(㉛−㉜)', '');

  // ── 농어촌특별세 ㊶~㊸ — 대상 감면세액 × 100분의 20(농어촌특별세법 §5①1호 — 2026-12-04 원문 대조; 이자·배당소득 감면은 2호 100분의 10)
  var ag = Math.max(0, n(R.농특대상감면)) + (sep ? sep.세액감면 : 0), agTax = fl(ag * 0.2); // 분리과세 주택임대 조특법 §96 감면도 농특세 대상(분리과세 소득 결정세액 계산서 ⑨~⑪)
  if (ag > 0) { put('㊶', ag, '농특세 과세표준(대상 감면세액)', '농어촌특별세법 §5①1호'); put('㊷', 20, '농특세 세율(%)', ''); put('㊸', agTax, '농특세 산출세액', ''); }
  // ── 개인지방소득세 어림값(신고서식은 만들지 않음 — 11-12)
  var local = fl(detAll * 0.1);
  notes.push('개인지방소득세 어림값 ' + local.toLocaleString() + '원 = 결정세액 × 10%(지방세법 §92① 세율이 소득세율의 1/10) — 지방세특례제한법 공제·감면·가산세는 따로 [확인 필요].');
  if (bizAll > 0 && !B.기장의무) notes.push('거래처 기장의무(복식부기/간편장부)를 넣으면 기장세액공제·무기장·무신고 가산세 판정이 맞아집니다.');

  return { ok: true, 판: BIZINC_VERSION_, 세목: '종합소득세', 칸: c, 줄: rows, 공제줄: credit, 가산세줄: addRows, 추계: est,
    결손금: ls.명세, 결손금소급공제: biCarryback_(S.소급공제, ls.명세, P, notes, warn), 분리과세: sep || null, 분리과세연금: sepP || null, 주택등매매차익: deal, 알림: notes, 경고: warn, 요약: { 종합소득금액: total, 과세표준: base, 산출세액: tax, 결정세액: det, 분리과세결정세액: sepDet, 결정세액합계: detAll, 가산세: addSum, 기납부: pre, 낼세액: due, 농특세: agTax, 지방소득세어림: local, 금융종합과세: finIn } };
}

// [2026-12-05] 연금소득 15% 분리 선택 — 소득세법 §64의4(2026.7.1 시행판 원문)·§14③9호·§20의3①2·3호 · 별지 제40호서식(1) 「분리과세 소득 결정세액 계산서」 연금소득 칸(세율 15%) 작성방법 1
//  §64의4 「제20조의3제1항제2호 및 제3호에 따른 연금소득 중 분리과세연금소득 외의 연금소득이 있는 거주자의 종합소득 결정세액은 다음 각 호의 세액 중 하나를 선택하여 적용한다. 1. 종합소득 결정세액 2. … 가. … 연금소득에 100분의 15를 곱하여 산출한 금액 나. 가목 외의 종합소득 결정세액」
//  서식 작성방법 1 — 「2023년 1월 1일 이후 발생한 연금소득 중 분리과세 연금소득 외의 연금소득이 있는 경우(「소득세법」 제64조의4제2호를 적용받으려는 경우에 한정합니다)」
//  i.소득.연금 = { 총연금액(종합과세 연금 전부 — 공적연금 + 아래 사적연금), 사적연금(총연금액 가운데 §20의3①2·3호 연금계좌 연금으로 분리과세연금소득 아닌 것), 분리선택:''|'15'|'종합' }
//  나목 「가목 외의 종합소득 결정세액」은 그 연금을 뺀 총연금액(공적연금)으로 연금소득공제(§47의2)부터 다시 셈 — 12-05 원문: §64의4 2호 「가. … 분리과세연금소득 외의 연금소득에 100분의 15를 곱하여 산출한 금액 나. 가목 외의 종합소득 결정세액」 → 가목 연금을 뺀 종합소득으로 결정세액을 셈하므로 §47의2① 「총연금액」도 그 연금을 뺀 금액
// [2026-12-04] 분리과세 주택임대소득 — 소득세법 §14③7호·§64의2(2026.7.1 시행판 원문)·시행령 §122의2⑦ · 별지 제40호서식(1) 「분리과세 소득 결정세액 계산서」
//  §64의2① 「분리과세 주택임대소득이 있는 거주자의 종합소득 결정세액은 다음 각 호의 세액 중 하나를 선택하여 적용한다」 — 1호 분리과세 하기 전 종합소득 결정세액 / 2호 가목(주택임대 사업소득금액 × 14% − 조특법 §96 감면) + 나목(가목 외의 종합소득 결정세액)
//  ② 사업소득금액 = 총수입금액 − 필요경비(총수입금액의 50%, 등록임대주택 60%) − (주택임대를 뺀 종합소득금액이 2천만원 이하이면 200만원, 등록임대주택 400만원)
//  시행령 §122의2⑦3호 — 등록·미등록이 섞이면 추가 차감 = 등록 수입 / 총 수입 × 400만원 + 미등록 수입 / 총 수입 × 200만원
//  §14③7호 — 주택임대 총수입금액 합계가 2천만원 이하일 때만 분리과세(넘으면 종합과세)
//  i.소득.주택임대분리 = { 등록수입금액, 미등록수입금액(시행령 §122의2① 요건 안 갖춘 주택), 조특96감면(감면세액 — 2027.1.1 이후 발생 소득은 호수 무관 20%·장기일반/공공지원 50%, 그 전은 1호 30·75%·2호 이상 20·50%), 필요경비·소득금액(종합과세로 셀 때 장부 — 1호용), 선택:''|'분리'|'종합' }
// [2026-12-17 양코 흡수] 부동산매매업자 토지등 매매차익예정신고(양도코리아 「매매업 예정신고」) — 소득세법 §69(2026.7.1 시행판 원문)·§77·§107②·시행령 §128·§129·§140·지방세법 §93⑤⑥
//  §69① 매매일이 속하는 달의 말일부터 2개월 안 신고(차손이어도) · ③ 산출세액 = (매매가액 − §97 준용 필요경비) × §104 세율, 보유 2년 미만이어도 §104①2·3호 대신 1호(기본세율)
//  시행령 §128① 매매차익 = 매매가액 − 필요경비(시행령 §163①~⑤) − 건설자금이자 − 매도 때 법률상 공과금 − 장기보유특별공제(§95②) · ③ 함께 판 자산의 공통 필요경비는 가액으로 안분
//  시행령 §129①2호 장부·증빙이 없으면(§143①) 매매가액에 §143③(기준·단순경비율) 적용 · §69⑤ → §107② 같은 해 2회째부터 이미 신고한 것과 합산해 누진, 이미 신고한 산출세액 차감
//  양도소득 기본공제(§103)는 시행령 §128①에 없어 빼지 않음 · §77·시행령 §140 1천만원 넘으면 분납(2천만원 이하 초과분, 넘으면 ½ 이하) · 지방소득세는 지방세법 §103의3 세율(소득세 세율의 10분의 1)
//  E = { 매매일, 자산:[{이름, 매매가액, 기준시가(일괄매매 안분용), 필요경비, 공통필요경비여부, 건설자금이자, 공과금, 장기보유특별공제(또는 보유연수), 미등기, 비사업용토지, 세율('누진'|'누진10'|'누진20'|'누진30')}],
//        일괄매매가액(값을 나누지 않고 함께 판 경우 — 기준시가로 안분, 잠정), 공통필요경비, 추계:{업종코드, 방법, 주요경비, 인건비, 업종군, 신규, 직전수입금액}(장부 없을 때), 기장의무, 기신고:[{세율, 매매차익, 산출세액}] }
function biRaw_(base) { base = Math.max(0, base); for (var k = 0; k < BI_RATES_.length; k++) if (base <= BI_RATES_[k][0]) return base * Math.round(BI_RATES_[k][1] * 100) / 100 - BI_RATES_[k][2]; return 0; } // 율을 정수로 곱해 소수 오차 막음(biTax_와 같음)
function biLtRate_(y) { y = Math.floor(Number(y) || 0); return y < 3 ? 0 : Math.min(30, 6 + (y - 3) * 2); } // §95② 표 1
function bizDealPrelim_(E) {
  var n = bvNum_, warn = [], notes = [], rows = [];
  var A = (Array.isArray(E.자산) ? E.자산 : []).filter(function (a) { return a && (n(a.매매가액) > 0 || n(a.기준시가) > 0); });
  if (!A.length) return { error: '매매한 토지·건물(매매가액 또는 기준시가)이 없습니다' };
  var bulk = n(E.일괄매매가액);
  if (bulk > 0) {
    var sb = A.reduce(function (s, a) { return s + n(a.기준시가); }, 0);
    if (!(sb > 0)) return { error: '일괄매매가액을 나누려면 자산마다 기준시가가 있어야 합니다' };
    var left = bulk; A.forEach(function (a, k) { a._가액 = k === A.length - 1 ? left : Math.floor(bulk * n(a.기준시가) / sb); left -= a._가액; });
    notes.push('일괄매매가액 ' + bulk.toLocaleString() + '원을 기준시가 비율로 나눔(잠정 — 계약서에 자산별 값이 있으면 그 값을 넣으십시오; 함께 판 자산의 가액 구분 [확인 필요: §69③은 §97만 준용, 가액 안분 조문 없음 — 양도의 §100②를 빌린 셈])');
  } else A.forEach(function (a) { a._가액 = n(a.매매가액); });
  var sumP = A.reduce(function (s, a) { return s + a._가액; }, 0), common = n(E.공통필요경비);
  if (common > 0) notes.push('공통 필요경비 ' + common.toLocaleString() + '원을 매매가액으로 안분(시행령 §128③)');
  var est = null;
  if (E.추계 && String(E.추계.업종코드 || '').trim()) {
    est = biEstimate_(sumP, E.추계, { 기장의무: E.기장의무 || '' }, { 연: String(E.매매일 || '').slice(0, 4) }, notes, warn);
    if (est) notes.push('장부·증빙이 없어 매매가액 ' + sumP.toLocaleString() + '원에 경비율을 적용한 추계(시행령 §129①2호 → §143③) — 매매차익 ' + est.소득금액.toLocaleString() + '원');
  }
  A.forEach(function (a, k) {
    var key = a.미등기 ? '70' : String(a.세율 || (a.비사업용토지 ? '누진10' : '누진')).replace(/\s|%/g, '').replace(/^누진\+?/, '누진');
    if (key === '누진0') key = '누진';
    if (['누진', '누진10', '누진20', '누진30', '70'].indexOf(key) < 0) { warn.push((a.이름 || (k + 1) + '번째') + ' 세율 「' + a.세율 + '」 — 매매업 예정신고는 보유기간이 짧아도 단기세율(§104①2·3호)을 쓰지 않아(§69③ 단서) 기본세율로 셈(비사업용 토지는 「비사업용토지」·취득일로 단기세율과 견줌)'); key = '누진'; }
    // 비사업용 토지 2년 미만 — 국세청 예규 서면-2020-소득-6309(2021.6.9.)·별지 제16호서식 세율표(비사업용 1년 미만 50%/1~2년 40%와 16~55% 함께): §69③ 단서를 쓰지 않고 §104① 후단 큰 세액
    //  보유기간은 취득일(초일 산입)부터 매매일까지(§95④·양도 집행기준 89-154-20) — 2026-12-17 양코 시험 B4-a
    var short = '';
    if (!a.미등기 && key === '누진10' && /^\d{4}-\d{2}-\d{2}$/.test(String(a.취득일 || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(E.매매일 || ''))) {
      var addY = function (ds, y) { var t = new Date(Date.UTC(Number(ds.slice(0, 4)) + y, Number(ds.slice(5, 7)) - 1, Number(ds.slice(8, 10)) - 1)); return t.toISOString().slice(0, 10); }; // 초일 산입 — y년 되는 날 = 취득일 + y년 − 1일
      var sd = String(E.매매일).slice(0, 10), ad = String(a.취득일).slice(0, 10);
      short = sd < addY(ad, 1) ? '50' : sd < addY(ad, 2) ? '40' : '';
    }
    var share = common > 0 && sumP > 0 ? Math.floor(common * a._가액 / sumP) : 0;
    var cost = n(a.필요경비) + share + n(a.건설자금이자) + n(a.공과금);
    var ltDed = 0;
    if (!a.미등기) {
      if (a.장기보유특별공제 != null && a.장기보유특별공제 !== '') ltDed = Math.max(0, n(a.장기보유특별공제));
      else if (n(a.보유연수) >= 3) ltDed = Math.floor(Math.max(0, a._가액 - cost) * biLtRate_(a.보유연수) / 100);
    }
    var gain = est ? (sumP > 0 ? Math.floor(est.소득금액 * a._가액 / sumP) : 0) : a._가액 - cost - ltDed;
    if (short) { // 따로 셈해 큰 쪽(합산 누진 전 비교 — 잠정)
      var tN = Math.floor(biRaw_(Math.max(0, gain)) + Math.max(0, gain) * 10 / 100), tS = Math.floor(Math.max(0, gain) * Number(short) / 100);
      notes.push((a.이름 || (k + 1) + '번째') + ' 비사업용 토지 보유 ' + (short === '50' ? '1년 미만' : '1년 이상 2년 미만') + ' — 기본세율+10%p ' + tN.toLocaleString() + '원과 단기 ' + short + '% ' + tS.toLocaleString() + '원 가운데 큰 세액(§104① 후단·예규 서면-2020-소득-6309·별지 제16호서식 세율표)');
      if (tS > tN) key = short;
    }
    rows.push({ 이름: a.이름 || ('자산' + (k + 1)), 세율: key, 매매가액: a._가액, 필요경비: est ? null : cost, 공통안분: share, 장기보유특별공제: est ? null : ltDed, 매매차익: gain });
  });
  var groups = {}, prior = Array.isArray(E.기신고) ? E.기신고 : [];
  rows.forEach(function (r) { var g = groups[r.세율] || (groups[r.세율] = { 세율: r.세율, 이번차익: 0, 기신고차익: 0, 기신고세액: 0 }); g.이번차익 += r.매매차익; });
  prior.forEach(function (p) { var key = String(p.세율 || '누진').replace(/\s|%/g, '').replace(/^누진\+?/, '누진'); var g = groups[key]; if (!g) return; g.기신고차익 += n(p.매매차익); g.기신고세액 += n(p.산출세액); });
  var tot = 0, local = 0, out = [];
  Object.keys(groups).forEach(function (key) {
    var flat = ({ '70': 70, '50': 50, '40': 40 })[key] || 0;
    var g = groups[key], base = Math.max(0, g.이번차익 + (flat ? 0 : g.기신고차익)), add = flat ? 0 : ({ '누진': 0, '누진10': 10, '누진20': 20, '누진30': 30 })[key];
    var raw = flat ? base * flat / 100 : biRaw_(base) + base * add / 100;
    var tax = Math.max(0, Math.floor(raw) - (flat ? 0 : g.기신고세액)), ltax = Math.max(0, Math.floor(raw / 10) - (flat ? 0 : Math.floor(g.기신고세액 / 10)));
    if (g.기신고차익 && !flat) notes.push(key + ' 세율 자산 — 같은 해 이미 신고한 매매차익 ' + g.기신고차익.toLocaleString() + '원과 합산해 누진, 이미 신고한 산출세액 ' + g.기신고세액.toLocaleString() + '원 차감(§69⑤ → §107②)');
    g.과세표준 = base; g.산출세액 = tax; g.지방소득세 = ltax; out.push(g); tot += tax; local += ltax;
  });
  var due = '', d = String(E.매매일 || '').match(/^(\d{4})-(\d{2})/);
  if (d) { var dt = new Date(Number(d[1]), Number(d[2]) + 2, 0); due = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2); }
  var split = tot > 20000000 ? Math.floor(tot / 2) : tot > 10000000 ? tot - 10000000 : 0;
  if (rows.some(function (r) { return r.매매차익 < 0; })) notes.push('매매차손이 있어도 예정신고는 해야 합니다(§69① 후단)');
  notes.push('양도소득 기본공제(§103)는 매매차익 계산(시행령 §128①)에 없어 빼지 않았습니다 · 신고기한은 토·일·공휴일이면 다음 날(국세기본법 §5①)');
  return { ok: true, 세목: '토지등 매매차익예정신고', 판: BIZINC_VERSION_, 자산: rows, 세율별: out, 추계: est,
    합계: { 산출세액: tot, 분납가능: split, 기한내납부: tot - split, 지방소득세: local, 합계: tot + local, 신고기한: due, 분납기한: due ? '신고기한 다음 날부터 2개월(§77)' : '' },
    알림: notes, 경고: warn, 근거: '소득세법 §69·§77·§95②·§104①·§107② · 시행령 §128·§129·§140·§143③ · 지방세법 §93⑤⑥·§103의3' };
}
function bizIncCalc(i) {
  i = i || {}; if (i.매매차익예정) return bizDealPrelim_(i.매매차익예정);
  var n = bvNum_, S = i.소득 || {}, H = S.주택임대분리 || null, PN = S.연금 || {}, P = i.기간 || {};
  var reg = H ? Math.max(0, n(H.등록수입금액)) : 0, unreg = H ? Math.max(0, n(H.미등록수입금액)) : 0, rev = reg + unreg;
  var penAll = Math.max(0, n(PN.총연금액)), priv = Math.min(Math.max(0, n(PN.사적연금)), penAll), yr = n(P.연);
  var privOld = priv > 0 && yr && yr < 2023; if (privOld) priv = 0; // §64의4는 2023.1.1 이후 발생분(서식 「분리과세 소득 결정세액 계산서」 작성방법 1)
  if ((!H || rev <= 0) && !priv) { var R0 = biIncCore_(i, null, null); if (privOld) R0.알림.push('2023년 전 귀속이라 연금소득 15% 분리 선택(§64의4, 2023.1.1 이후 발생분)은 하지 않았습니다.'); return R0; }
  function withS(extra) { var j = {}, q; for (q in i) j[q] = i[q]; var s = {}; for (q in S) s[q] = S[q]; delete s.주택임대분리; for (q in extra) s[q] = extra[q]; j.소득 = s; return j; }
  var hasH = H && rev > 0, comp = hasH ? ((H.소득금액 != null && H.소득금액 !== '') ? n(H.소득금액) : rev - n(H.필요경비)) : 0;
  var sep = null;
  if (hasH && rev <= 20000000) {
    var B0 = biIncCore_(withS({}), null, null), other = B0.요약.종합소득금액;
    var cost = Math.floor(reg * 0.6) + Math.floor(unreg * 0.5);
    var extra = other <= 20000000 ? Math.floor((reg * 4000000 + unreg * 2000000) / rev) : 0;
    var amt = Math.max(0, rev - cost - extra), hcalc = Math.floor(amt * 0.14), cut = Math.min(Math.max(0, n(H.조특96감면)), hcalc);
    sep = { 총수입금액: rev, 등록수입금액: reg, 미등록수입금액: unreg, 필요경비: cost, 공제금액: extra, 소득금액: amt, 세율: 14, 산출세액: hcalc, 세액감면: cut, 결정세액: hcalc - cut, 다른종합소득금액: other };
  }
  var sepP = priv > 0 ? { 총수입금액: priv, 필요경비: 0, 공제금액: 0, 소득금액: priv, 세율: 15, 산출세액: Math.floor(priv * 0.15), 세액감면: 0, 결정세액: Math.floor(priv * 0.15) } : null;
  var hOpts = !hasH ? [null] : !sep ? ['A'] : H.선택 === '분리' ? ['B'] : H.선택 === '종합' ? ['A'] : ['A', 'B'];
  var pOpts = !sepP ? [null] : PN.분리선택 === '15' ? ['B'] : PN.분리선택 === '종합' ? ['A'] : ['A', 'B'];
  var memo = {};
  function run(h, p) {
    var key = h + '|' + p; if (memo[key]) return memo[key];
    var ex = {}; if (h === 'A') ex.주택임대종합 = comp;
    if (p === 'B') { var pn = {}, q; for (q in PN) pn[q] = PN[q]; pn.총연금액 = penAll - priv; ex.연금 = pn; }
    return (memo[key] = biIncCore_(withS(ex), h === 'B' ? sep : null, p === 'B' ? sepP : null));
  }
  var best = null, bh = null, bp = null;
  hOpts.forEach(function (h) { pOpts.forEach(function (p) { var r = run(h, p); if (!best || r.요약.결정세액합계 < best.요약.결정세액합계) { best = r; bh = h; bp = p; } }); });
  var R = best;
  if (hasH && !sep) {
    R.경고.push('주택임대 총수입금액 ' + rev.toLocaleString() + '원이 2천만원을 넘어 분리과세할 수 없습니다(§14③7호) — 주택임대 사업소득 ' + comp.toLocaleString() + '원을 종합과세로 셈했습니다.');
    R.주택임대비교 = { 총수입금액: rev, 분리과세가능: false, 고름: '종합' };
  } else if (sep) {
    var a1 = run('A', bp).요약.결정세액합계, b2 = run('B', bp).요약.결정세액합계;
    R.주택임대비교 = { 총수입금액: rev, 분리과세가능: true, 종합결정세액: a1, 분리결정세액: b2, 고름: bh === 'B' ? '분리' : '종합', 분리: sep };
    R.알림.unshift('주택임대 총수입금액 ' + rev.toLocaleString() + '원(2천만원 이하) — §64의2① 1호 종합과세 결정세액 ' + a1.toLocaleString() + '원 / 2호 분리과세 ' + b2.toLocaleString() + '원(주택임대 ' + sep.소득금액.toLocaleString() + '원 × 14%' + (sep.세액감면 ? ' − 조특법 §96 감면 ' + sep.세액감면.toLocaleString() : '') + ' + 나머지 결정세액) → ' + (H.선택 ? '고르신 ' : '적은 쪽 ') + (bh === 'B' ? '분리과세' : '종합과세') + '.');
    R.알림.push('분리과세 주택임대 필요경비 ' + sep.필요경비.toLocaleString() + '원(등록임대주택 60%·그 밖 50%) · 추가 차감 ' + sep.공제금액.toLocaleString() + '원(주택임대 뺀 종합소득금액 ' + sep.다른종합소득금액.toLocaleString() + '원이 2천만원 ' + (sep.다른종합소득금액 <= 20000000 ? '이하 — 시행령 §122의2⑦3호 안분' : '초과 — 없음') + ').');
    if (reg) R.알림.push('등록임대주택 60%·400만원을 쓰면 10년 이상 임대하지 않을 때 그 차액을 납부(§64의2③2호), 조특법 §96 감면은 4년(장기 10년) 이상 임대하지 않으면 감면세액 납부(③1호) — 이자 상당 가산액(④).');
    if (sep.세액감면 && bh === 'B') R.알림.push('조특법 §96 감면 ' + sep.세액감면.toLocaleString() + '원은 농어촌특별세 대상(분리과세 소득 결정세액 계산서 ⑨~⑪ 20%)으로 ㊶에 더했습니다.');
  }
  if (sepP) {
    var c1 = run(bh, 'A').요약.결정세액합계, c2 = run(bh, 'B').요약.결정세액합계;
    R.연금비교 = { 사적연금: priv, 종합결정세액: c1, 분리결정세액: c2, 고름: bp === 'B' ? '15%' : '종합', 분리: sepP };
    R.알림.unshift('연금계좌 연금(분리과세연금소득 외) ' + priv.toLocaleString() + '원 — §64의4 1호 종합과세 결정세액 ' + c1.toLocaleString() + '원 / 2호 ' + c2.toLocaleString() + '원(그 연금 × 15% ' + sepP.결정세액.toLocaleString() + '원 + 나머지 결정세액) → ' + (PN.분리선택 ? '고르신 ' : '적은 쪽 ') + (bp === 'B' ? '15% 분리' : '종합과세') + '.');
    R.알림.push('연금 15%를 고르면 나머지 결정세액은 그 연금을 뺀 총연금액 ' + (penAll - priv).toLocaleString() + '원으로 연금소득공제부터 다시 셈(§64의4 2호나목 「가목 외의 종합소득 결정세액」 — 가목 연금을 뺀 종합소득).');
    if (priv <= 15000000) R.알림.push('연금계좌 연금이 연 1,500만원 이하면 종합과세하지 않고 원천징수(3~5%)로 끝낼 수도 있음(§14③9호다목) — 그때는 총연금액에서 빼고 넣으십시오.');
  }
  return R;
}
