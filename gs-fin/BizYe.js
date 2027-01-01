// [2026-12-04] 사업 세액 엔진 — 근로소득 연말정산(원천세 둘째 묶음, 1단계)
//  세무사님 12-03 「권장대로, 커푸배」(기장조정_위하고_계획서_20261203 요소 22 「연말정산(소득·세액공제 전부)·원천징수영수증 인쇄」) → 12-04 「계속」
//  기준: 소득세법 시행규칙 [별지 제24호서식(1)] 근로소득 원천징수영수증·근로소득 지급명세서(개정 2026.3.20.) 제1쪽 ⑬~⑯·⑳·⑦①~⑦⑤ / 제2쪽 「Ⅳ. 정산명세」 ㉑~⑧⓪
//  근거: 지침 업무관리자/원천_연말정산.md(원문 인용판) · 조견표 2부-71
//   소득세법 §47·§50·§51·§51의3·§52·§55·§59·§59의2·§59의3·§59의4·§61 / 조세특례제한법 §30·§58·§76·§86의3·§87·§88의4·§91의20·§92·§95의2·§126의2·§132의2 / 조특령 §27⑧⑨
//  쓰는 곳: 금융 서버 fin_biz_ye(넥스 biz_ye_calc) · 화면 「세액계산 › 연말정산」 — 한 벌(build-app이 같은 파일을 화면에 넣음).
//  같은 서버의 BizVat.js(bvNum_·bvFloor_)·BizInc.js(biTax_·biWageDed_·biWageCreditCap_)를 그대로 씀.
//  넣은 금액 그대로 받는 칸(요건·금액 판단은 서류로 — 계산기는 한도·율만): 개인연금저축(㊲)·투자조합출자(㊵)·고용유지(㊸)·그 밖 세액감면(㊿·52)·납세조합(66)·주택차입금(67)·외국납부(68).
//  외국인근로자 단일세율 19%(2027년 발생분부터 21%, 조특법 §18의2)는 12-05 넣음 — 아래 bySingle_.
//  넣지 않은 것: 종교인소득·근로소득 외 종합소득 합산(연말정산은 근로소득만) — 알림으로 알림.
var BIZYE_VERSION_ = '2027-01-01a';
// [2027-01-01] 2027년 귀속 개정(법률 제22151호 소득세법·제22152호 조특법, 2027.1.1 시행 — 연도를 2027 이상으로 넣으면 적용, 2026년까지는 종전 그대로)
//  · 기본공제 대상 소득요건 300만원·근로만 있으면 총급여 750만원(소득세법 §50①2·3호, 부칙 §20) — 사람 수는 넣는 값이라 알림으로
//  · 출산·입양 세액공제 삭제(§59의2③, 부칙 §21) · 혼인 세액공제는 2026.12.31까지 혼인신고한 해만(조특법 §92①)
//  · 신용카드: 대중교통 40% 삭제(그 결제수단 율로), 문화체육 30%는 총급여 무관, 추가 한도 전통시장+문화체육 200만원(총급여 7천만원 초과 100만원)(조특법 §126의2②·⑪, 부칙 §68)
//  · 월세 한도 1,400만원, 청년은 2027~2029년 지급분 17%(조특법 §95의2, 부칙 §55) · 중소기업 취업자 권역별 청년 90%·그 밖 70·75·80·90%(조특법 §30①, 부칙 §12)
//  · 고향사랑 10만~20만원 1·2권역 40%·3·4권역 50%, 20만원 초과 4권역 25%(조특법 §58①, 부칙 §51) · 외국인 단일세율 21%(조특법 §18의2②, 부칙 §43)
//  · 연금계좌: 청년의 퇴직연금 납입액 15%(소득세법 §59의3①, 부칙 §10), ISA 전환 한도 300만원은 직전 2개 과세기간에 쓴 것을 뺌(④2호)
//  · 장기주택저당: 2027년부터 차입한 것은 실제 거주해야 함(§52⑤3호, 시행 전 차입분은 2029년 지급이자까지 종전 — 부칙 §8②) · 주택임차차입금 배우자 추가 공제(§52⑦, 부칙 §9)
//  청년·권역·실제 거주 등 「대통령령으로 정하는」 것은 시행령이 나오기 전 — 해당 여부를 사람이 넣는다.

// 소득세법 §52⑤⑥ 장기주택저당차입금 이자 공제한도(2012년 이후 차입분)
var BY_MORT_CAP_ = { '고정·비거치(15년+)': 20000000, '고정 또는 비거치(15년+)': 18000000, '그 밖(15년+)': 8000000, '고정 또는 비거치(10~15년)': 6000000 };
// 2012.1.1 전에 빌린 장기주택저당차입금 — 종전 한도(법제처 연혁 원문 12-04 확인)
//  · 2004~2011년 차입: 법률 제11146호(2011.12.31) 부칙 제17조 「2012년 1월 1일 전에 차입한 … 당초의 상환기간이 끝날 때까지는 종전의 규정에 따른다」 →
//    종전 §52⑤ 단서 「연 1천만원(장기주택저당차입금이 대통령령으로 정하는 요건을 충족하면 1천500만원)」, 종전 시행령 §112⑧ 「상환기간이 30년 이상인 경우」
//  · 2003년 이전 차입: 법률 제7006호(2003.12.30) 부칙 제15조 「종전의 규정에 의한다. 다만, … 상환기간이 15년 이상인 경우에는 … "연 600만원"을 "연 1천만원"으로 보고」
//  · 법률 제19933호(2023.12.31) 부칙 제16조②2호 — 2024년 이후 지급하는 이자는 개정 한도(BY_MORT_CAP_)를 적용하되, 2012.1.1 전 차입분은 종전 규정이 유리하면 종전 → 둘 중 큰 쪽
var BY_MORT_OLD_ = { '2004~2011년 차입·상환 15~29년': 10000000, '2004~2011년 차입·상환 30년 이상': 15000000, '2003년 이전 차입·상환 10~14년': 6000000, '2003년 이전 차입·상환 15년 이상': 10000000 };

function byK_(x) { return Number(x || 0).toLocaleString('ko-KR'); }
function byNum_(x) { return Math.max(0, bvNum_(x)); }
function byFl_(x) { x = bvNum_(x); return bvFloor_(x >= 0 ? x + 1e-6 : x - 1e-6); }

