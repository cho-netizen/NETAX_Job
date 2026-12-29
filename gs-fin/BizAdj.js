// [2026-12-04] 사업 세액 엔진 — 세무조정 한도 계산(1단계 ㉩ 「위하고 조정 결과를 받아 세액 검산 + 한도 계산 도구 몇 가지」)
//  세무사님 12-03 「권장대로, 커푸배」(기장조정_위하고_계획서_20261203 ㉩) → 12-04 「계속」
//  세 가지(서식 칸 번호 그대로):
//   ① 기업업무추진비 — 법인세법 시행규칙 [별지 제23호서식(갑)](개정 2026.7.1.) 칸 ①~⑰ · 법인세법 §25 · 시행령 §41①·§42①② · 조특법 §136②③⑥
//      개인 사업자도 같은 틀(소득세법 §35③ — 기본한도·수입금액별 적용률·특수관계 10%가 같음, 정부출자기관 70%·§42② 50%는 법인만)
//   ② 기부금(법인) — [별지 제21호서식](개정 2026.3.20.) 칸 ①~⑳·㉑~㉕ · 법인세법 §24②③⑤⑥ · 조특법 §88의4⑬(우리사주조합 30%)
//   ③ 업무용승용차(법인) — [별지 제29호서식](개정 2026.3.20.) 칸 ⑨·⑫·㉔·㉙~㊲·㊷~㊻ · 법인세법 §27의2 · 시행령 §50의2 · 시행규칙 §27의2
//  넣지 않은 것: 일반 감가상각 상각범위액(내용연수 별표·상각률표 필요)·업무용승용차 처분손실(29호 4·5)·개인 기부금(소득세법 §34)·개인 업무용승용차(§33의2) — 알림으로 말함.
//  쓰는 곳: 금융 서버 fin_biz_adj(넥스 biz_adj_calc) · 화면 「세액계산 › 세무조정 한도」 — 한 벌. 결과의 「법인세에」 칸은 BizCorp 입력(익금산입·기부금한도초과·기부금이월손금산입)으로 바로 넘김.
var BIZADJ_VERSION_ = '2026-12-29a';