// 조세특례제한법 §126의2 신용카드 등 사용금액 소득공제 — ②(2026년 사용분이라 7호 0)·⑩·⑪
function byCard_(g, k, y) {
  var cr = byNum_(k.신용), db = byNum_(k.직불현금), cu = byNum_(k.문화체육), mk = byNum_(k.전통시장), tr = byNum_(k.대중교통), kids = byNum_(k.자녀등);
  var low = g <= 70000000, notes = [], n27 = Number(y) >= 2027;
  if (n27 && tr > 0) { var trDb = Math.min(tr, byNum_(k.대중교통직불)); db += trDb; cr += tr - trDb; notes.push('2027년 사용분부터 대중교통 40%가 없어져(조특법 §126의2②2호 삭제) 대중교통 ' + tr.toLocaleString() + '원을 직불·현금 ' + trDb.toLocaleString() + '원(30%)·신용카드 ' + (tr - trDb).toLocaleString() + '원(15%)으로 셈 — 직불·현금 몫은 「대중교통 가운데 직불·현금」 칸에'); tr = 0; }
  if (!n27 && !low && cu > 0) { var cuDb = Math.min(cu, byNum_(k.문화체육직불)); db += cuDb; cr += cu - cuDb; notes.push('총급여 7천만원 초과라 문화체육사용분 ' + cu.toLocaleString() + '원은 따로 30%가 아님 — 그 가운데 직불·현금 ' + cuDb.toLocaleString() + '원은 직불카드등사용분(30%), 나머지 ' + (cu - cuDb).toLocaleString() + '원은 신용카드사용분(15%)으로 셈(조특법 §126의2②4호·5호' + (cuDb ? '' : ' — 직불·현금 몫은 「그 가운데 직불·현금」 칸에') + ')'); cu = 0; }
  var cu30 = low || n27; // 문화체육 30% — 2027년부터 총급여 무관(§126의2②3호)
  var total = cr + db + cu + mk + tr, min = byFl_(g * 0.25);
  var r = { 사용합계: total, 최저사용금액: min, 공제: 0, 기본한도: 0, 추가: 0, 줄: [], 알림: notes };
  if (total <= min) { r.알림.push('신용카드 등 사용액 ' + total.toLocaleString() + '원이 총급여 25%(' + min.toLocaleString() + '원) 이하 — 공제 없음(§126의2①)'); return r; }
  var p1 = mk * 0.4, p2 = tr * 0.4, p3 = cu30 ? cu * 0.3 : 0, p4 = db * 0.3, p5 = cr * 0.15;
  var sub; // 6호
  if (min <= cr) sub = min * 0.15;
  else if (min <= cr + db + (cu30 ? cu : 0)) sub = cr * 0.15 + (min - cr) * 0.3;
  else sub = cr * 0.15 + (db + (cu30 ? cu : 0)) * 0.3 + (min - cr - db - (cu30 ? cu : 0)) * 0.4;
  var amt = Math.max(0, byFl_(p1 + p2 + p3 + p4 + p5 - sub));
  var cap = low ? (kids >= 2 ? 4000000 : kids === 1 ? 3500000 : 3000000) : (kids >= 2 ? 3000000 : kids === 1 ? 2750000 : 2500000); // ⑩
  var base = Math.min(amt, cap), extra = 0;
  if (amt > cap && n27) extra = Math.min(amt - cap, byFl_(p1 + p3), low ? 2000000 : 1000000); // 2027년 — §126의2⑪1호 「제2항제1호 및 제3호」
  else if (amt > cap) extra = Math.min(amt - cap, low ? Math.min(byFl_(p1 + p2 + p3), 3000000) : Math.min(byFl_(p1 + p2), 2000000)); // ⑪1호(2호 2024년분은 0)
  r.공제 = base + extra; r.기본한도 = cap; r.추가 = extra;
  r.줄 = [['전통시장 40%', mk, byFl_(p1)], ['대중교통 40%', tr, byFl_(p2)], ['문화체육 30%', cu, byFl_(p3)], ['직불·현금 30%', db, byFl_(p4)], ['신용카드 15%', cr, byFl_(p5)], ['최저사용금액분 빼기', min, -byFl_(sub)]];
  return r;
}

// p: 한 사람 — 화면·넥스가 같은 모양으로 넣음(아래 bizYeCalc 주석)
function byPerson_(p, mode, y) {
  p = p || {}; var n27 = Number(y) >= 2027, n = byNum_, notes = [], warn = [], c = {}, rows = [];
  function put(k, v, name, basis) { v = byFl_(v); c[k] = v; rows.push({ 칸: k, 이름: name, 금액: v, 근거: basis || '' }); return v; }
  var W = p.급여 || {}, H = p.인적 || {}, PI = p.연금보험료 || {}, SI = p.보험료 || {}, HO = p.주택 || {}, O = p.그밖 || {}, RD = p.감면 || {}, CR = p.세액공제 || {}, PRE = p.기납부 || {};
  var std = mode === '표준';

  // ── 근무처별 소득 ⑬~⑯ · 비과세 ⑳
  var cur = W.주현 || {}, prevs = Array.isArray(W.종전) ? W.종전 : [];
  function wsum(x) { x = x || {}; return n(x.급여) + n(x.상여) + n(x.인정상여) + n(x.주식매수) + n(x.우리사주인출) + n(x.임원퇴직초과) + n(x.직무발명); }
  var curG = wsum(cur), prevG = prevs.reduce(function (s, x) { return s + wsum(x); }, 0), gross = curG + prevG;
  var nontax = n(W.비과세계) + prevs.reduce(function (s, x) { return s + n(x.비과세); }, 0);
  if (gross <= 0) return { ok: false, error: '총급여(과세분)를 넣으세요 — 급여·상여 등(비과세 제외).' };
  var g = put('㉑', gross, '총급여(⑯ — 주현 ' + byK_(curG) + (prevG ? ' + 종전 ' + byK_(prevG) : '') + ')', '§20②');
  var wd = put('㉒', biWageDed_(g), '근로소득공제', '§47①·③');
  var wa = put('㉓', Math.max(0, g - wd), '근로소득금액(㉑−㉒)', '§20②');

  // ── 종합소득공제 — 인적(§50·§51 — §51④ 근로소득금액 한도)
  var dep = n(H.부양가족), spouse = H.배우자 ? 1 : 0;
  var basic = (1 + spouse + dep) * 1500000;
  if (n27) notes.push('2027년 귀속 — 배우자·부양가족은 연 소득금액 300만원(근로소득만 있으면 총급여 750만원)까지 기본공제(소득세법 §50①2·3호, 2026년까지는 100만원·500만원)');
  var add = n(H.경로) * 1000000 + n(H.장애인) * 2000000, wom = 0, sp = 0;
  if (H.한부모) sp = 1000000; else if (H.부녀자) { if (wa <= 30000000) wom = 500000; else notes.push('부녀자공제는 종합소득금액 3천만원 이하만(§51①3호) — 근로소득금액 ' + wa.toLocaleString() + '원이라 뺌'); }
  if (H.한부모 && H.부녀자) notes.push('부녀자·한부모 둘 다 해당이면 한부모만(§51① 단서)');
  var human = basic + add + wom + sp, humanOk = Math.min(human, wa);
  if (humanOk < human) notes.push('인적공제 ' + human.toLocaleString() + '원 중 근로소득금액만큼만(§51④)');
  put('㉔', 1500000, '기본공제 본인', '§50①1호'); put('㉕', spouse * 1500000, '기본공제 배우자', '§50①2호'); put('㉖', dep * 1500000, '기본공제 부양가족(' + dep + '명)', '§50①3호');
  put('㉗', n(H.경로) * 1000000, '경로우대(' + n(H.경로) + '명)', '§51①1호'); put('㉘', n(H.장애인) * 2000000, '장애인(' + n(H.장애인) + '명)', '§51①2호');
  put('㉙', wom, '부녀자', '§51①3호'); put('㉚', sp, '한부모가족', '§51①6호');
  var left = wa - humanOk;

  // ── 연금보험료(§51의3) — 넘는 몫은 §51의3③으로 없는 것
  var piItems = [['㉛', '국민연금보험료', PI.국민], ['㉜가', '공무원연금', PI.공무원], ['㉜나', '군인연금', PI.군인], ['㉜다', '사립학교교직원연금', PI.사학], ['㉜라', '별정우체국연금', PI.우체국]];
  var piSum = 0; piItems.forEach(function (x) { var v = Math.min(n(x[2]), Math.max(0, left - piSum)); piSum += v; put(x[0], v, x[1] + (n(x[2]) > v ? '(대상 ' + n(x[2]) + ')' : ''), '§51의3①·③'); });
  left -= piSum;

  // ── 특별소득공제(§52) — 표준세액공제를 고르면 신청하지 않은 것(§59의4⑨1호)
  var hi = std ? 0 : Math.min(n(SI.건강), left); left -= hi; put('㉝가', hi, '건강보험료(노인장기요양 포함)', '§52①');
  var ei = std ? 0 : Math.min(n(SI.고용), left); left -= ei; put('㉝나', ei, '고용보험료', '§52①');
  var savWant = 0, savNote = '';
  var sv = O.청약 || {};
  var savPay = n(sv.청약저축) + n(sv.주택청약종합저축) + n(sv.근로자주택마련);
  if (savPay > 0) { if (g > 70000000) savNote = '주택청약종합저축 공제는 총급여 7천만원 이하만(조특법 §87②)'; else savWant = Math.min(savPay, 3000000) * 0.4; }
  var rentD = 0, mortD = 0, savD = 0;
  if (!std) {
    rentD = Math.min(byFl_(n(HO.임차원리금) * 0.4), 4000000);
    if (n27 && n(HO.세대주임차공제대상) > 0) { var rs = Math.min(rentD, Math.max(0, 4000000 - n(HO.세대주임차공제대상))); notes.push('세대주의 배우자 추가 공제 — 세대주 공제대상 ' + n(HO.세대주임차공제대상).toLocaleString() + '원과 합쳐 400만원까지라 ' + rs.toLocaleString() + '원(소득세법 §52⑦ — 주소를 달리하는 등 시행령 요건 확인)'); rentD = rs; }
    var mort = n(HO.저당이자), mcap = 0;
    if (mort > 0) {
      var mNew = BY_MORT_CAP_[HO.저당종류] || 0, mOld = BY_MORT_OLD_[HO.저당옛차입] || 0;
      mcap = HO.저당한도 ? n(HO.저당한도) : Math.max(mNew, mOld);
      if (!HO.저당한도 && mOld) notes.push('장기주택저당차입금 — 2012.1.1 전 차입분(' + HO.저당옛차입 + '): 종전 한도 ' + mOld.toLocaleString() + '원' + (mNew ? '과 개정 한도 ' + mNew.toLocaleString() + '원 가운데 큰 쪽' : '') + '(법률 제19933호 부칙 제16조②2호 단서 · ' + (/2003/.test(HO.저당옛차입) ? '법률 제7006호 부칙 제15조' : '법률 제11146호 부칙 제17조·종전 §52⑤ 단서') + ') — 당초 상환기간이 끝날 때까지');
      if (!mcap) { warn.push('장기주택저당차입금 이자 — 종류(상환기간·고정금리·비거치)를 고르거나, 2012년 전에 빌린 것이면 「2012년 전 차입분」을 고르세요(§52⑤⑥·부칙).'); mcap = 0; }
      mortD = Math.max(0, Math.min(mort, mcap - rentD));
      if (n27 && HO.저당2027이후차입) { if (HO.저당비거주) { mortD = 0; notes.push('2027.1.1 이후 빌린 장기주택저당차입금인데 과세기간 종료일 현재 그 주택에 살지 않아 공제 없음(소득세법 §52⑤3호 — 취학·요양·근무 등 시행령 사유면 예외)'); } else notes.push('2027.1.1 이후 빌린 장기주택저당차입금은 세대주도 과세기간 종료일 현재 실제 거주해야 공제(소득세법 §52⑤3호)'); }
      else if (Number(y) >= 2030 && HO.저당비거주) { mortD = 0; notes.push('2030년 지급이자부터는 2027.1.1 전 차입분도 실제 거주해야 공제(소득세법 §52⑤3호·법률 제22151호 부칙 §8②)'); }
    }
    savD = Math.max(0, Math.min(byFl_(savWant), 4000000 - rentD, mort > 0 ? mcap - rentD - mortD : Infinity));
    var hsum = rentD + mortD;
    if (hsum > left) { var cut = hsum - left; var mc = Math.min(mortD, cut); mortD -= mc; rentD -= (cut - mc); notes.push('주택자금 공제가 남은 소득금액을 넘어 ' + cut.toLocaleString() + '원은 없는 것(§52⑧)'); }
    left -= rentD + mortD;
  } else savD = Math.min(byFl_(savWant), 4000000);
  put('㉞가', rentD, '주택임차차입금 원리금상환액(×40%, 청약과 합쳐 400만원)', '§52④');
  put('㉞나', mortD, '장기주택저당차입금 이자상환액' + (HO.저당종류 ? '(' + HO.저당종류 + ')' : ''), '§52⑤⑥');
  var spec = hi + ei + rentD + mortD;
  put('㉟', spec, '특별소득공제 계', '§52⑩');
  var sub36 = put('㊱', wa - humanOk - piSum - spec, '차감소득금액(㉓−인적−연금보험료−㉟)', '');

  // ── 그 밖의 소득공제(조특법) ㊲~㊺ — 차감소득금액 한도
  var left2 = sub36;
  function og(k, name, v, basis) { v = Math.max(0, Math.min(byFl_(v), left2)); left2 -= v; return put(k, v, name, basis); }
  var d37 = og('㊲', '개인연금저축(넣은 공제액)', O.개인연금저축, '구 조특법 §86 — 2000년 이전 가입분 [넣은 금액]');
  var yu = 0;
  if (n(O.노란우산) > 0) {
    if (!O.법인대표 || g > 80000000) notes.push('소기업·소상공인 공제부금은 근로소득자 중 법인 대표자·총급여 8천만원 이하만(조특법 §86의3①) — 뺌');
    else { var tier = wa <= 40000000 ? 6000000 : wa <= 60000000 ? 5000000 : wa <= 100000000 ? 4000000 : 2000000; yu = Math.min(n(O.노란우산), tier); }
  }
  var d38 = og('㊳', '소기업·소상공인 공제부금', yu, '조특법 §86의3①');
  if (savNote) notes.push(savNote);
  var d39 = og('㊴', '주택마련저축(청약 ×40%, 납입 300만원 한도)', savD, '조특법 §87②·소득세법 §52④ 단서');
  var d40 = og('㊵', '투자조합출자 등(넣은 공제액)', O.투자조합, '조특법 §16 [넣은 금액]');
  var card = byCard_(g, O.카드 || {}, y);
  card.알림.forEach(function (x) { notes.push(x); });
  var d41 = og('㊶', '신용카드 등 사용액(한도 ' + card.기본한도.toLocaleString() + (card.추가 ? ' + 추가 ' + card.추가.toLocaleString() : '') + ')', card.공제, '조특법 §126의2');
  var wsj = Math.min(n(O.우리사주), O.우리사주벤처 ? 15000000 : 4000000);
  var d42 = og('㊷', '우리사주조합 출연금', wsj, '조특법 §88의4①');
  var d43 = og('㊸', '고용유지 중소기업 근로자(넣은 공제액, 한도 1천만원)', Math.min(n(O.고용유지), 10000000), '조특법 §30의3③');
  var yt = 0; if (n(O.청년형) > 0) { if (g > 80000000) notes.push('청년형 장기집합투자증권저축은 총급여 8천만원 초과면 공제 없음(조특법 §91의20②1호)'); else yt = Math.min(n(O.청년형), 6000000) * 0.4; }
  var d44 = og('㊹', '청년형 장기집합투자증권저축(×40%)', yt, '조특법 §91의20①');
  var otherSum = put('㊺', d37 + d38 + d39 + d40 + d41 + d42 + d43 + d44, '그 밖의 소득공제 계', '');
  // ── 종합한도(조특법 §132의2 — 보험료 공제 빼고 주택자금·노란우산·청약·투자조합(일부)·우리사주·신용카드)
  var d40ex = Math.min(d40, byNum_(O.투자조합한도밖)); // §132의2①3호 괄호 — §16①3·4·6호 출자·투자분은 종합한도에 안 넣음
  var capBase = rentD + mortD + d38 + d39 + (d40 - d40ex) + d41 + d42;
  var over = put('㊻', Math.max(0, capBase - 25000000), '소득공제 종합한도 초과액(2,500만원)', '조특법 §132의2①');
  if (d40 > 0) notes.push('투자조합출자 공제 가운데 조특법 §16①3·4·6호 출자·투자분 ' + d40ex.toLocaleString() + '원은 종합한도(2,500만원)에 넣지 않음(§132의2①3호 괄호)' + (d40ex ? '' : ' — 그런 출자분이 있으면 「그 가운데 종합한도 밖」 칸에'));
  var base = put('㊼', Math.max(0, sub36 - otherSum + over), '종합소득 과세표준(㊱−㊺+㊻)', '');
  var tax = put('㊽', biTax_(base).세액, '산출세액', '§55①');

  // ── 세액감면 ㊾~53
  var redu = 0, sme = RD.중소기업취업 || {};
  put('㊾', Math.min(n(RD.소득세법), tax), '「소득세법」 감면(넣은 금액)', '');
  put('㊿', Math.min(n(RD.조특법), tax), '「조세특례제한법」 감면(넣은 금액, 제30조 제외)', '');
  var smeD = 0, smePct = n(sme.율) === 90 ? 90 : 70;
  if (n(sme.대상급여) > 0) {
    var sr = n(sme.율), rate = sr === 90 ? 0.9 : n27 && (sr === 75 || sr === 80) ? sr / 100 : 0.7;
    if (n27) notes.push('중소기업 취업자 감면(2027년~) — 청년 90%(1권역 5년·2권역 6년·3권역 7년·4권역 10년), 그 밖 3년 1권역 70%·2권역 75%·3권역 80%·4권역 90%(조특법 §30①, 사업장 소재지 기준). 권역은 시행령으로 정함');
    else if (sr === 75 || sr === 80) warn.push('중소기업 취업자 감면율 ' + sr + '%는 2027년 귀속부터 — 70%로 셈');
    smePct = Math.round(rate * 100);
    smeD = Math.min(byFl_(tax * Math.min(1, n(sme.대상급여) / g) * rate), 2000000); // 조특령 §27⑧(연말정산은 근로소득금액 = 종합소득금액)
  }
  put('51', smeD, '「조세특례제한법」 제30조 중소기업 취업자(' + smePct + '%, 한도 200만원)', '조특법 §30①·조특령 §27⑧');
  put('52', Math.min(n(RD.조세조약), tax), '조세조약(넣은 금액)', '');
  redu = Math.min(tax, c['㊾'] + c['㊿'] + smeD + c['52']);
  put('53', redu, '세액감면 계', '§61③');

  // ── 세액공제 54~70 — 차례대로 남은 세액 안에서
  var credit = 0, room = tax - redu, rest = { 기부이월: 0 };
  var r61 = Math.max(0, tax), used61 = 0;     // §61② 공제기준산출세액 — 자녀·연금계좌·특별·정치·고향·우리사주기부 합계(연말정산은 산출세액)
  var r611 = Math.max(0, tax), used611 = 0;   // §61① 보험·의료·교육·월세 합계 ≤ 근로소득 산출세액
  function take(k, name, want, basis, in61, in611) {
    want = Math.max(0, byFl_(want)); var cap = Math.max(0, room);
    if (in61) cap = Math.min(cap, Math.max(0, r61 - used61));
    if (in611) cap = Math.min(cap, Math.max(0, r611 - used611));
    var got = Math.min(want, cap); room -= got; credit += got; if (in61) used61 += got; if (in611) used611 += got;
    put(k, got, name + (got < want ? '(계산 ' + want.toLocaleString() + ')' : ''), basis + (in611 ? '·§61①' : '') + (in61 ? '·§61②' : '')); return got;
  }
  function take61(k, name, want, basis) { return take(k, name, want, basis, true, false); }
  function take611(k, name, want, basis) { return take(k, name, want, basis, true, true); }
  // 근로소득세액공제 — §59①·② · 감면이 있으면 조특령 §27⑨
  var w1 = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
  if (smeD > 0 && tax > 0) w1 = w1 * (1 - smeD / tax);
  take('54', '근로소득세액공제', Math.min(byFl_(w1), biWageCreditCap_(g)), '§59①②' + (smeD ? '·조특령 §27⑨' : ''));
  take('55', '혼인세액공제', CR.혼인 && !n27 ? 500000 : 0, '조특법 §92①(2026.12.31 이전 혼인신고, 1회)');
  if (CR.혼인 && n27) notes.push('혼인 세액공제는 2026.12.31까지 혼인신고한 사람이 그 신고한 해에만(조특법 §92①) — ' + y + '년은 없음');
  var kids = n(CR.자녀), kc = kids <= 0 ? 0 : kids === 1 ? 250000 : kids === 2 ? 550000 : 550000 + (kids - 2) * 400000;
  var bc = n(CR.출산첫째) * 300000 + n(CR.출산둘째) * 500000 + n(CR.출산셋째) * 700000;
  if (n27 && bc > 0) { bc = 0; notes.push('출산·입양 세액공제는 2027.1.1 이후 출산·입양분부터 없어짐(소득세법 §59의2③ 삭제 — 2026년까지 출산·입양한 것은 그 해 귀속에서 공제)'); }
  take61('56가', '자녀세액공제(' + kids + '명)', kc, '§59의2①');
  take61('56나', '출산·입양(첫째 ' + n(CR.출산첫째) + '·둘째 ' + n(CR.출산둘째) + '·셋째 이상 ' + n(CR.출산셋째) + ')', bc, '§59의2③');
  // 특별세액공제 — 표준을 고르면 안 함
  var spIns = 0, spMed = 0, spEdu = 0, spGive = 0, pol = 0, home = 0, monthly = 0;
  var IN = CR.보험 || {}, ME = CR.의료 || {}, ED = CR.교육 || [], GV = CR.기부 || {};
  var insG = Math.min(n(IN.일반), 1000000), insD = Math.min(n(IN.장애인), 1000000);
  rows.push({ 칸: '60 대상', 이름: '보험료 공제대상 — 보장성 ' + byK_(insG) + ' · 장애인전용 ' + byK_(insD), 금액: std ? 0 : insG + insD, 근거: '§59의4①' });
  spIns += take611('60가', '보장성보험료(12%)', std ? 0 : insG * 0.12, '§59의4①2호');
  spIns += take611('60나', '장애인전용보장성(15%)', std ? 0 : insD * 0.15, '§59의4①1호');
  // 의료비 §59의4② — 총급여 3% 문턱을 차례대로
  var th = g * 0.03, m1 = n(ME.일반), m2 = n(ME.본인등), m3 = n(ME.미숙아), m4 = n(ME.난임);
  var a1 = Math.min(Math.max(0, m1 - th), 7000000), lack = Math.max(0, th - m1);
  var a2 = Math.max(0, m2 - lack); lack = Math.max(0, lack - m2);
  var a3 = Math.max(0, m3 - lack); lack = Math.max(0, lack - m3);
  var a4 = Math.max(0, m4 - lack);
  var medCr = a1 * 0.15 + a2 * 0.15 + a3 * 0.2 + a4 * 0.3;
  rows.push({ 칸: '61 대상', 이름: '의료비 공제대상 — 일반 ' + byK_(byFl_(a1)) + '(700만원 한도) · 본인·6세 이하·65세 이상·장애인 등 ' + byK_(byFl_(a2)) + ' · 미숙아 ' + byK_(byFl_(a3)) + ' · 난임 ' + byK_(byFl_(a4)) + ' (총급여 3% ' + byK_(byFl_(th)) + ')', 금액: std ? 0 : byFl_(a1 + a2 + a3 + a4), 근거: '§59의4②' });
  spMed = take611('61', '의료비', std ? 0 : medCr, '§59의4②');
  // 교육비 §59의4③ — 1명당 한도
  var edu = 0; (Array.isArray(ED) ? ED : []).forEach(function (e) {
    var a = n(e.금액), cap = e.구분 === '대학생' ? 9000000 : (e.구분 === '취학전' || e.구분 === '초중고') ? 3000000 : Infinity; edu += Math.min(a, cap);
  });
  rows.push({ 칸: '62 대상', 이름: '교육비 공제대상(본인·장애인 특수교육 한도 없음, 대학생 900만원·취학전/초중고 300만원 1명당)', 금액: std ? 0 : edu, 근거: '§59의4③' });
  spEdu = take611('62', '교육비(15%)', std ? 0 : edu * 0.15, '§59의4③');
  // 기부금 — 정치자금(조특 §76)·고향사랑(조특 §58)은 표준을 골라도 공제, 특례·우리사주·일반은 §59의4④
  var pv = n(GV.정치자금);
  var pol1 = Math.min(pv, 100000) * 100 / 110, pol2x = Math.max(0, pv - 100000), pol2 = Math.min(pol2x, 30000000) * 0.15 + Math.max(0, pol2x - 30000000) * 0.25;
  pol += take61('63가1', '정치자금 10만원 이하(100/110)', pol1, '조특법 §76①');
  pol += take61('63가2', '정치자금 10만원 초과(15%·3천만원 넘는 몫 25%)', pol2, '조특법 §76①');
  var hm3 = n27 ? n(GV.고향사랑3권역) : 0, hm4 = n27 ? n(GV.고향사랑4권역) : 0, hAll = n(GV.고향사랑) + n(GV.고향사랑재난) + hm3 + hm4;
  if (!n27 && n(GV.고향사랑3권역) + n(GV.고향사랑4권역) > 0) { hAll += n(GV.고향사랑3권역) + n(GV.고향사랑4권역); notes.push('고향사랑 권역별 율은 2027.1.1 이후 기부분부터 — 종전 율로 셈'); }
  var hv = Math.min(hAll, 20000000), hMid = hm3 + hm4 > 0 && n(GV.고향사랑) === 0 ? 0.5 : 0.4, hDis = Math.min(n(GV.고향사랑재난), Math.max(0, hv - 200000));
  var h1 = Math.min(hv, 100000) * 100 / 110, h2 = Math.max(0, Math.min(hv, 200000) - 100000) * hMid, h3all = Math.max(0, hv - 200000), h3d = Math.min(hDis, h3all), h3 = h3all - h3d, h34 = Math.min(hm4, h3); h3 -= h34;
  if (n27 && hm3 + hm4 > 0 && n(GV.고향사랑) + n(GV.고향사랑재난) > 0) warn.push('권역이 다른 지방자치단체 여러 곳에 기부 — 어느 기부금부터 10만·20만원 구간에 넣을지는 시행령으로 정함(조특법 §58④, 시행령 전) — 10만~20만원 ' + Math.round(hMid * 100) + '%, 20만원 초과는 높은 율부터 셈한 잠정값');
  if (hAll > 20000000) notes.push('고향사랑 기부금은 2천만원까지만 세액공제(조특법 §58①3호)');
  home += take61('63나1', '고향사랑 10만원 이하(100/110)', h1, '조특법 §58①1호');
  home += take61('63나2', '고향사랑 10만원 초과 20만원 이하(' + Math.round(hMid * 100) + '%)', h2, '조특법 §58①2호');
  home += take61('63나3', '고향사랑 20만원 초과 일반(15%)', h3 * 0.15, '조특법 §58①3호');
  if (h34 > 0) home += take61('63나3-4', '고향사랑 20만원 초과 4권역(25%)', h34 * 0.25, '조특법 §58①3호다목');
  home += take61('63나4', '고향사랑 20만원 초과 특별재난지역(30%)', h3d * 0.3, '조특법 §58①3호 괄호');
  var gIncome = wa; // 연말정산 — 소득금액 = 근로소득금액(§59의4④2호 「소득금액」)
  var tk = Math.min(n(GV.특례), gIncome), afterT = Math.max(0, gIncome - tk);
  var wj = Math.min(n(GV.우리사주), byFl_(afterT * 0.3));
  // §59의4④2호 — 종교단체 기부가 있으면 한도 = 소득금액×10% + min(소득금액×20%, 종교단체 외), 없으면 30%. 종교단체 외부터 채움.
  var gnr = n(GV.일반), rel = n(GV.종교);
  var gLim = rel > 0 ? byFl_(afterT * 0.1) + Math.min(byFl_(afterT * 0.2), gnr) : byFl_(afterT * 0.3);
  var gOk = Math.min(gnr, gLim), rOk = Math.min(rel, Math.max(0, gLim - gOk));
  var lost = (n(GV.특례) - tk) + (gnr - gOk) + (rel - rOk), wjLost = n(GV.우리사주) - wj;
  if (lost > 0) notes.push('특례·일반기부금 가운데 한도를 넘은 ' + lost.toLocaleString() + '원은 다음 과세기간 개시일부터 10년 안에 끝나는 과세기간에 이월해 공제(소득세법 §61② 단서 — §59의4④2호 한도 초과분)');
  if (wjLost > 0) notes.push('우리사주조합기부금 가운데 한도(조특법 §88의4⑬2호)를 넘은 ' + wjLost.toLocaleString() + '원은 이월하지 않음 — §61② 단서의 이월은 §59의4④2호 한도 초과분과 산출세액을 넘어 공제받지 못한 기부금만');
  var gb = [['63다', '특례기부금', tk], ['63라', '우리사주조합기부금', wj], ['63마', '일반기부금(종교단체 외)', gOk], ['63바', '일반기부금(종교단체)', rOk]], acc = 0;
  gb.forEach(function (x) {
    var a = std ? 0 : x[2], lo = Math.max(0, Math.min(a, 10000000 - acc)), hiA = a - lo; acc += a;
    rows.push({ 칸: x[0] + ' 대상', 이름: x[1] + ' 공제대상금액', 금액: a, 근거: '§59의4④·조특법 §88의4⑬' });
    spGive += take61(x[0], x[1] + '(15% · 1천만원 넘는 몫 30%)', lo * 0.15 + hiA * 0.3, '§59의4④');
  });
  if (std) notes.push('표준세액공제를 고른 셈 — 특별소득공제(보험료·주택자금)·특별세액공제(보험·의료·교육·기부)·월세는 신청하지 않은 것으로 셈(§59의4⑨1호)');
  var tSp = spIns + spMed + spEdu + pol + home + spGive;
  put('64', tSp, '특별세액공제 계(보험·의료·교육·기부)', '§59의4');
  take('65', '표준세액공제', std ? 130000 : 0, '§59의4⑨1호');
  take('66', '납세조합공제(넣은 금액)', CR.납세조합, '§150');
  take('67', '주택차입금(넣은 금액)', CR.주택차입금, '조특법 §98의3 등 [넣은 금액]');
  take('68', '외국납부(넣은 금액)', CR.외국납부, '§57');
  // 월세 — 조특법 §95의2(총급여 8천만원 이하·종합소득금액 7천만원 이하, 5,500만원 이하·4,500만원 이하 17%)
  var mLim = n27 ? 14000000 : 10000000; // 조특법 §95의2① 단서 — 2027.1.1 이후 지급분 1,400만원(법률 제22152호 부칙 §55)
  if (n27 && n(CR.세대주월세) > 0) { mLim = Math.max(0, mLim - n(CR.세대주월세)); notes.push('세대주의 배우자 월세 — 세대주 월세와 합쳐 1,400만원까지(조특법 §95의2②)'); }
  var mYoung = n27 && Number(y) <= 2029 && !!CR.월세청년, mw = Math.min(n(CR.월세), mLim), mr = 0;
  if (mw > 0 && !std) { if (g > 80000000 || wa > 70000000) notes.push('월세 세액공제는 총급여 8천만원 이하(종합소득금액 7천만원 이하)만(조특법 §95의2①)'); else mr = mYoung || (g <= 55000000 && wa <= 45000000) ? 0.17 : 0.15; }
  rows.push({ 칸: '69 대상', 이름: '월세액 공제대상(' + (n27 ? (mLim / 10000).toLocaleString() + '만원' : '1천만원') + ' 한도)', 금액: mr ? mw : 0, 근거: '조특법 §95의2①' });
  monthly = take('69', '월세액(' + Math.round(mr * 100) + '%)', mw * mr, '조특법 §95의2①', false, true);
  // 연금계좌 — §59의3 (근로소득만: 총급여 5,500만원 이하 15%) · §61③ 감면·공제가 산출세액을 넘으면 연금계좌부터 받지 않은 것 → 맨 뒤에 셈
  var PA = CR.연금계좌 || {}, prate = g <= 55000000 ? 0.15 : 0.12;
  var savA = Math.min(n(PA.연금저축), 6000000), retA = n(PA.과기공) + n(PA.근퇴);
  var room900 = Math.max(0, 9000000 - savA), retOk = Math.min(retA, room900);
  var kgk = Math.min(n(PA.과기공), retOk), kt = retOk - kgk;
  var isaCap = n27 ? Math.max(0, 3000000 - n(PA.ISA직전2년공제)) : 3000000; // 2027년 납입분부터 직전 2개 과세기간에 쓴 금액을 뺌(§59의3④2호)
  var isa = n(PA.ISA전환) > 0 ? Math.min(byFl_(n(PA.ISA전환) * 0.1), isaCap) : 0, rrate = n27 && PA.청년 ? 0.15 : prate; // 청년의 퇴직연금계좌 납입액 15%(§59의3①)
  if (n27 && isa > 0 && PA.ISA직전2년공제 == null) notes.push('ISA 전환 추가 한도 300만원에서 직전 2개 과세기간에 이 한도로 공제받은 금액을 빼야 함(소득세법 §59의3④2호) — 있으면 「직전 2년에 쓴 ISA 전환 공제대상」 칸에');
  var pcSum = 0;
  [['57', '「과학기술인공제회법」 퇴직연금', kgk], ['58', '「근로자퇴직급여 보장법」 퇴직연금', kt], ['59', '연금저축(600만원 한도)', savA], ['59-1', 'ISA 만기 연금계좌 납입(10%·300만원)', isa]].forEach(function (x) {
    rows.push({ 칸: x[0] + ' 대상', 이름: x[1] + ' 공제대상금액', 금액: x[2], 근거: '§59의3①·④' });
    var xr = x[0] === '57' || x[0] === '58' ? rrate : prate;
    pcSum += take61(x[0], x[1] + ' 세액공제(' + Math.round(xr * 100) + '%)', x[2] * xr, '§59의3①');
  });
  var credSum = put('70', credit, '세액공제 계', '');
  if (tax - redu - credSum <= 0 && credit > 0) notes.push('감면·공제가 산출세액을 넘은 몫은 없는 것(§61③) — 연금계좌세액공제부터 받지 않은 것으로 봄');
  var det = put('71', Math.max(0, tax - redu - credSum), '결정세액(㊽−53−70)', '§61');
  c['80'] = g > 0 ? Math.round(det / g * 10000) / 100 : 0; rows.push({ 칸: '80', 이름: '실효세율(%) (⑦①/㉑×100)', 금액: c['80'], 근거: '' }); // 소수 둘째 자리(버림하지 않음)

  // ── 세액명세 ⑦①~⑦⑤ — 지방소득세 = 소득세의 10%(지방세법 §103의13① 「원천징수하는 소득세 … 의 100분의 10」)
  //  끝수: 서식 작성방법 16 「⑧⓪ 실효세율은 … 그 외는 소수점 이하 값은 버리며, ⑦⑤ 차감징수세액이 소액 부징수(1천원 미만을 말합니다)에 해당하는 경우 세액을 "0"으로」
  //  차감징수·환급은 국고금 수납·지급이라 10원 미만 버림 — 국고금 관리법 §47①, 지방소득세는 지방세기본법 §59(국고금 관리법 §47 준용)
  var prevTax = prevs.reduce(function (s, x) { return s + n(x.결정소득세); }, 0), prevLoc = prevs.reduce(function (s, x) { return s + n(x.결정지방); }, 0);
  var paid = bvNum_(PRE.소득세), paidLoc = bvNum_(PRE.지방소득세);
  var loc = byFl_(det * 0.1);
  function tr10(x) { return x >= 0 ? Math.floor(x / 10) * 10 : -Math.floor(-x / 10) * 10; } // 10원 미만 버림(국고금 관리법 §47① · 지방세기본법 §59)
  var due = tr10(det - prevTax - paid), dueLoc = tr10(loc - prevLoc - paidLoc);
  if (due > 0 && due < 1000) { notes.push('차감징수세액 ' + due + '원 — 1천원 미만 소액 부징수라 0(소득세법 §86 1호 · 서식 작성방법 16), 지방소득세도 소득세의 10%라 0(지방세법 §103의13①)'); due = 0; if (dueLoc > 0) dueLoc = 0; }
  if (due > 100000) notes.push('더 낼 세액(추가 납부세액)이 10만원을 넘어 2월분부터 4월분까지 나누어 원천징수할 수 있음(§137④ — 원천징수이행상황신고서 A05 분납신청·A06)');
  return { ok: true, 판: BIZYE_VERSION_, 방식: std ? '표준세액공제' : '특별공제', 칸: c, 줄: rows, 알림: notes, 경고: warn, 카드: card,
    세액명세: { 결정: { 소득세: det, 지방소득세: loc }, 종전: { 소득세: prevTax, 지방소득세: prevLoc }, 주현: { 소득세: paid, 지방소득세: paidLoc }, 차감징수: { 소득세: due, 지방소득세: dueLoc } },
    요약: { 총급여: g, 비과세: nontax, 근로소득금액: wa, 과세표준: base, 산출세액: tax, 세액감면: redu, 세액공제: credSum, 결정세액: det, 기납부: prevTax + paid, 차감징수: due, 지방소득세차감: dueLoc, 실효세율: c['80'] } };
}