function baNum_(v) { if (v == null || v === '') return 0; var n = Number(String(v).replace(/[,\s원%]/g, '')); return isFinite(n) ? n : 0; }
function baFl_(n) { return n < 0 ? -Math.floor(-n) : Math.floor(n); }
function baDate_(s) { if (!s) return null; var m = String(s).match(/(\d{4})\D?(\d{1,2})\D?(\d{1,2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
// 월수 — 역(曆)에 따라, 1개월 미만의 일수는 1개월(법인세법 §25④1호 계산식 B · 시행령 §50의2<16>)
function baMonths_(s, e) {
  if (!s || !e || e < s) return 12;
  var end1 = new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1), m = 0;
  while (m < 12 && new Date(s.getFullYear(), s.getMonth() + m + 1, s.getDate()) <= end1) m++;
  if (m < 12 && new Date(s.getFullYear(), s.getMonth() + m, s.getDate()) < end1) m++;
  return Math.max(1, Math.min(12, m));
}
// 수입금액별 한도 표(§25④2호·소득세법 §35③2호) — 금액 구간을 차례로 적용
function baRev_(x) {
  x = Math.max(0, Math.floor(x)); var a = Math.min(x, 10000000000), b = Math.min(Math.max(0, x - 10000000000), 40000000000), c = Math.max(0, x - 50000000000);
  return { 가: Math.floor(a * 30 / 10000), 나: Math.floor(b * 20 / 10000), 다: Math.floor(c * 3 / 10000), 계: Math.floor(a * 30 / 10000) + Math.floor(b * 20 / 10000) + Math.floor(c * 3 / 10000) };
}

// ── ① 기업업무추진비
// i: { 구분:'법인'|'개인', 개시일, 종료일, 월수(넣으면 이것), 중소기업:bool, 정부출자:bool(조특법 §136②), 부동산임대주업:bool(시행령 §42② 요건 모두),
//      해당금액(① — 별지 23호(을) ⑦), 신용카드미사용(② — 23호(을) ⑰), 총수입금액(⑤ 기준 — 23호(을) ③), 일반수입금액(⑥ 기준 — 23호(을) ①, 비우면 총수입금액),
//      문화지출(⑨), 전통시장(⑪), 지역사랑(⑫), 온누리(⑬) }
function baEnt_(i, out) {
  var n = baNum_, c = {}, rows = [], notes = out.notes, warn = out.warn;
  function put(k, v, name, basis) { var x = typeof v === 'number' ? baFl_(v) : v; c[k] = x; rows.push({ 칸: k, 이름: name, 금액: x, 근거: basis || '' }); return x; }
  var corp = (i.구분 || '법인') !== '개인';
  var months = n(i.월수) > 0 ? Math.min(12, Math.floor(n(i.월수))) : baMonths_(baDate_(i.개시일), baDate_(i.종료일));
  var v1 = put('①', Math.max(0, n(i.해당금액)), '기업업무추진비 해당 금액(23호(을) ⑦ 합계)', corp ? '법인세법 §25①' : '소득세법 §35①');
  var v2 = put('②', Math.min(v1, Math.max(0, n(i.신용카드미사용))), '기준금액 초과 기업업무추진비 중 신용카드 등 미사용 손금불산입액(23호(을) ⑰)', (corp ? '법인세법 §25②·시행령 §41①' : '소득세법 §35②') + ' — 기준금액 경조사비 20만원, 그 밖 3만원');
  var v3 = put('③', v1 - v2, '차감 기업업무추진비 해당 금액(①−②)', '');
  var base = corp ? (i.중소기업 ? 36000000 : 12000000) : (i.중소기업 ? 36000000 : 12000000);
  var v4 = put('④', Math.floor(base * months / 12), '기본한도 ' + (i.중소기업 ? '3,600만원(중소기업)' : '1,200만원') + ' × ' + months + '/12', (corp ? '법인세법 §25④1호' : '소득세법 §35③1호') + ' — 월수는 역에 따라, 1개월 미만은 1개월');
  var tot = Math.max(0, n(i.총수입금액)), gen = i.일반수입금액 == null || i.일반수입금액 === '' ? tot : Math.max(0, n(i.일반수입금액));
  if (gen > tot) { warn.push('일반수입금액(' + gen.toLocaleString() + '원)이 총수입금액보다 큽니다 — 총수입금액으로 줄여 셈했습니다(⑥ 기준은 특수관계인 거래를 뺀 수입금액).'); gen = tot; }
  var R5 = baRev_(tot), R6 = baRev_(gen);
  put('⑤-가', R5.가, '총수입금액 기준 100억원 이하 × 30/10,000', ''); put('⑤-나', R5.나, '총수입금액 기준 100억원 초과 500억원 이하 × 20/10,000', ''); put('⑤-다', R5.다, '총수입금액 기준 500억원 초과 × 3/10,000', '');
  var v5 = put('⑤', R5.계, '총수입금액 기준 소계', (corp ? '법인세법 §25④2호·시행령 §42①' : '소득세법 §35③2호') + ' — 수입금액은 기업회계기준 매출액');
  put('⑥-가', R6.가, '일반수입금액 기준 100억원 이하 × 30/10,000', ''); put('⑥-나', R6.나, '일반수입금액 기준 100억원 초과 500억원 이하 × 20/10,000', ''); put('⑥-다', R6.다, '일반수입금액 기준 500억원 초과 × 3/10,000', '');
  var v6 = put('⑥', R6.계, '일반수입금액 기준 소계', '');
  var v7 = put('⑦', Math.floor((v5 - v6) * 10 / 100), '수입금액 기준 (⑤−⑥) × 10/100 — 특수관계인 거래분', (corp ? '법인세법 §25④2호 단서' : '소득세법 §35③2호 단서') + ' · 23호(갑) 작성방법 3 마(2013.1.1 이후 개시 사업연도 10%)');
  var lim = v4 + v6 + v7, adj = '';
  if (corp && i.정부출자) { lim = Math.floor(lim * 70 / 100); adj = ' × 70/100(정부출자기관 등 — 조특법 §136②, 23호(갑) 작성방법 3 라)'; }
  if (corp && i.부동산임대주업) { lim = Math.floor(lim * 50 / 100); adj += ' × 50/100(부동산임대업 주업 등 — 법인세법 §25⑤·시행령 §42②, 작성방법 3 바)'; }
  if (!corp && (i.정부출자 || i.부동산임대주업)) notes.push('정부출자기관 70%·부동산임대업 주업 법인 50%는 법인에만 있는 규정이라 개인 사업자에는 적용하지 않았습니다.');
  var v8 = put('⑧', lim, '일반 기업업무추진비 한도액(④+⑥+⑦)' + adj, '');
  var cul = Math.min(Math.max(0, n(i.문화지출)), v3);
  put('⑨', cul, '문화 기업업무추진비 지출액', '조특법 §136③(2028.12.31까지 지출분)');
  var v10 = put('⑩', Math.min(cul, Math.floor(v8 * 20 / 100)), '문화 기업업무추진비 한도액 [⑨와 ⑧×20/100 중 적은 금액]', '조특법 §136③');
  var m11 = Math.max(0, n(i.전통시장)), m12 = Math.max(0, n(i.지역사랑)), m13 = Math.max(0, n(i.온누리));
  put('⑪', m11, '전통시장 기업업무추진비 지출액', '조특법 §136⑥'); put('⑫', m12, '지역사랑상품권 기업업무추진비 지출액', '조특법 §136⑥'); put('⑬', m13, '온누리상품권 기업업무추진비 지출액', '조특법 §136⑥');
  if (m11 + m12 + m13 + cul > v3) warn.push('문화·전통시장·상품권 지출액의 합이 ③ 차감 해당 금액보다 큽니다 — 23호(갑) 작성방법 4·5대로 ③ 가운데 그 지출액만 적어야 합니다.');
  var v14 = put('⑭', Math.min(m11 + m12 + m13, Math.floor(v8 * 20 / 100)), '전통시장·지역사랑상품권·온누리상품권 기업업무추진비 한도액 [⑪+⑫+⑬과 ⑧×20/100 중 적은 금액]', '조특법 §136⑥ — 신용카드등 사용분, 소비성서비스업 등 지출 제외(같은 항 1·2호)');
  var v15 = put('⑮', v8 + v10 + v14, '기업업무추진비 한도액 합계(⑧+⑩+⑭)', '');
  var v16 = put('⑯', Math.max(0, v3 - v15), '한도초과액(③−⑮, 음수면 0)', '23호(갑) 작성방법 6');
  var v17 = put('⑰', Math.min(v3, v15), '손금산입 한도 내 기업업무추진비 지출액(③과 ⑮ 중 적은 금액)', '');
  return { 칸: c, 줄: rows, 월수: months, 손금불산입: v2 + v16, 요약: { 해당금액: v1, 신용카드미사용: v2, 한도액: v15, 한도초과액: v16, 손금불산입합계: v2 + v16 } };
}

// ── ② 기부금(법인) — 21호
// i: { 차가감소득금액(제3호 ⑩④), 이월결손금(§13①1호 공제 대상 합계), 결손금80한도:bool(§13① 단서 적용 법인 — 중소기업·회생 등이 아니면 true),
//      특례(③), 우리사주(⑨), 일반(⑬), 사회적기업:bool, 이월:[{ 연도, 종류:'특례'|'일반', 잔액(㉓ 공제가능잔액) }] }
function baDon_(i, out) {
  var n = baNum_, c = {}, rows = [], notes = out.notes, warn = out.warn;
  function put(k, v, name, basis) { var x = typeof v === 'number' ? baFl_(v) : v; c[k] = x; rows.push({ 칸: k, 이름: name, 금액: x, 근거: basis || '' }); return x; }
  var sp = Math.max(0, n(i.특례)), ws = Math.max(0, n(i.우리사주)), gn = Math.max(0, n(i.일반));
  var v18 = sp + ws + gn;
  var v1 = put('①', n(i.차가감소득금액) + v18, '소득금액 계(제3호 ⑩④ 차가감소득금액 + ⑱ 기부금 합계)', '21호 작성방법 1');
  var lossIn = Math.max(0, n(i.이월결손금)), cap80 = i.결손금80한도 === false ? Infinity : Math.floor(Math.max(0, v1) * 80 / 100);
  var v2 = put('②', Math.min(lossIn, cap80), '이월결손금 합계액' + (i.결손금80한도 === false ? '' : '(기준소득금액의 80% 한도)'), '법인세법 §24②2호·§13①1호 · 21호 작성방법 3');
  if (lossIn > v2) notes.push('이월결손금 ' + lossIn.toLocaleString() + '원 가운데 ' + v2.toLocaleString() + '원만 ②에 — 기준소득금액의 80% 한도(§24②2호 계산식 괄호).');
  put('③', sp, '특례기부금 해당 금액', '법인세법 §24②1호');
  var v4 = put('④', Math.floor(Math.max(0, v1 - v2) * 50 / 100), '한도액 [(①−②)>0 × 50%]', '법인세법 §24②2호');
  // 이월분 — 먼저 발생한 것부터(§24⑥)
  var carry = (i.이월 || []).map(function (x) { return { 연도: String(x.연도 || ''), 종류: /일반/.test(x.종류) ? '일반' : '특례', 잔액: Math.max(0, n(x.잔액)), 추인: 0 }; })
    .filter(function (x) { return x.잔액 > 0; }).sort(function (a, b) { return a.연도 < b.연도 ? -1 : a.연도 > b.연도 ? 1 : 0; });
  function useCarry(kind, cap) { var left = cap, used = 0; carry.forEach(function (x) { if (x.종류 !== kind || left <= 0) return; var u = Math.min(x.잔액, left); x.추인 = u; left -= u; used += u; }); return used; }
  var c23sp = carry.filter(function (x) { return x.종류 === '특례'; }).reduce(function (s, x) { return s + x.잔액; }, 0);
  var v5 = put('⑤', useCarry('특례', Math.min(v4, c23sp)), '이월잔액 중 손금산입액 [MIN(④, ㉓)]', '법인세법 §24⑤⑥ — 이월분 먼저, 먼저 발생한 것부터');
  var v6 = put('⑥', Math.min(Math.max(0, v4 - v5), sp), '해당연도지출액 손금산입액 {MIN[(④−⑤)>0, ③]}', '');
  var v7 = put('⑦', Math.max(0, sp - v6), '한도초과액 [(③−⑥)>0]', '');
  var v8 = put('⑧', Math.max(0, v1 - v2 - v5 - v6), '소득금액 차감잔액 [(①−②−⑤−⑥)>0]', '');
  put('⑨', ws, '우리사주조합 기부금 해당 금액', '조특법 §88의4⑬');
  var v10 = put('⑩', Math.floor(v8 * 30 / 100), '한도액 [(⑧)×30%]', '조특법 §88의4⑬');
  var v11 = put('⑪', Math.min(ws, v10), '손금산입액 [MIN(⑨, ⑩)]', '');
  var v12 = put('⑫', Math.max(0, ws - v10), '한도초과액 [(⑨−⑩)>0]', '');
  put('⑬', gn, '일반기부금 해당 금액', '법인세법 §24③1호');
  var rate = i.사회적기업 ? 30 : 10;
  var v14 = put('⑭', Math.floor(Math.max(0, v8 - v11) * rate / 100), '한도액 [(⑧−⑪)×' + rate + '%]' + (i.사회적기업 ? '(사회적기업)' : ''), '법인세법 §24③2호 · 21호 작성방법 8');
  var c23gn = carry.filter(function (x) { return x.종류 === '일반'; }).reduce(function (s, x) { return s + x.잔액; }, 0);
  var v15 = put('⑮', useCarry('일반', Math.min(v14, c23gn)), '이월잔액 중 손금산입액 [MIN(⑭, ㉓)]', '법인세법 §24⑤⑥');
  var v16 = put('⑯', Math.min(Math.max(0, v14 - v15), gn), '해당연도지출액 손금산입액 {MIN[(⑭−⑮)>0, ⑬]}', '');
  var v17 = put('⑰', Math.max(0, gn - v16), '한도초과액 [(⑬−⑯)>0]', '');
  put('⑱', v18, '기부금 합계액(③+⑨+⑬)', '');
  var v19 = put('⑲', v6 + v11 + v16, '손금산입 합계(⑥+⑪+⑯)', '');
  var v20 = put('⑳', v18 - v19, '한도초과액 합계(⑱−⑲)=(⑦+⑫+⑰) → 제3호 ⑩⑤', '21호 작성방법 9');
  if (v20 !== v7 + v12 + v17) warn.push('⑳ 한도초과액 합계가 ⑦+⑫+⑰과 다릅니다 — 계산을 다시 보셔야 합니다.');
  var carryRows = carry.map(function (x) { return { 연도: x.연도, 종류: x.종류 === '특례' ? '특례기부금(§24②1호)' : '일반기부금(§24③1호)', '㉓공제가능잔액': x.잔액, '㉔당기손금추인': x.추인, '㉕차기이월': x.잔액 - x.추인 }; });
  if (carry.length) notes.push('이월된 한도초과액은 다음 사업연도 개시일부터 10년 안에 끝나는 사업연도까지 공제합니다(§24⑤) — 10년이 지난 연도는 이월 목록에서 빼고 적으셔야 합니다.');
  return { 칸: c, 줄: rows, 이월명세: carryRows, 요약: { 기부금합계: v18, 손금산입: v19, 한도초과액: v20, 이월손금산입: v5 + v15 },
    법인세에: { 기부금한도초과: v20, 기부금이월손금산입: v5 + v15 } };
}

// ── ③ 업무용승용차(법인) — 29호
// i: { 부동산임대주업:bool(시행령 §42② 요건 → 1,500만→500만·800만→400만, §50의2⑮), 사업연도월수(비우면 12),
//      차량:[{ 번호, 차종, 임차:bool, 취득일:'YYYY-MM-DD'(취득·임차 개시일), 전기수소:bool(전기·수소전기자동차), 전용번호판대상:bool, 전용번호판부착:bool, 보험:'전부'|'일부'|'없음'(업무전용자동차보험·임대차 특약),
//              의무일수, 가입일수, 운행기록:bool, 총주행, 업무주행, 보유월수(비우면 사업연도월수), 취득가액,
//              감가상각비(⑯ — 비우면 취득가액 정액법 5년으로 셈), 임차료(⑰), 감가상각비상당액(⑱), 유류비, 보험료, 수선비, 자동차세, 기타, 전기이월(㊷) }] }
// [2026.12.29 2027 개정 S-0233] 감가상각비 한도(법인세법 §27의2③④⑤, 법률 제22148호 2026.12.22. 공포·2027.1.1. 시행) — 2027.1.1. 이후 취득·임차한 차량은
//   전기·수소전기자동차(환경친화적자동차법 §2 3호·6호) 1,000만원, 그 밖 700만원. 그 전에 취득·임차한 차량은 종전 800만원(부칙 제7조). 부동산임대업 등 특정법인은 모두 400만원(§27의2⑤).
function baCarCap_(v, smallBase) {
  if (smallBase) return 4000000;
  var d = String(v.취득일 || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= '2027-01-01' ? (v.전기수소 ? 10000000 : 7000000) : 8000000;
}
function baCar_(i, out) {
  var n = baNum_, notes = out.notes, warn = out.warn, list = [], tot = {};
  var fy = n(i.사업연도월수) > 0 ? Math.min(12, Math.floor(n(i.사업연도월수))) : 12;
  var smallBase = !!i.부동산임대주업, CAP15 = smallBase ? 5000000 : 15000000, noDate = [];
  (i.차량 || []).forEach(function (v, idx) {
    var nm = String(v.번호 || ('차량 ' + (idx + 1))), lease = !!v.임차;
    var mo = n(v.보유월수) > 0 ? Math.min(fy, Math.floor(n(v.보유월수))) : fy;
    var dep = lease ? 0 : (v.감가상각비 == null || v.감가상각비 === '' ? Math.floor(Math.max(0, n(v.취득가액)) / 5 * mo / 12) : Math.max(0, n(v.감가상각비)));
    if (!lease && (v.감가상각비 == null || v.감가상각비 === '') && n(v.취득가액) > 0) notes.push(nm + ': 감가상각비를 취득가액 ÷ 5년 × ' + mo + '/12(정액법·내용연수 5년 — 시행령 §50의2③)로 셈했습니다.');
    var rent = lease ? Math.max(0, n(v.임차료)) : 0, depEq = lease ? Math.min(rent, Math.max(0, n(v.감가상각비상당액))) : 0;
    if (lease && !(n(v.감가상각비상당액) > 0) && rent > 0) warn.push(nm + ': 임차 승용차의 감가상각비 상당액(⑱)이 비었습니다 — 시설대여(리스)는 임차료에서 보험료·자동차세·수선유지비를 뺀 금액, 그 밖 렌터카는 임차료의 70%(시행규칙 §27의2⑥).');
    var other = ['유류비', '보험료', '수선비', '자동차세', '기타'].reduce(function (s, k) { return s + Math.max(0, n(v[k])); }, 0);
    var t24 = dep + rent + other;
    var cap15 = Math.floor(CAP15 * mo / 12), CAP8 = baCarCap_(v, smallBase), cap8 = Math.floor(CAP8 * mo / 12);
    if (!smallBase && !/^\d{4}-\d{2}-\d{2}/.test(String(v.취득일 || ''))) noDate.push(nm);
    var ratio, why;
    if (v.운행기록) { var tk = Math.max(0, n(v.총주행)), bk = Math.min(tk, Math.max(0, n(v.업무주행))); ratio = tk > 0 ? bk / tk : 0; why = '운행기록 ' + bk.toLocaleString() + '㎞ ÷ ' + tk.toLocaleString() + '㎞(시행령 §50의2⑤)'; }
    else { ratio = t24 <= cap15 ? 1 : cap15 / t24; why = '운행기록 없음 — 관련비용이 ' + cap15.toLocaleString() + '원 ' + (t24 <= cap15 ? '이하라 100%' : '을 넘어 ' + cap15.toLocaleString() + '원 ÷ 관련비용') + '(시행령 §50의2⑦' + (smallBase ? '·⑮ 500만원' : '') + ')'; }
    var ins = String(v.보험 || '전부'), insR = 1;
    if (/없음/.test(ins)) { insR = 0; why += ' · 업무전용자동차보험 미가입 → 업무사용금액 0(§50의2④2호)'; }
    else if (/일부/.test(ins)) { var need = Math.max(1, n(v.의무일수)), got = Math.min(need, Math.max(0, n(v.가입일수))); insR = got / need; why += ' · 보험 가입 ' + got + '일 ÷ 의무 ' + need + '일(§50의2⑨)'; }
    if (v.전용번호판대상 && !v.전용번호판부착) { insR = 0; why += ' · 법인 전용번호판 미부착 → 업무사용금액 0(§50의2④ 단서·시행규칙 §27의2②)'; }
    var d16 = lease ? depEq : dep;
    var f29 = Math.floor(d16 * ratio * insR), f30 = Math.floor((t24 - d16) * ratio * insR);
    var f31 = f29 + f30, f32 = d16 - f29, f33 = (t24 - d16) - f30, f34 = f32 + f33;
    var f35 = Math.max(0, f29 - cap8);
    var f36 = f34 + f35, f37 = t24 - f36;
    var c42 = Math.max(0, n(v.전기이월)), f45 = f35 > 0 ? 0 : Math.min(c42, Math.max(0, cap8 - f29));
    var row = { 차량: nm, 차종: v.차종 || '', 임차: lease, '⑨업무사용비율': Math.round(ratio * 10000) / 100, '⑫보험가입일수비율': Math.round(insR * 10000) / 100, 까닭: why,
      '⑯감가상각비': lease ? 0 : dep, '⑰임차료': rent, '⑱감가상각비상당액': depEq, '⑲~㉓그밖': other, '㉔합계': t24,
      '㉙업무사용감가상각비': f29, '㉚업무사용관련비용': f30, '㉛업무사용금액': f31, '㉜업무외감가상각비': f32, '㉝업무외관련비용': f33, '㉞업무외사용금액': f34,
      '㉟감가상각비한도초과': f35, '㊱손금불산입': f36, '㊲손금산입': f37, 한도: cap8, '㊷전기이월': c42, '㊸당기한도초과': f35, '㊹누계': c42 + f35, '㊺손금추인': f45, '㊻차기이월': c42 + f35 - f45 };
    list.push(row);
    ['㉔합계', '㉛업무사용금액', '㉞업무외사용금액', '㉟감가상각비한도초과', '㊱손금불산입', '㊲손금산입', '㊺손금추인', '㊻차기이월'].forEach(function (k) { tot[k] = (tot[k] || 0) + row[k]; });
  });
  if (noDate.length) notes.push('취득일(임차 개시일)이 없어 감가상각비 한도를 연 800만원(2026.12.31.까지 취득·임차한 차량)으로 셈했습니다: ' + noDate.join(', ') + ' — 2027.1.1. 이후 취득·임차분은 전기·수소차 1,000만원, 그 밖 700만원(법인세법 §27의2③2호, 법률 제22148호 부칙 제7조).');
  if (!list.length) notes.push('업무용승용차가 없습니다.');
  notes.push('승용차 처분손실(29호 4·5 — 처분손실이 위 감가상각비 한도 금액(차량마다 800만원, 2027.1.1. 이후 취득분 1,000만원·700만원)을 넘는 금액 이월, §27의2④)은 이 계산기에 넣지 않았습니다.');
  return { 차량: list, 합계: tot, 요약: { 손금불산입: tot['㊱손금불산입'] || 0, 전기이월손금추인: tot['㊺손금추인'] || 0, 차기이월: tot['㊻차기이월'] || 0 } };
}

// i: { 기업업무추진비:{…}, 기부금:{…}, 승용차:{…} } — 있는 것만 셈
function bizAdjCalc(i) {
  i = i || {}; var out = { notes: [], warn: [] }, r = { ok: true, 세목: '세무조정 한도', 판: BIZADJ_VERSION_ };
  try {
    if (i.기업업무추진비) r.기업업무추진비 = baEnt_(i.기업업무추진비, out);
    if (i.기부금) r.기부금 = baDon_(i.기부금, out);
    if (i.승용차) r.승용차 = baCar_(i.승용차, out);
  } catch (e) { return { ok: false, error: '세무조정 한도 계산 중 오류: ' + e.message, 판: BIZADJ_VERSION_ }; }
  if (!r.기업업무추진비 && !r.기부금 && !r.승용차) return { ok: false, error: '기업업무추진비·기부금·승용차 가운데 하나는 넣어 주셔야 합니다.', 판: BIZADJ_VERSION_ };
  var addIn = (r.기업업무추진비 ? r.기업업무추진비.손금불산입 : 0) + (r.승용차 ? r.승용차.요약.손금불산입 : 0), subIn = r.승용차 ? r.승용차.요약.전기이월손금추인 : 0;
  r.요약 = { 익금산입_손금불산입: addIn, 손금산입: subIn, 기부금한도초과: r.기부금 ? r.기부금.요약.한도초과액 : 0, 기부금이월손금산입: r.기부금 ? r.기부금.요약.이월손금산입 : 0 };
  r.법인세에 = { 익금산입에_더함: addIn, 손금산입에_더함: subIn, 기부금한도초과: r.요약.기부금한도초과, 기부금이월손금산입: r.요약.기부금이월손금산입,
    말: '법인세 계산(제3호)의 익금산입·손금산입은 위하고 조정 합계에 이 줄이 이미 들어 있으면 더하지 않습니다 — 들어 있지 않은 것만 더하십시오. 기부금 칸은 제3호 ⑩⑤·⑩⑥에 그대로.' };
  if (r.기부금 && r.기업업무추진비) out.notes.push('기부금 ① 소득금액 계는 다른 세무조정(기업업무추진비 한도초과 등)을 모두 반영한 차가감소득금액에서 출발합니다 — 기업업무추진비 한도초과액이 차가감소득금액에 들어 있는지 보십시오.');
  out.notes.push('넣지 않은 조정: 일반 감가상각 상각범위액(내용연수·상각률 별표)·개인 사업자 기부금(소득세법 §34)·개인 업무용승용차(소득세법 §33의2) — 위하고 조정 결과를 그대로 쓰십시오.');
  r.알림 = out.notes; r.경고 = out.warn;
  return r;
}