// i: { 연도:2026,
//   직원: [ { 이름, 급여:{ 주현:{급여,상여,인정상여,주식매수,우리사주인출,임원퇴직초과,직무발명}, 비과세계, 종전:[{근무처,사업자번호,급여,상여,…,비과세,결정소득세,결정지방}] },
//            인적:{배우자:bool,부양가족:명,경로:명,장애인:명,부녀자:bool,한부모:bool},
//            연금보험료:{국민,공무원,군인,사학,우체국}, 보험료:{건강,고용},
//            주택:{임차원리금, 저당이자, 저당종류:BY_MORT_CAP_ 열쇠, 저당옛차입:BY_MORT_OLD_ 열쇠(2012.1.1 전 차입분), 저당한도(직접)},
//            그밖:{개인연금저축, 노란우산, 법인대표:bool, 청약:{청약저축,주택청약종합저축,근로자주택마련}, 투자조합, 투자조합한도밖(§16①3·4·6호 출자분 공제액), 카드:{신용,직불현금,문화체육,문화체육직불(총급여 7천만원 초과 때 문화체육 가운데 직불·현금),전통시장,대중교통,자녀등},
//                  우리사주, 우리사주벤처:bool, 고용유지, 청년형},
//            감면:{중소기업취업:{대상급여, 율:70|90}, 소득세법, 조특법, 조세조약},
//            세액공제:{혼인:bool, 자녀:명, 출산첫째, 출산둘째, 출산셋째, 연금계좌:{과기공,근퇴,연금저축,ISA전환},
//                     보험:{일반,장애인}, 의료:{일반,본인등,미숙아,난임}, 교육:[{구분:'본인'|'취학전'|'초중고'|'대학생'|'장애인특수', 금액}],
//                     기부:{정치자금, 고향사랑, 고향사랑재난, 특례, 우리사주, 일반, 종교}, 납세조합, 주택차입금, 외국납부, 월세},
//            [2027년 귀속부터 더 받는 칸] 주택:{세대주임차공제대상, 저당2027이후차입:bool, 저당비거주:bool}, 그밖.카드.대중교통직불, 감면.중소기업취업.율:70|75|80|90, 세액공제:{연금계좌:{청년:bool, ISA직전2년공제}, 기부:{고향사랑(1·2권역 등), 고향사랑3권역, 고향사랑4권역}, 월세청년:bool, 세대주월세},
//            기납부:{소득세, 지방소득세}, 방식:'자동'|'특별'|'표준' } ] }
//  방식 '자동' — 특별공제로 한 번·표준세액공제로 한 번 셈 → 결정세액이 적은 쪽(같으면 특별).
// ── 외국인근로자 단일세율(조세특례제한법 §18의2 — 2026.9.18 시행판 · 조특령 §16의2 2026.12.3 시행판) — 12-05 넣음
//  §18의2② 「외국인인 임원 또는 사용인(일용근로자는 제외 …)이 2026년 12월 31일 이전에 국내에서 최초로 근로를 제공하기 시작하는 경우 … 국내에서 최초로 근로를
//   제공한 날부터 20년 이내에 끝나는 과세기간까지 받는 근로소득에 대한 소득세는 「소득세법」 제55조제1항에도 불구하고 해당 근로소득에 100분의 19를 곱한 금액을 그 세액으로 할 수 있다.」
//  §18의2③ 「… 비과세(「소득세법」 제12조제3호저목의 복리후생적 성질의 급여 중 대통령령으로 정하는 소득에 대한 비과세는 제외한다), 공제, 감면 및 세액공제에 관한 규정은 적용하지 아니하며 …」
//   → 조특령 §16의2⑤ 「소득세법 시행령」 제17조의4제1호(사택 제공 이익)만 비과세로 남음 — 법률 제19936호(2023.12.31) 부칙 제6조 「이 법 시행 이후 소득을 지급받는 경우부터」 → 2024년 지급분부터
//  서식: 별지 제24호서식(1) 작성방법 8 「총급여란: … 단일세율을 적용하는 경우에는 "계"의 금액과 비과세소득금액을 더한 금액을 적습니다」
//  기간: 2022년 이전 과세기간은 5년(2022.7.5 시행판 §18의2②) — 법률 제19199호(2022.12.31) 부칙 제10조 「이 법 시행 당시 … 20년이 지나지 아니한 외국인근로자에 대해서도 적용」
//   · 2014.1.1 전 근무 시작은 2018.12.31까지만(법률 제14390호 부칙 제10조①) · 특수관계기업 근무 제외(§18의2② 괄호, 조특령 §16의2①②)
//   · 연말 현재 대한민국 국적이 아니어야 하고, 신청서를 소득·세액공제신고서에 붙여 냄(조특령 §16의2④)
function byForeignWhy_(F, y) {
  var no = [], warn = [], d = String(F.최초근로일 || '').replace(/[.\/]/g, '-').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (F.특수관계기업) no.push('특수관계기업(외국인투자 감면기업 빼고)에 근로를 제공 — §18의2② 괄호·조특령 §16의2①②');
  if (F.한국국적) no.push('과세연도 종료일 현재 대한민국 국적 — 조특령 §16의2④');
  if (!d) { warn.push('국내 최초 근로 시작일을 넣지 않아 적용 기간(20년)·시작 기한(2029.12.31)을 보지 못했습니다 — 날짜를 넣으세요.'); return { no: no, warn: warn }; }
  var s = new Date(+d[1], +d[2] - 1, +d[3]), yr = Number(y) || new Date().getFullYear(), span = yr >= 2023 ? 20 : 5;
  if (s > new Date(2029, 11, 31)) no.push('2029.12.31 뒤에 국내 근로를 시작 — §18의2② 「2029년 12월 31일 이전에 … 최초로 근로를 제공하기 시작하는 경우」');
  var lim = new Date(s.getFullYear() + span, s.getMonth(), s.getDate());
  if (new Date(yr, 11, 31) > lim) no.push(yr + '년 과세기간이 최초 근로일(' + d[0] + ')부터 ' + span + '년 안에 끝나지 않음 — §18의2②' + (span === 5 ? '(2022년 이전 과세기간은 5년)' : ''));
  if (s < new Date(2014, 0, 1) && yr >= 2019) no.push('2014.1.1 전 근무 시작 — 2018.12.31까지만 적용(법률 제14390호 부칙 제10조①)');
  return { no: no, warn: warn };
}
function bySingle_(p, y) {
  var n = byNum_, F = p.외국인단일세율 || {}, W = p.급여 || {}, PRE = p.기납부 || {}, notes = [], rows = [], c = {};
  function put(k, v, name, basis) { v = byFl_(v); c[k] = v; rows.push({ 칸: k, 이름: name, 금액: v, 근거: basis || '' }); return v; }
  var cur = W.주현 || {}, prevs = Array.isArray(W.종전) ? W.종전 : [];
  function wsum(x) { x = x || {}; return n(x.급여) + n(x.상여) + n(x.인정상여) + n(x.주식매수) + n(x.우리사주인출) + n(x.임원퇴직초과) + n(x.직무발명); }
  var gross = wsum(cur) + prevs.reduce(function (s, x) { return s + wsum(x); }, 0);
  var nontax = n(W.비과세계) + prevs.reduce(function (s, x) { return s + n(x.비과세); }, 0), yr = Number(y) || 0;
  var house = Math.min(n(F.사택), nontax);
  if (house > 0 && yr && yr < 2024) { notes.push('사택 제공 이익 ' + byK_(house) + '원 — 단일세율에서 비과세로 남는 것은 2024년 지급분부터(법률 제19936호 부칙 제6조)라 ' + yr + '년은 근로소득에 넣음'); house = 0; }
  if (gross + nontax <= 0) return { ok: false, error: '급여를 넣으세요.' };
  var g = put('㉑', gross + nontax - house, '총급여 — 단일세율: 과세 급여 ' + byK_(gross) + ' + 비과세 ' + byK_(nontax) + (house ? ' − 사택 제공 이익 ' + byK_(house) : ''), '조특법 §18의2③ · 서식 작성방법 8');
  var fr = yr >= 2027 ? 21 : 19; // 2027년 발생분부터 21%(법률 제22152호 §18의2②·부칙 §43)
  var tax = put('㊽', g * fr / 100, '산출세액(총급여 × ' + fr + '%)', '조특법 §18의2②');
  var det = put('71', tax, '결정세액 — 공제·감면·세액공제 없음', '조특법 §18의2③');
  c['80'] = g > 0 ? Math.round(det / g * 10000) / 100 : 0; rows.push({ 칸: '80', 이름: '실효세율(%)', 금액: c['80'], 근거: '' });
  var prevTax = prevs.reduce(function (s, x) { return s + n(x.결정소득세); }, 0), prevLoc = prevs.reduce(function (s, x) { return s + n(x.결정지방); }, 0);
  var paid = bvNum_(PRE.소득세), paidLoc = bvNum_(PRE.지방소득세), loc = byFl_(det * 0.1);
  function tr10(x) { return x >= 0 ? Math.floor(x / 10) * 10 : -Math.floor(-x / 10) * 10; }
  var due = tr10(det - prevTax - paid), dueLoc = tr10(loc - prevLoc - paidLoc);
  if (due > 0 && due < 1000) { notes.push('차감징수세액 ' + due + '원 — 1천원 미만 소액 부징수라 0(소득세법 §86 1호)'); due = 0; if (dueLoc > 0) dueLoc = 0; }
  notes.push('근로소득이 종합소득 과세표준에 합산되지 않음(§18의2③) — 다른 종합소득이 있어 확정신고하면 서식 제40호(1) 제33쪽 「종합소득산출세액계산서(외국인근로자 과세특례 적용자)」에 적고 산출세액에 더함');
  return { ok: true, 판: BIZYE_VERSION_, 방식: '외국인 단일세율(' + fr + '%)', 칸: c, 줄: rows, 알림: notes, 경고: [], 카드: null,
    세액명세: { 결정: { 소득세: det, 지방소득세: loc }, 종전: { 소득세: prevTax, 지방소득세: prevLoc }, 주현: { 소득세: paid, 지방소득세: paidLoc }, 차감징수: { 소득세: due, 지방소득세: dueLoc } },
    요약: { 총급여: g, 비과세: house, 근로소득금액: g, 과세표준: g, 산출세액: tax, 세액감면: 0, 세액공제: 0, 결정세액: det, 기납부: prevTax + paid, 차감징수: due, 지방소득세차감: dueLoc, 실효세율: c['80'] } };
}
// p.외국인단일세율: { 대상:bool, 선택:'자동'|'단일'|'일반', 최초근로일:'YYYY-MM-DD', 사택:원(비과세 가운데 시행령 §17의4 1호), 특수관계기업:bool, 한국국적:bool }
function bizYeOne(p, y) {
  p = p || {}; var F = p.외국인단일세율;
  var gen = byGeneral_(p, y || p.연도);
  if (!F || !F.대상 || !gen.ok) return gen;
  var why = byForeignWhy_(F, y || p.연도), how = F.선택 || '자동';
  if (why.no.length) { gen.경고 = (gen.경고 || []).concat(['외국인 단일세율을 적용할 수 없어 일반 셈으로: ' + why.no.join(' · ')]); return gen; }
  var one = bySingle_(p, y || p.연도); if (!one.ok) return gen;
  var pick = how === '단일' ? one : how === '일반' ? gen : (one.요약.결정세액 < gen.요약.결정세액 ? one : gen);
  pick.알림.unshift('외국인 단일세율 ' + one.요약.결정세액.toLocaleString() + '원 · 일반 셈(' + gen.방식 + ') ' + gen.요약.결정세액.toLocaleString() + '원 → ' + (pick === one ? '단일세율' : '일반 셈') + (how === '자동' ? '(결정세액이 적은 쪽)' : '(고르신 것)') + (pick === one ? ' — 연말정산 때 근로소득자 소득·세액공제신고서에 「외국인근로자 단일세율적용신청서」를 붙여 원천징수의무자에게 내야 함(조특령 §16의2④), 원천징수영수증 「외국인 단일세율 적용」란 해당1' : ''));
  pick.경고 = (pick.경고 || []).concat(why.warn);
  pick.외국인단일세율견줌 = { 단일: one.요약.결정세액, 일반: gen.요약.결정세액, 고름: pick === one ? '단일' : '일반' };
  return pick;
}
function byGeneral_(p, y) {
  p = p || {}; var how = p.방식 || '자동';
  if (how === '특별') return byPerson_(p, '특별', y);
  if (how === '표준') return byPerson_(p, '표준', y);
  var a = byPerson_(p, '특별', y); if (!a.ok) return a;
  var b = byPerson_(p, '표준', y);
  var pick = b.요약.결정세액 < a.요약.결정세액 ? b : a, other = pick === a ? b : a;
  pick.알림.unshift('특별공제로 셈 ' + a.요약.결정세액.toLocaleString() + '원 · 표준세액공제로 셈 ' + b.요약.결정세액.toLocaleString() + '원 → ' + pick.방식 + '(결정세액이 적은 쪽, §59의4⑨)');
  pick.견줌 = { 특별: a.요약.결정세액, 표준: b.요약.결정세액 };
  return pick;
}

function bizYeCalc(i) {
  i = i || {}; var list = Array.isArray(i.직원) ? i.직원 : [i], out = [], sum = { 인원: 0, 총급여: 0, 비과세: 0, 결정세액: 0, 차감징수: 0, 환급: 0, 징수: 0, 지방소득세차감: 0 };
  list.forEach(function (p, k) {
    var r = bizYeOne(p, i.연도); r.이름 = p.이름 || ('직원 ' + (k + 1)); out.push(r);
    if (!r.ok) return;
    sum.인원++; sum.총급여 += r.요약.총급여; sum.비과세 += r.요약.비과세; sum.결정세액 += r.요약.결정세액; sum.차감징수 += r.요약.차감징수; sum.지방소득세차감 += r.요약.지방소득세차감;
    if (r.요약.차감징수 >= 0) sum.징수 += r.요약.차감징수; else sum.환급 += -r.요약.차감징수;
  });
  var notes = ['다음 해 2월분 원천징수이행상황신고서 A04(연말정산)에 인원 ' + sum.인원 + '명 · 총지급액 ' + (sum.총급여 + sum.비과세).toLocaleString() + '원(총급여 ' + sum.총급여.toLocaleString() + ' + 비과세 ' + sum.비과세.toLocaleString() + ' — 별지 제21호서식 작성방법 2.라 「⑤ 총지급액란은 비과세 및 과세미달을 포함한 총지급액」, 다만 시행령 §214①2호의2·2호의3 비과세는 빼고) · 소득세 징수 ' + sum.징수.toLocaleString() + '원, 환급 ' + sum.환급.toLocaleString() + '원 — 환급은 「원천세」에서 연말정산 환급 칸(⑨·⑫)으로'];
  var ok = out.some(function (r) { return r.ok; });
  return { ok: ok, 판: BIZYE_VERSION_, 세목: '연말정산', 연도: i.연도 || '', 직원: out, 합계: sum, 알림: notes, 경고: ok ? [] : ['계산할 수 있는 직원이 없습니다 — 총급여를 넣으세요.'],
    요약: { 인원: sum.인원, 총급여: sum.총급여, 결정세액: sum.결정세액, 낼세액: sum.차감징수, 징수: sum.징수, 환급: sum.환급, 지방소득세차감: sum.지방소득세차감 } };
}
