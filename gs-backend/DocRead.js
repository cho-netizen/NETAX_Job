// ============================================================
// [2026-12-17 job 서버 나누기 ④] 서류 읽기 — 계약서·중개·거래신고·등기부·건축물/토지대장·가족관계·주민등록·상속 서류·통장·정산서·납부서 읽기
// 세무사님 12-17 「권장대로 4가지 모두 나누자」 → 「권커푸배」(docs/_기록/세액계산엔진_분리_계획서_20261217.html 셋째 판).
// Code.js에 있던 것을 글자 그대로 옮겨 둔 파일. job 서버에는 올리지 않고(.claspignore), 쓸 때 job.netax.kr에서 받아와 job 서버 안에서 돈다
// (tools/build-lazy.js · gs-backend/Lazy.js). 직결 서버·시험 도구는 이 파일을 그대로 읽는다. 고칠 때는 이 파일을 고친다.
// ============================================================

// [2026.10.17] 병원·요양 서류 정리 화면(docParseText_ 'medbill') — 채무 판단(사망 전 진료분을 사망 뒤 냈는지)은 caseProcInhFacts0_에서
function docMedBillMd_(r) {
  var won = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : ''; };
  var rows = [['병원', r.병원], ['진료기간', r.진료기간.from || r.진료기간.to ? r.진료기간.from + ' ~ ' + r.진료기간.to : ''], ['발행일', r.발행일], ['진료비 총액', won(r.총액)], ['공단부담', won(r.공단)],
    ['환자부담', r.환자부담 ? won(r.환자부담) + (r.총액 && r.공단 && r.총액 - r.공단 === r.환자부담 ? ' (총액 − 공단 = 환자부담 ✓)' : '') : ''], ['납부할 금액', won(r.납부할)], ['수납일시', r.수납일시 || ''],
    ['수납 합계', r.수납 != null ? won(r.수납) || '0원' : ''], ['미납', r.미납 != null ? won(r.미납) || '0원' : ''], ['청구', r.청구 && r.청구 !== r.환자부담 ? won(r.청구) : ''], ['납부 줄', r.줄.length ? r.줄.length + '줄' : '']];
  return '### ' + r.종류 + '\n\n' + docMdTable_(rows.filter(function (x) { return x[1]; })) + '\n\n- 참고: 사망 전 진료분을 상속인이 사망 뒤에 낸 금액만 상속 채무(상증법 §14①3호) — 이미 낸 진료비는 사전 인출 용도 소명 자료(§15)';
}

// [2026.10.17 세무사님 원칙 — 거래 단위로] 예금 해약·만기 "이자계산서"(우체국 등) — 한 계좌의 해약 한 건: 원금 · 발생이자 · 원천세(소득세·지방소득세·농특세) · 실지급액.
//  검산: 원금 + 이자 = 합계(1), 원천세 합 = 공제 합계(2), (1) − (2) = 실지급액 — 셋이 다 맞는 묶음만. 상속 예금 평가(상증령 §63④: 예입총액 + 경과이자 − 원천징수세액)의 근거이지만
//  해약일이 상속개시일 뒤면 개시일 뒤 이자가 섞여 있어 금융재산 대조표에는 참고로만 둔다(고객B 우체국 정기예금 300,000,000 → 실지급 306,673,560)
function docInterestCalcParse_(text) {
  var t = String(text || '');
  if (!/이\s*자\s*계\s*산\s*서/.test(t.slice(0, 300)) || !/원\s*금/.test(t) || !/실\s*지\s*급/.test(t)) return null;
  var norm = t.replace(/(\d)\.(\d{3})(?=[.,\s\n]|$)/g, '$1,$2').replace(/(\d)\.(\d{3})(?=[.,\s\n]|$)/g, '$1,$2');
  var A = [], am, re = /(?:[#@\\₩￦]|W(?=\d))\s*(\d{1,3}(?:,\d{3})+|\d{1,3})(?![\d,])/g;
  while ((am = re.exec(norm))) { var v = Number(am[1].replace(/,/g, '')); if (v > 0 && A.indexOf(v) === -1) A.push(v); }
  var best = null;
  A.forEach(function (S1) { A.forEach(function (N) {
    if (N >= S1) return;
    var T = S1 - N; if (A.indexOf(T) === -1) return;
    var pi = A.filter(function (x) { return x < S1 && A.indexOf(S1 - x) !== -1 && x > S1 - x; })[0];
    if (!pi) return;
    var parts = A.filter(function (x) { return x < T; }), taxes = null;
    for (var i = 0; i < parts.length && !taxes; i++) for (var j = 0; j < parts.length && !taxes; j++) { if (i !== j && parts[i] > parts[j] && parts[i] + parts[j] === T) taxes = [parts[i], parts[j]]; }
    if (T >= S1 - pi || !taxes) return; // 원천세는 이자보다 작고 세목(소득세 + 지방소득세·농특세)으로 나뉘어야 한다 — "원금 = 실지급" 같은 우연한 짝 배제
    if (!best || S1 > best.S1) best = { S1: S1, N: N, T: T, P: pi, I: S1 - pi, taxes: taxes };
  }); });
  if (!best) return null;
  var r = { 종류: '이자계산서(예금 해약·지급)', 원금: best.P, 이자: best.I, 합계: best.S1, 원천세: best.T, 실지급액: best.N, 검산: true, 경고: [] };
  if (best.taxes) { r.소득세 = best.taxes[0]; r.농특세등 = best.taxes[1]; }
  var m = /계\s*좌\s*번\s*호\s*[:：]?\s*(\d{3,6}-\d{2,6}-\d{2,8})/.exec(t); if (m) r.계좌번호 = m[1];
  m = /예\s*입\s*\(?\s*가\s*입\s*\)?\s*일[^\d]{0,10}(\d{4}-\d{2}-\d{2})/.exec(t); if (m) r.예입일 = m[1];
  m = /지\s*급\s*\(?\s*해\s*약\s*\)?\s*일[^\d]{0,10}(\d{4}-\d{2}-\d{2})/.exec(t); if (m) r.지급일 = m[1];
  m = /(중\s*도\s*해\s*약|만\s*기\s*해\s*약|만\s*기)/.exec(t); if (m) r.구분 = m[1].replace(/\s+/g, '');
  m = /예\s*금\s*종\s*류\s*[:：]?\s*([^\n]{2,20}?)\s*(?:과\s*세|\n)/.exec(t); if (m) r.예금종류 = m[1].trim();
  m = /([가-힣]{2,4})\s*님\s*\n?\s*귀\s*하/.exec(t); if (m) r.예금주 = m[1];
  for (var k = 0; k < BAL_BANKS_.length; k++) if (t.indexOf(BAL_BANKS_[k]) !== -1) { r.금융기관 = BAL_BANKS_[k]; break; }
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var md = '### 이자계산서(예금 해약·지급)\n\n' + docMdTable_([['금융기관', r.금융기관 || ''], ['계좌', (r.계좌번호 || '') + (r.예금종류 ? ' ' + r.예금종류 : '')], ['예입일 → 지급(해약)일', (r.예입일 || '') + ' → ' + (r.지급일 || '') + (r.구분 ? ' (' + r.구분 + ')' : '')],
    ['원금', won(r.원금)], ['발생 이자', won(r.이자)], ['원금 + 이자', won(r.합계)], ['원천세', won(r.원천세) + (r.소득세 ? ' (' + won(r.소득세) + ' + ' + won(r.농특세등) + ')' : '')], ['실지급액', won(r.실지급액) + ' (원금 + 이자 − 원천세 ✓)']]);
  return { type: 'interest', label: r.종류, result: r, md: md };
}

function ovDateCtx_(t) {
  t = String(t || '');
  const us = /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b|United\s+States|\bU\.S\.A?\b|\bUSA\b|California|County\s+of|\bIRS\b|Internal\s+Revenue|Franchise\s+Tax|\bEscrow\b|Grant\s+Deed|Uniform\s+Residential/i.test(t);
  const dmy = /United\s+Kingdom|England|Scotland|Ireland|Australia|New\s+Zealand|Germany|Deutschland|France|Italy|Spain|Netherlands|Singapore|Hong\s+Kong|\bIndia\b|HMRC|Finanzamt|£|€|\bGBP\b|\bEUR\b|\bAUD\b|\bNZD\b|DD\s*\/\s*MM/i.test(t);
  return us && !dmy ? 'us' : dmy && !us ? 'dmy' : '';
}

function ovUsDate_(s) {
  s = String(s || '');
  const ymd = function (y, mo, d) { y = Number(y); if (y < 100) y += y <= 50 ? 2000 : 1900; mo = Number(mo); d = Number(d); if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return ''; return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2); };
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const a = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-]((?:19|20)\d{2}|\d{2})\b/.exec(s);
  const b = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+((?:19|20)\d{2})\b/i.exec(s);
  // [2026.10.22 꿰맞추기 점검 묶음4·5] n/n/yyyy를 늘 월/일로 읽던 것 — 미국 서식은 월/일, 영국·유럽·호주 등은 일/월이다.
  //  일반 규칙: 앞 숫자가 13 이상이면 일/월, 뒤 숫자가 13 이상이면 월/일(어느 나라든 숫자로 정해짐). 둘 다 12 이하면 서류의 나라 표시(OV_DATE_CTX_ — docOverseasParse_가 정함)로,
  //  나라를 모르면 예전처럼 월/일로 읽되 애매하다고 남긴다(OV_DATE_AMBIG_ → 정리 결과 ⚠)
  if (a && (!b || a.index <= b.index)) {
    const p1 = Number(a[1]), p2 = Number(a[2]);
    if (p1 > 12 && p2 <= 12) return ymd(a[3], a[2], a[1]);
    if (p2 > 12) return ymd(a[3], a[1], a[2]);
    if (OV_DATE_CTX_ === 'dmy') return ymd(a[3], a[2], a[1]);
    if (OV_DATE_CTX_ !== 'us' && p1 !== p2 && OV_DATE_AMBIG_.indexOf(a[0]) === -1) OV_DATE_AMBIG_.push(a[0]);
    return ymd(a[3], a[1], a[2]);
  }
  if (b) return ymd(b[3], MON[b[1].slice(0, 3).toLowerCase()], b[2]);
  return '';
}

// 문자열 안의 미국식 날짜 전부(나온 순서대로, YYYY-MM-DD)
function ovUsDates_(s) {
  const re = /\b\d{1,2}[\/\-]\d{1,2}[\/\-](?:(?:19|20)\d{2}|\d{2})\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+(?:19|20)\d{2}\b/gi, out = []; let m;
  while ((m = re.exec(String(s || '')))) { const d = ovUsDate_(m[0]); if (d) out.push(d); }
  return out;
}

// =========================================================
// [2026.10.17 묶음10 국외 원문] 영문 국외부동산 서류 원문(OCR 글자)을 직접 정리한다 — 예전엔 번역본 .md가 있어야만 읽었다(원문만 있으면 0).
//  매도·매수 정산서(Settlement/Closing Statement)는 거래 한 줄씩(매매대금·대출 상환·안분·중개·권원·이전세·에스크로…) 쪼개고 "매매대금 − 순수령액 = 차감 합" 검산,
//  증여증서(Grant Deed)는 등록일(Recorded)·서명일·양도인·양수인·공유 형태, 미국 세금 납부확인서(IRS Direct Pay·FTB Web Pay)는 금액·납부일·확인번호·납부자,
//  감정평가서(URAR)는 감정가·기준일. 한글이 많은 글자(번역본 PDF)는 여기서 읽지 않는다(번역본은 .md로 따로 읽어 원문과 대조).
// =========================================================
function docOverseasParse_(text) {
  const t = String(text || ''), head = t.slice(0, 2500);
  const hn = (t.match(/[가-힣]/g) || []).length, ln = (t.match(/[A-Za-z]/g) || []).length;
  if (hn > 40 && hn > ln * 0.15) return null;
  let r = null;
  const prevCtx = OV_DATE_CTX_, prevAmb = OV_DATE_AMBIG_;
  OV_DATE_CTX_ = ovDateCtx_(t); OV_DATE_AMBIG_ = []; // [2026.10.22 꿰맞추기 점검 묶음4·5] 이 서류 나라의 날짜 순서로 읽는다
  try {
  // [2026.10.22 시험가동 가상양도1] 제목 글자 사이가 벌어진 PDF("SET TLEMENT", "REPL ACEMENT")도 제목으로 알아본다 — 일반 규칙: 제목 판정은 빈칸을 뺀 머리 글자로(굽은 따옴표 ’ 포함)
  const hc = head.replace(/\s+/g, '').replace(/’/g, "'"), hc0 = hc.slice(0, 150);
  // 매매계약서(Purchase Agreement) — 제목이 맨 앞에 있고 정산서 제목이 아닐 때만(정산서 본문의 "Purchase Agreement Accepted" 칸 이름에 걸리지 않게 제목 자리만 봄)
  if (/PURCHASEAGREEMENT|PURCHASECONTRACT|SALESCONTRACT|AGREEMENTOFSALE|PURCHASEANDSALEAGREEMENT/i.test(hc0) && !/SETTLEMENTSTATEMENT|CLOSINGSTATEMENT/i.test(hc0) && /Purchase\s+Price|Sales?\s+Price/i.test(t)) r = ovParsePurchaseAgr_(t);
  // [2026.10.22 꿰맞추기 점검 묶음4·5] 정산서 제목은 에스크로 회사 서식(Settlement/Closing Statement)만이 아니라 공통 서식 이름(Closing Disclosure·HUD-1)도
  else if (/SETTLEMENTSTATEMENT|CLOSINGSTATEMENT|CLOSINGDISCLOSURE|BUYER\/BORROWERSTATEMENT|SELLER'?S(?:FINAL)?STATEMENT|HUD-?1/i.test(hc) && /DEBITS?|CREDITS?|ESCROW/i.test(t)) r = ovParseSettlement_(t);
  else if (/\b(?:GRANT|QUITCLAIM|WARRANTY|GIFT)\s+DEED\b/i.test(head) && /RECORD/i.test(head)) r = ovParseDeed_(t);
  // [2026.10.22 꿰맞추기 점검 묶음4·5] IRS·FTB 화면만이 아니라 기관 이름이 읽히는 외국 세금 납부 확인서 전부(주 세무국·다른 나라 세무당국 — ovTaxAgency_) — 납부 확인 낱말이 함께 있을 때
  else if ((/Direct\s*Pay|EFTPS|Franchise\s+Tax\s+Board|ftb\.ca\.gov/i.test(t) && /Payment|Estimated\s+Tax|Withholding/i.test(t))
    || (!ovTaxAgency_(t.slice(0, 1500)).unknown && /Payment|Paid|Estimated\s+Tax|Withholding/i.test(t) && /Confirmation|Receipt|Amount\s+Paid|Payment\s+(?:Amount|Date)|Date\s+Paid/i.test(t))) r = ovParseTaxPay_(t);
  else if (/Uniform\s+Residential\s+Appraisal|APPRAISAL\s+REPORT/i.test(t) && /market\s+value|appraised\s+value|opinion\s+of\s+value/i.test(t)) r = ovParseAppraisal_(t);
  // [2026.10.22 시험가동 가상양도1] 영문 청구서·영수증(INVOICE/RECEIPT) — 공사·수리 대금은 자본적지출 후보(수선비인지는 판단). 다른 영문 서류 판정이 모두 안 걸렸을 때만(맨 끝)
  else if (/INVOICE|RECEIPT|BILLINGSTATEMENT/i.test(hc0) && /\$\s*\d/.test(t)) r = ovParseInvoice_(t);
  if (r && OV_DATE_AMBIG_.length) (r.경고 = r.경고 || []).push('날짜 ' + OV_DATE_AMBIG_.slice(0, 4).join(', ') + '는 월/일인지 일/월인지 서류 나라 표시로 정하지 못해 월/일(미국식)로 읽음 — 원문 확인');
  } finally { OV_DATE_CTX_ = prevCtx; OV_DATE_AMBIG_ = prevAmb; }
  if (!r) return null;
  return { type: 'overseas', label: r.종류, result: r, md: ovToMarkdown_(r) };
}

// 금액 문자열 → 숫자(부호·$·쉼표 처리). "(1,350.00)"은 음수
function ovNum_(s) { s = String(s || '').trim(); const neg = /^-|^\(.*\)$/.test(s); const n = Number(s.replace(/[^\d.]/g, '')); return n ? (neg ? -n : n) : 0; }

// [2026.10.22 시험가동 가상양도1] 정산서 금액 칸 머리("Debit (Seller)"·"Credit (Buyer)"·"Description"·"Amount")와 맺음·서명 줄은 항목 이름표가 아니다 —
//  예전엔 줄 전체가 DEBITS/CREDITS일 때만 걸러 "Credit (Seller)"·"Certified true and correct — … Escrow Officer"가 이름표로 들어가 이름표 수 ≠ 금액 수(짝짓기 실패).
//  일반 규칙: 칸 머리 낱말(차변·대변·설명·금액 + 매도인/매수인 괄호)만으로 된 줄, 확인·서명·쪽 번호 줄은 항목에서 뺀다
function ovIsColHead_(l) {
  if (!/\b(?:DEBITS?|CREDITS?|DESCRIPTION|AMOUNTS?|ITEMS?)\b/i.test(l)) return false;
  return !String(l).replace(/\b(?:Seller'?s?|Buyer'?s?|Borrower'?s?|DEBITS?|CREDITS?|DESCRIPTION|AMOUNTS?|ITEMS?)\b|[()\/\s]/gi, '');
}

function ovIsSignLine_(l) { return /^(?:Certified|Approved|Signature|Signed\b|Seller'?s?\s+Signature|Buyer'?s?\s+Signature|Page\s+\d+\s+of\s+\d+|Print(?:ed)?\s+(?:Date|on))|\btrue\s+and\s+correct\b|\bEscrow\s+Officer\b|\bSettlement\s+Agent\b/i.test(String(l)); }

// [2026.10.22 시험가동 가상양도1] 구획 머리(COMMISSION CHARGES 등)가 없는 정산서 — 이름표 낱말로 성격을 정한다(구획 머리 표와 같은 쓰임: sure 미리 체크·judge 판단·no 비용 아님).
//  일반 규칙: 중개수수료·에스크로·권원보험·이전세·등록은 양도비(취득비) 후보, 대출 상환·안분·새 융자 비용은 비용 아님, 매수인 크레딧·수리 보전은 판단. 안분(재산세 일할)을 크레딧보다 먼저 본다
function ovLblCls_(l) {
  l = String(l || '');
  if (/Payoff|Pay\s*off|Principal\s+Balance|Interest\s+(?:on|from|to)\b|Reconveyance/i.test(l)) return ['payoff', 'no'];
  if (/Prorat|\bTax(?:es)?\b[^\n]{0,30}\d{1,2}\/\d{1,2}\/\d{2,4}|HOA\s+Dues/i.test(l)) return ['proration', 'no'];
  if (/Commission|Broker(?:age)?\s+Fee/i.test(l)) return ['commission', 'sure'];
  if (/Escrow\s+(?:Fee|Charge|Service)|Sub\s*-?\s*Escrow/i.test(l)) return ['escrow', 'sure'];
  if ((/Title/i.test(l) && !(/Lender'?s?\s+Title/i.test(l) && !/Owner/i.test(l))) || /Transfer\s+Tax|Documentary|Recording|Notary/i.test(l)) return ['title', 'sure'];
  if (/Origination|Lender'?s?\s+(?:Fee|Title)|Loan\s+(?:Fee|Discount)|Credit\s+Report|Appraisal\s+Fee/i.test(l)) return ['lender', 'no'];
  if (/Credit\s+to\s+(?:Buyer|Borrower)|Seller'?s?\s+Credit|Repair\s+Credit|Concession/i.test(l)) return ['other', 'judge'];
  return null;
}

function ovParseSettlement_(t) {
  // [2026.10.22 시험가동 가상양도1] 제목 글자가 벌어진 PDF("BUYER'S FINAL SET TLEMENT STATEMENT")도 매수 정산서로 — 빈칸을 뺀 머리로 본다
  const hcs = t.slice(0, 2500).replace(/\s+/g, '').replace(/’/g, "'");
  const buy = /BUYER\/BORROWER|BUYER'?S(?:FINAL)?(?:SETTLEMENT)?STATEMENT/i.test(hcs) && !/SELLER'?S(?:FINAL)?(?:SETTLEMENT)?STATEMENT/i.test(hcs);
  const r = { 종류: buy ? '미국 매수인 정산서(Buyer Statement)' : '미국 매도인 정산서(Seller Settlement Statement)', kind: buy ? 'buy' : 'sale', 통화: 'USD', 경고: [] };
  // [2026.10.22 꿰맞추기 점검 묶음4·5] 나라·통화를 미국·달러로 못박지 않는다 — 서류의 나라 표시(ovDateCtx_)·통화 기호(£·€·¥·통화 부호)로. 미국 표시가 없으면 "외국 … 정산서"
  { const cur = /£|\bGBP\b/.test(t) ? 'GBP' : /€|\bEUR\b/.test(t) ? 'EUR' : /\bCAD\b|C\$/.test(t) ? 'CAD' : /\bAUD\b|A\$/.test(t) ? 'AUD' : /¥|\bJPY\b/.test(t) ? 'JPY' : 'USD';
    if (cur !== 'USD' || ovDateCtx_(t) === 'dmy') { r.통화 = cur; r.종류 = r.종류.replace(/^미국/, '외국'); if (cur === 'USD' && !/\$/.test(t)) r.경고.push('통화 표시를 찾지 못해 달러로 봄 — 원문 확인'); } }
  const lines = t.split(/\n/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  const isSec = function (l) { for (let i = 0; i < OV_SECTIONS_.length; i++) if (OV_SECTIONS_[i][0].test(l)) return OV_SECTIONS_[i]; return null; };
  // [2026.10.22 시험가동 가상양도1] 매매대금 칸 이름 — 매수 정산서는 "Purchase Price"로 적는다(매도 정산서 "Total Consideration"·"Sales Price"와 같은 뜻). 일반 규칙: 매매대금을 뜻하는 칸 이름 전부
  const isPriceLbl = function (l) { return /^(?:Total\s+Consideration|Sales?\s+Price(?:\s+of\s+Property)?|Selling\s+Price|Contract\s+(?:Sales?\s+|Purchase\s+)?Price|Purchase\s+(?:\/\s*Sales?\s+)?Price|Consideration)\b/i.test(l); }; // [2026.10.22 꿰맞추기 점검 묶음4·5] 정산서 서식 공통 칸 이름(HUD-1 Contract Sales Price·Closing Disclosure Sale Price of Property·ALTA Purchase/Sales Price·Selling Price)
  let start = lines.findIndex(function (l) { return isSec(l) || isPriceLbl(l); });
  // 구획 머리·매매대금 칸이 없으면 첫 금액 줄(그 줄에 이름표가 없으면 바로 앞 이름표 줄)부터 항목으로 본다 — 예전엔 항목 0(머리만 읽음)
  if (start === -1) { const fa = lines.findIndex(function (l) { return (l.match(OV_AMT_RE_) || []).length > 0; }); start = fa === -1 ? lines.length : (fa > 0 && !lines[fa].replace(OV_AMT_RE_, '').replace(/[\s$]/g, '') ? fa - 1 : fa); }
  // ── 머리(거래 정보): 부동산·매도인/매수인·에스크로 번호·작성일/종결일
  const hd = lines.slice(0, start).join('\n');
  // [2026.10.22 시험가동 가상양도1] "Escrow No. 26-04418-JL"처럼 칸 이름 뒤 번호를 먼저(앞자리 "26-"가 잘리던 것), 없으면 예전 모양
  const esc = /Escrow\s*(?:No\.?|#|Number)\s*:?\s*([A-Z0-9]+(?:-[A-Z0-9]+)+|\d{5,})/i.exec(hd) || /\b(\d{5,}-[A-Z]{1,4})\b/.exec(hd); if (esc) r.에스크로번호 = esc[1];
  const lbls = [], lre = /(Closing\s+Date|Date)\s*:/gi; let lm; while ((lm = lre.exec(hd))) lbls.push(/closing/i.test(lm[1]) ? 'closing' : 'date');
  const dts = ovUsDates_(hd);
  // [2026.10.22 시험가동 가상양도1] 종결일 칸 이름 — "Close of Escrow"·"Recording (Date)"·"Settlement Date"·"Disbursement Date"도(콜론 없이 다음 줄에 날짜가 오는 표 포함).
  //  계약 승낙일("Purchase Agreement Accepted"·"Acceptance")은 종결일과 따로(대조용). 일반 규칙: 날짜는 바로 앞 칸 이름으로 정하고, 칸 이름을 못 찾을 때만 예전처럼 마지막 날짜
  const clm = new RegExp('(?:Close\\s+of\\s+Escrow|Closing\\s+Date|Completion\\s+Date|Settlement\\s+Date|Disbursement\\s+Date|Recording\\s+Date|Date\\s+Recorded)(?:\\s*\\/\\s*Recording(?:\\s+Date)?)?\\s*:?\\s*\\n?\\s*' + OV_DATE_SRC_, 'i').exec(hd);
  const acm = new RegExp('(?:Accepted|Acceptance(?:\\s+Date)?|Date\\s+of\\s+Acceptance)\\s*:?\\s*\\n?\\s*' + OV_DATE_SRC_, 'i').exec(hd) || new RegExp('Purchase\\s+Agreement\\s*:?\\s*' + OV_DATE_SRC_ + '\\s*\\n\\s*Accept', 'i').exec(hd);
  if (acm) r.계약승낙일 = ovUsDate_(acm[1]);
  if (dts.length && lbls.length === dts.length) lbls.forEach(function (k, i) { if (k === 'closing') r.종결일 = dts[i]; else r.작성일 = dts[i]; });
  else if (clm) r.종결일 = ovUsDate_(clm[1]);
  else if (dts.length) { r.종결일 = dts[dts.length - 1]; if (dts.length > 1) r.경고.push('머리의 날짜(' + dts.join(', ') + ') 중 어느 것이 종결일인지 칸 이름과 짝이 안 맞아 마지막 날짜를 종결일로 봄 — 원문 확인'); }
  if (clm && !r.종결일) r.종결일 = ovUsDate_(clm[1]);
  const pl = lines.slice(0, start).findIndex(function (l) { return /^PROPERTY\s*:/i.test(l); });
  let loc = pl !== -1 ? lines[pl].replace(/^PROPERTY\s*:\s*/i, '') : '';
  if (loc && !/,\s*[A-Z]{2}\s+\d{5}/.test(loc)) { const cl = lines.slice(pl + 1, start).filter(function (l) { return /^[A-Za-z .]+,\s*[A-Z]{2}\s+\d{5}/.test(l); })[0]; if (cl) loc += ' ' + cl; }
  if (!loc) { const a2 = /\d+\s+[A-Za-z .]+,\s*[A-Za-z .]+,\s*[A-Z]{2}\s+\d{5}/.exec(hd); if (a2) loc = a2[0]; }
  r.부동산 = loc.trim();
  const who = function (re) { const i = lines.slice(0, start).findIndex(function (l) { return re.test(l); }); if (i === -1) return ''; const rest = lines[i].replace(re, '').replace(/^\s*:\s*/, '').trim(); if (rest && !/:\s*$/.test(rest)) return rest; const nx = lines[i + 1] || ''; return /:\s*$|^\d|^(?:Property|Seller|Buyer)/i.test(nx) ? '' : nx; };
  // [2026.10.22 시험가동 가상양도1] 콜론 없는 칸("Seller / Ji Won Moon", "Buyer   Kevin R. Patel")도 — 칸 이름 낱말 하나로 된 줄 또는 줄 첫머리 낱말(SELLER'S 제목 줄은 아님)
  r.매도인 = who(/^SELLER(?:\(S\))?\s*(?::|(?=\s)|$)/i); r.매수인 = who(/^Buyer(?:\s*\/\s*Borrower)?(?:\(S\))?\s*(?::|(?=\s)|$)/i);
  // ── 항목: 이름표 줄과 금액 줄을 따로 모아 나온 순서대로 짝짓는다(OCR이 표의 왼쪽 칸 이름표를 먼저, 오른쪽 금액 칸을 나중에 내보냄)
  const labels = [], amts = [], paired = [];
  let sec = null, secLine = -9;
  for (let i = start; i < lines.length; i++) {
    let l = lines[i];
    const s = isSec(l);
    if (s) { sec = s; secLine = i; if (s[1] === 'payoff') { const tp = /Total\s+Payoff\s*\$?\s*([\d,]+\.\d{2})/i.exec(l + ' ' + (lines[i + 1] || '')); if (tp) r.대출상환합계 = ovNum_(tp[1]); } continue; }
    if (/^\[\s*Total\s+Payoff/i.test(l)) { const tp = /([\d,]+\.\d{2})/.exec(l); if (tp) r.대출상환합계 = ovNum_(tp[1]); continue; }
    if (/^(?:DEBITS|CREDITS|DEBITS\s+CREDITS|DESCRIPTION)$/i.test(l) || ovIsColHead_(l)) continue;
    if (i === secLine + 1 && /^(?:COMPANY|INC\.?|LLC\.?|CORP\.?|CO\.)$/i.test(l)) continue; // 구획 머리가 두 줄로 끊긴 것("… CHICAGO TITLE / COMPANY")
    const noAmt = l.replace(OV_AMT_RE_, '').replace(/[\s$]/g, '');
    if (!noAmt) { (l.match(OV_AMT_RE_) || []).forEach(function (a) { amts.push(ovNum_(a)); }); continue; }
    if (/^(?:THIS\s+IS\s+A\s+FINAL|TOTALS?\s*(?:$|[\d$(\-]))/i.test(l)) { if (/^TOTALS?\b/i.test(l)) { const tt = l.match(OV_AMT_RE_); if (tt) r.합계 = ovNum_(tt[0]); } continue; }
    if (ovIsSignLine_(l)) continue; // [2026.10.22 시험가동 가상양도1] 맺음·서명 줄(금액 없음)은 이름표가 아님
    // 날짜만 있는 줄 = 앞 이름표의 기간 끝("… from 04/01/2026 to" / "05/06/2026")
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(l) && labels.length) { labels[labels.length - 1].label += ' ' + l; continue; }
    // 한 줄에 이름표 두 개가 붙은 것("HOA at … 06/01/2026 Seller Credit to Buyer")
    const parts = l.split(/\s+(?=(?:Seller|Buyer)'?s?\s+[Cc]redit\b)/);
    parts.forEach(function (p) {
      const tail = /^(.*?[A-Za-z)].*?)\s+(-?\$?\s*\d{1,3}(?:,\d{3})*\.\d{2}|\(\$?\s*\d{1,3}(?:,\d{3})*\.\d{2}\))$/.exec(p); // 이름표 뒤에 금액이 같은 줄로 붙은 것
      const kw = sec ? null : ovLblCls_(p); // [2026.10.22 시험가동 가상양도1] 구획 머리가 없으면 이름표 낱말로 성격을 정함
      const cls = /Withholding|FTB\s*593|FIRPTA|Form\s*593/i.test(p) ? 'withholding' : /Net\s+Proceeds|BALANCE\s+DUE|Cash\s+(?:to|from)\s+(?:Seller|Buyer|Borrower)/i.test(p) ? 'net' : isPriceLbl(p) ? 'price' : /Earnest\s+Money|Deposit/i.test(p) ? 'deposit' : sec ? sec[1] : kw ? kw[0] : 'other';
      // 매수인에게 준 크레딧(Seller Credit to Buyer)은 대출·안분이 아니라 실질 매매대금 할인일 수 있어 판단으로
      const it = { label: p.replace(/^Title\s*-\s*/i, '').trim(), cls: cls, use: cls === 'withholding' ? 'tax' : /Seller'?s?\s+Credit\s+to\s+Buyer/i.test(p) ? 'judge' : sec && cls === sec[1] ? sec[2] : kw && cls === kw[0] ? kw[1] : (cls === 'other' ? 'judge' : 'no') };
      if (tail && !/\/(?:day|month|monthly)|\bper\b|@|for\s+[\d,]+\.\d{2}/i.test(tail[1].slice(-12))) { it.label = tail[1].replace(/^Title\s*-\s*/i, '').trim(); it.usd = ovNum_(tail[2]); paired.push(it); }
      else labels.push(it);
    });
  }
  // [2026.10.22 시험가동 가상양도1] 순수령액(NET PROCEEDS·Cash to/from) 이름표 뒤에 남은 금액 없는 이름표(맺음말·주석 등)는 항목이 아니다 — 수가 안 맞을 때만 잘라 낸다
  if (labels.length > amts.length) { let ni = -1; labels.forEach(function (x, i) { if (x.cls === 'net') ni = i; }); if (ni !== -1 && ni + 1 < labels.length && ni + 1 === amts.length) { r.경고.push('순수령액 뒤 금액 없는 이름표 ' + (labels.length - ni - 1) + '개(' + labels.slice(ni + 1).map(function (x) { return x.label.slice(0, 30); }).join(' / ') + ')는 항목에서 뺌'); labels.length = ni + 1; } }
  // 짝짓기 — 이름표 수와 금액 수가 같을 때만(다르면 어느 금액이 어느 항목인지 모름 → 항목은 비우고 경고)
  let items = null;
  if (labels.length && labels.length === amts.length) {
    items = labels.map(function (x, i) { return Object.assign({}, x, { usd: amts[i] }); }).concat(paired);
    // 사진 OCR은 같은 구획 안에서 이름표·금액 순서가 엇갈릴 수 있다(고객AM 사진: "Courtesy Discount"에 35, 다른 수수료에 −1,350) — 음수 금액은 할인·크레딧 이름표로 옮긴다(구획 합계는 그대로)
    items.forEach(function (x) {
      if (!(x.usd < 0) || /Discount|Credit|Refund/i.test(x.label)) return;
      const d = items.filter(function (y) { return y.cls === x.cls && y.usd > 0 && /Discount|Credit|Refund/i.test(y.label); })[0];
      if (d) { const v = d.usd; d.usd = x.usd; x.usd = v; r.경고.push('같은 구획(' + x.cls + ') 안에서 이름표·금액 순서가 엇갈려 음수 금액을 "' + d.label + '"로 옮김 — 구획 합계는 확실, 개별 짝은 원문 확인'); }
    });
  }
  else if (paired.length && !labels.length) items = paired;
  else r.경고.push('이름표 ' + labels.length + '개와 금액 ' + amts.length + '개의 수가 달라 항목별로 짝짓지 못함 — 매매대금·순수령액만 읽음(원문·번역본 확인)');
  const firstAfter = function (re) { const i = lines.findIndex(function (l) { return re.test(l); }); if (i === -1) return 0; for (let j = i; j < Math.min(lines.length, i + 8); j++) { if (/^\[|Payoff|\/day|\/month|\bper\b|@/i.test(lines[j])) continue; const m = lines[j].replace(/for\s+[\d,]+\.\d{2}/ig, '').match(OV_AMT_RE_); if (m && (j > i ? !lines[j].replace(OV_AMT_RE_, '').replace(/[\s$]/g, '') : /\d\.\d{2}\s*$/.test(lines[j]))) return ovNum_(m[0]); } return 0; };
  if (items) {
    const p = items.filter(function (x) { return x.cls === 'price'; })[0], n = items.filter(function (x) { return x.cls === 'net'; }).slice(-1)[0];
    r.매매대금 = p ? p.usd : firstAfter(/Total\s+Consideration|Sales?\s+Price|Selling\s+Price|Purchase\s+Price|Contract\s+(?:Sales?\s+)?Price|Sale\s+Price\s+of\s+Property|Consideration/i);
    if (n) r.순수령액 = n.usd;
    r.항목 = items.filter(function (x) { return x.cls !== 'price' && x.cls !== 'net'; });
  } else {
    r.매매대금 = firstAfter(/Total\s+Consideration|Sales?\s+Price|Selling\s+Price|Purchase\s+Price|Contract\s+(?:Sales?\s+)?Price|Sale\s+Price\s+of\s+Property|Consideration/i); // [2026.10.22 시험가동 가상양도1] 매수 정산서 칸 이름(Purchase Price)도
    const ni = lines.map(function (l, i) { return /Net\s+Proceeds/i.test(l) ? i : -1; }).filter(function (i) { return i !== -1; }).pop();
    if (ni != null) { const am = lines.slice(ni).join(' ').match(OV_AMT_RE_); if (am) r.순수령액 = ovNum_(am[am.length - 1]); }
  }
  // 검산(매도 정산서) — 매매대금 − 순수령액 = 차감 합. 안분·크레딧은 매도인 부담(−)인지 환급(+)인지 표에서 칸(차변·대변)이 안 보여 부호를 맞춰 본다
  if (!buy && r.매매대금 && r.순수령액 && r.항목) {
    const D = Math.round((r.매매대금 - r.순수령액) * 100);
    const fixed = r.항목.filter(function (x) { return x.cls !== 'proration' && x.cls !== 'deposit'; }).reduce(function (s, x) { return s + Math.round(x.usd * 100); }, 0);
    const pr = r.항목.filter(function (x) { return x.cls === 'proration'; });
    let found = null;
    if (pr.length <= 12) for (let mask = 0; mask < (1 << pr.length) && !found; mask++) { let s = fixed; pr.forEach(function (x, k) { s += (mask & (1 << k) ? -1 : 1) * Math.round(x.usd * 100); }); if (Math.abs(s - D) <= 1) found = mask; }
    if (found !== null) { pr.forEach(function (x, k) { x.side = found & (1 << k) ? '매도인 환급(대변)' : '매도인 부담(차변)'; }); r.검산 = true; }
    else { r.검산 = false; r.경고.push('검산 안 맞음: 매매대금 − 순수령액 = $' + (D / 100).toLocaleString('en-US') + ' ↔ 항목 차감 합이 다름 — 항목 짝이 틀렸거나 빠진 줄이 있음(원문 확인)'); }
  }
  return r;
}

function ovParseDeed_(t) {
  const r = { 종류: '미국 부동산 증서(' + ((/\b(GRANT|QUITCLAIM|WARRANTY|GIFT)\s+DEED/i.exec(t) || [])[1] || '').toUpperCase() + ' DEED)', kind: 'deed', 경고: [] };
  const rec = /(\d{1,2}:\d{2}\s*[ap]\.?m\.?)\s+(\d{1,2}\/\d{1,2}\/\d{2,4})/i.exec(t) || /Recorded[^\n]{0,120}?(\d{1,2}\/\d{1,2}\/\d{2,4})/i.exec(t);
  if (rec) r.등록일 = ovUsDate_(rec[2] || rec[1]);
  // [2026.10.22 시험가동 가상양도1] 등록일이 "Recording Date / March 10, 2015"(칸 이름 다음 줄, 달 이름 날짜)로 적힌 증서도 — 일반 규칙: 등록 칸 이름 바로 뒤 날짜
  if (!r.등록일) { const rd = new RegExp('(?:Recording\\s+Date|Date\\s+Recorded|Recorded\\s+(?:on|Date))\\s*:?\\s*\\n?\\s*' + OV_DATE_SRC_, 'i').exec(t); if (rd) r.등록일 = ovUsDate_(rd[1]); }
  const dn = /\b((?:19|20)\d{11})\b/.exec(t); if (dn) r.등록번호 = dn[1];
  const dd = /Dated\s*:?\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4})/i.exec(t); if (dd) r.서명일 = ovUsDate_(dd[1]);
  const g = /acknowledged,?\s*([\s\S]{2,160}?)\s+hereby\s+GRANT\(?s?\)?\s+to\s+([\s\S]{2,300}?)\s+the\s+following/i.exec(t);
  if (g) {
    r.양도인 = g[1].split(/,\s*(?:A|AN)\s+/i)[0].trim();
    const nre = /([A-Z][A-Z.'-]*(?:\s+[A-Z][A-Z.'-]*){1,4}),\s*(?:A|AN)\s+(?:MARRIED|SINGLE|UNMARRIED|WIDOW)/g; let nm; r.양수인 = [];
    while ((nm = nre.exec(g[2]))) r.양수인.push(nm[1].trim());
    if (!r.양수인.length) r.양수인 = [g[2].replace(/\s+/g, ' ').slice(0, 80)];
    const ten = /AS\s+(JOINT\s+TENANTS|TENANTS\s+IN\s+COMMON|COMMUNITY\s+PROPERTY)/i.exec(g[2]); if (ten) r.공유형태 = ten[1].toUpperCase().replace(/\s+/g, ' ');
  }
  // [2026.10.22 시험가동 가상양도1] 양도인·양수인이 칸("Grantor / 이름", "Grantee / 이름")으로 적힌 증서 — 이름 뒤 괄호 설명·쉼표 뒤 주소는 이름이 아님
  if (!r.양도인) { const gr = ovLabelVal_(t, 'Grantor\\(?s?\\)?'); if (gr) r.양도인 = gr.split(/\s*[(,]/)[0].trim(); }
  if (!r.양수인 || !r.양수인.length) { const ge = ovLabelVal_(t, 'Grantee\\(?s?\\)?'); if (ge) r.양수인 = ge.split(/\s+and\s+|\s*&\s*|;/i).map(function (x) { return x.split(/\s*[(,]/)[0].trim(); }).filter(Boolean); }
  // [2026.10.22 꿰맞추기 점검 묶음4·5] Grant Deed(양도증서)는 매매에도 쓰는 서식이라 그 자체로 증여가 아니다 — 무상 표시가 있을 때만 증여.
  //  일반 규칙: 증서 본문의 무상 표시(gift·bona fide gift·no/without consideration·nothing in return·love and affection, 이전세 없음 "NONE"/$0·증여)가 있으면 증여, 없으면 "양도증서(매매 등)"
  r.무상 = /BONA\s+FIDE\s+GIFT|\bGIFT\b|RECEIVED\s+NOTHING\s+IN\s+RETURN|(?:NO|WITHOUT)\s+(?:MONETARY\s+)?CONSIDERATION|LOVE\s+AND\s+AFFECTION|증\s*여/i.test(t) || /Documentary\s+Transfer\s+Tax\s+is\s+\$?\s*\[?\s*(?:NONE|0(?:\.00)?\b)/i.test(t);
  if (!r.무상) r.종류 = r.종류.replace(/\)$/, ' — 무상 표시 없음, 매매 등 양도증서)');
  const ad = /COMMONLY\s+KNOWN\s+AS\s*:?\s*([^\n]{5,80})/i.exec(t); if (ad) r.부동산 = ad[1].replace(/["']/g, '').trim();
  if (!r.등록일 && !r.서명일) r.경고.push('등록일·서명일을 읽지 못함');
  return r;
}

// [2026.10.22 꿰맞추기 점검 묶음4·5] 외국 세금 납부 기관 — 예전엔 IRS가 아니면 무조건 "캘리포니아주(FTB)"로 적었다(본 적 있는 서류 두 종류에만 맞춤).
//  일반 규칙: 서류에 적힌 기관 이름을 그대로 — 미국 연방(IRS: Internal Revenue Service·Direct Pay·EFTPS), 캘리포니아주(FTB), 다른 주 세무국("… Department of Revenue/Taxation"·"Comptroller"),
//  다른 나라 세무당국(국세청·Revenue Agency·Tax Office·HMRC·Finanzamt 등 — 줄에 적힌 이름), 기관 이름을 못 읽으면 "외국 세무당국(기관 이름 못 읽음)". 연방·주가 함께 보이면 서식 머리(앞 600자)를 먼저 본다
function ovTaxAgency_(t) {
  t = String(t || '');
  const pick = function (s) {
    if (/Franchise\s+Tax\s+Board|ftb\.ca\.gov|\bFTB\b/i.test(s)) return { 기관: '캘리포니아주(FTB)', us: true };
    if (/Internal\s+Revenue\s+Service|Direct\s*Pay|EFTPS|\bIRS\b/i.test(s)) return { 기관: '미국 연방(IRS)', us: true };
    const st = /\b((?:New\s+York|New\s+Jersey|North\s+Carolina|South\s+Carolina|North\s+Dakota|South\s+Dakota|West\s+Virginia|New\s+Mexico|Rhode\s+Island|[A-Z][a-z]{3,13})(?:\s+State)?)\s+(?:State\s+)?Department\s+of\s+(?:Revenue|Taxation(?:\s+and\s+Finance)?)\b/.exec(s) || /\b((?:Texas|Maryland)\s+Comptroller)\b/.exec(s);
    if (st) return { 기관: '미국 주 세무국(' + st[0].replace(/\s+/g, ' ').trim() + ')', us: true };
    const fo = /\b((?:HM\s+Revenue\s*(?:&|and)\s*Customs|HMRC|Canada\s+Revenue\s+Agency|Australian\s+Taxation\s+Office|Inland\s+Revenue(?:\s+Department)?|National\s+Tax\s+Agency|Finanzamt[^\n]{0,30}|Direction\s+g[ée]n[ée]rale\s+des\s+Finances\s+publiques|State\s+Taxation\s+Administration|[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}\s+(?:Tax(?:ation)?\s+(?:Office|Agency|Authority|Administration|Bureau|Department)|Revenue\s+(?:Agency|Authority|Service|Department))))\b/.exec(s);
    if (fo) return { 기관: '외국 세무당국(' + fo[1].replace(/\s+/g, ' ').trim() + ')', us: false };
    const kr = /(국세청|세무서|국세국|税務署|国税庁|税务局)/.exec(s);
    if (kr) return { 기관: '외국 세무당국(' + kr[1] + ')', us: false };
    return null;
  };
  return pick(t.slice(0, 600)) || pick(t) || { 기관: '외국 세무당국(기관 이름 못 읽음)', us: false, unknown: true };
}

function ovParseTaxPay_(t) {
  const ag = ovTaxAgency_(t);
  const r = { 종류: ag.us ? '미국 세금 납부확인서' : '외국 세금 납부확인서', kind: 'tax', 경고: [] };
  r.기관 = ag.기관; if (ag.unknown) r.경고.push('납부 기관 이름을 읽지 못함 — 원문 확인');
  r.구분 = /Withholding/i.test(t) ? '원천징수' : /Estimated\s+Tax/i.test(t) ? '예납(Estimated Tax)' : '';
  // [2026.10.22 시험가동 가상양도1] 금액 칸 이름이 "Amount"·"Amount Paid"·"Total (Paid)"인 확인서(FTB Web Pay)도, 칸 이름 다음 줄 값도 읽는다.
  //  일반 규칙: 납부 확인서의 금액·납부일·납부자는 칸 이름(줄 첫머리) 바로 뒤(같은 줄 또는 다음 줄)의 값
  // [2026.10.22 꿰맞추기 점검 묶음4·5] 금액 앞 통화 표시는 $만이 아니라 €·£·¥·통화 부호(USD·EUR·GBP·CAD·AUD)도 — 통화는 그대로 밝힘(원화 환산 환율은 그 통화로)
  const a1 = /Payment\s+Amount\s*:?\s*(?:[$€£¥]|(?:USD|EUR|GBP|CAD|AUD)\s?)\s*([\d,]+\.\d{2})/i.exec(t) || /(?:^|\n)[ \t]*(?:Amount\s+Paid|Total\s+(?:Amount\s+)?Paid|Payment\s+Total|Total\s+Amount|Amount|Total)[ \t]*:?\s*(?:[$€£¥]|(?:USD|EUR|GBP|CAD|AUD)\s?)\s*([\d,]+\.\d{2})/i.exec(t), tri = /\$\s*([\d,]+\.\d{2})\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{6,})/.exec(t);
  { const cu = /(?:Amount|Total|Paid)[^\n]{0,30}?([$€£¥]|USD|EUR|GBP|CAD|AUD)\s*[\d,]+\.\d{2}/i.exec(t); r.통화 = !cu || cu[1] === '$' ? (ag.us || !cu ? 'USD' : '달러(나라 확인)') : ({ '€': 'EUR', '£': 'GBP', '¥': 'JPY·CNY(확인)' }[cu[1]] || cu[1].toUpperCase()); if (r.통화 !== 'USD') r.경고.push('통화 ' + r.통화 + ' — 원화 환산은 그 통화의 기준환율로'); }
  r.금액 = a1 ? ovNum_(a1[1]) : tri ? ovNum_(tri[1]) : 0;
  const pd = /Payment\s+Date\s*:?\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i.exec(t)
    || /(?:^|\n)[ \t]*(?:Date\s+(?:Paid|of\s+Payment)|Paid\s+(?:on|Date)|Transaction\s+Date|Date)[ \t]*:?\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i.exec(t);
  r.납부일 = pd ? ovUsDate_(pd[1]) : tri ? ovUsDate_(tri[2]) : '';
  const cf = /Confirmation\s+Number\s*:?\s*([\d][\d-]{5,})/i.exec(t); r.확인번호 = cf ? cf[1] : tri ? tri[3] : '';
  const ty = /Tax\s+(?:Year|Period\s+for\s+Payment)[^\d]{0,30}((?:19|20)\d{2})/i.exec(t); if (ty) r.과세연도 = ty[1];
  // [2026.10.22 시험가동 가상양도1] 납부자 칸 "Taxpayer"·"Taxpayer Name"(줄 첫머리)도 — 뒤의 괄호 설명("(Nonresident alien …)")은 이름이 아님
  const sg = /Signed\s+in\s+as\s*:?\s*([A-Z][A-Za-z .]{2,40})/.exec(t) || /(?<!Bank\s)(?<!RDP'?s\s)\bName\s*\n\s*([A-Z][A-Z .]{2,40})\n/.exec(t)
    || /(?:^|\n)[ \t]*(?:Taxpayer(?:'?s)?(?:\s+Name)?|Primary\s+Taxpayer|Name)[ \t]*:?\s*([A-Z][A-Za-z.'-]*(?:[ \t]+[A-Z][A-Za-z.'-]*){1,4})/.exec(t);
  if (sg) r.납부자 = sg[1].trim();
  const sp = /Spouse\s*\/?\s*RDP'?s\s+Name\s*\n?\s*([A-Z][A-Z .]{2,40})/.exec(t); if (sp) r.배우자 = sp[1].trim();
  if (!r.금액 && !r.납부자) return null;
  if (!r.금액) r.경고.push('금액이 이 쪽에 없음(여러 쪽짜리 확인서의 한 쪽) — 같은 기관·연도의 다른 쪽과 합쳐 봄');
  return r;
}

function ovParseAppraisal_(t) {
  const r = { 종류: '미국 감정평가서(Appraisal Report)', kind: 'appraisal', 경고: [] };
  // "In my opinion, the defined value of the property as of is: July 15, 2015 / $900,000"(OCR이 날짜를 "is:" 뒤로 보냄)
  const v = /(?:market|defined)\s+value[\s\S]{0,300}?as\s+of[\s\S]{0,40}?(\d{1,2}\/\d{1,2}\/\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})[\s\S]{0,120}?\$\s*([\d,]{5,})/i.exec(t)
    || /appraised\s+value[^$]{0,120}\$\s*([\d,]{5,})/i.exec(t);
  if (v) { if (v[2]) { r.기준일 = ovUsDate_(v[1]); r.감정가 = ovNum_(v[2]); } else r.감정가 = ovNum_(v[1]); }
  // [2026.10.22 시험가동 가상양도1] 요약 쪽 감정서 — 최종 의견 칸("FINAL OPINION OF MARKET VALUE / $820,000")과 기준일 칸("Effective Date of Value / March 10, 2015", 달 이름 날짜)
  //  일반 규칙: 최종 의견 가치 칸 바로 뒤 금액, 기준일 칸 바로 뒤 날짜(같은 줄·다음 줄). 비교 방식별 가치(Indicated Value by …)는 최종 의견이 아님
  if (!r.감정가) { const fo = /(?:FINAL\s+)?(?:OPINION|RECONCILED|CONCLUSION)\s+OF\s+(?:MARKET(?:\s+VALUE)?|VALUE)[^$\d]{0,40}\$\s*([\d,]{5,})/i.exec(t); if (fo) r.감정가 = ovNum_(fo[1]); } // 칸 이름이 두 줄로 끊긴 것("… OF MARKET  $820,000 / VALUE")도
  if (!r.기준일) { const ef = /(?:effective\s+date|date\s+of\s+(?:value|appraisal))[^\d\n]{0,40}(\d{1,2}\/\d{1,2}\/\d{2,4})/i.exec(t) || new RegExp('(?:effective\\s+date(?:\\s+of\\s+(?:value|appraisal))?|date\\s+of\\s+(?:value|appraisal))\\s*:?\\s*\\n?\\s*' + OV_DATE_SRC_, 'i').exec(t); if (ef) r.기준일 = ovUsDate_(ef[1]); }
  if (!r.감정가) return null;
  // 작성(서명)일 — 기준일보다 한참 뒤면 소급감정(retrospective). 평가기간 밖에 만든 감정이 시가로 인정되는지는 판단이라 밝힌다
  const sd = /Date\s+of\s+Signature[^\n]*\n\s*(\d{1,2}\/\d{1,2}\/\d{4})/i.exec(t); if (sd) r.서명일 = ovUsDate_(sd[1]);
  if (/retrospective/i.test(t) || (r.서명일 && r.기준일 && r.서명일.slice(0, 4) - r.기준일.slice(0, 4) >= 1)) { r.소급감정 = true; r.경고.push('소급감정 — 기준일 ' + (r.기준일 || '?') + '의 가치를 ' + (r.서명일 || '나중') + '에 평가(' + (/desktop\s+appraisal/i.test(t) ? '현장 확인 없는 탁상감정, ' : '') + '평가기간 밖 감정을 시가로 쓸 수 있는지 판단 필요)'); }
  return r;
}

// [2026.10.22 시험가동 가상양도1] 칸 이름 바로 뒤의 값(같은 줄, 없으면 다음 줄) — 영문 표 서류(계약서 요약·청구서)를 줄 단위로 읽는다. re는 칸 이름 정규식 글자(줄 첫머리에서만)
function ovLabelVal_(t, re) {
  const m = new RegExp('(?:^|\\n)[ \\t]*(?:' + re + ')[ \\t]*:?[ \\t]*(?:\\n\\s*)?([^\\n]{1,160})', 'i').exec(String(t || '').replace(/\r\n?/g, '\n'));
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}

// [2026.10.22 시험가동 가상양도1] 미국 부동산 매매계약서(Purchase Agreement·요약 쪽) — 매매대금·계약금·매수인·매도인·승낙일(계약 성립일)·종결 약정.
//  정산서의 매매대금·계약 승낙일과 대조하는 데 쓴다(양도가액은 정산서가 근거, 계약서는 대조용). 일반 규칙: 칸 이름 뒤 값(같은 줄·다음 줄), 매매대금이 없으면 이 규칙 대상 아님
function ovParsePurchaseAgr_(t) {
  const r = { 종류: '미국 부동산 매매계약서(Purchase Agreement)', kind: 'pa', 통화: 'USD', 경고: [] };
  const money = function (s) { const m = /\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d{4,}(?:\.\d{2})?)/.exec(String(s || '')); return m ? ovNum_(m[1]) : 0; };
  r.매매대금 = money(ovLabelVal_(t, '(?:Total\\s+)?Purchase\\s+Price|Sales?\\s+Price|Contract\\s+Price'));
  if (!r.매매대금) return null;
  r.계약금 = money(ovLabelVal_(t, 'Initial\\s+Deposit|Earnest\\s+Money(?:\\s+Deposit)?|Deposit')) || 0;
  r.매수인 = ovLabelVal_(t, 'Offer\\s+From(?:\\s*\\(\\s*Buyer\\s*\\))?|Buyer(?!\'?s?\\s+(?:Agent|Broker|Signature))(?:\'?s)?(?:\\s+Name)?');
  r.매도인 = ovLabelVal_(t, 'Seller(?!\'?s?\\s+(?:Agent|Broker|Acceptance|Signature))(?:\'?s)?(?:\\s+Name)?');
  r.부동산 = ovLabelVal_(t, 'Property(?:\\s+Address)?|Subject\\s+Property');
  r.작성일 = ovUsDate_(ovLabelVal_(t, 'Date\\s+Prepared|Offer\\s+Date|Date'));
  r.승낙일 = ovUsDate_(ovLabelVal_(t, 'Seller\'?s?\\s+Acceptance|Date\\s+of\\s+Acceptance|Acceptance(?:\\s+Date)?|Accepted'));
  r.종결약정 = ovLabelVal_(t, 'Close\\s+of\\s+Escrow|Closing(?:\\s+Date)?');
  if (!r.승낙일) r.경고.push('승낙일(계약 성립일)을 읽지 못함 — 원문 확인');
  return r;
}

// [2026.10.22 시험가동 가상양도1] 영문 청구서·영수증(Invoice/Receipt) — 발행처·청구 번호·발행일·지급일·청구 대상·공사 내용·허가 번호·품목과 합계(품목 합 = 합계 검산).
//  공사·수리 대금은 자본적지출 후보이고, 자본적지출(가치 증가·내용연수 연장)인지 수선비인지는 판단이라 정하지 않는다. 일반 규칙: 칸 이름·합계 낱말로 읽고 파일 이름은 보지 않음
function ovParseInvoice_(t) {
  const r = { 종류: '영문 청구서·영수증(Invoice/Receipt)', kind: 'invoice', 통화: 'USD', 경고: [], 항목: [] };
  const lines = String(t || '').split(/\n/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean), jt = lines.join('\n');
  const vm = /([A-Z][A-Za-z0-9&.,' -]{1,60}?\b(?:Co\.|Company|Inc\.?|LLC|L\.L\.C\.|Corp\.?|Corporation|Ltd\.?))/.exec(lines.slice(0, 6).join('\n'));
  r.발행처 = vm ? vm[1].trim() : ovLabelVal_(jt, 'From|Vendor|Contractor|Company');
  const no = /(?:Invoice|Receipt)\s*(?:#|No\.?|Number)\s*:?\s*([A-Z0-9][A-Z0-9-]{2,})/i.exec(jt); if (no) r.번호 = no[1];
  const dm = new RegExp('(?:Invoice\\s+Date|Date\\s+of\\s+Invoice|(?:^|\\n|—|–|\\|)\\s*Date)\\s*:?\\s*\\n?\\s*' + OV_DATE_SRC_, 'i').exec(jt); if (dm) r.발행일 = ovUsDate_(dm[1]);
  const pm = new RegExp('\\bPAID\\b[^\\n]{0,60}?' + OV_DATE_SRC_, 'i').exec(jt) || new RegExp('(?:Payment\\s+Date|Date\\s+Paid)\\s*:?\\s*\\n?\\s*' + OV_DATE_SRC_, 'i').exec(jt); if (pm) r.지급일 = ovUsDate_(pm[1]);
  r.청구대상 = ovLabelVal_(jt, 'Bill(?:ed)?\\s+To|Sold\\s+To|Customer|Client');
  const wm = /(?:^|\n)(?:Work(?:\s+Performed)?|Description\s+of\s+Work|Scope(?:\s+of\s+Work)?|Project|Job\s+Description)\s*:?\s*\n?([^\n]{5,200}(?:\n(?!(?:Permit|Items?|Amount|Description|Qty|Quantity)\b)[^\n]{5,200}){0,2})/i.exec(jt);
  if (wm) r.공사내용 = wm[1].replace(/\s+/g, ' ').trim();
  const pl = lines.filter(function (l) { return /Permit\s*(?:No\.?|#|Number)?\s*:?\s*\d{2,}[\w-]*/i.test(l); })[0]; if (pl) r.허가 = pl.slice(0, 100);
  // 품목 — 칸 머리(Item·Amount) 뒤부터 이름표 줄과 금액 줄을 나온 순서대로 짝짓는다(정산서와 같은 방식). 합계 낱말 줄은 합계 자리
  let st = lines.findIndex(function (l) { return ovIsColHead_(l); });
  if (st === -1) { const fa = lines.findIndex(function (l) { return (l.match(OV_AMT_RE_) || []).length > 0; }); st = fa <= 0 ? 0 : fa - 1; }
  const labels = [], amts = [], paired = [];
  const isTot = function (l) { return /^(?:(?:Grand\s+|Invoice\s+)?TOTAL|Amount\s+Due|Balance\s+Due|Sub\s*-?\s*total)\b/i.test(l); };
  for (let i = st; i < lines.length; i++) {
    const l = lines[i];
    if (ovIsColHead_(l) || ovIsSignLine_(l)) continue;
    const noAmt = l.replace(OV_AMT_RE_, '').replace(/[\s$]/g, '');
    if (!noAmt) { (l.match(OV_AMT_RE_) || []).forEach(function (a) { amts.push(ovNum_(a)); }); continue; }
    if (!/[A-Za-z]/.test(l)) continue;
    const tail = /^(.*?[A-Za-z)].*?)\s+(-?\$?\s*\d{1,3}(?:,\d{3})*\.\d{2})$/.exec(l);
    const it = { label: tail ? tail[1] : l, tot: isTot(l), sub: /^Sub\s*-?\s*total/i.test(l) };
    if (tail) { it.usd = ovNum_(tail[2]); paired.push(it); } else labels.push(it);
  }
  let items = null;
  if (labels.length === amts.length) items = labels.map(function (x, i) { return Object.assign({}, x, { usd: amts[i] }); }).concat(paired);
  else if (!labels.length) items = paired;
  if (items) {
    const tot = items.filter(function (x) { return x.tot && !x.sub; }).slice(-1)[0];
    r.항목 = items.filter(function (x) { return !x.tot; }).map(function (x) { return { label: x.label.slice(0, 80), usd: x.usd }; });
    const sum = r.항목.reduce(function (s, x) { return s + Math.round(x.usd * 100); }, 0);
    if (tot) { r.합계 = tot.usd; r.검산 = Math.abs(sum - Math.round(tot.usd * 100)) <= 1; if (!r.검산 && r.항목.length) r.경고.push('품목 합 $' + (sum / 100).toLocaleString('en-US') + ' ↔ 합계 $' + tot.usd.toLocaleString('en-US') + ' — 원문 확인'); }
    else { r.합계 = sum / 100; r.경고.push('합계 줄이 없어 품목 합을 합계로 봄 — 원문 확인'); }
  } else {
    // 이름표·금액 수가 안 맞으면 — 가장 큰 금액이 나머지 합과 같을 때만 합계로(검산), 아니면 가장 큰 금액을 합계로 보되 ⚠
    const all = amts.concat(paired.map(function (x) { return x.usd; })), mx = Math.max.apply(null, all.length ? all : [0]);
    const rest = all.reduce(function (s, v) { return s + Math.round(v * 100); }, 0) - Math.round(mx * 100);
    r.합계 = mx; r.검산 = Math.abs(rest - Math.round(mx * 100)) <= 1 && all.length > 1;
    r.경고.push('이름표 ' + (labels.length + paired.length) + '개와 금액 ' + all.length + '개의 수가 달라 품목별로 짝짓지 못함' + (r.검산 ? ' — 가장 큰 금액이 나머지 합과 같아 합계로 봄' : ' — 가장 큰 금액을 합계로 봄(원문 확인)'));
  }
  if (!r.합계) return null;
  r.지급 = /\bPAID\b/i.test(jt) || /RECEIPT/i.test(lines.slice(0, 3).join(' '));
  const wk = (r.공사내용 || '') + ' ' + r.항목.map(function (x) { return x.label; }).join(' ');
  r.성격 = /replace|replacement|install|new\s+\w+\s+roof|addition|remodel|renovat|extension|upgrade/i.test(wk) ? '교체·설치·증설 공사 — 자본적지출 후보(판단 필요)' : /repair|patch|clean|maint|service\s+call|paint/i.test(wk) ? '수리·유지 — 수선비(필요경비 아님)일 수 있음(판단 필요)' : '공사·용역 대금 — 자본적지출인지 판단 필요';
  return r;
}

function ovToMarkdown_(r) {
  const u = function (v) { return '$' + Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  const out = ['### ' + r.종류];
  const kv = function (k, v) { if (v !== undefined && v !== null && v !== '') out.push('- ' + k + ': ' + v); };
  if (r.kind === 'sale' || r.kind === 'buy') {
    kv('부동산', r.부동산); kv('매도인', r.매도인); kv('매수인', r.매수인); kv('에스크로 번호', r.에스크로번호); kv('작성일', r.작성일); kv('종결일(Closing Date)', r.종결일);
    kv('매매대금', r.매매대금 ? u(r.매매대금) : ''); kv('순수령액(Net Proceeds)', r.순수령액 ? u(r.순수령액) : ''); kv('대출 상환 합계', r.대출상환합계 ? u(r.대출상환합계) : '');
    if (r.검산 !== undefined) kv('검산(매매대금 − 순수령액 = 항목 차감 합)', r.검산 ? '✓' : '⚠ 안 맞음');
    if (r.항목 && r.항목.length) { out.push('', '| 구분 | 항목 | 금액 | 세무 쓰임 |', '|---|---|---|---|'); r.항목.forEach(function (x) { const sc = OV_SECTIONS_.filter(function (s) { return s[1] === x.cls; })[0]; out.push('| ' + (sc ? sc[3] : x.cls === 'withholding' ? '원천징수' : x.cls === 'deposit' ? '계약금' : '기타') + ' | ' + x.label + ' | ' + u(x.usd) + (x.side ? ' (' + x.side + ')' : '') + ' | ' + (x.use === 'sure' ? (r.kind === 'buy' ? '취득부대비용 후보' : '양도비 후보') : x.use === 'judge' ? '판단 필요' : x.use === 'tax' ? '외국납부세액 후보' : '비용 아님') + ' |'); }); }
  } else if (r.kind === 'deed') {
    kv('등록일(Recorded)', r.등록일); kv('등록번호', r.등록번호); kv('서명일(Dated)', r.서명일); kv('양도인(Grantor)', r.양도인); kv('양수인(Grantee)', (r.양수인 || []).join(', ')); kv('공유 형태', r.공유형태); kv('무상(증여) 표시', r.무상 ? '예' : ''); kv('부동산', r.부동산);
  } else if (r.kind === 'tax') {
    kv('기관', r.기관); kv('구분', r.구분); kv('금액', r.금액 ? u(r.금액) : ''); kv('납부일', r.납부일); kv('확인번호', r.확인번호); kv('과세연도', r.과세연도); kv('납부자', r.납부자); kv('배우자', r.배우자);
  } else if (r.kind === 'appraisal') { kv('감정가', u(r.감정가)); kv('기준일', r.기준일); kv('작성(서명)일', r.서명일); }
  // [2026.10.22 시험가동 가상양도1] 매매계약서·청구서
  else if (r.kind === 'pa') { kv('부동산', r.부동산); kv('매도인', r.매도인); kv('매수인', r.매수인); kv('매매대금', u(r.매매대금)); kv('계약금', r.계약금 ? u(r.계약금) : ''); kv('작성일', r.작성일); kv('승낙일(계약 성립)', r.승낙일); kv('종결 약정', r.종결약정); }
  else if (r.kind === 'invoice') {
    kv('발행처', r.발행처); kv('번호', r.번호); kv('발행일', r.발행일); kv('지급일', r.지급일); kv('청구 대상', r.청구대상); kv('공사 내용', r.공사내용); kv('허가', r.허가);
    kv('합계', u(r.합계) + (r.지급 ? ' (지급 완료 표시)' : '')); if (r.검산 !== undefined) kv('검산(품목 합 = 합계)', r.검산 ? '✓' : '⚠ 안 맞음'); kv('세무 쓰임', r.성격);
    if (r.항목 && r.항목.length) { out.push('', '| 품목 | 금액 |', '|---|---|'); r.항목.forEach(function (x) { out.push('| ' + String(x.label).replace(/\|/g, '/') + ' | ' + u(x.usd) + ' |'); }); }
  }
  (r.경고 || []).forEach(function (w) { out.push('⚠ ' + w); });
  out.push('', '_달러 금액·날짜만 서류에서 읽었습니다. 원화 환산(기준환율)·지분·양도비 범위는 판단이라 처리개요에서 묻습니다._');
  return out.join('\n');
}

// [2026.10.18 정밀분석 12 블라인드] 내용으로 본 참고자료 — 이름이 "1.pdf"·"KakaoTalk_…"여도 머리(첫 1,500자)·꼬리로 안다. 사건 증빙이 아니라 판단 참고용(돌려주는 것: 사유, 아니면 '')
//  국세법령정보시스템 출력물(문서번호·요지·회신·답변내용) · 법제처 법령 원문("[시행 2026. 6. 2.] [법률 제21738호" / 꼬리 "법제처 … 국가법령정보센터") ·
//  이택스코리아 해석 · "[요지]·[회신]" 머리 + 해석 문서번호. 사전답변 본문 '사실관계'의 날짜·금액이 다른 칸 후보로 섞이지 않게 정리·사실 수집에서 뺀다
function docIsReferenceText_(text) {
  const t = String(text || ''), h = t.slice(0, 1500).replace(/\s+/g, ' '), tail = t.slice(-800).replace(/\s+/g, ' ');
  if (/국\s*세\s*법\s*령\s*정\s*보\s*시\s*스\s*템/.test(h) && /문\s*서\s*번\s*호|요\s*지|회\s*신|답\s*변\s*내\s*용|생\s*산\s*일\s*자/.test(h)) return '국세법령정보시스템 해석·판례 출력물';
  if (/\[\s*시\s*행\s*(?:19|20)\d{2}\s*\.\s*\d{1,2}\s*\.\s*\d{1,2}\s*\.?\s*\]\s*\[\s*(?:법\s*률|대\s*통\s*령\s*령|총\s*리\s*령|[가-힣]{0,10}부\s*령|[가-힣]{0,10}규\s*칙)\s*제\s*\d+\s*호/.test(h)) return '법령 원문(법제처)';
  if (/법\s*제\s*처/.test(tail) && /국\s*가\s*법\s*령\s*정\s*보\s*센\s*터/.test(tail)) return '법령 원문(국가법령정보센터)';
  if (/이\s*택\s*스\s*코\s*리\s*아|etaxkorea/i.test(h) && /요\s*지|회\s*신|질\s*의|판\s*례|예\s*규/.test(h)) return '세무 해석 자료(이택스코리아)';
  if (/\[\s*(?:요\s*지|회\s*신|질\s*의\s*요\s*지|답\s*변)\s*\]/.test(h) && /(?:[가-힣]{2,10}과|[가-힣]{2,12}\d\s*팀|서면|사전|기준)\s*-\s*\d/.test(h)) return '질의회신·예규(문서번호·요지)';
  // [2026.10.20 2번 밤샘 7바퀴] 판례·심판례·질의회신 본문 — 앞머리(600자, 빈칸 지움)에 판시사항·판결요지·결정요지·질의요지·회신요지가 있거나,
  //  사건번호(조심2022서2289·대법원 2020두12345·국심·감심)와 결정·판결·심판 낱말이 함께 있으면 참고자료(사건 증빙 아님). 5번 지휘 AI의 참고 자료 머리말 규칙(caseProcAiIsRefHead_)과 같은 낱말
  //  — 심판례 PDF가 '공시가격' 서류로 읽혀 사실·다시 읽기 대상이 되던 것(미관측 1건)
  const h6 = t.slice(0, 600).replace(/\s+/g, '');
  if (/판시사항|판결요지|결정요지|질의요지|회신요지|참조조문참조판례/.test(h6)) return '판례·심판례·질의회신(요지)';
  if (/(조심|국심|감심|심사)\d{4}[가-힣]{1,2}\d{2,6}|대법원\d{2,4}[가-힣]{1,2}\d{2,6}|\d{4}[누두구다]\d{3,6}/.test(h6.slice(0, 120)) && /결정|판결|심판|청구/.test(h6)) return '판례·심판례(사건번호)'; // 제목 자리(앞 120자)의 사건번호만 — 편지·메모 본문 속 인용은 아님
  return '';
}

function docRegressFile_() {
  const folder = getOrCreateSubfolder_(getChiefManagerFolder_(), '_자가치유');
  const it = folder.getFilesByName(DOC_REGRESS_FILE_);
  return it.hasNext() ? it.next() : folder.createFile(DOC_REGRESS_FILE_, '[]', 'application/json');
}

function docRegressHash_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s), Utilities.Charset.UTF_8)).slice(0, 12);
}

// 정리 결과의 "지문" — 종류·이름과, 결과표에 나온 1만 이상 숫자 묶음의 해시(고객 금액 자체는 저장하지 않는다).
// 표의 글씨·꾸밈이 바뀌어도 숫자가 같으면 같은 지문이라, 규칙이 실제로 다른 값을 읽게 됐을 때만 달라진다.
function docRegressFingerprint_(p) {
  const nums = (String((p && p.md) || '').match(/\d{1,3}(?:,\d{3})+|\b\d{5,}\b/g) || [])
    .map(function (n) { return n.replace(/,/g, ''); }).filter(function (n) { return Number(n) >= 10000; });
  const uniq = nums.filter(function (n, i) { return nums.indexOf(n) === i; }).sort();
  return { type: (p && p.type) || '', label: (p && p.label) || '', h: docRegressHash_(uniq.join('|')), n: uniq.length };
}

// 지금 규칙으로 새로 정리(정리 결과 캐시를 쓰지 않음 — 캐시는 예전 규칙의 결과일 수 있다). 글자(OCR)는 6시간 기억분을 쓴다.
function docRegressParseNow_(fileId) {
  const f = DriveApp.getFileById(fileId);
  const text = tc_docText_({ id: fileId, mimeType: f.getMimeType(), modified: f.getLastUpdated().getTime() });
  if (text === null) return { type: '', label: '', md: '' };
  return docParseText_(text);
}

// 표본 기준값 저장 — 점검하는 사람이(또는 Claude가) 표본 파일 목록을 주면 지금 결과를 기준으로 삼는다.
function docRegressSetBaseline_(body) {
  const ids = (body && body.fileIds || []).slice(0, 60);
  if (!ids.length) return { error: '표본 파일이 없습니다.' };
  const out = [], started = Date.now();
  for (var i = 0; i < ids.length; i++) {
    if (Date.now() - started > 300000) break;
    try { Utilities.sleep(1200); out.push(Object.assign({ fileId: ids[i] }, docRegressFingerprint_(docRegressParseNow_(ids[i])))); }
    catch (e) { out.push({ fileId: ids[i], error: String(e && e.message || e).slice(0, 120) }); }
  }
  // append: true면 기존 표본에 더한다(한 번에 다 돌리면 서버 실행 시간 한도에 걸려 나눠 저장) — 같은 파일은 새 값으로 바꾼다
  let all = out;
  if (body.append) {
    let prev = [];
    try { prev = JSON.parse(docRegressFile_().getBlob().getDataAsString('UTF-8') || '[]'); } catch (e) { prev = []; }
    const ids2 = out.map(function (x) { return x.fileId; });
    all = prev.filter(function (x) { return ids2.indexOf(x.fileId) === -1; }).concat(out);
  }
  docRegressFile_().setContent(JSON.stringify(all));
  PropertiesService.getScriptProperties().deleteProperty('DOC_REGRESS_CURSOR');
  PropertiesService.getScriptProperties().deleteProperty('DOC_REGRESS_STATE');
  return { success: true, saved: out.length, total: all.length, types: out.map(function (x) { return x.type || x.error || '?'; }) };
}

// 야간: 7일에 한 바퀴 — 밤마다 최대 8건씩(드라이브 OCR 한도·야간 시간 고려) 돌려 기준과 다르면 기록한다.
function docRegressRunNightly_(force) {
  const props = PropertiesService.getScriptProperties();
  let base = [];
  try { base = JSON.parse(docRegressFile_().getBlob().getDataAsString('UTF-8') || '[]'); } catch (e) { base = []; }
  base = base.filter(function (x) { return x && x.fileId && !x.error; });
  if (!base.length) return { skipped: '표본 없음' };
  let st = {};
  try { st = JSON.parse(props.getProperty('DOC_REGRESS_STATE') || '{}'); } catch (e) { st = {}; }
  const now = Date.now();
  if (!force && st.cycleDoneAt && now - st.cycleDoneAt < 6.5 * 86400000) return { skipped: '이번 주 점검 끝남' };
  let cur = Number(props.getProperty('DOC_REGRESS_CURSOR') || 0);
  if (cur === 0) { st.diffs = []; st.errors = []; st.checked = 0; st.startedAt = now; }
  const per = force ? base.length : 8, started = Date.now();
  for (var k = 0; k < per && cur < base.length; k++, cur++) {
    if (Date.now() - started > 240000) break;
    const b = base[cur];
    try {
      Utilities.sleep(1500);
      const fp = docRegressFingerprint_(docRegressParseNow_(b.fileId));
      st.checked = (st.checked || 0) + 1;
      const what = [];
      if (fp.type !== b.type) what.push('종류 ' + (b.type || '없음') + ' → ' + (fp.type || '못 알아봄'));
      else if (fp.h !== b.h) what.push('읽은 숫자 묶음이 달라짐(' + b.n + '개 → ' + fp.n + '개)');
      if (what.length) st.diffs.push({ fileId: b.fileId, label: b.label || b.type, what: what.join(', ') });
    } catch (e) {
      st.errors.push({ fileId: b.fileId, error: String(e && e.message || e).slice(0, 120) });
    }
  }
  if (cur >= base.length) { st.cycleDoneAt = now; cur = 0; st.total = base.length; }
  props.setProperty('DOC_REGRESS_CURSOR', String(cur));
  props.setProperty('DOC_REGRESS_STATE', JSON.stringify(st));
  return { success: true, checked: st.checked, diffs: (st.diffs || []).length, done: cur === 0 };
}

function registryParse(text) {
  var t = String(text || '')
    .replace(/\[인터넷 ?발급\][\s\S]{0,260}?가능\s*합니다\.?/g, ' ')
    .replace(/발급확인번호[^\n]*/g, ' ')
    .replace(/\n\d{30,}\n/g, '\n')
    .replace(/열람일시\s*:[^\n]*/g, ' ')
    .replace(/관할등기소[^\n]*/g, ' ')
    .replace(/\n\s*\d+\s*\/\s*\d+\s*\n/g, '\n')
    .replace(/(^|\s)열(\s+|\s*\n\s*)람(\s+|\s*\n\s*)용(?=\s|$)/g, ' ')
    .replace(/(^|\s)(열|람|용)(?=\s)/g, ' ')
    .replace(/m'|㎡|m\s?2/g, 'm2')
    // [2026.10.18 정밀분석 07_6] 전산이기 부기 사이에 다른 칸 글(공유자 이름·주민번호)이 끼면 부기 낱말만 지운다 — 통째로 지워 고객H(샘마을 갑2) 공유자가 사라졌다
    .replace(/부동산\s*등기법[\s\S]{0,90}?전산\s*이기/g, function (w) { return /\d{6}\s*-\s*[\d*]/.test(w) ? w.replace(/부동산\s*등기법|의\s*하\s*여|제\s*177\s*조\s*의|제\s*1\s*항\s*의\s*규\s*정\s*에|전산\s*이기/g, ' ') : ' '; })
    .replace(/\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일\s*행정구역\s*(?:명칭)?\s*변경[\s\S]{0,40}?등\s*[기가]/g, ' ')
    .replace(/행정구역\s*(?:명칭)?\s*변경으로\s*인하여/g, ' ')
    .replace(/도로명\s*주소[\s\S]{0,30}?\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일\s*등\s*[기가]/g, ' ')
    .replace(/(^|[\s(])태(\s+\d)/g, '$1대$2');
  var idxs = [], reId = /고유번호\s*([0-9]{4}-[0-9]{4}-[0-9]{6})/g, m;
  while ((m = reId.exec(t))) idxs.push({ at: m.index, id: m[1] });
  if (!idxs.length) {
    // 법인등기부(상호·본점·임원)는 부동산 등기부가 아니다 — 이유를 알려 준다
    if (/등기필\s*정보|등기필증|등기완료\s*통지|등기\s*신청\s*수수료|영수필/.test(t)) return { isRegistry: false, 사유: '등기필증·영수증(등기부 아님)', docs: [] };
    if (/등기번호/.test(t) && /상\s*호/.test(t) && /본\s*점/.test(t)) return { isRegistry: false, 사유: '법인등기부(부동산 등기부 아님)', docs: [] };
    // 일부 장만 있거나 OCR이 머리말을 뭉갠 부동산 등기부(#17 을구 1장)도 받아서 읽을 수 있는 만큼 읽고 경고를 붙인다
    var partial = /등\s*기\s*목\s*적/.test(t) && /(근저당권|소유권|가압류|압류|전세권)/.test(t) && /제\s*\d{3,6}\s*호/.test(t);
    if (!/(소유권에\s*관한\s*사항|표\s*제\s*부)/.test(t) && !partial) return { isRegistry: false, docs: [] };
    idxs.push({ at: 0, id: '' });
  }
  var docs = [], seen = {};
  idxs.forEach(function (x, i) {
    var start = i === 0 ? 0 : Math.max(idxs[i - 1].at + 1, x.at - 220);
    var end = i + 1 < idxs.length ? Math.max(x.at + 1, idxs[i + 1].at - 220) : t.length;
    var seg = t.slice(start, end);
    if (x.id && seen[x.id] !== undefined) { docs[seen[x.id]].text += '\n' + seg; return; }
    if (x.id) seen[x.id] = docs.length;
    docs.push({ id: x.id, text: seg });
  });
  // [2026.10.19 3번 읽기 — 2번 넘김 "등기부 대상 부동산 칸"] 쪽 머리 "[종류] 소재지"가 앞 쪽과 다른 부동산이면 다른 등기부의 쪽 — 고유번호가 든 1쪽 없이 뒷장(을구)만 묶인
  //  제출용 묶음(고객B 「02 등기부등본.pdf」: 사당동 토지 뒤에 과천 원문동 집합건물 을구 1장)에서 그 장이 앞 등기부에 붙어 원문동이 소재지로 안 잡혔다. 거기서 새 문서(고유번호 빈칸)로 나눈다
  var normA = function (s) { return String(s || '').replace(/고유번호.*$/, '').replace(/[\s,.()]/g, ''); };
  var sameA = function (a, b) { if (!a || !b) return true; if (a.indexOf(b) !== -1 || b.indexOf(a) !== -1) return true; var k = 0; while (k < a.length && k < b.length && a.charAt(k) === b.charAt(k)) k++; return k >= Math.min(a.length, b.length) * 0.8; };
  var out = [];
  docs.forEach(function (d) {
    var hre = /\[(?:집합건물|토지|건물)\]\s*([^\n]{4,120})/g, hm, cuts = [], first = '';
    while ((hm = hre.exec(d.text))) {
      var a = normA(hm[1]); if (a.replace(/[\d-]/g, '').length < 4) continue;
      // 쪽 머리만 — 공동담보목록·대지권 목록의 "[토지] … 수원지방법원 안양등기소 … 2002년1월24일" 줄은 머리가 아님(고객Z 관양동 등기부가 58개로 쪼개졌다).
      //  머리 줄은 소재지뿐(법원·등기소·날짜 없음)이고, 바로 뒤(300자 안)에 표제부·갑구·을구 머리가 온다
      if (/법원|등기소|등기국|\d{4}\s*년/.test(hm[1])) continue;
      if (!/표\s*제\s*부|[【\[]\s*[갑을]\s*구?|소유권\s*(?:이외의\s*권리)?에\s*관한\s*사항|순위\s*번호/.test(d.text.slice(hm.index + hm[0].length, hm.index + hm[0].length + 300))) continue;
      if (!first) { first = a; continue; }
      if (!sameA(first, a) && !cuts.some(function (c) { return sameA(c.a, a); })) cuts.push({ at: hm.index, a: a });
    }
    if (!cuts.length) { out.push(d); return; }
    var pos = 0;
    cuts.forEach(function (c, i) { out.push({ id: i === 0 ? d.id : '', text: d.text.slice(pos, c.at), part: i > 0 }); pos = c.at; });
    out.push({ id: '', text: d.text.slice(pos), part: true });
  });
  return { isRegistry: true, docs: out.map(function (d) { var one = registryParseOne_(d.id, d.text); if (d.part && !d.id) one.경고.push('고유번호가 든 첫 장 없이 이 부동산의 일부 장만 있음(앞 등기부와 쪽 머리 소재지가 다름) — 고유번호·표제부는 원문·전부 증명서로 확인'); return one; }) };
}

// 기재 찾기 — 순위번호(1, 2, 22-1…)로 시작해야 기재. 순위번호는 커지는 순서여야(주소 숫자·본문 속 "8번압류" 배제).
function registryStripHeader_(t) {
  return String(t || '').replace(/\s+/g, ' ')
    .replace(/순위번호|등\s*기\s*목\s*적|등\s*기\s*원\s*인|권\s*리\s*자\s*및\s*기\s*타\s*사\s*항|[【\[]\s*[갑을]\s*구\s*[】\]]|(^|\s)[갑을]\s+구(?=\s)|접\s+수(?=\s)/g, ' ')
    // [2026.10.20] 순위번호 밑의 전산이기 전 순위 "(전 4)"가 순위번호와 목적 사이에 끼면 기재를 놓쳤다("1 (전 4) 소유권이전") — 걷어낸다
    .replace(/\(\s*전\s*\d{1,3}(?:\s*-\s*\d{1,2})?\s*\)/g, ' ')
    .replace(/\s+/g, ' ');
}

function registryEvents_(s, headRe) {
  var out = [], re = /(^|\s)(\d{1,3}(?:-\d{1,2})?)\s+(?=\S)/g, m, last = 0;
  // [2026.10.18 정밀분석 07_2] "1번방현순지분전부이전청구권가등기"는 지분 가등기 — 지분이전으로 읽지 않게 가등기 갈래를 먼저(갑구기타로 감)
  var refRe = /^((?:\d+\s*번\s*[가-힣]{0,14}?\s*(?:,|및|내지)?\s*)+)(지분\s*(?:전부|일부)?\s*이\s*전\s*(?:청\s*구\s*권|담\s*보)(?:\s*가\s*(?:등\s*기)?)?|지분\s*(?:전부|일부)?\s*이\s*전(?!\s*(?:청\s*구\s*권|담\s*보))|근저당권\s*(?:변경|이전)|전세권\s*변경|등기명의인\s*표시(?:\s*(?:변경|경정))?|[지자]\s*분\s*(?:전부|일부)?\s*(?:가\s*압(?:\s*류)?|압\s*류|가\s*처(?:\s*분)?)(?![가-힣]))/;
    // [2026.10.20] "2번○○지분가압 [접수일·원인일] 류" — 칸이 좁아 "가압류"가 갈리면 기재를 통째로 놓쳤다(표본 32건 중 4건, 순위번호 교차검증으로 드러남). "지분가압"·"지분가처"까지만 보여도 가압류·가처분
  while ((m = re.exec(s))) {
    var rank = m[2], major = parseInt(rank, 10), bodyAt = re.lastIndex;
    re.lastIndex = m.index + m[1].length + rank.length; // 숫자만 소비 — 다음 후보("200-24 2 소유권이전"의 2)를 놓치지 않게
    if (major < last || major > last + 60) continue;
    var rest = s.slice(bodyAt, bodyAt + 700);
    var kind = '', km;
    // "n번…, m번… (등기)말소" — 사이에 OCR이 다른 칸 글(제NNNN호·원인 등)을 끼워 넣어도 "말소"까지 번호를 모은다
    // "n번 등기명의인표시 경정·근저당권변경·지분이전"이 먼저 — 말소 훑기가 이것들을 말소로 잘못 읽지 않게
    km = refRe.exec(rest);
    if (km) kind = km[0].replace(/\s+/g, '').replace(/가압$/, '가압류').replace(/가처$/, '가처분').replace(/자분((?:전부|일부)?(?:가압류|압류|가처분))$/, '지분$1');
    // [2026.10.18 정밀분석 5 지분별] 표 칸이 좁아 "n번 ○○지분전부 / 이전"이 두 줄로 갈려 사이에 다른 칸 글(접수일·원인일·"공유자 지분 2분의 1")이 끼면
    //  기재 자체를 놓쳤다(고객L 갑9 "8번한○○지분전부 2014년12월2일 2014년12월2일 공유자 지분 2분의 1 / 이전 제172009호 증여" — 남편 지분 1/2 증여가 통째로 빠짐,
    //  고객A "1번조○○지분전부 … 이전", 고객AC "공유자전원지분전부 / 이전"). 다음 기재(순위번호 + 목적) 전 160자 안에 낱말 "이전"이 따로 나오면 지분이전 기재로 본다
    //  — 사이에 근저당·전세권·(가)압류·가처분·가등기·설정·말소가 끼면(다른 목적) 아니고, "이전등기말소"처럼 뒤에 말이 붙으면 아님. 지분 사이 "9.92분의9.41 중 일부(744분의57.76)"도 받는다
    if (!kind) {
      var sm = /^((?:\d+\s*번\s*[가-힣]{0,14}?\s*(?:,|및|내지)?\s*)+|공\s*유\s*자\s*전\s*원\s*)지\s*분\s*(?:[\d.,]+\s*분\s*의\s*[\d.,]+\s*중\s*)?(전\s*부|일\s*부)?(?:\s*\([^)]{0,30}\))?/.exec(rest);
      if (sm) {
        var tail = rest.slice(sm[0].length, sm[0].length + 160);
        var stopT = tail.search(/\s\d{1,3}(?:-\d{1,2})?\s+(?:\d+\s*번|소유권|가압류|압류|근저당|전세권|임의경매|강제경매|가처분|가등기)/);
        var win = stopT === -1 ? tail : tail.slice(0, stopT);
        var im = /(^|[^가-힣])이\s*전(?![가-힣])/.exec(win);
        if (im && !/근저당|전세권|가압류|압류|가처분|가등기|설정|말\s*소/.test(win.slice(0, im.index)) && !/^\s*(?:등\s*기\s*)?말\s*소/.test(win.slice(im.index + im[0].length))) kind = sm[1].replace(/\s+/g, '') + '지분' + String(sm[2] || '').replace(/\s+/g, '') + '이전';
      }
    }
    if (!kind && /^\d+\s*번/.test(rest)) {
      var ms = /말\s*소/.exec(rest);
      // 다음 기재(순위번호 + 목적)가 시작되거나 다른 등기목적이 나오면 거기서 멈춘다
      var stopAt = rest.search(/\s(소유권(?:일부)?이전|소유권보존|근저당권설정|전세권설정|가압류|압류)\s|\s\d{1,3}(?:-\d{1,2})?\s+(?:\d+\s*번|소유권|가압류|압류|근저당|전세권|임의경매|강제경매)/);
      if (ms && (stopAt === -1 || ms.index < stopAt)) {
        var nums = (rest.slice(0, ms.index).match(/(\d+)\s*번/g) || []).map(function (x) { return x.replace(/\D/g, ''); });
        kind = nums.join(',') + '번말소';
      }
    }
    if (!kind) { km = headRe.exec(rest); if (km) kind = km[0].replace(/\s+/g, ''); }
    // [2026.10.22 꿰맞추기 점검 묶음4·5] 등기목적 칸은 좁아 "소유권 / 보존"·"소유권 / 이전"처럼 낱말이 줄에서 갈린다(가상양도3 용인 등기부 — 갑1·2·3이 모두 "소유권\n이전").
    //  예전엔 기재를 못 찾아 날짜 묶음이 기재 경계 없이 이웃 줄과 짝지어져(갑2 원인일 + 갑3 접수일) 취득일이 양도 접수일로 나왔다.
    //  일반 규칙: 순위번호 뒤 앞 낱말 2~4개를 빈칸 없이 이어 붙여 등기목적 이름과 맞으면 그 목적으로 본다(이어 붙인 것이 맞을 때만 — 본문 글을 목적으로 지어내지 않음)
    if (!kind) {
      var hw = rest.split(/\s+/).filter(Boolean);
      for (var hk = 2; hk <= 4 && !kind && hk <= hw.length; hk++) { var hj = hw.slice(0, hk).join(''); if (/\d/.test(hj)) break; km = headRe.exec(hj); if (km && km[0].length > hw[0].length) kind = km[0]; }
    }
    if (!kind) continue;
    last = major;
    out.push({ rank: rank, kind: kind, at: bodyAt });
  }
  return out;
}

// 날짜 묶음(접수일·원인일) 단위로 자르기 — 등기부는 칸이 섞여도 "접수일 원인일 → 원인 → 권리자" 순서는 거의 유지된다.
// 기재마다 "자기 위치 다음의 첫 (아직 안 쓴) 날짜 묶음"을 짝짓고, 원인·권리자·금액은 그 묶음 안에서만 읽는다(2026-10-10 표본 36건 기준).
function registryClusters_(s, evs) {
  var starts = (evs || []).map(function (e) { return e.at; });
  var crosses = function (a, b) { return starts.some(function (p) { return p > a && p <= b; }); };
  var ds = regDates_(s), cl = [];
  for (var i = 0; i < ds.length; i++) {
    var c = { start: ds[i].at, dates: [ds[i].d] };
    if (i + 1 < ds.length && ds[i + 1].at - ds[i].at < 80 && !crosses(ds[i].at, ds[i + 1].at)) { c.dates.push(ds[i + 1].d); i++; }
    cl.push(c);
  }
  cl.forEach(function (c, k) {
    c.end = k + 1 < cl.length ? cl[k + 1].start : s.length;
    c.text = s.slice(c.start, c.end);
    var a = c.dates[0], b = c.dates[1] || '';
    c.접수일 = b && b > a ? b : a; c.원인일 = b ? (b > a ? a : b) : '';
  });
  return cl;
}

function registryAssign_(evs, cl) {
  var used = {};
  return evs.map(function (e) {
    for (var k = 0; k < cl.length; k++) if (!used[k] && cl[k].start >= e.at - 2) { used[k] = true; return cl[k]; }
    return null;
  });
}

// [2026.10.18 정밀분석 5 지분별] 소유권이전·지분이전 기재의 원인 상식 검사 — 해제·해지는 말소의 원인이지 소유권을 얻는 원인이 아니다(합의해제로 되돌리는 이전은 드물다).
//  고객L 갑7·8: "7 6번가등기말소 8 소유권이전 2009년9월1일 제65426호 2009년9월28일 제72205호 2009년9월1일 해제 2009년9월4일 매매" — 두 기재의 접수 칸이 먼저,
//  원인 칸이 뒤에 몰려 나와 8번이 7번의 원인일·원인 "해제"를 받았고, 그래서 매매로 산 1/2(거래가액 3.9억) 취득이 말없이 버려졌다.
//  앞 기재의 날짜 묶음이 이 기재 목적보다 뒤에서 시작하면(칸이 섞인 표지) 날짜 넷을 "앞 접수·이 접수·앞 원인·이 원인"으로 다시 짝짓고(접수일 ≥ 원인일, 다시 읽은 원인이
//  소유권 원인일 때만), 그래도 안 되면 기재를 버리지 않고 bad[i]에 "원인 확인필요"를 적는다.
function registryRepairCauses_(s, evs, cl, bad) {
  evs.forEach(function (e, i) {
    if (!/^(소유권(?!보존)|공유자)|지분.*이전$/.test(e.kind) || /청구권|담보|가등기/.test(e.kind) || !cl[i]) return; // 가등기는 소유권 기재가 아님(2026.10.18 정밀분석 07)
    var c = cl[i], cause = regCause_(c.text);
    if (!/^(해제|해지)$/.test(cause)) return;
    var pc = i > 0 ? cl[i - 1] : null;
    if (pc && pc.start > e.at && pc.dates.length === 2 && c.dates.length === 2) {
      var d1 = pc.dates[0], d2 = pc.dates[1], d3 = c.dates[0], d4 = c.dates[1], ds = regDates_(c.text), at4 = ds.length >= 2 ? ds[1].at : -1;
      if (at4 > 0 && d1 >= d3 && d2 >= d4) {
        var t2 = c.text.slice(at4), c2 = regCause_(t2);
        if (c2 && !/^(해제|해지|설정계약|변경계약)$/.test(c2)) {
          cl[i - 1] = { start: pc.start, end: c.start + at4, text: pc.text + c.text.slice(0, at4), dates: [d1, d3], 접수일: d1, 원인일: d3, repaired: true };
          cl[i] = { start: c.start + at4, end: c.end, text: t2, dates: [d2, d4], 접수일: d2, 원인일: d4, repaired: true };
          return;
        }
      }
    }
    bad[i] = '원인 "' + cause + '" — 해제·해지는 소유권을 얻는 원인이 아님(날짜·원인 칸이 다른 기재와 섞였을 수 있음), 원문 확인';
  });
}

// [2026.10.20] 순위번호를 글자인식이 놓친 소유권 기재 되살리기 — 순위번호 칸은 좁아 한 자리 숫자("4")가 통째로 빠지기 쉽다(드라이브 글자인식·Vision 둘 다).
//  예전엔 순위번호+목적이 없으면 기재로 안 봐서, 그 줄의 날짜 묶음(접수일·원인일·소유자·접수번호·거래가액)이 어느 기재에도 안 붙고 말없이 버려졌다.
//  어느 기재에도 안 쓰인 날짜 묶음이 소유권 기재의 표지를 모두 갖추면(날짜 둘·"소유자/공유자"·주민번호 붙은 명의인·접수번호·소유권 원인) 소유권이전 기재로 되살린다.
//  순위는 앞뒤 기재 사이의 빈 번호 수와 되살린 줄 수가 꼭 맞을 때만 그 번호로, 아니면 "?"로 두고 늘 ⚠확인필요(지어내지 않음).
//  되살린 줄은 확인필요라 계산기 칸 자동 채움(확인필요 뺀 소유권 이력)에는 안 들어가고, 취득일 후보·회보서 대조·화면·AI 요약에는 보인다.
function registryRecoverOrphans_(s, evs, cl, allCl) {
  var used = cl.filter(function (c) { return c; });
  var majorOf = function (e) { return parseInt(e.rank, 10); };
  allCl.forEach(function (c) {
    if (used.some(function (a) { return a.start <= c.start && c.start < (a.end == null ? a.start + 1 : a.end); })) return;
    if (c.dates.length !== 2 || !/(소유자|공유자|수탁자)/.test(c.text) || !/제\s*\d{3,7}\s*호/.test(c.text) || !/\d{6}\s*-\s*[\d*]/.test(c.text)) return;
    var cause = regCause_(c.text);
    if (!cause || /^(해제|해지|설정계약|변경계약|확정채권양도|계약양도|보존)$/.test(cause)) return;
    var hs = regHolders_(c.text).filter(function (h) { return !h.주민번호없음; });
    if (!hs.length) return;
    // 이미 읽은 소유권 기재와 같은 접수일·명의인이면 같은 줄을 두 번 읽은 것 — 되살리지 않음
    if (evs.some(function (e, i) { return cl[i] && cl[i].접수일 === c.접수일 && /소유권|지분|공유자/.test(e.kind); })) return;
    var pos = 0; while (pos < evs.length && evs[pos].at <= c.start) pos++;
    var prev = null, next = null, k;
    for (k = pos - 1; k >= 0; k--) if (!/^\d+-/.test(evs[k].rank)) { prev = evs[k]; break; }
    for (k = pos; k < evs.length; k++) if (!/^\d+-/.test(evs[k].rank)) { next = evs[k]; break; }
    // 날짜 순서도 맞아야 — 앞 기재 접수일 ≤ 이 접수일 ≤ 뒤 기재 접수일
    var pc = prev ? cl[evs.indexOf(prev)] : null, nc = next ? cl[evs.indexOf(next)] : null;
    if ((pc && pc.접수일 && pc.접수일 > c.접수일) || (nc && nc.접수일 && nc.접수일 < c.접수일)) return;
    evs.splice(pos, 0, { rank: '?', kind: '소유권이전', at: c.start, recovered: '순위번호를 글자인식이 놓침 — 순위 확인필요' });
    cl.splice(pos, 0, c);
    used.push(c);
  });
  // 순위 채우기 — 읽은 앞뒤 기재 사이에 되살린 줄이 n개이고 빈 번호도 꼭 n개면 차례로 그 번호(첫 기재 앞이면 1번부터). 아니면 "?" 그대로
  for (var i = 0; i < evs.length; i++) {
    if (!evs[i].recovered) continue;
    var j = i; while (j < evs.length && evs[j].recovered) j++;
    var p = null, q = null, k;
    for (k = i - 1; k >= 0; k--) if (!evs[k].recovered && !/^\d+-/.test(evs[k].rank)) { p = majorOf(evs[k]); break; }
    for (k = j; k < evs.length; k++) if (!evs[k].recovered && !/^\d+-/.test(evs[k].rank)) { q = majorOf(evs[k]); break; }
    var from = p != null ? p + 1 : 1;
    if (q != null && q - from === j - i) for (k = i; k < j; k++) { evs[k].rank = String(from + k - i); evs[k].recovered = '순위번호를 글자인식이 놓침 — 앞뒤 순위로 ' + evs[k].rank + '번 추정'; }
    i = j - 1;
  }
}

// [2026.10.20] 순위번호 빈 번호 — 읽은 기재(말소·등기명의인표시 포함)의 주 순위번호 가장 작은 값~가장 큰 값 사이에서 없는 번호
function registryRankGaps_(evs) {
  var have = {}, mn = Infinity, mx = 0;
  (evs || []).forEach(function (e) { var n = parseInt(e.rank, 10); if (n > 0) { have[n] = true; if (n < mn) mn = n; if (n > mx) mx = n; } });
  var miss = [];
  for (var n = mn; n < mx; n++) if (!have[n]) miss.push(n);
  return miss;
}

// (예전 방식, 참고용) 기재별 본문 — 기본은 "이 기재 ~ 다음 기재". 칸이 섞인 등기부(목적만 먼저 몰려 나와 기재 뒤에 날짜가 없음)는
// 접수번호(제NNNN호) 순서로 짝짓는다(개수가 맞을 때만). 반환 { spans:[{all, after}], warn }

function registryParseOne_(id, text) {
  var r = { 고유번호: id, 종류: '', 소재지: '', 표제부: {}, 소유권이력: [], 갑구기타: [], 소유권외: [], 경고: [] };
  // [2026.10.19 3번 읽기 — 2번 넘김 "등기부 대상 부동산 칸"] 쪽마다 머리에 "[종류] 소재지"가 되풀이된다 — 첫 머리가 "[집합건물] 고유번호 …"로 뭉쳐 소재지가 비면
  //  (고객B _증여세 등기부등본.pdf) 다음 쪽 머리의 소재지를 쓴다
  var kre = /\[(집합건물|토지|건물)\]\s*([^\n]{4,120})/g, km;
  while ((km = kre.exec(text))) { if (!r.종류) r.종류 = km[1]; var sj = km[2].replace(/\s+/g, ' ').replace(/고유번호.*$/, '').trim(); if (sj.replace(/[\s\d-]/g, '').length >= 4) { r.종류 = km[1]; r.소재지 = sj; break; } }
  // 갑구·을구 시작 — 괄호가 빠지거나(#6) 다른 칸 글이 끼어든(#25 "소유권에 수 관한 … 사항") OCR까지 대비해 단계적으로 찾는다
  var iEul = text.search(/\(?\s*소유권\s*이외의\s*권리에\s*관한\s*사항/);
  if (iEul < 0) iEul = text.search(/[【\[]\s*을\s*구?/);
  var iGap = text.search(/\(?\s*소유권에\s*관한\s*사항/);
  if (iGap < 0 || (iEul > 0 && iGap > iEul)) { var g2 = text.search(/[【\[]\s*(?:순위번호\s*\d*\s*)?갑\s*구?/); if (g2 >= 0 && (iEul < 0 || g2 < iEul)) iGap = g2; }
  if (iGap < 0) { var g3 = text.search(/\s\d{1,2}\s+소유권(?:보존|이전|일부이전)/); if (g3 >= 0 && (iEul < 0 || g3 < iEul)) iGap = g3; }
  var head = text.slice(0, iGap > 0 ? iGap : (iEul > 0 ? iEul : text.length));
  var gap = iGap > 0 ? text.slice(iGap, iEul > iGap ? iEul : text.length) : '';
  var eul = iEul > 0 ? text.slice(iEul) : '';
  // 머리말 없이 을구 장만 있는 문서(#17) — 근저당 등이 보이면 전체를 을구로 읽는다
  var eulOnly = iGap < 0 && iEul < 0 && /근저당권|전세권|지상권|임차권/.test(text);
  if (eulOnly) eul = text;
  // 표제부만 발급된 문서(#21 건물: "갑"·"소유권" 글자가 아예 없음)는 판독 실패가 아니다 — 소유자를 보려면 다른 증명서가 필요하다고 알린다
  if (eulOnly) r.경고.push('갑구(소유권) 장이 없는 일부 문서 — 을구(근저당 등)만 읽었음, 소유자는 원문·전부 증명서로 확인');
  else if (iGap < 0 && !/갑\s*구|소유권|소유자|근저당|압류|등\s*기\s*목\s*적/.test(text)) r.경고.push('이 문서에는 표제부만 있음(갑구·을구 없음) — 소유자·권리관계는 전부 증명서로 확인');
  else if (iGap < 0) r.경고.push('갑구(소유권) 부분을 찾지 못함 — 원문 확인 필요');
  // ---- 표제부 ----
  var flat = head.replace(/\s+/g, ' ');
  if (r.종류 === '토지') {
    var lm, lands = [], reL = /(대|전|답|임야|잡종지|도로|구거|하천|과수원|목장용지|공장용지|학교용지|주차장|주유소용지|창고용지|철도용지|제방|유지|양어장|수도용지|공원|체육용지|유원지|종교용지|사적지|묘지|광천지|염전)\s+(?:[\d-]+\s+)?([0-9,]+(?:\.[0-9]+)?)\s*m2/g;
    while ((lm = reL.exec(flat))) lands.push({ 지목: lm[1], 면적: Number(lm[2].replace(/,/g, '')) });
    if (lands.length) { r.표제부.지목 = lands[lands.length - 1].지목; r.표제부.면적 = lands[lands.length - 1].면적; if (lands.length > 1) r.표제부.면적변동 = lands.map(function (x) { return x.지목 + ' ' + x.면적; }); }
  }
  if (r.종류 === '집합건물') {
    // [2026.10.18 정밀분석 07_5·6·7] 대지권비율 칸이 두 줄로 접혀 "46875.2분의 1994년8월13일 대지권 (전 1) 85.861"처럼 등기원인 날짜가 분자 자리에 끼면
    //  연도(1994)를 분자로 읽었다(고객G·고객H·고객C 등 대지권 있는 집합건물 17건 중 10건). '분의' 바로 뒤가 "○년○월○일"이면 날짜·"대지권"·"(전 n)"을 건너뛰고
    //  그다음 숫자를 분자로. 분자 ≤ 분모, 분모 = 대지권의 목적인 토지 면적(합)으로 검산해 안 맞으면 ⚠(지어내지 않음)
    var djs = [], djm, djRe = /(\d[\d,.]*)\s*분\s*의\s*((?:\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일\s*)?(?:대\s*지\s*권\s*)?(?:\(\s*[가-힣]{1,2}\s*\d{1,3}\s*\)\s*)?)(\d[\d,]*(?:\.\d+)?)(?![\d,.]|\s*년)/g;
    while ((djm = djRe.exec(flat))) djs.push({ den: djm[1].replace(/,/g, ''), num: djm[3].replace(/,/g, ''), skipped: !!djm[2].trim() });
    if (djs.length) {
      var dl = djs[djs.length - 1];
      r.표제부.대지권비율 = dl.den + '분의 ' + dl.num;
      if (djs.length > 1) r.표제부.대지권비율변동 = djs.map(function (x) { return x.den + '분의 ' + x.num; });
      var lsA = flat.search(/대\s*지\s*권\s*의\s*목\s*적\s*인\s*토\s*지/), lsB = lsA >= 0 ? flat.slice(lsA + 12).search(/[【\[]|표\s*제\s*부|전\s*유\s*부\s*분/) : -1; // 다음 표제부(전유부분) 머리까지
      if (lsB >= 0) lsB += lsA + 12;
      // 목적 토지 칸의 면적은 필지마다 하나 — 여러 필지면 "대 대 20150.8m2 27994.2m2"처럼 지목·면적이 몰려 나와 칸 안의 면적을 모두 더한다(야탑동 3필지)
      var lsSeg = lsA >= 0 ? flat.slice(lsA, lsB > lsA ? lsB : lsA + 600) : '', lsSum = 0, lsM, lsRe = /(?:^|\s)([0-9][0-9,]*(?:\.[0-9]+)?)\s*m2/g;
      while ((lsM = lsRe.exec(lsSeg))) lsSum += Number(lsM[1].replace(/,/g, ''));
      var dden = Number(dl.den), dnum = Number(dl.num);
      if (!(dnum > 0 && dnum < dden)) r.경고.push('⚠ 대지권비율 ' + r.표제부.대지권비율 + ' — 분자가 분모보다 크거나 0(칸이 섞였을 수 있음) — 원문 확인');
      else if (lsSum > 0 && Math.abs(lsSum - dden) > 0.15) r.경고.push('⚠ 대지권비율 분모 ' + dl.den + '㎡ ≠ 대지권의 목적인 토지 면적 합 ' + Math.round(lsSum * 100) / 100 + '㎡ — 원문 확인');
      if (dl.skipped) r.표제부.대지권비율검산 = '칸이 접혀 날짜가 끼어 있던 것을 건너뛰고 읽음' + (lsSum > 0 && Math.abs(lsSum - dden) <= 0.15 ? ' — 분모 = 대지권 목적 토지 면적 ' + dl.den + '㎡ 일치' : '');
    }
    // [2026.10.14] 전유면적의 소수점이 쉼표로 읽히면("114, 192m2") 뒷자리만 잡혀 192㎡가 됐다(실사건) — 정수부 1천 미만 + 쉼표/점 + 숫자는 소수로 본다
    var ji = flat.search(/전유\s*부분/), ju = ji >= 0 ? /(\d{1,3})\s*[,.]\s*(\d{1,4})\s*m2|([0-9]+(?:\.[0-9]+)?)\s*m2/.exec(flat.slice(ji)) : null;
    if (ju) r.표제부.전유면적 = ju[1] ? Number(ju[1] + '.' + ju[2]) : Number(ju[3]);
  }
  if (r.종류 === '건물') {
    var floors = [], fm, reF = /((?:지하|지)?\s*\d+\s*층|지층|옥탑)\s*([0-9]+(?:\.[0-9]+)?)\s*m2/g;
    while ((fm = reF.exec(flat))) { var f = fm[1].replace(/\s/g, '') + ' ' + fm[2]; if (floors.indexOf(f) === -1) floors.push(f); }
    if (floors.length) r.표제부.층별면적 = floors.slice(0, 15);
  }
  // ---- 갑구 ----
  // 장이 바뀔 때마다 반복되는 표 머리글(#25 "1 갑 구 등 기 목 적 소유권이전")이 순위번호와 목적 사이에 끼면 기재를 놓친다 — 먼저 걷어낸다
  var g = registryStripHeader_(gap);
  // [2026.10.18 정밀분석 07_2·3·7 — 부동산등기법 §88·§91] "소유권이전청구권가등기"(·담보가등기)는 소유권을 옮기지 않는 순위 보전 등기라 소유권 이력이 아니라 갑구기타(권리 제한)로.
  //  예전엔 앞부분 "소유권이전"에 걸려 가등기권자가 지금 소유자가 됐다(고객M 000-0 고객M 관계인1, 고객N 000·000호 고객N 관계인1, 고객L 갑6 고객L 관계인2·고객L 관계인3). 소유자는 마지막 본등기로 정한다.
  //  글자인식이 "소유권이전청구권가 … 등기"처럼 끊어도 "청구권"까지 보이면 가등기로 본다
  var gEv = registryEvents_(g, /^(소유권(?:일부)?이전\s*(?:청\s*구\s*권|담\s*보)(?:\s*가\s*(?:등\s*기)?)?|소유권보존|소유권일부이전|소유권이전|공유자\s*전원\s*지분\s*전부\s*이\s*전|가압류|가처분|압류|임의경매개시결정|강제경매개시결정|신탁(?!재산)|등기명의인표시\s*(?:변경|경정))/);
  var gAllCl = registryClusters_(g, gEv);
  var gCl = registryAssign_(gEv, gAllCl);
  var badCause = {};
  registryRepairCauses_(g, gEv, gCl, badCause);
  registryRecoverOrphans_(g, gEv, gCl, gAllCl);
  // 말소 기록: 번호 → 말소 문구. 소유권 기재는 문구에 "소유권"이 있을 때만 말소로 본다(신탁등기·별도등기 말소는 소유권 말소가 아님 —
  // #26 "1번신탁등기말소", #10 "2번 별도등기 말소"를 소유권 말소로 잘못 보면 "현재 소유자 없음"이 되는 위험한 오류).
  var erasedG = {};
  var markG = function (n, phrase) { erasedG[n] = (erasedG[n] ? erasedG[n] + ' ' : '') + phrase; };
  gEv.forEach(function (e, i) {
    var c = gCl[i] || { text: '', 접수일: '', 원인일: '' };
    if (/말소$/.test(e.kind)) { (e.kind.replace(/번말소$/, '').match(/\d+/g) || []).forEach(function (n) { markG(n, e.kind); }); return; }
    if (/^(소유권|공유자)|지분.*이전$/.test(e.kind) && !/청구권|담보|가등기/.test(e.kind)) {
      r.소유권이력.push({ 순위: e.rank, 목적: e.kind, 접수일: c.접수일, 원인일: /보존/.test(e.kind) ? '' : c.원인일, 원인: /보존/.test(e.kind) ? '보존' : regCause_(c.text), 권리자: regHolders_(c.text),
        // [2026.10.15] 2006년 이후 매매 등기에는 신고한 실거래가액이 "거래가액 금…원"으로 적힌다 — 계약서가 없는 양도·취득의 금액 출처
        거래가액: /거\s*래\s*가\s*액/.test(c.text) ? regAmount_(c.text.slice(c.text.search(/거\s*래\s*가\s*액/))) : null });
      if (badCause[i]) r.소유권이력[r.소유권이력.length - 1].원인확인 = badCause[i]; // [2026.10.18 정밀분석 5] 버리지 않고 확인필요로 남김
      if (e.recovered) r.소유권이력[r.소유권이력.length - 1].순위추정 = e.recovered;
    } else if (/청구권|담보|가등기/.test(e.kind)) {
      // 가등기 — 가등기권자·원인(매매예약 등). 살아 있으면 본등기 때 순위가 가등기일로 소급되는 권리 제한(양도·증여·부담부 판단 참고)
      var gk = /청구권|가등기/.test(e.kind) && !/담보/.test(e.kind) ? '소유권이전청구권가등기' : '담보가등기';
      r.갑구기타.push({ 순위: e.rank, 목적: /^\d+번/.test(e.kind) ? e.kind.replace(/(지분(?:전부|일부)?이전).*$/, '$1') + (gk === '담보가등기' ? '담보가등기' : '청구권가등기') : gk, 접수일: c.접수일, 원인일: c.원인일, 원인: /예\s*약/.test(c.text) ? '매매예약' : regCause_(c.text), 가등기: true, 권리자: regHolders_(c.text).map(function (h) { return h.이름; }).join(', '), 청구금액: null });
    } else if (!/등기명의인표시/.test(e.kind)) {
      r.갑구기타.push({ 순위: e.rank, 목적: e.kind, 접수일: c.접수일, 청구금액: /청구금액/.test(c.text) ? regAmount_(c.text.slice(c.text.indexOf('청구금액'))) : null });
    }
  });
  // 순위번호와 떨어져 있어도 뜻이 분명한 단독 말소 문구("1번근저당권설정등기말소", "3번압류등기말소") — 사이에 숫자 없이 글자만 있을 때
  (g.match(/(\d+)\s*번\s*[가-힣\s]{0,20}?(?:등\s*기\s*)?말\s*소/g) || []).forEach(function (x) { markG(x.match(/\d+/)[0], x.replace(/\s+/g, '')); });
  // [2026.10.14] 협의분할 상속처럼 공유자 여럿이 다른 칸 글(옛 주소·전거) 뒤로 밀려 날짜 묶음 밖에 있으면 명의인이 비었다(실사건 → 현재 명의 "확인필요")
  r.소유권이력.forEach(function (x) {
    const frac = function (hs) { return hs.reduce(function (t, h) { const m = /(\d+)분의\s*(\d+)/.exec(h.지분 || ''); return t + (m ? Number(m[2]) / Number(m[1]) : 0); }, 0); };
    // [2026.10.20] 되살린 줄(순위추정)은 순위로 자리를 못 찾으니 건너뜀 — 다른 기재의 공유자가 섞였다
    if (/보존/.test(x.목적) || x.순위추정 || (x.권리자.length && (!x.권리자.some(function (h) { return h.지분; }) || frac(x.권리자) >= 0.999))) return; // 단독 명의이거나 지분 합이 1이면 그대로
    const k = gEv.findIndex(function (e) { return e.rank === x.순위; });
    if (k < 0) return;
    // [2026.10.18 정밀분석 5] 다음 기재 전까지만 — 예전엔 다음 "소유권" 기재까지 훑어, 사이의 가압류 채권자·법인(고객A 갑3·5 김흥권·주식회사네이버모터스)이
    //  상속 공유자로 끼었다(줄바꿈된 지분이전 기재를 새로 읽게 되면서 드러남). 등기명의인표시 변경(주소 변경 n-1)만 건너뛴다. 상속인은 법인일 수 없다
    const nextAt = gEv.slice(k + 1).filter(function (e) { return !/등기명의인표시/.test(e.kind); }).map(function (e) { return e.at; })[0] || g.length;
    const hs = regHolders_(g.slice(gEv[k].at, nextAt)).filter(function (h) { return (h.지분 || /상속|분할/.test(x.원인)) && !(/상속|분할/.test(x.원인) && /주식회사|\(주\)|조합|공사|공단|재단|법인|협회|은행|신탁|금고|캐피탈/.test(h.이름)); });
    const merged = x.권리자.concat(hs.filter(function (h) { return !x.권리자.some(function (o) { return o.이름 === h.이름; }); }));
    if (merged.length > x.권리자.length && (!x.권리자.length || frac(merged) <= 1.001)) x.권리자 = merged;
  });
  // [2026.10.16] 등기명의인표시 변경(개명) — "고객D 관계인1 옛 이름의 성명(명칭) 고객D 관계인1 변경 … 개명": 그 소유자의 지금 이름으로 바꾸고 옛 이름은 남긴다
  //  (고객D(고객D 납세자): 증여자를 옛 이름 "고객D 관계인1 옛 이름"으로 읽어 가족관계증명서의 "고객D 관계인1"과 맞추지 못해 관계를 못 정함)
  (g.match(/[가-힣]{2,4}\s*의\s*성\s*명\s*\(?\s*명\s*칭\s*\)?\s*[가-힣]{2,4}/g) || []).forEach(function (s) {
    var mm = /([가-힣]{2,4})\s*의\s*성\s*명\s*\(?\s*명\s*칭\s*\)?\s*([가-힣]{2,4})/.exec(s);
    if (!mm || mm[1] === mm[2] || /^(변경|경정)$/.test(mm[2])) return;
    r.소유권이력.forEach(function (x) { (x.권리자 || []).forEach(function (h) { if (h.이름 === mm[1]) { h.옛이름 = mm[1]; h.이름 = mm[2]; } }); });
  });
  r.갑구기타.forEach(function (x) { var p = erasedG[String(x.순위).split('-')[0]]; x.말소 = !!p && !/^[\d번\s]*(신탁|별도)/.test(p.replace(/^\d+번/, '')); });
  r.소유권이력.forEach(function (x) { var p = erasedG[String(x.순위).split('-')[0]]; if (p && /소유권/.test(p)) x.말소 = true; else if (p && /신탁/.test(p)) x.비고 = '신탁 기재 말소(소유권은 유지)'; });
  // ---- 을구 ----
  var u = registryStripHeader_(eul);
  // [2026.10.18 정밀분석 07_4] 지분근저당 "갑구2번김○○지분 [접수일·원인일·채권최고액] 전부근저당권설정" — 칸이 좁아 목적이 둘로 갈리면 을구 기재 자체를 놓쳤다
  //  (고객Z 189-20 14건, 고객A 을3). 목적 앞머리 "갑구n번 ○○지분"부터 120자 안의 "(전부|일부)근저당권설정·전세권설정"까지를 한 목적으로 본다(글자인식 "자분"도)
  var uEv = registryEvents_(u, /^(갑\s*구\s*\d+\s*번\s*[가-힣]{2,5}?\s*[지자]\s*분[\s\S]{0,120}?(?:전\s*부|일\s*부)?\s*(?:근\s*저\s*당\s*권|전\s*세\s*권)\s*설\s*정|근저당권설정|근저당권변경|근저당권이전|전세권설정|전세권변경|임차권설정|주택임차권|지상권설정|지역권설정|질권)/);
  uEv.forEach(function (e) { var nk = /^갑구(\d+)번([가-힣]{2,5}?)[지자]분.*?(전부|일부)?(근저당권설정|전세권설정)$/.exec(e.kind); if (nk) e.kind = '갑구' + nk[1] + '번' + nk[2] + '지분' + (nk[3] || '') + nk[4]; });
  var uCl = registryAssign_(uEv, registryClusters_(u, uEv));
  var erasedU = {};
  uEv.forEach(function (e, i) {
    var c = uCl[i] || { text: '', 접수일: '' }, x = c.text;
    if (/말소$/.test(e.kind)) { (e.kind.replace(/번말소$/, '').match(/\d+/g) || []).forEach(function (n) { erasedU[n] = true; }); return; }
    var amt = /채권최고액/.test(x) ? regAmount_(x.slice(x.indexOf('채권최고액'))) : (/전세금/.test(x) ? regAmount_(x.slice(x.indexOf('전세금'))) : (/임차보증금/.test(x) ? regAmount_(x.slice(x.indexOf('임차보증금'))) : null));
    var who = /(근저당권자|전세권자|임차권자|지상권자)\s*([가-힣()]{2,30}?)(?=\s|\d|$)/.exec(x);
    var target = /^(\d+)번/.exec(e.kind);
    // [2026.10.18 정밀분석 07_4·5] 권리자는 칸 이름 뒤의 금융기관·법인 이름을 먼저(주소 끝말 '안양시'·'경기도' 배제), 채무자 칸도 함께 —
    //  채무자가 소유자(증여자·피상속인)인지가 부담부증여 채무 인수(상증법 §47①)·상속 채무(§14)·담보 평가(§66) 판단의 출발점
    var who2 = regPartyAfter_(x, /(근저당권자|전세권자|임차권자|지상권자)/);
    var debtor = /근저당|전세권/.test(e.kind) ? regPartyAfter_(x, /채\s*무\s*자/) : '';
    var tgtShare = /^갑구\s*(\d+)\s*번\s*([가-힣]{2,5}?)\s*지분/.exec(e.kind); // "갑구2번김○○지분전부근저당권설정" — 그 사람 지분에만 설정된 근저당
    r.소유권외.push({ 순위: e.rank, 목적: e.kind, 대상순위: target ? target[1] : '', 접수일: c.접수일, 금액: amt, 권리자: who2 || (who && !/^(공동담보|채무자)/.test(who[2]) && !regIsPlaceWord_(who[2]) ? who[2] : ''), 채무자: debtor || '', 지분대상: tgtShare ? tgtShare[2] : '', 공동담보: /공\s*동\s*담\s*보/.test(x) || undefined });
  });
  (u.match(/(\d+)\s*번\s*[가-힣\s]{0,20}?(?:등\s*기\s*)?말\s*소/g) || []).forEach(function (x) { erasedU[x.match(/\d+/)[0]] = true; });
  r.소유권외.forEach(function (x) { x.말소 = !!erasedU[x.대상순위 || String(x.순위).split('-')[0]]; });
  r.소유권외.forEach(function (x) {
    if (/(변경)$/.test(x.목적) && x.금액) { var base = x.대상순위 || String(x.순위).split('-')[0]; r.소유권외.forEach(function (y) { if (String(y.순위) === base && /설정$/.test(y.목적)) y.변경후금액 = x.금액; }); }
  });
  if (iGap > 0 && !r.소유권이력.length) r.경고.push('소유권 기재를 읽지 못함 — 원문 확인 필요');
  r.소유권이력.forEach(function (x) { if (!x.접수일 || !x.권리자.length) x.확인필요 = true;
    // 신탁인데 수탁자 문구를 못 읽었으면 잡힌 이름이 위탁자·잡글일 수 있다
    if (/신탁/.test(x.원인) && !x.권리자.some(function (h) { return h.수탁자; })) x.확인필요 = true;
    // 공유자인데 지분이 빠진 사람이 있으면(OCR이 숫자를 놓침) 확인
    if (x.권리자.length > 1 && x.권리자.some(function (h) { return !h.지분; })) x.확인필요 = true;
    // [2026.10.18 정밀분석 07_7] 소유권 전부 이전(상속·매매)인데 공유자 지분 합이 1이 안 되면 공유자를 놓친 것(고객O 청송마을: "지분 4분의 2" 고객O 관계인1 이름을 글자인식이 놓쳐 1/4 + 1/4만)
    if (!/일부|지분/.test(x.목적) && x.권리자.length && x.권리자.every(function (h) { return h.지분; })) {
      var fs = x.권리자.reduce(function (t, h) { var q = /(\d+(?:\.\d+)?)분의\s*(\d+(?:\.\d+)?)/.exec(h.지분 || ''); return t + (q ? Number(q[2]) / Number(q[1]) : 0); }, 0);
      if (fs > 0 && Math.abs(fs - 1) > 0.001) { x.확인필요 = true; x.지분합계 = '공유자 지분 합 ' + Math.round(fs * 10000) / 10000 + ' ≠ 1 — 공유자를 놓쳤을 수 있음(원문 확인)'; }
    }
    if (x.순위추정) x.확인필요 = true; });
  // [2026.10.20] 순위번호 교차검증 — 갑구·을구 순위번호는 1부터 빠짐없이 이어진다(말소된 기재도 말소사항 포함 증명서에는 줄이 남음).
  //  읽은 기재(말소 기재 포함) 사이에 빈 번호가 있으면 글자인식이 그 줄을 놓친 것 — 말없이 넘어가지 않고 경고로 알린다.
  //  ("현재 유효사항" 증명서는 말소된 순위가 원래 빠지므로 검사하지 않음)
  if (!/현\s*재\s*유\s*효\s*사\s*항/.test(text)) {
    var gapMsg = function (evs, label) {
      var miss = registryRankGaps_(evs); if (!miss.length) return;
      // 빈 번호가 많으면 칸이 크게 섞였거나 주소 숫자를 순위로 읽은 것일 수 있다 — 번호를 다 늘어놓지 않고 개수·범위만
      r.경고.push(label + ' 순위번호 ' + (miss.length <= 6 ? miss.join('·') + '번' : miss.length + '개(' + miss[0] + '~' + miss[miss.length - 1] + '번 사이)') + ' 기재를 읽지 못함 — 순위번호는 빠짐없이 이어지므로 글자인식이 그 줄을 놓친 것으로 보임' + (miss.length > 6 ? '(칸이 크게 섞였거나 다른 숫자를 순위로 읽었을 수도 있음)' : '') + ', 원문 확인');
    };
    gapMsg(gEv, '갑구'); gapMsg(uEv, '을구');
  }
  // [2026.10.20] 신탁 — 신탁은 위탁자가 수탁자에게 재산을 옮기는 것(신탁법 §2)이라 등기상 명의는 수탁자가 된다. 위탁자·수익자는 등기기록의 일부인 신탁원부에 적힌다(부동산등기법 §81).
  //  신탁 직전의 (말소 안 된) 소유권 기재 명의인은 위탁자일 가능성이 크지만 확정은 아니다 — "추정"으로만 남기고, 확정은 신탁원부로.
  r.소유권이력.forEach(function (x, i) {
    if (!/신탁/.test(x.원인) || /신탁재산귀속/.test(x.원인) || x.말소 || !x.권리자.some(function (h) { return h.수탁자; })) return;
    for (var k = i - 1; k >= 0; k--) { var p = r.소유권이력[k]; if (p.말소 || /신탁/.test(p.원인)) continue; if (p.권리자.length) x.위탁자추정 = { 이름: p.권리자.map(function (h) { return h.이름; }).join(', '), 순위: p.순위, 접수일: p.접수일 }; break; }
  });
  return r;
}

// 등기부 정리 결과 → 화면용 마크다운 표. 확인필요·말소·경고를 그대로 드러낸다(지어내지 않음).
function registryToMarkdown_(p, fileName) {
  var won = function (n) { return n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  if (!p || !p.isRegistry) return '**' + (fileName || '파일') + '** — 부동산 등기부로 보이지 않습니다' + (p && p.사유 ? ' (' + p.사유 + ')' : '') + '.';
  var out = [];
  p.docs.forEach(function (d) {
    out.push('### ' + (d.종류 || '등기부') + (d.소재지 ? ' · ' + d.소재지 : '') + (d.고유번호 ? ' (고유번호 ' + d.고유번호 + ')' : ''));
    var t = d.표제부 || {}, tl = [];
    if (t.지목) tl.push('지목 ' + t.지목);
    if (t.면적) tl.push('면적 ' + t.면적 + '㎡');
    if (t.면적변동) tl.push('면적 변동: ' + t.면적변동.join(' → '));
    if (t.전유면적) tl.push('전유면적 ' + t.전유면적 + '㎡');
    if (t.대지권비율) tl.push('대지권 ' + t.대지권비율);
    if (t.층별면적) tl.push('층별 ' + t.층별면적.join(', '));
    if (tl.length) out.push('표제부: ' + tl.join(' · '));
    var cur = d.소유권이력.filter(function (x) { return !x.말소; });
    if (cur.length) {
      var last = cur[cur.length - 1];
      out.push('**현재 명의(마지막 소유권 기재 기준):** ' + (last.권리자.map(function (h) { return h.이름 + (h.지분 ? '(' + h.지분 + ')' : ''); }).join(', ') || '확인필요')
        + ' — ' + (last.접수일 || '?') + ' ' + (last.원인 || '') + (last.확인필요 ? ' ⚠확인필요' : ''));
      if (last.위탁자추정) out.push('**신탁:** 등기상 명의는 수탁자. 신탁 직전 소유자 **' + last.위탁자추정.이름 + '**(갑구 ' + last.위탁자추정.순위 + '번, ' + (last.위탁자추정.접수일 || '?') + ')가 위탁자일 가능성이 큼(추정) — 신탁은 위탁자가 수탁자에게 재산을 옮기는 것(신탁법 §2), 위탁자·수익자는 신탁원부에 적힘(부동산등기법 §81). 위탁자 확정은 신탁원부로, 세법상 누구 재산으로 보는지는 세목별 규정으로 확인');
    }
    var esc = function (v) { return String(v == null ? '' : v).replace(/\|/g, '/'); };
    if (d.소유권이력.length) {
      // [2026.10.20] 거래가액 칸 — 읽어 놓고 표에 안 실어 AI·화면이 매매 금액을 못 봤다
      out.push('\n**갑구 · 소유권 이력**\n\n| 순위 | 목적 | 접수일 | 원인일 | 원인 | 명의인(지분) | 거래가액 | 비고 |\n|---|---|---|---|---|---|---|---|');
      d.소유권이력.forEach(function (x) {
        out.push('| ' + [x.순위, x.목적, x.접수일, x.원인일, x.원인,
          x.권리자.map(function (h) { return h.이름 + (h.지분 ? '(' + h.지분 + ')' : '') + (h.수탁자 ? '[수탁자]' : ''); }).join(', '), won(x.거래가액),
          (x.말소 ? '말소 ' : '') + (x.확인필요 || x.원인확인 ? '⚠확인필요' : '') + (x.순위추정 ? ' ' + x.순위추정 : '') + (x.원인확인 ? ' ' + x.원인확인 : '') + (x.지분합계 ? ' ' + x.지분합계 : '')].map(esc).join(' | ') + ' |');
      });
    }
    if (d.갑구기타.length) {
      out.push('\n**갑구 · 압류·가압류·경매·신탁 등**\n\n| 순위 | 목적 | 접수일 | 청구금액 | 비고 |\n|---|---|---|---|---|');
      d.갑구기타.forEach(function (x) { out.push('| ' + [x.순위, x.목적, x.접수일, won(x.청구금액), (x.말소 ? '말소' : '유효') + (x.가등기 ? ' · 가등기권자 ' + (x.권리자 || '?') + (x.원인 ? ' (' + x.원인 + ')' : '') + ' — 소유권 아님' : '')].map(esc).join(' | ') + ' |'); });
    }
    if (d.소유권외.length) {
      out.push('\n**을구 · 근저당·전세권 등**\n\n| 순위 | 목적 | 접수일 | 금액 | 권리자 | 채무자 | 비고 |\n|---|---|---|---|---|---|---|');
      d.소유권외.forEach(function (x) {
        out.push('| ' + [x.순위, x.목적, x.접수일, won(x.금액) + (x.변경후금액 ? ' → ' + won(x.변경후금액) : ''), x.권리자, x.채무자 || '', (x.말소 ? '말소' : '유효') + (x.지분대상 ? ' · ' + x.지분대상 + ' 지분에만' : '') + (x.공동담보 ? ' · 공동담보' : '')].map(esc).join(' | ') + ' |');
      });
      var live = d.소유권외.filter(function (x) { return !x.말소 && /근저당권설정/.test(x.목적) && (x.변경후금액 || x.금액); });
      if (live.length) out.push('\n유효 근저당 채권최고액 합계: **' + won(live.reduce(function (s, x) { return s + Number(x.변경후금액 || x.금액); }, 0)) + '** (' + live.length + '건)');
    }
    if (d.경고.length) out.push('\n⚠ ' + d.경고.join(' / '));
    out.push('');
  });
  out.push('_구글 무료 글자인식(OCR)으로 읽고 규칙으로 정리했습니다(AI 미사용). 글자인식이 흐린 곳은 ⚠확인필요로 남겼으니 중요한 판단 전에는 원본과 대조하세요._');
  return out.join('\n');
}

// [2026.10.10] 등기부 PDF → 구조화 정리(토큰 0). body.fileId (드라이브 파일)
function registryParseFile_(body) {
  var id = String(body && body.fileId || '');
  if (!id) return { error: '파일이 없습니다.' };
  var f = DriveApp.getFileById(id), name = f.getName(), mime = f.getMimeType();
  if (!/pdf|image/.test(mime)) return { error: name + ' — PDF·이미지만 정리할 수 있습니다.' };
  var cache = CacheService.getScriptCache(), key = 'regp_' + id + '_' + f.getLastUpdated().getTime();
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var text = docOcrRetry_(id);
  var p = registryParse(text);
  var res = { ok: true, name: name, isRegistry: !!p.isRegistry, result: p, md: '**' + name + '**\n\n' + registryToMarkdown_(p, name) };
  try { var s = JSON.stringify(res); if (s.length < 95000) cache.put(key, s, 21600); } catch (e) { /* 캐시 실패는 무시 */ }
  return res;
}

// =========================================================
// [2026.10.10] 국세·민원 서류 자동 정리 — 토큰 0
// 홈택스·민원 PDF도 글자층이 없어 구글 무료 OCR로 읽고 규칙으로 정리: 가족관계증명서(사망 표시 포함), 사업자등록증(명),
// 홈택스 신고서 접수증, 국세 납부서. 표본 48건으로 맞췄다. 지방세 납부서·지자체 임대사업자 등록증은 범위 밖으로 안내만.
// =========================================================
// 국세·민원 서류 자동 정리(토큰 0) — 구글 무료 OCR 글자를 규칙으로 읽는다. ES5(앱스스크립트 이식용).
// 원칙: 확실하지 않은 값은 지어내지 않고 확인필요로 남긴다.

// 주민번호 → { 생년월일, 성별 } (뒷자리 첫 숫자가 가려져 있으면 성별 없음)
function docRrnInfo_(rrn) {
  var m = /(\d{2})(\d{2})(\d{2})\s*-\s*([\d*])/.exec(rrn || '');
  if (!m) return null;
  var g = m[4], cent = /[12]/.test(g) ? '19' : /[34]/.test(g) ? '20' : /[90]/.test(g) ? '18' : /[56]/.test(g) ? '19' : /[78]/.test(g) ? '20' : '';
  return { 생년월일: cent ? cent + m[1] + '-' + m[2] + '-' + m[3] : '', 성별: /[13579]/.test(g) ? '남' : /[02468]/.test(g) ? '여' : '' };
}

function docParseFamily_(text) {
  var t = String(text || '');
  // 발급 안내문(맨 끝)은 잘라낸다 — 발급일·발급담당자 이름을 가족으로 읽지 않게
  var endAt = t.search(/위\s*가족관계증명서/);
  var body = endAt > 0 ? t.slice(0, endAt) : t;
  var r = { 종류: '가족관계증명서', 상세: /상세/.test(t), 가족: [], 경고: [] };
  var bm = /등록기준지\s*([^\n]{2,60})/.exec(body);
  if (bm) r.등록기준지 = bm[1].trim();
  // 역할 칸 찾기 — 줄 맨 앞(또는 단독)의 역할 낱말
  var roleRe = /(^|\n)\s*(본인|부|모|배우자|자녀|양부|양모|친생부|친생모)(?=[\s(]|$)/g, m, roles = [];
  while ((m = roleRe.exec(body))) roles.push({ role: m[2], at: m.index + m[1].length, end: roleRe.lastIndex });
  if (!roles.length) { r.경고.push('구분(본인·부·모…) 칸을 찾지 못함 — 원문 확인 필요'); return r; }
  // 역할마다 바로 뒤 첫 이름(한글 2~4자, 한자 괄호 있으면 함께)
  // OCR이 "자녀 ⏎ 자녀 ⏎ 이름 ⏎ 이름"처럼 역할을 몰아 쓰면 앞 역할 칸이 비고 뒤 칸에 이름이 둘 — 비어 있던 앞 역할부터 차례로 채운다.
  // 이름 바로 뒤 "사망"은 상속에서 중요하므로 따로 표시한다.
  var pending = [];
  roles.forEach(function (x, i) {
    var seg = body.slice(x.end, i + 1 < roles.length ? roles[i + 1].at : body.length);
    var names = [], w, wr = /([가-힣]{2,4})\s*(?:\(?([一-鿿]{1,5})\)?)?(\s*사망)?/g;
    while ((w = wr.exec(seg))) { if (DOC_FAM_STOP_.test(w[1])) continue; names.push({ 이름: w[1], 한자: w[2] || '', 사망: !!w[3] }); }
    var need = pending.concat([x]);
    if (names.length >= need.length) { need.forEach(function (y, k) { y.이름 = names[k].이름; y.한자 = names[k].한자; y.사망 = names[k].사망; }); pending = []; }
    else if (names.length) { x.이름 = names[0].이름; x.한자 = names[0].한자; x.사망 = names[0].사망; }
    else pending.push(x);
    if (/사망/.test(seg) && x.이름 && !x.사망 && names.length === 1) x.사망 = true;
  });
  // 주민번호 목록(글 순서) — 생년월일·성별을 주민번호에서 얻는다
  var qs = [], qr = /(\d{6})\s*-\s*([\d*]{7})/g;
  while ((m = qr.exec(body))) { var inf = docRrnInfo_(m[0]); qs.push({ rrn: m[1] + '-' + m[2], at: m.index, 생년월일: inf ? inf.생년월일 : '', 성별: inf ? inf.성별 : '' }); }
  // 일반 증명서처럼 주민번호 뒷자리가 가려져 있으면 생년월일은 날짜 칸에서
  // 역할과 주민번호를 짝짓기 — 글 순서를 지키되(OCR이 부·모 줄을 뒤바꾸는 경우는 둘을 바꿔 다시 시도),
  // 성별(부=남, 모=여)·나이(부모는 본인보다 15살 이상 위, 자녀는 15살 이상 아래)가 맞는 짝을 고른다.
  var yr = function (q) { return q && q.생년월일 ? Number(q.생년월일.slice(0, 4)) : null; };
  function score(order, asg) {
    var s = 0, me = null;
    order.forEach(function (x, i) { if (x.role === '본인' && asg[i] != null) me = qs[asg[i]]; });
    order.forEach(function (x, i) {
      if (asg[i] == null) return;
      var q = qs[asg[i]]; s += 1;
      if (/^(부|양부|친생부)$/.test(x.role) && q.성별) s += q.성별 === '남' ? 1 : -3;
      if (/^(모|양모|친생모)$/.test(x.role) && q.성별) s += q.성별 === '여' ? 1 : -3;
      if (me && x.role !== '본인' && yr(me) && yr(q)) {
        var d = yr(me) - yr(q);
        if (/부|모/.test(x.role)) s += d >= 15 ? 1 : -3;
        if (x.role === '자녀') s += d <= -15 ? 1 : -3;
      }
    });
    return s;
  }
  // 순서 지키는 짝짓기(DP) — 역할은 건너뛸 수 있다(사망 등으로 주민번호가 없는 칸)
  function align(order) {
    var n = order.length, k = qs.length, best = { s: -1e9, asg: [] };
    (function rec(i, j, asg) {
      if (i === n) { var sc = score(order, asg); if (sc > best.s) best = { s: sc, asg: asg.slice() }; return; }
      if (n - i > 12) return;
      for (var jj = j; jj < k; jj++) { asg[i] = jj; rec(i + 1, jj + 1, asg); }
      asg[i] = null; rec(i + 1, j, asg);
      asg.length = i;
    })(0, 0, []);
    return best;
  }
  var variants = [roles];
  var iF = -1, iM = -1;
  roles.forEach(function (x, i) { if (x.role === '부' && iF < 0) iF = i; if (x.role === '모' && iM < 0) iM = i; });
  if (iF >= 0 && iM >= 0) { var sw = roles.slice(); sw[iF] = roles[iM]; sw[iM] = roles[iF]; variants.push(sw); }
  var pick = null;
  if (qs.length && roles.length <= 12) variants.forEach(function (v) { var b = align(v); if (!pick || b.s > pick.s) pick = { s: b.s, asg: b.asg, order: v }; });
  var order = pick ? pick.order : roles, asg = pick ? pick.asg : [];
  // 발급 안내문 뒤로 밀려 나온 주민번호(고객C: 표 오른쪽 칸이 안내문 다음에 인식됨) — 짝짓기 뒤 빈 칸 채우기에만 쓴다
  if (endAt > 0) { var tr = /(\d{6})\s*-\s*([\d*]{7})/g, tm; while ((tm = tr.exec(t.slice(endAt)))) { var ti = docRrnInfo_(tm[0]); qs.push({ rrn: tm[1] + '-' + tm[2], at: endAt + tm.index, 생년월일: ti ? ti.생년월일 : '', 성별: ti ? ti.성별 : '', tail: true }); } }
  // [2026.10.18 정밀분석 원인10 ①] 같은 구분(자녀) 여러 명의 주민번호 짝 바로잡기 — 표 칸이 섞여 뒷사람 생년월일이 먼저 나오면(고객D(고객D 납세자): 고객D 관계인1·고객D 관계인2 번호가 서로 뒤바뀌어
  //  신고서 증여자 주민번호가 틀림) 글 순서 짝짓기는 자녀끼리 점수가 같아 그대로 받는다. 가족관계증명서는 자녀를 출생순으로 적으므로(가족관계등록 예규 — 증명서 자녀란 출생 연월일 순)
  //  자녀 칸에는 주민번호를 생년월일 순으로 다시 나눠 준다. 글 순서 밖으로 밀린 번호(고객C: 모·배우자·셋째 번호가 맨 뒤에 나옴)는 구분 조건(성별·나이)에 맞는 칸이 하나뿐일 때만 채운다.
  (function () {
    var slot = roles.map(function (x) { var i = order.indexOf(x); return asg[i] != null ? asg[i] : null; });
    var used0 = {}; slot.forEach(function (j) { if (j != null) used0[j] = true; });
    var meQ = null; roles.forEach(function (x, i) { if (x.role === '본인' && slot[i] != null) meQ = qs[slot[i]]; });
    var free = function () { return qs.map(function (q, j) { return j; }).filter(function (j) { return !used0[j]; }); };
    var kids = []; roles.forEach(function (x, i) { if (x.role === '자녀') kids.push(i); });
    if (kids.length >= 1) {
      var have = kids.filter(function (i) { return slot[i] != null; }).map(function (i) { return slot[i]; });
      var lack = kids.length - have.length;
      // 빈 자녀 칸 — 본인보다 15살 이상 아래인 남는 번호가 빈 칸 수와 같을 때만 보탠다
      if (lack > 0 && meQ && yr(meQ)) {
        var fit = free().filter(function (j) { return yr(qs[j]) && yr(qs[j]) - yr(meQ) >= 15; });
        if (fit.length === lack) { have = have.concat(fit); fit.forEach(function (j) { used0[j] = true; }); }
      }
      if (have.length === kids.length && kids.length >= 2) {
        var srt = have.slice().sort(function (a, b) { var A = qs[a].생년월일 || '', B = qs[b].생년월일 || ''; return A < B ? -1 : A > B ? 1 : qs[a].at - qs[b].at; }); // 쌍둥이(같은 날)는 글 순서
        var moved = kids.some(function (i, k) { return slot[i] !== srt[k]; });
        kids.forEach(function (i, k) { slot[i] = srt[k]; });
        if (moved) r.참고 = (r.참고 || []).concat(['자녀 ' + kids.length + '명의 주민번호를 출생순(증명서 기재 순서)으로 다시 짝지음 — 글자인식에서 표 칸 순서가 섞였음']);
      } else if (have.length === kids.length && kids.length === 1) slot[kids[0]] = have[0];
    }
    // 부·모·배우자 빈 칸 — 남는 번호 중 그 칸 조건(부=남·모=여, 15살 이상 위 / 배우자=본인과 성별 다름·15살 미만 차이)에 맞는 것이 딱 하나이고 다른 빈 칸에는 안 맞을 때만
    if (meQ && yr(meQ)) {
      var okFor = function (role, q) {
        if (!yr(q)) return false; var d = yr(meQ) - yr(q);
        if (/^(부|양부|친생부)$/.test(role)) return q.성별 === '남' && d >= 15;
        if (/^(모|양모|친생모)$/.test(role)) return q.성별 === '여' && d >= 15;
        if (role === '배우자') return !!(q.성별 && meQ.성별 && q.성별 !== meQ.성별) && Math.abs(d) < 15;
        return false;
      };
      var empty = []; roles.forEach(function (x, i) { if (slot[i] == null && /^(부|모|양부|양모|친생부|친생모|배우자)$/.test(x.role)) empty.push(i); });
      empty.forEach(function (i) {
        var c = free().filter(function (j) { return okFor(roles[i].role, qs[j]); });
        if (c.length !== 1) return;
        if (empty.some(function (e) { return e !== i && slot[e] == null && okFor(roles[e].role, qs[c[0]]); })) return;
        slot[i] = c[0]; used0[c[0]] = true;
      });
    }
    order = roles; asg = slot;
  })();
  // 날짜 칸(주민번호가 가려진 일반 증명서 대비)
  var dates = [], dr = /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g;
  while ((m = dr.exec(body))) dates.push(m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2));
  var usedQ = {};
  roles.forEach(function (x) {
    var i = order.indexOf(x), q = asg[i] != null ? qs[asg[i]] : null;
    if (q) usedQ[asg[i]] = true;
    var p = { 관계: x.role, 이름: x.이름 || '', 한자: x.한자 || '', 생년월일: q ? q.생년월일 : '', 주민번호: q ? q.rrn : '', 성별: q ? q.성별 : '' };
    if (x.사망) p.사망 = true;
    if (!p.이름) p.확인필요 = true;
    if (!q && /^(본인|배우자|자녀)$/.test(x.role)) p.확인필요 = true;
    r.가족.push(p);
  });
  // 생년월일이 주민번호에 없으면(가려짐) 확인필요 — 날짜 칸만으로는 누구 것인지 확정 못 함
  r.가족.forEach(function (p) { if (p.주민번호 && !p.생년월일) p.확인필요 = true; });
  var left = qs.filter(function (q, i) { return !usedQ[i]; }).length;
  if (left) r.경고.push('주민번호 ' + left + '개를 가족 칸에 짝짓지 못함 — 원문 확인 필요');
  if (r.가족.some(function (p) { return /^(부|모)$/.test(p.관계) && !p.주민번호; })) r.경고.push('부·모 중 주민번호가 없는 칸이 있음(사망·기록 없음이거나 글자인식 누락)');
  return r;
}

// ---- 판별 ----
function docDetectType_(text) {
  var t = String(text || '');
  var ldt = ldDetect_(t); if (ldt) return ldt; // 건축물대장·토지대장(임야대장)
  // 주민등록표 등·초본이 먼저 — 등·초본 아래 안내문에 "가족관계증명서"라는 말이 들어 있다
  // 제목은 OCR이 놓칠 때가 있어 표 칸 이름(세대주및관계·세대구성 사유·발생일/신고일)까지 함께 본다 — 가족관계증명서에는 없는 말들
  var jmHits = [/주\s*민\s*등\s*록\s*표/, /세대주\s*및\s*관계/, /세대\s*구성\s*사유/, /발\s*생\s*일\s*\/?\s*신\s*고\s*일/, /개인별\s*주민등록|세대별\s*주민등록/, /변\s*동\s*사\s*유/].filter(function (re) { return re.test(t); }).length;
  if (jmHits >= 2) return 'resident';
  // 잔고증명·공시가격·취득세 — 취득세 납부서는 아래 "국세 납부서" 판별(지방세면 거절)보다 먼저 잡는다
  var vt = valDetect_(t);
  if (vt) return vt;
  // 시·군·구 임대사업자 등록증 — 국세청 사업자등록증보다 먼저(둘 다 "등록증"·"사업자")
  if (/임대\s*사업자\s*등록증|민간\s*임대\s*주택/.test(t) && !/국세청|세무서/.test(t)) return 'rent';
  if (/가족관계\s*증명서/.test(t)) return 'family';
  if (/사업자\s*등록\s*(증|증명)/.test(t) && /(개업|등록번호)/.test(t)) return 'bizreg';
  if (/접수증/.test(t) && /접수\s*번호|접수\s*일시/.test(t)) return 'receipt';
  if (/납부서/.test(t) && /(납부\s*기한|전자\s*납부\s*번호|납부\s*금액)/.test(t)) return 'payment';
  return '';
}

function docNum_(s) { return Number(String(s).replace(/[^\d]/g, '')) || 0; }

function docYmd_(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }

function docParsePayment_(text) {
  var t = String(text || '');
  var r = { 종류: '국세 납부서', 경고: [] };
  // [2026.10.18 정밀분석 14 지방세 납부서] 국세·지방세를 먼저 가른다 — 지방세 서식(지방세법 시행규칙 별지 제40호의12 "개인지방소득세 납부서")의
  //  "신고일자(세무서명)" 칸 이름에 걸려 국세 납부서로, "양도소득세(국세)" 낱말로 세목 양도소득세로, 과세표준(합계·1-10 두 열에 찍힘)을 납부금액으로 읽었다(고객L 53,748,375 → 실제 713,960).
  //  국세 서식 표시(국세징수법·국세계좌·국세청)가 없고 지방세 표시가 있으면 지방세 납부서 — 국세 계산엔 쓰지 않고(국세아님) 세목·납부할 총세액만 참고로 읽는다
  var natStrong = /국\s*세\s*징\s*수\s*법|국\s*세\s*계\s*좌|국\s*세\s*청/.test(t);
  var localMark = /지\s*방\s*세\s*법\s*시\s*행\s*규\s*칙|지\s*방\s*소\s*득\s*세|지\s*방\s*교\s*육\s*세|주\s*민\s*세|재\s*산\s*세|자\s*동\s*차\s*세|등\s*록\s*면\s*허\s*세|위\s*택\s*스|과\s*세\s*기\s*관|지\s*방\s*세\s*(?:납\s*부|고\s*지)/.test(t.slice(0, 1500));
  if (!natStrong && localMark) { var lp = docParseLocalPayment_(t); lp.국세아님 = true; return lp; }
  // 국세 납부서는 "국세징수법 시행규칙" 서식 — 이 표시가 없으면 지방세 납부서(범위 밖)이거나 글자인식 실패
  if (!/국세징수법|국세계좌|국세청|세무서/.test(t)) { r.국세아님 = true; r.경고.push('국세 납부서로 확인되지 않음(지방세 납부서이거나 글자인식 실패) — 정리하지 않음'); return r; }
  var m = /전자\s*납부\s*번호\s*[:：]?\s*([\d-]{12,30})/.exec(t);
  if (m) r.전자납부번호 = m[1];
  m = /([가-힣]{2,6}세무서)/.exec(t);
  if (m) r.세무서 = m[1];
  // 세목 — 농어촌특별세는 부가 세목이라 주 세목이 따로 있으면 그것을
  var found = DOC_TAX_NAMES_.filter(function (n) { return t.indexOf(n) !== -1; });
  var main = found.filter(function (n) { return n !== '농어촌특별세'; });
  r.세목 = main[0] || found[0] || '';
  if (main.length > 1) r.경고.push('세목 후보가 여럿(' + main.join('·') + ') — 원문 확인');
  // 납부기한 — "납부기한 2026년 05월 31일" 또는 서식 칸이 떨어져 "납부기한 년 월 일 … 2026 년 05 월 31 일"
  m = /납부\s*기한\s*(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t) || /납부\s*기한[\s년월일]{0,20}?[\s\S]{0,40}?(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t);
  if (m) r.납부기한 = docYmd_(m[1], m[2], m[3]);
  m = /연도\s*\/?\s*기분[\s\S]{0,40}?(\d{4})\s*년(?:\s*(\d)\s*기)?(?:\s*(\d{1,2})\s*월)?/.exec(t);
  if (m) r.귀속 = m[1] + '년' + (m[2] ? ' ' + m[2] + '기' : '') + (m[3] ? ' ' + m[3] + '월' : '');
  // 납부금액 — 영수증서(납세자용)와 납부서(수납기관용) 두 장에 같은 금액이 찍힌다. 두 번 이상 나온 금액 중 가장 큰 것을 확정,
  // 한 번뿐이면 확인필요. 옛 서식은 칸마다 숫자 하나("계 1 2 3 4 5 0 0 0")라 이어 붙여 읽는다.
  var cands = [], cr = /(\d{1,3}(?:,\s?\d{3})+)/g; // OCR이 "21, 130"처럼 쉼표 뒤를 띄우기도 한다
  while ((m = cr.exec(t))) cands.push(docNum_(m[1]));
  var br = /계\s+((?:\d\s+){2,12}\d)(?!\d)/g;
  while ((m = br.exec(t))) cands.push(docNum_(m[1]));
  // [2026.10.18 정밀분석 14] 과세표준·산출세액·과세가액 칸 금액은 납부금액 후보가 아니다(신고서와 묶인 납부서에서 두 열에 찍혀 "두 번 나온 가장 큰 금액"으로 뽑혔다)
  var baseVals = {}, bvr = /(?:과\s*세\s*표\s*준|산\s*출\s*세\s*액|과\s*세\s*가\s*액|소\s*득\s*금\s*액|양\s*도\s*차\s*익)[^\d\n]{0,20}(\d{1,3}(?:,\s?\d{3})+)/g;
  while ((m = bvr.exec(t))) baseVals[docNum_(m[1])] = 1;
  cands = cands.filter(function (v) { return !baseVals[v]; });
  var cnt = {};
  cands.forEach(function (v) { if (v >= 1000) cnt[v] = (cnt[v] || 0) + 1; });
  var twice = Object.keys(cnt).filter(function (k) { return cnt[k] >= 2; }).map(Number).sort(function (a, b) { return b - a; });
  var all = Object.keys(cnt).map(Number).sort(function (a, b) { return b - a; });
  // "계" 칸 바로 아래 금액이 있으면 그것이 납부할 합계
  var sums = [], sr = /(?:^|\n)\s*계\s*\n?\s*(\d{1,3}(?:,\s?\d{3})+)/g;
  while ((m = sr.exec(t))) sums.push(docNum_(m[1]));
  var sumTwice = sums.filter(function (v, i) { return sums.indexOf(v) !== i; });
  // [2026.10.16] 세목별 금액 둘의 합과 정확히 같은 금액이 있으면 그것이 "계"(고객B 사건: 종합소득세 867,380 + 240,000 = 1,107,380인데 두 번 찍힌 240,000을 납부금액으로 읽었다)
  var sumOf = all.filter(function (cv) { return all.some(function (a) { return a < cv && all.indexOf(cv - a) !== -1 && cv - a !== a; }); })[0] || null;
  if (sumOf && sumOf > (sumTwice[0] || 0) && sumOf >= (twice[0] || 0)) r.납부금액 = sumOf; // "계" 아래 칸이 가산금 숫자로 밀려 읽혀도
  else if (sumTwice.length) r.납부금액 = sumTwice[0];
  else if (twice.length) r.납부금액 = twice[0];
  else if (all.length) { r.납부금액 = all[0]; r.금액확인필요 = true; }
  else r.경고.push('납부금액을 읽지 못함 — 원문 확인');
  if (!r.납부기한) r.경고.push('납부기한을 읽지 못함');
  // [2026.10.18 정밀분석 14] 세목 줄로 쪼개고 세목 합 = 계로 검산(고객B: 종합소득세 867,380 + 농어촌특별세 240,000 = 1,107,380 — 합계 하나만 읽어 신고서 대조가 안 됐다)
  if (r.납부금액) {
    var rows = []; DOC_TAX_NAMES_.forEach(function (nm) { var re = new RegExp(nm.split('').join('\\s*') + '[^\\d]{0,12}(\\d{1,3}(?:,\\s?\\d{3})+)'), mm = re.exec(t); if (mm && !baseVals[docNum_(mm[1])]) rows.push({ 세목: nm, 금액: docNum_(mm[1]) }); });
    rows = rows.filter(function (x) { return x.금액 < r.납부금액; });
    if (rows.length >= 2 && rows.reduce(function (s, x) { return s + x.금액; }, 0) === r.납부금액) { r.세목줄 = rows; r.검산 = '세목 합 = 계 일치'; r.금액확인필요 = false; }
  }
  return r;
}

// [2026.10.18 정밀분석 14 지방세 납부서] 지방세 납부서(개인지방소득세·재산세·자동차세·주민세 등) — 국세 계산엔 쓰지 않는 참고 서류라 세목·납부할 총세액·납부기한·귀속만.
//  금액은 "납부(환급)할 총세액·납부할 세액·합계·납기내 금액" 이름표 뒤 금액(칸마다 숫자 하나인 "1 6 2 5 8 8 7 0"도 이어 읽음), 과세표준·산출세액 칸 금액은 후보에서 뺀다.
//  세목 줄(지방소득세·지방교육세 등) 합이 그 금액과 같으면 검산 일치. 양도소득분 지방소득세는 국세의 10%라 같은 사건 양도세 납부서와 짝 대조 참고
function docParseLocalPayment_(text) {
  var t = String(text || ''), f = t.replace(/\s+/g, ' '), m, r = { 종류: '지방세 납부서', 경고: [], 지방세: true };
  // [2026.10.18 3차 수정 M] 세목은 서식 제목("지방소득세(종합소득) 납부서 겸 영수증")·"과세대상" 줄을 먼저 본다 — 글 전체의 첫 세목 낱말로 정하면
  //  위쪽 "지방세 납부 안내" 표(세 목 등록면허세(면허분) 지방소득세(법인세분) …)에 걸려 고객B 지방소득세 납부서가 "등록면허세"로 표기됐다
  var TAXW = '개\\s*인\\s*지\\s*방\\s*소\\s*득\\s*세|지\\s*방\\s*소\\s*득\\s*세|재\\s*산\\s*세|자\\s*동\\s*차\\s*세|주\\s*민\\s*세|등\\s*록\\s*면\\s*허\\s*세|취\\s*득\\s*세|지\\s*방\\s*교\\s*육\\s*세';
  var sm = new RegExp('(' + TAXW + ')\\s*(?:\\([^)]{0,12}\\))?\\s*(?:정기분\\s*)?납\\s*부\\s*(?:\\(\\s*납\\s*입\\s*\\)\\s*)?(?:서|고\\s*지\\s*서)').exec(f) || new RegExp('과\\s*세\\s*대\\s*상[^가-힣]{0,20}(?:\\d{4}\\s*년\\s*귀\\s*속\\s*)?(' + TAXW + ')').exec(f)
    || new RegExp('(' + TAXW + ')').exec(f.replace(/지\s*방\s*세\s*납\s*부\s*안\s*내[\s\S]{0,300}?납\s*부\s*기\s*간/g, ' '));
  r.세목 = sm ? sm[1].replace(/\s+/g, '').replace(/^개인(?=지방소득세)/, '') : '지방세'; // "개인지방소득세" 제목도 예전 표기(지방소득세)대로
  if (/지방소득세/.test(r.세목)) { var kind = /양\s*도\s*소\s*득/.test(f) ? '양도소득분' : /종\s*합\s*소\s*득/.test(f) ? '종합소득분' : /특\s*별\s*징\s*수|원\s*천/.test(f) ? '특별징수분' : ''; if (kind) r.세목 += '(' + kind + ')'; }
  var baseVals = {}, bvr = /(?:과\s*세\s*표\s*준|산\s*출\s*세\s*액|과\s*세\s*가\s*액|소\s*득\s*금\s*액|시\s*가\s*표\s*준\s*액)\s*(?:액|금액)?\s*[:：₩]?\s*(\d{1,3}(?:[,.]\s?\d{3})+)/g; // 이름표 바로 뒤 금액만(표가 섞여 "과세표준 지방소득세(종합소득) 1.308,630"처럼 다른 칸 금액이 붙는 것은 빼지 않음)
  while ((m = bvr.exec(f))) baseVals[docNum_(m[1])] = 1;
  // 금액 칸이 이름표와 떨어져 읽힌다("납부세액 천 백 십 억 … 일 1 6 2 5 8 8 7 0") — 이름표 뒤 40자 안의 첫 금액. 글자인식이 쉼표를 마침표로 읽기도 한다("1.308,630")
  var lab = /(?:납\s*부\s*\(?\s*환\s*급\s*\)?\s*할\s*총\s*세\s*액|납\s*부\s*할\s*(?:총\s*)?세\s*액|납\s*부\s*세\s*액|총\s*납\s*부\s*(?:세\s*액|금\s*액)|납\s*기\s*내\s*(?:금\s*액|세\s*액)?|합\s*계)[^\d]{0,40}?((?:\d{1,3}(?:[,.]\s?\d{3})+)|(?:\d\s){3,11}\d(?!\d))/g;
  var hits = []; while ((m = lab.exec(f))) { var v = docNum_(m[1]); if (v >= 100 && !baseVals[v]) hits.push(v); }
  if (hits.length) { var c2 = {}; hits.forEach(function (v) { c2[v] = (c2[v] || 0) + 1; }); r.납부금액 = hits.slice().sort(function (a, b) { return (c2[b] - c2[a]) || (b - a); })[0]; }
  else r.경고.push('납부할 세액을 읽지 못함 — 원문 확인');
  m = /납\s*부\s*기\s*한\s*(?:일\s*자)?\s*[:：]?\s*(20\d{2})\s*[-.년]\s*(\d{1,2})\s*[-.월]\s*(\d{1,2})/.exec(f); if (m) r.납부기한 = docYmd_(m[1], m[2], m[3]);
  m = /(20\d{2})\s*년\s*귀\s*속/.exec(f); if (m) r.귀속 = m[1] + '년';
  if (r.납부금액) {
    var rows = []; ['지방소득세', '지방교육세', '농어촌특별세', '재산세', '도시지역분', '지역자원시설세', '주민세', '자동차세', '가산세'].forEach(function (nm) { var re = new RegExp(nm.split('').join('\\s*') + '[^\\d\\n]{0,12}(\\d{1,3}(?:,\\s?\\d{3})+)'), mm = re.exec(f); if (mm && !baseVals[docNum_(mm[1])] && docNum_(mm[1]) < r.납부금액) rows.push({ 세목: nm, 금액: docNum_(mm[1]) }); });
    if (rows.length >= 2 && rows.reduce(function (s, x) { return s + x.금액; }, 0) === r.납부금액) { r.세목줄 = rows; r.검산 = '세목 합 = 계 일치'; }
  }
  r.참고 = '지방세 납부서 — 국세(양도·증여·상속세) 계산엔 쓰지 않음' + (/양도소득분/.test(r.세목) ? ', 양도소득분은 국세 양도소득세의 10%라 같은 사건 국세 납부서와 대조만' : '');
  return r;
}

// ---- 홈택스 신고서 접수증 ----
// 접수증은 칸 순서가 OCR에서 자주 뒤섞인다 — 이름표 바로 뒤 값 대신 값 자체의 모양으로 찾는다.
// 금액 표는 이름표와 숫자가 섞여 나와 짝을 확정할 수 없으므로 읽지 않는다(금액은 납부서에서).
function docParseReceipt_(text) {
  var t = String(text || '');
  var r = { 종류: '신고서 접수증', 경고: [] };
  var m = /([가-힣]{2,10}세)\s*(?:[가-힣]{0,8}\s*)?신고서\s*접수증/.exec(t);
  if (m) r.세목 = m[1];
  m = /(\d{3})\s*[-–—]\s*(\d{4})\s*[-–—]\s*(\d)\s*[-–—]\s*(\d{12})/.exec(t); // OCR이 하이픈을 –(en dash)로 읽기도 한다
  if (m) r.접수번호 = m[1] + '-' + m[2] + '-' + m[3] + '-' + m[4];
  m = /(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2}(?::\d{2})?)/.exec(t);
  if (m) r.접수일시 = m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4];
  var ra = t.search(/접수\s*결과|접수\s*여부/);
  m = ra >= 0 ? /(정상|오류|실패|반송)/.exec(t.slice(ra)) : null;
  if (m) r.접수결과 = m[1];
  m = /(원천징수이행상황신고서|[가-힣]{2,10}세(?:\s*[가-힣()]{1,16})?\s*신고서)(?!\s*접수증)/.exec(t.replace(/[^\n]*접수증[^\n]*/, ''));
  if (m) r.신고서종류 = m[1].replace(/\s+/g, ' ').trim();
  m = /(정기\s*\(\s*확정\s*\)|예정\s*\(\s*중간예납\s*\)|기한\s*후|수정신고|경정청구)(?:\s*\/\s*([가-힣]{2,8}신고))?/.exec(t);
  if (m) r.신고구분 = m[1].replace(/\s+/g, '') + (m[2] ? ' / ' + m[2] : '');
  m = /인터넷\s*\(\s*(변환|작성)\s*\)/.exec(t);
  if (m) r.접수방법 = '인터넷(' + m[1] + ')';
  // 상호(성명) — 바로 다음 줄이 이름표가 아닌 짧은 글일 때만(칸이 뒤섞이면 비워 둔다)
  m = /상호\s*\(\s*성명\s*\)\s*\n\s*([^\n]{1,30})\n/.exec(t);
  if (m && !/사업자|주민|신고|접수|등록번호|\d{3}-\d{2}-\d{5}|^[)|\s]*$/.test(m[1])) r.성명 = m[1].replace(/[|]/g, '').trim();
  m = /(\d{6})\s*-\s*[\d*]{7}/.exec(t);
  if (m) r.생년월일6 = m[1];
  m = /(\d{3}-\d{2}-\d{5})/.exec(t);
  if (m) r.사업자등록번호 = m[1];
  if (!r.접수번호) r.경고.push('접수번호를 읽지 못함');
  if (!r.접수일시) r.경고.push('접수일시를 읽지 못함');
  if (r.접수결과 && r.접수결과 !== '정상') r.경고.push('접수결과가 "정상"이 아님: ' + r.접수결과);
  if (!r.접수결과) r.경고.push('접수결과(정상 여부)를 읽지 못함');
  return r;
}

function docFiledReturnKind_(text) {
  var t = String(text || '').slice(0, 4000);
  // [2026.10.18 정밀분석 3차 고객L] 개인지방소득세(양도소득분) 신고서를 국세 서식보다 먼저 — 첨부서류 줄 "1. 양도소득금액 계산명세서(…) 1부"에 걸려
  //  계산명세서로 판정되고 지방세 산출세액 713,961이 국세 산출세액 자리로 갔다(지방세법 §103의5·§103의7 서식, 세율은 국세의 10분의 1 — §103의3)
  if (/양\s*도\s*소\s*득\s*에\s*대\s*한\s*개\s*인\s*지\s*방\s*소\s*득\s*세\s*과\s*세\s*표\s*준\s*(예\s*정\s*|확\s*정\s*)?신\s*고|개\s*인\s*지\s*방\s*소\s*득\s*세\s*\(\s*양\s*도\s*소\s*득\s*분?\s*\)\s*과\s*세\s*표\s*준\s*(예\s*정\s*|확\s*정\s*)?신\s*고/.test(t.slice(0, 600))) return { kind: 'transfer', doc: '개인지방소득세 신고서', local: true };
  if (/양\s*도\s*소\s*득\s*(\(\s*국\s*외\s*전\s*출\s*자\s*\)\s*)?과\s*세\s*표\s*준\s*(예\s*정\s*|확\s*정\s*)?신\s*고\s*및\s*(자\s*진\s*)?납\s*부\s*계\s*산\s*서|별\s*지\s*제?\s*84\s*호\s*서\s*식\s*\]/.test(t)) return { kind: 'transfer', doc: '신고서' };
  if (/양\s*도\s*소\s*득\s*금\s*액\s*계\s*산\s*명\s*세\s*서|별\s*지\s*제?\s*84\s*호\s*서\s*식\s*부\s*표\s*1\s*\]/.test(t)) return { kind: 'transfer', doc: '양도소득금액 계산명세서' };
  if (/증\s*여\s*세\s*과\s*세\s*표\s*준\s*신\s*고\s*및\s*자\s*진\s*납\s*부\s*계\s*산\s*서/.test(t)) return { kind: 'gift', doc: '신고서' };
  if (/상\s*속\s*세\s*과\s*세\s*표\s*준\s*신\s*고\s*및\s*자\s*진\s*납\s*부\s*계\s*산\s*서/.test(t)) return { kind: 'inheritance', doc: '신고서' };
  // [2026.10.22 가상사건 발견] 줄인 제목 "증여세 과세표준신고서(사본)" — 서류 머리(앞 300자)에 있을 때만(본문의 "…신고서 1부" 첨부 목록 줄에 걸리지 않게)
  var hd0 = t.slice(0, 300), sm = /(증\s*여|상\s*속)\s*세\s*과\s*세\s*표\s*준\s*신\s*고\s*서/.exec(hd0);
  if (sm) return { kind: /상/.test(sm[1]) ? 'inheritance' : 'gift', doc: '신고서' };
  // 세무서 결정 통지(불복 사건의 출발점) — 신고서와 같은 계산 칸이 있다
  var m = /(상\s*속|증\s*여)\s*세\s*과\s*세\s*표\s*준\s*및\s*세\s*액\s*(계\s*산\s*내\s*용\s*)?(통\s*지|결\s*정)/.exec(t);
  if (m) return { kind: /상/.test(m[1]) ? 'inheritance' : 'gift', doc: '결정 통지' };
  return null;
}

function docFrProgressive_(base, table) { for (var i = 0; i < table.length; i++) if (base <= table[i][0]) return { tax: Math.max(0, Math.floor(base * table[i][1] / 100 - table[i][2])), rate: table[i][1] }; return { tax: 0, rate: 0 }; }

// 칸 이름 바로 뒤 첫 금액(다음 칸 이름 앞까지만) — 글자인식이 칸을 섞으면 틀릴 수 있어 "읽은 값"일 뿐, 검산으로 확인된 것만 확정한다
function docFrLabelValues_(t, kind) {
  var marks = [], out = {};
  DOC_FR_FIELDS_[kind].forEach(function (fd) {
    fd[1].forEach(function (lb) {
      var re = new RegExp(lb.replace(/[가-힣]/g, function (ch) { return ch + '\\s*'; }).replace(/·/g, '\\s*[·ㆍ.,]?\\s*'), 'g'), m;
      while ((m = re.exec(t))) { marks.push({ key: fd[0], kind: fd[2], s: m.index, e: m.index + m[0].length }); if (m[0].length === 0) re.lastIndex++; }
    });
  });
  marks.sort(function (a, b) { return a.s - b.s || b.e - a.e; });
  marks.forEach(function (mk, i) {
    if (out[mk.key] !== undefined) return; // 같은 칸은 처음 읽힌 값만(합계 열이 먼저 온다)
    var nx = t.length;
    for (var j = i + 1; j < marks.length; j++) if (marks[j].s >= mk.e) { nx = marks[j].s; break; }
    var seg = t.slice(mk.e, Math.min(nx, mk.e + 90)).replace(/\([^()]{0,60}\)/g, ' '); // 칸 이름 뒤 계산식 "(④+⑤-⑥-⑦)"은 건너뜀
    var m = mk.kind === 'rate' ? /(?<![\d.])(\d{1,2}(?:\.\d+)?)\s*%/.exec(seg) : /(?<![\d,.])(0|\d{1,3}(?:,\d{3})+)(?![\d,.%])/.exec(seg);
    if (m) out[mk.key] = Number(m[1].replace(/,/g, ''));
  });
  return out;
}

// 양도가액 − 취득가액 − 필요경비 = 양도차익, 양도차익 − 장기보유특별공제 = 양도소득금액 — 서류 안 금액 중 이 두 식이 함께 맞는 조합.
//  여러 자산이 한 장에 있으면 합계 열이 가장 크다(양도가액이 가장 큰 조합). 같은 금액을 두 칸에 쓰는 조합(0 공제로 생기는 우연)은 버린다. 하나로 정해질 때만 돌려준다.
function docFrGainChain_(amts, anchorI) {
  var set = {}; amts.forEach(function (v) { set[v] = 1; });
  var vals = amts.filter(function (v) { return v > 0; }).sort(function (a, b) { return b - a; });
  if (vals.length > 90) return null; // 숫자가 너무 많은 묶음 파일은 우연히 맞는 조합이 많다
  var sols = [];
  vals.forEach(function (P) {
    if (P < 1e6) return;
    vals.forEach(function (A) {
      if (A >= P) return;
      [0].concat(vals).forEach(function (E) {
        var G = P - A - E;
        if (E > A || G <= 0 || !set[G] || G === A || G === P || (E && (G === E || E === A))) return; // 필요경비가 취득가액보다 크면 칸을 바꿔 맞춘 우연으로 본다
        [0].concat(vals).forEach(function (L) {
          if (L >= G) return;
          if (L) { var rt = L / G * 100; if (Math.abs(rt - Math.round(rt)) > 0.01 || rt > 80) return; } // 장기보유특별공제 = 양도차익 × 정수 %(최대 80%) — 한 자산일 때
          var I = G - L;
          if (!set[I] || (L && (I === L || L === A || L === E))) return;
          if (anchorI && I !== anchorI) return;
          sols.push({ 양도가액: P, 취득가액: A, 필요경비: E, 양도차익: G, 장기보유특별공제: L, 양도소득금액: I });
        });
      });
    });
  });
  if (!sols.length) return null;
  var maxP = Math.max.apply(null, sols.map(function (s) { return s.양도가액; }));
  var top = sols.filter(function (s) { return s.양도가액 === maxP; });
  var sig = function (s) { return [s.취득가액, s.필요경비, s.양도차익].join('/'); };
  // 취득가액·양도차익 칸을 맞바꿔도 합은 같다 — 0보다 큰 장기보유특별공제(정수 %)까지 맞는 조합이 한 가지뿐이면 그쪽을 고른다
  var posSigs = top.filter(function (s) { return s.장기보유특별공제 > 0; }).map(sig).filter(function (x, i, a) { return a.indexOf(x) === i; });
  if (!anchorI && posSigs.length === 1) top = top.filter(function (s) { return sig(s) === posSigs[0]; });
  if (!top.every(function (s) { return sig(s) === sig(top[0]); })) return null;
  // 장기보유특별공제 0원이면 양도소득금액 = 양도차익이라 늘 맞는다 — 0보다 큰 공제로 맞는 조합이 하나뿐이면 그것, 없으면 양도소득금액은 정하지 않는다
  var pos = top.filter(function (s) { return s.장기보유특별공제 > 0; });
  var out = { 양도가액: top[0].양도가액, 취득가액: top[0].취득가액, 필요경비: top[0].필요경비, 양도차익: top[0].양도차익 };
  if (anchorI) { out.장기보유특별공제 = top[0].장기보유특별공제; out.양도소득금액 = anchorI; }
  else if (pos.length === 1) { out.장기보유특별공제 = pos[0].장기보유특별공제; out.양도소득금액 = pos[0].양도소득금액; }
  return out;
}

// [2026.10.18 정밀분석 3차 고객L] 양도소득금액 계산명세서의 자산 열 — 서식(별지 84호 부표 1)은 합계 열 옆에 자산마다 열이 있다.
//  열마다 양도가액 − 취득가액 − 필요경비 = 양도차익, 양도차익 − 장기보유특별공제(양도차익 × 정수 %) = 양도소득금액이 맞고, 자산 열(2~3개)의 칸별 합이
//  모두 서류 안 금액(합계 열)일 때만. 같은 숫자 묶음을 칸만 바꿔 맞추는 조합은 서식의 칸 순서(취득가액·필요경비 → 양도차익, 장기보유특별공제 → 양도소득금액)가
//  글자에 나온 순서와 같은 쪽만 남긴다. 하나로 정해질 때만 { 합계, 자산: [열…] }(자산 열은 글자에 나온 순서 = 자산1·자산2)
function docFrColumnChains_(amts, text, anchorI) {
  var set = {}; amts.forEach(function (v) { set[v] = 1; });
  var vals = amts.filter(function (v) { return v > 0; }).sort(function (a, b) { return b - a; });
  if (vals.length > 60 || vals.length < 8) return null;
  var t = String(text || ''), at = function (v) { var i = t.indexOf(Number(v).toLocaleString('en-US')); return i < 0 ? Infinity : i; };
  var cols = [];
  vals.forEach(function (P) {
    if (P < 1e6) return;
    vals.forEach(function (A) {
      if (A >= P) return;
      [0].concat(vals).forEach(function (E) {
        var G = P - A - E;
        if (E > A || G <= 0 || !set[G] || G === A || G === P || (E && (G === E || E === A))) return;
        [0].concat(vals).forEach(function (L) {
          if (L >= G) return;
          if (L) { var rt = L / G * 100; if (Math.abs(rt - Math.round(rt)) > 0.01 || rt > 80) return; }
          var I = G - L;
          if (!set[I] || (L && (I === L || L === A || L === E))) return;
          cols.push({ 양도가액: P, 취득가액: A, 필요경비: E, 양도차익: G, 장기보유특별공제: L, 양도소득금액: I });
        });
      });
    });
  });
  if (cols.length < 2 || cols.length > 400) return null;
  var F = ['양도가액', '취득가액', '필요경비', '양도차익', '장기보유특별공제', '양도소득금액'];
  var okOrder = function (s) { // 합계 열의 칸 순서가 글자 순서와 같은지(0원 칸은 건너뜀)
    if (at(s.취득가액) > at(s.양도차익)) return false;
    if (s.필요경비 && at(s.필요경비) > at(s.양도차익)) return false;
    if (s.장기보유특별공제 && at(s.장기보유특별공제) > at(s.양도소득금액)) return false;
    return true;
  };
  var sols = [], key = function (c) { return F.map(function (k) { return c[k]; }).join('/'); };
  var tryCombo = function (list) {
    var s = {}; F.forEach(function (k) { s[k] = list.reduce(function (x, c) { return x + c[k]; }, 0); });
    if (!F.every(function (k) { return s[k] === 0 ? /필요경비|장기보유/.test(k) : !!set[s[k]]; })) return;
    if (anchorI && s.양도소득금액 !== anchorI) return;
    if (list.some(function (c) { return F.some(function (k) { return c[k] && c[k] === s[k]; }); })) return; // 자산 열 값이 합계와 같으면 열이 아님
    if (!okOrder(s)) return;
    if (!list.every(function (c) { return !c.장기보유특별공제 || at(c.장기보유특별공제) < at(c.양도소득금액); })) return;
    sols.push({ s: s, list: list.slice().sort(function (x, y) { return at(x.취득가액) - at(y.취득가액); }) });
  };
  for (var i = 0; i < cols.length; i++) for (var j = i + 1; j < cols.length; j++) {
    if (key(cols[i]) === key(cols[j])) continue;
    tryCombo([cols[i], cols[j]]);
    for (var k = j + 1; k < cols.length && sols.length < 6; k++) tryCombo([cols[i], cols[j], cols[k]]);
    if (sols.length > 5) return null;
  }
  if (!sols.length) return null;
  // 합계 열은 양도가액이 가장 큰 조합(장기보유특별공제·소득금액 숫자끼리 우연히 맞는 작은 조합은 버림), 장기보유특별공제 0원 조합(소득금액 = 양도차익이라 늘 맞음)은
  //  같은 열에 0보다 큰 공제로 맞는 조합이 있으면 버린다
  var maxP = Math.max.apply(null, sols.map(function (x) { return x.s.양도가액; }));
  sols = sols.filter(function (x) { return x.s.양도가액 === maxP; });
  var gk = function (x) { return [x.s.양도가액, x.s.취득가액, x.s.필요경비, x.s.양도차익].join('/') + '|' + x.list.map(function (c) { return [c.양도가액, c.취득가액, c.필요경비, c.양도차익].join('/'); }).join('|'); };
  sols = sols.filter(function (x) { return x.s.장기보유특별공제 > 0 || !sols.some(function (y) { return y.s.장기보유특별공제 > 0 && gk(y) === gk(x); }); });
  var sig = function (x) { return key(x.s) + '|' + x.list.map(key).join('|'); };
  if (!sols.every(function (x) { return sig(x) === sig(sols[0]); })) return null;
  return { 합계: sols[0].s, 자산: sols[0].list.map(function (c, n) { return Object.assign({ 열: '자산' + (n + 1) }, c); }) };
}

function docParseFiledReturn_(text) {
  var fk = docFiledReturnKind_(text);
  if (!fk) return null;
  var kind = fk.kind;
  var t = String(text || '').replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2'); // 글자인식이 "30,134, 116"처럼 쉼표 뒤를 띄운 것
  var label = { transfer: '양도소득세', gift: '증여세', inheritance: '상속세' }[kind];
  var r = { 종류: fk.doc === '신고서' ? label + ' 신고서' : fk.doc === '결정 통지' ? label + ' 결정 통지' : fk.local ? '개인지방소득세 신고서(양도소득분)' : fk.doc, 세목: kind, 서류: fk.doc, 신고구분: '', 기준일: '', 칸: {}, 근거: {}, 읽은값: {}, 경고: [] };
  if (fk.local) r.지방세 = true; // [2026.10.18 정밀분석 3차] 지방소득세 신고서 — 칸 값은 지방세(국세의 10분의 1), 국세 신고서 값과 섞지 않는다
  var L = docFrLabelValues_(t, kind);
  var amts = [], seen = {};
  (t.match(/(?<![\d,.\-])(?:0|\d{1,3}(?:,\d{3})+)(?![\d,.%\-])/g) || []).forEach(function (x) { var v = Number(x.replace(/,/g, '')); if (!seen[v]) { seen[v] = 1; amts.push(v); } });
  var has = function (v) { return Number.isFinite(v) && !!seen[v]; };
  var pcts = (t.match(/\d{1,2}(?=\s*%)/g) || []).map(Number).filter(function (p) { return p >= 6 && p <= 70; });
  var C = r.칸, W = r.근거, won = function (v) { return Number(v).toLocaleString('ko-KR'); };
  var set = function (k, v, why) { if (C[k] === undefined) { C[k] = v; W[k] = why; } };
  // [2027-01-02 소득세법 §103①단서 — 법률 제22151호 부칙 §13] 2027.1.1. 이후 양도한 장기거주주택은 기본공제가 연 2,500만원. 2027년 뒤 날짜가 있는 서류에서만 250만원 다음으로 맞춰 본다
  var bds = /20(?:2[7-9]|[3-9]\d)\s*[.\-\/년]/.test(t) ? [2500000, 25000000] : [2500000];
  // 1) 과세표준·산출세액 — 서류 안 금액 B와 세율표로 계산한 B의 세액이 둘 다 서류에 있는 조합
  if (fk.doc !== '양도소득금액 계산명세서') {
    var cands = [];
    amts.forEach(function (b) {
      if (b < 1e6) return;
      // [2026.10.18 정밀분석 3차] 개인지방소득세(양도소득분) 세율 = 소득세 기본세율의 10분의 1(지방세법 §103의3①: 0.6%~4.5%, 누진공제도 10분의 1) — 고객L 53,748,375 × 2.4% − 576,000 = 713,961
      if (fk.local) DOC_FR_INCOME_RATES_.forEach(function (tb) { for (var q = 0; q < tb.length; q++) if (b <= tb[q][0]) { var lx = Math.max(0, Math.floor(b * tb[q][1] / 1000 - tb[q][2] / 10)); if (lx > 0 && has(lx)) cands.push({ b: b, tax: lx, how: '지방소득세율 ' + (tb[q][1] / 10) + '%(소득세 기본세율의 10분의 1, 누진공제 ' + won(tb[q][2] / 10) + '원)' }); break; } });
      else (kind === 'transfer' ? DOC_FR_INCOME_RATES_ : [DOC_FR_GI_RATES_]).forEach(function (tb) { var p = docFrProgressive_(b, tb); if (p.tax > 0 && has(p.tax)) cands.push({ b: b, tax: p.tax, how: '기본세율 ' + p.rate + '%(누진공제)' }); });
      if (kind === 'transfer' && !fk.local) pcts.forEach(function (pc) { var x = Math.floor(b * pc / 100); if (x > 0 && has(x)) cands.push({ b: b, tax: x, how: '단일세율 ' + pc + '%' }); });
    });
    var pick = null, uniq = function (list) { return list.length && list.every(function (c) { return c.b === list[0].b && c.tax === list[0].tax; }) ? list[0] : null; };
    if (Number.isFinite(L.과세표준)) pick = uniq(cands.filter(function (c) { return c.b === L.과세표준; }));
    if (!pick && kind === 'transfer' && Number.isFinite(L.양도소득금액)) { var tg = L.양도소득금액 + (L.기신고소득금액 || 0) - (L.감면대상소득금액 || 0); bds.forEach(function (bd) { if (!pick && (bd === 2500000 || has(bd))) pick = uniq(cands.filter(function (c) { return c.b === tg - bd; })); }); pick = pick || uniq(cands.filter(function (c) { return c.b === tg; })); }
    if (!pick && kind !== 'transfer' && Number.isFinite(L.과세가액)) pick = uniq(cands.filter(function (c) { return c.b <= L.과세가액 && (c.b === L.과세가액 || has(L.과세가액 - c.b - (L.감정평가수수료 || 0))); }));
    if (!pick) pick = uniq(cands);
    // 후보가 여럿이면(공제액 50,000,000원이 다른 과세표준의 세액과 우연히 같은 경우 등) 그 아래 칸까지 맞는 쪽 — 이름표가 읽힌 산출세액, 신고세액공제(3·5·7·10%)와 공제 뒤 납부세액이 서류에 있는지
    if (!pick && cands.length > 1) {
      var sc = cands.map(function (c) {
        var s = 0, tx = c.tax;
        if (tx === L.산출세액 || tx === L.산출세액계) s += 2;
        if (kind !== 'transfer' && Number.isFinite(L.과세가액) && c.b < L.과세가액 && has(L.과세가액 - c.b - (L.감정평가수수료 || 0))) s += 2;
        if ([3, 5, 7, 10].some(function (rt) { var x = Math.floor(tx * rt / 100); return has(x) && has(tx - x); })) s += 2;
        return { c: c, s: s };
      });
      var best = Math.max.apply(null, sc.map(function (x) { return x.s; }));
      if (best > 0) pick = uniq(sc.filter(function (x) { return x.s === best; }).map(function (x) { return x.c; }));
    }
    if (pick) { set('과세표준', pick.b, '세율표로 계산한 산출세액 ' + won(pick.tax) + '원이 서류에 있음'); set('산출세액', pick.tax, '과세표준 × ' + pick.how); C.세율 = pick.how; }
    else if (cands.length) r.경고.push('과세표준 후보가 여럿(' + cands.slice(0, 3).map(function (c) { return won(c.b); }).join(' · ') + ') — 원문 확인');
  }
  var B = C.과세표준;
  // 2) 과세표준 앞 칸
  if (kind === 'transfer' && Number.isFinite(B)) {
    var I0 = L.양도소득금액, adj = (L.기신고소득금액 || 0) - (L.감면대상소득금액 || 0);
    var bd1 = bds.filter(function (v) { return Number.isFinite(I0) && I0 + adj - v === B && has(v); })[0], bd2 = bds.filter(function (v) { return has(v) && has(B + v - adj); })[0];
    if (bd1) { set('양도소득금액', I0, '− 기본공제 ' + won(bd1) + ' = 과세표준'); set('기본공제', bd1, '양도소득금액 − 기본공제 = 과세표준'); }
    else if (Number.isFinite(I0) && I0 + adj === B) { set('양도소득금액', I0, '= 과세표준(기본공제 없음)'); set('기본공제', 0, '양도소득금액 = 과세표준'); }
    else if (bd2) { set('양도소득금액', B + bd2 - adj, '− 기본공제 ' + won(bd2) + ' = 과세표준(칸 이름은 못 읽음)'); set('기본공제', bd2, '양도소득금액 − 기본공제 = 과세표준'); }
    if (C.양도소득금액 !== undefined && adj) { if (L.기신고소득금액) set('기신고소득금액', L.기신고소득금액, '과세표준 식에 맞음'); if (L.감면대상소득금액) set('감면대상소득금액', L.감면대상소득금액, '과세표준 식에 맞음'); }
  }
  if (kind !== 'transfer' && Number.isFinite(B)) {
    var fee = Number.isFinite(L.감정평가수수료) ? L.감정평가수수료 : 0;
    var V = Number.isFinite(L.과세가액) && L.과세가액 >= B ? L.과세가액 : null;
    if (V === null) { var vs = amts.filter(function (v) { return v > B && has(v - B - fee); }); if (vs.length === 1) V = vs[0]; }
    if (V !== null && (V - B - fee === 0 || has(V - B - fee))) {
      set('과세가액', V, '− 공제 − 감정평가수수료 = 과세표준'); set(kind === 'gift' ? '증여재산공제 등' : '상속공제', V - B - fee, '과세가액 − 과세표준' + (fee ? ' − 감정평가수수료' : ''));
      if (fee) set('감정평가수수료', fee, '과세표준 식에 맞음');
      if (kind === 'gift' && Number.isFinite(L.증여재산가액) && L.증여재산가액 - (L.비과세재산가액 || 0) - (L.채무액 || 0) + (L.증여재산가산액 || 0) === V) {
        set('증여재산가액', L.증여재산가액, '− 비과세 − 채무 + 가산액 = 과세가액');
        ['비과세재산가액', '채무액', '증여재산가산액'].forEach(function (k) { if (L[k]) set(k, L[k], '과세가액 식에 맞음'); });
      }
      if (kind === 'inheritance' && Number.isFinite(L.상속재산가액) && L.상속재산가액 - (L.비과세재산가액 || 0) - (L.과세가액불산입 || 0) - (L.공과금 || 0) - (L.장례비용 || 0) - (L.채무 || 0) + (L.사전증여재산 || 0) === V) {
        set('상속재산가액', L.상속재산가액, '− 비과세·불산입·공과금·장례비·채무 + 사전증여 = 과세가액');
        ['비과세재산가액', '과세가액불산입', '공과금', '장례비용', '채무', '사전증여재산'].forEach(function (k) { if (L[k]) set(k, L[k], '과세가액 식에 맞음'); });
      }
    }
  }
  // 3) 산출세액 뒤 칸 — 납부할 세액
  if (Number.isFinite(C.산출세액)) {
    var S = C.산출세액;
    if (kind !== 'transfer') {
      if (Number.isFinite(L.세대생략가산액) && L.세대생략가산액 > 0 && has(S + L.세대생략가산액)) { set('세대생략가산액', L.세대생략가산액, '산출세액 + 가산액 = 산출세액계'); S += L.세대생략가산액; set('산출세액계', S, '산출세액 + 세대생략가산액'); }
      var pre = (L.기납부세액공제 || 0) + (L.외국납부세액공제 || 0);
      [3, 5, 7, 10].some(function (rt) { var x = Math.floor((S - pre) * rt / 100); if (x > 0 && has(x)) { set('신고세액공제', x, '(산출세액계 − 기납부·외국납부) × ' + rt + '%'); return true; } return false; });
      var ad = (L.신고불성실가산세 || 0) + (L.납부지연가산세 || 0);
      var pays = [S - pre - (C.신고세액공제 || 0) + ad, S - (C.신고세액공제 || 0)];
      // 세액공제·가산세가 하나도 없어 납부세액 = 산출세액이면 산출세액 숫자가 있다는 것만으로는 확인이 안 된다 — 그 칸 이름 옆에서 같은 값을 읽었을 때만
      pays.some(function (p) { if (p === S && L.자진납부할세액 !== S) return false; if (p > 0 && has(p)) { set('자진납부할세액', p, '산출세액계 − 세액공제' + (p === pays[0] && ad ? ' + 가산세' : '')); return true; } return false; });
      if (Number.isFinite(C.자진납부할세액)) {
        var ways = ['연부연납', '물납', '분납', '신고납부'].filter(function (k) { return Number.isFinite(L[k]); });
        if (ways.length && ways.reduce(function (s, k) { return s + L[k]; }, 0) === C.자진납부할세액) ways.forEach(function (k) { set(k, L[k], '납부방법 합계 = 자진납부할세액'); });
      }
    } else {
      var crs = ['감면세액', '외국납부세액공제', '예정신고납부세액공제', '원천징수세액공제', '전자신고세액공제'].filter(function (k) { return L[k] > 0 && (k === '감면세액' || L[k] < S); });
      var cr = crs.reduce(function (s, k) { return s + L[k]; }, 0), pre2 = L.기신고세액 > 0 && L.기신고세액 < S ? L.기신고세액 : 0;
      [[S - cr - pre2, crs.length || pre2], [S, 0]].some(function (x) { if (x[0] === S && L.납부할세액 !== S) return false; if (x[0] >= 0 && has(x[0])) { set('납부할세액', x[0], x[1] ? '산출세액 − 공제·감면 − 기신고세액' : '산출세액과 같음(공제·감면·가산세 없음)'); if (x[1]) { crs.forEach(function (k) { set(k, L[k], '납부할 세액 식에 맞음'); }); if (pre2) set('기신고세액', pre2, '납부할 세액 식에 맞음'); } return true; } return false; });
    }
  }
  // 4) 양도소득금액 계산명세서(같은 파일이거나 따로 낸 부표 1)
  if (kind === 'transfer' && !fk.local && (fk.doc === '양도소득금액 계산명세서' || /양\s*도\s*소\s*득\s*금\s*액\s*계\s*산\s*명\s*세\s*서/.test(t))) { // 지방소득세 신고서는 첨부서류 줄의 이름일 뿐
    // [2026.10.18 정밀분석 3차 고객L] 자산이 둘 이상이면 서식은 합계 열 + 자산 열(부표 1) — 열마다 양도가액 − 취득가액 − 필요경비 = 양도차익, − 장기보유특별공제 = 양도소득금액이
    //  맞고 열의 합이 합계 열과 같은 조합을 먼저 찾는다(한 열 식만 보면 합계 열의 취득가액·양도차익이 맞바뀐 조합과 가려지지 않아 421,944,710을 양도차익으로 읽었다)
    var mc = docFrColumnChains_(amts, t, C.양도소득금액);
    if (mc) {
      Object.keys(mc.합계).forEach(function (k) { set(k, mc.합계[k], '합계 열 = 자산 ' + mc.자산.length + '열의 합(열마다 양도가액 − 취득가액 − 필요경비 = 양도차익, − 장기보유특별공제 = 양도소득금액 검산 일치)'); });
      r.자산열 = mc.자산;
    }
    var gc = mc ? null : docFrGainChain_(amts, C.양도소득금액);
    if (gc) Object.keys(gc).forEach(function (k) { set(k, gc[k], k === '양도소득금액' ? '양도차익 − 장기보유특별공제' : '양도가액 − 취득가액 − 필요경비 = 양도차익, − 장기보유특별공제 = 양도소득금액'); });
    else if (!mc) r.경고.push('계산명세서 금액(양도가액·취득가액·필요경비)을 식으로 확정하지 못함 — 원문 확인');
    var am = /취\s*득\s*일\s*자[^\d]{0,30}((?:19|20)\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/.exec(t);
    if (am) r.취득일 = am[1] + '-' + ('0' + am[2]).slice(-2) + '-' + ('0' + am[3]).slice(-2);
    // 자산 열별 취득일(원인) — "⑤ 취득일자(원인) 2009-09-25(01. 매매) 2014-12-02(04.증여)": 서식 열 순서(자산1·자산2…)대로
    var ai = t.search(/취\s*득\s*일\s*자/);
    if (ai >= 0) {
      var aseg = t.slice(ai, ai + 260).split(/총\s*면\s*적|⑥/)[0], ar = /((?:19|20)\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})\s*(?:\(\s*(\d{2})\s*\.?\s*([가-힣A-Z\s]{0,6}?)\s*\))?/g, ax, alist = [];
      var ACAUSE = { '01': '매매', '02': '교환', '03': '상속', '04': '증여', '05': '분양', '06': '신축', '07': '경매·공매', '08': '수용' };
      while ((ax = ar.exec(aseg)) && alist.length < 6) alist.push({ 날짜: ax[1] + '-' + ('0' + ax[2]).slice(-2) + '-' + ('0' + ax[3]).slice(-2), 원인: ax[4] ? (ACAUSE[ax[4]] || ((ax[5] || '').replace(/\s+/g, '') || '코드 ' + ax[4])) : '' });
      if (alist.length >= 2) { r.취득일목록 = alist; (r.자산열 || []).forEach(function (col, i) { if (alist[i]) { col.취득일 = alist[i].날짜; if (alist[i].원인) col.취득원인 = alist[i].원인; } }); }
    }
    // 기준시가(환산·기준시가 신고 때만 적는 칸) — "□ 기준시가" 구역에서 0이 아닌 금액이 두 가지면 서식 순서대로 양도시·취득시(합계)
    var si = t.search(/□\s*기\s*준\s*시\s*가/);
    if (si >= 0) {
      var sv = []; (t.slice(si, si + 900).match(/(?<![\d,.\-])\d{1,3}(?:,\d{3})+(?![\d,.%\-])/g) || []).forEach(function (x) { var v = Number(x.replace(/,/g, '')); if (v && sv.indexOf(v) === -1) sv.push(v); });
      if (sv.length === 2) r.기준시가 = { 양도시: sv[0], 취득시: sv[1], 근거: '기준시가 구역의 0 아닌 금액 둘을 서식 순서(양도시 → 취득시)로' };
    }
  }
  // 신고구분 — 표시(✓·■·√ 등)가 붙은 것만(서식에는 네 가지가 다 인쇄돼 있다)
  var gm = /[✓✔☑■●▣◼√]\s*\]?\s*\)?\s*(예\s*정|확\s*정|수\s*정|기\s*한\s*(?:후|내)|정\s*기)\s*신\s*고/.exec(t);
  if (gm) r.신고구분 = gm[1].replace(/\s+/g, '') + ' 신고';
  // [2026.10.18 정밀분석 3차] 신고일 — 서명란 날짜("신고인 2026년 04월 25일 고객L (서명 또는 인)"). 실제 낸 신고본인지 가르는 표지(고객L 양도세·지방소득세 신고서)
  var sgm = /신\s*고\s*인\s*[:：]?\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t) || /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일[^\n(]{0,16}\n?\s*\(\s*서\s*명\s*(?:또\s*는|또는)?\s*인\s*\)/.exec(t);
  if (sgm) r.신고일 = sgm[1] + '-' + ('0' + sgm[2]).slice(-2) + '-' + ('0' + sgm[3]).slice(-2);
  var dl = { transfer: '양\\s*도\\s*(?:일\\s*자|연\\s*월\\s*일|일(?![가-힣]))', gift: '증\\s*여\\s*(?:일\\s*자|연\\s*월\\s*일|일(?![가-힣]))', inheritance: '상\\s*속\\s*개\\s*시\\s*일' }[kind]; // [2026.10.23 ㄷ6] 서식 칸 이름 "증여일"·"양도일"(자 없이)도 — 이전 증여세 신고서의 증여일(10년 합산 판단 근거)이 비어 있었다(가상증여4)
  // [2026.10.23 ㄷ6] 증여세 신고서의 증여자·수증자 칸(별지 제10호 서식 ①수증자·②증여자: 성명·관계) — 10년 합산(§47② 같은 증여자, 직계존속은 배우자 포함)·공제 소진 판단 근거
  if (kind === 'gift') {
    var gv = /②?\s*증\s*여\s*자[\s\S]{0,60}?성\s*명\s*[:：]?\s*\n?\s*([가-힣]{2,4})(?![가-힣])/.exec(t); if (gv) r.증여자 = gv[1];
    // [2026.10.23 ㅋ4] 별지 10호 서식: ①수증자 칸 "증여자와의 관계"는 수증자가 증여자에게 어떤 사람인지(자), ②증여자 칸 "수증자와의 관계"가 증여자가 수증자에게 어떤 사람인지(모·직계존속) — 10년 합산 후보의 "증여자 ○○○(관계)"에는 ② 칸을 쓴다(가상증여7: "박은정(자(직계비속))"로 붙음)
    var gr = /수\s*증\s*자\s*와\s*의\s*관\s*계\s*[:：]?\s*\n?\s*([가-힣()\s]{2,20}?)(?:\n|$)/.exec(t) || /증\s*여\s*자\s*와\s*의\s*관\s*계\s*[:：]?\s*\n?\s*([가-힣()\s]{2,20}?)(?:\n|$)/.exec(t); if (gr) r.관계 = gr[1].replace(/\s+/g, '');
    var gk = /증\s*여\s*재\s*산\s*종\s*류\s*[:：]?\s*\n?\s*([^\n]{2,40})/.exec(t); if (gk) r.재산종류 = gk[1].trim();
  }
  var dm = new RegExp(dl + '[^\\d]{0,30}((?:19|20)\\d{2})\\s*[.\\-/년]\\s*(\\d{1,2})\\s*[.\\-/월]\\s*(\\d{1,2})').exec(t);
  if (dm) r.기준일 = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2);
  // 확정 못 한 칸 이름 옆 값 — 참고로만(공제 칸이 산출세액 이상이면 칸이 섞인 것이라 뺀다)
  Object.keys(L).forEach(function (k) {
    if (C[k] !== undefined || k === '세율') return;
    if (Number.isFinite(C.산출세액) && /공제$/.test(k) && L[k] >= C.산출세액 && L[k] > 0) return;
    r.읽은값[k] = L[k];
  });
  if (!Object.keys(C).length) r.경고.push('계산식으로 맞는 칸을 찾지 못함 — 글자인식이 칸을 섞었을 수 있음(원문 확인)');
  return r;
}

function docFiledReturnToMarkdown_(r) {
  var won = function (v) { return Number(v).toLocaleString('ko-KR') + '원'; };
  var out = ['### 이미 낸 ' + r.종류 + (r.신고구분 ? ' · ' + r.신고구분 : '')];
  var bdl = { transfer: '양도일', gift: '증여일', inheritance: '상속개시일' }[r.세목];
  if (r.기준일) out.push('- ' + bdl + ': ' + r.기준일);
  if (r.취득일) out.push('- 취득일(첫 자산): ' + r.취득일);
  if (r.신고일) out.push('- 신고일(서명란): ' + r.신고일);
  if (r.칸.세율) out.push('- 세율: ' + r.칸.세율);
  if (r.지방세) out.push('- 지방소득세 신고서 — 칸 값은 지방세(국세의 10분의 1)라 국세 신고서 값과 대조만');
  // [2026.10.18 정밀분석 3차] 계산명세서 자산 열(합계 = 열의 합)
  if ((r.자산열 || []).length) {
    out.push('\n**자산 열(합계 = 열의 합 검산 일치)**\n\n| 열 | 취득일(원인) | 양도가액 | 취득가액 | 필요경비 | 양도차익 | 장기보유특별공제 | 양도소득금액 |\n|---|---|---|---|---|---|---|---|');
    r.자산열.forEach(function (c) { out.push('| ' + c.열 + ' | ' + (c.취득일 || '') + (c.취득원인 ? '(' + c.취득원인 + ')' : '') + ' | ' + [c.양도가액, c.취득가액, c.필요경비, c.양도차익, c.장기보유특별공제, c.양도소득금액].map(won).join(' | ') + ' |'); });
  }
  if (r.기준시가) out.push('- 기준시가(서식): 양도시 ' + won(r.기준시가.양도시) + ' · 취득시 ' + won(r.기준시가.취득시));
  var keys = Object.keys(r.칸).filter(function (k) { return k !== '세율'; });
  if (keys.length) {
    out.push('\n**계산식으로 확인된 칸**\n\n| 칸 | 신고값 | 확인 근거 |\n|---|---|---|');
    keys.forEach(function (k) { out.push('| ' + k + ' | ' + won(r.칸[k]) + ' | ✓ ' + (r.근거[k] || '') + ' |'); });
  }
  var rk = Object.keys(r.읽은값);
  if (rk.length) out.push('\n_칸 이름 옆에서 읽었지만 계산식으로 확인 못 한 값(글자인식이 칸을 섞었을 수 있음 — 참고만): ' + rk.map(function (k) { return k + ' ' + won(r.읽은값[k]); }).join(', ') + '_');
  r.경고.forEach(function (w) { out.push('\n' + w); });
  out.push('\n_경정청구·수정신고·불복 사건에서만 작업 재료로 씁니다(그 밖의 사건에선 참고·정답지). 신고값을 세액계산 칸에 바로 넣지는 않습니다._');
  return out.join('\n');
}

function docParseBizReg_(text) {
  var t = String(text || '');
  var r = { 종류: /증명/.test(t) && !/사업자등록증\s*\(/.test(t) ? '사업자등록증명' : '사업자등록증', 경고: [] };
  if (/임대\s*사업자|민간\s*임대\s*주택/.test(t) && !/국세청|세무서/.test(t)) {
    r.종류 = '임대사업자 등록증(시·군·구)';
    r.경고.push('지자체 임대사업자 등록증 — 등록일·임대주택 목록은 원문 확인(자동 정리 대상 아님)');
    return r;
  }
  var m = /(\d{3}-\d{2}-\d{5})/.exec(t);
  if (m) r.등록번호 = m[1];
  m = /(일반과세자|간이과세자|면세사업자|법인사업자)/.exec(t);
  if (m) r.과세유형 = m[1];
  var line = function (re) { var x = re.exec(t); return x ? x[1].replace(/\s+/g, ' ').trim() : ''; };
  r.상호 = line(/법인명\s*\(\s*단체명\s*\)\s*[:：]\s*([^\n]{1,40})/) || line(/(?:^|\n)\s*(?:상\s*)?호\s*[:：]\s*([^\n]{1,40})/);
  r.대표자 = line(/(?:대\s*표\s*자|(?:^|\n)\s*(?:성\s*)?명|(?:^|\n)\s*자)\s*(?:\([^)]*\))?\s*[:：]\s*([가-힣]{2,5})(?=[\s\n]|$)/);
  m = /개\s*업\s*연\s*월\s*일\s*[:：]?\s*(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t);
  if (m) r.개업연월일 = docYmd_(m[1], m[2], m[3]);
  m = /생\s*년\s*월\s*일\s*[:：]?\s*(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t);
  if (m) r.생년월일 = docYmd_(m[1], m[2], m[3]);
  // 개업연월일 이름표를 OCR이 잃은 경우("○ : 2015 년 03월 02일") — 생년월일 칸이 없는 등록증에서 "쌍점 + 날짜"가 하나뿐이면 그것이 개업일
  if (!r.개업연월일 && !r.생년월일 && r.종류 === '사업자등록증') {
    var ds = t.match(/[:：]\s*\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일/g) || [];
    if (ds.length === 1) {
      m = /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})/.exec(ds[0]);
      var dd = docYmd_(m[1], m[2], m[3]), rq = /(\d{6})\s*-\s*[\d*]/.exec(t);
      // 주민번호 앞자리와 같은 날짜면 생년월일이다(개업일로 착각하지 않게)
      if (rq && dd.replace(/-/g, '').slice(2) === rq[1]) r.생년월일 = dd;
      else { r.개업연월일 = dd; r.개업일확인필요 = true; }
    }
  }
  m = /법인\s*등록\s*번호\s*[:：]?\s*(\d{6}-\d{7})/.exec(t);
  if (m) r.법인등록번호 = m[1];
  m = new RegExp('(?:사업장\\s*소재지|소\\s*재\\s*지|(?:^|\\n)[^\\n:：]{0,12}지)\\s*[:：]\\s*\\n?\\s*(' + DOC_SIDO_ + '[^\\n]{4,80})').exec(t);
  if (m) r.사업장 = m[1].replace(/\s+/g, ' ').trim();
  m = /업\s*태\s+([^\n]{1,30}?)(?:\s+종\s*목|\n|$)/.exec(t);
  if (m) r.업태 = m[1].trim();
  m = /종\s*목\s+([^\n]{1,40})/.exec(t);
  if (m) r.종목 = m[1].trim();
  m = /외\s*(\d+)\s*명/.exec(t);
  if (m) r.공동사업자 = '대표 외 ' + m[1] + '명';
  else if (/공동\s*사업자\s*[:：][ \t]*[가-힣]{2,5}/.test(t)) r.공동사업자 = '있음(원문 확인)';
  if (!r.등록번호) r.경고.push('등록번호를 읽지 못함');
  if (r.종류 === '사업자등록증명') r.경고.push('사업자등록증명(민원) 서식은 칸이 뒤섞여 상호·대표자는 원문 확인');
  else { if (!r.상호) r.경고.push('상호를 읽지 못함'); if (!r.대표자 && r.과세유형 !== '법인사업자') r.경고.push('대표자를 읽지 못함'); }
  if (!r.개업연월일) r.경고.push('개업연월일을 읽지 못함');
  return r;
}

// 「항목 | 내용」 표 — 빈 값 줄은 뺀다(esc: 칸 글자 다듬기는 부르는 쪽 것)
function docKvTable_(rows, esc) {
  rows = rows.filter(function (x) { return x[1] !== undefined && x[1] !== null && x[1] !== ''; });
  return rows.length ? '| 항목 | 내용 |\n|---|---|\n' + rows.map(function (x) { return '| ' + esc(x[0]) + ' | ' + esc(x[1]) + ' |'; }).join('\n') : '';
}

// 서류 정리 결과 → 화면용 마크다운. 읽지 못한 칸은 비우고 ⚠로 드러낸다.
function docToMarkdown_(type, r) {
  if (type === 'bldledger' || type === 'landledger') return ldToMarkdown_(type, r);
  if (/^(balance|pubprice|acqtax|lawyerfee|cashreceipt|cardreceipt|taxinvoice|funeralbill)$/.test(type)) return valToMarkdown_(type, r);
  var won = function (n) { return n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/\|/g, '/'); };
  var kv = function (rows) { return docKvTable_(rows, esc); };
  var out = [];
  if (type === 'family') {
    out.push('### 가족관계증명서' + (r.상세 ? '(상세)' : '') + (r.등록기준지 ? ' · 등록기준지 ' + r.등록기준지 : ''));
    out.push('| 관계 | 성명 | 생년월일 | 성별 | 주민번호 | 비고 |\n|---|---|---|---|---|---|');
    r.가족.forEach(function (p) {
      out.push('| ' + [p.관계, p.이름 + (p.한자 ? '(' + p.한자 + ')' : ''), p.생년월일, p.성별, p.주민번호 ? p.주민번호.replace(/-(\d)\d{6}$/, '-$1******') : '',
        (p.사망 ? '사망 ' : '') + (p.확인필요 ? '⚠확인필요' : '')].map(esc).join(' | ') + ' |');
    });
    var dead = r.가족.filter(function (p) { return p.사망; });
    if (dead.length) out.push('\n사망 표시: ' + dead.map(function (p) { return p.관계 + ' ' + p.이름; }).join(', '));
  } else if (type === 'payment') {
    // [2026.10.18 정밀분석 14] 지방세 납부서는 별도 종류로 — 세목·납부할 총세액(참고), 국세 계산엔 안 씀
    if (r.지방세) { out.push('### 지방세 납부서 · ' + (r.세목 || '')); out.push(kv([['세목', r.세목], ['납부할 세액', r.납부금액 ? won(r.납부금액) + (r.검산 ? ' (' + r.검산 + ': ' + r.세목줄.map(function (x) { return x.세목 + ' ' + won(x.금액); }).join(' + ') + ')' : '') : ''], ['납부기한', r.납부기한], ['귀속', r.귀속]])); out.push('\n_' + r.참고 + '._'); if (r.경고.length) out.push('\n⚠ ' + r.경고.join(' / ')); return out.join('\n'); }
    if (r.국세아님) return '⚠ ' + r.경고.join(' / ');
    out.push('### 국세 납부서 · ' + (r.세목 || '세목 확인필요'));
    out.push(kv([['세목', r.세목], ['납부금액', r.납부금액 ? won(r.납부금액) + (r.검산 && r.세목줄 ? ' (' + r.검산 + ': ' + r.세목줄.map(function (x) { return x.세목 + ' ' + won(x.금액); }).join(' + ') + ')' : r.금액확인필요 ? ' ⚠확인필요(한 번만 읽힘)' : '') : ''], ['납부기한', r.납부기한], ['귀속', r.귀속], ['세무서', r.세무서], ['전자납부번호', r.전자납부번호]]));
  } else if (type === 'receipt') {
    out.push('### 신고서 접수증 · ' + (r.세목 || ''));
    out.push(kv([['신고서 종류', r.신고서종류], ['접수번호', r.접수번호], ['접수일시', r.접수일시], ['접수결과', r.접수결과], ['신고구분', r.신고구분], ['접수방법', r.접수방법], ['상호(성명)', r.성명], ['사업자등록번호', r.사업자등록번호]]));
    out.push('\n_접수증의 금액 표는 글자인식에서 칸이 섞여 읽지 않았습니다 — 금액은 납부서로 확인하세요._');
  } else if (type === 'bizreg') {
    out.push('### ' + r.종류 + (r.과세유형 ? ' (' + r.과세유형 + ')' : ''));
    out.push(kv([['등록번호', r.등록번호], ['상호', r.상호], ['대표자', r.대표자], ['개업연월일', r.개업연월일 ? r.개업연월일 + (r.개업일확인필요 ? ' ⚠확인필요' : '') : ''], ['생년월일', r.생년월일], ['법인등록번호', r.법인등록번호], ['사업장', r.사업장], ['업태', r.업태], ['종목', r.종목], ['공동사업자', r.공동사업자]]));
  } else if (type === 'resident') {
    out.push('### ' + r.종류 + (r.말소자 ? ' (말소자)' : ''));
    out.push(kv([['성명', r.성명], ['세대주', r.세대주], ['주민번호', r.주민번호], ['발급일', r.발급일], ['세대구성', (r.세대구성사유 || '') + (r.세대구성일 ? ' ' + r.세대구성일 : '')], ['현주소', r.현주소],
      ['과거 주소변동', r.주소변동포함], ['세대주 성명·관계', r.세대주관계포함], ['쪽수', r.쪽수]]));
    if (r.세대원 && r.세대원.length) {
      out.push('\n**세대원**\n\n| 관계 | 성명 | 주민번호 | 전입일 | 신고일 | 변동사유 | 상태 |\n|---|---|---|---|---|---|---|');
      r.세대원.forEach(function (p) { out.push('| ' + [p.관계 || '⚠', p.이름 + (p.한자 ? '(' + p.한자 + ')' : ''), p.주민번호, p.전입일, p.신고일, p.변동사유, (p.상태 || '') + (p.확인필요 ? ' ⚠확인필요' : '')].map(esc).join(' | ') + ' |'); });
    }
    if (r.거주기간 && r.거주기간.length) {
      out.push('\n**거주기간(전입일 기준)**\n\n| 시작 | 끝 | 기간 | 주소 | 비고 |\n|---|---|---|---|---|');
      r.거주기간.forEach(function (x) {
        out.push('| ' + [x.시작 || '⚠', x.끝표시, x.기간, (x.주소 || '(원문 확인)') + (x.주소변경후 ? ' → ' + x.주소변경후 : ''), (x.종료사유 || '') + (x.날짜확인필요 || x.짝확인필요 ? ' ⚠확인필요' : '')].map(esc).join(' | ') + ' |');
      });
    }
    if (r.주소이력 && r.주소이력.length) {
      out.push('\n**주소 변동 내역**\n\n| 쪽 | 변동사유 | 발생일 | 신고일 | 주소 | 비고 |\n|---|---|---|---|---|---|');
      r.주소이력.forEach(function (x) { out.push('| ' + [x.쪽 > 999 ? '' : x.쪽, x.사유, x.발생일, x.신고일, x.주소 || '(원문 확인)', x.날짜확인필요 || x.짝확인필요 ? '⚠확인필요' : ''].map(esc).join(' | ') + ' |'); });
    }
    out.push('\n_정부24 등·초본 PDF는 해상도가 낮은 그림이라 글자인식이 숫자를 틀릴 수 있습니다. ⚠ 행은 원본과 대조하세요. 1세대1주택 거주기간 판단은 원본 확인 후 확정하세요._');
  } else if (type === 'rent') {
    out.push('### ' + r.종류);
    out.push(kv([['등록번호', r.등록번호], ['최초등록일', r.등록일], ['성명', r.성명]]));
    if (r.주택 && r.주택.length) {
      out.push('\n**임대주택**\n\n| 소재지 | 종류 | 기간 | 매입/건설 | 유형 | 전용면적 | 상태 |\n|---|---|---|---|---|---|---|');
      r.주택.forEach(function (h) {
        var st = h.말소 ? '말소' + (h.말소일후보 ? ' ' + h.말소일후보 : '') + (h.말소확정 ? '' : ' ⚠확인필요') : '등록' + (h.앞면만 ? ' ⚠확인필요' : '');
        out.push('| ' + [h.소재지 + (h.이전주소 ? ' (주소변경, 이전: ' + h.이전주소 + ')' : ''), h.종류, h.기간, h.구분, h.유형, h.전용면적 != null ? h.전용면적 + '㎡' : '', st].map(esc).join(' | ') + ' |');
      });
    }
    if (r.말소 && r.말소.length) {
      out.push('\n**말소 기록**');
      r.말소.forEach(function (x) { out.push('- ' + x.구분 + ' · ' + (x.날짜후보 && x.날짜후보.length ? x.날짜후보.join(' / ') : '날짜 확인필요') + (x.주소 ? ' · ' + x.주소 : '') + (x.확정 ? '' : ' ⚠확인필요')); });
    }
  }
  if (r.참고 && r.참고.length) out.push('\n참고: ' + r.참고.join(' / '));
  if (r.경고 && r.경고.length) out.push('\n⚠ ' + r.경고.join(' / '));
  return out.join('\n');
}

// 서류 한 장 판별 + 정리. 등기부가 먼저(등기부 규칙), 아니면 주민등록 등·초본·가족관계·사업자등록·접수증·납부서.
// =========================================================
// [2026.10.10] 건축물대장·토지대장(임야대장) 자동 정리 — 토큰 0
// 정부24 대장은 "이름표 묶음 → 값 묶음" 순서로 OCR된다. 값은 순서로 짝짓되 스스로 검산되는 것만 확정한다:
// 건폐율=건축면적÷대지면적·용적률=용적률산정연면적÷대지면적(±1%p), 층별 면적 합=연면적, 공시지가·공동주택가격은 기준일 수=금액 수.
// 지목은 OCR 글자가 흐려도 표준 지목코드((08)=대)로 읽는다. 표본 30건(건축물 19·토지 11)으로 맞추고 원본 대조.
// =========================================================
// ---- 건축물대장·토지대장(임야대장) 자동 정리 — 토큰 0, ES5 ----
// 정부24 대장은 OCR에서 "이름표 묶음 → 값 묶음" 순서로 나온다(같은 순서). 값은 순서로 짝짓되,
// 스스로 검산되는 것(건폐율=건축면적÷대지면적, 용적률=용적률산정연면적÷대지면적, 층별 면적 합=연면적)만 확정한다.
function ldNum_(s) { var v = Number(String(s).replace(/,/g, '').replace(/\s/g, '')); return isNaN(v) ? null : v; }

function ldYmd_(y, m, d) { return docYmd_(y, m, d); } // [2026.10.23 코드정리] docYmd_와 같던 복제

// "2019.3.12." / "2019. 03. 12" / "2019년 03월 12일" → 2019-03-12
function ldDates_(s) {
  var out = [], re = /((?:19|20)\d{2})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?/g, m;
  while ((m = re.exec(s))) { var mo = Number(m[2]), d = Number(m[3]); if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) out.push({ d: ldYmd_(m[1], m[2], m[3]), at: m.index, end: re.lastIndex }); }
  return out;
}

// 면적 토큰 — "159m2", "312.48 m²", "62.9m'" (OCR이 ²를 2·9·'로 읽음)
function ldAreas_(s) {
  var out = [], re = /(\d{1,3}(?:,\d{3})*(?:\.\d{1,4})?|\d+(?:\.\d{1,4})?)\s*(?:m\s*[2²9']|㎡)/g, m;
  // [2026.10.18 3차 L] 앞 글자가 영문이면 단위의 일부("m2 ⏎ m2"의 앞 '2')라 면적이 아니다 — 빈 건축면적 칸에서 '2'를 건축면적으로 읽었다(고객A 회기동)
  while ((m = re.exec(s))) { if (m.index > 0 && /[A-Za-z]/.test(s.charAt(m.index - 1))) continue; out.push({ v: ldNum_(m[1]), at: m.index }); }
  return out;
}

function ldAfter_(t, labelRe, len) { var i = t.search(labelRe); return i < 0 ? '' : t.slice(i, i + (len || 400)); }

// ================= 건축물대장 =================
function ldParseBuilding_(text) {
  var t = String(text || '');
  var isJip = /집합\s*건축물\s*대장/.test(t), isJeon = /전유부/.test(t), isChong = /총괄\s*표제부/.test(t);
  // [2026.10.18 3차 L] 대장 종류는 서식 제목줄(「집합건축물대장(표제부, 갑)」·「(전유부, 갑)」·「건축물대장총괄표제부(갑)」·「일반건축물대장(갑)」)로 정한다.
  //  본문 낱말로 정하면 고객W 표제부의 변동사항 "…공용58.6m2으로 전유부 변경(합병)" 때문에 전유부로 읽혀 대지·연면적·건폐율·사용승인일이 통째로 빠지고
  //  설계자 면허번호 "제2876호"가 호명칭·소재지로 들어갔다. 고객G 단지 총괄표제부는 각주 "일반건축물대장(갑) 및 집합…에 적습니다"에 걸려 일반건축물대장이 됐다.
  //  제목줄이 없으면(재산조회서·감정평가서 속 대장 등) 예전 기준 그대로.
  var tJeon = /집합\s*건축물\s*대장\s*\(\s*전\s*유\s*부/.test(t), tPyo = /집합\s*건축물\s*대장\s*\(\s*표\s*제\s*부/.test(t);
  var tChong = /건축물\s*대장\s*\(?\s*총\s*괄\s*표\s*제\s*부\s*\(?\s*[갑을]/.test(t), tIl = /일반\s*건축물\s*대장\s*\(\s*[갑을]\s*\)/.test(t);
  if (tJeon) { isJip = true; isJeon = true; isChong = false; }
  else if (tPyo) { isJip = true; isJeon = false; isChong = false; }
  else if (tChong) { isJeon = false; isChong = true; }
  else if (tIl) { isJip = false; isJeon = false; isChong = false; }
  var r = { 종류: isJip ? ('집합건축물대장(' + (isJeon ? '전유부' : isChong ? '총괄표제부' : '표제부') + ')') : (isChong && !isJeon ? '건축물대장(총괄표제부)' : /일반\s*건축물\s*대장/.test(t) ? '일반건축물대장' : '건축물대장'), 경고: [], 확인필요: [] };
  if (/위반\s*건축물/.test(t.replace(/위반건축물\s*표시\s*란|위반\s*건축물\s*여부\s*[:：]?\s*(없음|미해당|해당없음)/g, ''))) { r.위반건축물 = true; r.경고.push('⚠ 위반건축물 표시가 있음 — 원문 확인(양도·임대 감면·비과세 판단에 영향)'); }
  var m = /대지\s*위치\s*\n?\s*([^\n]{4,60})/.exec(t);
  if (m && !/지번|도로명/.test(m[1]) && /[가-힣]{2,}(시|도|군|구)/.test(m[1])) r.대지위치 = m[1].trim();
  if (!r.대지위치) { var m0 = /\n\s*([가-힣]{2,9}(?:특별시|광역시|특별자치시|특별자치도|도)\s+[가-힣]{1,6}(?:시|군|구)(?:\s+[가-힣]{1,6}(?:구|읍|면))?\s+[가-힣0-9]{1,8}(?:동|리|가|로))\s*\n/.exec(t); if (m0) r.대지위치 = m0[1]; }
  m = /지번\s*\n?\s*(\d{1,5}(?:-\d{1,5})?)\s*(?:\n|$)/.exec(t) || /\n\s*(산?\d{1,5}-\d{1,5})\s*\n/.exec(t) || /(?:^|\n)\s*(산?\s*\d{1,5}(?:-\d{1,5})?)\s*외\s*(\d{1,3})\s*필지/.exec(t); // "4 외 1필지"(래미안슈르)·"160-15 외 4필지"(고객N 현천동)
  if (m) { r.지번 = m[1].replace(/\s+/g, ''); if (m[2]) r.외필지 = Number(m[2]); }
  m = /도로명\s*주소\s*\n?\s*([^\n]*(?:로|길)\s*\d[^\n]{0,40})/.exec(t);
  if (m) r.도로명주소 = m[1].trim();
  m = /호수\s*\/\s*가구수\s*\/\s*세대수\s*\n?\s*([\d]+\s*호\s*\/\s*\d+\s*가구\s*\/?\s*\d+\s*세대)/.exec(t);
  if (m) r.호가구세대 = m[1].replace(/\s+/g, '');

  if (!isJeon) {
    // 대지면적·연면적 — "※대지면적 / 연면적 / ※지역 …" 이름표 다음 첫 두 면적
    var blk = ldAfter_(t, /대지\s*면적/, 300), a1 = ldAreas_(blk);
    if (a1.length >= 2) { r.대지면적 = a1[0].v; r.연면적 = a1[1].v; }
    var blk2 = ldAfter_(t, /건축\s*면적/, 300), a2 = ldAreas_(blk2);
    if (a2.length >= 1) r.건축면적 = a2[0].v;
    if (a2.length >= 2 && /용적률\s*산정용/.test(blk2)) r.용적률산정연면적 = a2[1].v;
    // [2026.10.18 3차 L] 비율은 소수 자리 전체로 — 총괄표제부 "15.426019 %"·"216.28709 %"를 소수 4자리까지만 받아 뒤쪽 "19"·"709"를 건폐율·용적률로 읽었다(앞이 숫자·점이면 비율의 중간)
    var pc = [], pcm, pcr = /(?:^|[^\d.,])(\d{1,4}(?:\.\d{1,8})?)\s*%/g, pcs = ldAfter_(t, /건폐율/, 200);
    while ((pcm = pcr.exec(pcs))) pc.push(pcm[1]);
    if (pc.length >= 1) r.건폐율 = ldNum_(pc[0]);
    if (pc.length >= 2) r.용적률 = ldNum_(pc[1]);
    // 면적 쉼표가 소수점으로 읽힌 것("96,269,342 m2" = 96,269.342㎡) — 그대로는 검산이 깨지고, 마지막 쉼표를 소수점으로 보면 비율과 맞을 때만 고친다(맞지 않으면 손대지 않음)
    var ldCommaDec_ = function (v, pct) {
      if (v == null || pct == null || !r.대지면적) return v;
      var ok0 = Math.abs(v / r.대지면적 * 100 - pct) <= 1, v2 = v / 1000;
      if (!ok0 && Math.abs(v2 / r.대지면적 * 100 - pct) <= 1) { r.확인필요.push('면적 ' + v.toLocaleString('ko-KR') + '을 ' + v2 + '㎡로 읽음(쉼표를 소수점으로 — 비율 검산 일치, 원문 확인)'); return Math.round(v2 * 10000) / 10000; }
      return v;
    };
    if (r.건축면적 != null) r.건축면적 = ldCommaDec_(r.건축면적, r.건폐율);
    if (r.용적률산정연면적 != null) r.용적률산정연면적 = ldCommaDec_(r.용적률산정연면적, r.용적률);
    // 검산: 건폐율 ≈ 건축면적/대지면적, 용적률 ≈ 용적률산정연면적/대지면적 (±1%p)
    r.면적검산 = '';
    if (r.대지면적 && r.건축면적 && r.건폐율 != null) {
      var bc = r.건축면적 / r.대지면적 * 100;
      r.면적검산 += Math.abs(bc - r.건폐율) <= 1 ? '건폐율 일치 ' : '건폐율 불일치 ';
    }
    if (r.대지면적 && (r.용적률산정연면적 || r.연면적) && r.용적률 != null) {
      var fr = (r.용적률산정연면적 || r.연면적) / r.대지면적 * 100;
      r.면적검산 += Math.abs(fr - r.용적률) <= 1 ? '용적률 일치' : '용적률 불일치';
    }
    if (/불일치/.test(r.면적검산) || !r.면적검산) r.확인필요.push('대지·건축·연면적(검산 ' + (r.면적검산 || '불가') + ')');
    // 주구조·주용도·층수 — 면적 다음 줄들에서 "…조", 용도, "지하 n층, 지상 n층"
    var k = t.search(/주\s*구조/), seg = k >= 0 ? t.slice(k, k + 400) : '';
    m = /\n\s*([^\n]{1,30}조)\s*\n/.exec(seg); if (m && !/주구조/.test(m[1])) r.주구조 = m[1].trim();
    m = /지하\s*[:：]?\s*(\d+)\s*층\s*,?\s*지상\s*[:：]?\s*(\d+)\s*층/.exec(t); if (m) r.층수 = '지하 ' + m[1] + '층 / 지상 ' + m[2] + '층';
    m = /층수\s*\n(?:[^\n]*\n){0,6}?[^\n]*m\s*[2²9'][^\n]*\n(?:[^\n]*m\s*[2²9'][^\n]*\n)?[^\n]*조[^\n]*\n\s*([^\n]{2,30})\n/.exec(seg + '\n');
    if (m && !/지하|지상|층/.test(m[1])) r.주용도 = m[1].trim();
    // 인허가 시기 — 허가일 ≤ 착공일 ≤ 사용승인일 (날짜가 섞여 나와도 크기순)
    // [2026.10.18 3차 L] 인허가 칸은 그 칸 끝(건축물 인증·구조 현황)까지 본다 — 260자로 끊어 고객W 평촌IPARK 사용승인일 2003.3.4를 놓치고 착공일 2001.2.9를 사용승인일로 냈다.
    //  날짜가 셋 다 있으면 크기순(허가 ≤ 착공 ≤ 사용승인). 빈 칸이 있어 둘 이하면 각 날짜를 바로 앞 이름표(허가일·착공일·사용승인일)에 붙인다
    //  — 예전엔 둘 중 늦은 것을 사용승인일로만 봐서, 칸을 덜 읽으면 허가일이 사용승인일이 됐다(고객A 회기동: 1986.7.23 허가 / 1986.12.23 사용승인).
    var hs = t.search(/인허가\s*시기|허가일/), hb = hs >= 0 ? t.slice(hs, hs + 900) : '';
    var he = hb.search(/건축물\s*인증|건축물\s*구조\s*현황|건축물\s*관리\s*현황|변동\s*사항/); if (he > 0) hb = hb.slice(0, he);
    var hdo = ldDates_(hb), hd = hdo.map(function (x) { return x.d; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).sort();
    if (hd.length >= 3) { r.허가일 = hd[0]; r.착공일 = hd[1]; r.사용승인일 = hd[hd.length - 1]; }
    else if (hd.length) {
      var labs = [], lre0 = /(사용\s*승인\s*일|착공\s*일|허가\s*일)/g, lm0; while ((lm0 = lre0.exec(hb))) labs.push({ at: lm0.index, k: /사용/.test(lm0[1]) ? '사용승인일' : /착공/.test(lm0[1]) ? '착공일' : '허가일' });
      var got = {}, allLab = true;
      hdo.forEach(function (x) { var pl = labs.filter(function (l) { return l.at < x.at; }).pop(); if (pl && !got[pl.k]) got[pl.k] = x.d; else allLab = false; });
      var ord = [got.허가일, got.착공일, got.사용승인일].filter(Boolean), inOrder = ord.every(function (d, i) { return !i || ord[i - 1] <= d; });
      if (allLab && inOrder && (got.사용승인일 || got.허가일 || got.착공일)) { if (got.허가일) r.허가일 = got.허가일; if (got.착공일) r.착공일 = got.착공일; if (got.사용승인일) r.사용승인일 = got.사용승인일; if (!got.사용승인일) r.확인필요.push('사용승인일을 읽지 못함'); }
      else { r.사용승인일 = hd[hd.length - 1]; r.확인필요.push('허가·착공·사용승인일 일부만 읽음'); }
    }
    // [2026.10.18 3차 L] 총괄표제부의 "건축물 현황"은 층별이 아니라 동별(단지 안 각 동의 명칭·용도·연면적) — 층별로 읽으면 짝이 늘 깨지고,
    //  아파트 동과 상가동이 섞여 단지 전체에 근거 없는 '겸용주택' 경고가 붙었다(고객G 초원아파트). 동별로 읽어 동 연면적 합 = 연면적일 때만 확정한다.
    if (isChong) {
      var dg = ldDongs_(t, r.연면적);
      r.동별 = dg.rows; r.용도목록 = dg.uses; r.층별 = [];
      if (dg.ok) r.동별검산 = '동별 연면적 합계 = 연면적(' + r.연면적 + '㎡)';
      else if (dg.rows.length || dg.areas) r.확인필요.push('동별 현황(동·연면적 짝 확정 못함 — 원문 확인)');
      return ldFinishBuilding_(t, r);
    }
    // 층별현황 — "건축물 현황" 칸: 층(지1층·1층·옥탑) 목록, 용도 목록, 면적 목록을 각각 순서대로 짝짓고, 합계를 연면적과 비교
    var fl = ldFloors_(t);
    r.용도목록 = fl.용도목록 || [];
    var sumMain = 0;
    fl.forEach(function (f) { if (!/연면적\s*제외/.test(f.용도)) sumMain += f.면적 || 0; });
    var ok = !fl.짝확인필요 && fl.length && r.연면적 && Math.abs(sumMain - r.연면적) <= 0.5;
    if (ok) { r.층별 = fl; r.층별검산 = '층별 면적 합계 = 연면적(' + r.연면적 + '㎡)'; }
    else {
      // 층·용도·면적 짝이 확정되지 않으면 층별 표는 내지 않는다(틀린 층별 면적이 겸용주택 판단에 쓰이지 않게)
      r.층별 = [];
      if (fl.length || (fl.면적목록 || []).length) r.확인필요.push('층별현황(층·용도·면적 짝 확정 못함 — 원문 확인)');
    }
    // 주택 포함 여부(겸용주택 판단의 출발점) — 층별 용도·주용도에 주택 계열이 있는가
    var resUse = r.용도목록.concat([r.주용도 || '']).filter(function (u) { return /주택|아파트|다가구|다세대|연립|단독|공동주택|기숙사/.test(u); });
    var nonUse = r.용도목록.filter(function (u) { return u && !/주택|아파트|다가구|다세대|연립|단독|공동주택|기숙사|계단실|연면적\s*제외|기계실|화장실/.test(u); });
    r.주택포함 = resUse.length ? '있음' : (r.용도목록.length ? '없음' : '');
    if (resUse.length && nonUse.length) {
      var res = 0, non = 0;
      if (ok) fl.forEach(function (f) { if (/연면적\s*제외/.test(f.용도)) return; if (/주택|아파트|다가구|다세대|연립|단독|공동주택|기숙사/.test(f.용도)) res += f.면적 || 0; else non += f.면적 || 0; });
      if (ok) { r.주택면적 = Math.round(res * 100) / 100; r.비주택면적 = Math.round(non * 100) / 100; }
      r.경고.push('주택과 다른 용도가 섞인 건물(겸용주택)' + (ok ? ' — 주택 ' + r.주택면적 + '㎡ / 그 외 ' + r.비주택면적 + '㎡' : ' — 층별 면적은 원문으로 나눌 것') + ': 주택 면적이 더 크면 전부 주택, 아니면 주택 부분만 주택(고가주택은 전체 주택으로 봄 — 2022년 이후 양도분 확인)');
    }
  } else {
    // 전유부 — 호명칭, 전유부분(층·구조·용도·면적), 공용부분 면적 합계, 공동주택가격
    m = /호\s*명칭\s*\n(?:[^\n]*\n){0,3}?\s*([A-Za-z가-힣0-9-]*\d+\s*호)\s*\n/.exec(t);
    // [2026.10.18 3차 L] 이름표 없이 찾는 대체 규칙은 설계자·공사감리자·시공자 칸의 면허(등록)번호("제2876호")를 호수로 잡지 않게 — 바로 앞 글에 그 칸 이름이 있으면 건너뛴다
    if (!m) { var hre = /\n\s*(제?\s*\d+\s*동\s*)?(제?\s*\d{2,5}\s*호)\s*(?=\n)/g, hm; while ((hm = hre.exec(t))) { if (/설계자|감리자|시공자|면허|등록\s*번호|건축사|현장\s*관리인/.test(t.slice(Math.max(0, hm.index - 120), hm.index))) continue; m = hm; break; } }
    if (m) r.호명칭 = (m[2] ? (m[1] || '') + m[2] : m[1]).replace(/\s+/g, '');
    // [2026.10.18 정밀분석 07·11] 호명칭 칸에 "호" 글자 없이 "302"·"401"·"B01"·"B139"만 적힌 대장(정부24 전유부 대부분) — 이름표 뒤 3줄 안의 그 값
    if (!r.호명칭) { m = /호\s*명칭\s*\n(?:[^\n]*\n){0,3}?\s*([A-Z]?\d{1,4})\s*\n/.exec(t); if (m) r.호명칭 = m[1] + '호'; }
    m = /명칭\s*\n(?:[^\n]*\n){0,2}?\s*([^\n]{0,30}?)(\d{1,4})\s*동\s*\n/.exec(t); if (m) { r.동 = m[2]; if (m[1].trim() && !/호\s*명칭|도로명/.test(m[1])) r.명칭 = m[1].trim(); }
    var jb = ldAfter_(t, /전\s*유\s*부\s*분/, 900).split(/공\s*용\s*부\s*분/)[0];
    // [2026.10.18 3차 L] 구조 칸이 "…조"로 안 끝나는 대장("철근콘크리트/경사지")도 받고, 전유부분 칸 값이 이름표보다 먼저 나온 글자인식(고객G 초원상가 303호: "3층 ⏎ 철근콘크리트/경사지 ⏎ 생활시설")은
    //  첫 공용부분 이름표 앞 전체에서 한 번 더 찾는다 — 못 찾으면 대체 낱말 찾기가 명칭 "초원아파트 상가동"의 '아파트'를 전유용도로 잡아 상가를 주택으로 볼 뻔했다.
    var jre = /\n\s*(\d{1,3}층|지\d층)\s*\n\s*([^\n]*(?:조|콘크리트|철골|벽돌|블[럭록])[^\n]*)\s*\n\s*([^\n]{2,30})\s*\n/;
    var jm = jre.exec(jb), c0 = t.search(/공\s*용\s*부\s*분/);
    if (!jm && c0 > 0) jm = jre.exec(t.slice(0, c0));
    if (jm) { r.전유층 = jm[1]; r.전유구조 = jm[2].trim(); r.전유용도 = /이하\s*여백|^-/.test(jm[3]) ? '' : jm[3].trim(); }
    // 대체 낱말 찾기는 따로 떨어진 낱말만(단지 명칭 "○○아파트 상가동"·"공동주택(아파트) 가격" 제목의 '아파트'는 용도가 아님)
    if (!r.전유용도) { var um = /(?:^|[\s\n])(아파트|오피스텔|다세대주택|연립주택|주택|근린생활시설|소매점|사무소|업무시설|점포|창고)(?=[\s\n]|$)/.exec(jb); if (um) { r.전유용도 = um[1]; } }
    var ja = jb.match(/\n\s*(\d{1,4}\.\d{1,4})\s*\n/);
    if (ja) r.전유면적 = ldNum_(ja[1]);
    // [2026.10.18 3차 L] 공용부분은 쪽마다 따로 있다(1쪽 표 + 2쪽 "공용부분" 표) — 이름표마다 그 쪽 끝(발급일·변동사항·다음 쪽 머리)까지 모아 합산.
    //  예전엔 첫 이름표 뒤 '발급일'에서 끊어 2쪽을 버렸다(고객W 1421호 25.17 → 42.98㎡, 고객G 303호 32.319 → 38.359㎡).
    //  글자인식이 "-이하여백-"·"이 등(초)본은…" 문구를 표 값 사이에 끼워 넣기도 해서(래미안슈르 1쪽) 그 문구에서는 끊지 않는다.
    var cs = [], cre2 = /공\s*용\s*부\s*분/g, cm2, cEnd = -1;
    while ((cm2 = cre2.exec(t))) {
      if (cm2.index < cEnd) continue;
      var cb = t.slice(cm2.index, cm2.index + 1500), ccut = cb.search(/발급\s*일|변동\s*사항|변동\s*일|변동\s*내용|쪽\s*중\s*제|문서\s*확인\s*번호|그\s*밖의\s*기재/);
      if (ccut > 0) cb = cb.slice(0, ccut);
      cEnd = cm2.index + cb.length;
      (cb.match(/\n\s*(\d{1,4}\.\d{1,4})\s*(?=\n)/g) || []).forEach(function (x) { cs.push(ldNum_(x)); });
    }
    if (cs.length) r.공용면적 = Math.round(cs.reduce(function (a, b) { return a + b; }, 0) * 10000) / 10000;
    if (!r.전유면적) r.확인필요.push('전유면적');
    // 공동주택가격 — "기준일 / 가격" 줄(날짜 + 금액)
    r.공동주택가격 = [];
    // 기준일 목록과 가격 목록을 따로 모아 순서대로 짝짓는다(날짜·금액이 다른 줄로 흩어져 한 칸씩 밀리는 일을 막기 위해). 개수가 다르면 ⚠
    var pbase = t.search(/공동\s*주택\s*\(?\s*아파트\s*\)?\s*가격|공동주택가격/);
    if (pbase >= 0) {
      // [2026.10.18 3차 L] 변동일·변동내용 칸에서도 끊는다 — 공동주택가격이 없는 대장(고객W 오피스텔)에서 변동사항 날짜 "2003.4.4"·"(2003.03.31)"를 기준일로 세어 "기준일 2개·가격 0개" 거짓 경고가 났다
      var ps = t.slice(pbase).split(/부동산\s*가격공시에\s*관한|이하\s*여백\s*-?\s*$|변동\s*사항|변동\s*일|변동\s*내용/)[0];
      var pdl = [], pvl = [], pm, pdr = /((?:19|20)\d{2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?/g;
      while ((pm = pdr.exec(ps))) pdl.push(ldYmd_(pm[1], pm[2], pm[3]));
      var pvr = /(\d{1,3}(?:,\d{3}){2,})/g; while ((pm = pvr.exec(ps))) pvl.push(ldNum_(pm[1]));
      var pbad = pdl.length !== pvl.length;
      for (var pi = 0; pi < Math.min(pdl.length, pvl.length); pi++) r.공동주택가격.push({ 기준일: pdl[pi], 가격: pvl[pi], 확인필요: pbad });
      if (pbad && (pdl.length || pvl.length)) r.확인필요.push('공동주택가격 기준일 ' + pdl.length + '개·가격 ' + pvl.length + '개로 짝이 맞지 않음 — 원문 확인');
    }
  }
  return ldFinishBuilding_(t, r);
}

// 건축물대장 공통 마무리 — 소유자·변동사항·소재지 한 줄
function ldFinishBuilding_(t, r) {
  // 소유자현황 — 변동일 + 변동원인(소유권이전·보존 등), 지분
  r.소유자 = ldOwners_(t);
  // 변동사항 — 날짜로 시작하는 기록. 용도변경·증축·대수선·위반·멸실은 강조
  r.변동 = ldChanges_(t);
  r.변동.forEach(function (c) { if (/위반/.test(c.내용) && !r.위반건축물) { r.위반건축물 = true; r.경고.push('⚠ 변동사항에 위반건축물 관련 기록 — 원문 확인'); } });
  if (r.변동.some(function (c) { return /증축/.test(c.내용); })) r.경고.push('증축 기록이 있음 — 증축 부분 취득시기·면적을 따로 볼 것');
  if (r.변동.some(function (c) { return /용도\s*변경/.test(c.내용); })) r.경고.push('용도변경 기록이 있음 — 양도 당시 용도(주택 여부) 확인');
  // [2026.10.18 정밀분석 07] 소재지 한 줄(대지위치 + 지번 + 동·호) — trcLocAlt_·자산 목록이 r.소재지를 읽는데 이 키가 없어 대장으로 동·호를 보충하는 길이 늘 빈손이었다
  if (r.대지위치 && r.지번) r.소재지 = [r.대지위치, r.지번, r.동 ? r.동 + '동' : '', r.호명칭 || ''].filter(Boolean).join(' ');
  return r;
}

function ldFloors_(t) {
  var out = [], floors = [], uses = [], areas = [];
  // 층별현황은 갑 쪽과 을(건축물현황) 쪽에 나뉘어 이어진다 — "건축물 현황" 칸마다 이하여백까지 모은다(같은 칸이 두 번 잡히면 한 번만)
  var re = /건축물\s*현황/g, mm, blocks = [], lastEnd = -1;
  while ((mm = re.exec(t))) {
    if (mm.index < lastEnd) continue;
    // [2026.10.18 3차 L] 칸 끝은 그 쪽 끝(발급일·문서확인번호·변동사항·다음 서식 머리)으로 — 글자인식이 "-이하여백"·"이 등(초)본은…" 문구를 표 값 사이에 끼워 넣어
    //  거기서 끊으면 마지막 층 면적을 잃었다(고객B 사당동 000-00 2층 73.49 — 층 7개·면적 6개로 짝이 깨짐).
    var b = t.slice(mm.index, mm.index + 2500), cut = b.slice(10).search(/발급\s*일|문서\s*확인\s*번호|변동\s*사항|변동\s*내용|쪽\s*중\s*제|건축물대장의\s*기재/);
    if (cut >= 0) cut += 10;
    b = cut > 0 ? b.slice(0, cut) : b;
    lastEnd = mm.index + b.length;
    blocks.push(b);
  }
  var lines = blocks.join('\n').split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return x; });
  lines.forEach(function (L) {
    var fm0;
    if (/^(지\d+층|\d{1,3}층|옥탑\d?층?|지하\d+층|옥탑|지층)$/.test(L)) floors.push(L);
    // [2026.10.18 3차 L] 층과 구조가 한 줄로 붙은 것("3층 철근콘크리트조,세멘벽돌조" — 고객A 회기동)도 층으로, 천 단위 쉼표 면적("2,743.83")도 면적으로
    else if ((fm0 = /^(지\d+층|\d{1,3}층|지하\d+층|지층)\s+\S*(?:조|콘크리트|철골|벽돌|블[럭록])/.exec(L))) floors.push(fm0[1]);
    else if (/^\d{1,3}(?:,\d{3})+\.\d{1,4}$/.test(L)) areas.push(ldNum_(L));
    else if (/^\d{1,5}(?:\.\d{1,4})?$/.test(L) && L.indexOf('.') !== -1) areas.push(ldNum_(L));
    else if (/(시설|주택|사무소|점포|창고|주차장|계단실|기계실|음식점|소매점|공장|교회|학원|의원|다가구|다세대|아파트|근린|업무|숙박|판매|위락|연면적제외|화장실|기숙사)/.test(L) && !/구분|용도|층별|구조|면적/.test(L.replace(/\(\s*연\s*면\s*적\s*제\s*외\s*\)/g, ''))) { // [3차 L] "계단실(연면적제외)"의 '면적'은 이름표가 아님(고객B 139-43 옥탑)
      // 한 줄에 용도 여러 개가 붙어 나오기도 함("제2종근린생활시설(사무소) 계단실(연면적제외)")
      var parts = L.match(/[^\s]*?(?:시설|주택|사무소|점포|창고|주차장|계단실|기계실|음식점|소매점|공장|교회|학원|의원|아파트|업무|화장실|기숙사)(?:\([^)]*\))?/g) || [L];
      parts.forEach(function (p) { uses.push(p); });
    }
  });
  var n = Math.min(floors.length, areas.length);
  for (var i = 0; i < n; i++) out.push({ 층: floors[i], 용도: uses[i] || '', 면적: areas[i] });
  if (floors.length !== areas.length || uses.length !== floors.length) out.짝확인필요 = true;
  // [2026.10.18 3차 L] 층별 표는 아래층부터 차례로 적힌다(지하 깊은 층 → 지상 → 옥탑). 글자인식 순서가 이 차례가 아니면(두 단 표가 섞여 "지3·지2·지1·4층·5층·6층·1층…") 짝을 확정하지 않는다
  //  — 면적 합 = 연면적 검산은 순서를 못 가리므로(합은 같다) 순서를 따로 본다.
  var lv = function (f) { var q; if (/^옥탑/.test(f)) return 1000; if ((q = /^지(?:하)?(\d+)층?$/.exec(f))) return -Number(q[1]); if (f === '지층') return -1; q = /^(\d+)층$/.exec(f); return q ? Number(q[1]) : null; };
  for (var fi = 1; fi < floors.length; fi++) { var la = lv(floors[fi - 1]), lb = lv(floors[fi]); if (la != null && lb != null && lb < la) { out.짝확인필요 = true; break; } }
  out.용도목록 = uses.filter(function (u, k) { return uses.indexOf(u) === k; });
  out.면적목록 = areas;
  return out;
}

// [2026.10.18 3차 L] 총괄표제부 동별 현황 — "구분(주1·주2…) ⏎ 동 명칭" 순서의 동 목록과 동 연면적 목록을 각각 모아 순서대로 짝짓고,
//  동 연면적 합 = 총괄 연면적일 때만 확정한다. 글자인식이 소수점을 쉼표로 읽은 면적("10,700,532"·"9,439,53")은
//  마지막 묶음이 1~2자리이거나, 그대로 읽으면 단지 전체 연면적보다 커서 한 동의 면적일 수 없을 때만 마지막 쉼표를 소수점으로 본다.
function ldDongs_(t, total) {
  var re = /건축물\s*현황/g, mm, blocks = [], lastEnd = -1;
  while ((mm = re.exec(t))) {
    if (mm.index < lastEnd) continue;
    var b = t.slice(mm.index, mm.index + 3000), cut = b.search(/이하\s*여백|이\s*등\s*\(초\)\s*본|발급\s*일|그\s*밖의\s*기재/);
    b = cut > 0 ? b.slice(0, cut) : b;
    lastEnd = mm.index + b.length; blocks.push(b);
  }
  var lines = blocks.join('\n').split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return x; });
  var norm = function (s) {
    s = s.replace(/^\|/, '');
    if (s.indexOf('.') !== -1) { var p = s.split('.'); return ldNum_(p.slice(0, -1).join('').replace(/,/g, '') + '.' + p[p.length - 1].replace(/,/g, '')); }
    var g = s.split(','), last = g[g.length - 1], whole = ldNum_(s);
    if (g.length > 1 && (last.length < 3 || (total && whole > total))) return ldNum_(g.slice(0, -1).join('') + '.' + last);
    return whole;
  };
  var USE = /(아파트|연립주택|다세대주택|단독주택|다가구주택|공동주택|근린생활시설|업무시설|판매시설|오피스텔|숙박시설|노유자시설|교육연구시설|운동시설|창고시설|주차장|공장|종교시설|의료시설|기숙사)/;
  var names = [], areas = [], uses = [];
  lines.forEach(function (L, i) {
    if (/^(주|부)\S{0,2}$/.test(L) && lines[i + 1] && /(?:\d{1,4}|[가-힣]{1,4})\s*동$/.test(lines[i + 1]) && !/현황|명칭/.test(lines[i + 1])) names.push(lines[i + 1]);
    var am = /^\|?\s*(\d{1,3}(?:[,.]\d{1,3})+)(?:\s+(?:19|20)\d{2}\s*[.,]\s*\d{1,2}\s*[.,]\s*\d{1,2}\s*[.,]?)?\s*$/.exec(L);
    if (am) {
      areas.push(norm(am[1]));
      var u = '';
      for (var k = i - 1; k >= Math.max(0, i - 4); k--) { var uq = USE.exec(lines[k]); if (uq && !/도로명|[로길]\s*\d/.test(lines[k])) { u = lines[k].replace(/^\|/, '').replace(/^(근린생활시설),\s*제\s*(\d)\s*종$/, '제$2종$1'); break; } }
      uses.push(u);
    }
  });
  var sum = areas.reduce(function (a, b) { return a + (b || 0); }, 0);
  var ok = !!(names.length && names.length === areas.length && total && Math.abs(sum - total) <= 1);
  var rows = ok ? names.map(function (n, i) { return { 동: n, 용도: uses[i] || '', 연면적: Math.round(areas[i] * 1000) / 1000 }; }) : [];
  return { rows: rows, uses: uses.filter(function (u, k) { return u && uses.indexOf(u) === k; }), ok: ok, areas: areas.length };
}

function ldOwners_(t) {
  // 소유자현황 행은 OCR에서 "변동일 … 주민번호 … 주소 … 지분 … 변동원인" 순으로 흩어진다 — 변동원인 낱말을 기준으로
  // 앞쪽 250자 안의 가장 가까운 날짜와 지분(1/3 등)을 붙인다
  // [2026.10.18 정밀분석 07·11] 소유자 이름도 함께 — 이름을 안 읽어 피상속인 명의 아파트(고객B: 래미안슈르 000동 000호 고객B 피상속인 1/3)를 재산으로 못 올렸고,
  //  양도 사건에선 남의 호실(고객N: 상암 000-00 11개 호 중 8개가 가족·타인 소유)을 가리지 못했다. 앞 줄과 겹치지 않게 앞 소유자 줄 끝부터만 본다.
  var out = [], re = /(소유권\s*이전|소유권\s*보존|소유자\s*등록|등기명의인\s*표시\s*변경|소유권\s*경정|소유권\s*일부\s*이전|공유자\s*지분\s*이전)/g, m, prevEnd = 0;
  while ((m = re.exec(t))) {
    var back = t.slice(Math.max(prevEnd, m.index - 250), m.index), ds = ldDates_(back), sh = back.match(/(?:^|\n)\s*(\d{1,3}\s*\/\s*\d{1,4})\s*(?=\n)/g);
    prevEnd = re.lastIndex;
    if (!ds.length) continue;
    var on = ldOwnerName_(back);
    out.push({ 변동일: ds[ds.length - 1].d, 원인: m[1].replace(/\s+/g, ''), 지분: sh ? sh[sh.length - 1].replace(/\s/g, '') : '', 이름: on.이름, 외: on.외 });
  }
  // 변동원인 칸 글자가 빠진 대장(고객B 사당동 000-00 일반대장: "(부동산등기용등록번호) 고객B 피상속인 ⏎ 변동일 변동원인 ⏎ 1998.10.21.") — 이름표 뒤 이름과 바로 뒤 날짜로
  if (!out.length) {
    var re2 = /\(\s*부동산\s*등기용\s*등록번호\s*\)\s*([가-힣]{2,5})(?:\s*외\s*(\d{1,3})\s*인)?/g;
    while ((m = re2.exec(t))) {
      if (LD_NAME_STOP_.test(m[1])) continue;
      var fw = t.slice(re2.lastIndex, re2.lastIndex + 120), fd = ldDates_(fw), fsh = fw.match(/(?:^|\n)\s*(\d{1,3}\s*\/\s*\d{1,4})\s*(?=\n)/);
      out.push({ 변동일: fd.length ? fd[0].d : '', 원인: '', 지분: fsh ? fsh[1].replace(/\s/g, '') : '', 이름: m[1], 외: m[2] ? Number(m[2]) : 0, 확인필요: '변동원인 칸을 읽지 못함' });
    }
  }
  var seen = {};
  return out.filter(function (x) { var k = x.변동일 + x.원인 + x.지분 + x.이름; if (seen[k]) return false; seen[k] = 1; return true; });
}

function ldOwnerName_(seg) {
  var s = String(seg || ''), m, best = null;
  // [2026.10.18 3차 L] 성명과 주소 사이에 변동일자 줄이 끼는 글자인식("고객G ⏎ 2009.8.31. ⏎ 경기도 안양시 …" — 고객G 초원상가 303호)도 받는다
  var re = /(?:^|\n|\))\s*(?:\(\s*부동산\s*등기용\s*등록번호\s*\)\s*)?((?:주식회사\s*|\(주\)\s*|㈜\s*)?[가-힣]{2,5})(?:\s*외\s*(\d{1,3})\s*인)?\s*\n\s*(?:(?:19|20)\d{2}\s*\.\s*\d{1,2}\s*\.\s*\d{1,2}\s*\.?\s*\n\s*)?(?=(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|전북특별|경상|경북|경남|제주)[가-힣]*\s)/g;
  while ((m = re.exec(s))) { var nmx = m[1].replace(/\s+/g, ''); if (!LD_NAME_STOP_.test(nmx) && !/(시|도|군|구|동|읍|면|리|로|길)$/.test(nmx) || /^(주식회사|\(주\)|㈜)/.test(nmx)) best = { 이름: nmx, 외: m[2] ? Number(m[2]) : 0 }; }
  if (!best) { m = /\(\s*부동산\s*등기용\s*등록번호\s*\)\s*([가-힣]{2,5})(?:\s*외\s*(\d{1,3})\s*인)?/.exec(s); if (m && !LD_NAME_STOP_.test(m[1])) best = { 이름: m[1], 외: m[2] ? Number(m[2]) : 0 }; }
  return best || { 이름: '', 외: 0 };
}

function ldChanges_(t) {
  var s = t.search(/변동\s*내용\s*및\s*원인/), out = [];
  if (s < 0) return out;
  // [2026.10.18 3차 L] 변동사항은 갑 쪽 끝과 별도 "(을) 변동사항" 쪽에 나뉘어 있다 — 첫 칸 뒤 각주("※※ 표시 항목은…")에서 끊어 을 쪽 변동(고객G 총괄표제부 2011.11.18 담장 철거·2021.1.22 용도변경)을 버렸다.
  //  "변동내용 및 원인" 칸마다 각주·쪽 끝까지 모으고, 글자인식이 점을 쉼표로 읽은 날짜("2021,1,22,")도 받는다. 같은 날짜·내용은 한 번만.
  var blks = [], bre = /변동\s*내용\s*및\s*원인/g, bm, bEnd = -1;
  while ((bm = bre.exec(t))) {
    if (bm.index < bEnd) continue;
    // 글자인식이 "변동일 ⏎ 2003.4.4 ⏎ 변동내용 및 원인 ⏎ 동안건교…"처럼 날짜를 이름표 앞에 둔 경우(고객W 전유부) — 바로 앞 "변동일" 이름표부터
    var bs = bm.index, pre = t.slice(Math.max(bEnd, bm.index - 60), bm.index), pk = pre.search(/변동\s*일(?![가-힣])[^\n]*\n\s*(?:19|20)\d{2}\s*[.,]\s*\d{1,2}\s*[.,]\s*\d{1,2}\s*[.,]?\s*\n\s*$/);
    if (pk >= 0) bs = bm.index - pre.length + pk;
    // 글자인식이 "이하여백"을 변동 기록 사이에 끼워 넣기도 해서(고객B 사당동 000-00) 거기서는 끊지 않는다 — 각주·다음 서식·쪽 끝에서만
    var blk = t.slice(bs).split(/※+\s*표시\s*항목|건축물대장의\s*기재\s*및\s*관리|문서\s*확인\s*번호|본\s*증명서는/)[0];
    bEnd = bs + blk.length; blks.push(blk);
  }
  var seen = {}, LBL = /^(변동\s*일|변동\s*사항|변동\s*내용|그\s*밖의\s*기재|이하\s*여백|-)/;
  blks.forEach(function (blk) {
    // 날짜 뒤 1~2글자 잡음 줄(도장 글자 "본" 등)은 건너뛴다(고객G 총괄표제부 "2021,1,22, ⏎ 본 ⏎ 주택과-2849…")
    var re = /((?:19|20)\d{2})\s*[.,]\s*(\d{1,2})\s*[.,]\s*(\d{1,2})\s*[.,]?\s+(?:[^\n]{1,2}\s*\n\s*)?([^\n]{4,160})/g, m;
    while ((m = re.exec(blk))) {
      var txt = m[4].trim(), d = ldYmd_(m[1], m[2], m[3]);
      if (/^변동\s*내용\s*및\s*원인\s*$/.test(txt)) { var nl = /^\n\s*([^\n]{4,160})/.exec(blk.slice(re.lastIndex)); if (!nl) continue; txt = nl[1].trim(); }
      if (/^\d{4}\s*[.,]\s*\d/.test(txt) || LBL.test(txt) || seen[d + txt]) continue; seen[d + txt] = 1; out.push({ 일자: d, 내용: txt });
    }
    // 변동일 칸을 못 읽고 내용만 남은 줄("… 건축과-8722(2026.05.27.)호에 의거 불법증축으로 위반건축물 등재" — 고객G 총괄표제부) — 그 처분 문서 날짜로 적되
    //  변동일이 아니라 문서 날짜임을 밝힌다. 이미 다른 기록의 내용에 들어간 줄은 다시 세지 않는다.
    blk.split('\n').forEach(function (L) {
      var q = /\(\s*((?:19|20)\d{2})\s*[.,]\s*(\d{1,2})\s*[.,]\s*(\d{1,2})\s*[.,]?\s*\)\s*호\s*에\s*의\s*(?:거|함)\s*([^\n]{4,150})/.exec(L);
      if (!q) return;
      var line = L.trim();
      if (out.some(function (o) { return o.내용.indexOf(line.slice(0, 20)) !== -1 || line.indexOf(o.내용.slice(0, 20)) !== -1; })) return;
      if (/^(?:19|20)\d{2}\s*[.,]\s*\d{1,2}\s*[.,]\s*\d{1,2}/.test(line)) return; // 줄 머리에 변동일이 있는 줄은 위에서 다룸
      var dq = ldYmd_(q[1], q[2], q[3]); if (seen[dq + line]) return; seen[dq + line] = 1;
      out.push({ 일자: dq, 내용: line.replace(/^변동\s*내용\s*및\s*원인\s*/, '') + ' (변동일 칸을 못 읽어 처분 문서 날짜로 적음)' });
    });
  });
  return out.slice(0, 40);
}

function ldParseLand_(text) {
  var t = String(text || '');
  var r = { 종류: /임야\s*대장/.test(t) ? '임야대장' : '토지대장', 경고: [], 확인필요: [], 표시변동: [], 소유자: [], 공시지가: [] };
  var m = /토지\s*소재\s*([^\n]{4,50})/.exec(t);
  if (m) r.소재 = m[1].replace(/토지\s*대장|임야\s*대장/g, '').trim();
  m = /지번\s*\n?\s*(산?\s*\d{1,5}(?:-\d{1,5})?)/.exec(t);
  if (m) r.지번 = m[1].replace(/\s+/g, '');
  m = /고유\s*번호\s*\n?\s*([\d-]{15,25})/.exec(t);
  if (m) r.고유번호 = m[1];
  // 토지 표시: "(08)대", "*159*", "(20)분할되어 본번에 -21을 부함" + 날짜
  // 지목은 표시란에서 "(08)대  *159*"처럼 코드·지목·면적이 한 행 — OCR이 지목 글자를 틀려도("TH") 코드는 표준이라 코드로 읽는다
  var jm, rows = [], rowRe = /\((\d{2})\)\s*([가-힣A-Za-z]{0,5})\s*\n?\s*\*\s*([\d,]+(?:\.\d+)?)\s*\*/g;
  while ((jm = rowRe.exec(t))) {
    var code = Number(jm[1]), name = LD_JIMOK_CODE_[code] || '';
    rows.push({ 코드: jm[1], 지목: name || jm[2], 면적: ldNum_(jm[3]), 글자일치: !jm[2] || jm[2] === name, at: jm.index });
  }
  // 면적은 "*413*"처럼 별표로 감싸 있어 빠짐없이 잡힌다(행 순서 = 이력 순서). 지목은 코드 표기에서:
  // 사유 코드(20 분할·30 합병 등)는 뒤에 날짜가, 소유자 쪽 코드(03 소유권이전·04 주소변경)는 뒤에 그 낱말이 와서 구별된다.
  var areas = [], are = /\*\s*([\d,]+(?:\.\d+)?)\s*\*/g; while ((jm = are.exec(t))) areas.push({ v: ldNum_(jm[1]), at: jm.index });
  var jimoks = [], jre2 = /\((\d{2})\)\s*(?!\s*(?:19|20)\d{2})([가-힣A-Za-z]{0,6})/g;
  while ((jm = jre2.exec(t))) {
    var c2 = Number(jm[1]), w2 = jm[2] || '';
    if (!LD_JIMOK_CODE_[c2]) continue;
    if (/소유|주소|성명|등기|변경|이전|보존|등록|복구|정정|분할|합병/.test(w2)) continue;
    if (w2 && w2 !== LD_JIMOK_CODE_[c2] && w2.length > 2 && /[가-힣]/.test(w2)) continue; // 다른 낱말이면 지목 칸이 아님
    jimoks.push({ 코드: jm[1], 지목: LD_JIMOK_CODE_[c2], 글자일치: !w2 || w2 === LD_JIMOK_CODE_[c2], at: jm.index });
  }
  rows = jimoks;
  // 사유: "(51)1985년 10월 01일 ⏎ 행정관할구역변경", "(20)1993년 07월 07일 ⏎ 분할되어 본번에 -1 내지 -3을 부함"
  var reasons = [], rre = /\((\d{2})\)\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*\n?\s*([^\n(]{2,60})/g;
  // 사유 글이 OCR 순서 때문에 다른 칸 글("이하 여백")로 잡히면 코드로 사유를 적는다(이 표본들에서 확인한 코드만)
  var LD_REASON_CODE_ = { 20: '분할', 30: '합병', 40: '지목변경', 50: '행정구역명칭변경', 51: '행정관할구역변경' };
  while ((jm = rre.exec(t))) {
    var tx = jm[5].trim();
    if (/소유권|소유자|^\d/.test(tx)) continue;
    if (/이하\s*여백|변동\s*원\s*인|변동\s*일\s*자|성명|주\s*소/.test(tx) || tx.length < 3) tx = LD_REASON_CODE_[Number(jm[1])] ? LD_REASON_CODE_[Number(jm[1])] + '(코드로 추정)' : '사유 원문 확인';
    reasons.push({ 코드: jm[1], 일자: ldYmd_(jm[2], jm[3], jm[4]), 사유: tx, at: jm.index });
  }
  // 현재 지목·면적 = 표시란의 마지막 값(변동 이력은 위에서 아래로 쌓인다)
  if (jimoks.length) { r.지목 = jimoks[jimoks.length - 1].지목; if (jimoks.length > 1) r.지목이력 = jimoks.map(function (x) { return x.지목; }); }
  if (areas.length) { r.면적 = areas[areas.length - 1].v; if (areas.length > 1) r.면적이력 = areas.map(function (x) { return x.v; }); }
  reasons.forEach(function (x) { r.표시변동.push({ 일자: x.일자, 사유: x.사유 }); });
  if (rows.some(function (x) { return !x.글자일치; })) r.경고.push('지목 글자가 흐려 지목 코드로 읽음(원문 확인 권장)');
  if (r.지목이력 && r.지목이력.length > 1 && r.지목이력[0] !== r.지목) r.경고.push('지목이 바뀐 이력이 있음(' + r.지목이력.join(' → ') + ') — 양도 당시·취득 당시 지목 확인(비사업용토지·감면 판단)');
  if (r.면적이력 && r.면적이력.length > 1) r.경고.push('면적 변동 이력(' + r.면적이력.join(' → ') + '㎡) — 분할·합병 확인');
  // 소유자 변동 — "2019년 03월 12일 (03)소유권이전"
  var ore = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*\n?\s*\(\d{2}\)\s*(소유권\s*이전|소유권\s*보존|소유자\s*등록|주소\s*변경|성명\s*변경|등기명의인\s*표시\s*변경|소유권\s*일부\s*이전|공유자\s*지분\s*이전|소유자\s*복구)/g;
  // [2026.10.18 정밀분석 07_1] 이름·"외 n인"·지분도 — 날짜·원인만 담아 납세자 지분의 재취득일(고객N: 상암 000-00 623.39/744 2026-04-27)과
  //  남의 토지(현천동 000-00 고객N 관계인2 외 2인)를 가리지 못했다. 원인 뒤 글을 다음 날짜 전까지만 봐서 다른 줄 이름을 붙이지 않는다(못 찾으면 비움)
  while ((jm = ore.exec(t))) {
    var fwd = t.slice(ore.lastIndex, ore.lastIndex + 160), nx = fwd.search(/(?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일/); if (nx >= 0) fwd = fwd.slice(0, nx);
    var onm = null, oq, ore2 = /(?:^|\n)\s*([가-힣]{2,5})(?:\s*외\s*(\d{1,3})\s*인)?\s*(?=\n|$)/g;
    while ((oq = ore2.exec(fwd))) { if (!LD_NAME_STOP_.test(oq[1]) && !/(시|도|군|구|동|읍|면|리|로|길)$/.test(oq[1])) { onm = oq; break; } }
    var osh = /(?:^|\n)\s*(\d{1,6}(?:\.\d{1,4})?\s*\/\s*\d{1,6}(?:\.\d{1,4})?)\s*(?=\n|$)/.exec(fwd);
    r.소유자.push({ 변동일: ldYmd_(jm[1], jm[2], jm[3]), 원인: jm[4].replace(/\s+/g, ''), 이름: onm ? onm[1] : '', 외: onm && onm[2] ? Number(onm[2]) : 0, 지분: osh ? osh[1].replace(/\s+/g, '') : '' });
  }
  var sq = {}; r.소유자 = r.소유자.filter(function (x) { var k = x.변동일 + x.원인 + x.이름 + x.지분; if (sq[k]) return false; sq[k] = 1; return true; }).sort(function (a, b) { return a.변동일 < b.변동일 ? -1 : 1; });
  if (/공\s*유\s*지\s*연\s*명\s*부/.test(t) || r.소유자.some(function (x) { return x.외 || (x.지분 && !/^1\/1$/.test(x.지분)); })) r.공유 = true; // 화면표 "공유 토지" 줄이 이 값을 본다(예전엔 늘 비어 있었음)
  // 면적이 바뀐 횟수보다 분할·합병 기록이 적으면 토지 이동 기록 일부를 못 읽은 것
  if (r.면적이력) {
    var chg = 0; for (var ci = 1; ci < r.면적이력.length; ci++) if (r.면적이력[ci] !== r.면적이력[ci - 1]) chg++;
    var sp = r.표시변동.filter(function (x) { return /분할|합병|등록전환|면적/.test(x.사유); }).length;
    if (chg > sp) r.확인필요.push('토지 이동 기록 일부를 못 읽음(면적 변동 ' + chg + '회, 읽힌 분할·합병 ' + sp + '건 — 원문 사유란 확인)');
  }
  // 개별공시지가 — 쪽마다 "기준일 7개 줄 + 금액 7개 줄"(또는 한 줄에 날짜·금액). 쪽 안에서 날짜 목록과 금액 목록을 각각 모아
  // 순서대로 짝짓는다. 토지등급 칸의 "…일 수정" 날짜와 3자리 등급 숫자는 빼고, 날짜가 금액보다 많으면 앞쪽(등급 칸 잔여) 날짜를 버린다.
  // [2026.10.18 3차 L] 짝짓기를 다시 짰다 — 예전 규칙은 ① 쪽 끝 금액이 "토지대장에 의하여…" 꼬리글 뒤로 밀리면 버리고 ② 날짜가 금액보다 많으면 앞 날짜를 버려
  //  한 해씩 밀렸고(고객A 회기동 00-0: 2017=11,400,000 — 실제 2016), ③ 마지막 "수정" 뒤만 봐서 등급 칸이 공시지가 뒤에 찍힌 쪽은 기준일을 통째로 잃었고(2002~2008),
  //  ④ 날짜·금액이 한 줄씩 붙은 대장(고객B 사당동 000-00: "2020년 01월 01일 11,330,000")에서 3자리 토지등급(208·211…)을 금액으로 받았다.
  //  이제 (가) 날짜 바로 뒤에 금액이 붙은 줄이 둘 이상이면 그 짝을 그대로 쓰고, (나) 아니면 "수정"이 뒤따르는 날짜 묶음(등급 수정 연월일)을 빼고
  //  공시지가 이름표 앞 기준일 묶음과 그 뒤 금액을 순서대로 짝짓는다(꼬리글 뒤 금액은 개수가 모자랄 때만 채움, 앞 날짜 버리기 없음).
  //  (다) 글자인식은 표 칸을 몇 덩어리로 끊어 순서를 바꿔 내기도 한다(회기동 00-0 3쪽: 2016·2020·2021·2017·2018·2019·2022 순). 글자만으로는 칸 순서를 알 수 없으므로
  //  금액이 해마다 오르내리는 쪽은 짝을 확정하지 않고 ⚠ + "금액 오름차순으로 놓은 짝" 후보를 함께 낸다(공시지가가 실제로 내린 해도 있어 후보일 뿐 — 원문 확인).
  var pbase = t.search(/개별\s*공시\s*지가/), unsureP = 0, scrP = 0;
  if (pbase >= 0) {
    var pages = t.split(/문서확인번호/);
    pages.forEach(function (pg) {
      var b0 = pg.search(/개별\s*공시\s*지가/);
      if (b0 < 0) return;
      var S = pg.slice(b0).replace(/용도\s*지역\s*등/g, function (x) { return new Array(x.length + 1).join(' '); });
      var hasGrade = /수정|등\s*급/.test(S);
      var toks = [], tm, dre = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g;
      while ((tm = dre.exec(S))) toks.push({ k: 'd', at: tm.index, end: dre.lastIndex, v: ldYmd_(tm[1], tm[2], tm[3]) });
      // 날짜 자리를 같은 길이 공백으로 지운 글에서 금액을 찾는다(위치 유지). 토지등급(3자리 숫자)이 섞인 쪽은 1,000원 이상만 금액(임야 등 1,000원 미만은 등급 칸 없는 쪽에서만)
      var S2 = S.replace(dre, function (x) { return new Array(x.length + 1).join(' '); });
      var vre = hasGrade ? /(^|[\s|])(\d{1,3}(?:[,.]\d{3})+|\d{4,9})(?=[\s|]|$)/g : /(^|[\s|])(\d{1,3}(?:[,.]\d{3})+|\d{2,9})(?=[\s|]|$)/g;
      while ((tm = vre.exec(S2))) { var vs = tm.index + tm[1].length; toks.push({ k: 'v', at: vs, end: vs + tm[2].length, v: ldNum_(tm[2].replace(/\./g, ',')) }); }
      var fre = /수정/g; while ((tm = fre.exec(S))) toks.push({ k: 'f', at: tm.index, end: fre.lastIndex });
      var tre = /(?:토지|임야)\s*대장에\s*의하여/g; while ((tm = tre.exec(S))) toks.push({ k: 'tail', at: tm.index, end: tre.lastIndex });
      var lre = /개별\s*공시\s*지가\s*\(\s*원/g; while ((tm = lre.exec(S))) toks.push({ k: 'lab', at: tm.index, end: lre.lastIndex });
      toks.sort(function (a, b) { return a.at - b.at; });
      var gap = function (a, b) { return /^[\s|]*$/.test(S.slice(a.end, b.at)); };
      var pd = [], pv = [], bad = false, scr = false;
      // (가) 날짜 바로 뒤 금액
      var inl = [];
      toks.forEach(function (x, i) { var y = toks[i + 1]; if (x.k === 'd' && y && y.k === 'v' && gap(x, y)) inl.push([x.v, y.v]); });
      if (inl.length >= 2) { inl.forEach(function (p) { pd.push(p[0]); pv.push(p[1]); }); }
      else {
        // (나) 날짜 묶음 — 사이에 다른 글이 없는 연속 날짜. 바로 뒤가 "수정"이면 등급 수정 연월일 묶음이라 뺀다
        var runs = [], cur = null;
        toks.forEach(function (x, i) {
          if (x.k !== 'd') { if (cur) { cur.next = x; runs.push(cur); cur = null; } return; }
          if (cur && gap(toks[i - 1], x)) cur.ds.push(x); else { if (cur) runs.push(cur); cur = { ds: [x] }; }
        });
        if (cur) runs.push(cur);
        var pr = runs.filter(function (u) { return !(u.next && u.next.k === 'f') && !/^\s*수정/.test(S.slice(u.ds[u.ds.length - 1].end, u.ds[u.ds.length - 1].end + 8)); });
        var lab = toks.filter(function (x) { return x.k === 'lab'; })[0];
        if (lab) { var bef = pr.filter(function (u) { return u.ds[0].at < lab.at; }); if (bef.length) pr = [bef[bef.length - 1]]; }
        else if (pr.length > 1) pr = [pr[pr.length - 1]];
        if (pr.length) {
          var run = pr[0], from = run.ds[run.ds.length - 1].end;
          pd = run.ds.map(function (x) { return x.v; });
          var main = [], tail = [], afterTail = false;
          toks.forEach(function (x) { if (x.at < from) return; if (x.k === 'tail') afterTail = true; if (x.k === 'v') (afterTail ? tail : main).push(x.v); });
          pv = main.slice(0, pd.length);
          while (pv.length < pd.length && tail.length) pv.push(tail.shift());
          if (main.length > pd.length) bad = true;
        }
      }
      if (pd.length !== pv.length) bad = true;
      if (bad && (pd.length || pv.length)) unsureP++;
      // (다) 칸 순서 뒤바뀜 의심 — (가) 한 줄 짝은 제외(날짜와 금액이 붙어 있어 순서 문제가 없음)
      var n = Math.min(pd.length, pv.length), srt = null;
      if (!bad && inl.length < 2 && n >= 3) {
        var up = true, dn = true; for (var qi = 1; qi < n; qi++) { if (pv[qi] < pv[qi - 1]) up = false; if (pv[qi] > pv[qi - 1]) dn = false; }
        if (!up && !dn) { scr = true; scrP++; srt = pv.slice(0, n).sort(function (a, b) { return a - b; }); }
      }
      for (var q = 0; q < n; q++) { var row = { 기준일: pd[q], 단가: pv[q], 확인필요: bad || scr }; if (srt) row.후보단가 = srt[q]; r.공시지가.push(row); }
    });
    // 여러 쪽에 같은 기준일이 있으면 확정된 짝을 먼저
    var pq = {}; r.공시지가 = r.공시지가.slice().sort(function (a, b) { return (a.확인필요 ? 1 : 0) - (b.확인필요 ? 1 : 0); }).filter(function (x) { if (pq[x.기준일]) return false; pq[x.기준일] = 1; return true; }).sort(function (a, b) { return a.기준일 < b.기준일 ? -1 : 1; });
    if (unsureP) r.확인필요.push('개별공시지가 일부 쪽(' + unsureP + '쪽)에서 기준일·금액 개수가 달라 짝 확인 필요');
    if (scrP) r.확인필요.push('개별공시지가 ' + scrP + '쪽은 글자인식 순서대로 놓으면 금액이 해마다 오르내림 — 표의 칸 순서와 다르게 읽혔을 수 있어 짝을 확정하지 않음(금액 오름차순 짝을 후보로 함께 표시, 원문 확인)');
  }
  if (!r.지목) r.확인필요.push('지목');
  if (r.면적 == null) r.확인필요.push('면적');
  if (pbase >= 0 && !r.공시지가.length) r.확인필요.push('개별공시지가');
  return r;
}

function ldDetect_(text) {
  var t = String(text || '');
  if (/건축물\s*대장/.test(t) && /(대지\s*위치|건물\s*ID|전유\s*부분|건축물\s*현황)/.test(t)) return 'bldledger';
  if (/(토\s*지\s*대\s*장|임\s*야\s*대\s*장)/.test(t) && /(토지\s*소재|지목|토\s*지\s*표\s*시)/.test(t)) return 'landledger';
  return '';
}

// 건축물대장·토지대장 정리 결과 → 화면용 마크다운. 검산을 통과하지 못한 값은 ⚠로 드러낸다.
function ldToMarkdown_(type, r) {
  var esc = function (v) { return String(v == null ? '' : v).replace(/\|/g, '/'); };
  var m2 = function (v) { return v == null || v === '' ? '' : Number(v).toLocaleString('ko-KR') + '㎡'; };
  var won = function (v) { return v == null ? '' : Number(v).toLocaleString('ko-KR') + '원'; };
  var kv = function (rows) { return docKvTable_(rows, esc); };
  var out = [];
  if (type === 'bldledger') {
    var areaOk = /건폐율 일치/.test(r.면적검산 || '') && /용적률 일치/.test(r.면적검산 || '');
    var mark = areaOk ? '' : ' ⚠';
    out.push('### ' + r.종류 + (r.위반건축물 ? ' ⚠ 위반건축물' : ''));
    out.push(kv([
      ['대지위치', [r.대지위치, r.지번].filter(Boolean).join(' ')], ['도로명주소', r.도로명주소], ['호수/가구/세대', r.호가구세대],
      ['대지면적', r.대지면적 ? m2(r.대지면적) + mark : (r.대지면적 === 0 ? '기재 없음' : '')], ['건축면적', r.건축면적 != null ? m2(r.건축면적) + mark : ''],
      ['연면적', r.연면적 != null ? m2(r.연면적) + mark : ''], ['용적률 산정용 연면적', r.용적률산정연면적 != null ? m2(r.용적률산정연면적) + mark : ''],
      ['건폐율 / 용적률', r.건폐율 != null || r.용적률 != null ? (r.건폐율 || 0) + '% / ' + (r.용적률 || 0) + '%' : ''],
      ['면적 검산', r.면적검산 ? r.면적검산 + (areaOk ? ' ✓' : ' ⚠') : '검산 불가(대지면적 기재 없음 등) ⚠'],
      ['주구조', r.주구조], ['주용도', r.주용도], ['층수', r.층수], ['주택 포함', r.주택포함],
      ['허가일', r.허가일], ['착공일', r.착공일], ['사용승인일', r.사용승인일],
      ['호명칭', r.호명칭], ['전유부분', r.전유면적 != null ? [r.전유층, r.전유구조, r.전유용도, m2(r.전유면적)].filter(Boolean).join(' · ') : ''],
      ['공용부분 합계', r.공용면적 != null ? m2(r.공용면적) : '']
    ]));
    if (r.층별 && r.층별.length) {
      out.push('\n**층별현황** (' + (r.층별검산 || '') + ')\n\n| 층 | 용도 | 면적 |\n|---|---|---|');
      r.층별.forEach(function (f) { out.push('| ' + [f.층, f.용도, m2(f.면적)].map(esc).join(' | ') + ' |'); });
    } else if (r.동별 && r.동별.length) {
      out.push('\n**동별현황** (' + (r.동별검산 || '') + ')\n\n| 동 | 용도 | 연면적 |\n|---|---|---|');
      r.동별.forEach(function (f) { out.push('| ' + [f.동, f.용도, m2(f.연면적)].map(esc).join(' | ') + ' |'); });
    } else if (r.용도목록 && r.용도목록.length) out.push('\n' + (/총괄/.test(r.종류 || '') ? '동별' : '층별') + ' 용도(원문 순서, 면적 짝은 원문 확인): ' + r.용도목록.join(', '));
    if (r.공동주택가격 && r.공동주택가격.length) {
      out.push('\n**공동주택가격**\n\n| 기준일 | 가격 |\n|---|---|');
      r.공동주택가격.forEach(function (p) { out.push('| ' + p.기준일 + ' | ' + won(p.가격) + (p.확인필요 ? ' ⚠' : '') + ' |'); });
    }
    if (r.소유자 && r.소유자.length) out.push('\n소유자 변동(대장 기준): ' + r.소유자.map(function (x) { return (x.이름 ? x.이름 + (x.외 ? ' 외 ' + x.외 + '인' : '') + ' ' : '') + x.변동일 + ' ' + x.원인 + (x.지분 ? '(지분 ' + x.지분 + ')' : ''); }).join(', ') + ' — 소유권은 등기부가 우선');
    if (r.변동 && r.변동.length) {
      out.push('\n**변동사항**\n\n| 일자 | 내용 |\n|---|---|');
      r.변동.forEach(function (c) { out.push('| ' + c.일자 + ' | ' + esc(c.내용).slice(0, 120) + (/위반|증축|용도\s*변경|대수선|멸실|철거/.test(c.내용) ? ' ⚠' : '') + ' |'); });
    }
  } else if (type === 'landledger') {
    out.push('### ' + r.종류);
    out.push(kv([
      ['소재·지번', [r.소재, r.지번].filter(Boolean).join(' ')], ['고유번호', r.고유번호],
      ['지목(현재)', r.지목], ['면적(현재)', r.면적 != null ? m2(r.면적) : ''],
      ['지목 이력', r.지목이력 && r.지목이력.length > 1 ? r.지목이력.join(' → ') : ''],
      ['면적 이력', r.면적이력 && r.면적이력.length > 1 ? r.면적이력.map(function (v) { return Number(v).toLocaleString('ko-KR'); }).join(' → ') + '㎡' : ''],
      ['공유', r.공유 ? '공유 토지(지분 있음)' : '']
    ]));
    if (r.표시변동.length) {
      out.push('\n**토지 이동(분할·합병·지목변경 등)**\n\n| 일자 | 사유 |\n|---|---|');
      r.표시변동.forEach(function (x) { out.push('| ' + x.일자 + ' | ' + esc(x.사유) + ' |'); });
    }
    if (r.소유자.length) {
      out.push('\n**소유자 변동(대장 기준, 소유권은 등기부가 우선)**\n\n| 변동일 | 원인 | 소유자 | 지분 |\n|---|---|---|---|');
      r.소유자.forEach(function (x) { out.push('| ' + x.변동일 + ' | ' + x.원인 + ' | ' + esc((x.이름 || '') + (x.외 ? ' 외 ' + x.외 + '인' : '')) + ' | ' + esc(x.지분 || '') + ' |'); });
    }
    if (r.공시지가.length) {
      out.push('\n**개별공시지가(원/㎡)**' + (r.면적 ? ' — ×면적(' + m2(r.면적) + ') = 토지 기준시가' : '') + '\n\n| 기준일 | 원/㎡ | 토지 전체(현재 면적 기준) |\n|---|---|---|');
      r.공시지가.forEach(function (p) { out.push('| ' + p.기준일 + ' | ' + Number(p.단가).toLocaleString('ko-KR') + (p.확인필요 ? ' ⚠' : '') + (p.후보단가 != null && p.후보단가 !== p.단가 ? ' (후보: ' + Number(p.후보단가).toLocaleString('ko-KR') + ')' : '') + ' | ' + (r.면적 ? won(Math.round(p.단가 * r.면적)) : '') + ' |'); });
      if (r.면적이력 && r.면적이력.length > 1) out.push('\n⚠ 면적이 바뀐 토지 — 과거 연도 기준시가는 그 당시 면적으로 다시 계산할 것');
    }
  }
  var warn = (r.경고 || []).slice(), need = (r.확인필요 || []);
  if (need.length) warn.push('확인필요: ' + need.join(', '));
  if (warn.length) out.push('\n⚠ ' + warn.join(' / '));
  return out.join('\n');
}

// [2026.10.11 토큰0] 화면 캡처·붙여넣은 이미지 — 유료 AI에 이미지로 보내면 가장 비싸다(한 장 1~2천 토큰).
// 먼저 임시 파일로 만들어 무료 OCR → 서류 규칙 정리. 알아보는 서류면 화면이 ⚡ 표로 보여 주고 이미지를 유료 전송에서 뺀다.
// 임시 파일은 읽자마자 휴지통으로(사건 폴더에 남기지 않음). 알아보지 못하면 type ''(이미지는 그대로 첨부된 채).
function docParseImage_(body) {
  var b64 = String(body && body.base64 || ''), mime = String(body && body.mimeType || 'image/png');
  if (!b64 || !/^image\//.test(mime)) return { ok: true, type: '' };
  if (b64.length > 11000000) return { ok: true, type: '', note: '이미지가 커서 정리 생략' };
  var f = null;
  try {
    f = DriveApp.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, '_nx_capture_ocr_' + Date.now() + '.' + (mime.split('/')[1] || 'png')));
    var text = docOcrRetry_(f.getId());
    var p = null;
    try { p = docParseText_(text); } catch (e) { p = null; }
    if (!p || !p.type) return { ok: true, type: '' };
    return { ok: true, type: p.type, label: p.label, md: '**' + String(body.title || '화면 캡처').slice(0, 80) + '** (이미지 → 무료 글자인식 · 규칙 정리)\n\n' + p.md };
  } finally {
    try { if (f) f.setTrashed(true); } catch (e) { /* 정리 실패는 무시 */ }
  }
}

// [2026.10.11 토큰0] NX 커넥터로 가져온 화면 글자(홈택스·정부24·등기소·공시가격 화면 등)를 같은 규칙으로 정리.
// 화면 글자는 HTML 그대로라 OCR 오인식이 없다. 확장프로그램이 덧붙인 "=== 구조 정리(표·항목) ===" 부분은 규칙 판별을
// 흐리게 할 수 있어 떼어 낸 본문으로 먼저 보고, 못 알아보면 전체로 한 번 더 본다. 알아보지 못하면 type ''(→ 화면은 예전처럼 입력창에 넣음).
function docParseCapturedText_(body) {
  var text = String(body && body.text || '');
  if (text.replace(/\s/g, '').length < 30) return { ok: true, type: '' };
  if (text.length > 200000) text = text.slice(0, 200000);
  var main = text.split(/\n=== 구조 정리\(표·항목\) ===\n/)[0];
  var p = null;
  try { p = docParseText_(main); } catch (e) { p = null; }
  if (!p || !p.type) { try { p = docParseText_(text); } catch (e) { p = null; } }
  if (!p || !p.type) return { ok: true, type: '' };
  var title = String(body.title || '화면 캡처').slice(0, 80);
  return { ok: true, type: p.type, label: p.label, md: '**' + title + '** (화면 글자 · 규칙 정리)\n\n' + p.md };
}

// =========================================================
// [2026.10.14] 증여계약서 자동 정리(토큰 0) — 증여자·수증자, 재산 종류(현금·부동산·주식), 금액(숫자 ↔ 한글 금액 검산),
// 증여시기·계약일, 증여방법(계좌이체 등), 부담부(채무인수) 문구, 서명·날인. 손글씨 칸은 글자인식이 틀릴 수 있어 검산이 맞을 때만 확정값.
// =========================================================
function docKrAmount_(s) {
  s = String(s || '').replace(/[\s,]/g, '');
  if (!s) return null;
  var dg = { 영: 0, 공: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 륙: 6, 칠: 7, 팔: 8, 구: 9 }, small = { 십: 10, 백: 100, 천: 1000 }, big = { 만: 1e4, 억: 1e8, 조: 1e12 };
  var total = 0, sec = 0, num = 0;
  for (var i = 0; i < s.length; i++) {
    var ch = s[i];
    if (/\d/.test(ch)) { num = num * 10 + Number(ch); continue; }
    if (dg[ch] !== undefined) num = dg[ch];
    else if (small[ch]) { sec += (num || 1) * small[ch]; num = 0; }
    else if (big[ch]) { total += ((sec + num) || 1) * big[ch]; sec = 0; num = 0; }
    else return null;
  }
  return total + sec + num;
}

// [2026.10.17 묶음11·상속증여 9절] 부동산 증여계약서의 "부동산의 표시" 블록 — 등기부와 같은 물건인지 대조하는 열쇠(고유번호)와 평가에 쓰는 전유면적·대지권 비율.
//  예전엔 증여자·수증자만 읽고 이 블록을 버렸다(고객G·고객D). 값은 계약서에 적힌 그대로 — 대지권 비율은 글자인식이 틀릴 수 있어 등기부와 대조(고객D: 계약서 29.213 ↔ 등기부 2003).
//  부담부: "채무·대출금·근저당 채무를 승계/인수/부담한다" 문구도(부정 문구는 제외) — 같은 부동산의 등기부 근저당·임대차계약서와 대조할 대상.
function docGiftPropertyBlock_(t, r) {
  var fl = String(t || '').replace(/\s+/g, ' '), m, p = {};
  m = /고\s*유\s*번\s*호\s*[:：]?\s*(\d{4}\s*-\s*\d{4}\s*-\s*\d{6})/.exec(fl); if (m) p.고유번호 = m[1].replace(/\s+/g, '');
  m = /1\s*동\s*의\s*건\s*물\s*의\s*표\s*시\s*[:：]?\s*((?:[가-힣]+(?:도|시)\s+)?[가-힣]+(?:시|군|구)\s+[^\[]{4,80}?)(?:\s*\[|\s*전\s*유\s*부\s*분)/.exec(fl); if (m) p.소재지 = m[1].trim();
  m = /건\s*물\s*의\s*번\s*호\s*[:：]?\s*([^\[]{2,40}?호)/.exec(fl); if (m) p.건물번호 = m[1].trim();
  m = /구\s*조\s*및\s*면\s*적\s*[:：]?[^\d]{0,40}?([\d]+(?:\.\d+)?)\s*(?:m2|㎡|m²)/.exec(fl); if (m) p.전유면적 = Number(m[1]);
  m = /대\s*지\s*권\s*의?\s*비\s*율\s*[:：]?\s*([\d.]+)\s*분\s*의\s*([\d.]+)/.exec(fl); if (m) { p.대지권비율 = m[1] + '분의 ' + m[2]; p.대지권면적 = Number(m[2]); }
  //  "부담한다"는 수증자가 부담할 때만("근저당 채무는 증여자가 부담한다"는 부담부가 아니다)
  var tt = String(t || '');
  // [2026.10.23 ㄷ7] 부정 문구 확인은 줄을 넘어가도("채무 인수 ⏎ 없음") — 표 서식 계약서의 칸 이름과 값은 다른 줄에 온다(가상증여4)
  if (!r.부담부 && (/(채\s*무|대\s*출\s*금|근\s*저\s*당)[^.\n]{0,20}(승\s*계|인\s*수)(?![^.]{0,25}(아님|아니|없음|않))/.test(tt) || /수\s*증\s*자[^.\n]{0,40}(채\s*무|대\s*출\s*금|근\s*저\s*당)[^.\n]{0,20}부\s*담\s*(?:한\s*다|하\s*기\s*로)(?![^.]{0,25}(아님|아니|없음|않))/.test(tt))) { r.부담부 = true; p.부담부추가 = true; }
  // [2026.10.23 ㅌ5] 표 서식 계약서("1. 부동산의 표시 — 소재지 / 건물 철근콘크리트구조 아파트 전용 59.9㎡ / 대지권 38,400분의 27.1")도 — 예전 규칙은 등기부 꼴(1동의 건물의 표시·구조및면적·대지권의 비율)만 알아 "목적물 표시 못 읽음"(가상증여9)
  if (!p.소재지) { m = /소\s*재\s*지\s*[:：]?\s*((?:[가-힣]+(?:도|시)\s+)?[가-힣]+(?:시|군|구)\s+[^\n]{4,80}?\d+\s*호)/.exec(fl) || /소\s*재\s*지\s*[:：]?\s*((?:[가-힣]+(?:도|시)\s+)?[가-힣]+(?:시|군|구)\s+[^\n]{4,60}?)(?=\s+(?:건\s*물|대\s*지\s*권|전\s*용|증\s*여|채\s*무|2\s*\.))/.exec(fl); if (m) p.소재지 = m[1].trim(); }
  if (!p.전유면적) { m = /전\s*용\s*(?:면\s*적)?\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:m2|㎡|m²)/.exec(fl); if (m) p.전유면적 = Number(m[1]); }
  if (!p.대지권비율) { m = /대\s*지\s*권\s*(?:의?\s*비\s*율)?\s*[:：]?\s*(\d[\d,]*(?:\.\d+)?)\s*분\s*의\s*(\d[\d,]*(?:\.\d+)?)/.exec(fl); if (m) { p.대지권비율 = m[1].replace(/,/g, '') + '분의 ' + m[2].replace(/,/g, ''); p.대지권면적 = Number(m[2].replace(/,/g, '')); } }
  if (!Object.keys(p).length) return '';
  r.부동산표시 = p;
  return '\n\n**부동산의 표시(계약서 기재 그대로 — 등기부와 대조)**\n\n' + docMdTable_([['소재지(1동의 건물)', p.소재지], ['건물 번호', p.건물번호], ['고유번호', p.고유번호], ['전유면적', p.전유면적 ? p.전유면적 + '㎡' : ''], ['대지권 비율', p.대지권비율]])
    + (p.부담부추가 ? '\n\n- ⚠ 채무 승계·인수 문구 있음(부담부증여) — 인수 채무를 등기부 근저당·임대차계약서로 확인' : '');
}

function docGiftContractParse_(text) {
  var t = String(text || '');
  var head = t.slice(0, 300);
  if (!/증\s*여\s*계\s*약\s*서/.test(head) && !(/증\s*여\s*자/.test(t) && /수\s*증\s*자/.test(t) && /증\s*여\s*계\s*약/.test(t))) return null;
  if (/매\s*매\s*계\s*약\s*서/.test(head)) return null;
  var r = { 종류: '증여계약서', 재산종류: '', 증여자: '', 수증자: '', 금액: null, 한글금액: null, 검산: '', 증여시기: '', 계약일: '', 방법: '', 부담부: false, 서명날인: false, 경고: [] };
  var ymd = function (y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); };
  if (/현\s*금\s*증\s*여|현금을|현금의\s*증여/.test(t)) r.재산종류 = '현금';
  else if (/주\s*식|주권|출자\s*지분/.test(t) && !/부동산|토지|건물/.test(t)) r.재산종류 = '주식';
  else if (/부\s*동\s*산|토\s*지|건\s*물|아\s*파\s*트|소\s*재\s*지|지\s*번/.test(t)) r.재산종류 = '부동산';
  else if (/예\s*금|계\s*좌/.test(t)) r.재산종류 = '현금';
  var m = /증\s*여\s*자\s*[:：]?\s*([가-힣]{2,4}?)\s*(?:을|를|은|는|\(|"|“|,)/.exec(t); if (m) r.증여자 = m[1];
  m = /수\s*증\s*자\s*[:：]?\s*([가-힣]{2,4}?)\s*(?:을|를|은|는|\(|"|“|,)/.exec(t); if (m) r.수증자 = m[1];
  // [2026.10.15] 당사자 표시가 "증여자 (부친)\n성명: ○○○" 표 형식인 계약서(실사건: 부동산 취득자금 현금 증여계약서)
  if (!r.증여자) { m = /(?:^|\n)\s*증\s*여\s*자\s*(?:\([^)\n]{1,6}\))?\s*\n?\s*성\s*명\s*[:：]\s*([가-힣]{2,4})/.exec(t); if (m) r.증여자 = m[1]; }
  if (!r.수증자) { m = /(?:^|\n)\s*수\s*증\s*자\s*(?:\([^)\n]{1,6}\))?\s*\n?\s*성\s*명\s*[:：]\s*([가-힣]{2,4})/.exec(t); if (m) r.수증자 = m[1]; }
  // [2026.10.16] 법률사무소 양식 — "위 부동산은 증여자 고객D 관계인1 의 소유인 바 이를 수증자 고객D 납세자 에게 증여할 것을 확약"(고객D(고객D 납세자): 이름을 못 읽어 관계를 못 정함)
  // [2026.10.16] "증여자 고객G 수증자 고객G 납세자사이에 다음과 같은 내용의 증여계약을 체결한다"(이름 뒤에 '사이에'가 붙음), 서명란 "증여자 고객G"(줄 끝)
  if (!r.증여자 || !r.수증자) { m = /증\s*여\s*자\s+([가-힣]{2,4})\s+수\s*증\s*자\s+([가-힣]{2,4}?)\s*(?:사\s*이|간\s*에|와|과|\n)/.exec(t); if (m) { r.증여자 = r.증여자 || m[1]; r.수증자 = r.수증자 || m[2]; } }
  if (!r.증여자) { m = /(?:^|\n)\s*증\s*여\s*자\s+([가-힣]{2,4})\s*(?:\n|$)/.exec(t); if (m) r.증여자 = m[1]; }
  if (!r.수증자) { m = /(?:^|\n)\s*수\s*증\s*자\s+([가-힣]{2,4})\s*(?:\n|$)/.exec(t); if (m) r.수증자 = m[1]; }
  if (!r.증여자) { m = /증\s*여\s*자\s+([가-힣]{2,4})\s+의\s/.exec(t); if (m) r.증여자 = m[1]; }
  if (!r.수증자) { m = /수\s*증\s*자\s+([가-힣]{2,4})\s*에\s*게/.exec(t); if (m) r.수증자 = m[1]; }
  // [2026.10.17] 옛 검인 양식 "위 부동산은 증여자 이 ○○소유인바 이를 수증자 이○○에 증여할 것을 약정" — 이름 사이 띄어쓰기(글자인식), '의'·'에게' 없이 소유·에 증여.
  //  서명란은 이름이 한 글자씩 흩어져("이 / ○ / ○") 못 읽는다(고객Y: 묶음 PDF를 나누자 증여계약서 구간이 "이름을 읽지 못함"으로 남았다)
  if (!r.증여자) { m = /증\s*여\s*자\s+([가-힣](?:\s?[가-힣]){1,3}?)\s*(?:의\s*)?소\s*유/.exec(t); if (m) r.증여자 = m[1].replace(/\s+/g, ''); }
  if (!r.수증자) { m = /수\s*증\s*자\s+([가-힣](?:\s?[가-힣]){1,3}?)\s*에\s*(?:게\s*)?증\s*여/.exec(t); if (m) r.수증자 = m[1].replace(/\s+/g, ''); }
  // 서명란 "증여인 수증인 … 이름 (주민번호) 주소 … 이름 주민번호" — 이름 바로 뒤 주민번호가 붙은 것만, 앞이 증여인·뒤가 수증인. 본문보다 믿을 만해(본문 글자인식 "고객BK") 있으면 이것을 쓴다
  var sigAt = t.search(/증\s*여\s*인\s*\n?\s*수\s*증\s*인/);
  if (sigAt >= 0) {
    var sre = /([가-힣]{2,4})\s+(?:[가-힣]{1,3}\s+)?\(?\s*1?\d{6}\s*-\s*\d{6,7}/g, sg, sig = [];
    var st2 = t.slice(sigAt + 4);
    while ((sg = sre.exec(st2)) && sig.length < 2) if (!/^(주소|성명|증여|수증)/.test(sg[1])) sig.push(sg[1]);
    if (sig.length === 2 && sig[0] !== sig[1]) {
      // 본문과 다르게 읽혔으면 비고로만(서명란은 주민번호가 붙어 있어 믿을 만함 — ⚠로 묻지 않음)
      var bg = [];
      if (r.증여자 && r.증여자 !== sig[0]) bg.push('증여자 본문 ' + r.증여자 + ' → 서명란 ' + sig[0]);
      if (r.수증자 && r.수증자 !== sig[1]) bg.push('수증자 본문 ' + r.수증자 + ' → 서명란 ' + sig[1]);
      if (bg.length) r.비고 = '이름을 서명란(주민번호 옆)으로 씀: ' + bg.join(', ');
      r.증여자 = sig[0]; r.수증자 = sig[1];
    }
  }
  // 서명란 성명(갑·을) — 머리의 이름과 다르면 경고(손글씨 인식 차이일 수 있음)
  var signs = []; var sr = /성\s*명\s*[:：]\s*([가-힣]{2,4})/g, sm;
  while ((sm = sr.exec(t))) signs.push(sm[1]);
  if (signs.length >= 2) {
    // [2026.10.15] 한 글자만 다르면(손글씨 서명 글자인식 — 홍길동↔홍길돔) 같은 사람으로 보고 경고하지 않음
    if (r.증여자 && signs[0] !== r.증여자 && !caseProcNameLike_(signs[0], r.증여자)) r.경고.push('서명란 갑 성명(' + signs[0] + ')이 머리의 증여자(' + r.증여자 + ')와 다르게 읽힘 — 손글씨 인식 확인');
    if (r.수증자 && signs[1] !== r.수증자 && !caseProcNameLike_(signs[1], r.수증자)) r.경고.push('서명란 을 성명(' + signs[1] + ')이 머리의 수증자(' + r.수증자 + ')와 다르게 읽힘 — 손글씨 인식 확인');
  }
  m = /(?:₩|W|#|￦|\\)\s*\(?\s*(\d{1,3}(?:,\d{3})+|\d{5,})/.exec(t);
  if (m) r.금액 = Number(m[1].replace(/,/g, ''));
  m = /일\s*금\s*([영공일이삼사오육륙칠팔구십백천만억조\d,\s]{2,30}?)\s*원/.exec(t);
  if (m) r.한글금액 = docKrAmount_(m[1]);
  // [2026.10.15] 글자인식이 "일금\n(# 100,000,000\n일억\n원정" 처럼 숫자 뒤에 한글 금액을 따로 줄로 내는 경우 — 숫자 금액 바로 뒤 60자 안의 한글 금액
  if (r.금액 && r.한글금액 == null) {
    var at = t.search(/(?:₩|W|#|￦|\\)\s*\(?\s*\d/);
    var km = at >= 0 ? /(?:^|[^가-힣])([일이삼사오육칠팔구십백천만억조]{2,20})\s*\n?\s*원/.exec(t.slice(at, at + 80)) : null;
    if (km) { var kv = docKrAmount_(km[1]); if (kv) r.한글금액 = kv; }
  }
  // [2026.10.15] 기호 없이 "실제 증여 가액(금 67,000,000 원)"처럼 증여가액 이름표가 붙은 금액 — 같은 금액이 이름표와 함께 두 곳 이상이면 검산 대신 일치로 본다
  //  (총 매매가액·승계 보증금처럼 다른 "금 ○원"을 증여금액으로 잡지 않게 이름표가 붙은 것만)
  if (!r.금액) {
    var lab = /증\s*여\s*(?:가\s*액|금\s*액|할\s*금\s*액|재\s*산\s*가\s*액)(?!\s*내\s*역)(?:\s*\([^)\n]{0,8}\))?[^\d\n]{0,20}\n?\s*(?:금\s*)?(\d{1,3}(?:,\d{3})+)/g, lm, seenAmt = {};
    while ((lm = lab.exec(t))) { var lv = Number(lm[1].replace(/,/g, '')); seenAmt[lv] = (seenAmt[lv] || 0) + 1; }
    var keys = Object.keys(seenAmt);
    if (keys.length === 1) { r.금액 = Number(keys[0]); if (seenAmt[keys[0]] >= 2) { r.한글금액 = r.금액; r.검산확인 = '증여가액 이름표가 붙은 같은 금액 ' + seenAmt[keys[0]] + '곳'; } }
  }
  if (r.금액 && r.한글금액) r.검산 = r.금액 === r.한글금액 ? '일치' : '불일치 — 숫자 ' + r.금액.toLocaleString('ko-KR') + '원 ≠ 한글 ' + r.한글금액.toLocaleString('ko-KR') + '원';
  else if (r.금액 || r.한글금액) { r.금액 = r.금액 || r.한글금액; r.검산 = '한쪽만 읽힘'; }
  if (/^불일치/.test(r.검산)) r.경고.push('금액 ' + r.검산 + ' — 원문 확인');
  if (r.검산 === '한쪽만 읽힘') r.경고.push('숫자·한글 금액 중 한쪽만 읽혀 검산하지 못함');
  m = /증\s*여\s*시\s*기[\s\S]{0,120}?(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(까지)?/.exec(t);
  if (m) { r.증여시기 = ymd(m[1], m[2], m[3]); if (m[4]) r.증여시기까지 = true; }
  m = /계\s*약\s*일\s*자?\s*[:：]?\s*(20\d{2})\s*[년.\-]\s*(\d{1,2})\s*[월.\-]\s*(\d{1,2})/.exec(t);
  if (m) r.계약일 = ymd(m[1], m[2], m[3]);
  // [2026.10.15] "계약일" 이름표가 없으면 서명란(증여자·수증자 성명) 근처의 작성 날짜 — 계약서 끝의 "2026년 07월 30일"
  if (!r.계약일) {
    var tail = t.slice(Math.max(0, t.search(/보\s*관\s*한\s*다|서\s*명\s*날\s*인|각각\s*1\s*[부통]/)));
    m = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(tail);
    if (m && tail.length < t.length) { r.계약일 = ymd(m[1], m[2], m[3]); r.계약일출처 = '서명란 작성일'; }
  }
  // [2026.10.17 증여일] 검인 도장 날짜는 계약일이 아니다 — 따로 적어 두고(증여일 후보 대조용), 계약일 후보에서 뺀다
  var gim = /검\s*인[\s\S]{0,60}?(20\d{2})\s*[년.\-]\s*(\d{1,2})\s*[월.\-]\s*(\d{1,2})/.exec(t);
  if (gim) r.검인일 = ymd(gim[1], gim[2], gim[3]);
  // [2026.10.17 증여일 — 고객G 0/4] "계약일" 이름표·"보관한다" 문구가 없는 계약서("… 2026년 6월 11일 증여자 고객G"으로 끝남) — 바로 뒤에 증여자·수증자 서명란이
  //  붙은 날짜가 작성일(계약일). 그것도 없으면 검인·접수·발급 날짜를 뺀 본문 날짜가 하나뿐일 때만 그 날짜(여러 개면 지어내지 않음)
  if (!r.계약일) {
    var dre = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, dm, dl = [];
    while ((dm = dre.exec(t))) {
      var before = t.slice(Math.max(0, dm.index - 20), dm.index).split('\n').pop(), after = t.slice(dm.index + dm[0].length, dm.index + dm[0].length + 30);
      if (/검\s*인|접\s*수|발\s*급|출\s*력|열\s*람/.test(before)) continue;
      if (/증\s*여\s*시\s*기[\s\S]{0,120}$/.test(t.slice(Math.max(0, dm.index - 120), dm.index)) && r.증여시기 === ymd(dm[1], dm[2], dm[3])) continue;
      dl.push({ v: ymd(dm[1], dm[2], dm[3]), sig: /^\s*[\n(]?\s*(?:위\s*)?(?:증\s*여\s*[자인]|수\s*증\s*[자인]|갑|을)/.test(after) });
    }
    var sigD = dl.filter(function (x) { return x.sig; }), uniqD = dl.map(function (x) { return x.v; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    if (sigD.length) { r.계약일 = sigD[sigD.length - 1].v; r.계약일출처 = '서명란 앞 작성일'; }
    else if (uniqD.length === 1) { r.계약일 = uniqD[0]; r.계약일출처 = '본문의 유일한 날짜'; }
  }
  // [2026.10.23 ㄷ7] ① "증여일 ⏎ 2026년 9월 10일 (소유권이전등기는 …)" 칸 — 표 서식 계약서의 증여일 칸은 계약일(증여시기)과 같다. ② 본문 끝 날짜 줄 바로 아래에 당사자 표
  //  머리(구분·주소·주민등록번호·성명·서명)가 오고 그다음 증여자(갑)/수증자(을)이면 그 날짜가 작성일(매매계약서 ㄴ4와 같은 규칙). 예전엔 날짜가 여럿이라 "계약일 못 읽음"이 됐다(가상증여4)
  if (!r.계약일) { var gd0 = /증\s*여\s*일\s*(?:자)?\s*[:：]?\s*\n?\s*(20\d{2})\s*[년.\-]\s*(\d{1,2})\s*[월.\-]\s*(\d{1,2})/.exec(t); if (gd0) { r.계약일 = ymd(gd0[1], gd0[2], gd0[3]); r.계약일출처 = '증여일 칸'; if (!r.증여시기) r.증여시기 = r.계약일; } }
  if (!r.계약일) {
    var hdrG = /^[\s.,:：|()（）]*(?:(?:구\s*분|주\s*소|주\s*민\s*등\s*록\s*번\s*호|성\s*명|서\s*명|날\s*인|인\s*적\s*사\s*항|전\s*화|생\s*년\s*월\s*일|연\s*락\s*처|\(인\))[\s.,:：|()（）/]*){0,8}(?:증\s*여\s*[자인]|수\s*증\s*[자인]|갑\s*\)|을\s*\))/;
    var dre2 = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, dm2, sg2 = [];
    while ((dm2 = dre2.exec(t))) { if (hdrG.test(t.slice(dm2.index + dm2[0].length, dm2.index + dm2[0].length + 120))) sg2.push(ymd(dm2[1], dm2[2], dm2[3])); }
    if (sg2.length) { r.계약일 = sg2[sg2.length - 1]; r.계약일출처 = '본문 끝 날짜 줄(당사자 표 바로 위)'; }
  }
  if (r.계약일 && r.검인일 === r.계약일) delete r.검인일;
  // [2026.10.17 증여일] 검인은 계약 뒤에 받는다(부동산등기특별조치법 §3) — 계약일 앞이거나 60일 넘게 뒤면 도장 날짜 판독이 틀린 것(고객D(고객D 납세자): 도장 "2025.04.27" ↔ 계약일 2026-04-25) — 후보로 쓰지 않고 참고만
  if (r.계약일 && r.검인일) { var gdd = (new Date(r.검인일) - new Date(r.계약일)) / 864e5; if (!(gdd >= 0 && gdd <= 60)) { r.비고 = (r.비고 ? r.비고 + ' / ' : '') + '검인 도장 날짜 ' + r.검인일 + '은(는) 계약일 ' + r.계약일 + '과 맞지 않아 판독 오류로 보고 증여일 후보에서 뺌'; r.검인일판독의심 = r.검인일; delete r.검인일; } }
  // [2026.10.17 증여일] 목적물(부동산의 표시: 소재지·고유번호·전유면적·대지권)은 impl-rest의 docGiftPropertyBlock_(r.부동산표시)이 읽는다 — 여기선 겹쳐 읽지 않음
  // [2026.10.17 증여일] 지분 증여 — "지분 1/2", "2분의 1 지분", "공유지분 중 ○분의 ○"(대지권 비율과 구분: 대지권 줄은 뺀다)
  m = /(?:지\s*분\s*[:：]?\s*(\d{1,4})\s*\/\s*(\d{1,4}))|(?:(\d{1,4})\s*분\s*의\s*(\d{1,4})\s*(?:지\s*분|공\s*유))|(?:(\d{1,4})\s*\/\s*(\d{1,4})\s*지\s*분)/.exec(t.replace(/대\s*지\s*권[^\n]*/g, ''));
  if (m) r.지분 = m[1] ? m[2] + '분의 ' + m[1] : m[3] ? m[3] + '분의 ' + m[4] : m[6] + '분의 ' + m[5];
  if (/계\s*좌[\s\S]{0,30}이\s*체|이체하는\s*방법/.test(t)) r.방법 = '계좌이체';
  else if (/현\s*금\s*으로\s*지급|직접\s*지급/.test(t)) r.방법 = '현금 지급';
  else if (/소유권\s*이전\s*등기/.test(t)) r.방법 = '소유권이전등기';
  // [2026.10.15] "채무인수형 부담부증여가 아님을 확인"처럼 부정하는 문구는 부담부가 아님(실사건: 승계 보증금을 뺀 차액만 현금 증여)
  // [2026.10.23 ㄷ7] 부정 문구는 줄을 넘어가도 본다 — 표 서식의 "채무 인수 ⏎ 없음 (…)"처럼 칸 이름과 값이 다른 줄에 온다(가상증여4: "채무 인수: 없음"을 부담부로 읽어 인수채무 질문·부담부증여 쟁점이 생김 — 결함 B1·C). 마침표 전까지 25자 안이면 같은 칸
  r.부담부 = /(채\s*무\s*(?:를|을)?\s*인\s*수|부\s*담\s*부\s*증\s*여|보증금[\s\S]{0,20}(승계|인수))(?![^.]{0,25}(아님|아니|없음|않))/.test(t.replace(/승계\s*임대\s*보증금을?\s*제외[^.\n]*/g, ''));
  // [2026.10.17 증여일] 부담부증여면 인수하는 채무를 종류별 항목으로(임대보증금·근저당 채무·대출금) — 금액이 계약서에 있을 때만, 없으면 종류만 남겨 서류(임대차계약서·부채증명)와 대조
  if (r.부담부) {
    var debts = [], dseen = {};
    var dpat = [['임대보증금', /(?:임\s*대\s*)?보\s*증\s*금[^\d\n]{0,30}(?:금\s*)?(\d{1,3}(?:,\d{3})+)/g], ['근저당 채무', /(?:근\s*저\s*당|피\s*담\s*보\s*채\s*무|채\s*권\s*최\s*고\s*액)[^\d\n]{0,30}(?:금\s*)?(\d{1,3}(?:,\d{3})+)/g], ['대출금', /(?:대\s*출\s*금|대\s*출\s*채\s*무|차\s*입\s*금|채\s*무\s*액)[^\d\n]{0,30}(?:금\s*)?(\d{1,3}(?:,\d{3})+)/g]];
    dpat.forEach(function (q) { var dm2; while ((dm2 = q[1].exec(t))) { var dv = Number(dm2[1].replace(/,/g, '')); if (!dv || dseen[q[0] + dv]) continue; dseen[q[0] + dv] = 1; debts.push({ 종류: q[0], 금액: dv, 최고액: /최\s*고\s*액/.test(dm2[0]) }); } });
    if (!debts.length) ['임대보증금', '근저당', '대출'].forEach(function (k) { if (new RegExp(k.split('').join('\\s*')).test(t)) debts.push({ 종류: k === '근저당' ? '근저당 채무' : k === '대출' ? '대출금' : k, 금액: null }); });
    r.인수채무 = debts;
    if (debts.some(function (d) { return d.최고액; })) r.경고.push('채권최고액은 실제 채무액이 아님 — 부채증명원(증여일 현재 잔액)으로 확인');
  }
  r.서명날인 = /\(\s*인\s*\)|서명\s*날인/.test(t);
  if (!r.증여자 || !r.수증자) r.경고.push('증여자·수증자 이름을 읽지 못함 — 원문 확인');
  if (!r.금액 && r.재산종류 === '현금') r.경고.push('증여 금액을 읽지 못함');
  var won = function (n) { return n == null ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  var md = '### 증여계약서\n\n| 항목 | 내용 |\n|---|---|\n' + [
    ['증여자', r.증여자], ['수증자', r.수증자], ['증여재산 종류', r.재산종류], ['금액', r.금액 ? won(r.금액) + (r.검산 === '일치' ? ' ✓(한글 금액과 일치)' : ' ⚠') : ''],
    ['증여시기', r.증여시기 ? r.증여시기 + (r.증여시기까지 ? '까지' : '') : ''], ['계약일', r.계약일 ? r.계약일 + (r.계약일출처 ? ' (' + r.계약일출처 + ')' : '') : ''], ['검인일', r.검인일],
    ['지분', r.지분],
    ['증여방법', r.방법], ['부담부(채무인수)', r.부담부 ? '있음 ⚠ 인수채무 확인' + ((r.인수채무 || []).length ? ' — ' + r.인수채무.map(function (d) { return d.종류 + (d.금액 ? ' ' + won(d.금액) + (d.최고액 ? '(최고액)' : '') : ''); }).join(', ') : '') : '문구 없음'], ['서명·날인', r.서명날인 ? '있음' : '확인 안 됨']
  ].filter(function (x) { return x[1]; }).map(function (x) { return '| ' + x[0] + ' | ' + String(x[1]).replace(/\|/g, '/') + ' |'; }).join('\n')
    + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return /^서명란/.test(w) ? '- 참고: ' + w : '- ⚠ ' + w; }).join('\n') : '');
  md += docGiftPropertyBlock_(t, r); // [2026.10.17 묶음11] 부동산 표시(고유번호·전유면적·대지권) + 부담부 문구 넓히기
  return { type: 'giftcontract', label: '증여계약서', result: r, md: md };
}

function docBankDateFix_(p) {
  try {
    var G = p && p.result && p.result.거래;
    if (!Array.isArray(G) || G.length < 5) return p;
    var ok = function (d) { var m = /^((?:19|20)\d{2})-(\d{2})-(\d{2})$/.exec(String(d || '')); if (!m) return false; var dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3]; };
    var idx = []; G.forEach(function (g, i) { if (ok(g.날짜)) idx.push(i); });
    if (idx.length < 5) return p;
    var up = 0, down = 0;
    for (var k = 1; k < idx.length; k++) { var a = G[idx[k - 1]].날짜, b = G[idx[k]].날짜; if (a < b) up++; else if (a > b) down++; }
    if (up === down) return p;
    var asc = up > down, n = 0;
    // 믿을 줄 = 날짜순을 지키는 가장 긴 줄 모음(여러 줄이 잇달아 틀려도 다수인 바른 줄이 기준이 됨 — 앞뒤 줄만 보면 바른 줄을 틀린 쪽으로 고쳤다)
    var D = idx.map(function (i) { var d = G[i].날짜; return asc ? d : d.split('').map(function (c) { return /\d/.test(c) ? String(9 - +c) : c; }).join(''); });
    var len = D.map(function () { return 1; }), from = D.map(function () { return -1; }), bi = 0;
    for (var x = 0; x < D.length; x++) { for (var y = 0; y < x; y++) if (D[y] <= D[x] && len[y] + 1 > len[x]) { len[x] = len[y] + 1; from[x] = y; } if (len[x] > len[bi]) bi = x; }
    var trust = {}; for (var t0 = bi; t0 >= 0; t0 = from[t0]) trust[t0] = 1;
    for (var j = 0; j < idx.length; j++) {
      if (trust[j]) continue;
      var pj = -1, nj = -1; for (var u = j - 1; u >= 0; u--) if (trust[u]) { pj = u; break; } for (var w = j + 1; w < idx.length; w++) if (trust[w]) { nj = w; break; }
      if (pj < 0 || nj < 0) continue; // 맨 앞·맨 뒤의 어긋난 줄(쪽 끝에 따로 찍힌 줄 등)은 기준이 한쪽뿐 — 그대로
      var cur = G[idx[j]].날짜, prev = G[idx[pj]].날짜, next = G[idx[nj]].날짜;
      var lo = asc ? prev : next, hi = asc ? next : prev;
      if (cur >= lo && cur <= hi) continue;
      // 확실히 튄 날짜만(믿을 앞뒤 줄 범위에서 한 달 넘게 벗어남 — 연·월을 잘못 읽은 것) · 앞뒤 믿을 줄이 석 달 안(거래가 촘촘한 구간)일 때만.
      //  며칠 차이(11-20 ↔ 11-26)는 가까운 날짜가 많아 어느 숫자가 맞는지 모르므로 고치지 않는다
      var dayN = function (d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000; };
      if (dayN(hi) - dayN(lo) > 92 || Math.min(Math.abs(dayN(cur) - dayN(lo)), Math.abs(dayN(cur) - dayN(hi))) <= 31) continue;
      var digits = cur.replace(/-/g, ''), cand = {};
      for (var q = 0; q < digits.length; q++) {
        var alt = BANK_DIGIT_LOOK_[digits.charAt(q)] || '';
        for (var r = 0; r < alt.length; r++) {
          var dd = digits.slice(0, q) + alt.charAt(r) + digits.slice(q + 1), ds = dd.slice(0, 4) + '-' + dd.slice(4, 6) + '-' + dd.slice(6, 8);
          if (ok(ds) && ds >= lo && ds <= hi) cand[ds] = 1;
        }
      }
      var cs = Object.keys(cand);
      if (cs.length !== 1) continue;
      var g = G[idx[j]]; g.날짜원문 = cur; g.날짜 = cs[0]; g.날짜고침 = '앞뒤 거래 날짜 순서로 바로잡음(글자인식 ' + cur + ' → ' + cs[0] + ')'; n++;
    }
    if (n) { p.result.경고 = p.result.경고 || []; p.result.경고.push('날짜 ' + n + '줄을 앞뒤 거래 날짜 순서로 바로잡음(숫자 한 자를 비슷한 숫자로 읽은 것 — 원래 글자는 날짜원문)'); }
  } catch (e) {}
  return p;
}

// 은행 거래내역 출력물(입금증·거래내역조회 화면 인쇄) — 예금주·계좌·거래(날짜·내용·금액·적요·잔액). 엑셀·CSV 거래내역은 bankParseFile_.
function docBankSlipParse_(text) {
  var t = String(text || '');
  var tc = docTransferConfirmParse_(t); if (tc) return tc;
  var pb = docPassbookParse_(t); if (pb) return docBankDateFix_(pb);
  var ah = docAcctHistoryParse_(t); if (ah) return docBankDateFix_(ah);
  var bst = docBankStmtParse_(t); if (bst) return docBankDateFix_(bst); // [2026.10.17] 통장 거래내역 — 거래 한 줄씩(출금·입금·잔액 칸)
  if (!/거\s*래\s*내\s*역|입\s*금\s*증|입\s*금\s*확\s*인/.test(t) || !/예\s*금\s*주/.test(t) || /잔\s*(액|고)\s*증\s*명/.test(t)) return null;
  if (!/(맡기신|찾으신|입금\s*액|출금\s*액|입금|출금)/.test(t)) return null;
  var r = { 종류: '은행 거래내역', 은행: '', 예금주: '', 계좌번호: '', 거래: [], 경고: [] };
  var m = /(신한|국민|우리|하나|농협|기업|SC제일|씨티|카카오|토스|케이|수협|부산|대구|경남|광주|전북|제주|새마을|신협|우체국)\s*(은행|뱅크)?/.exec(t); if (m) r.은행 = m[1] + (m[2] || '');
  m = /예\s*금\s*주\s*(?:성\s*명)?\s*[:：]?\s*\n?\s*([가-힣]{2,5})/.exec(t); if (m) r.예금주 = m[1];
  m = /계\s*좌\s*번\s*호\s*[:：]?\s*\n?\s*([\d-]{8,20})/.exec(t); if (m) r.계좌번호 = m[1];
  // 거래 줄 — 날짜로 시작하는 덩어리마다 금액들(첫째 = 거래금액, 마지막 = 잔액)과 적요(한글)를 모은다. 기준일·작성일·조회기간 날짜는 뺀다.
  var re = /(?:^|\n)\s*(20\d{2})[-.](\d{2})[-.](\d{2})\s+([^\n]*)/g, x, starts = [];
  while ((x = re.exec(t))) {
    var before = t.slice(Math.max(0, x.index - 12), x.index + 1);
    if (/(기준일|작성일|조회\s*기간|현재)/.test(before) || /^\s*[~∼]/.test(x[4]) || /(현재|미결제)/.test(x[4])) continue;
    starts.push({ at: x.index, d: x[1] + '-' + x[2] + '-' + x[3], first: x[4] });
  }
  starts.forEach(function (st, i) {
    var seg = t.slice(st.at, i + 1 < starts.length ? starts[i + 1].at : Math.min(t.length, st.at + 400));
    seg = seg.split(/※/)[0];
    var amts = (seg.match(/[₩W￦]?\s*\d{1,3}(?:,\d{3})+/g) || []).map(function (a) { return Number(a.replace(/[^\d]/g, '')); });
    if (!amts.length) return;
    var memo = (seg.replace(/[₩W￦]?\s*\d{1,3}(?:,\d{3})+/g, ' ').replace(/20\d{2}[-.]\d{2}[-.]\d{2}/g, ' ').match(/[가-힣][가-힣()· ]{1,30}/g) || []).map(function (w) { return w.trim(); }).filter(function (w) { return w && !/^(기업|점명|점|기번|후송|마감후|키)$/.test(w); });
    r.거래.push({ 날짜: st.d, 내용: memo[0] || '', 금액: amts[0], 잔액: amts.length > 1 ? amts[amts.length - 1] : null, 적요: memo.slice(1).join(' '), 입출확인필요: true });
  });
  if (!r.거래.length) r.경고.push('거래 줄을 읽지 못함 — 원문 확인');
  var won = function (n) { return n == null ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  var md = '### 은행 거래내역' + (r.은행 ? '(' + r.은행 + ')' : '') + '\n\n| 항목 | 내용 |\n|---|---|\n| 예금주 | ' + (r.예금주 || '') + ' |\n| 계좌번호 | ' + (r.계좌번호 || '') + ' |\n\n'
    + (r.거래.length ? '| 날짜 | 내용 | 금액 | 적요 | 잔액 |\n|---|---|---|---|---|\n' + r.거래.map(function (g) { return '| ' + [g.날짜, g.내용, won(g.금액), g.적요, won(g.잔액)].map(function (v) { return String(v).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n') : '')
    + '\n\n- 입금·출금 칸 구분은 글자인식으로 확정하지 못함(적요·잔액으로 판단)' + (r.경고.length ? '\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'banktx', label: '은행 거래내역', result: r, md: md };
}

// [2026.10.15] 감정평가서(감정평가법인 발행) — 감정평가액(숫자 ↔ 한글 금액 검산 또는 표지·합계 두 곳 일치), 기준시점, 소재지, 의뢰인·소유자, 목적.
// 상증법 §60⑤: 감정가액은 시가로 본다(기준금액 10억 이하는 1곳, 초과는 2곳 이상 평균).
function docAppraisalParse_(text) {
  var t = String(text || ''), head = t.slice(0, 600);
  // [2026.10.17 수용·감정 보완] 국외 부동산 감정평가보고서(영문 원본·한국어 번역본) — 원화 "감정평가액" 칸이 없고 달러 금액만 있어 종류 없음으로 빠졌다(고객AM: 미국 주거용 소급감정 $900,000, 2015.07.15 기준).
  //  외화 금액·기준일만 읽고 원화 감정가액은 비워 둔다 — 기준일 환율로 환산해야 함(지어내지 않음). 감정이 토지·건물을 나누지 않으면(비교사례법만) 그 사실도 경고로
  if (/감\s*정\s*평\s*가\s*보\s*고\s*서|APPRAISAL\s*REPORT/i.test(head) && !/감\s*정\s*평\s*가\s*액/.test(t) && /\$\s?\d{1,3}(?:,\d{3})+/.test(t)) {
    var ft = t.replace(/\s+/g, ' ');
    var fm = /정의된\s*가치[^$]{0,80}\(\s*\$\s*([\d,]{5,})\s*\)/.exec(ft) || /단일값\s*\$\s*([\d,]{5,})/.exec(ft) || /(?:defined\s*value|market\s*value)[^$]{0,80}\$\s*([\d,]{5,})/i.exec(ft) || /시산가액\s*[:：]?\s*\$\s*([\d,]{5,})/.exec(ft);
    if (fm) {
      var fd = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:\(\s*감정평가\s*기준일\s*\)\s*)?기준/.exec(ft) || /((?:19|20)\d{2})\.(\d{1,2})\.(\d{1,2})\s*기준/.exec(ft);
      var fl = /(?:부동산\s*주소|감정평가하였습니다\s*:)\s*([0-9][^,]{3,60},\s*[A-Za-z .]{2,30},\s*[A-Z]{2}\s*\d{5})/.exec(ft);
      var fr = { 종류: '감정평가서(국외)', 감정평가액: null, 통화: 'USD', 외화감정가액: Number(fm[1].replace(/,/g, '')), 검산: '', 기준시점: fd ? docYmdKr_(fd[1], fd[2], fd[3]) : '', 소재지: fl ? fl[1].trim() : '', 의뢰인: '', 소유자: '', 목적: /소급\s*감정|Retrospective/i.test(ft) ? '소급감정' : '', 참고: [], 평가법인: (/([A-Z][A-Za-z.&\s]{2,40}?Appraisals?,?\s*Inc\.?)/.exec(ft) || [])[1] || '', 경고: [] };
      fr.참고.push('외화(USD) 감정가액 $' + fr.외화감정가액.toLocaleString('en-US') + ' — 기준일' + (fr.기준시점 ? '(' + fr.기준시점 + ')' : '') + ' 환율로 원화 환산 필요(국외자산 취득가액은 취득일 기준환율, 소득세법 시행령 §178의5)');
      if (/원가법[^.]{0,40}(?:적용하지|미적용|생략)|COST\s*APPROACH[^.]{0,60}(?:not|N\/A)/i.test(ft) || /비교사례법에\s*의한\s*시산가액/.test(ft) && !/원가법에\s*의한\s*시산가액\s*[:：]?\s*\$/.test(ft)) fr.참고.push('비교사례법만 적용 — 토지·건물 가액을 나누지 않음');
      return { type: 'appraisal', label: '감정평가서(국외)', result: fr, md: '### 감정평가서(국외)\n\n' + docMdTable_([['평가법인', fr.평가법인], ['소재지', fr.소재지], ['감정가액', '$' + fr.외화감정가액.toLocaleString('en-US') + ' (원화 환산 전)'], ['기준시점', fr.기준시점], ['목적', fr.목적]]) + '\n\n' + fr.참고.map(function (w) { return '- 참고: ' + w; }).join('\n') };
    }
  }
  if (!/감\s*정\s*평\s*가\s*서|APPRAISAL\s*REPORT/i.test(head) || !/감\s*정\s*평\s*가\s*액/.test(t)) return null;
  var r = { 종류: '감정평가서', 감정평가액: null, 한글금액: null, 검산: '', 기준시점: '', 소재지: '', 의뢰인: '', 소유자: '', 목적: '', 평가법인: '', 경고: [] };
  // [2026.10.17] 金이 글자인식에서 깨지면(고객A 정안: "缚이십구억…원정(￦2,956,712,250.-)") 金/금 없이도 — 한글 금액 뒤 숫자 금액이 붙어 있는 것으로 확인
  var m = /감\s*정\s*평\s*가\s*액[\s\S]{0,60}?(?:金|금)?\s*([영공일이삼사오육륙칠팔구십백천만억조\s]{2,30}?)\s*원\s*[정整]?[\s\S]{0,10}?[₩W￦#\\(（]\s*[₩W￦]?\s*([\d,]{5,})/.exec(t);
  if (m) { r.한글금액 = docKrAmount_(m[1]); r.감정평가액 = Number(m[2].replace(/,/g, '')); }
  var amts = {}, re = /(?:합\s*계|감\s*정\s*평\s*가\s*액)[^\d\n]{0,30}\n?[^\d\n]{0,10}([\d]{1,3}(?:,\d{3}){2,})/g, x;
  while ((x = re.exec(t))) { var v = Number(x[1].replace(/,/g, '')); amts[v] = (amts[v] || 0) + 1; }
  (t.match(/[₩￦#\\]\s*([\d]{1,3}(?:,\d{3}){2,})/g) || []).forEach(function (a) { var v = Number(a.replace(/[^\d]/g, '')); amts[v] = (amts[v] || 0) + 1; });
  if (!r.감정평가액) { var ks = Object.keys(amts).sort(function (a, b) { return amts[b] - amts[a]; }); if (ks.length) r.감정평가액 = Number(ks[0]); }
  if (r.감정평가액 && r.한글금액) r.검산 = r.감정평가액 === r.한글금액 ? '일치' : '불일치';
  else if (r.감정평가액 && (amts[r.감정평가액] || 0) >= 2) r.검산 = '일치(같은 금액 ' + amts[r.감정평가액] + '곳)';
  else if (r.감정평가액) r.검산 = '한쪽만 읽힘';
  if (!/^일치/.test(r.검산)) r.경고.push('감정평가액 ' + (r.감정평가액 ? r.감정평가액.toLocaleString('ko-KR') + '원 ' : '') + '검산 안 됨 — 원문 확인');
  m = /기\s*준\s*시\s*점[\s\S]{0,120}?(20\d{2})[.\-년]\s*(\d{1,2})[.\-월]\s*(\d{1,2})/.exec(t); if (m) r.기준시점 = docYmdKr_(m[1], m[2], m[3]);
  m = /(?:REPORT|감\s*정\s*평\s*가\s*서)\s*\n+\s*((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[^\n]{4,120})/.exec(t); if (m) r.소재지 = m[1].replace(/\s*\(구분\s*$/, '').replace(/\s+/g, ' ').trim();
  if (!r.소재지) { m = /(?:^|\n)\s*((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[^\n]{4,140}?)\s*소\s*재(?![가-힣]{0,1}지)/.exec(t.slice(0, 1500)); if (m) { var lc = m[1].replace(/\s+/g, ' ').trim(), hf = lc.split(' '); for (var k2 = 1; k2 < hf.length; k2++) if (hf.slice(0, k2).join(' ') === hf.slice(k2).join(' ')) { lc = hf.slice(0, k2).join(' '); break; } r.소재지 = lc; } }
  if (/부\s*동\s*산\s*\(?\s*토\s*지\s*[·ㆍ,]\s*건\s*물/.test(t.slice(0, 1500))) r.대상 = '토지·건물';
  m = /의\s*뢰\s*인\s*\n?\s*[:：]?\s*\n?\s*([가-힣]{2,5})/.exec(t); if (m) r.의뢰인 = m[1];
  m = /소\s*유\s*자\s*\n?\s*(?:감정평가\s*\n)?\s*([가-힣]{2,5})/.exec(t); if (m && !/감정|대상/.test(m[1])) r.소유자 = m[1];
  m = /감\s*정\s*평\s*가\s*\n?\s*목\s*적\s*\n?\s*([^\n]{2,30})/.exec(t); if (m) r.목적 = m[1].trim();
  m = /\(주\)\s*([가-힣]{2,10}감정평가법인)|([가-힣]{2,10}감정평가법인)/.exec(t); if (m) r.평가법인 = m[1] || m[2];
  try { r.비교사례 = docApprCompCases_(t, r.기준시점); } catch (e) { r.비교사례 = []; } // [2026.10.17 2차 실거래가] 거래사례 표 — 실거래가 출력물과 같은 거래 대조용
  var md = '### 감정평가서\n\n' + docMdTable_([['평가법인', r.평가법인], ['소재지', r.소재지], ['감정평가액', r.감정평가액 ? r.감정평가액.toLocaleString('ko-KR') + '원' + (/^일치/.test(r.검산) ? ' ✓(' + r.검산 + ')' : ' ⚠') : ''], ['기준시점', r.기준시점], ['의뢰인', r.의뢰인], ['소유자', r.소유자], ['목적', r.목적]])
    + (r.비교사례.length ? '\n\n거래사례(비준가액 근거): ' + r.비교사례.map(function (c) { return c.기호 + ' ' + [c.동 ? c.동 + '동' : '', c.층 != null ? c.층 + '층' : ''].filter(String).join(' ') + ' ' + c.면적 + '㎡ ' + c.금액.toLocaleString('ko-KR') + '원' + (c.시점 ? ' ' + c.시점 : '') + (c.단가 ? ' (@' + c.단가.toLocaleString('ko-KR') + ', ' + c.검산 + ')' : ''); }).join(' / ') : '')
    + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '') + '\n\n- 참고: 감정가액은 상증법 §60⑤에 따라 시가로 봄(기준금액 10억 초과는 2곳 이상 평균), 감정평가 수수료는 §25 공제(5백만원 한도)';
  return { type: 'appraisal', label: '감정평가서', result: r, md: md };
}

// [2026.10.15] 이체확인증(증권·은행 앱 출력) — 한 파일에 여러 장. 장마다 "거래일시 YYYY.MM.DD hh:mm:ss … 보내는분 ○ 받는분 ○ 이체금액 ○".
// 글자인식이 칸 순서를 섞어도(이체금액 이름표 뒤가 다른 칸) 그 장의 첫 쉼표 금액이 이체금액이다(계좌번호는 '-'라 금액으로 안 잡힘).
// 같은 이체가 두 파일에 겹쳐 있으면(목록 장 + 낱장) 거래일시·금액으로 한 번만 센다 — 합산은 쓰는 쪽(caseProcCashGift_)에서 파일을 모아서.
// [2026.10.18 정밀분석 원인8] 창구 송금의뢰 확인증·무통장 입금증("확인증(입금증, 영수증, 계산서, 전자통장거래확인증 등 겸용)") — 한 장 = 송금 한 건(보낸 분·받는 분·금액·일시).
//  예전엔 종류 규칙이 없어 대출 사용처 증빙(고객A: 합의금 370,000,000·법률대리비 11,000,000·철거비 13,200,000, 사본 4부씩)이 모두 "종류 미정"으로 버려졌다.
//  돌려주는 것: { type: 'remit', result: { 종류, 날짜, 시각, 보낸이, 받는이, 받는계좌, 금액, 은행 } } 또는 null(제목·금액·날짜가 없으면)
function docRemitConfirmParse_(text) {
  var t = String(text || ''), head = t.slice(0, 500).replace(/\s+/g, '');
  if (!/확인증\(입금증|송금의뢰확인증|송금확인증|무통장입금(?:증|표)/.test(head)) return null;
  if (/이체확인증|보내는분/.test(head) && /받는분/.test(head)) return null; // 인터넷·앱 이체확인증은 docTransferConfirmParse_
  var fl = t.replace(/\s+/g, ' ').replace(/(\d)\.(\d{3})(?=[.,\s원]|$)/g, '$1,$2').replace(/(\d)\.(\d{3})(?=[.,\s원]|$)/g, '$1,$2');
  var r = { 종류: /무\s*통\s*장/.test(t) ? '무통장 입금증' : '송금·입금 확인증', 날짜: '', 시각: '', 보낸이: '', 받는이: '', 받는계좌: '', 금액: 0, 은행: '', 경고: [] }, m;
  m = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:\s*(\d{1,2}:\d{2})(?::\d{2})?)?/.exec(fl) || /((?:19|20)\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?:\s+(\d{1,2}:\d{2})(?::\d{2})?)?/.exec(fl);
  if (m) { r.날짜 = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2); r.시각 = m[4] || ''; }
  // 금액 — "합계" 뒤 첫 금액(1만원 이상 — 송금수수료 3,000원 제외), 없으면 ₩·# 붙은 가장 큰 금액
  var amts = []; var are = /[#₩W￦]?\s*(\d{1,3}(?:,\d{3})+)/g; while ((m = are.exec(fl))) amts.push({ v: Number(m[1].replace(/,/g, '')), at: m.index, sym: /[#₩W￦]/.test(m[0]) });
  var hs = fl.search(/합\s*계/);
  var aft = hs >= 0 ? amts.filter(function (a) { return a.at > hs && a.v >= 10000; })[0] : null;
  var sym = amts.filter(function (a) { return a.sym && a.v >= 10000; }).sort(function (a, b) { return b.v - a.v; })[0];
  var amt = aft || sym || amts.filter(function (a) { return a.v >= 10000; }).sort(function (a, b) { return b.v - a.v; })[0];
  if (amt) r.금액 = amt.v;
  // 보낸 분 — 머리의 "고객A 관계인1 님"(글자인식 "넘"), 받는 분 — 입금 계좌번호 바로 뒤 이름 또는 "수취인"
  m = /([가-힣]{2,4})\s*[님넘]\s*(?:\n|$)/.exec(t) || /의\s*뢰\s*인\s*[:：]?\s*([가-힣]{2,4})/.exec(fl); if (m) r.보낸이 = m[1];
  m = /(?:수\s*취\s*인|받\s*는\s*분|입\s*금\s*받\s*는\s*분)\s*[:：]?\s*([가-힣]{2,4})/.exec(fl) || /(\d[\d-]{8,20}\d)\s*[:：]?\s*\(?\s*([가-힣]{2,4})(?=[\s(]|$)/.exec(fl) || /(?:^|\n)\s*인\s+([가-힣]{2,4})\s*(?:\n|$)/.exec(t);
  if (m) { if (m.length > 2 && m[2]) { r.받는계좌 = m[1]; r.받는이 = m[2]; } else r.받는이 = m[1]; }
  if (r.받는이 && r.받는이 === r.보낸이) r.받는이 = '';
  m = /(하나|KEB\s*하나|신한|국민|KB|우리|농협|NH|기업|IBK|SC제일|씨티|수협|새마을|신협|우체국|지역농축협)\s*(?:은행)?/.exec(fl.slice(-400)) || /(하나|신한|국민|우리|농협|기업|새마을|신협|우체국)\s*은행/.exec(fl);
  if (m) r.은행 = m[1].replace(/\s+/g, '');
  if (!r.금액 || !r.날짜) return null;
  if (!r.받는이) r.경고.push('받는 분 이름을 읽지 못함 — 원문 확인');
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  return { type: 'remit', label: r.종류, result: r, md: '### ' + r.종류 + '\n\n' + docMdTable_([['일시', r.날짜 + (r.시각 ? ' ' + r.시각 : '')], ['보낸 분', r.보낸이], ['받는 분', r.받는이 + (r.받는계좌 ? '(' + r.받는계좌 + ')' : '')], ['금액', won(r.금액)], ['은행', r.은행]]) + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '') };
}

// [2026.10.18 정밀분석 원인8] 사업용 재무상태표(대차대조표) — 부채 줄(장·단기차입금·임대보증금·미지급금·예수금·부가세예수금)과 현금을 한 줄씩(당기 금액).
//  예전엔 종류 규칙이 없어 피상속인 공동사업의 장기차입금 360,000,000·부가세예수금 5,031,440·예수금 76,530이 어디에도 안 갔다(고객A 재무제표_고객A 피상속인부동산_202512).
//  표 글자가 "장 기 차 입 금 360,000,000 360,000,000"처럼 띄어 쓰여 나와 과목 이름은 글자 사이 공백을 허용해 찾는다. 첫 금액 = 당기(오른쪽은 전기)
function docFinStmtParse_(text) {
  var t = String(text || ''), head = t.slice(0, 400).replace(/\s+/g, '');
  if (!/재무상태표|대차대조표/.test(head)) return null;
  var fl = t.replace(/\s+/g, ' ');
  var sp = function (w) { return w.split('').join('\\s*'); };
  var r = { 종류: '재무상태표', 회사: '', 기준일: '', 줄: [], 경고: [] }, m;
  m = /회\s*사\s*명\s*[:：]\s*([^\s(]{2,30})/.exec(fl); if (m) r.회사 = m[1];
  m = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*현\s*재/.exec(fl); if (m) r.기준일 = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  var used = fl;
  [['부가세예수금', '공과금'], ['유동성장기부채', '차입금'], ['장기차입금', '차입금'], ['단기차입금', '차입금'], ['임대보증금', '보증금'], ['미지급비용', '미지급'], ['미지급금', '미지급'], ['선수금', '선수금'], ['예수금', '공과금'], ['현금', '현금']].forEach(function (a) {
    var re = new RegExp('(?:^|[^가-힣])' + sp(a[0]) + '\\s*([\\d,]{1,15}\\d)'), x = re.exec(used);
    if (!x) return;
    var v = Number(x[1].replace(/,/g, ''));
    used = used.slice(0, x.index) + ' '.repeat(x[0].length) + used.slice(x.index + x[0].length); // 같은 글자를 다른 과목(예수금 ⊂ 부가세예수금)이 다시 잡지 않게
    if (v > 0) r.줄.push({ 과목: a[0], 구분: a[1], 금액: v });
  });
  if (!r.줄.length) return null;
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  return { type: 'finstmt', label: '재무상태표', result: r, md: '### 재무상태표' + (r.회사 ? '(' + r.회사 + ')' : '') + (r.기준일 ? ' — ' + r.기준일 + ' 현재' : '') + '\n\n| 과목 | 당기 금액 |\n|---|---|\n' + r.줄.map(function (q) { return '| ' + q.과목 + ' | ' + won(q.금액) + ' |'; }).join('\n') };
}

function docTransferConfirmParse_(t) {
  if (!/이\s*체\s*확\s*인\s*증|이\s*체\s*내\s*역\s*정\s*보/.test(t) || !/보\s*내\s*는\s*분/.test(t) || !/받\s*는\s*분/.test(t)) return null;
  // [2026.10.15] 은행 앱 화면(이체금액 → 이체일시 → 보내는 분 순서)도 — "이체일시"를 거래 시작으로, 금액이 날짜 앞에 있으면 아래에서 앞쪽도 본다
  var re = /(?:거\s*래|이\s*체)\s*일\s*시[\s\S]{0,30}?(20\d{2})[.\-](\d{2})[.\-](\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/g, x, starts = [];
  while ((x = re.exec(t))) starts.push({ at: x.index, d: x[1] + '-' + x[2] + '-' + x[3], tm: x[4] });
  var r = { 종류: '이체확인증', 은행: '', 예금주: '', 계좌번호: '', 거래: [], 경고: [], 이체확인증: true };
  var seen = {};
  var push = function (g) { var k = g.날짜 + ' ' + g.시각 + ' ' + g.금액; if (seen[k]) return; seen[k] = true; r.거래.push(g); };
  // [2026.10.15] 서버 글자인식은 칸 순서를 섞는다(실사건: "거래일시 / 출금계좌번호 / 보내는분 고객K / 이체금액 260,000,000 / 2026.03.24 11:17:45" —
  //  날짜가 금액 뒤에 와서 아래 "거래일시 30자 안 날짜" 규칙이 5장 중 3장을 놓쳤다). 장("이체내역 정보")마다 잘라 그 장 안의 날짜·시각·보내는분·받는분·이체금액을 찾는다.
  t.split(/이\s*체\s*내\s*역\s*정\s*보/).forEach(function (blk) {
    if (!/보\s*내\s*는\s*분/.test(blk) || !/받\s*는\s*분/.test(blk)) return;
    var dt = /(20\d{2})[.\-](\d{2})[.\-](\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/.exec(blk);
    var from = /보\s*내\s*는\s*분\s*\n*\s*([가-힣]{2,5})/.exec(blk), to = /받\s*는\s*분\s*\n*\s*([가-힣]{2,5})/.exec(blk);
    var am = /이\s*체\s*금\s*액\s*\n*\s*(\d{1,3}(?:,\d{3})+)/.exec(blk) || /(\d{1,3}(?:,\d{3})+)/.exec(blk.replace(/\d{2,6}-\d{2,6}-\d{3,8}/g, ' '));
    if (!dt || !to || !am) return;
    var memo = /받\s*는\s*[통동]\s*장\s*메\s*모\s*\n*\s*(?:\d+\s*\n+\s*)?([가-힣][^\n]{0,19})/.exec(blk);
    push({ 날짜: dt[1] + '-' + dt[2] + '-' + dt[3], 시각: dt[4], 내용: '이체' + (from ? ' ' + from[1] : ''), 금액: Number(am[1].replace(/,/g, '')), 잔액: null, 적요: memo ? memo[1].trim() : '', 보낸이: from ? from[1] : '', 받는이: to[1], 입금: true });
  });
  // 이체 목록 장("총 이체건 : N건 · 총 이체금액") — 줄마다 날짜 / 은행 / 받는 분 / 금액 / 시각 / 계좌 / 받는통장메모. 보내는 분 칸이 없어 낱장의 보낸 분(한 사람일 때)을 쓴다.
  var tot = /총\s*이\s*[체제]\s*건\s*[:：]?\s*(\d+)\s*건[\s\S]{0,20}?총\s*이\s*[체제]\s*금\s*액\s*[:：]?\s*([\d,]+)/.exec(t);
  if (tot) {
    var head = t.slice(0, tot.index), rows = [], rr = /(?:^|\n)\s*(20\d{2})[.\-](\d{2})[.\-](\d{2})\s*(?=\n)/g, y;
    while ((y = rr.exec(head))) rows.push({ at: y.index, d: y[1] + '-' + y[2] + '-' + y[3] });
    var senders = r.거래.map(function (g) { return g.보낸이; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    rows.forEach(function (row, i) {
      var seg = head.slice(row.at, i + 1 < rows.length ? rows[i + 1].at : head.length);
      var amt = /(\d{1,3}(?:,\d{3}){2,})/.exec(seg), tm = /(\d{1,2}:\d{2}:\d{2})/.exec(seg);
      var nm = seg.replace(/[가-힣]+은행|우리|정상|이[체처]확인증|수수료|처리결과/g, ' ').match(/[가-힣]{2,6}/g) || [];
      if (!amt || !tm) return;
      push({ 날짜: row.d, 시각: tm[1], 내용: '이체(목록)', 금액: Number(amt[1].replace(/,/g, '')), 잔액: null, 적요: nm[1] || '', 보낸이: senders.length === 1 ? senders[0] : '', 받는이: nm[0] || '', 입금: true, 목록: true });
    });
    r.목록합계 = Number(tot[2].replace(/,/g, '')); r.목록건수 = Number(tot[1]);
  }
  if (!starts.length && !r.거래.length) return null;
  starts.forEach(function (st, i) {
    var seg = t.slice(st.at, i + 1 < starts.length ? starts[i + 1].at : Math.min(t.length, st.at + 900));
    var from = /보\s*내\s*는\s*분\s*\n*\s*([가-힣]{2,5})/.exec(seg), to = /받\s*는\s*분\s*\n*\s*([가-힣]{2,5})/.exec(seg);
    var am = /이\s*체\s*금\s*액\s*\n*\s*(\d{1,3}(?:,\d{3})+)/.exec(seg) || (starts.length === 1 && /이\s*체\s*금\s*액[^\d]{0,20}?(\d{1,3}(?:,\d{3})+)/.exec(t.slice(Math.max(0, st.at - 200), st.at))) || /(\d{1,3}(?:,\d{3})+)/.exec(seg);
    if (!am || !to) return;
    var amt = Number(am[1].replace(/,/g, '')), k = st.d + ' ' + st.tm + ' ' + amt;
    if (seen[k]) return; seen[k] = true;
    var memo = /받\s*는\s*[통동]\s*장\s*메\s*모\s*\n*\s*([^\n]{1,20})/.exec(seg);
    r.거래.push({ 날짜: st.d, 시각: st.tm, 내용: '이체' + (from ? ' ' + from[1] : ''), 금액: amt, 잔액: null, 적요: memo ? memo[1].trim() : '', 보낸이: from ? from[1] : '', 받는이: to[1], 입금: true });
  });
  if (!r.거래.length) return null;
  var tos = r.거래.map(function (g) { return g.받는이; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
  if (tos.length === 1) r.예금주 = tos[0];
  var won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
  var md = '### 이체확인증\n\n| 거래일시 | 보낸 분 | 받는 분 | 이체금액 | 받는 통장 메모 |\n|---|---|---|---|---|\n'
    + r.거래.map(function (g) { return '| ' + [g.날짜 + ' ' + g.시각, g.보낸이, g.받는이, won(g.금액), g.적요].map(function (v) { return String(v).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n');
  return { type: 'banktx', label: '이체확인증', result: r, md: md };
}

// [2026.10.17 조사 보고 — 금융재산 계좌별 대조] 거래내역 증명서·거래내역 조회 출력물(새마을금고 "회원 거래계좌별 내역 증명서", 은행 "기간별(입·출금) 거래내역",
//  "요구불계좌거래내역조회", "거래후잔액" 칸이 있는 거래내역) — 예전엔 예금주 칸이 없어 종류 없음으로 버려졌다(고객C 새마을금고).
//  거래 줄마다 거래금액·거래 뒤 잔액을 읽되, 글자인식이 칸을 섞으므로 "앞 줄 잔액 ± 이 줄 금액 = 이 줄 잔액"으로 검산된 잔액만 쓴다(숫자를 지어내지 않음).
//  상속에서는 개시일 직전 줄의 잔액이 그 계좌의 개시일 잔액(조회기간이 개시일을 지나는 서류만 — finHistBalanceAt_)
function docAcctHistoryParse_(t) {
  var head = t.slice(0, 700);
  if (!/거\s*래\s*계\s*좌\s*별\s*내\s*역|기\s*간\s*별\s*\(?\s*입\s*[·ㆍ.]?\s*출\s*금\s*\)?\s*거\s*래\s*내\s*역|요\s*구\s*불\s*계\s*좌\s*거\s*래\s*내\s*역|거\s*래\s*내\s*역\s*(?:조\s*회|증\s*명|확\s*인)|거\s*래\s*후\s*잔\s*액|남\s*은\s*금\s*액/.test(head)) return null;
  var ymd = function (y, mo, d) { return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2); };
  var r = { 종류: '거래내역(잔액 포함)', 은행: '', 기관: '', 예금주: '', 계좌번호: '', 거래: [], 경고: [], 거래내역서: true };
  var m = /(새마을\s*금고|신\s*협|신용협동조합|[가-힣]{2,6}농협|농협|우체국|수협|(?:신한|국민|KB국민|우리|하나|기업|IBK기업|SC제일|씨티|카카오|케이|토스|부산|대구|경남|광주|전북|제주)\s*(?:은행|뱅크)?)/.exec(t);
  if (m) { r.은행 = m[1].replace(/\s+/g, ''); r.기관 = finOrg_(r.은행); }
  m = /계\s*좌\s*번\s*호\s*[:：]?\s*\[?\s*\n?\s*([\d*]{2,6}(?:-[\d*]{1,8}){1,4})/.exec(t) || /([\d]{3,6}-[\d*]{2,8}-[\d*]{2,8}(?:-\d{1,4})?)/.exec(head);
  if (m) r.계좌번호 = m[1];
  // [2026.10.18 정밀분석 원인2] 가려진 이름(구**)도 예금주로, 칸 이름(신규일·만기일 등)은 이름이 아님 — 계좌 주인 대조(피상속인 계좌인지)에 쓴다. 주민번호 앞자리도 함께(이름이 빠진 팩스 사본)
  m = /(?:고\s*객\s*명|예\s*금\s*주)\s*[:：]?\s*\n?\s*\[?\s*([가-힣][가-힣*＊]{1,4})/.exec(t);
  if (m && /^(신규|만기|계좌|과목|주민|해지|거래|상품|예금|구분|성명|번호)/.test(m[1])) m = null;
  m = m || /\]\s*\[\s*([가-힣]{2,5})\s*\]/.exec(head) || /(?:^|\n)\s*([가-힣]{2,4})\s*귀\s*하/.exec(head);
  if (m) r.예금주 = m[1];
  m = /(?:주\s*민|사\s*업\s*자)[^\n\d]{0,14}\n?\s*(\d{6})\s*-\s*[\d*＊]/.exec(t.slice(0, 1500)); if (m) r.주민앞 = m[1];
  // 조회기간 — "2015년 02월 16일부터 2025 년 02월 16일까지", "조회기간: 2016/01/19 — 2026/01/19", "[20131118] ~ [20250218]", "2015-11-02 ~ 2026-01-15"
  var D = '((?:19|20)\\d{2})\\s*[-./년]\\s*(\\d{1,2})\\s*[-./월]\\s*(\\d{1,2})\\s*일?|\\[?\\s*((?:19|20)\\d{2})(\\d{2})(\\d{2})\\s*\\]?';
  m = new RegExp('(?:' + D + ')\\s*(?:부\\s*터|~|∼|—|–|-)\\s*\\n?\\s*(?:' + D + ')').exec(t.slice(0, 1500));
  if (m) { r.기간시작 = m[1] ? ymd(m[1], m[2], m[3]) : ymd(m[4], m[5], m[6]); r.기간끝 = m[7] ? ymd(m[7], m[8], m[9]) : ymd(m[10], m[11], m[12]); }
  m = /발\s*급\s*일\s*현\s*재\s*잔\s*액\s*\n?\s*([\d,]+)/.exec(t); if (m) r.발급일잔액 = Number(m[1].replace(/,/g, ''));
  // 거래 줄 — 날짜로 시작하는 덩어리. 조회기간·발급일·신규일 같은 머리 날짜는 뺀다
  var re = /((?:19|20)\d{2})[-./](\d{2})[-./](\d{2})/g, x, rows = [];
  while ((x = re.exec(t))) {
    var before = t.slice(Math.max(0, x.index - 16), x.index), after = t.slice(re.lastIndex, re.lastIndex + 6);
    if (/(조\s*회|기\s*간|일\s*자\s*[:：]|일\s*시|발\s*급|발\s*행|출\s*력|신\s*규\s*일|만\s*기\s*일|해\s*지\s*일|현\s*재|현\s*재\s*시\s*간|[~∼—–]\s*\[?|\d\.?\s*-)\s*\n?\s*$/.test(before) || /^\s*\]?\s*(?:~|∼|—|–|부\s*터|까\s*지)/.test(after)) continue;
    var dd = ymd(x[1], x[2], x[3]);
    if (r.기간끝 && dd > r.기간끝) continue; // 조회기간 뒤 날짜는 발급·출력 일시(쪽 머리) — 거래 줄이 아님
    if (/^[^\n\d]{0,4}\d{1,2}:\d{2}(?::\d{2})?[^\n]{0,6}현\s*재|^[^\n]{0,10}현\s*재\s*(?:시\s*간|잔\s*액)/.test(t.slice(re.lastIndex, re.lastIndex + 24))) continue; // [2026.10.18] 화면 머리의 "2026.03.03 10:12 현재" — 거래 줄이 아님(고객B 우체국: 현재잔액으로 가짜 줄)
    rows.push({ at: x.index, end: re.lastIndex, d: dd });
  }
  // [2026.10.18 3차 수정 K] 팩스형 은행 거래내역(머리 "거래일자 거래시각 거래종류 입지내역 적요 통화 거래금액 거래후잔액 단말 거래점 상대은행 상대계좌") —
  //  단말번호(Y014·YO14·Y006)·거래점 번호(0053·0022)를 금액으로 읽어 잔액 14·53 같은 가짜 사슬이 생겼다(고객A 고객A 관계인1 대출금계좌 팩스 8쪽: 256줄 중 금액 있는 줄 58).
  //  ① 단말·거래점 번호를 숫자 후보에서 뺀다(잔액에 붙어 읽힌 "1,432,4580080"도 떼어 냄), 점으로 읽힌 쉼표("3.902.458")는 쉼표로, 점·줄표 줄("....-9.768,260")의 '-'는 부호가 아님
  //  ② 거래종류 칸(입금/지급 — 팩스 글자 "임금"/"지금")이 방향, 통화(KRW) 뒤 첫 금액이 거래금액, 둘째가 거래후잔액 — 아래 "구간 맞춤"에 쓴다
  var faxCols = (function (h) { return /거래종류/.test(h) && /거래금액/.test(h) && /거래후잔액/.test(h) && /단말/.test(h); })(t.slice(0, 3000).replace(/\s+/g, ''));
  rows.forEach(function (row, i) {
    var seg = t.slice(row.end, i + 1 < rows.length ? rows[i + 1].at : Math.min(t.length, row.end + 300));
    // [2026.10.18 정밀분석 원인2] 시각 줄(사슬 검산 뒤 다음 거래와 짝지을 때 씀)·마이너스 잔액 부호(대출·마이너스 통장 "-5,712,751")를 지킨다
    var tmm = /(?:^|[^\d:])(\d{1,2}:\d{2}(?::\d{2})?)(?![\d:])/.exec(seg.slice(0, 40)); row.tm = tmm ? tmm[1] : '';
    var clean = seg.replace(/\d{1,2}:\d{2}(?::\d{2})?/g, ' ').replace(/[\d*]+(?:-[\d*]+){1,}/g, ' ');
    if (faxCols) {
      clean = clean.replace(/[.\-_]{2,}/g, ' ').replace(/(\d)\.(\d{3})(?![\d])/g, '$1,$2').replace(/(\d)\.(\d{3})(?![\d])/g, '$1,$2')
        .replace(/(\d{1,3}(?:,\d{3})+)(?=0\d{3}(?![\d,]))/g, '$1 ')
        .replace(/(^|[^\dA-Za-z,])[YＹ]\s?[O0o]?\d{2,3}(?![\d,])/g, '$1 ').replace(/(^|[^\d,])0\d{3}(?![\d,])/g, '$1 ');
      var dw = /(입\s*금|임\s*금)|(지\s*급|지\s*금)/.exec(clean.slice(0, 60));
      row.faxDir = dw ? (dw[1] ? true : false) : null;
    }
    row.seq = []; var nre = /(^|[^\d,\-])(-\s?)?(\d{1,3}(?:,\d{3})+|\d{1,10})(?![\d,])/g, nm0;
    while ((nm0 = nre.exec(clean)) && row.seq.length < 12) row.seq.push((nm0[2] ? -1 : 1) * Number(nm0[3].replace(/,/g, '')));
    if (faxCols) { var cm = clean.match(/(?:^|[^\d,])\d{1,3}(?:,\d{3})+(?![\d,])/g) || []; row.faxNums = cm.slice(0, 2).map(function (s) { return Number(s.replace(/[^\d]/g, '')); }); }
    var nums = row.seq.map(function (v) { return Math.abs(v); }).concat(row.seq.filter(function (v) { return v < 0; }));
    var seen = {}; row.nums = nums.filter(function (v) { if (seen[v]) return false; seen[v] = 1; return true; }).slice(0, 14);
    row.memo = (seg.match(/[가-힣][가-힣()·:]{1,20}/g) || []).slice(0, 3).join(' ');
  });
  if (rows.length < 2) return null;
  // 시간 순서로(최근 일자부터 적힌 서류는 뒤집는다)
  if (rows[0].d > rows[rows.length - 1].d) rows.reverse();
  // [2026.10.18 정밀분석 원인2 — 금액은 줄에 적힌 칸에서, 잔액 사슬은 검산에만] 머리글 칸 순서(입금·출금·잔액 / 거래금액·잔액)가 보이면 줄마다 그 순서대로 금액을 읽고
  //  "앞 잔액 − 출금 + 입금 = 잔액"으로 검산만 한다. 예전엔 사슬이 고른 잔액의 차이를 금액으로 써서 칸을 잘못 고르면 서류에 없는 금액이 나왔다(고객B 우체국: −60,000,000 출금이 +260,511 입금으로).
  //  절반 넘는 줄이 검산될 때만 이 방식을 쓰고(글자인식이 칸 순서를 섞은 서류는 아래 사슬 방식), 검산 안 되는 줄도 버리지 않고 적힌 금액 그대로 "검산 안 됨"으로 남긴다
  var at0 = Math.min.apply(null, rows.map(function (row) { return row.at; })), hseg = t.slice(Math.max(0, at0 - 400), at0); // 글에서 맨 앞 거래 줄 바로 위(최신순 서류는 뒤집기 전 첫 줄)
  var lastAt = function (re) { var g = new RegExp(re.source, 'g'), mm, at = -1; while ((mm = g.exec(hseg))) { at = mm.index; if (!mm[0]) g.lastIndex++; } return at; }; // 거래 줄에 가장 가까운 머리글("발급일 현재 잔액"·"합계액 출금" 같은 위쪽 낱말 말고)
  var pos = [['in', lastAt(/입\s*금\s*(?:금\s*)?액|맡\s*기\s*신|입\s*금(?=[\s|(]|$)/)], ['out', lastAt(/출\s*금\s*(?:금\s*)?액|찾\s*으\s*신|지\s*급\s*(?:금\s*)?액|출\s*금(?=[\s|(]|$)/)], ['bal', lastAt(/거\s*래\s*후\s*잔\s*액|잔\s*액|남\s*은\s*금\s*액/)], ['amt', lastAt(/거\s*래\s*금\s*액/)]]
    .filter(function (q) { return q[1] >= 0; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (q) { return q[0]; });
  var hasIO = pos.indexOf('in') !== -1 && pos.indexOf('out') !== -1;
  if (pos.indexOf('bal') !== -1 && (hasIO || pos.indexOf('amt') !== -1)) {
    var cols = hasIO ? pos.filter(function (k) { return k !== 'amt'; }) : pos.filter(function (k) { return k === 'amt' || k === 'bal'; });
    var P = rows.map(function (row) {
      if (row.seq.length < cols.length) return null;
      var o = { out: 0, inn: 0, amt: null, bal: null };
      cols.forEach(function (k, j) { var v = row.seq[j]; if (k === 'in') o.inn = Math.abs(v); else if (k === 'out') o.out = Math.abs(v); else if (k === 'amt') o.amt = Math.abs(v); else o.bal = v; });
      if (o.out && o.inn) return null; // 한 줄에 출금·입금이 둘 다 — 칸을 잘못 짚은 것
      // [2026.10.18 3차 수정 K] 팩스형 — 잔액 칸이 1~99원이거나, 99원 이하 금액 뒤 잔액 0은 깨진 글자 조각("1000:000"의 "10"·"0")
      if (faxCols && o.bal !== null && ((o.bal !== 0 && Math.abs(o.bal) < 100) || (o.bal === 0 && (o.amt !== null ? o.amt : o.inn || o.out) < 100))) return null;
      return o;
    });
    var fitP = function (p, q) { if (!p || !q || p.bal === null || q.bal === null) return null; var dl = q.bal - p.bal; if (q.amt !== null) return dl === q.amt ? 'in' : dl === -q.amt ? 'out' : false; return dl === q.inn - q.out && (q.inn || q.out) ? (q.inn ? 'in' : 'out') : false; };
    var okP = 0, fits = rows.map(function () { return null; });
    for (var pi = 1; pi < rows.length; pi++) { var fr = fitP(P[pi - 1], P[pi]); if (fr === null) continue; fits[pi] = fr; if (fr) okP++; }
    // 줄마다 머리글 칸 값 — 아래 사슬 검산과 합친다(사슬로 검산된 줄은 사슬 값, 아니면 머리글 칸으로 검산된 값, 둘 다 안 되면 적힌 금액을 "검산 안 됨"으로)
    if (okP >= 1) rows.forEach(function (row, i) {
      var q = P[i]; if (!q) return;
      var dir = q.amt !== null ? (fits[i] === 'in' ? true : fits[i] === 'out' ? false : null) : (q.inn ? true : q.out ? false : null);
      row.pos = { amt: q.amt !== null ? q.amt : (q.inn || q.out) || null, dir: dir, bal: q.bal, balOk: !!(q.bal !== null && (fits[i] || (i + 1 < rows.length && fits[i + 1]))), fit: !!fits[i],
        clean: row.seq.length === cols.length && hasIO && okP >= 2 }; // 줄의 숫자 개수가 머리글 칸 수와 딱 맞음(입금·출금 중 하나는 0) — 그 줄에 적힌 칸 값이 곧 금액(사슬이 안 이어져도)
    });
  }
  // 검산 사슬 — L[k][b] = 잔액 b로 끝나는, 앞 줄과 "잔액 차이 = 이 줄 금액"으로 이어진 가장 긴 사슬 길이
  var L = rows.map(function () { return {}; });
  // [2026.10.18 정밀분석 원인2] 한 글자를 금액과 잔액으로 동시에 쓰지 않는다 — 같은 값이 그 줄에 두 번 적혀 있을 때만 금액 = 잔액을 허용,
  //  입금·출금 두 칸 서식에서 0은 빈 칸 표시이므로 0이 두 번 있어야 잔액 0(해지)으로 본다(고객B 우체국: 50,000,000 출금을 잔액 50,000,000·0으로 이어 −110,260,511·+260,511을 지어냄)
  var twoCol = /입\s*금[\s\S]{0,40}출\s*금|출\s*금[\s\S]{0,40}입\s*금|맡\s*기\s*신[\s\S]{0,40}찾\s*으\s*신|찾\s*으\s*신[\s\S]{0,40}맡\s*기\s*신/.test(t.slice(0, 3000));
  var cntIn = function (row, v) { return row.seq.filter(function (x) { return Math.abs(x) === Math.abs(v); }).length; };
  //  (0 하나뿐인 줄의 잔액 0은 그 줄에 다른 잔액 후보가 하나도 없을 때만 — 해지 줄의 잔액 0이 글자인식에서 빠진 고객C 새마을금고)
  var stepOk = function (row, b, a) { if (a === Math.abs(b) && cntIn(row, b) < 2) return false; if (b === 0 && twoCol && cntIn(row, 0) < 2 && !row.zeroOk) return false; return true; };
  // [2026.10.18 3차 수정 K] 팩스형 — 1~99원 잔액 마디는 칸 조각(쪽 번호·거래점 끝자리 "16"·"10")이지 잔액이 아니다(이자 63원 같은 작은 금액은 금액으로는 그대로 받음)
  var tinyBal = function (v) { return faxCols && v !== 0 && Math.abs(v) < 100; };
  rows.forEach(function (row, k) {
    if (!k) return;
    var prev = rows[k - 1];
    var fill = function () {
      row.nums.forEach(function (b) {
        prev.nums.forEach(function (p) {
          var a = Math.abs(b - p);
          if (!a || row.nums.indexOf(a) === -1 || (a === b && p === 0 && !(L[k - 1][0] >= 1)) || !stepOk(row, b, a) || tinyBal(b) || tinyBal(p)) return;
          var len = (L[k - 1][p] || 0) + 1;
          if (!(L[k][b] >= len)) L[k][b] = len;
        });
      });
    };
    fill();
    if (!Object.keys(L[k]).length && twoCol) { row.zeroOk = true; fill(); }
  });
  // 뒤에서부터 가장 긴 사슬을 따라 잔액을 정한다(사슬이 끊긴 곳(쪽 바뀜·흐린 줄)은 그 앞에서 새로 시작)
  var bal = rows.map(function () { return null; }), k = rows.length - 1;
  while (k > 0) {
    var bestB = null, bestL = 0;
    Object.keys(L[k]).forEach(function (b) { if (L[k][b] > bestL) { bestL = L[k][b]; bestB = Number(b); } });
    if (bestB === null) { k--; continue; }
    bal[k] = bestB;
    while (k > 0 && bal[k] !== null) {
      var cur = bal[k], need = L[k][cur] - 1, pick = null;
      rows[k - 1].nums.forEach(function (p) { var a = Math.abs(cur - p); if (pick === null && a && rows[k].nums.indexOf(a) !== -1 && stepOk(rows[k], cur, a) && !tinyBal(p) && (L[k - 1][p] || 0) === need) pick = p; });
      if (pick === null) break;
      bal[k - 1] = pick; k--;
      if (need === 0) break;
    }
    k--;
  }
  var ok = 0, posUsed = 0;
  rows.forEach(function (row, i) {
    var b = bal[i], p = i > 0 ? bal[i - 1] : null;
    var amt = b !== null && p !== null ? Math.abs(b - p) : null, dir = amt !== null ? b > p : null, chk = b !== null, shown;
    // [2026.10.18] 사슬로 금액을 못 정한 줄 — 머리글 칸 값이 있으면 그 줄에 적힌 금액(검산되면 잔액도), 사슬과 칸 값이 어긋나면 사슬(검산된 쪽)
    //  칸 값도 검산(앞 줄과 맞음·앞뒤 줄과 잔액이 이어짐)되거나 사슬 잔액과 같은 칸일 때만 — 칸을 잘못 짚은 숫자(거래국 번호 등)를 금액으로 쓰지 않는다
    if (row.pos && row.pos.clean && row.pos.amt && !(amt !== null && b !== null && b === row.pos.bal && amt === row.pos.amt)) {
      // 칸이 깨끗한 줄 — 적힌 칸 값(입금·출금·잔액, 마이너스 부호 그대로)을 쓰고, 사슬은 검산에만. 잔액이 앞뒤 줄과 이어지지 않으면 "검산 안 됨"(잔액 비움·표시만)
      //  고객Q 마이너스 통장(출금만 걸러 찍은 출력물): 사슬이 "+88,000 잔액 1,264,415"처럼 부호·방향을 지어냈다
      amt = row.pos.amt; dir = row.pos.dir; posUsed++;
      const balV = row.pos.balOk || (b !== null && b === row.pos.bal);
      b = balV ? row.pos.bal : null; shown = balV ? undefined : row.pos.bal;
      chk = row.pos.fit || balV;
    } else if (row.pos && (amt === null || (b === null && row.pos.balOk)) && (row.pos.fit || row.pos.balOk || (b !== null && row.pos.bal === b))) {
      if (row.pos.amt) { amt = row.pos.amt; dir = row.pos.dir; posUsed++; }
      if (b === null && row.pos.balOk) b = row.pos.bal; else if (b === null) shown = row.pos.bal;
      chk = row.pos.fit || chk;
    }
    // [2026.10.18 정밀분석 원인13] 칸 위치 규칙 먼저 — 칸이 깨끗하고 앞 줄 잔액과 검산된 줄은 방향(입금·출금)도 칸대로. 금액·잔액은 사슬과 같아도
    //  사슬이 앞 줄 잔액을 다른 숫자로 이어 방향을 뒤집었다(창구 현금출금 20,000,000원이 "입금"으로 — 잔액 70,000,000 → 50,000,000인데)
    if (row.pos && row.pos.clean && row.pos.fit && row.pos.dir !== null && amt === row.pos.amt && dir !== row.pos.dir) dir = row.pos.dir;
    // [2026.10.18 3차 수정 K] 팩스형 — 사슬은 칸 위치를 안 봐서 금액과 잔액을 뒤바꿔 이을 수 있다(151,544,242 − 87,544,242 = 64,000,000: 지급 64,000,000·잔액 87,544,242 줄이
    //  "지급 87,544,242·잔액 64,000,000"으로). 칸 위치(거래금액·거래후잔액)로도 앞 줄과 검산되고 앞 줄 잔액이 같으면 칸 위치를 따른다
    var prevB = i > 0 ? r.거래[i - 1].잔액 : null;
    if (faxCols && row.pos && row.pos.amt && row.pos.bal !== null && b !== null && b !== row.pos.bal && prevB !== null && prevB !== undefined && Math.abs(row.pos.bal - prevB) === row.pos.amt) {
      amt = row.pos.amt; dir = row.pos.bal > prevB; b = row.pos.bal; shown = undefined; chk = true;
    }
    if (b !== null) ok++;
    r.거래.push({ 날짜: row.d, 시각: row.tm, 내용: row.memo.split(' ')[0] || '', 금액: amt, 잔액: b, 잔액표시: shown, 적요: row.memo, 입금: amt !== null ? dir : null, 검산: chk, 출금액: amt !== null && dir === false ? amt : 0, 입금액: amt !== null && dir === true ? amt : 0 });
  });
  // [2026.10.18 3차 수정 K] 팩스형 — 칸 값(거래종류 방향·거래금액·거래후잔액)으로 줄을 채우고 "구간 맞춤"으로 검산한다.
  //  팩스 글자는 잔액 칸이 한두 자씩 깨져(1,768,260 → "1,708,200") 줄마다 "앞 잔액 ± 금액 = 잔액"이 거의 안 맞지만, 거래금액 칸은 대체로 온전하다.
  //  두 줄의 잔액 A·B가 읽히고 그 사이 줄들의 (방향 ± 거래금액) 합이 정확히 B − A이면 사이 줄의 금액·방향이 모두 맞은 것 — 사이 잔액은 A + 누적합(깨진 잔액 글자 대신).
  //  구간이 안 맞는 줄은 적힌 칸 값 그대로 "검산 안 됨"(잔액은 표시만). 방향 낱말이나 금액·잔액 두 칸 중 하나가 안 읽힌 줄은 비워 둔다(지어내지 않음)
  if (faxCols) {
    var G = r.거래, faxFit = 0, faxRaw = 0;
    rows.forEach(function (rw) { rw.fa = rw.faxNums && rw.faxNums.length === 2 && rw.faxDir !== null && rw.faxNums[0] ? { amt: rw.faxNums[0], bal: rw.faxNums[1], dir: rw.faxDir } : null; });
    var fAmt = function (i) { var g = G[i], f = rows[i].fa; if (g.검산 && g.금액 != null && g.입금 !== null) return (g.입금 ? 1 : -1) * g.금액; return f ? (f.dir ? 1 : -1) * f.amt : null; };
    var fBal = function (i) { if (G[i].검산 && G[i].잔액 != null) return G[i].잔액; var f = rows[i].fa; return f ? f.bal : G[i].잔액 != null ? G[i].잔액 : null; };
    for (var a0 = 0; a0 < G.length; a0++) {
      var A0 = fBal(a0); if (A0 === null) continue;
      for (var b0 = a0 + 1, sum0 = 0; b0 < G.length && b0 - a0 <= 40; b0++) {
        var s0 = fAmt(b0); if (s0 === null) break;
        sum0 += s0;
        if (fBal(b0) !== A0 + sum0) continue;
        // 사이에 이미 검산된 줄이 있으면 그 잔액과 누적합이 같아야(다르면 이 구간은 우연히 맞은 것 — 넘어감)
        var run = A0, agree = true;
        for (var c1 = a0 + 1; c1 < b0; c1++) { run += fAmt(c1); if (G[c1].검산 && G[c1].잔액 != null && G[c1].잔액 !== run) agree = false; }
        if (!agree) continue;
        run = A0;
        if (G[a0].잔액 == null) { G[a0].잔액 = A0; G[a0].잔액표시 = undefined; }
        for (var c0 = a0 + 1; c0 <= b0; c0++) {
          var sv0 = fAmt(c0); run += sv0;
          var gg = G[c0]; if (!gg.검산) faxFit++;
          gg.금액 = Math.abs(sv0); gg.입금 = sv0 > 0; gg.출금액 = sv0 < 0 ? -sv0 : 0; gg.입금액 = sv0 > 0 ? sv0 : 0; gg.잔액 = run; gg.잔액표시 = undefined; gg.검산 = true;
        }
        a0 = b0 - 1; break;
      }
    }
    // 구간이 안 맞는 줄의 칸 글자는 금액으로 쓰지 않고 출처 단 후보로만(팩스 글자 금액은 "i9,000"·"$1,000"처럼 깨진 것이 많아 인출 집계(§15)에 넣으면 틀린 합이 된다)
    G.forEach(function (g, i) {
      var f = rows[i].fa; if (!f || g.검산 || g.금액 != null) return;
      g.금액후보 = f.amt; g.입금후보 = f.dir; if (g.잔액 == null && g.잔액표시 == null) g.잔액표시 = f.bal; faxRaw++;
    });
    ok = G.filter(function (g) { return g.잔액 !== null && g.잔액 !== undefined; }).length;
    if (faxFit) { r.서식 = '팩스 거래내역(거래금액·거래후잔액 칸 + 구간 맞춤)'; r.팩스 = { 구간맞춤: faxFit, 칸값만: faxRaw }; posUsed = posUsed || 1; }
  }
  if (posUsed && !r.서식) r.서식 = '잔액 사슬 + 머리글 칸';
  if (ok < 3) return null; // 검산되는 잔액이 거의 없으면 이 서식이 아님 — 다른 규칙에 넘긴다
  r.검산줄 = ok;
  // 검산 안 된 줄은 잔액을 비워 둘 뿐 값을 지어내지 않으므로 ⚠(확인 질문)가 아니라 참고 — 개시일 잔액은 finHistBalanceAt_가 그 앞뒤 줄이 검산될 때만 쓴다
  r.참고 = ok < rows.length ? ['거래 ' + rows.length + '줄 중 ' + ok + '줄 잔액 검산됨(앞 잔액 ± 금액 = 잔액) — 나머지 줄은 글자인식이 흐려 잔액을 비움'] : [];
  if (r.팩스) r.참고.push('팩스 거래내역 — 구간 맞춤(두 잔액 사이 거래금액 합 = 잔액 차이)으로 검산한 줄 ' + r.팩스.구간맞춤 + '개' + (r.팩스.칸값만 ? ', 구간이 안 맞아 칸 글자를 금액 후보로만 둔 줄 ' + r.팩스.칸값만 + '개(집계에 넣지 않음 — 원문 확인)' : ''));
  return docAcctHistoryMd_(r, rows.length);
}

// 거래내역 정리 결과 → 표(발급일 현재 잔액과 마지막 잔액 대조 포함) — 머리글 칸 방식·잔액 사슬 방식 공용
function docAcctHistoryMd_(r, nrows) {
  var ok = r.검산줄 || 0;
  var last = r.거래.filter(function (g) { return g.잔액 !== null; }).slice(-1)[0];
  if (last && r.발급일잔액 != null && last.잔액 !== r.발급일잔액) r.경고.push('마지막 거래 뒤 잔액(' + last.잔액.toLocaleString('ko-KR') + ')과 "발급일 현재 잔액"(' + r.발급일잔액.toLocaleString('ko-KR') + ')이 다름 — 원문 확인');
  var won = function (n) { return n == null ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  var md = '### 거래내역' + (r.은행 ? '(' + r.은행 + ')' : '') + '\n\n' + docMdTable_([['예금주', r.예금주], ['계좌번호', r.계좌번호], ['조회기간', r.기간시작 ? r.기간시작 + ' ~ ' + (r.기간끝 || '') : ''], ['발급일 현재 잔액', won(r.발급일잔액)], ['잔액 검산', ok + '/' + nrows + '줄']])
    + '\n\n| 날짜 | 내용 | 금액 | 잔액 |\n|---|---|---|---|\n' + r.거래.map(function (g) { return '| ' + [g.날짜, g.적요, g.금액 == null ? (g.금액후보 ? '(칸 글자 ' + (g.입금후보 ? '+' : '−') + won(g.금액후보) + ' — 검산 안 됨)' : '') : (g.입금 === null ? '?' : g.입금 ? '+' : '−') + won(g.금액), g.잔액 == null && g.잔액표시 != null ? won(g.잔액표시) + '(검산 안 됨)' : won(g.잔액)].map(function (v) { return String(v).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n')
    + (r.경고.length || r.참고.length ? '\n' : '') + r.참고.map(function (w) { return '\n- 참고: ' + w; }).join('') + r.경고.map(function (w) { return '\n- ⚠ ' + w; }).join('');
  return { type: 'banktx', label: '거래내역(잔액 포함)', result: r, md: md };
}

// [2026.10.17 조사 묶음06·08 — 통장 사진·은행 앱 캡처] 글자인식이 표 칸·줄 순서를 섞은 사진에서도 잔액 칸은 위에서 아래 순서대로 읽힌다 →
//  금액 글자(₩·#·W·*·± 붙은 것, 쉼표 금액)를 적힌 순서대로 모아 "앞 잔액 ± 어떤 금액 = 다음 잔액"으로 이어지는 가장 긴 잔액 사슬을 찾고,
//  사슬의 한 걸음 = 거래 한 줄(금액·출금/입금·거래 뒤 잔액)로 본다. 사슬로 검산된 줄만 금액을 확정한다(지어내지 않음).
//  날짜: 통장 사본은 줄 앞 순번이 날짜에 붙어 읽힌다("1820260630" = 18번째 줄 2026-06-30) — 사슬 걸음 수와 순번 범위가 맞으면 순번으로,
//  아니면 금액 글자 앞에 마지막으로 나온 날짜. 상대방(적요): 통장 사본은 금액 뒤 글자(없으면 앞), 앱 화면은 금액 앞 글자. 구분: 잔액 뒤 글자(NH체크·급여 등).
//  맞춘 서류: 고객Z 농협 통장 사진(2026-06-30 경기주택도시 217,221,280 입금), 고객J "거래내역조회" 휴대폰 화면, 고객Q "고객Q 관계인2 지출2" 앱 목록
//  돌려주는 것: { rows: [docBankStmtParse_와 같은 거래 줄], bals: 잔액 사슬, steps } | null
function docBankChainRows_(t, opt) {
  opt = opt || {};
  t = String(t || '');
  var book = !!opt.book;
  // 금액 글자 — 기호 없는 수는 쉼표 금액만(지점번호·계좌번호·수표번호는 뺀다). "45,842.363"처럼 쉼표가 점으로 읽힌 것도 금액
  var toks = [], re = /(^|[^\d,.\-#₩￦W*＊])([+\-－]\s?)?([₩￦W#*＊]\s?)?(\d{1,3}(?:[,.]\d{3})+|\d{1,6})(?![,.]\d|-\d)(\s*원)?/g, m;
  while ((m = re.exec(t))) {
    var raw = m[4], pre = !!m[3], won = !!m[5];
    // 뒤에 숫자가 붙었으면 금액이 아님 — 다만 기호 붙은 쉼표 금액 뒤에 지점번호가 붙어 읽힌 것("*100.849.52970795")은 금액
    if (/\d/.test(t.charAt(m.index + m[0].length - (m[5] || '').length)) && !(pre && /[,.]/.test(raw))) continue;
    if (!/[,.]/.test(raw) && !pre) continue; // 기호 없는 맨 숫자(지점번호·연도·순번)는 금액 아님
    if (/\./.test(raw) && !/,/.test(raw) && !pre && !won) continue; // "26.10.10" 같은 날짜 조각
    if (!/^\d{1,3}(?:[,.]\d{3})+$/.test(raw) && !pre) continue;
    var v = Number(raw.replace(/[,.]/g, '')); if (!v) continue;
    var sg = m[2] ? (/[+]/.test(m[2]) ? 1 : -1) : 0;
    toks.push({ v: v, s: sg, at: m.index + m[1].length, end: re.lastIndex, won: won });
  }
  if (toks.length < 4) return null;
  var n = toks.length, W = 14, sv = function (k) { return toks[k].s < 0 ? -toks[k].v : toks[k].v; };
  // 걸음 i → j에 쓸 금액 글자 k(가까운 것부터, 부호가 적혔으면 방향과 맞아야)
  var amtFor = function (i, j) {
    var d = sv(j) - sv(i); if (!d) return -1;
    var best = -1, bd = 1e9;
    // [2026.10.20 2번 밤샘 6바퀴 — 속도] 같은 금액 글자의 자리 목록(posByV, 오름차순)만 본다 — 예전엔 창 안 모든 글자를 훑고, 못 찾으면 글 전체를 다시 훑어
    //  (토큰 수)² 걸렸다(큰 통장 사건 처리 시간의 13%). 고르는 규칙(가장 가까운 것, 같으면 앞 자리)과 결과는 그대로
    var ps = posByV[Math.abs(d)] || [], lo = Math.max(0, i - W), hi = Math.min(n - 1, j + W);
    for (var pi = 0; pi < ps.length; pi++) {
      var k = ps[pi]; if (k < lo) continue; if (k > hi) break;
      if (k === i || k === j) continue;
      if (toks[k].s && (toks[k].s > 0) !== (d > 0)) continue;
      var dist = k > i && k < j ? 0 : Math.min(Math.abs(k - i), Math.abs(k - j));
      if (dist < bd) { bd = dist; best = k; }
    }
    // [2026.10.18] 창 밖의 금액 — 사진은 금액 칸과 잔액 칸이 멀리 떨어져 읽히기도 한다(고객A 신한: 819,160원). 10만원 넘는 금액이 글 전체에 딱 한 번 있으면 그 글자
    if (best < 0 && Math.abs(d) >= 100000 && vCnt[Math.abs(d)] === 1) for (var p2 = 0; p2 < ps.length; p2++) { var k2 = ps[p2]; if (k2 !== i && k2 !== j && !(toks[k2].s && (toks[k2].s > 0) !== (d > 0))) { best = k2; break; } }
    return best;
  };
  var L = toks.map(function () { return 0; }), from = toks.map(function () { return -1; }), via = toks.map(function () { return -1; });
  // [2026.10.18 정밀분석 원인2] 세 번 넘게 되풀이된 금액(CD출금 1,000,000원 ×9 등)은 거래 금액이지 잔액이 아니다 — 잔액 마디로 쓰면 엉뚱한 긴 사슬이 이겨
  //  앞 거래 14줄이 통째로 버려졌다(고객A 신한 통장 사진: 19줄 중 5줄만). 잔액은 줄마다 바뀌므로 같은 값이 세 번 이상 나오지 않는다
  var vCnt = {}; toks.forEach(function (tk) { vCnt[tk.v] = (vCnt[tk.v] || 0) + 1; });
  var posByV = {}; toks.forEach(function (tk, ix) { (posByV[tk.v] = posByV[tk.v] || []).push(ix); }); // 금액 → 글자 자리(오름차순)
  var balOk = function (k) { return vCnt[toks[k].v] < 3; };
  for (var j = 1; j < n; j++) for (var i = Math.max(0, j - W); i < j; i++) {
    if (L[i] + 1 <= L[j] || !balOk(i) || !balOk(j)) continue;
    var k = amtFor(i, j); if (k < 0) continue;
    L[j] = L[i] + 1; from[j] = i; via[j] = k;
  }
  var top = 0; L.forEach(function (v, i2) { if (v > L[top] || (v === L[top] && v && i2 > top)) top = i2; });
  if (L[top] < (opt.min || 3)) return null;
  var chain = []; for (var q = top; q !== -1; q = from[q]) chain.unshift(q);
  // 걸음에 쓴 금액 글자가 사슬의 다른 잔액이면 그 앞은 잘못 이어진 것(칸이 섞인 첫 줄) — 그 걸음까지 잘라낸다
  //  [2026.10.18] 그 금액 글자가 사슬의 앞쪽 잔액이면 잘못된 쪽은 이 걸음(뒤 꼬리) — 앞 토막을 남긴다(고객A 신한: 4,366,600을 금액으로 쓴 마지막 걸음 때문에 사슬이 통째로 버려졌다)
  for (var c2 = 1; c2 < chain.length; c2++) { var vi = chain.indexOf(via[chain[c2]]); if (vi === -1) continue; if (vi < c2) { chain = chain.slice(0, c2); break; } chain = chain.slice(c2); c2 = 0; }
  if (chain.length - 1 < (opt.min || 3)) return null;
  // 날짜·시각 표지
  var dates = [], dre = /(^|[^\d:])(?:(\d{1,2}) ?)?((?:19|20)\d{2})[.\-\/]?(0[1-9]|1[0-2])[.\-\/]?(0[1-9]|[12]\d|3[01])(?!\d{4})/g, dm;
  while ((dm = dre.exec(t))) {
    var at = dm.index + dm[1].length, aft = t.slice(dre.lastIndex, dre.lastIndex + 3), bef = t.slice(Math.max(0, at - 3), at);
    if (/^\s*[~∼\-–]\s*\d/.test(aft) || /[~∼\-–]\s*$/.test(bef)) continue; // 조회기간
    if (/^[.\-\/]\d/.test(aft)) continue;
    var sep = /[.\-\/]/.test(t.slice(at, dre.lastIndex));
    if (!sep && !dm[2] && !book) continue; // 붙은 8자리는 통장 순번 줄에서만
    dates.push({ at: at, end: dre.lastIndex, d: dm[3] + '-' + dm[4] + '-' + dm[5], seq: dm[2] ? Number(dm[2]) : null });
  }
  // 신한은행 등 통장은 날짜가 6자리(YYMMDD — "4260629 모바일" = 4번째 줄 2026-06-29). 8자리 날짜 줄이 거의 없는 통장 사본에서만
  if (book && dates.filter(function (d) { return d.seq !== null; }).length < 3) {
    var d6 = /(^|[^\d\-.,*＊₩#])(?:(\d{1,2}) ?)?(2\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?!\d{2})/g, y6;
    while ((y6 = d6.exec(t))) {
      var at6 = y6.index + y6[1].length;
      if (!y6[2] && !/^\d?\s*[가-힣A-Z]/.test(t.slice(d6.lastIndex, d6.lastIndex + 4))) continue; // 순번도 없고 뒤에 적요도 없으면 날짜가 아님
      dates.push({ at: at6, end: d6.lastIndex, d: '20' + y6[3] + '-' + y6[4] + '-' + y6[5], seq: y6[2] ? Number(y6[2]) : null });
    }
    dates.sort(function (a, b) { return a.at - b.at; });
  }
  var times = [], tre = /(?:^|[^\d:])(\d{1,2}:\d{2})(?::\d{2})?(?![\d:])/g, tm;
  while ((tm = tre.exec(t))) times.push({ at: tm.index, v: tm[1] });
  var lastBefore = function (arr, at) { var x = null; arr.forEach(function (a) { if (a.at < at) x = a; }); return x; };
  // 순번 → 날짜(처음 나온 것) — 걸음 수와 순번 범위가 맞을 때만 순번으로 짝짓는다
  var seqD = {}, seqs = [];
  dates.forEach(function (d) { if (d.seq !== null && d.seq >= 1 && seqD[d.seq] === undefined) { seqD[d.seq] = d.d; seqs.push(d.seq); } });
  var maxSeq = seqs.length ? Math.max.apply(null, seqs) : 0, steps = chain.length - 1, s0 = maxSeq - steps + 1;
  var bySeq = book && seqs.length >= Math.ceil(steps * 0.6) && s0 >= 1 && seqs.filter(function (s) { return s >= s0; }).length >= Math.ceil(steps * 0.6);
  var seqDate = function (s) {
    if (seqD[s]) return seqD[s];
    var a = null, b = null, x;
    for (x = s - 1; x >= s0 && !a; x--) a = seqD[x] || null;
    for (x = s + 1; x <= maxSeq && !b; x++) b = seqD[x] || null;
    return a && a === b ? a : '';
  };
  // 글자 조각 — 금액 글자 사이의 한글 낱말(잡글자 걸러냄)
  var words = function (a, b) {
    var s = t.slice(a, b).split(/\n|\d{1,2} ?(?:19|20)\d{6}|\d{1,2} ?2\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?!\d{2})|[₩￦#*＊]\s?\d|\d{1,3}[,.]\d{3}/)[0]; // 다음 줄 순번·날짜·금액 앞까지
    return (s.replace(/(?:19|20)\d{6}|\d{1,2}:\d{2}(?::\d{2})?/g, ' ').match(/[가-힣A-Za-z()][가-힣A-Za-z()·\s]{0,24}/g) || []).map(function (w) { return w.replace(/\s+/g, ' ').trim(); })
      .filter(function (w) { return w && /[가-힣]{2}|[A-Z]{2}/.test(w) && !/^(원|잔액|직접입력|전체|과거순|MEMO)$/.test(w); }).join(' ').slice(0, 30);
  };
  var wordsBack = function (k) {
    var a = Math.max(k > 0 ? toks[k - 1].end : 0, (lastBefore(dates, toks[k].at) || { at: 0 }).at), s = t.slice(a, toks[k].at);
    s = s.replace(/(?:19|20)\d{2}[.\-\/]?\d{2}[.\-\/]?\d{2}(?:\s*\([^)]*\))?|\d{1,2}:\d{2}(?::\d{2})?|#\s?\d[\d\-]*/g, ' ');
    return (s.match(/[가-힣A-Za-z()][가-힣A-Za-z()·]{1,24}/g) || []).filter(function (w) { return /[가-힣]{2}/.test(w) && !/^(잔액|직접입력|전체|과거순|대체|원)$/.test(w); }).join(' ').slice(0, 30);
  };
  var rows = [];
  chain.forEach(function (j2, x) {
    if (!x) return;
    var i2 = chain[x - 1], k2 = via[j2], d = sv(j2) - sv(i2), tk = toks[k2];
    var dt = '';
    if (bySeq) dt = seqDate(s0 + x - 1);
    if (!dt) { var ld = lastBefore(dates, tk.at); dt = ld ? ld.d : ''; }
    var ltm = lastBefore(times, tk.at), ldd = lastBefore(dates, tk.at);
    var nextAt = k2 + 1 < n ? toks[k2 + 1].at : t.length;
    var who = book ? (words(tk.end, nextAt) || wordsBack(k2)) : (wordsBack(k2) || words(tk.end, nextAt));
    // 통장 사본은 거래 내용(상대방)이 날짜 줄에 바로 이어 찍힌다("7260714 타행환 고객D 관계인3") — 그 줄 글자를 먼저, 채널 낱말(모바일·폰뱅킹)뿐이면 금액 뒤 글자를 붙인다
    if (book && bySeq) {
      var dEnt = dates.filter(function (d) { return d.seq === s0 + x - 1; })[0];
      var dl = dEnt ? words(dEnt.end, Math.min(t.length, dEnt.end + 50)) : '';
      dl = dl.replace(/^(?:[A-Z]{1,3}\s+)+/, '').trim();
      if (dl) who = /^(모바일|폰뱅킹|인터넷|이체|PC|CMS|ATM|타행|대체|[A-Z]{1,3})(\s|$)/.test(dl) && dl.split(' ').length === 1 ? dl + ' ' + who : dl;
    }
    var kind = book ? words(toks[j2].end, j2 + 1 < n ? toks[j2 + 1].at : t.length) : '';
    rows.push({ 날짜: dt, 시각: ltm && (!ldd || ltm.at > ldd.at) ? ltm.v : '', 구분: kind, 내용: who, 적요: '', 출금액: d < 0 ? -d : 0, 입금액: d > 0 ? d : 0, 금액: Math.abs(d), 잔액: sv(j2), 입금: d > 0, 잔액검산: true, 짝확인필요: false, 순번: bySeq ? s0 + x - 1 : undefined });
  });
  // [2026.10.18 3차 수정 K] 사슬이 끊긴 사진 첫·끝 줄을 버리지 않는다 — 앱·화면 사진(통장 사본 말고)에서 사슬 앞뒤에 남은 금액 글자(부호 ±가 적힌 것)는
  //  거래 한 줄의 후보로 남긴다. 금액·부호는 사진 글자 그대로, 잔액은 사슬 첫 마디(그 줄 바로 뒤에 적힌 잔액)일 때만 — 앞 잔액이 사진 밖이라 검산은 못 함(잔액검산 false·사슬밖 표시).
  //  고객J 「거래내역조회」 휴대폰 화면: 사슬은 14:05~14:30 4줄뿐이라 14:01 +370,510(장기수선충당금)과 15:22 −2,000,000(10만원권 — 취득 중개보수 지급) 줄이 버려졌다.
  //  사슬의 잔액·금액과 같은 값(겹쳐 읽힌 글자)과 1천원 미만·날짜를 못 정한 글자는 넣지 않는다(지어내지 않음). 통장 사본(book)은 순번 날짜 짝짓기가 따로 있어 그대로 둔다
  if (!book && rows.length) {
    var usedV = {}; chain.forEach(function (q) { usedV[toks[q].v] = 1; if (via[q] >= 0) usedV[toks[via[q]].v] = 1; });
    var looseOk = function (k) { var tk = toks[k]; return tk && tk.s !== 0 && tk.v >= 1000 && !usedV[tk.v]; }; // 부호(±)가 적힌 금액만 — 부호 없는 글자는 금액인지 잔액인지 모름
    var looseRow = function (k, balV, shownV) {
      var tk = toks[k], ld = lastBefore(dates, tk.at), ltm = lastBefore(times, tk.at);
      if (!ld) return null;
      return { 날짜: ld.d, 시각: ltm && ltm.at > ld.at ? ltm.v : '', 구분: '', 내용: wordsBack(k) || words(tk.end, k + 1 < n ? toks[k + 1].at : t.length), 적요: '',
        출금액: tk.s < 0 ? tk.v : 0, 입금액: tk.s > 0 ? tk.v : 0, 금액: tk.v, 잔액: balV, 잔액표시: shownV, 입금: tk.s > 0 ? true : tk.s < 0 ? false : null, 잔액검산: false, 짝확인필요: false, 사슬밖: true };
    };
    var lead = chain[0] - 1, lr = looseOk(lead) ? looseRow(lead, sv(chain[0])) : null;
    if (lr) rows.unshift(lr);
    var tail = [], last = chain[chain.length - 1];
    for (var k3 = last + 1; k3 < n && tail.length < 3; k3++) {
      if (!looseOk(k3)) continue;
      var nb = looseOk(k3 + 1) ? sv(k3 + 1) : undefined; // 바로 뒤 금액 글자는 그 줄의 잔액(표시만 — 검산 안 됨)
      var tr = looseRow(k3, null, nb); if (tr && tr.날짜 >= rows[rows.length - 1].날짜) tail.push(tr);
      if (nb !== undefined) k3++;
    }
    rows = rows.concat(tail);
  }
  return { rows: rows, bals: chain.map(sv), steps: steps, bySeq: bySeq };
}

// [2026.10.15] 통장 사본(거래하신 내용 — 맡기신 금액·찾으신 금액). 글자인식이 표를 섞어 거래 줄과 금액 칸을 짝짓지 못한다 →
// 거래 줄은 날짜(YYMMDD, 앞에 줄번호가 붙음)·내용만, 금액은 문서에 나온 금액 목록으로 둔다. 쓰는 쪽은 "증여자 이름이 적힌 거래 줄"의 날짜와
// "계약서 금액이 통장에 있음"을 함께 볼 때만 이체로 인정한다(금액을 지어내지 않음).
function docPassbookParse_(t) {
  if (!/거\s*래\s*하\s*신\s*내\s*용|맡\s*기\s*신\s*금\s*액/.test(t) || !/찾\s*으\s*신/.test(t)) return null;
  var r = { 종류: '통장 사본', 은행: '', 예금주: '', 계좌번호: '', 거래: [], 금액목록: [], 경고: [], 통장: true };
  var m = /(신한|국민|우리|하나|농협|기업|SC제일|씨티|카카오|토스|케이|수협|부산|대구|경남|광주|전북|제주|새마을|신협|우체국)\s*(은행|뱅크)?/.exec(t); if (m) r.은행 = m[1] + (m[2] || '');
  m = /(\d{3,6}-\d{2,6}-\d{3,8})(?:\([\d-]+\))?\s*([가-힣]{2,5})/.exec(t); if (m) { r.계좌번호 = m[1]; r.예금주 = m[2]; }
  var re = /(?:^|\s)(\d{0,2}?)(2\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=[A-Z0-9]{0,3}\s|[A-Z]{1,3}|\s|$)\s*([^\s\d*\\]{0,6})?\s*([가-힣][가-힣()]{1,14})?/g, x;
  while ((x = re.exec(t))) r.거래.push({ 날짜: '20' + x[2] + '-' + x[3] + '-' + x[4], 내용: [x[5] || '', x[6] || ''].join(' ').trim(), 금액: null, 잔액: null, 적요: '' });
  (t.match(/\d{1,3}(?:[.,]\d{3})+/g) || []).forEach(function (a) { var v = Number(a.replace(/[.,]/g, '')); if (v >= 1000 && r.금액목록.indexOf(v) === -1) r.금액목록.push(v); });
  if (!r.거래.length) return null;
  // [2026.10.17 조사 보고] 통장 금액은 "*1,000,000"처럼 별표가 앞에 붙는다(금액 위변조 방지 표시) — 별표 금액을 적힌 순서대로 모으고,
  //  "앞 잔액 ± 이 금액 = 다음 잔액"으로 이어지는 별표 금액을 잔액으로 본다(고객A 신한 통장: *13,366,600 → *12,366,600 → … 찾으신 *1,000,000씩).
  //  거래 줄과 짝은 여전히 못 지으므로 잔액은 참고(마지막 잔액이 어느 날짜 것인지는 통장 마지막 거래일로만 안다)
  var stars = (t.replace(/(\d)\.(\d{3})(?!\d)/g, '$1,$2').match(/[*＊]\s*\d{1,3}(?:,\d{3})+/g) || []).map(function (a) { return Number(a.replace(/[^\d]/g, '')); });
  if (stars.length) {
    r.별표금액 = stars;
    var sset = {}; stars.forEach(function (v) { sset[v] = 1; });
    var best = stars.map(function () { return 1; }), from = stars.map(function () { return -1; });
    for (var j = 1; j < stars.length; j++) for (var i = Math.max(0, j - 12); i < j; i++) { var dv = Math.abs(stars[j] - stars[i]); if (dv && sset[dv] && dv !== stars[j] && best[i] + 1 > best[j]) { best[j] = best[i] + 1; from[j] = i; } }
    var top = 0; best.forEach(function (v, i2) { if (v >= best[top]) top = i2; });
    if (best[top] >= 3) { var chain = []; for (var q = top; q !== -1; q = from[q]) chain.unshift(stars[q]); r.잔액사슬 = chain; r.마지막잔액 = chain[chain.length - 1]; }
    r.마지막거래일 = r.거래.map(function (g) { return g.날짜; }).sort().slice(-1)[0] || '';
  }
  // [2026.10.17 통장 사진] 잔액 사슬로 거래 줄을 짝지을 수 있으면 거래 한 줄씩(날짜·상대방·출금·입금·잔액) — 통장목록으로 넘겨 비용·대금·보상금과 대조
  var ch = null; try { ch = docBankChainRows_(t, { book: true }); } catch (e) { ch = null; }
  if (ch && ch.rows.length >= 3) {
    r.거래 = ch.rows; r.통장목록 = true; r.서식 = '통장 사진(잔액 사슬)';
    r.검산 = { 맞음: ch.rows.length, 전체: ch.rows.length, 순서: '오래된순' };
    r.잔액사슬 = ch.bals; r.마지막잔액 = ch.bals[ch.bals.length - 1];
    r.마지막거래일 = ch.rows.map(function (g) { return g.날짜; }).filter(Boolean).sort().slice(-1)[0] || r.마지막거래일 || '';
    var noD = ch.rows.filter(function (g) { return !g.날짜; }).length; // 날짜 없는 줄은 대조에 쓰지 않을 뿐(값을 지어내지 않음) — 참고로만
    if (noD) r.참고 = ['날짜를 정하지 못한 거래 줄 ' + noD + '개 — 대금·비용 대조에는 쓰지 않음(원문 확인)'];
    var wonB = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : ''; };
    var mdB = '### 통장 사본' + (r.은행 ? '(' + r.은행 + ')' : '') + ' — 거래 ' + ch.rows.length + '줄(앞 잔액 ± 금액 = 잔액으로 짝지음' + (ch.bySeq ? ', 날짜는 줄 순번으로' : '') + ')\n\n' + docMdTable_([['예금주', r.예금주], ['계좌번호', r.계좌번호]])
      + '\n\n| 날짜 | 상대방·내용 | 구분 | 출금 | 입금 | 잔액 |\n|---|---|---|---|---|---|\n'
      + ch.rows.map(function (g) { return '| ' + [g.날짜, g.내용, g.구분, wonB(g.출금액), wonB(g.입금액), Number(g.잔액).toLocaleString('ko-KR')].map(function (v) { return String(v).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n')
      + '\n\n- 참고: 사슬로 이어지지 않은 줄(사진 첫·끝 줄, 흐린 줄)은 넣지 않음' + (r.참고 || []).map(function (w) { return '\n- 참고: ' + w; }).join('') + (r.경고.length ? '\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
    return { type: 'banktx', label: '통장 사본', result: r, md: mdB };
  }
  r.경고.push('통장 사본은 거래 줄과 금액 칸을 글자인식으로 짝짓지 못함 — 계약서 금액·증여자 이름이 함께 있을 때만 이체로 봄');
  var md = '### 통장 사본' + (r.은행 ? '(' + r.은행 + ')' : '') + '\n\n| 항목 | 내용 |\n|---|---|\n| 예금주 | ' + (r.예금주 || '') + ' |\n| 계좌번호 | ' + (r.계좌번호 || '') + ' |\n\n| 날짜 | 내용 |\n|---|---|\n'
    + r.거래.map(function (g) { return '| ' + g.날짜 + ' | ' + String(g.내용).replace(/\|/g, '/') + ' |'; }).join('\n') + '\n\n- 참고: ' + r.경고[0]
    + (r.잔액사슬 ? '\n- 잔액(별표 금액끼리 앞 잔액 ± 금액 = 다음 잔액으로 이어진 것): ' + r.잔액사슬.map(function (v) { return v.toLocaleString('ko-KR'); }).join(' → ') + '원 — 마지막 거래일 ' + r.마지막거래일 : '');
  return { type: 'banktx', label: '통장 사본', result: r, md: md };
}

function docBankStmtNum_(s) {
  var m = /^\s*([+-])?\s*(\d{1,3}(?:,\d{3})+|\d+)\s*원?\s*$/.exec(String(s == null ? '' : s).replace(/"/g, ''));
  return m ? (m[1] === '-' ? -1 : 1) * Number(m[2].replace(/,/g, '')) : null;
}

function docDateIso_(s) { var m = /((?:19|20)\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(String(s || '')); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }

function docBankStmtSplit_(line, sep) {
  if (sep !== ',') return line.split(sep);
  var out = [], cur = '', q = false;
  for (var i = 0; i < line.length; i++) { var ch = line.charAt(i); if (ch === '"') { q = !q; continue; } if (ch === ',' && !q) { out.push(cur); cur = ''; continue; } cur += ch; }
  out.push(cur);
  return out;
}

function docBankStmtRow_(r, d, tm, kind, who, memo, outA, inA, bal, unsure) {
  var a = outA > 0 ? outA : inA > 0 ? inA : 0;
  if (!d || !a) return;
  r.거래.push({ 날짜: d, 시각: tm || '', 구분: kind || '', 내용: String(who || '').trim(), 적요: String(memo || '').trim(), 출금액: outA > 0 ? outA : 0, 입금액: inA > 0 ? inA : 0, 금액: a, 잔액: bal, 입금: outA > 0 && !(inA > 0) ? false : inA > 0 && !(outA > 0) ? true : null, 잔액검산: null, 짝확인필요: !!unsure });
}

// ① 구분자 표(| · 탭 · 쉼표) — 머리줄의 칸 이름으로 칸 위치를 정한다. 머리줄이 없는 CSV는 "날짜 칸 + 지급/입금 칸 + 금액·잔액" 모양으로
function docBankStmtDelimRows_(t, r) {
  var lines = t.split(/\r?\n/), cols = null, sep = '', hi = -1;
  for (var i = 0; i < Math.min(lines.length, 60) && !cols; i++) {
    var L = lines[i], s = L.split('|').length >= 5 ? '|' : L.split('\t').length >= 5 ? '\t' : L.split(',').length >= 5 ? ',' : '';
    if (!s) continue;
    var c = { d: -1, tm: -1, out: -1, inn: -1, amt: -1, kind: -1, bal: -1, memo: [] };
    docBankStmtSplit_(L, s).forEach(function (x, k) {
      x = x.replace(/[\s"]+/g, '');
      if (c.d < 0 && /^(거래)?(일시|일자|날짜)$|^거래일$/.test(x)) c.d = k;
      else if (/^(거래)?(시간|시각)$/.test(x)) c.tm = k;
      else if (/^(출금|찾으신|지급)(액|금액)?(\(원\))?$/.test(x)) c.out = k;
      else if (/^(입금|맡기신)(액|금액)?(\(원\))?$/.test(x)) c.inn = k;
      else if (/^거래금액(\(원\))?$/.test(x)) c.amt = k;
      else if (/^(입출금|입출금구분|거래구분|입출구분)$/.test(x)) c.kind = k;
      else if (/잔액|잔고/.test(x)) c.bal = k;
      else if (/보낸분|받는분|적요|내용|메모|통장표시|기재|상대|거래처|의뢰인|수취인/.test(x)) c.memo.push(k);
    });
    if (c.d >= 0 && (c.out >= 0 && c.inn >= 0 || c.amt >= 0)) { cols = c; sep = s; hi = i; }
  }
  var n0 = r.거래.length;
  if (cols) {
    for (var j = hi + 1; j < lines.length; j++) {
      var cs = docBankStmtSplit_(lines[j], sep); if (cs.length <= cols.d) continue;
      var d = docDateIso_(cs[cols.d]); if (!d) continue;
      var tmm = /(\d{1,2}:\d{2}(?::\d{2})?)/.exec(cols.tm >= 0 ? cs[cols.tm] : cs[cols.d]);
      var outA = cols.out >= 0 ? docBankStmtNum_(cs[cols.out]) : null, inA = cols.inn >= 0 ? docBankStmtNum_(cs[cols.inn]) : null;
      if (cols.amt >= 0) { var av = docBankStmtNum_(cs[cols.amt]), kd = cols.kind >= 0 ? String(cs[cols.kind] || '') : ''; if (av) { if (/지급|출금|찾/.test(kd) || av < 0) outA = Math.abs(av); else if (/입금|맡/.test(kd)) inA = av; else outA = null; } }
      var memos = cols.memo.map(function (k) { return String(cs[k] || '').replace(/"/g, '').replace(/[\s　]+/g, ' ').trim(); }).filter(Boolean);
      var bal = cols.bal >= 0 ? docBankStmtNum_(cs[cols.bal]) : null;
      // 거래금액 칸만 있고 지급/입금 구분이 없으면 방향은 비워 두고 잔액 검산으로 정한다
      if (outA === null && inA === null && cols.amt >= 0) { var av2 = docBankStmtNum_(cs[cols.amt]); if (av2) r.거래.push({ 날짜: d, 시각: tmm ? tmm[1] : '', 구분: '', 내용: memos[0] || '', 적요: memos.slice(1).join(' '), 출금액: 0, 입금액: 0, 금액: Math.abs(av2), 잔액: bal, 입금: null, 잔액검산: null, 짝확인필요: false }); continue; }
      docBankStmtRow_(r, d, tmm ? tmm[1] : '', '', memos[0], memos.slice(1).join(' '), outA || 0, inA || 0, bal);
    }
  } else {
    // 머리줄 없는 CSV(신한은행 내려받기: "은행,계좌,순번,2016-05-27,지급,,329,970,4,136,971,신한카드") — 날짜 칸 뒤 지급/입금 칸이 있는 줄이 셋 이상일 때만
    var hits = lines.filter(function (L) { return L.split(',').length >= 5 && /(?:^|,)\s*(지급|입금|출금)\s*(?:,|$)/.test(L) && docDateIso_(L); });
    if (hits.length < 3) return false;
    hits.forEach(function (L) {
      var cs = docBankStmtSplit_(L, ','), di = -1, ki = -1;
      cs.forEach(function (x, k) { if (di < 0 && docDateIso_(x) && /^\s*(?:19|20)\d{2}[.\-\/]\d{1,2}[.\-\/]\d{1,2}/.test(x)) di = k; else if (ki < 0 && di >= 0 && /^\s*(지급|입금|출금)\s*$/.test(x)) ki = k; });
      if (di < 0 || ki < 0) return;
      var nums = [], txt = [];
      cs.slice(ki + 1).forEach(function (x) { var v = docBankStmtNum_(x); if (v !== null && String(x).trim()) nums.push(v); else if (String(x).trim()) txt.push(String(x).trim()); });
      if (!nums.length) return;
      var outF = /지급|출금/.test(cs[ki]);
      docBankStmtRow_(r, docDateIso_(cs[di]), '', cs[ki].trim(), txt[txt.length - 1] || '', '', outF ? Math.abs(nums[0]) : 0, outF ? 0 : Math.abs(nums[0]), nums.length > 1 ? nums[1] : null);
    });
  }
  if (r.거래.length > n0) { r.서식 = '구분자 표'; return true; }
  return false;
}

// ② 출력물·앱 목록 — 머리글의 출금액·입금액·잔액 순서대로 금액을 짝짓는다
function docBankStmtTableRows_(t, r) {
  var flat = t.replace(/\s+/g, ' ');
  var hm = /거\s*래\s*일\s*[시자]/.exec(flat); if (!hm) return false;
  var hseg = flat.slice(hm.index, hm.index + 160);
  // [2026.10.18 정밀분석 원인13] 머리글 낱말 — "출금액·입금액·찾으신·맡기신"만 받아 "출금 | 입금 | 잔액"(기업)·"지급(원) | 입금(원)"(우리) 출력물이 칸 위치 규칙을 못 탔다
  //  (예금거래실적증명서의 "지급금액·입금금액"은 받지 않는다 — 스캔이 칸을 흩어 표 줄을 못 만든다: 고객A 우리은행 스캔에서 틀린 줄 2개가 생김)
  var IN_H = /입\s*금\s*액|맡\s*기\s*신|입\s*금\s*\(\s*원\s*\)|입\s*금(?=\s*\||\s*$|\s+(?:출\s*금|지\s*급|잔\s*액))/, OUT_H = /출\s*금\s*액|찾\s*으\s*신|(?:출\s*금|지\s*급)\s*\(\s*원\s*\)|출\s*금(?=\s*\||\s*$|\s+(?:입\s*금|잔\s*액))/;
  if (!/적\s*요|구\s*분|내\s*용|받\s*는/.test(hseg) || !(OUT_H.test(hseg) || IN_H.test(hseg))) return false;
  var cut = hseg.search(/(?:19|20)\d{2}[.\-]\d{2}[.\-]\d{2}/); if (cut > 0) hseg = hseg.slice(0, cut);
  if (!/잔\s*액/.test(hseg) && !/출\s*금\s*액|입\s*금\s*액|찾\s*으\s*신|맡\s*기\s*신/.test(hseg)) return false; // 새로 받은 짧은 낱말은 잔액 칸이 함께 있을 때만(본문 "입금" 낱말 오걸림 방지)
  var order = [['in', hseg.search(IN_H)], ['out', hseg.search(OUT_H)], ['bal', hseg.search(/잔\s*액/)]].filter(function (x) { return x[1] >= 0; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; });
  // 화면이 "출금" 거래만 보여 주면(입금 칸 없음) 금액은 모두 출금
  var outOnly = order.indexOf('in') === -1;
  var body = flat.slice(hm.index + 20).replace(/(^|\s)[QO](?=\s+\d)/g, '$1 0');
  var re = /((?:19|20)\d{2})[.\-](\d{2})[.\-](\d{2})(?![\d])/g, x, starts = [];
  while ((x = re.exec(body))) { if (/^\s*[~∼]/.test(body.slice(re.lastIndex, re.lastIndex + 3)) || /[~∼]\s*$/.test(body.slice(Math.max(0, x.index - 3), x.index))) continue; starts.push({ at: x.index, end: re.lastIndex, d: x[1] + '-' + x[2] + '-' + x[3] }); }
  if (starts.length < 1) return false;
  var n0 = r.거래.length, empty = 0, over = 0;
  starts.forEach(function (st, i) {
    var seg = body.slice(st.end, i + 1 < starts.length ? starts[i + 1].at : Math.min(body.length, st.end + 300));
    var tmm = /(?:^|\s)(\d{1,2}:\d{2}(?::\d{2})?)(?=\s|$)/.exec(seg);
    seg = seg.replace(/(?:^|\s)\d{1,2}:\d{2}(?::\d{2})?(?=\s|$)/g, ' ');
    var nums = [], nre = /(?:^|\s)(-\s?)?(\d{1,3}(?:,\d{3})+|0)(?=\s|원|\(|$)/g, y, firstAt = -1;
    while ((y = nre.exec(seg))) { if (firstAt < 0) firstAt = y.index; nums.push({ v: Number(y[2].replace(/,/g, '')), neg: !!y[1] }); }
    if (!nums.length) { empty++; return; }
    var words = seg.slice(0, firstAt).replace(/[|•·]/g, ' ').split(/\s+/).filter(function (w) { return w && /[가-힣A-Za-z]/.test(w); });
    var kind = words.length > 1 ? words[0] : '', who = words.length > 1 ? words.slice(1).join(' ') : words.join(' ');
    var outA = 0, inA = 0, bal = null, unsure = false;
    if (nums.length >= order.length && order.length >= 2) {
      if (nums.length > order.length) { over++; unsure = true; }
      var pick = nums.slice(0, order.length);
      order.forEach(function (k, j) { var v = pick[j].v * (pick[j].neg ? -1 : 1); if (k === 'in') inA = Math.abs(v); else if (k === 'out') outA = Math.abs(v); else bal = v; });
      if (outA && inA) unsure = true;
    } else if (nums.length === 2 && order.indexOf('bal') !== -1) {
      // 금액 칸 하나만 읽힘(앱 목록 — 출금은 "- 1,100,000") + 잔액
      bal = nums[1].v * (nums[1].neg ? -1 : 1);
      if (nums[0].neg || outOnly) outA = nums[0].v; else { r.거래.push({ 날짜: st.d, 시각: tmm ? tmm[1] : '', 구분: kind, 내용: who, 적요: '', 출금액: 0, 입금액: 0, 금액: nums[0].v, 잔액: bal, 입금: null, 잔액검산: null, 짝확인필요: false }); return; }
    } else if (nums.length === 1 && outOnly) outA = nums[0].v;
    else { empty++; return; } // 금액 칸 수가 머리글과 안 맞음 — 어느 금액인지 몰라 뺀다
    docBankStmtRow_(r, st.d, tmm ? tmm[1] : '', kind, who, '', outA, inA, bal, unsure);
  });
  if (r.거래.length === n0) return false;
  // 금액 없는 날짜 줄과 금액이 넘치는 줄이 함께 있으면 글자인식이 줄 순서를 섞은 것 — 그 문서의 짝은 모두 확인 필요
  if (empty && over) { r.거래.forEach(function (g) { g.짝확인필요 = true; }); r.경고.push('글자인식이 거래 줄 순서를 섞어(금액 없는 줄 ' + empty + '개·금액이 넘치는 줄 ' + over + '개) 금액 짝이 불확실 — 원문 확인'); }
  else if (empty) r.경고.push('금액을 읽지 못한 거래 줄 ' + empty + '개 — 그 줄은 빼고 정리함(원문 확인)');
  r.서식 = '출력물·목록 화면';
  return true;
}

// ②-2 [2026.11.20] 「구분 + 거래금액 한 칸 + 잔액」 명세표 — 입금·출금이 금액 한 칸이고 줄마다 「입금/출금(지급)」 낱말로 가른다
//  기업은행 계좌별거래명세표: "거래일 시간 구분 거래금액 잔액 거래점 …" → 줄 "2017-05-24 10:01:43 입금 100,000,000 100,001,774 불광역 …"
//  우체국 금융거래명세조회: "거래일자 거래시간 거래금액(원) 거래후잔액(원) 구분 …" → 줄 "2016-08-08 07:55:56 180,890 553,570 입금 999300 …"
//  ② 출력물 규칙은 입금·출금 칸 이름을 찾아 이 모양을 못 탔고, 사진용 잔액 사슬로 넘어가 날짜·금액·잔액을 엉뚱하게 짝지었다
//  (11-20 상속 사건 은행 PDF 금융거래 합치기 운영 시험 — 기업은행 441줄이 날짜가 뒤섞인 채 검산 맞음으로 나옴).
//  줄마다 날짜 → 시각 → [낱말 숫자 숫자] 또는 [숫자 숫자 낱말]만 받는다(머리 「출력 일시」·「조회기간」 날짜는 낱말이 없어 빠짐).
//  한 파일에 계좌가 여럿이면(우체국은 계좌마다 머리글) 줄마다 그 앞 「계좌번호」를 g.계좌로 붙이고, 검산은 같은 계좌끼리만 잇는다.
function docBankStmtKindAmtRows_(t, r) {
  // 「지급취 소」처럼 글자가 갈린 취소 줄(우체국 체크카드 승인 취소 — 돈이 되돌아옴)도 한 낱말로
  var flat = t.replace(/\s+/g, ' ').replace(/(입금|출금|지급)\s*취\s*소/g, '$1취소');
  var am = /거\s*래\s*금\s*액/.exec(flat); if (!am) return false;
  var hseg = flat.slice(Math.max(0, am.index - 80), am.index + 120);
  if (!/구\s*분/.test(hseg) || !/잔\s*액/.test(hseg) || !/거\s*래\s*일/.test(hseg)) return false;
  var accts = [], ar = /계\s*좌\s*번\s*호\s*[:：]?\s*\[?\s*(\d[\d-]{7,20}\d)/g, a;
  while ((a = ar.exec(flat))) accts.push({ at: a.index, no: a[1] });
  // 글자인식이 「계좌번호」 낱말을 번호 뒤로 밀어낸 머리글("계좌별거래명세표 285-039996-02-011 구계좌번호 …")도 계좌 경계로
  var ar2 = /명\s*세\s*(?:표|조\s*회)\s+(\d{2,6}-\d{2,8}-\d{2,8}(?:-\d{1,6})?)/g;
  while ((a = ar2.exec(flat))) if (!accts.some(function (q) { return Math.abs(q.at - a.index) < 200 && q.no === a[1]; })) accts.push({ at: a.index, no: a[1] });
  accts.sort(function (p, q) { return p.at - q.at; });
  var NUM = /^-?(?:\d{1,3}(?:,\d{3})+|\d+)$/, KIND = /^(입금|출금|지급)(취소)?$/, TIME = /^\d{1,2}:\d{2}(?::\d{2})?$/;
  // 낱말 차례로 훑는다 — 줄 앞에 날짜가 붙은 모양(날짜 시각 …)과, 글자인식이 쪽마다 날짜를 줄에서 떼어 그 쪽 끝에 한 덩어리로 모은 모양
  //  (기업은행 PDF를 서버 글자인식으로 읽으면 "10:11:42 입금 0 0 …" 줄들 뒤에 "2017-04-19 0 2017-04-20 0 …"이 온다) 둘 다.
  //  뒤 모양은 쪽마다 날짜 수가 날짜 없는 줄 수와 같을 때만 차례로 짝짓고, 다르면 그 쪽 줄은 넣지 않는다(잔액 검산이 짝을 다시 확인).
  var DATE = /((?:19|20)\d{2})[.\-\/](\d{2})[.\-\/](\d{2})/, from = Math.max(0, am.index - 80), tks = [], tr = /\S+/g, y;
  while ((y = tr.exec(flat))) if (y.index >= from) tks.push({ s: y[0], at: y.index });
  var sOf = function (j) { return (tks[j] || {}).s || ''; };
  var rowAt = function (j) {
    var k = j, tm = '';
    if (TIME.test(sOf(k))) { tm = sOf(k); k++; }
    var w0 = sOf(k), w1 = sOf(k + 1), w2 = sOf(k + 2);
    if (KIND.test(w0) && NUM.test(w1) && NUM.test(w2)) return { tm: tm, kind: w0, amt: w1, bal: w2, next: k + 3 };
    if (NUM.test(w0) && NUM.test(w1) && KIND.test(w2)) return { tm: tm, kind: w2, amt: w0, bal: w1, next: k + 3 };
    return null;
  };
  var rows = [], pend = [], run = [], badPage = 0, lost = 0;
  var flushRun = function () {
    if (run.length && pend.length) { if (run.length === pend.length) pend.forEach(function (p, j) { p.d = run[j]; }); else { badPage++; lost += pend.length; } pend = []; }
    run = [];
  };
  for (var i = 0; i < tks.length; i++) {
    var s = tks[i].s, dm = DATE.exec(s);
    if (/^거래일/.test(s)) { flushRun(); continue; }
    if (dm && TIME.test(sOf(i + 1))) {
      var rw = rowAt(i + 1);
      if (rw) { flushRun(); rw.d = dm[1] + '-' + dm[2] + '-' + dm[3]; rw.start = i; rw.at = tks[i].at; rows.push(rw); i = rw.next - 1; continue; }
    }
    // 머리글 날짜(조회기간 "가 ~ 나", 출력 일시 "날짜 시각")는 쪽 날짜 덩어리에 넣지 않는다 — 다음 계좌 머리글이 앞 쪽 날짜 뒤에 붙어 온다
    if (dm) { if (pend.length && sOf(i - 1) !== '~' && sOf(i + 1) !== '~' && !TIME.test(sOf(i + 1))) run.push(dm[1] + '-' + dm[2] + '-' + dm[3]); continue; }
    if (TIME.test(s)) {
      var rt = rowAt(i);
      if (rt) { if (run.length) flushRun(); rt.d = ''; rt.start = i; rt.at = tks[i].at; rows.push(rt); pend.push(rt); i = rt.next - 1; continue; }
    }
  }
  flushRun();
  if (pend.length) lost += pend.length;
  var n0 = r.거래.length, used = {}, zeroOnly = {};
  rows.forEach(function (rw, idx) {
    if (!rw.d) return;
    var end = idx + 1 < rows.length ? rows[idx + 1].start : Math.min(tks.length, rw.next + 30);
    for (var e2 = rw.next; e2 < end; e2++) if (/^(거래일|계좌별|금융거래|조회기간)/.test(tks[e2].s)) { end = e2; break; } // 쪽 머리글·다음 계좌 머리글 앞에서 끊음
    var rest = tks.slice(rw.next, end).map(function (q) { return q.s; })
      .filter(function (q) { return /[가-힣A-Za-z]/.test(q) && !/^[*\\]+$/.test(q) && !DATE.test(q) && !/^거래일/.test(q); }).join(' ').slice(0, 80);
    var v = Number(rw.amt.replace(/,/g, '')), b = Number(rw.bal.replace(/,/g, ''));
    // 잔액이 느는 쪽: 입금, 지급·출금 취소 / 주는 쪽: 출금·지급, 입금 취소
    var up = (rw.kind === '입금') !== /취소$/.test(rw.kind);
    var len = r.거래.length, ac = '';
    if (accts.length) { accts.forEach(function (q) { if (q.at < rw.at) ac = q.no; }); ac = ac || accts[0].no; }
    docBankStmtRow_(r, rw.d, rw.tm, rw.kind, rest, '', up ? 0 : v, up ? v : 0, b);
    if (r.거래.length > len && ac) { r.거래[r.거래.length - 1].계좌 = ac; used[ac] = 1; }
    else if (ac) zeroOnly[ac] = { 잔액: b, 날짜: rw.d }; // 금액 0원 줄(이자 0원 결산 등)만 — 줄은 넣지 않지만 잔액은 남긴다
  });
  // 금액 있는 거래가 하나도 없는 계좌(0원 이자결산만) — 계좌가 있고 잔액이 얼마인지는 남긴다(상속재산 잔액)
  r.무거래계좌 = Object.keys(zeroOnly).filter(function (k) { return !used[k]; }).map(function (k) { return { 계좌: k, 잔액: zeroOnly[k].잔액, 날짜: zeroOnly[k].날짜 }; });
  if (r.거래.length - n0 < 3) { r.거래.length = n0; return false; }
  if (lost) r.경고.push('날짜와 짝짓지 못한 거래 줄 ' + lost + '개(쪽 ' + badPage + '곳 날짜 수가 줄 수와 다름) — 그 줄은 빼고 정리함(원문 확인)');
  var nAc = Object.keys(used).length;
  if (nAc > 1) r.경고.push('한 파일에 계좌 ' + nAc + '개 — 줄마다 그 앞 계좌번호로 나눔');
  else if (nAc === 1 && !r.계좌번호) r.계좌번호 = Object.keys(used)[0];
  r.서식 = '구분·거래금액 명세표';
  return true;
}

// ③ 앱 거래내역조회 화면 — 날짜 줄 → 시각 줄(거래 시작) → 적요 → ±금액원 → 잔액원
function docBankStmtAppRows_(t, r) {
  if (!/거\s*래\s*내\s*역/.test(t)) return false;
  var lines = t.split(/\r?\n/), d = '', cur = null, n0 = r.거래.length;
  var outOnly = /출\s*금/.test(t.slice(0, 400)) && !/입\s*금/.test(t);
  var flush = function () {
    if (!cur || !cur.nums.length) return;
    var a = cur.nums[0], bal = cur.nums.length > 1 ? cur.nums[1].v * (cur.nums[1].neg ? -1 : 1) : null;
    var dir = a.neg ? 'out' : a.pos ? 'in' : outOnly ? 'out' : '';
    var who = cur.words[0] || '', memo = cur.words.slice(1).join(' ');
    if (dir) docBankStmtRow_(r, cur.d, cur.tm, '', who, memo, dir === 'out' ? a.v : 0, dir === 'in' ? a.v : 0, bal);
    else r.거래.push({ 날짜: cur.d, 시각: cur.tm, 구분: '', 내용: who, 적요: memo, 출금액: 0, 입금액: 0, 금액: a.v, 잔액: bal, 입금: null, 잔액검산: null, 짝확인필요: false });
  };
  lines.forEach(function (L) {
    var dm = /^\s*(20\d{2})\.(\d{2})\.(\d{2})\s*\(/.exec(L); if (dm) { flush(); cur = null; d = dm[1] + '-' + dm[2] + '-' + dm[3]; return; }
    var tm = /^\s*(\d{1,2}:\d{2}:\d{2})\s*$/.exec(L); if (tm && d) { flush(); cur = { d: d, tm: tm[1], words: [], nums: [] }; return; }
    if (!cur) return;
    var am = /^\s*([+-])?\s*(\d{1,3}(?:,\d{3})+)\s*원?\s*$/.exec(L); if (am) { cur.nums.push({ v: Number(am[2].replace(/,/g, '')), neg: am[1] === '-', pos: am[1] === '+' }); return; }
    var w = L.replace(/[|•·]/g, ' ').trim();
    if (w && /[가-힣]{2}/.test(w) && !/^(잔액|직접입력|큰글씨|거래내역조회|대체)$|과거|^\(.*펌뱅킹\)$/.test(w) && cur.nums.length === 0) cur.words.push(w);
  });
  flush();
  if (r.거래.length === n0) return false;
  r.서식 = '앱 거래내역 화면';
  return true;
}

// 잔액 검산 — 이웃 거래와 잔액 차이가 그 줄 금액과 맞는지(최신순·오래된순 중 많이 맞는 쪽). 맞으면 출금·입금도 그것으로 확정
function docBankStmtCheck_(r) {
  var g = r.거래, n = g.length;
  var fit = function (prev, cur) {
    if (!prev || !cur || prev.잔액 == null || cur.잔액 == null || cur.짝확인필요) return null;
    if (prev.계좌 !== cur.계좌) return null; // [2026.11.20] 한 파일 여러 계좌(②-2) — 다른 계좌 줄끼리는 잇지 않는다
    var dlt = cur.잔액 - prev.잔액;
    if (cur.입금 === true) return dlt === cur.금액 ? 'in' : false;
    if (cur.입금 === false) return dlt === -cur.금액 ? 'out' : false;
    return dlt === cur.금액 ? 'in' : dlt === -cur.금액 ? 'out' : false;
  };
  var asc = 0, desc = 0, i;
  for (i = 1; i < n; i++) { if (fit(g[i - 1], g[i])) asc++; if (fit(g[i], g[i - 1])) desc++; }
  var ok = 0, tried = 0;
  for (i = 0; i < n; i++) {
    var prev = asc >= desc ? g[i - 1] : g[i + 1], res = fit(prev, g[i]);
    if (res === null) continue;
    tried++;
    if (res) { ok++; g[i].잔액검산 = true; if (g[i].입금 === null) { g[i].입금 = res === 'in'; if (res === 'in') g[i].입금액 = g[i].금액; else g[i].출금액 = g[i].금액; } }
    else g[i].잔액검산 = false;
  }
  r.검산 = { 맞음: ok, 전체: tried, 순서: asc >= desc ? '오래된순' : '최신순' };
  if (tried >= 3 && ok / tried < 0.5) r.경고.push('잔액 검산이 ' + tried + '줄 중 ' + ok + '줄만 맞음 — 글자인식이 줄·칸 순서를 섞었을 수 있음(금액은 원문 확인)');
  var unk = g.filter(function (x) { return x.입금 === null; }).length;
  if (unk) r.경고.push('출금·입금을 정하지 못한 줄 ' + unk + '개(잔액 검산 안 됨)');
}

function docBankStmtParse_(text) {
  var t = String(text || '');
  if (/잔\s*(액|고)\s*증\s*명|이\s*체\s*확\s*인\s*증/.test(t.slice(0, 600))) return null;
  var r = { 종류: '통장 거래내역', 은행: '', 예금주: '', 계좌번호: '', 거래: [], 경고: [], 통장목록: true, 서식: '' };
  var m = BANK_STMT_NAME_RE_.exec(t.slice(0, 2000)); if (m) r.은행 = m[1] + m[2];
  m = /계\s*좌\s*번\s*호\s*[:：]?\s*\[?\s*(\d[\d-]{7,20}\d)/.exec(t); if (m) r.계좌번호 = m[1];
  // [2026.11.20] "예금주 명 ○○"(기업은행 명세표) — 「명」을 건너뛰지 못해 표 머리 "상대 예금주 비고"의 「비고」를 예금주로 읽었다
  m = /(?:고\s*객\s*명|예\s*금\s*주(?:\s*(?:성\s*)?명)?)\s*[:：]?\s*(?!비고|구분|명\s)([가-힣]{2,5})/.exec(t); if (m) r.예금주 = m[1];
  // [2026.10.17 통장 사진·앱 캡처] ④ 잔액 사슬 — 머리글·시각 줄 모양이 없는 화면(시각이 "14:05"뿐인 거래내역조회, 칸이 섞인 사진)
  // [2026.10.18 3차 수정 K] 잔액 사슬만으로 통장이라 보는 문턱을 좁힌다 — 숫자 칸이 많은 다른 서식에서도 "앞 숫자 ± 숫자 = 뒤 숫자"가 우연히 3번 이어진다.
  //  고객A 「부동산임대공급가액명세서」(머리 "수 입 금 액"의 '입금'에 걸려 보증금·월임대료·이자 칸이 가짜 거래 3줄·가짜 국민은행 계좌로),
  //  고객C 「대출 원리금 납입 증명서」("대출잔액" 칸의 '잔액'에 걸려 이자 납입액이 가짜 계좌 061-…·사망 뒤 인출 2,238,948원으로)가 통장으로 잘못 정리됐다.
  //  ① 다른 서식 제목(임대공급가액명세서·원리금/이자 납입 증명서·상환 내역)이 머리에 있으면 사슬로 통장이라 하지 않는다
  //  ② 통장 신호는 거래 칸 낱말로만 — 입금·출금(수입금액·납입금 말고)·찾으신·맡기신, 잔액(대출잔액·잔액증명 말고), 거래내역·입출금내역 화면 제목, 타행이체·송금 적요
  var chainFlat = t.replace(/\s+/g, ''), chainHead = chainFlat.slice(0, 300);
  var chainSig = /(?:^|[^수납])입금(?!계좌)|출금|찾으신|맡기신|(?:^|[^출])잔액(?!증명)|거래내역|입출금내역|타행이체|모바일뱅킹|인터넷뱅킹/;
  var chainOf = function () {
    if (/임대공급가액명세서|(?:원리금|이자)납입(?:증명|확인|내역)|납입증명서|상환(?:내역|증명)서/.test(chainHead) || !chainSig.test(chainFlat)) return null;
    var ch = null; try { ch = docBankChainRows_(t, { book: false }); } catch (e) { ch = null; }
    return ch && ch.rows.length >= 3 && ch.rows.every(function (g) { return g.날짜; }) ? ch : null;
  };
  if (!docBankStmtDelimRows_(t, r) && !docBankStmtTableRows_(t, r) && !docBankStmtKindAmtRows_(t, r) && !docBankStmtAppRows_(t, r)) {
    var ch4 = chainOf(); if (!ch4) return null;
    r.거래 = ch4.rows; r.서식 = '사진·화면(잔액 사슬)';
  }
  docBankStmtCheck_(r);
  // 화면 규칙(②·③)으로 읽었지만 잔액 검산이 절반도 안 맞으면 — 잔액 사슬이 더 많은 줄을 검산하면 그것으로 바꾼다(사슬 밖 후보 줄은 세지 않음)
  if (r.서식 !== '구분자 표' && r.서식 !== '사진·화면(잔액 사슬)' && r.검산 && r.검산.맞음 < r.거래.length * 0.5) {
    var ch5 = chainOf();
    if (ch5 && ch5.rows.filter(function (g) { return !g.사슬밖; }).length > r.검산.맞음) { r.거래 = ch5.rows; r.서식 = '사진·화면(잔액 사슬)'; r.경고 = []; docBankStmtCheck_(r); }
  }
  var looseN = r.거래.filter(function (g) { return g.사슬밖; }).length; // [2026.10.18 3차 수정 K] 사슬 밖 후보 줄 — 출처(사진 글자 그대로·검산 안 됨)를 표에 남긴다
  if (looseN) r.참고 = ['잔액 사슬 밖 줄 ' + looseN + '개(사진 첫·끝 줄) — 금액·부호는 사진 글자 그대로, 앞 잔액이 사진 밖이라 검산 안 됨(원문 확인)'];
  var won = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : ''; };
  var outS = r.거래.reduce(function (s, x) { return s + (x.출금액 || 0); }, 0), inS = r.거래.reduce(function (s, x) { return s + (x.입금액 || 0); }, 0);
  var md = '### 통장 거래내역' + (r.은행 ? '(' + r.은행 + ')' : '') + ' — ' + r.서식 + '\n\n' + docMdTable_([['예금주', r.예금주], ['계좌번호', r.계좌번호], ['거래', r.거래.length + '줄 · 출금 ' + won(outS) + ' · 입금 ' + won(inS)], ['잔액 검산', r.검산 && r.검산.전체 ? r.검산.전체 + '줄 중 ' + r.검산.맞음 + '줄 맞음(' + r.검산.순서 + ')' : '']])
    + '\n\n| 날짜 | 시각 | 구분 | 내용 | 출금 | 입금 | 잔액 | 검산 |\n|---|---|---|---|---|---|---|---|\n'
    + r.거래.slice(0, 80).map(function (g) { return '| ' + [g.날짜, g.시각, g.구분, (g.내용 + (g.적요 ? ' ' + g.적요 : '')).slice(0, 30), g.입금 === null ? '?' + won(g.금액) : won(g.출금액), won(g.입금액), g.잔액 == null ? '' : Number(g.잔액).toLocaleString('ko-KR'), g.짝확인필요 ? '⚠짝' : g.잔액검산 ? '✓' : g.사슬밖 ? '사슬 밖(사진 글자 그대로·검산 안 됨)' : ''].map(function (v) { return String(v).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n')
    + (r.거래.length > 80 ? '\n\n… 외 ' + (r.거래.length - 80) + '줄' : '') + (r.참고 && r.참고.length ? '\n\n' + r.참고.map(function (w) { return '- 참고: ' + w; }).join('\n') : '') + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'banktx', label: '통장 거래내역', result: r, md: md };
}

// =========================================================
// [2026.10.14] 상속 사건 서류 자동 정리(토큰 0) — 실제 사건 서류의 글자인식 원문으로 맞춤
// =========================================================
function docYmdKr_(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }

function docMdTable_(rows) { rows = rows.filter(function (x) { return x[1] !== undefined && x[1] !== null && x[1] !== ''; }); return rows.length ? '| 항목 | 내용 |\n|---|---|\n' + rows.map(function (x) { return '| ' + x[0] + ' | ' + String(x[1]).replace(/\|/g, '/').replace(/\n/g, ' ') + ' |'; }).join('\n') : ''; }

// 상속재산분할협의서 — 상속개시일·피상속인, 공동상속인(성명·주민번호), 상속재산(부동산 소재지·면적, 금융 금액), 분할 내용, 작성일
function docInhDivisionParse_(text) {
  var t = String(text || '');
  // [2026.10.15] 제목 변형("상속재산협의분할계약서", "상속재산 분할협의 계약서")도 같은 서류 — 실사건에서 미분류로 빠져 상속인·재산을 못 읽었다
  // [2026.10.16] "상속재산(금융자산) 분할협의서"처럼 괄호로 재산 종류를 붙인 제목도(고객B)
  if (!/상\s*속\s*재\s*산\s*(?:\(\s*[가-힣]{1,6}\s*\)\s*)?(?:분\s*할\s*협\s*의|협\s*의\s*분\s*할)\s*(?:계\s*약\s*)?서/.test(t.slice(0, 600))) return null;
  var r = { 종류: '상속재산분할협의서', 개시일: '', 피상속인: '', 상속인: [], 부동산: [], 금융: [], 분할: [], 미취득: [], 작성일: '', 경고: [] };
  var m = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*([가-힣]{2,4}?)\s*의\s*사\s*망/.exec(t);
  if (m) { r.개시일 = docYmdKr_(m[1], m[2], m[3]); r.피상속인 = m[4]; }
  if (!r.피상속인) { m = /피\s*상\s*속\s*인\s*[:：]?\s*(?:망\s*)?([가-힣]{2,4})(?![가-힣])/.exec(t); if (m && !/[의은는이가]$/.test(m[1])) r.피상속인 = m[1]; }
  if (!r.피상속인) { m = /망\s*([가-힣]{2,4})\s*의\s*사\s*망/.exec(t); if (m) r.피상속인 = m[1]; } // "망 고객B 피상속인의 사망으로 인하여"(고객B 금융자산 협의서)
  if (!r.개시일) { m = /(20\d{2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?\s*사\s*망/.exec(t); if (m) r.개시일 = docYmdKr_(m[1], m[2], m[3]); } // "2026. 4. 6. 사망하였는바"
  // [2026.10.17 세무사님 원칙 — 내용 항목별로] 머리 문장 변형: "2025년 02월 16일, 피상속인 고객C 관계인1의 사망으로"(고객C), "2026년 4월 6일 고객B 피상속인 【주민번호, 주소】의 사망으로"(고객B 부동산용),
  //  "2013년 6월 22일 사망함으로 인하여"(고객E — 이름 없음). 예전엔 개시일·피상속인이 빈칸이었다
  if (!r.개시일) {
    m = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*[,，]?\s*(?:피\s*상\s*속\s*인\s*(?:망\s*)?)?([가-힣]{2,4}?)\s*(?:【[^】]{0,200}】|\([^)]{0,160}\)|\[[^\]]{0,160}\])?\s*의\s*사\s*망/.exec(t);
    if (m) { r.개시일 = docYmdKr_(m[1], m[2], m[3]); if (!r.피상속인) r.피상속인 = m[4]; }
    else { m = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*[,，]?\s*사\s*망\s*(?:함|하였|하여|한)/.exec(t); if (m) r.개시일 = docYmdKr_(m[1], m[2], m[3]); }
  }
  // [2026.10.14] 서명란 글자인식은 이름·번호·주소 순서가 섞인다(실사건: 한 장은 어떤 상속인 이름 다음 줄에 다른 상속인 번호). 이름은 "공동상속인 ○○"마다 모으고,
  // 번호는 이름 바로 뒤에 붙은 것만 — 여러 장에서 같은 이름에 다른 번호가 나오면 비워 둔다(가족관계증명서 번호를 쓴다)
  var nums = {}, names = [], hr = /공\s*동\s*상\s*속\s*인\s*([가-힣]{2,4})(?![가-힣])(\s*\n?\s*\(?\s*(\d{6})\s*-\s*(\d{7}))?/g, h;
  while ((h = hr.exec(t))) {
    if (/^(전원[은이의을]?|으로|모두|각자|들[은이의]|간에?|사이|등[은이]|본인)$/.test(h[1])) continue; // "공동상속인 전원은 …"의 '전원은'을 이름으로 읽던 것(고객B 사건)
    if (names.indexOf(h[1]) === -1) names.push(h[1]);
    if (h[3]) { (nums[h[1]] = nums[h[1]] || []); if (nums[h[1]].indexOf(h[3] + '-' + h[4]) === -1) nums[h[1]].push(h[3] + '-' + h[4]); }
  }
  // [2026.10.17] 머리 문장의 상속인 목록 "공동상속인 김○ ○, 김○○, … 김○○은"(이름이 글자인식으로 띄어 쓰여도 쉼표 단위로 한 사람) — 서명란이 흐리면
  //  이름이 끊겨(고객C 사건: "김○" 1명) 귀속 문장의 상속인을 못 알아봤다. 목록 이름을 먼저, 서명란 이름은 목록 이름의 앞부분(끊긴 이름)이면 버린다
  var hl = /공\s*동\s*상\s*속\s*인\s*(?:으\s*로\s*)?((?:(?:자|녀|처|배우자|남편|아들|딸|장남|차남|삼남|장녀|차녀|삼녀)\s+)?[가-힣](?:\s{0,3}[가-힣]){1,3}(?:\s*[,，]\s*(?:(?:자|녀|처|배우자|남편|아들|딸|장남|차남|삼남|장녀|차녀|삼녀)\s+)?[가-힣](?:\s{0,3}[가-힣]){1,3})+)\s*(?:은|는|이|가)(?=\s)/.exec(t);
  if (hl) {
    var lst0 = hl[1].split(/[,，]/).map(function (s) { return s.replace(/^\s*(?:자|녀|처|배우자|남편|아들|딸|장남|차남|삼남|장녀|차녀|삼녀)\s+/, '').replace(/\s+/g, ''); }).filter(function (s) { return /^[가-힣]{2,4}$/.test(s); });
    if (lst0.length >= 2) {
      names = lst0.concat(names.filter(function (n) { return lst0.indexOf(n) === -1 && !lst0.some(function (x) { return x.length > n.length && x.indexOf(n) === 0; }); }));
    }
  }
  names.forEach(function (n) { r.상속인.push({ 이름: n, 주민번호: nums[n] && nums[n].length === 1 ? nums[n][0] : '' }); });
  // [2026.10.16] 별지 "상속재산(금융자산) 목록" — 기관·계좌번호·금액(지급액/잔액(이자 포함)) 줄. 잔액증명이 없는 기관 계좌를 금융재산 후보로 쓰려고(고객B: 우체국 예금 3억여원이 빠졌다)
  r.금융목록 = [];
  var lst = (t.split(/\[\s*별\s*지\s*\]/)[1] || '').split(/-\s*끝\s*-|인\s*감\s*증\s*명/)[0];
  if (lst) {
    var are = /(\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,4})?)\s*([^\d\n]{0,30}?)\s*(\d{1,3}(?:,\d{3})+|\d{3,})\s*원?(?:\s+(\d{1,3}(?:,\d{3})+)\s*원)?/g, q;
    while ((q = are.exec(lst))) {
      var before = lst.slice(Math.max(0, q.index - 90), q.index);
      var ins = (before.match(/(농협은행|[가-힣]{1,6}농협|[가-힣]{0,4}\s*우체국|[가-힣]{1,8}은행|[가-힣]{1,8}증권|[가-힣]{1,8}금고|[가-힣]{1,8}신협)/g) || []).pop() || '';
      var head = lst.slice(0, q.index), sh = head.lastIndexOf('보험'), sd = Math.max(head.lastIndexOf('예금'), head.lastIndexOf('증권'));
      var a1 = Number(q[3].replace(/,/g, '')), a2 = q[4] ? Number(q[4].replace(/,/g, '')) : null;
      // [2026.10.18 3차 수정 N] 별지 표 칸은 「잔액 | 지급액(이자 포함)」 — 머리 두 줄("지급액 ⏎ (이자 포함)")이 글자 순서상 앞에 나와 첫 금액을 지급액으로 읽어 열이 뒤바뀌었다
      //  (고객B: 농협 …5291 잔액 12,623,370 / 지급액 12,625,144, 우체국 정기예금 잔액 300,000,000 / 지급액 306,673,560 → 협의서 금액 기준 후보 574,093,161원, 맞게는 566,289,738원).
      //  이자를 더한 지급액은 잔액보다 작을 수 없으므로 두 금액이 있으면 작은 쪽 = 잔액(개시일 잔액 후보), 큰 쪽 = 해지·지급 때 이자 포함 금액
      var bal = a2 !== null ? Math.min(a1, a2) : a1, pay = a2 !== null ? Math.max(a1, a2) : null;
      var kindM = (before.match(/([가-힣A-Za-z0-9+]*(?:정기\s*예금|회전\s*예금|적금|예탁금|저축\s*예금|통장|예금)[IⅡ]*)/g) || []).pop() || '';
      r.금융목록.push({ 기관: ins.replace(/\s+/g, ''), 계좌: q[1], 종류: kindM.replace(/\s+/g, ''), 보험: sh > sd || /급부금|보험금/.test(q[2] || ''), 지급액: pay !== null ? pay : a1, 잔액: bal });
    }
  }
  var sec =t.split(/-\s*상\s*속\s*재\s*산\s*-/)[1] || '';
  sec = sec.split(/위\s*협의의\s*성립/)[0];
  sec.split('\n').forEach(function (line) {
    var ln = line.trim();
    var fm = /([가-힣A-Za-z]+(?:은행|증권|저축은행|금고|조합|보험|투자))\s*([가-힣]*)\s*[:：]\s*([\d,]{4,})\s*원/.exec(ln);
    if (fm) { r.금융.push({ 기관: fm[1], 종류: fm[2] || '', 금액: Number(fm[3].replace(/,/g, '')) }); return; }
    var am = /^((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[^\n]*?)\s+(?:(전|답|대|임야|과수원|잡종지|목장용지|공장용지|창고용지|주차장|도로|하천|구거|유지|묘지|학교용지)\s+)?([\d.,]+)\s*(?:m2|㎡)/.exec(ln);
    if (am) r.부동산.push({ 소재지: am[1].replace(/\s+/g, ' ').trim(), 지목: am[2] || '', 면적: Number(am[3].replace(/,/g, '')) });
  });
  var ap = /1\s*동의\s*건물의\s*표시\s*\n?\s*([^\n]+)/.exec(sec), ar = /전유부분[\s\S]{0,80}?(\d{1,4}\s*층\s*\S*\s*호|제\s*\d+\s*층\s*제\s*\d+\s*호)\s*([\d.]+)\s*(?:m2|㎡)/.exec(sec);
  if (ap) r.부동산.push({ 소재지: ap[1].replace(/\s+/g, ' ').trim() + (ar ? ' ' + ar[1].replace(/\s+/g, '') : ''), 지목: '집합건물', 면적: ar ? Number(ar[2]) : null });
  var dv = /\d\.\s*아래\s*상속재산\s*중[^\n]*(?:\n(?!\d\.)[^\n]*)?/g, d;
  var seenDv = {};
  while ((d = dv.exec(t))) {
    var line2 = d[0].replace(/\s+/g, ' ').replace(/\s*\d+\s*부동산\s*$/, '').trim(), key2 = line2.replace(/\s+/g, '');
    if (!seenDv[key2]) { seenDv[key2] = true; r.분할.push(line2); } // 같은 협의서가 두 장 들어 있으면 한 번만
  }
  // [2026.10.17] "부동산의 표시: 경기도 의왕시 오전동 00번지 … 000동 0000호"(한 줄 표시, 고객C) — 별지 목록이 아니면 그 줄이 상속재산
  if (!r.부동산.length) { var pl = /부\s*동\s*산\s*(?:의\s*)?표\s*시\s*[:：]\s*([^\n]+)/.exec(t); if (pl && !/별\s*지/.test(pl[1]) && /[가-힣]+(?:시|군|구)\s/.test(pl[1])) { var pj = /\s(전|답|대|임야|과수원|잡종지|목장용지|공장용지|창고용지|주차장|도로|묘지)\s+([\d.,]+)\s*(?:m2|㎡)/.exec(pl[1]); r.부동산.push({ 소재지: (pj ? pl[1].slice(0, pj.index) : pl[1]).replace(/\s+/g, ' ').trim(), 지목: /\d\s*호/.test(pl[1]) ? '집합건물' : pj ? pj[1] : '', 면적: pj ? Number(pj[2].replace(/,/g, '')) : null }); } }
  // [2026.10.23 ㄷ5] 머리글 "피상속인 ○○○(주민번호, YYYY년 M월 D일 사망)의 공동상속인 …" — 괄호 안 사망일. 공증·법무사 협의서 서식에 흔한 머리 문장
  if (!r.개시일) { m = /\(\s*[^)]{0,40}?((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*사\s*망\s*\)/.exec(t); if (m) r.개시일 = docYmdKr_(m[1], m[2], m[3]); }
  if (!r.피상속인) { m = /피\s*상\s*속\s*인\s*([가-힣]{2,4})\s*\(/.exec(t); if (m) r.피상속인 = m[1]; }
  if (!r.상속인.length) { m = /공\s*동\s*상\s*속\s*인\s*((?:[가-힣]{2,4}\s*[,，]\s*){1,8}[가-힣]{2,4})\s*(?:은|는|이|가)/.exec(t.replace(/\s+/g, ' ')); if (m) m[1].split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (n) { r.상속인.push({ 이름: n, 주민번호: '' }); }); }
  r.귀속 = docInhDivShares_(t, r);
  // [2026.10.23 ㄷ5] 표 꼴 협의서("번호 / 재산 / 상속인 및 지분" 세 칸, 글자층 PDF는 칸이 줄마다) — 번호 줄부터 다음 번호 줄 전까지가 한 재산. 상속인 칸("○○○ 단독", "○○○ 1/2, △△△ 1/2",
  //  "수익자 ○○○", "○○○ 승계")에서 상속인·지분을, 그 앞 줄들에서 재산 표시를 읽는다. 종류는 재산 글(주소·동호 → 집합건물/건물/토지, 예금·보험금·퇴직금·대출). 예전엔 문장 꼴("…은 ○○의 소유로 한다")만 읽어
  //  표 협의서는 귀속이 비고 "오피스텔이 협의서에 없음"처럼 틀린 질문이 났다(가상상속4 — 결함 B10). 분할 귀속은 배우자상속공제(§19 실제 상속분)·재산 대조의 근거
  if (!r.귀속.length) {
    var heirsN = r.상속인.map(function (h) { return h.이름; }).filter(Boolean), Lz = t.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var hdrAt = Lz.findIndex(function (s) { return /^(?:번\s*호|재\s*산|상\s*속\s*인)/.test(s); });
    var blocks = [], cur = null;
    for (var li = Math.max(0, hdrAt); li < Lz.length; li++) {
      var s0 = Lz[li];
      if (/^\d{1,2}$/.test(s0) && (!cur || Number(s0) === cur.n + 1)) { if (cur) blocks.push(cur); cur = { n: Number(s0), lines: [] }; continue; }
      if (!cur) continue;
      if (/^(?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일$|^상\s*속\s*인\s*\(|^위\s*협\s*의|^\(인감\)/.test(s0)) break;
      cur.lines.push(s0);
    }
    if (cur) blocks.push(cur);
    var heirRe = heirsN.length ? new RegExp('(' + heirsN.map(function (n) { return n.split('').join('\\s*'); }).join('|') + ')') : null;
    blocks.forEach(function (b) {
      if (!heirRe) return;
      var hi = -1; for (var q = b.lines.length - 1; q >= 0; q--) if (heirRe.test(b.lines[q]) && /단독|지분|\d+\s*\/\s*\d+|분의|수익자|승계|상속|각/.test(b.lines[q]) || (heirRe.test(b.lines[q]) && q === b.lines.length - 1)) { hi = q; break; }
      if (hi < 0) return;
      var prop = b.lines.slice(0, hi).join(' ').replace(/\s+/g, ' ').trim(), own = b.lines.slice(hi).join(' ').replace(/\s+/g, ' ');
      if (!prop) return;
      var kind = /오\s*피\s*스\s*텔|\d\s*동\s*\d+\s*호|\d+\s*호\s*\(|아파트|제\s*\d+\s*호/.test(prop) ? '집합건물' : /건\s*물|주\s*택/.test(prop) && /(시|군|구)\s/.test(prop) ? '건물' : /^(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)/.test(prop) ? '토지' : /예\s*금|적\s*금|채\s*권/.test(prop) ? '예금' : /보\s*험\s*금/.test(prop) ? '보험금' : /퇴\s*직\s*금/.test(prop) ? '퇴직금' : /대\s*출|채\s*무|차\s*입/.test(prop) ? '채무' : '기타';
      var rows = [], hm2, hre = new RegExp('(' + heirsN.map(function (n) { return n.split('').join('\\s*'); }).join('|') + ')\\s*(?:\\(\\s*[가-힣]{1,6}\\s*\\))?\\s*(단\\s*독|(\\d+)\\s*/\\s*(\\d+)|(\\d+)\\s*분\\s*의\\s*(\\d+)|승\\s*계|수\\s*익\\s*자)?', 'g');
      // 예금 줄은 대조 코드가 쓰는 '금융' 종류로(전부 = "예금채권 전부"처럼 특정 계좌가 아닌 전체, 기관·금액은 글에서) — 가상상속5: '예금'으로 두어 "상속재산 목록에서 못 찾음"(Q2)이 났다
      var finAll = kind === '예금' && /전\s*부|전\s*액|모\s*든|일\s*체/.test(prop), finOrgs = (prop.match(/[가-힣]{1,6}(?:은행|농협|수협|신협|금고|증권|우체국)/g) || []).join('·'), finAmt = (prop.match(/\d{1,3}(?:,\d{3}){2,}/g) || []).map(function (v) { return Number(v.replace(/,/g, '')); })[0] || null;
      while ((hm2 = hre.exec(own))) { var sh = hm2[2] ? (hm2[3] ? hm2[3] + '/' + hm2[4] : hm2[5] ? hm2[6] + '/' + hm2[5] : /단\s*독/.test(hm2[2]) ? '1/1' : hm2[2].replace(/\s+/g, '')) : (/수\s*익\s*자/.test(own) ? '1/1' : ''); var row9 = { 재산: prop, 종류: kind === '예금' ? '금융' : kind, 상속인: hm2[1].replace(/\s+/g, ''), 지분: sh || '1/1', 표: true }; if (kind === '예금') { row9.전부 = finAll; row9.기관 = finOrgs; row9.금액 = finAmt; } rows.push(row9); }
      if (!rows.length) return;
      rows.forEach(function (x) { r.귀속.push(x); });
      if (/^(집합건물|건물|토지)$/.test(kind) && !r.부동산.some(function (p) { return p.소재지 === prop; })) { var am2 = /((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[^(]*?(?:\d+\s*호|\d+(?:-\d+)?))/.exec(prop), ar2 = /전\s*용\s*([\d.]+)\s*(?:㎡|m2)/.exec(prop); r.부동산.push({ 소재지: am2 ? am2[1].replace(/\s+/g, ' ').trim() : prop, 지목: kind, 면적: ar2 ? Number(ar2[1]) : null }); }
    });
  }
  var nm = /([가-힣]{2,4})\s*은\s*아래\s*모든\s*상속재산에\s*대하여\s*상속을\s*받지\s*않/.exec(t); if (nm) r.미취득.push(nm[1]);
  var wd = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*\n\s*공\s*동\s*상\s*속\s*인/.exec(t); if (wd) r.작성일 = docYmdKr_(wd[1], wd[2], wd[3]);
  if (!r.개시일) r.경고.push('상속개시일(사망일)을 읽지 못함');
  if (!r.상속인.length) r.경고.push('공동상속인 서명란을 읽지 못함');
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var md = '### 상속재산분할협의서\n\n' + docMdTable_([['상속개시일', r.개시일], ['피상속인', r.피상속인], ['공동상속인', r.상속인.map(function (x) { return x.이름; }).join(', ')], ['작성일', r.작성일], ['분할에서 재산을 받지 않는 상속인', r.미취득.join(', ')]])
    + (r.부동산.length || r.금융.length ? '\n\n**상속재산**\n\n' + r.부동산.map(function (x) { return '- 부동산: ' + x.소재지 + (x.지목 && x.지목 !== '집합건물' ? ' ' + x.지목 : '') + (x.면적 ? ' ' + x.면적 + '㎡' : ''); }).concat(r.금융.map(function (x) { return '- 금융: ' + x.기관 + ' ' + x.종류 + ' ' + won(x.금액); })).join('\n') : '')
    + (r.분할.length ? '\n\n**분할 내용**\n\n' + r.분할.map(function (x) { return '- ' + x; }).join('\n') : '')
    + (r.귀속.length ? '\n\n**재산별 귀속**\n\n| 재산 | 종류 | 받는 상속인 | 지분 |\n|---|---|---|---|\n' + r.귀속.map(function (x) { return '| ' + String(x.재산).replace(/\|/g, '/') + ' | ' + x.종류 + ' | ' + x.상속인 + ' | ' + (x.지분 || '⚠ 안 적힘') + ' |'; }).join('\n') : '')
    + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'inhdivision', label: '상속재산분할협의서', result: r, md: md };
}

// [2026.10.17 세무사님 원칙 — 모든 서류는 내용 항목별로] 분할협의서의 귀속 문장을 재산별·상속인별 항목 {재산, 종류, 상속인, 지분}으로 쪼갠다.
//  문장 형식: "위 상속재산은 고객C의 소유로 한다"(고객C), "별지 목록 1번 기재 부동산은 A, B, C가 각 공유지분 3분의 1씩 상속받기로 하고"·"…은 C가 단독으로 상속받기로 한다"(고객B),
//  "별지 목록 기재 금융자산에 관하여는 A 1/3 지분, B 1/3 지분 …으로 소유하기로 한다"(고객B 금융), "아래 상속재산 중 2 부동산(김포시 아파트)은 A 4분의 1, B 4분의 2 소유로 한다"(고객O),
//  "위 부동산을 공동상속인중 ○○ (1분의 1)의 소유로 한다"(고객E), "…을 각 1/2씩 공유한다". 예전엔 문장을 통째 글로만 두어 어느 재산을 누가 얼마나 받는지 칸이 없었다(고객C·고객B은 그 글조차 못 읽음).
//  재산이 "별지 목록 N번"·"아래 N 부동산"처럼 번호로 적히면 목록의 그 번호 칸(주소·동·호·지목·은행)을 재산 표시로. 검산: 재산마다 지분 합 = 1(아니면 ⚠)
function docInhDivShares_(t, r) {
  var out = [];
  var heirs = (r.상속인 || []).map(function (h) { return h.이름; }).filter(Boolean);
  var REL = '(?:자|녀|처|배우자|남편|아들|딸|장남|차남|삼남|장녀|차녀|삼녀)';
  // 번호 매김 "1." "2)" 의 점과 소수점이 문장 끝(.)으로 잘리지 않게 바꿔 둔다
  var flat = String(t).replace(/(\d)\.(\d)/g, '$1٫$2').replace(/(^|\n)\s*(\d{1,2})\s*[.)]+\s*/g, '$1§$2 ').replace(/\s+/g, ' ');
  var VERB = '(?:소\\s*유\\s*(?:로\\s*)?(?:한다|하기\\s*로\\s*(?:한다|하며|하고))|(?:단\\s*독\\s*(?:으\\s*로\\s*)?)?상\\s*속\\s*(?:받기|하기)\\s*로\\s*(?:한다|하며|하고)|단\\s*독\\s*(?:으\\s*로\\s*)?(?:상속|취득|소유)\\s*(?:한다|받는다)|공\\s*유\\s*(?:로\\s*)?(?:한다|하기\\s*로\\s*(?:한다|하며|하고))|(?:취\\s*득|귀\\s*속)\\s*(?:한다|하기\\s*로\\s*(?:한다|하며|하고)))';
  var cre = new RegExp('(?:^|[.。]\\s*|,\\s*|(?=§\\d))((?:(?![.。]).){2,260}?)' + VERB, 'g'), m;
  var nameRe = function (n) { return new RegExp(n.split('').join('\\s*'), 'g'); };
  // 번호 목록 칸("1 부동산 …", "1. 건물 …", "3 국민은행 예금 : 17,306,378원") — 줄 첫머리 번호 + 재산 종류 낱말
  var HEAD = '(?=\\s*(?:부\\s*동\\s*산|건\\s*물|토\\s*지|1\\s*동\\s*의|구분\\s*건물|집합\\s*건물|[가-힣]{1,8}(?:은행|농협|우체국|증권|금고|신협)|예\\s*금|자\\s*동\\s*차|차\\s*량))';
  var blockOf = function (n) {
    var hre = new RegExp('(?:^|\\n)\\s*' + n + '\\s*[.)]?\\s*' + HEAD, 'g'), hm, best = null;
    while ((hm = hre.exec(t))) { best = hm; break; }
    if (!best) return null;
    var rest = t.slice(best.index + best[0].length), nx = new RegExp('\\n\\s*\\d{1,2}\\s*[.)]?\\s*' + HEAD + '|위\\s*협\\s*의|-\\s*이\\s*상\\s*-|-\\s*끝\\s*-').exec(rest);
    var blk = nx ? rest.slice(0, nx.index) : rest.slice(0, 900);
    var head = (/^\s*(\S+(?:\s*의\s*건물의\s*표시)?)/.exec(blk) || [])[1] || '';
    var addr = (/(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[가-힣]*\s+[가-힣]+(?:시|군|구)[^\n\[]*/.exec(blk) || [])[0] || '';
    addr = addr.replace(/\s+(?:전|답|대|임야|과수원|잡종지|목장용지|공장용지|창고용지|주차장|도로|하천|구거|유지|묘지|학교용지)\s+[\d.,]+\s*(?:m2|㎡).*$/, '').replace(/\s+/g, ' ').trim();
    var dong = /제?\s*(\d{1,4})\s*동(?![가-힣])/.exec(blk), ho = /제?\s*(\d{1,5})\s*호(?![가-힣])/.exec(blk);
    if (addr && dong && !/\d\s*동(?![가-힣])/.test(addr)) addr += ' 제' + dong[1] + '동';
    if (addr && ho && !/\d\s*호(?![가-힣])/.test(addr)) addr += ' 제' + ho[1] + '호';
    var bank = (/([가-힣]{1,8}(?:은행|농협|우체국|증권|금고|신협))/.exec(blk) || [])[1] || '';
    var amt = /(\d{1,3}(?:,\d{3})+)\s*원/.exec(blk);
    var kind = /토\s*지/.test(head) ? '토지' : /1\s*동|구분|집합/.test(head) ? '집합건물' : /건\s*물/.test(head) ? '건물' : /자\s*동\s*차|차\s*량/.test(head) ? '차량'
      : bank || /예\s*금/.test(head) ? '금융' : /전유|\d\s*호(?![가-힣])/.test(blk) ? '집합건물' : /(?:^|\s)(?:전|답|대|임야|과수원|잡종지)\s+[\d.,]+\s*(?:m2|㎡)/.test(blk) ? '토지' : '부동산';
    if (kind === '금융') return { 재산: bank + (/예\s*금/.test(blk) ? ' 예금' : '') + (amt ? '(' + amt[1] + '원)' : ''), 종류: '금융', 기관: bank, 금액: amt ? Number(amt[1].replace(/,/g, '')) : null };
    // 피상속인이 공유자였으면 목록에 "고객B 피상속인지분전부(공유지분2분의1) 이전" — 상속인 지분 합은 이 몫과 같아야 한다(고객B 토지: 1/6씩 3명 = 1/2)
    var ds = /지\s*분\s*전\s*부\s*\(?\s*공\s*유\s*지\s*분\s*(\d+)\s*분\s*의\s*(\d+)/.exec(blk);
    return addr ? { 재산: addr, 종류: kind, 피상속인지분: ds ? ds[2] + '/' + ds[1] : '' } : null;
  };
  var kindOf = function (s) { return /토\s*지|대\s*지|(?:^|\s)(?:전|답|임야)(?:\s|$)/.test(s) ? '토지' : /아\s*파\s*트|\d\s*호(?![가-힣])|연립|다세대|오피스텔/.test(s) ? '집합건물' : /건\s*물|주\s*택|상\s*가/.test(s) ? '건물' : /은\s*행|예\s*금|계\s*좌|증\s*권|보\s*험|금\s*융|농협|우체국|금고|신협|주\s*식/.test(s) ? '금융' : /자\s*동\s*차|차\s*량|\d{2,3}\s*[가-힣]\s*\d{4}/.test(s) ? '차량' : /번지|\d+-\d+|[가-힣]+(?:동|리|가)\s*\d/.test(s) ? '부동산' : ''; };
  var seen = {}, listed = (r.부동산 || []).length + (r.금융 || []).length;
  while ((m = cre.exec(flat))) {
    var body = m[1];
    if (/받\s*지\s*않|포\s*기/.test(body)) continue; // "○○은 … 상속을 받지 않기로 한다"는 미취득(따로 읽음)
    // 상속인 이름 위치 — 협의서의 상속인 목록 이름(글자 사이 띄어쓰기 허용), 없으면 지분·소유 표현 앞 이름
    var hits = [];
    heirs.forEach(function (n) { var re = nameRe(n), q; while ((q = re.exec(body))) hits.push({ n: n, at: q.index, end: q.index + q[0].length }); });
    if (!hits.length) {
      var fre = /([가-힣]{2,4})\s*(?=\(?\s*\d+\s*분\s*의|\d+\s*\/\s*\d+|의\s*소\s*유|[이가]\s*(?:단\s*독|각\s))/g, fq;
      while ((fq = fre.exec(body))) { if (!/^(?:상속인|공동|지분|목록|재산|부동산|금융|자산|전원|각자|모두)$/.test(fq[1]) && !/(?:인|산|록|분)$/.test(fq[1])) hits.push({ n: fq[1], at: fq.index, end: fq.index + fq[1].length }); }
    }
    if (!hits.length) continue;
    hits.sort(function (a, b) { return a.at - b.at; });
    hits = hits.filter(function (h, i) { return !hits.slice(0, i).some(function (p) { return p.n === h.n || (h.at < p.end); }); });
    var prop = body.slice(0, hits[0].at);
    // 문장이 앞 글(목록 머리·"부동산의 표시: …")까지 이어 읽혔으면 마지막 "위·아래·별지·번호" 표지부터가 재산 표시
    var mk, mkAt = -1, mre = /§\d+|(?:^|\s)(?:위|아래|별\s*지)\s/g; while ((mk = mre.exec(prop))) mkAt = mk.index;
    if (mkAt > 0) prop = prop.slice(mkAt);
    prop = prop.replace(/^\s*§\d+\s*/, '').replace(/\s*(?:공\s*동\s*)?(?:상\s*속\s*인\s*)?(?:중\s*)?(?:으\s*로\s*)?\s*(?:자\s*)?$/, '').replace(/\s*(?:은|는|을|를|에\s*관하여는|에\s*대하여는|에\s*대해서는)\s*(?:공\s*동\s*)?(?:상\s*속\s*인\s*)?(?:중\s*)?$/, '').replace(new RegExp('\\s*' + REL + '$'), '').replace(/٫/g, '.').trim();
    var heirPart = body.slice(hits[0].at);
    // 재산 — 번호로 적힌 것은 목록 칸, "위 상속재산"은 목록이 하나면 그것, "별지 목록 기재 금융자산"은 금융 목록 전부
    var item = null, num = /(?:§)?(\d{1,2})\s*번?\s*(?:기\s*재\s*)?(?=\s*(?:부\s*동\s*산|건\s*물|토\s*지|[가-힣]{1,8}(?:은행|농협|우체국|증권|금고|신협)|예\s*금|자\s*동\s*차|차\s*량|금\s*융))/.exec(prop.replace(/^§\d+\s*/, ''));
    if (num) item = blockOf(num[1]);
    if (!item && /금\s*융\s*(?:자\s*산|재\s*산)/.test(prop) && /별\s*지|전\s*부|모\s*든/.test(prop)) item = { 재산: '금융자산 전부(별지 목록' + ((r.금융목록 || []).length ? ' ' + r.금융목록.length + '건' : '') + ')', 종류: '금융', 전부: true };
    if (!item && /^(?:위|아래|이)?\s*(?:모든\s*)?상\s*속\s*재\s*산(?:\s*(?:전부|모두|일체))?$|^위\s*(?:부\s*동\s*산|재\s*산)$/.test(prop)) {
      if (listed === 1) { var one = (r.부동산 || [])[0]; item = one ? { 재산: one.소재지, 종류: one.지목 === '집합건물' ? '집합건물' : one.지목 ? '토지' : (kindOf(one.소재지) || '부동산') } : { 재산: r.금융[0].기관 + ' ' + r.금융[0].종류, 종류: '금융', 기관: r.금융[0].기관, 금액: r.금융[0].금액 }; }
      else item = { 재산: '상속재산 전부', 종류: '전부', 전부: true };
    }
    if (!item) item = { 재산: prop.replace(/\(\s*\)/g, '').trim(), 종류: kindOf(prop) || '기타' };
    if (!item.재산 || /협\s*의|분\s*할\s*하기|상\s*속\s*에\s*있어/.test(item.재산) || /(?:다\s*음|아\s*래)\s*[과와]?\s*같\s*이/.test(heirPart)) continue; // 머리 문장("… 다음과 같이 상속하기로 한다")은 귀속이 아님
    // 지분 — 이름 뒤 "n분의 m"·"m/n", 끝의 "각 … n분의 m씩"은 모두에게, 혼자면 단독(1/1)
    var frac = function (s) { var a = /(\d+)\s*분\s*의\s*(\d+(?:[٫.]\d+)?)/.exec(s); if (a) return { 분자: Number(a[2].replace('٫', '.')), 분모: Number(a[1]) }; var b = /(\d+)\s*\/\s*(\d+)/.exec(s); return b ? { 분자: Number(b[1]), 분모: Number(b[2]) } : null; };
    var each = /각\s*(?:공\s*유\s*)?(?:지\s*분\s*)?(?:(\d+)\s*분\s*의\s*(\d+)|(\d+)\s*\/\s*(\d+))\s*씩/.exec(heirPart);
    var eachF = each ? (each[1] ? { 분자: Number(each[2]), 분모: Number(each[1]) } : { 분자: Number(each[3]), 분모: Number(each[4]) }) : null;
    var rows = hits.map(function (h, i) {
      var seg = body.slice(h.end, i + 1 < hits.length ? hits[i + 1].at : body.length);
      var f = eachF || frac(seg.slice(0, 40));
      if (!f && hits.length === 1) f = { 분자: 1, 분모: 1 };
      return { 재산: item.재산, 종류: item.종류, 상속인: h.n, 지분: f ? f.분자 + '/' + f.분모 : '', 분자: f ? f.분자 : null, 분모: f ? f.분모 : null, 전부: !!item.전부, 기관: item.기관 || '', 금액: item.금액 || null, 피상속인지분: item.피상속인지분 || '', 원문: (prop + ' → ' + heirPart).replace(/٫/g, '.').replace(/§(\d+)/g, '$1.').slice(0, 200) };
    });
    rows.forEach(function (x) { var k = (x.재산 + '|' + x.종류 + '|' + x.상속인 + '|' + x.지분).replace(/\s+/g, ''); if (!seen[k]) { seen[k] = 1; out.push(x); } }); // 같은 협의서 사본 두 장은 한 번만
  }
  // 검산 — 재산마다 지분 합 = 1, 받는 사람이 협의서 상속인 목록에 있는지
  var byProp = {};
  out.forEach(function (x) { var pk = x.재산 + ' (' + x.종류 + ')'; (byProp[pk] = byProp[pk] || []).push(x); });
  Object.keys(byProp).forEach(function (k) {
    var g = byProp[k];
    if (g.some(function (x) { return !x.분모; })) { r.경고.push('귀속 지분이 안 적힘: ' + k + ' — ' + g.map(function (x) { return x.상속인; }).join(', ') + '(원문 확인)'); return; }
    var s = g.reduce(function (t2, x) { return t2 + x.분자 / x.분모; }, 0), dsh = /^(\d+(?:\.\d+)?)\/(\d+)$/.exec(g[0].피상속인지분 || ''), dv0 = dsh ? Number(dsh[1]) / Number(dsh[2]) : 1;
    if (Math.abs(s - 1) > 1e-6 && Math.abs(s - dv0) > 1e-6) r.경고.push('귀속 지분 합이 1이 아님: ' + k + ' — ' + g.map(function (x) { return x.상속인 + ' ' + x.지분; }).join(', ') + ' (합 ' + Math.round(s * 1000) / 1000 + ', 원문 확인)');
  });
  if (heirs.length) out.forEach(function (x) { if (!heirs.some(function (n) { return n === x.상속인; })) r.경고.push('귀속받는 ' + x.상속인 + '이(가) 협의서 상속인 목록에 없음(' + x.재산 + ') — 이름 원문 확인'); });
  return out;
}

// 장례비용 내역(유족이 정리한 지출표) — 지출 총액(A). 항목별 금액은 표가 흩어져 읽히므로 원문 확인용으로 이름만.
function docFuneralListParse_(text) {
  var t = String(text || '');
  // 장례식장 정산서(협력업체별 금액 + [정산금액]) — 증빙
  var sm = /정\s*산\s*금\s*액\s*\]?\s*\n?\s*([\d,]{5,})/.exec(t);
  if (sm && /장\s*례/.test(t)) {
    // [2026.10.14] 정산서는 확인서·집계표 두 번 나오고, "정산금액" 이름표 바로 뒤가 첫 항목 금액인 배치도 있다(실사건: 3,584,000을 합계로 읽음).
    // 항목은 첫 묶음만(첫 금액이 다시 나오면 두 번째 표), 합계는 "항목 합과 같은 금액이 문서에 있으면" 그것 — 검산으로 확정
    var tn = t.replace(/(\d)\.(\d{3})(?=[^\d]|$)/g, '$1,$2');
    // [2026.10.14 실서버] 확인서·집계표가 같은 항목을 두 번 싣고 서버 글자인식은 순서도 달라 항목 합이 두 배가 됐다 — 금액이 같은 항목은 한 번만,
    // 그중 "나머지 항목 합과 같은 금액"은 합계 줄이므로 항목에서 뺀다
    // 항목은 품목별 내역("장례비용내역") 앞의 확인서·집계표에서만, 금액과 같은 줄에 붙은 설명이 있는 줄만(실서버 원문: 품목 내역 금액까지 항목으로 세어 5천만원이 됨)
    var region = tn.split(/품\s*목\s*명/)[0]; // 품목별 내역 표(품목명·분류명·수량·금액) 앞까지
    var items = [], ir = /\n\s*([\d]{1,3}(?:,\d{3})+)[ \t|]*([^\n\d]{2,40})/g, ix;
    var sum = 0, hitTotal = false;
    while ((ix = ir.exec(region))) { var v0 = Number(ix[1].replace(/,/g, '')); if (v0 && !items.some(function (q) { return q.금액 === v0; })) items.push({ 금액: v0, 내역: ix[2].trim() }); }
    var all0 = items.reduce(function (a, b) { return a + b.금액; }, 0);
    var totIt = items.filter(function (q) { return items.length > 2 && q.금액 * 2 === all0; })[0];
    if (totIt) { items = items.filter(function (q) { return q !== totIt; }); hitTotal = true; }
    sum = items.reduce(function (a, b) { return a + b.금액; }, 0);
    var amts = (tn.match(/\d{1,3}(?:,\d{3})+/g) || []).map(function (x) { return Number(x.replace(/,/g, '')); });
    var first = Number(sm[1].replace(/,/g, ''));
    var rs = { 종류: '장례식장 정산서', 합계: items.length > 1 && (hitTotal || amts.indexOf(sum) !== -1) ? sum : first, 항목: items, 증빙: true, 경고: [] };
    rs.검산 = sum === rs.합계;
    if (!rs.검산) rs.경고.push('항목 합(' + sum.toLocaleString('ko-KR') + '원)과 정산금액을 맞추지 못함 — 원문 확인');
    return { type: 'funerallist', label: '장례식장 정산서', result: rs, md: '### 장례식장 정산서\n\n' + docMdTable_([['정산금액', rs.합계.toLocaleString('ko-KR') + '원' + (rs.검산 ? ' (항목 합 = 정산금액 ✓)' : '')], ['항목', items.map(function (x) { return x.내역.split(/[,(]/)[0] + ' ' + x.금액.toLocaleString('ko-KR'); }).join(' · ')]]) + (rs.경고.length ? '\n\n' + rs.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '') };
  }
  if (!/장\s*례\s*비\s*용\s*내\s*역/.test(t) || !/지\s*출\s*액|지\s*출\s*내\s*역/.test(t) || /승\s*인\s*번\s*호/.test(t)) return null;
  var r = { 종류: '장례비용 내역(지출표)', 합계: null, 항목: [], 경고: [] };
  var m = /지\s*출\s*액\s*\(?\s*총\s*액\s*\)?\s*\n?\s*[#₩W￦]?\s*([\d,]{5,})/.exec(t);
  if (m) r.합계 = Number(m[1].replace(/,/g, ''));
  ['장례식장', '장례용품', '화장장', '화원', '식당', '사진', '병원비', '버스', '주차', '도우미', '헌금', '감사'].forEach(function (k) { if (new RegExp(k).test(t)) r.항목.push(k); });
  if (!r.합계) r.경고.push('지출 총액을 읽지 못함');
  r.경고.push('유족이 정리한 지출표 — 공제는 증빙(영수증) 있는 금액 기준(상증령 §9②, 일반 1천만원 한도). 헌금·감사금 등은 장례비용 아님');
  var md = '### 장례비용 내역(지출표)\n\n' + docMdTable_([['지출 총액', r.합계 ? r.합계.toLocaleString('ko-KR') + '원' : ''], ['보이는 지출 항목', r.항목.join(', ')]]) + '\n\n' + r.경고.map(function (w, i) { return (i === r.경고.length - 1 ? '- 참고: ' : '- ⚠ ') + w; }).join('\n');
  return { type: 'funerallist', label: '장례비용 내역', result: r, md: md };
}

// [2026.10.17 세무사님 원칙 — 모든 서류는 내용 항목별로] 유족이 정리한 장례비 명세서(줄마다 일자·적요·금액·지급처·지출증빙, 또는 "1. 지급처(적요) : 금액원" 목록).
//  예전엔 영수증(고객A: 명세서 합계 13,282,950원이 영수증 하나로 들어가 구성 영수증과 두 번 셈)이나 봉안시설 계약서(고객B: 첨부 화장장 영수증의 "봉안·자연장지" 글자)로 분류됐다.
//  명세서는 증빙이 아니라 항목 목록 — 줄마다 쪼개 두고, 영수증과의 대조·공제 판단은 caseProcInhFacts0_에서. 봉안비용 구획의 줄은 봉안으로(상증령 §9② 별도 5백만원 한도).
function docFuneralStatementParse_(text) {
  var t = String(text || '');
  if (!/장\s*례\s*비\s*용/.test(t.slice(0, 300)) || /지\s*출\s*액\s*\(?\s*총\s*액/.test(t) || /정\s*산\s*금\s*액/.test(t)) return null; // 지출표(총액·분담액)·장례식장 정산서는 각자 규칙
  var num = function (s) { return Number(String(s).replace(/[^\d]/g, '')); };
  var notF = function (s) { return /헌\s*금|감\s*사|사\s*례|49\s*재|사\s*십\s*구\s*재|삼\s*우|제\s*사|탈\s*상|답\s*례|진\s*료\s*비|병\s*원\s*비/.test(s); };
  var rows = [], m, r = { 종류: '장례비 명세서(유족 정리)', 명세서: true, 합계: null, 일반합계: null, 봉안합계: null, 줄: [], 경고: [] };
  if (/지\s*출\s*증\s*빙/.test(t) && /적\s*요/.test(t)) {
    // ① 표 형식 — "25-12-19 상조물품 6,300,000 신용카드영수증 …", 구획 이름표(일반-장례식장 / 봉안비용)가 줄 앞에 온다
    var re1 = /(\d{2,4})-(\d{1,2})-(\d{1,2})\s+([^\d\n]{1,24}?)\s*\(?\s*(\d{1,3}(?:,\d{3})+)/g;
    while ((m = re1.exec(t))) {
      var before = t.slice(0, m.index), lastG = -1, gm, gre = /일\s*반\s*[-–]/g;
      while ((gm = gre.exec(before))) lastG = gm.index;
      var lastNi = -1, nm0, nre = /봉\s*안\s*비\s*용/g; while ((nm0 = nre.exec(before))) lastNi = nm0.index;
      rows.push({ 일자: (m[1].length === 2 ? '20' + m[1] : m[1]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2), 적요: m[4].trim(), 금액: num(m[5]), 봉안: lastNi > lastG, 아님: notF(m[4]) });
    }
    m = /합\s*계\s*([\d,]{5,})/.exec(t); if (m) r.합계 = num(m[1]);
    m = /일\s*반\s*비\s*용\s*([\d,]{5,})/.exec(t); if (m) r.일반합계 = num(m[1]);
    m = /봉\s*안\s*비\s*용\s*([\d,]{5,})/.exec(t); if (m) r.봉안합계 = num(m[1]);
  } else {
    // ② 번호 목록 — "8. 한림장례식장(장례식장 시설사용료): 4,930,000원, 고객B 형제 카드결제", 날짜 머리줄 "(삼우제: 4월 10일)" 아래 줄은 그 구획
    m = /전\s*체\s*합\s*계\s*[:：]?\s*([\d,]{5,})/.exec(t);
    var end = m ? m.index : t.length; if (m) r.합계 = num(m[1]);
    var head = t.slice(0, end), re2 = /(?:^|\n)\s*(\d{1,2})\.\s*([^\n:：]{2,60}?)\s*[:：]\s*\n?\s*(\d{1,3}(?:,\d{3})+)\s*원/g;
    while ((m = re2.exec(head))) {
      var sec = '', sm, sre = /(?:^|\n)\s*\(([^)\n]{2,30})\)[ \t]*(?=\n|$)/g, pre = head.slice(0, m.index);
      while ((sm = sre.exec(pre))) sec = sm[1];
      rows.push({ 번호: Number(m[1]), 일자: '', 적요: m[2].trim(), 금액: num(m[3]), 구획: sec, 봉안: /봉\s*안|납\s*골|자\s*연\s*장|수\s*목\s*장|안\s*치\s*단/.test(m[2]), 아님: notF(m[2]) || notF(sec) });
    }
    if (rows.length < 3) return null;
    // [2026.10.17] 금액이 떨어져 나간 번호 줄 하나(고객B "21. (주)정연(2층 카페)(음료) :" 뒤에 소계 "합계: 99,700원"이 끼고 25,700원이 그 뒤에) —
    //  빠진 번호가 딱 하나이고 "전체 합계 − 줄 합" 금액이 그 줄 뒤에 그대로 적혀 있을 때만 그 줄의 금액으로(검산으로 확정, 지어내지 않음)
    var got = rows.map(function (q) { return q.번호; }), lre = /(?:^|\n)\s*(\d{1,2})\.\s*([^\n:：]{2,60}?)\s*[:：]/g, lm, miss = [];
    while ((lm = lre.exec(head))) if (got.indexOf(Number(lm[1])) === -1 && !miss.some(function (q) { return q.n === Number(lm[1]); })) miss.push({ n: Number(lm[1]), label: lm[2].trim(), at: lm.index });
    var sum0 = rows.reduce(function (a, q) { return a + q.금액; }, 0);
    if (miss.length === 1 && r.합계 && r.합계 > sum0) {
      var dif = r.합계 - sum0, tail = head.slice(miss[0].at, miss[0].at + 200);
      if (new RegExp('(^|[^\\d,])' + dif.toLocaleString('en-US') + '\\s*원').test(tail)) {
        var sec2 = '', sm2, sre2 = /(?:^|\n)\s*\(([^)\n]{2,30})\)[ \t]*(?=\n|$)/g, pre2 = head.slice(0, miss[0].at);
        while ((sm2 = sre2.exec(pre2))) sec2 = sm2[1];
        rows.push({ 번호: miss[0].n, 일자: '', 적요: miss[0].label, 금액: dif, 구획: sec2, 봉안: /봉\s*안|납\s*골|자\s*연\s*장|수\s*목\s*장|안\s*치\s*단/.test(miss[0].label), 아님: notF(miss[0].label) || notF(sec2), 차액: true });
        r.차액맞춤 = miss[0].n + '번 줄 금액이 떨어져 있어 전체 합계 − 나머지 줄 합 = ' + dif.toLocaleString('ko-KR') + '원(줄 뒤에 같은 금액이 적힘)으로 맞춤';
      }
    }
  }
  if (!rows.length) return null;
  r.줄 = rows;
  var tot = rows.reduce(function (a, q) { return a + q.금액; }, 0);
  r.검산 = !!r.합계 && tot === r.합계;
  if (r.합계 && !r.검산) r.경고.push('줄 금액 합(' + tot.toLocaleString('ko-KR') + '원)이 명세서 합계(' + r.합계.toLocaleString('ko-KR') + '원)와 다름 — 합계에 안 들어간 줄·못 읽은 줄 확인');
  r.경고.push('유족이 정리한 명세서 — 증빙이 아니라 항목 목록. 줄마다 영수증과 대조해 한 번만 셈(명세서 합계를 따로 더하지 않음)' + (r.차액맞춤 ? ' · ' + r.차액맞춤 : ''));
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var md = '### 장례비 명세서(유족 정리)\n\n' + docMdTable_([['합계', r.합계 ? won(r.합계) + (r.검산 ? ' (줄 합 = 합계 ✓)' : '') : ''], ['일반비용', r.일반합계 ? won(r.일반합계) : ''], ['봉안비용', r.봉안합계 ? won(r.봉안합계) : '']])
    + '\n\n| 적요 | 금액 | 구분 |\n|---|---|---|\n' + rows.map(function (q) { return '| ' + q.적요.replace(/\|/g, '/') + ' | ' + won(q.금액) + ' | ' + (q.아님 ? '장례비 아님(후보)' : q.봉안 ? '봉안' : '일반') + ' |'; }).join('\n')
    + '\n\n' + r.경고.map(function (w, i) { return (i === r.경고.length - 1 ? '- 참고: ' : '- ⚠ ') + w; }).join('\n');
  return { type: 'funerallist', label: '장례비 명세서', result: r, md: md };
}

// [2026.10.17] 한 PDF에 장례 결제 서류 여러 장(카드전표·장례식장영수증·이용내역서·장례비용내역서·설치 내역서·화장장 영수증)이 묶인 것 — 서식 경계로 쪼개
//  구간마다 {상호, 승인번호, 금액, 분류}. 같은 결제의 영수증·매출전표·내역서는 금액이 같으면 한 번만. 예전엔 파일 전체에서 금액 하나만(고객C: 상조 4,235,800만 남고
//  장례식장 9,775,200은 버려짐 / 고객B: 6건 중 4,930,000 하나). 구간 금액은 "합계와 같은 금액이 두 번 나오거나 다른 금액들의 합"인 것으로 검산해 고른다.
function docFuneralSegments_(text) {
  var t = String(text || '');
  var B = /신\s*용\s*카\s*드\s*매\s*출\s*전\s*표|(?:^|\n)[ \t]*매\s*출\s*전\s*표|장\s*례\s*식\s*장\s*영\s*수\s*증|장\s*례\s*식\s*장\s*이\s*용\s*내\s*역\s*서|장\s*례\s*비\s*용\s*내\s*역\s*서|설\s*치\s*내\s*역\s*서|매\s*점\s*판\s*매\s*영\s*수\s*증|(?:^|\n)[ \t]*영\s*수\s*증[ \t]*(?=\n)/g;
  var pays = docFuneralSegRun_(t, B, false);
  // [2026.10.18 3차 묶음] 결제가 둘로 안 갈리면 — 카드 단말기 전표의 머리(KICC "[IC신용구매]", KSNET "IC신용승인", VAN "*** 신용승인정보(고객용) ***")도 경계로 다시 본다.
  //  고객A "신용카드영수증1·3.jpg"(전표 4장을 한 장에 찍은 사진)가 한 구간이 되어 금액 하나만 남고 상호·시각·승인번호가 뒤섞였다.
  //  위 서식 경계로 이미 갈린 묶음(고객B 매출전표 6장·고객C 상조+장례식장)은 그대로 두려고, 둘째 판은 첫 판이 결제 하나 이하이고 둘째 판에서 결제가 둘 이상 나올 때만 쓴다
  if (pays.length < 2) {
    var B2 = new RegExp(B.source + '|\\[\\s*IC\\s*신\\s*용\\s*구\\s*매\\s*\\]|IC\\s*신\\s*용\\s*승\\s*인|\\*+\\s*신\\s*용\\s*승\\s*인\\s*정\\s*보', 'g');
    var p2 = docFuneralSegRun_(t, B2, true);
    if (p2.length >= 2) pays = p2;
  }
  return pays;
}

function docFuneralSegRun_(t, B, slips) {
  var cuts = [0], bm;
  while ((bm = B.exec(t))) if (bm.index > 0) cuts.push(bm.index);
  cuts.push(t.length);
  var segs = [];
  for (var i = 0; i + 1 < cuts.length; i++) { var s = t.slice(cuts[i], cuts[i + 1]); if (s.replace(/\s/g, '').length > 10) segs.push(s); }
  var out = [];
  segs.forEach(function (s) {
    // [2026.10.18 3차 묶음] 한 구간에 전표 두 장이 칸째 섞여 읽힌 것(2×2로 붙여 찍은 사진의 옆 칸) — 전표 합계가 둘 이상이면 장마다 한 결제.
    //  어느 칸이 어느 전표인지 글자 순서로 가를 수 없으므로 상호·승인번호는 그 구간에 하나뿐일 때만 붙인다(지어내지 않음)
    var subs = slips ? docFuneralSlipTotals_(s) : [];
    if (subs.length >= 2) {
      subs.forEach(function (v2) { out.push({ 금액: v2, 분류: '모름', 상호: '', 승인번호: '', 일자: '', 섞임: true }); });
      return;
    }
    var v = docFuneralSegAmt_(s); if (!v) return;
    var cat = '모름';
    var nicheAmt = /봉\s*안\s*[:：]\s*[W₩]?\s*([1-9][\d,]*)/.exec(s);
    if (nicheAmt) cat = '봉안';
    else if (/연\s*화\s*장|화\s*장\s*장|화\s*장\s*[:：]\s*[W₩]?\s*[1-9]|추\s*모\s*공\s*원/.test(s)) cat = '화장장';
    else if (/봉\s*안\s*(?:당|시\s*설|함\s*안\s*치)|납\s*골|자\s*연\s*장\s*지|수\s*목\s*장|안\s*치\s*단/.test(s.replace(/봉\s*안\s*[:：]\s*[W₩]?\s*0\b/g, ''))) cat = '봉안';
    else if (/장\s*례\s*식\s*장|빈\s*소|안\s*치\s*료|입\s*관|장\s*의|발\s*인/.test(s)) cat = '장례식장';
    else if (/화\s*원|제\s*단|헌\s*화/.test(s)) cat = '제단꽃';
    else if (/상\s*조/.test(s)) cat = '상조';
    // [2026.10.18 3차 묶음] 상호는 "가맹점명:·매장명:·상호:" 칸 이름 + 쌍점이 붙은 것부터(그 구간에서 처음 나온 것) — 카드전표 머리의 신고 안내 문구
    //  "가맹점명, 가맹점주소가 실제와 다른 경우 신고안내 (포상금…)"를 상호로 읽던 것(고객A 전표 묶음). 안내 문구만 잡히면 비워 둔다
    var pm = /(?:가\s*맹\s*점\s*명|매\s*장\s*명|상\s*호)\s*[:：][ \t]*\n?[ \t]*(?!N\s*[Oo]|번\s*호)([가-힣A-Za-z(][^\n:：]{1,29})/.exec(s) || /가\s*맹\s*점\s*명?\s*[:：]?[ \t]*\n?[ \t]*(?!N\s*[Oo]|번\s*호)([가-힣A-Za-z(][^\n:：]{1,29})/.exec(s) || /상\s*호\s*\n\s*([가-힣A-Za-z(][^\n]{1,29})/.exec(s) || /([가-힣A-Za-z]{2,20}\s*\(\s*주\s*\)|\(\s*주\s*\)\s*[가-힣A-Za-z]{2,20}|주\s*식\s*회\s*사\s*[가-힣A-Za-z]{2,20})/.exec(s);
    if (pm && /실\s*제\s*와|신\s*고\s*안\s*내|포\s*상\s*금|다\s*른\s*경\s*우/.test(pm[1])) pm = null;
    var am = /승\s*인\s*번\s*호\s*[:：]?\s*\]?\s*\n?\s*(?:[^\d\n]{0,20}\n\s*)?(\d[\d ]{6,12}\d)/.exec(s);
    var dm = /(20\d{2})\s*[-.\/]\s*(\d{1,2})\s*[-.\/]\s*(\d{1,2})/.exec(s);
    var o1 = { 금액: v, 분류: cat, 상호: pm ? pm[1].trim() : '', 승인번호: am ? am[1].replace(/\s/g, '') : '', 일자: dm ? dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2) : '' };
    if (slips && !o1.상호) o1.섞임 = true; // 카드전표 머리로 다시 자른 구간인데 상호를 못 읽음 — 그 전표의 머리(가맹점 칸)가 옆 칸·앞 구간에 섞여 있다
    out.push(o1);
  });
  // 같은 결제(영수증 + 매출전표 + 내역서) — 금액이 같으면 하나로. 분류는 알아낸 쪽(모름이 아닌 쪽), 상호는 먼저 읽힌 것
  var pays = [];
  out.forEach(function (q) {
    var same = pays.filter(function (p) { return p.금액 === q.금액; })[0];
    if (!same) { pays.push(q); return; }
    if (same.분류 === '모름' || (same.분류 === '상조' && q.분류 !== '모름')) same.분류 = q.분류;
    if (!same.상호) same.상호 = q.상호; if (!same.승인번호) same.승인번호 = q.승인번호; if (!same.일자) same.일자 = q.일자;
  });
  return pays;
}

// [2026.10.17 세무사님 원칙 — 모든 서류는 내용 항목별로] 장례 결제 서류 한 장의 세부 — 실제 낸 돈과 품목:
//  ① 상조 요금정산(청구)내역서: "정산금액 … 6,300,000"(계좌번호 "000-000000-00000" 꼴은 금액 아님)이 낸 돈, 상품·제단·유골함은 구성 항목(합 = 정산금액 검산).
//     예전엔 표의 "제단 주문금액 1,530,000"을 합계로 읽어 상조 카드전표 6,300,000원과 짝이 안 맞았다(고객A)
//  ② 장례식장 거래명세서: "합계 3,141,000 − 할인 1,000 = 총계 3,140,000" — 실제 낸 돈은 총계(고객AG, 조사 묶음07)
//  ③ 품목 줄 "안치료 … ₩6,000 26 ₩156,000" — 단가 × 수량 = 금액 검산, 안 맞는 줄은 ⚠
function docFuneralBillDetail_(text, r) {
  var fl = String(text || '').replace(/\s+/g, ' '), m;
  var num = function (s) { return Number(String(s).replace(/[^\d]/g, '')); };
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var amtsIn = function (s) { var a = [], x, re = /(?:^|[^\d,\-])(\d{1,3}(?:,\d{3})+)(?![\d,\-])/g; while ((x = re.exec(s))) a.push(num(x[1])); return a; };
  // ① 정산금액
  m = /정\s*산\s*금\s*액/.exec(fl);
  if (m && /요\s*금\s*정\s*산|청\s*구\s*\)?\s*내\s*역\s*서/.test(fl.slice(0, 300))) {
    var after = amtsIn(fl.slice(m.index + m[0].length, m.index + m[0].length + 90));
    var T = after[0];
    if (T && T !== r.합계) {
      var before = amtsIn(fl.slice(0, m.index)).filter(function (v, i, a) { return v < T && a.indexOf(v) === i; }).sort(function (a, b) { return b - a; }).slice(0, 14);
      var parts = null;
      for (var mask = 1; mask < (1 << before.length) && !parts; mask++) { var s = 0, pick = []; for (var k = 0; k < before.length; k++) if (mask & (1 << k)) { s += before[k]; pick.push(before[k]); } if (s === T && pick.length >= 2) parts = pick; }
      r.경고.push('요금 정산서 — 낸 돈은 정산금액 ' + won(T) + (r.합계 ? '(표의 다른 칸 ' + won(r.합계) + '을 합계로 읽었던 것을 바로잡음)' : '') + (parts ? ' · 구성 ' + parts.map(won).join(' + ') + ' = 정산금액 ✓' : ' · 구성 항목 합은 맞추지 못함(원문 확인)'));
      r.합계 = T; r.정산금액 = T; if (parts) r.구성 = parts;
    }
  }
  // ② 합계 − 할인 = 총계
  m = /총\s*계\s*[:：]?\s*[₩W￦]?\s*(\d{1,3}(?:,\d{3})+)/.exec(fl);
  if (m) {
    var tot = num(m[1]), dm = /할\s*인[^\d]{0,12}(\d{1,3}(?:,\d{3})*)|-\s*[₩W￦]\s*(\d{1,3}(?:,\d{3})*)/.exec(fl), hm = /합\s*계\s*[:：]?\s*[₩W￦]?\s*(\d{1,3}(?:,\d{3})+)/.exec(fl);
    var disc = dm ? num(dm[1] || dm[2]) : 0, gross = hm ? num(hm[1]) : 0;
    if (gross && disc && gross - disc === tot) { r.할인 = disc; r.할인전합계 = gross; r.경고.push('합계 ' + won(gross) + ' − 할인 ' + won(disc) + ' = 총계 ' + won(tot) + ' — 실제 낸 돈은 총계'); r.합계 = tot; }
    else if (tot && r.합계 && tot < r.합계 && tot > r.합계 * 0.5) { r.경고.push('총계 ' + won(tot) + '이 합계 칸(' + won(r.합계) + ')보다 작음 — 할인·공제 뒤 실제 낸 돈인지 원문 확인'); }
  }
  // ③ 품목 줄 단가 × 수량 = 금액
  var items = [], ire = /([가-힣][가-힣A-Za-z()·]{0,14})\s+(?:[\d\/:~\s]{0,40}?)[₩W￦]\s*(\d{1,3}(?:,\d{3})*)\s+(\d{1,4})\s+[₩W￦]\s*(\d{1,3}(?:,\d{3})+)/g, x2;
  while ((x2 = ire.exec(fl))) { var u = num(x2[2]), q = Number(x2[3]), a = num(x2[4]); items.push({ 품목: x2[1], 단가: u, 수량: q, 금액: a, 검산: u * q === a }); }
  if (items.length) {
    r.품목 = items;
    var bad = items.filter(function (it) { return !it.검산; });
    r.참고 = (r.참고 || []).concat(['품목 ' + items.length + '줄 — ' + items.map(function (it) { return it.품목 + ' ' + won(it.단가) + '×' + it.수량 + '=' + won(it.금액) + (it.검산 ? ' ✓' : ' ⚠'); }).join(' · ')]);
    if (bad.length) r.경고.push('단가×수량이 금액과 다른 품목: ' + bad.map(function (it) { return it.품목; }).join(', ') + ' — 원문 확인');
  }
}

// [2026.10.18 3차 수정 M] 장례식장 결제내역서(총괄·개별)와 매점 판매(반품)내역서 — 한 장 판정.
//  예전엔 카드영수증 규칙(rcParse_)으로 읽어 아무 숫자 셋을 "공급가액+부가세+봉사료=합계 ✓"로 맞췄다(고객A: 결제내역서 192,000·186,000원, 반품전표 30,000원을 지어냄,
//  총괄 사진은 시설 줄 3,074,000원을 합계로 읽음). 일반 규칙:
//   ① 결제내역서(총괄) — "항목별 판매내역" 표의 구분 줄(판매금액 − 감면 = 청구금액)과 합계 줄. 낸 돈 = 합계 청구금액, 구분 줄마다 결제 한 건(구간 —
//      카드전표·명세서 줄과 금액으로 맞춰 한 번만). 구분 청구 합 = 합계 청구, 판매 − 감면 = 청구 검산.
//   ② 결제내역서(개별) — 구분(시설·용품·식당·매점)별 "결제금액"이 결제 한 건씩. 총괄이 같은 파일에 있으면 총괄을 쓰고 개별은 대조만.
//   ③ 판매내역서에 반품이 있으면(반품전표) — 이 장은 결제가 아니라 판매 취소 기록: 판매 누계 − 반품 누계 = 청구 누계가 그 매점이 실제로 청구한 돈.
//      결제 증빙이 아니므로 세부(r.세부)로 두고, 같은 금액의 결제 전표가 있을 때 그 결제의 근거로만 쓴다(따로 더하지 않음).
//   ④ 품목 줄만 있고 합계·청구·결제 금액이 없는 판매내역서 쪽(앞장) — 같은 전표의 다른 쪽, "금액을 읽지 못함" 질문을 내지 않는다.
//  상증령 §9②: 장례비는 실제 낸 돈(증빙) 기준 — 같은 결제를 결제내역서·카드전표·명세서로 여러 번 세지 않는다.
function docFuneralPayStmt_(text, r) {
  var t = String(text || ''), head = t.slice(0, 400);
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var amtRe = /(-\s*)?(\d{1,3}(?:,\d{3})+)(?![\d,])/g;
  var amts = function (s) { var a = [], x; amtRe.lastIndex = 0; while ((x = amtRe.exec(s))) a.push((x[1] ? -1 : 1) * Number(x[2].replace(/,/g, ''))); return a; };
  var nm = /명\s*칭\s*[:：]?\s*([가-힣A-Za-z()]{2,20})/.exec(t), firm = nm ? nm[1] : '';
  var dm = /(20\d{2})-(\d{2})-(\d{2})\s+(\d{2}:\d{2}:\d{2})/.exec(head), day = dm ? dm[1] + '-' + dm[2] + '-' + dm[3] : '';
  var clean = function () { r.공급가액 = null; r.부가세 = null; r.봉사료 = null; r.경고 = (r.경고 || []).filter(function (w) { return !/공급가액\s*\+\s*부가세|금액을 읽지 못함/.test(w); }); };
  var tm = /결\s*제\s*내\s*역\s*서\s*\(\s*총\s*괄\s*\)/.exec(t), im = /결\s*제\s*내\s*역\s*서\s*\(\s*개\s*별\s*\)/.exec(t);
  // ① 총괄
  if (tm) {
    var hm = /항\s*목\s*별\s*판\s*매\s*내\s*역/.exec(t.slice(tm.index));
    var b0 = hm ? tm.index + hm.index + hm[0].length : -1;
    var body = b0 < 0 ? '' : t.slice(b0, im && im.index > b0 ? im.index : b0 + 900).slice(0, 900);
    var rows = [], cur = null, tok, tre = /(-\s*)?\d{1,3}(?:,\d{3})+(?![\d,])|[가-힣](?:[ \t]?[가-힣])*/g;
    while ((tok = tre.exec(body))) {
      var w = tok[0];
      if (/^[-\d]/.test(w)) { if (cur) cur.a.push((tok[1] ? -1 : 1) * Number(w.replace(/[^\d]/g, ''))); continue; }
      w = w.replace(/\s+/g, '');
      if (w.length < 2 || /구분|금액|비고|할인|감면|면제/.test(w)) continue;
      cur = { 구분: w, a: [] }; rows.push(cur);
    }
    rows = rows.filter(function (q) { return q.a.some(function (v) { return v > 0; }); }).map(function (q) {
      var pos = q.a.filter(function (v) { return v > 0; }), neg = q.a.filter(function (v) { return v < 0; }).reduce(function (s, v) { return s + v; }, 0);
      return { 구분: q.구분, 판매: pos[0], 감면: neg, 청구: pos[pos.length - 1], 검산: pos[0] + neg === pos[pos.length - 1] };
    });
    var totRow = rows.filter(function (q) { return /^합계$|^계$|^총계$/.test(q.구분); })[0];
    var lines = rows.filter(function (q) { return q !== totRow && !/^(합계|계|총계)$/.test(q.구분); });
    if (lines.length >= 1) {
      var sum = lines.reduce(function (s, q) { return s + q.청구; }, 0), T = totRow ? totRow.청구 : sum;
      clean();
      r.종류 = '장례식장 결제내역서(총괄)'; r.합계 = T; r.결제내역서 = '총괄'; r.검산 = sum === T && lines.every(function (q) { return q.검산; });
      if (day) r.거래일 = day; if (firm) r.상호 = firm;
      r.구간 = lines.map(function (q) { return { 금액: q.청구, 분류: '장례식장', 상호: (firm ? firm + ' ' : '') + q.구분, 승인번호: '', 일자: day, 구분: q.구분 }; });
      r.묶음 = lines.length > 1;
      r.참고 = (r.참고 || []).concat(['결제내역서(총괄) — 구분 ' + lines.length + '줄: ' + lines.map(function (q) { return q.구분 + ' ' + won(q.청구) + (q.감면 ? '(판매 ' + won(q.판매) + ' − 감면 ' + won(-q.감면) + (q.검산 ? ' ✓' : ' ⚠') + ')' : ''); }).join(' · ') + ' = 합계 청구 ' + won(T) + (sum === T ? ' ✓' : ' ⚠(구분 합 ' + won(sum) + ')') + ' — 구분 줄마다 카드전표·명세서 줄과 같은 결제(한 번만)']);
      if (sum !== T) r.경고.push('결제내역서(총괄) 구분 청구 합 ' + won(sum) + '이 합계 청구 ' + won(T) + '와 다름 — 원문 확인');
      if (im) { var ia = []; var ire = /결\s*제\s*금\s*액[^\d\-]{0,20}(\d{1,3}(?:,\d{3})+)/g, x; while ((x = ire.exec(t))) ia.push(Number(x[1].replace(/,/g, ''))); var miss = ia.filter(function (v) { return !lines.some(function (q) { return q.청구 === v; }); }); if (ia.length) r.참고.push('같은 파일 결제내역서(개별) 결제금액 ' + ia.map(won).join('·') + (miss.length ? ' — 총괄 구분과 안 맞는 금액 ' + miss.map(won).join('·') + ' ⚠' : ' — 모두 총괄 구분 줄과 같음 ✓(따로 더하지 않음)')); }
      return true;
    }
  }
  // ② 개별만
  if (im && !tm) {
    var pa = [], re2 = /결\s*제\s*금\s*액[^\d\-]{0,20}(\d{1,3}(?:,\d{3})+)/g, y;
    while ((y = re2.exec(t))) { var v2 = Number(y[1].replace(/,/g, '')); if (pa.indexOf(v2) === -1) pa.push(v2); }
    clean();
    r.종류 = '장례식장 결제내역서(개별)'; r.결제내역서 = '개별'; if (day) r.거래일 = day; if (firm) r.상호 = firm;
    if (!pa.length) { r.합계 = null; r.세부 = true; r.참고 = (r.참고 || []).concat(['결제내역서(개별) — 이 쪽은 품목 줄만 있음(결제금액은 다른 쪽·총괄에서). 금액을 따로 세지 않음']); return true; }
    r.합계 = pa.reduce(function (s, v) { return s + v; }, 0); r.검산 = true;
    r.구간 = pa.map(function (v) { return { 금액: v, 분류: '장례식장', 상호: firm, 승인번호: '', 일자: day }; }); r.묶음 = pa.length > 1;
    r.참고 = (r.참고 || []).concat(['결제내역서(개별) — 구분별 결제금액 ' + pa.map(won).join(' · ') + ' (결제마다 카드전표·명세서 줄과 같은 결제, 한 번만)']);
    return true;
  }
  // ③④ 판매내역서(매점·식당 등)
  if (/판\s*매\s*내\s*역\s*서/.test(head)) {
    var rm = /반\s*품\s*누\s*계/.exec(t) || /반\s*품\s*금\s*액/.exec(t);
    if (rm) {
      var cm = /청\s*구\s*누\s*계\s*(?:금\s*액)?/.exec(t);
      var aa = cm ? amts(t.slice(cm.index + cm[0].length, cm.index + cm[0].length + 160)) : [];
      var tri = null;
      for (var i = 0; i + 2 < aa.length && !tri; i++) if (aa[i] > 0 && aa[i + 1] < 0 && aa[i] + aa[i + 1] === aa[i + 2]) tri = [aa[i], -aa[i + 1], aa[i + 2]];
      clean();
      r.종류 = '판매·반품 내역서(반품전표)'; r.세부 = true; r.반품전표 = true;
      if (tri) { r.합계 = tri[2]; r.판매누계 = tri[0]; r.반품누계 = tri[1]; r.검산 = true; r.참고 = (r.참고 || []).concat(['반품전표 — 결제가 아니라 판매 취소 기록. 판매 누계 ' + won(tri[0]) + ' − 반품 누계 ' + won(tri[1]) + ' = 청구 누계 ' + won(tri[2]) + ' ✓ — 같은 금액의 결제 전표가 있으면 그 결제의 근거로만(따로 더하지 않음)']); }
      else { r.합계 = null; r.검산 = false; r.참고 = (r.참고 || []).concat(['반품전표 — 결제가 아니라 판매 취소 기록, 장례비에 따로 더하지 않음(청구 누계를 못 읽음)']); }
      return true;
    }
    if (!/합\s*계\s*금\s*액|청\s*구\s*(?:누\s*계\s*)?금\s*액|결\s*제\s*금\s*액|승\s*인\s*금\s*액/.test(t)) {
      clean(); r.합계 = null; r.세부 = true; r.종류 = '판매내역서(품목 쪽)';
      r.참고 = (r.참고 || []).concat(['판매내역서의 품목 쪽(합계·청구 금액 없음) — 같은 전표의 다른 쪽에 합계가 있음, 따로 세지 않음']);
      return true;
    }
  }
  return false;
}

// 구간 하나의 금액 — ① 합계 이름표 금액 중 (두 번 나오거나 다른 금액들의 합인 것) ② 가장 큰 금액 중 (두 번 나오거나 다른 금액들의 합인 것) ③ 이름표 금액(우선순위 순)
//  글자인식이 표 순서를 섞어 "최종 금액" 바로 뒤가 다른 항목 금액인 배치(고객C 이용내역서)와 "합계: 3,074, 00024"처럼 깨진 합계(고객A 카드전표)를 견딘다
function docFuneralSegAmt_(s) {
  var amts = [], m, re = /(-\s*)?[W₩]?\s*(\d{1,3}(?:[,.]\d{3})+)(?!\d)/g;
  while ((m = re.exec(s))) if (!m[1]) amts.push(Number(m[2].replace(/[^\d]/g, '')));
  amts = amts.filter(function (v) { return v >= 1000; });
  if (!amts.length) return 0;
  var labels = [/최\s*종\s*금\s*액/g, /실\s*제\s*판\s*매\s*금\s*액/g, /합\s*계\s*금\s*액/g, /합\s*계/g, /승\s*인\s*금\s*액/g, /거\s*래\s*금\s*액/g, /결\s*제\s*금\s*액/g, /(?:^|\s)계\s*[:：]/g];
  var lab = [];
  labels.forEach(function (lr) { var x; lr.lastIndex = 0; while ((x = lr.exec(s))) { var mm = /^[^\d-]{0,40}?[W₩]?\s*(\d{1,3}(?:[,.]\d{3})+)(?!\d)/.exec(s.slice(x.index + x[0].length)); if (mm) { var v0 = Number(mm[1].replace(/[^\d]/g, '')); if (v0 >= 1000 && lab.indexOf(v0) === -1) lab.push(v0); } } });
  var cnt = function (v) { return amts.filter(function (a) { return a === v; }).length; };
  var isSum = function (T) {
    var parts = amts.filter(function (a) { return a < T; }).sort(function (a, b) { return b - a; }).slice(0, 18), reach = { 0: true };
    for (var i = 0; i < parts.length; i++) { var add = []; for (var k in reach) { var n = Number(k) + parts[i]; if (n === T) return true; if (n < T && !reach[n]) add.push(n); } add.forEach(function (n) { reach[n] = true; }); if (Object.keys(reach).length > 200000) return false; }
    return false;
  };
  var ok = function (v) { return cnt(v) >= 2 || isSum(v); };
  for (var i = 0; i < lab.length; i++) if (ok(lab[i])) return lab[i];
  var uniq = amts.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return b - a; });
  for (var j = 0; j < uniq.length; j++) if (ok(uniq[j])) return uniq[j];
  return lab.length ? Math.max.apply(null, lab) : 0; // 깨진 합계("3,074")보다 온전한 거래금액(3,074,000)
}

// [2026.10.18 3차 묶음] 카드전표 구간 안의 전표 합계들 — 전표 한 장의 합계는 두 번 찍히거나(거래금액·합계, 고객용·가맹점용) 공급가액 + 부가세(1/10)로 맞는다.
//  다른 합계의 구성(공급가액·부가세·품목)인 금액은 뺀다. 카드전표 모양(승인번호·카드번호·신용승인)이 아니면 [] — 장례식장 내역서의 품목 줄은 여기서 나누지 않는다
function docFuneralSlipTotals_(s) {
  if (!/승\s*인\s*번\s*호|신\s*용\s*승\s*인|IC\s*신\s*용|카\s*드\s*번\s*호/.test(s)) return [];
  var amts = [], m, re = /(-\s*)?[W₩]?\s*(\d{1,3}(?:[,.]\d{3})+)(?!\d)/g;
  while ((m = re.exec(s))) if (!m[1]) { var v = Number(m[2].replace(/[^\d]/g, '')); if (v >= 1000) amts.push(v); }
  var cnt = {}; amts.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
  var uniq = amts.filter(function (v, i, a) { return a.indexOf(v) === i; }); // 처음 나온 순서
  var vatPair = function (T) { return uniq.some(function (a) { var b = T - a; return a < T && cnt[b] && b < a && Math.abs(a - b * 10) <= 10; }); };
  var tot = uniq.filter(function (T) { return cnt[T] >= 2 || vatPair(T); });
  tot = tot.filter(function (x) { return !tot.some(function (T) { return T > x && cnt[T - x]; }); });
  //  전표 장 수의 흔적(승인번호·전표번호 칸) 이하일 때만 — 판매내역서의 품목 줄(같은 금액이 단가·금액으로 두 번)을 전표 여러 장으로 보지 않는다
  var slipN = (s.match(/승\s*인\s*번\s*호|전\s*표\s*번\s*호/g) || []).length;
  return tot.length >= 2 && tot.length <= Math.min(4, slipN) ? tot : [];
}

// 실거래가 공개시스템 출력물 — 같은 단지·같은 면적의 매매 사례(계약일·금액). 상증법 §60·시행령 §49 매매사례가액 후보.
function docRealPriceParse_(text) {
  var t = String(text || '');
  if (!/실\s*거\s*래\s*가\s*공\s*개|거래\s*금액\s*\(\s*만\s*원\s*\)/.test(t)) return null;
  // [2026.10.23 ㅍ1] 서류 종류는 제목 줄이 본문·각주 낱말보다 우선 — 공동주택가격·개별주택가격·개별공시지가 확인서의 각주("※ … 실거래가 공개시스템 조회, 최근 6개월 실거래 없음")에 걸려
  //  실거래가로 분류되면 공시가격을 못 잡고 "매매 사례 줄을 읽지 못함" 질문이 난다(가상상속8). 그 각주는 오히려 유사매매사례 없음 → 보충적 평가(§61) 근거
  if (/^(공동주택가격|개별주택가격|개별공시지가|표준지공시지가|표준주택가격)(?:확인서|열람|확인원)?/.test(t.slice(0, 120).replace(/\s+/g, '')) || /(공동주택|개별주택)가격\s*확인서|개별공시지가\s*확인서/.test(t.slice(0, 120).replace(/[ \t]+/g, ''))) return null;
  var r = { 종류: '실거래가(매매사례)', 단지: '', 소재지: '', 연도: null, 사례: [], 경고: [] };
  // [2026.10.23 ㄷ1] 국토부 실거래가 공개시스템 "조회 결과" 표 — 칸(동·호·전용면적·계약일·거래금액·층·거래유형)이 줄마다 하나씩 나오는 글자층 PDF·화면 출력. 계약일(YYYY-MM-DD) 줄을 닻으로
  //  바로 앞 줄 면적, 그 앞 호·동, 뒤 줄 금액·층·거래유형을 한 사례로 읽는다(머리의 "거래금액(원/만원)"이 단위). 예전 규칙은 출력물의 "면적 일 해제 … 금액(만원) 층" 한 줄 꼴만 읽어
  //  이 표는 0건이었다(가상상속4·증여4 — 결함 B2). 단지·소재지는 머리 "— 단지명(시 구 동)". 같은 공개시스템 자료라 연도·지역이 달라도 칸 순서는 같다
  (function () {
    var hm0 = /[—–\-]\s*([가-힣A-Za-z0-9]{2,20})\s*\(\s*([가-힣]+(?:시|군|구)(?:\s+[가-힣]+(?:시|군|구))?\s+[가-힣0-9]+(?:동|읍|면|리|가))\s*\)/.exec(t.slice(0, 500));
    if (hm0) { r.단지 = hm0[1]; r.소재지 = hm0[2]; }
    var man = /거\s*래\s*금\s*액\s*\(\s*만\s*원\s*\)/.test(t), L = t.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    for (var i = 1; i + 1 < L.length; i++) {
      var dm = /^((?:19|20)\d{2})-(\d{2})-(\d{2})$/.exec(L[i]); if (!dm) continue;
      var ar = /^(\d{1,3}(?:\.\d{1,4})?)$/.exec(L[i - 1]), am = /^(\d{1,3}(?:,\d{3})+)\s*원?$/.exec(L[i + 1]); if (!ar || !am) continue;
      var ho = /^(\d{1,5})호$/.exec(L[i - 2] || ''), dong = /^(\d{1,4})동$/.exec(L[i - 3] || ''), fl0 = /^(-?\d{1,3})$/.exec(L[i + 2] || '');
      r.사례.push({ 면적: Number(ar[1]), 계약일: dm[1] + '-' + dm[2] + '-' + dm[3], 일: Number(dm[3]), 해제: false, 등기일: '', 금액: Number(am[1].replace(/,/g, '')) * (man ? 10000 : 1), 동: dong ? dong[1] : '', 호: ho ? ho[1] : '', 층: fl0 ? Number(fl0[1]) : null, 직거래: /직\s*거\s*래/.test(L[i + 3] || ''), 월확인필요: false });
    }
    if (r.사례.length && !r.연도) r.연도 = Number(r.사례[0].계약일.slice(0, 4));
  })();
  // [2026.10.17 묶음11] 시·구·동 3단 주소("안양시 동안구 호계동 000")도 — 예전 식은 2단만 받아 단지·소재지가 빈칸이라 증여 부동산과 소재지 대조를 못 했다(고객D)
  var m = /\[\s*아파트\s*\]\s*([^\s]+(?:\([^)]*\))?)\s*([가-힣]+(?:시|군|구)\s+(?:[가-힣]+구\s+)?[가-힣0-9]+(?:동|읍|면|리|가)\s*\d+(?:-\d+)?)/.exec(t);
  if (m) { r.단지 = m[1]; r.소재지 = m[2]; }
  m = /매\s*매\s*(20\d{2})\s*년/.exec(t); if (m) r.연도 = Number(m[1]);
  // [2026.10.17 2차 실거래가] 출력물 종류(아파트·오피스텔·연립다세대)와 상관없이 한 번에 읽는다 — 단지·소재지는 검색조건 머리줄에서(띄어쓴 단지명·"경기도" 같은 도 이름도),
  //  거래 줄은 "면적 [대지권] 일 해제 해제일 [등기일] 금액(만원) [동] 층"으로 일반화(면적 "84.9"처럼 소수 한 자리도 — 고객BG 출력물이 0건이던 원인),
  //  계약월은 월 머리("07월")와 표 머리("발생일 등기일자 거래금액")의 순서로 정하되, 쪽이 바뀌며 같은 월 머리가 두 번 찍힌 것을 한 번으로 본다
  //  (고객C 84.9681: 07월이 두 번 읽혀 06월 이후 거래가 모두 한 달씩 늦게 붙었다 — 계약 2025-07-06인데 등기 2025-07-03처럼 등기가 계약보다 앞섬).
  //  정한 계약일은 등기일·해제일보다 늦을 수 없다는 것으로 검산하고, 맞지 않거나 순서로 못 정하면 계약일을 비우고 가능한 달(월후보)만 남긴다(지어내지 않음).
  var rpNew = r.사례.length ? null : docRealPriceRows_(t, r); // [2026.10.23 ㄷ1] 조회 결과 표로 이미 읽었으면 출력물 꼴 읽기는 건너뜀
  if (rpNew) return rpNew;
  var heads = t.split(/발생일\s*등기일자\s*거래금액/);
  var months = (t.match(/(?:^|\n)\s*(\d{2})\s*월/g) || []).map(function (x) { return Number(x.replace(/[^\d]/g, '')); });
  var rowRe = /(\d{2,3}\.\d{2,4})\s+(\d{1,2})\s+([Y-])?\s*(?:-\s*|(\d{2}\.\d{2}\.\d{2})\s*)(?:-\s*|(\d{2}\.\d{2}\.\d{2})\s*)(\d{1,3},\d{3})/g;
  heads.slice(1).forEach(function (seg, gi) {
    var x;
    rowRe.lastIndex = 0;
    while ((x = rowRe.exec(seg))) {
      var mon = months[gi];
      r.사례.push({ 면적: Number(x[1]), 계약일: r.연도 && mon ? docYmdKr_(r.연도, mon, x[2]) : '', 일: Number(x[2]), 해제: x[3] === 'Y', 등기일: x[5] ? '20' + x[5].replace(/\./g, '-') : '', 금액: Number(x[6].replace(/,/g, '')) * 10000, 월확인필요: !mon });
    }
  });
  // [2026.10.16] 다른 출력 형식(오피스텔·연립 등): "전용면적 계약일 해제 해제사유발생일 거래금액(만원) 층 …" 줄 = "24.365 26 - - 7,600 11 개인 …",
  //  구획마다 "(만원) 층"으로 시작하고 월은 "11월 전용면적 …"처럼 따로 나열된다(고객H: 오피스텔 매매사례 3건을 하나도 못 읽어 증여재산가액 후보가 없었다)
  if (!r.사례.length) {
    var m2 = /\[\s*(?:아파트|오피스텔|연립\s*다세대|단독\s*다가구)\s*\]\s*([^\s]+(?:\([^)]*\))?)\s*([가-힣]+(?:시|군|구)\s+(?:[가-힣]+구\s+)?[가-힣0-9]+(?:동|읍|면|리|가)\s*\d+(?:-\d+)?)/.exec(t);
    if (m2 && !r.소재지) { r.단지 = m2[1]; r.소재지 = m2[2]; }
    var mons2 = (t.match(/(\d{1,2})\s*월\s*전\s*용\s*면\s*적/g) || []).map(function (x) { return Number(x.replace(/월[\s\S]*$/, '').replace(/[^\d]/g, '')); });
    var segs2 = t.split(/\(\s*만\s*원\s*\)\s*층/).slice(1);
    var rowB = /(\d{2,3}\.\d{2,4})\s+(\d{1,2})\s+(-|Y)\s+(?:-|\d{2}\.\d{2}\.\d{2})\s+(\d{1,3}(?:,\d{3})+)\s+(-?\d{1,3})\s/g;
    var gi2 = 0;
    segs2.forEach(function (seg) {
      var x2, got = false; rowB.lastIndex = 0;
      while ((x2 = rowB.exec(seg))) {
        got = true;
        var mon2 = mons2[gi2];
        r.사례.push({ 면적: Number(x2[1]), 계약일: r.연도 && mon2 ? docYmdKr_(r.연도, mon2, x2[2]) : '', 일: Number(x2[2]), 해제: x2[3] === 'Y', 등기일: '', 금액: Number(x2[4].replace(/,/g, '')) * 10000, 층: Number(x2[5]) });
      }
      if (got) gi2++;
    });
    if (r.사례.length && mons2.length < gi2) r.경고.push('계약 월을 일부 맞추지 못함 — 원문의 월 확인');
  }
  // 출력물이 "1342114.192"처럼 지번과 면적을 붙여 읽히면 뒤에 붙은 면적 정수부를 떼어 낸다
  if (r.소재지 && r.사례[0]) r.소재지 = r.소재지.replace(new RegExp(String(Math.floor(r.사례[0].면적)) + '$'), '');
  if (!r.사례.length) r.경고.push('매매 사례 줄을 읽지 못함 — 원문 확인');
  // [2026.10.23 ㅂ1] 각주 "※ ○동 ○호 공동주택가격(연.월.일) …원" — 사례 집의 공동주택가격(유사재산 요건 §49④ 비교용)
  r.공시참고 = []; (function () { var fl = t.replace(/\s+/g, ' '), pm, pre = /(\d{1,4})\s*동\s*(\d{1,5})\s*호\s*공동\s*주택\s*가격\s*(?:\([^)]{0,20}\))?\s*([\d,]{7,})\s*원/g; while ((pm = pre.exec(fl))) r.공시참고.push({ 동: pm[1], 호: pm[2], 가격: Number(pm[3].replace(/,/g, '')) }); })();
  if (r.사례.some(function (x) { return x.월확인필요; })) r.경고.push('일부 사례의 계약월을 출력물 배치로 정하지 못함 — 원문 확인');
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var md = '### 실거래가(매매사례) · ' + (r.단지 || '') + ' ' + (r.소재지 || '') + '\n\n'
    + (r.사례.length ? '| 계약일 | 전용면적 | 금액 | 해제 | 등기일 |\n|---|---|---|---|---|\n' + r.사례.map(function (x) { return '| ' + (x.계약일 || ('?월 ' + x.일 + '일')) + ' | ' + x.면적 + '㎡ | ' + won(x.금액) + ' | ' + (x.해제 ? '해제됨(사례 아님)' : '') + ' | ' + (x.등기일 || '') + ' |'; }).join('\n') : '')
    + '\n\n- 참고: 매매사례가액은 평가기준일 전후 6개월(상속) 안, 면적·위치·용도가 같거나 유사한 재산의 거래가(시행령 §49) — 해제된 거래는 제외'
    + (r.경고.length ? '\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'realprice', label: '실거래가(매매사례)', result: r, md: md };
}

// [2026.10.17] 화장장(추모공원·장례문화사업소) 시설사용료 영수증 — 칸 이름(화장장·봉안당·자연장·유택동산)과 그 아래 금액 줄을 순서대로 짝짓는다.
//  화장비는 일반 장례비(1천만원 한도), 봉안당·자연장 칸 금액만 봉안시설·자연장지(별도 5백만원 한도, 상증령 §9②). 0원 칸은 봉안 아님.
//  예전엔 "봉안당" 칸 이름 때문에 봉안시설 사용계약서로 분류되고 금액도 못 읽었다(고객AG "화장장 사용료.jpg": 화장장 1,000,000 · 봉안당 0 · 자연장 0 · 유택동산 0)
function docCremationFeeParse_(text) {
  var fl = String(text || '').replace(/\s+/g, ' ');
  var hm = /((?:화\s*장\s*장|봉\s*안\s*당|자\s*연\s*장|유\s*택\s*동\s*산|봉\s*안\s*시\s*설)(?:\s+(?:화\s*장\s*장|봉\s*안\s*당|자\s*연\s*장|유\s*택\s*동\s*산|봉\s*안\s*시\s*설)){1,5})\s+((?:[₩W￦]?\s*(?:\d{1,3}(?:,\d{3})+|0)\s*원?\s*){2,6})/.exec(fl);
  if (!hm || !/화\s*장\s*장/.test(hm[1]) || /계\s*약\s*서/.test(fl.slice(0, 200))) return null;
  if ((fl.match(/승\s*인\s*번\s*호|매\s*출\s*전\s*표/g) || []).length >= 2 || /장\s*례\s*비\s*용/.test(fl.slice(0, 300))) return null; // 여러 결제 묶음·장례비 명세서는 각자 규칙(결제마다 쪼갬)
  var names = hm[1].split(/\s+(?=화\s*장\s*장|봉\s*안\s*당|자\s*연\s*장|유\s*택\s*동\s*산|봉\s*안\s*시\s*설)/).map(function (s) { return s.replace(/\s+/g, ''); });
  var vals = (hm[2].match(/\d{1,3}(?:,\d{3})+|\b0\b/g) || []).map(function (s) { return Number(s.replace(/,/g, '')); });
  if (vals.length < names.length) return null;
  var cols = names.map(function (n, i) { return { 칸: n, 금액: vals[i] }; });
  var cre = cols.filter(function (c) { return c.칸 === '화장장' || c.칸 === '유택동산'; }).reduce(function (t, c) { return t + c.금액; }, 0);
  var nic = cols.filter(function (c) { return /봉안|자연장/.test(c.칸); }).reduce(function (t, c) { return t + c.금액; }, 0);
  if (!cre && !nic) return null;
  var r = { 종류: '화장장 시설사용료 영수증', 하위: 'cremation', 칸: cols, 합계: cre + nic, 분류: nic && !cre ? '봉안' : '화장장', 경고: [] };
  var pm = /([가-힣]{2,12}(?:추\s*모\s*공\s*원|장\s*례\s*문\s*화\s*사\s*업\s*소|화\s*장\s*장|공\s*원\s*묘\s*지|시\s*설\s*관\s*리\s*공\s*단|도\s*시\s*공\s*사))/.exec(fl); if (pm) r.상호 = pm[1].replace(/\s+/g, '');
  var dm = /(20\d{2})\s*[-.\/년]\s*(\d{1,2})\s*[-.\/월]\s*(\d{1,2})/.exec(fl); if (dm) r.거래일 = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2);
  var tm = /합\s*계\s*[:：]?\s*[₩W￦]?\s*(\d{1,3}(?:,\d{3})+)/.exec(fl); r.검산 = !tm || Number(tm[1].replace(/,/g, '')) === r.합계;
  if (!r.검산) r.경고.push('칸별 금액 합(' + r.합계.toLocaleString('ko-KR') + '원)과 합계 칸이 다름 — 원문 확인');
  if (cre && nic) r.구간 = [{ 금액: cre, 분류: '화장장', 상호: r.상호 || '', 승인번호: '', 일자: r.거래일 || '' }, { 금액: nic, 분류: '봉안', 상호: r.상호 || '', 승인번호: '', 일자: r.거래일 || '' }];
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var md = '### 화장장 시설사용료 영수증\n\n' + docMdTable_([['시설', r.상호 || ''], ['납부일', r.거래일 || ''], ['칸별 금액', cols.map(function (c) { return c.칸 + ' ' + won(c.금액); }).join(' · ')], ['합계', won(r.합계) + (tm && r.검산 ? ' (칸 합 = 합계 ✓)' : '')]])
    + '\n\n- 참고: 화장비는 일반 장례비(1천만원 한도), 봉안당·자연장 금액만 봉안시설·자연장지(별도 5백만원 한도, 상증령 §9②)' + (r.경고.length ? '\n- ⚠ ' + r.경고.join(' / ') : '');
  return { type: 'funeralbill', label: '화장장 시설사용료 영수증', result: r, md: md };
}

// [2026.10.17 2차 실거래가] 실거래가 출력물 거래 줄 읽기(종류 공통) — 위 docRealPriceParse_가 부른다. 거래 줄을 하나도 못 찾으면 null(예전 읽기로)
function docRealPriceRows_(t, r) {
  var hm = /\[\s*(아파트|오피스텔|연립\s*다세대|단독\s*다가구)\s*\]\s*([^\n\[]{1,40}?)\s+((?:[가-힣]+(?:특별시|광역시|특별자치시|특별자치도|도)\s+)?[가-힣]+(?:시|군|구)\s+(?:[가-힣]+구\s+)?[가-힣0-9]+(?:동|읍|면|리|가)\s*(\d+(?:-\d+)?))(\.\d)?/.exec(t);
  if (hm) { r.물건 = hm[1].replace(/\s+/g, ''); r.단지 = hm[2].replace(/\s*지번$/, '').trim(); r.소재지 = hm[3].replace(/\s+/g, ' ').trim(); r._붙은면적 = !!hm[5]; }
  // 한 PDF에 출력물 여러 장(면적별 조회 — 고객B 래미안슈르 84.946·84.961·84.964)이 이어 붙어 있으면 "물건 매매구분 기준년월" 머리마다 따로 읽는다(월 머리·표 머리가 출력물마다 따로라)
  var starts = [], sx, secRe = /물\s*건\s*매\s*매\s*구\s*분\s*기\s*준\s*년\s*월/g;
  while ((sx = secRe.exec(t))) starts.push(sx.index);
  var secs = [];
  if (starts.length < 2) secs.push(t); else { starts[0] = 0; starts.forEach(function (s0, k) { secs.push(t.slice(s0, k + 1 < starts.length ? starts[k + 1] : t.length)); }); }
  var yy = function (s) { return s && s !== '-' ? '20' + s.replace(/\./g, '-') : ''; };
  var rows = [], hows = [], amb = 0, noMon = false, firstArea = null;
  secs.forEach(function (ts) {
    // 거래 줄 — 면적 [대지권면적] 계약일(일) 해제(Y|-) 해제사유발생일(날짜|-) [등기일자(날짜|-)] 거래금액(만원) [동(숫자|-)] 층
    var rowRe = /(?<![\d.,])(\d{1,3}\.\d{1,4})\s+(?:(\d{1,3}\.\d{1,4})\s+)?(\d{1,2})\s+(Y|-)\s*(\d{2}\.\d{2}\.\d{2}|-)\s*(?:(\d{2}\.\d{2}\.\d{2}|-)\s*)?(\d{1,3}(?:,\d{3})+)(?:\s+(\d{1,4}|-)(?=\s+-?\d))?\s+(-?\d{1,3}|-)(?![\d,.])/g;
    var headRe = /발생일\s*등기일자\s*거래금액|\(\s*만\s*원\s*\)\s*층/g, heads = [], x, sr = [];
    while ((x = headRe.exec(ts))) heads.push(x.index);
    while ((x = rowRe.exec(ts))) {
      var day = Number(x[3]); if (day < 1 || day > 31) continue;
      var seg = -1; for (var i = 0; i < heads.length; i++) if (heads[i] < x.index) seg = i;
      var tail = ts.slice(x.index + x[0].length, x.index + x[0].length + 40), nx = tail.search(/\d{1,3}\.\d{1,4}\s+\d{1,2}\s+[Y-]/);
      if (nx !== -1) tail = tail.slice(0, nx);
      sr.push({ 면적: Number(x[1]), 대지권: x[2] ? Number(x[2]) : null, 일: day, 해제: x[4] === 'Y', 해제일: yy(x[5]), 등기일: yy(x[6]), 금액: Number(x[7].replace(/,/g, '')) * 10000,
        동: x[8] && x[8] !== '-' ? x[8] : '', 층: x[9] && x[9] !== '-' ? Number(x[9]) : null, 직거래: /직\s*거\s*래/.test(tail), _seg: seg });
    }
    if (!sr.length) return;
    if (firstArea === null) firstArea = sr[0].면적;
    // 월 머리 — 같은 달이 두 번(쪽 바뀜) 찍히면 한 번으로, 출력물은 최근 달부터라 내림차순
    var mons = [];
    (ts.match(/(?:^|\n)[ \t]*(\d{1,2})[ \t]*월(?=[ \t]*(?:\n|전\s*용|$))/g) || []).forEach(function (s) { var v = Number(s.replace(/[^\d]/g, '')); if (v >= 1 && v <= 12 && mons.indexOf(v) === -1) mons.push(v); });
    mons.sort(function (a, b) { return b - a; });
    var ym = /매\s*매\s*(20\d{2})\s*년/.exec(ts);
    var Y = ym ? Number(ym[1]) : r.연도, ymd = function (mo, d) { return Y ? docYmdKr_(Y, mo, d) : ''; };
    var okDate = function (q, mo) {
      if (!Y) return true;
      var dt = new Date(Y, mo - 1, q.일); if (dt.getMonth() !== mo - 1) return false; // 2월 30일 같은 없는 날
      var s = ymd(mo, q.일);
      return (!q.등기일 || s <= q.등기일) && (!q.해제일 || s <= q.해제일);
    };
    var how = '', bad = 0;
    if (mons.length && heads.length === mons.length && sr.every(function (q) { return q._seg >= 0; })) {
      how = '표 머리 순서';
      sr.forEach(function (q) { q.월후보 = [mons[q._seg]]; if (!okDate(q, mons[q._seg])) bad++; });
    }
    if ((!how || bad) && mons.length && sr.length >= mons.length) {
      // 표 머리 수와 월 수가 안 맞거나 검산이 틀리면 — 거래 줄 순서(최근 달부터, 같은 달 안은 날짜 내림차순)·달마다 거래 1건 이상·계약일 ≤ 등기일·해제일로 가능한 달을 모두 찾는다
      var prevA = sr.map(function (q) { return q.월후보; }), howA = how;
      how = '거래 순서·등기일 검산';
      var N = sr.length, M = mons.length, fw = [], bw = [];
      for (var i2 = 0; i2 < N; i2++) { fw.push({}); for (var g = 0; g < M; g++) {
        if (!okDate(sr[i2], mons[g])) continue;
        if (i2 === 0) { if (g === 0) fw[i2][g] = true; continue; }
        if ((fw[i2 - 1][g] && sr[i2].일 <= sr[i2 - 1].일) || (g > 0 && fw[i2 - 1][g - 1])) fw[i2][g] = true;
      } }
      for (var i3 = N - 1; i3 >= 0; i3--) { bw[i3] = {}; for (var g2 = 0; g2 < M; g2++) {
        if (!fw[i3][g2]) continue;
        if (i3 === N - 1) { if (g2 === M - 1) bw[i3][g2] = true; continue; }
        if ((bw[i3 + 1][g2] && sr[i3 + 1].일 <= sr[i3].일) || bw[i3 + 1][g2 + 1]) bw[i3][g2] = true;
      } }
      sr.forEach(function (q, k) { q.월후보 = Object.keys(bw[k]).map(function (g3) { return mons[Number(g3)]; }); });
      if (bad) {
        // 검산으로도 맞는 배치가 하나도 없으면(월 머리를 일부 못 읽음 등) 표 머리 순서 배치로 돌아가 맞지 않는 줄만 비운다
        if (sr.every(function (q) { return !q.월후보.length; })) { how = howA + '(일부 검산 안 맞음)'; sr.forEach(function (q, k) { q.월후보 = prevA[k]; }); r.경고.push('표 머리 순서로 붙인 계약월 ' + bad + '건이 등기일·해제일보다 늦어 그 줄만 계약일을 비움 — 원문의 월 확인'); }
        else r.경고.push('표 머리 순서로 붙인 계약월 ' + bad + '건이 등기일·해제일보다 늦어 거래 순서·등기일 검산으로 다시 정함');
      }
    } else if (!how) sr.forEach(function (q) { q.월후보 = []; });
    sr.forEach(function (q) {
      var cand = (q.월후보 || []).filter(function (mo) { return okDate(q, mo); });
      if (cand.length === 1 && Y) { q.계약일 = ymd(cand[0], q.일); q.월확인필요 = false; }
      else {
        q.계약일 = ''; q.월확인필요 = true; if (cand.length > 1) amb++;
        q.계약일후보 = Y ? cand.map(function (mo) { return ymd(mo, q.일); }) : [];
        if (!q.계약일후보.length) noMon = true;
      }
      delete q._seg; delete q.월후보;
      if (!q.대지권) delete q.대지권;
      rows.push(q);
    });
    if (hows.indexOf(how || '월 머리를 못 읽음') === -1) hows.push(how || '월 머리를 못 읽음');
  });
  if (!rows.length) return null;
  // 붙어 읽힌 지번·면적("호계동 00084.99")에서 면적 정수부를 떼어 낸다 — 머리줄에서 지번 바로 뒤가 소수점일 때만
  if (r._붙은면적 && r.소재지) { var ip = String(Math.floor(firstArea)); if (new RegExp('\\d' + ip + '$').test(r.소재지)) r.소재지 = r.소재지.slice(0, -ip.length); }
  delete r._붙은면적;
  var how = hows.join(' / ') + (secs.length > 1 ? ' (출력물 ' + secs.length + '장)' : '');
  r.사례 = rows; r.월정한방법 = how;
  if (amb) r.경고.push('계약월 ' + amb + '건은 출력물 배치로 한 달을 정하지 못해 가능한 달만 남김(계약일후보) — 원문의 월 확인');
  if (noMon) r.경고.push('일부 사례의 계약월을 출력물 배치로 정하지 못함 — 원문 확인');
  // 직거래는 서류 판독 문제가 아니라 사례 판단 문제라 ⚠(서류 확인 질문)로 두지 않고 참고로 — 평가 후보에서 '시가(확인)'으로 따로 묻는다
  var nDirect = rows.filter(function (q) { return q.직거래 && !q.해제; }).length;
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var md = '### 실거래가(매매사례) · ' + (r.단지 || '') + ' ' + (r.소재지 || '') + '\n\n'
    + '| 계약일 | 전용면적 | 금액 | 동·층 | 해제 | 등기일 | 거래유형 |\n|---|---|---|---|---|---|---|\n'
    + rows.map(function (q) { return '| ' + (q.계약일 || ((q.계약일후보 || []).length ? q.계약일후보.join(' 또는 ') + ' ⚠' : '?월 ' + q.일 + '일')) + ' | ' + q.면적 + '㎡' + (q.대지권 ? '(대지권 ' + q.대지권 + '㎡)' : '') + ' | ' + won(q.금액) + ' | ' + [q.동 ? q.동 + '동' : '', q.층 != null ? q.층 + '층' : ''].filter(String).join(' ') + ' | ' + (q.해제 ? '해제됨(사례 아님)' + (q.해제일 ? ' ' + q.해제일 : '') : '') + ' | ' + (q.등기일 || '') + ' | ' + (q.직거래 ? '직거래' : '') + ' |'; }).join('\n')
    + '\n\n- 계약월: ' + (how || '월 머리를 못 읽음') + (r.연도 ? ' · 기준년도 ' + r.연도 : '')
    + '\n- 참고: 매매사례가액은 평가기준일 전후 6개월(상속)·전 6개월~후 3개월(증여) 안, 면적·위치·용도가 같거나 유사한 재산의 거래가(시행령 §49) — 해제된 거래는 제외'
    + (nDirect ? '\n- 참고: 직거래 ' + nDirect + '건 — 특수관계인 거래 등 시가로 보기 어려울 수 있어 평가 후보에서는 확인 후보로 따로 둠(시행령 §49①)' : '')
    + (r.경고.length ? '\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'realprice', label: '실거래가(매매사례)', result: r, md: md };
}

// [2026.10.17 2차 실거래가] 감정평가서 "인근 유사부동산의 거래사례" 표(구분건물 비준가액) — 사례별 동/층/호·전유면적·거래금액·거래단가·거래시점.
//  글자인식이 표 칸 순서를 섞어도 "거래금액 ÷ 전유면적 = 거래단가" 검산으로 사례마다 금액·면적을 짝짓는다(고객D (a) 116/19/1904 84.846㎡ 570,000,000원 @6,718,053).
//  같은 감정서 뒤쪽의 "평가사례"(다른 감정 금액, 거래 아님)는 읽지 않는다
function docApprCompCases_(t, base) {
  t = String(t || '');
  var st = t.search(/인근\s*(?:지역\s*내\s*)?유사\s*부동산의?\s*거래\s*사례|인근\s*지역\s*내\s*거래\s*사례/);
  if (st === -1) return [];
  var sec = t.slice(st, st + 4000), en = sec.slice(10).search(/\(\s*2\s*\)\s*비\s*교\s*사\s*례|비교\s*사례\s*의?\s*선정|사\s*정\s*보\s*정|평\s*가\s*사\s*례/);
  if (en !== -1) sec = sec.slice(0, en + 10);
  if (!/\d{1,4}\s*\/\s*\d{1,3}\s*\//.test(sec)) return []; // 동/층/호가 없으면 구분건물 사례표가 아님(토지 사례는 이 규칙 밖)
  var grab = function (re, f) { var a = [], x; re.lastIndex = 0; while ((x = re.exec(sec))) a.push(f(x)); return a; };
  var dhs = grab(/(\d{1,4})\s*\/\s*(\d{1,3})\s*\/\s*(\d{1,5})?/g, function (x) { return { 동: x[1], 층: Number(x[2]), 호: x[3] || '' }; });
  var areas = grab(/(?<![\d.,@])(\d{2,3}\.\d{1,4})(?![\d.])/g, function (x) { return Number(x[1]); });
  var units = grab(/@\s*(\d{1,3}(?:,\d{3})+)/g, function (x) { return Number(x[1].replace(/,/g, '')); });
  var amts = grab(/(?<![@\d,])(\d{1,3}(?:,\d{3}){2,})(?![\d,])/g, function (x) { return Number(x[1].replace(/,/g, '')); }).filter(function (v) { return v >= 10000000 && units.indexOf(v) === -1; });
  var dates = grab(/((?:19|20)\d{2})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})/g, function (x) { return docYmdKr_(x[1], Number(x[2]), Number(x[3])); });
  var out = [], usedA = {}, usedS = {};
  units.forEach(function (u) {
    for (var i = 0; i < amts.length; i++) { if (usedA[i]) continue; for (var j = 0; j < areas.length; j++) { if (usedS[j]) continue;
      if (Math.abs(amts[i] / areas[j] - u) <= Math.max(2, u * 0.0005)) { usedA[i] = usedS[j] = true; out.push({ 금액: amts[i], 면적: areas[j], 단가: u, 검산: '금액÷면적=단가 일치' }); return; }
    } }
  });
  if (!out.length && amts.length && amts.length === areas.length) amts.forEach(function (v, i) { out.push({ 금액: v, 면적: areas[i], 단가: null, 검산: '단가 없음 — 순서로 짝지음' }); });
  if (!out.length) return [];
  if (dhs.length === out.length) out.forEach(function (c, i) { c.동 = dhs[i].동; c.층 = dhs[i].층; c.호 = dhs[i].호; });
  // 거래시점 — 사용승인일(오래된 날)과 섞여 있다: 기준시점 3년 전~1개월 뒤 날짜만 거래시점으로, 수가 사례 수와 같을 때만 순서대로
  var b = base ? new Date(base) : (dates.length ? new Date(dates.slice().sort().pop()) : null);
  if (b) {
    var lo = new Date(b.getFullYear() - 3, b.getMonth(), b.getDate()), hi = new Date(b.getFullYear(), b.getMonth() + 1, b.getDate());
    var ds = dates.filter(function (d) { var dd = new Date(d); return dd >= lo && dd <= hi && d !== base; });
    if (ds.length === out.length) out.forEach(function (c, i) { c.시점 = ds[i]; });
  }
  var marks = sec.match(/\(\s*([a-h]|[가나다라마바사])\s*\)|(?:^|\n)\s*([가나다라마바사])\s*(?=\n|$)/g) || []; // 기호 "(a)"·"가" — "(원)"·"(m2)" 같은 단위 괄호는 아님
  out.forEach(function (c, i) { c.기호 = marks.length === out.length ? marks[i].replace(/[()\s]/g, '') : String(i + 1); });
  return out;
}

// 봉안시설(안치단·납골당) 사용계약서 — 사용 대금(봉안시설 비용, 상증령 §9② 5백만원 한도). 부부단이면 피상속인 몫 판단 필요.
function docNicheContractParse_(text) {
  var t = String(text || '');
  if (!/안\s*치\s*단|봉\s*안\s*(?:당|시설|함)|납\s*골/.test(t) || !/사\s*용\s*(?:계\s*약|대\s*금|료)/.test(t)) return null;
  var r = { 종류: '봉안시설 사용계약서', 시설: '', 고인: [], 금액후보: [], 부부단: false, 경고: [] };
  var m = /(?:재\s*단\s*법\s*인|\(\s*재\s*\))\s*([가-힣A-Za-z]{2,20})/.exec(t); if (m) r.시설 = m[1];
  // 사용대금 후보 — "○○만원". 관리비 칸(안치일자 날짜 바로 뒤 금액, 5년 선납)은 사용대금이 아니므로 뺀다(실사건: 관리비 25만원을 봉안 사용료로 오인할 뻔)
  var mr = /(\d{1,4})\s*만\s*원/g, x;
  r.관리비 = [];
  while ((x = mr.exec(t))) {
    var v = Number(x[1]) * 10000;
    var near = t.slice(Math.max(0, x.index - 30), x.index);
    // [2026.10.29 땜질 심사] "100만원 미만 + 날짜·(카드) 옆"이면 관리비로 정해 사용대금 후보에서 빼던 것 → 관리비 이름표가 없으면 정하지 않고 후보에 남긴다(관리비로 보인다는 표시만)
    if (v < 1000000 && (/20\d{2}[.\-]\s*\d{1,2}[.\-]\s*\d{1,2}/.test(near) || /\(\s*카\s*드\s*\)/.test(t.slice(x.index, x.index + 12)))) {
      if (/관\s*리\s*비/.test(t.slice(Math.max(0, x.index - 40), x.index + 20))) { if (r.관리비.indexOf(v) === -1) r.관리비.push(v); continue; }
      (r.관리비짐작 = r.관리비짐작 || []).push(v);
    }
    if (r.금액후보.indexOf(v) === -1) r.금액후보.push(v);
  }
  r.금액후보 = r.금액후보.filter(function (v) { return r.관리비.indexOf(v) === -1; });
  // [2026.10.23 ㄷ4] 숫자 금액 꼴("6,000,000원") 계약서·영수증 — "사용료·관리비 합계 ⏎ 6,000,000원 (사용료 4,800,000 + 15년 관리비 1,200,000)". 합계·사용료는 사용대금 후보, 관리비는 관리비 칸.
  //  예전엔 "○○만원" 한글 단위 금액만 읽어 숫자 금액 서식에서 "사용대금을 읽지 못함"이 됐다(가상상속4 — 결함 B9). 봉안시설 사용료 한도 5백만원(상증령 §9②)은 부르는 쪽이 적용
  if (!r.금액후보.length) {
    var fl0 = t.replace(/\s+/g, ' '), nm0;
    var tot0 = /(?:합\s*계|총\s*액|사\s*용\s*(?:대\s*금|료))\s*[:：]?\s*(\d{1,3}(?:,\d{3})+)\s*원/.exec(fl0); if (tot0) r.금액후보.push(Number(tot0[1].replace(/,/g, '')));
    var use0 = /사\s*용\s*료\s*[:：]?\s*(\d{1,3}(?:,\d{3})+)/.exec(fl0); if (use0) { nm0 = Number(use0[1].replace(/,/g, '')); if (r.금액후보.indexOf(nm0) === -1) r.금액후보.push(nm0); r.사용료 = nm0; }
    var mg0 = /관\s*리\s*비\s*[:：]?\s*(\d{1,3}(?:,\d{3})+)/.exec(fl0); if (mg0) { nm0 = Number(mg0[1].replace(/,/g, '')); if (r.관리비.indexOf(nm0) === -1) r.관리비.push(nm0); }
  }
  r.부부단 = /부\s*부/.test(t);
  // 홈택스 사용내역·영수증의 납부 줄(날짜 + 금액) — 계약 사용대금과 같은 금액이면 납부 증빙
  r.납부 = [];
  var pr = /(20\d{2})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})[^\d]{0,60}?([\d]{1,3}(?:,\d{3})+)\s*원/g, py;
  while ((py = pr.exec(t))) r.납부.push({ 일자: docYmdKr_(py[1], py[2], py[3]), 금액: Number(py[4].replace(/,/g, '')) });
  // [2026.10.23 ㄷ4] "납부 ⏎ 2026-08-16 계좌이체 영수"처럼 날짜 뒤 금액 없이 영수 문구만 있으면 계약 금액(합계)을 그날 낸 것 — 납부 증빙(영수증 겸 계약서)
  if (!r.납부.length && r.금액후보.length) { var pe = /납\s*부\s*[:：]?\s*\n?\s*(20\d{2})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})[^\n]{0,30}(?:이\s*체|영\s*수|납\s*부|결\s*제|입\s*금)/.exec(t); if (pe) r.납부.push({ 일자: docYmdKr_(pe[1], pe[2], pe[3]), 금액: Math.max.apply(null, r.금액후보), 영수문구: true }); }
  var dr = /소\s*천\s*일\s*자\s*(20\d{2})[.\-]\s*(\d{1,2})[.\-]\s*(\d{1,2})/g;
  while ((x = dr.exec(t))) r.고인.push(docYmdKr_(x[1], x[2], x[3]));
  r.경고.push('봉안시설 비용은 증빙 금액 기준 5백만원 한도(상증령 §9②)' + (r.부부단 ? ' — 부부단이라 피상속인 몫(전부 또는 일부)과 관리비 포함 여부 판단 필요' : ''));
  var md = '### 봉안시설 사용계약서\n\n' + docMdTable_([['시설', r.시설], ['금액(계약서에 보이는 것)', r.금액후보.map(function (n) { return n.toLocaleString('ko-KR') + '원'; }).join(', ')], ['부부단', r.부부단 ? '예' : ''], ['소천일자', r.고인.join(', ')], ['관리비(사용대금 아님)', r.관리비.map(function (n) { return n.toLocaleString('ko-KR') + '원'; }).join(', ')], ['납부 기록', r.납부.map(function (q) { return q.일자 + ' ' + q.금액.toLocaleString('ko-KR') + '원'; }).join(', ')]]) + '\n\n' + r.경고.map(function (w) { return '- 참고: ' + w; }).join('\n') + (r.금액후보.length ? '' : '\n- ⚠ 사용대금을 읽지 못함 — 원문 확인'); // 안내는 ⚠가 아님(못 읽었을 때만 ⚠)
  return { type: 'nichecontract', label: '봉안시설 사용계약서', result: r, md: md };
}

function docBundleTitleFam_(line) {
  var s = String(line || '').replace(/\s+/g, '');
  if (s.length < 3 || s.length > 34) return null;
  if (/^[\d①-⑳※*\-•·|)\]>:.]|^[가-하][).]/.test(s)) return null; // 번호 매긴 첨부서류 목록("2. 검인 계약서")·안내 줄
  if (/원본|사본|\d통|첨부|번호|문의|무효|보관하|사용할|기재|의거|명시|틀림없|에관한|에대한|열람용|규칙|별지|서식|참조|해당|위와|아래/.test(s)) return null;
  // 끝의 "(자납분)(납세자보관용)" 같은 괄호, 지방세 고지서 머리의 관청·번호 꼬리("(보장) 동안구| 173" — 고객Z 등록세 납부서)는 떼고도 본다
  var s2 = s.replace(/[가-힣]{1,5}(?:구|시|군)\|?\d{1,5}$/, '').replace(/(?:\([^)]{0,10}\))+$/, '');
  for (var i = 0; i < DOC_BUNDLE_TITLES_.length; i++) if (DOC_BUNDLE_TITLES_[i][1].test(s) || (s2 !== s && DOC_BUNDLE_TITLES_[i][1].test(s2))) return { fam: DOC_BUNDLE_TITLES_[i][0], title: (DOC_BUNDLE_TITLES_[i][1].test(s) ? s : s2).replace(/^.*[\]√]/, '').replace(/\([^)]*\)/g, '').slice(0, 16) }; // 체크 칸("[√]입원")·괄호는 뺀 제목
  return null;
}

function docBundleCuts_(text) {
  var t = String(text || '');
  if (t.replace(/\s/g, '').length < 300) return [];
  var lines = t.split('\n'), off = [], pos = 0;
  lines.forEach(function (l) { off.push(pos); pos += l.length + 1; });
  // ① 기준점: 서식 제목 줄 · 정부24 쪽 머리(문서확인번호·발급확인번호)
  var anc = [];
  lines.forEach(function (l, i) {
    // [2026.10.18 정밀분석 원인13] 국세 납세고지서는 한 장이 "세액산출근거"(위) + "납부고지서 겸 영수증"(아래, 전자납부번호) 두 블록 —
    //  아래 영수증 제목에서 자르면 구간마다 "앞 고지 아래쪽 + 다음 고지 위쪽"이 되어 귀속·세액과 전자납부번호가 엇갈렸다(고객S 고지 8건 중 1건 사라짐).
    //  서식의 첫 블록("세 액 산 출 근 거")에서 자르고, 아래 영수증은 앞 구간(같은 고지)에 붙인다
    var lc = String(l).replace(/\s+/g, '');
    if (/^세액산출근거/.test(lc) && lc.length <= 14) { anc.push({ i: i, fam: 'pay', title: '납세고지서', notice: true }); return; }
    // [2026.10.18 3차 묶음] 서식 제목 줄이 없는 출력물 쪽 머리 — 공동주택가격 열람(표 머리 "단지명 동명 호명 전용면적 공동주택가격(원)")·실거래가 공개시스템("자료 검색조건" 줄로 쪽이 시작).
    //  고객B "02 래미안슈르.pdf"(1쪽 공시가격 18년치 + 2~4쪽 실거래가 3장)가 실거래가 하나로만 읽혀 공시가격 표가 통째로 버려졌다. 실거래가 여러 장은 같은 계열이라 한 서류로 남는다
    if (/^자료검색조건$/.test(lc)) { anc.push({ i: i, fam: 'rp', title: '실거래가' }); return; }
    if (/단지명.{0,6}호명.{0,12}공동주택가격\(원\)/.test(lc)) { anc.push({ i: i, fam: 'pp', title: '공동주택가격' }); return; }
    var tf = docBundleTitleFam_(l);
    if (tf) { anc.push({ i: i, fam: tf.fam, title: tf.title }); return; }
    if (/(?:문\s*서|발\s*급)\s*확\s*인\s*번\s*호/.test(l) && String(l).replace(/\s/g, '').length <= 50) anc.push({ i: i, fam: null, title: '', page: true });
  });
  if (!anc.length) return [];
  // ② 쪽 머리 바로 뒤(8줄 안) 제목은 그 쪽의 제목 / 제목 바로 뒤(3줄 안) 제목은 같은 제목의 이어짐("외래 진료비 계산서" + "영수증")
  var a2 = [];
  anc.forEach(function (x) {
    var p = a2[a2.length - 1];
    if (p && p.page && !p.fam && !x.page && x.i - p.i <= 8) { p.fam = x.fam; p.title = x.title; if (x.notice) p.notice = true; return; }
    if (p && !x.page && !p.page && x.i - p.i <= 3) { if (x.notice && p.fam === 'pay') p.notice = true; return; } // 고지서 제목 바로 아래 "세액산출근거" — 같은 고지의 첫 블록
    if (p && x.page && p.page && x.i - p.i <= 3) return;
    a2.push(x);
  });
  // ③ 제목 없는 쪽 머리 — 그 쪽 글의 낱말로 계열(없으면 앞 쪽의 이어짐)
  a2.forEach(function (x, k) {
    if (x.fam) return;
    var end = k + 1 < a2.length ? a2[k + 1].i : lines.length;
    var body = lines.slice(x.i, Math.min(end, x.i + 40)).join('').replace(/\s+/g, '');
    for (var j = 0; j < DOC_BUNDLE_PAGE_KW_.length; j++) if (DOC_BUNDLE_PAGE_KW_[j][1].test(body)) { x.fam = DOC_BUNDLE_PAGE_KW_[j][0]; break; }
  });
  // ④ 구간: 계열이 바뀌는 기준점에서 자른다(같은 계열이 이어지면 한 서류 — 등기부 여러 쪽·같은 고지서 여러 장)
  var segs = [], cur = null;
  a2.forEach(function (x) {
    if (!cur) { cur = { i: 0, ti: x.i, fam: x.fam, title: x.title, notice: !!x.notice }; return; } // ti: 그 서류의 제목 줄(같은 종류 두 부 가르기)
    // 납부서·고지서가 이어지면 — 과세번호·전자납부번호(15자리 이상)가 새로 나오면 다른 고지서(고객W: 취득세 고지서 + 등록세 고지서, 고객E: 취득세 납부서 2장),
    //  같은 번호면 같은 납부서의 납세자용·수납기관용 사본이라 한 서류
    var newPay = false;
    // [2026.10.18 정밀분석 원인13] 국세 고지서 — 새 "세액산출근거"는 새 고지, 그 아래 영수증 제목은 같은 고지(번호 비교 없이)
    if (x.fam === 'pay' && cur.fam === 'pay' && (x.notice || cur.notice)) {
      if (!x.notice) return;
      if (cur.notice) newPay = true; else { cur.notice = true; cur.title = x.title; return; }
    } else if (x.fam === 'pay' && cur.fam === 'pay') {
      var longs = function (a, b) { return (lines.slice(a, b).join('\n').match(/\d[\d-]{14,}\d/g) || []).map(function (q) { return q.replace(/-/g, ''); }).filter(function (q) { return q.length >= 15; }); };
      var had = longs(cur.i, x.i), nxt = longs(x.i, Math.min(lines.length, x.i + 25));
      newPay = had.length > 0 && nxt.length > 0 && !nxt.some(function (q) { return had.indexOf(q) !== -1; });
    } else if (x.fam === 'work' && cur.fam === 'work') newPay = true; // [2026.10.18 원인13] 공사·자재공급 계약서가 잇달아 나오면 계약마다 한 서류(제목이 곧 새 계약)
    // [2026.10.18 3차 묶음] 사업자등록증(명)은 한 부에 사업장 하나 — 앞 부가 "증명합니다"로 끝났고 발급번호(또는 사업자등록번호)가 다른 증명이 이어지면 두 부.
    //  고객B "사업자등록증명.pdf"(등록번호가 다른 사업장 두 부)가 한 서류로 묶여 둘째 사업장이 통째로 빠졌다. 같은 번호면 한 부의 다음 쪽이라 그대로
    else if (x.fam === 'biz' && cur.fam === 'biz' && cur.ti != null) {
      var issNo = function (L) { for (var q = Math.max(0, L - 8); q <= Math.min(lines.length - 1, L + 3); q++) if (/발\s*급\s*(?:확\s*인\s*)?번\s*호|문\s*서\s*확\s*인\s*번\s*호/.test(lines[q])) { var im = /([0-9A-Z]{4}(?:\s*-\s*[0-9A-Z]{3,5}){2,4})/.exec(lines[q] + ' ' + (lines[q + 1] || '')); if (im) return im[1].replace(/\s+/g, ''); } return ''; };
      var regNo = function (a, b) { var rm = /(?<!\d)(\d{3})\s*-\s*(\d{2})\s*-\s*(\d{5})(?!\d)/.exec(lines.slice(a, b).join('\n')); return rm ? rm[1] + rm[2] + rm[3] : ''; };
      var i0 = issNo(cur.ti), i1 = issNo(x.i), r0 = regNo(cur.ti, x.i), r1 = regNo(x.i, Math.min(lines.length, x.i + 30));
      newPay = /증\s*명\s*합\s*니\s*다/.test(lines.slice(cur.ti, x.i).join('\n')) && ((i0 && i1 && i0 !== i1) || (r0 && r1 && r0 !== r1));
    }
    if (!newPay && (!x.fam || x.fam === cur.fam || (!cur.fam && x.i - cur.i < 3))) { if (!cur.fam && x.fam) { cur.fam = x.fam; cur.title = x.title; cur.ti = x.i; } return; }
    if (cur.fam === 'medical' && x.fam === 'cash') return; // 진료비 영수증 아래의 "현금영수증" 칸은 같은 영수증의 결제 정보
    // 자르는 자리는 그 쪽의 머리부터 — 제목 앞 6줄 안에 쪽 머리("1/2"·"문서확인번호"·"정부24")가 있으면 거기서
    var ci = x.i;
    //  [2026.10.17] 쪽 끝 표시("1/1" — 앞 쪽의 끝)만 있으면 그 바로 다음 줄부터: 우체국 잔액증명의 머리(주소·"○○우체국장")가 앞 보험 구간에 붙어 금융기관을 못 읽었다(고객B).
    //  더 앞에 쪽 머리(문서확인번호)가 있으면 그쪽이 이긴다(정부24는 "문서확인번호 … 1/1"이 쪽 머리)
    for (var b = x.i - 1; b > Math.max(cur.i, x.i - 9); b--) {
      if (/(?:문\s*서|발\s*급)\s*확\s*인\s*번\s*호|정\s*부\s*24/.test(lines[b])) ci = b;
      else if (/^\s*\d{1,2}\s*\/\s*\d{1,2}\s*$/.test(lines[b])) ci = b + 1;
    }
    segs.push({ i: cur.i, j: ci, fam: cur.fam, title: cur.title, newPay: cur.newPay });
    cur = { i: ci, ti: x.i, fam: x.fam, title: x.title, newPay: newPay, notice: !!x.notice };
  });
  if (cur) segs.push({ i: cur.i, j: lines.length, fam: cur.fam, title: cur.title, newPay: cur.newPay });
  if (segs.length < 2) return [];
  // ⑤ 구간마다 종류 — 종류도 제목도 없거나 너무 짧은 구간(150자 미만)은 앞 구간에 붙인다
  var out = [];
  segs.forEach(function (s) {
    var a = off[s.i], b = s.j < lines.length ? off[s.j] : t.length, body = t.slice(a, b);
    var ty = '', lb = '';
    try { var ok = caseProcOutputKind_(body); if (ok) { ty = 'out:' + ok; lb = ok === 'calc' ? '간편계산 결과' : '신고서'; } else { var pp = docParseText_(body); ty = pp.type || ''; lb = pp.label || ''; } } catch (e) { ty = ''; }
    // 제목과 다른 계열의 종류로 읽혔으면(등기신청서 본문의 "분양계약서 원본" 낱말로 계약서) 본문 속 낱말일 뿐 — 그 구간은 종류 미정(제목대로)
    var tyFam = DOC_BUNDLE_TYPE_FAM_[ty];
    //  — 따로 떼면 뒤 단계가 그 구간을 다시 계약서로 읽으므로 앞 구간에 붙여 둔다(예전처럼)
    var clash = !!(s.fam && tyFam && tyFam.split('|').indexOf(s.fam) === -1);
    //  단 거래 서류(계약서)로 읽힌 구간은 아래 ⑥에서 거래 서류 구간에 모은다(고객W: 2025 매도 등기신청서가 "분양계약서 원본" 낱말로 분양계약서에 붙어 매도 서류로 읽혔다)
    var dealTy = tyFam === 'deal';
    if (clash && !dealTy) ty = '';
    var small = body.replace(/\s/g, '').length < 150;
    var p = out[out.length - 1];
    if (p && (small || (clash && !dealTy) || (!ty && !s.fam))) { p.r[p.r.length - 1][1] = b; return; }
    out.push({ r: [[a, b]], ty: ty, fam: dealTy ? 'deal' : s.fam, sfam: s.fam, title: s.title || lb.slice(0, 16), newPay: !!s.newPay });
  });
  if (out.length) out[0].r[0][0] = 0;
  // 맨 앞 구간이 종류도 제목도 없으면 다음 구간에 붙인다
  if (out.length >= 2 && !out[0].ty && !out[0].fam) { out[1].r[0][0] = 0; out.shift(); }
  // ⑥ 거래 서류(매매·분양·임대차 계약서·신고필증·확인설명서)는 떨어져 있어도 한 구간으로 — docDealParseText_와 계약서 역할 규칙(같은 부동산 계약서는 계약일 순서로 취득·양도)이
  //  예전처럼 함께 본다. 그 사이의 다른 서류(현금영수증·고지서·간편계산 결과)만 따로 뗀다
  // [2026.10.18 3차 묶음] 단 제목이 매매계약서인 구간과 분양(공급)계약서인 구간은 서로 다른 거래(분양 = 시행사에서 처음 산 것, 매매 = 그 뒤 사고판 것) — 따로 한 서류씩.
  //  고객W "매매계약서 스캔.pdf": 2025 오피스텔 매매계약서(양도) 뒤 2001 분양계약서(취득)가 한 계약서로 합쳐져 분양 회차·계약일이 통째로 빠지고, 매매계약서가 "분양(공급)계약서"로 표시됐다.
  //  제목이 계약서가 아닌 거래 서류 구간(등기신청서 본문의 "분양계약서 원본" 낱말로 계약서로 읽힌 것)은 바로 앞 계약서 구간에 붙인다(따로 떼면 다시 계약서로 읽힘)
  var dealKind = function (x) { if (x.sfam !== 'deal') return ''; var tt = String(x.title || '').replace(/\s+/g, ''); return /매매/.test(tt) ? '매매' : /분양|공급/.test(tt) ? '분양' : ''; };
  var deal0 = null;
  out = out.filter(function (x) {
    if (x.fam !== 'deal') return true;
    var dk = dealKind(x);
    if (!deal0 || (dk && deal0.dk && dk !== deal0.dk)) { deal0 = x; x.dk = dk; return true; }
    if (!deal0.dk) deal0.dk = dk;
    x.r.forEach(function (rg) { deal0.r.push(rg); });
    return false;
  });
  var types = out.map(function (x) { return x.ty || ('?' + x.fam); }).filter(function (x, i, arr) { return arr.indexOf(x) === i; });
  //  종류가 하나뿐이어도 번호가 다른 고지서·납부서가 둘 이상이면 나눈다(같은 서식 여러 장 — 서식 규칙이 첫 장만 읽던 것)
  const payDocs = out.filter(function (x) { return x.newPay && x.ty; }).length;
  if (out.length < 2 || (types.length < 2 && !payDocs) || !out.some(function (x) { return x.ty && !/^out:/.test(x.ty); })) return [];
  return out.map(function (x) { return [x.r, x.title || '서류']; });
}

// 나눌지 판단 — 파일 전체가 장례 묶음·여러 통을 안에서 함께 읽는 서류면 나누지 않는다
function docBundleSplit_(text, wholeType) {
  //  사망 서류 — 상속인 기본증명서를 따로 떼면 사망 서류 규칙이 그 사람의 엉뚱한 날짜를 사망신고일로 읽는다(고객A 01 기본증명: 1959-02-27). 파일 전체(피상속인 서류 + 같은 파일의 가족관계)로 둔다
  if (/^(funeralbill|funerallist|nichecontract|withholding|death)$/.test(String(wholeType || ''))) return [];
  try { return docBundleCuts_(text); } catch (e) { return []; }
}

// ───────────── [2026.10.17 불복 경로] 불복·세무조사 사건 서류 — 납세고지서·불복서면(이의신청서·심판청구서·처분청 의견서 등)·문답서·진술서·입금표 ─────────────
//  고객S 불복(부가세·종소세·지방소득세 부과처분)에서 이 서류들이 "국세 납부서"·"규칙 없음"이거나 양도 서식(매매계약서 등)으로 판정되던 것.
//  값은 서류 안 계산식으로 확인된 것만 확정하고(과세표준×세율=산출세액, 산출세액+가산세−공제=고지세액), 안 맞으면 ⚠로 남긴다(지어내지 않음).
function docAmtList_(s) { var out = [], m, re = /(?<![\d,.\-])(\d{1,3}(?:,\d{3})+)(?![\d,%])/g; while ((m = re.exec(s))) out.push({ v: Number(m[1].replace(/,/g, '')), i: m.index }); return out; }

function docLabelAmt_(t, labelRe, span) { var m = labelRe.exec(t); if (!m) return null; var seg = t.slice(m.index + m[0].length, m.index + m[0].length + (span || 40)); var a = docAmtList_(seg)[0]; return a ? a.v : null; }

// 납세고지서(국세 "세액산출근거"·지방세 "납기 내 세액 산출내역") — 취득세·재산세 등 지방세 고지서(자납분 영수증)는 기존 취득세 규칙이 읽는다
function docTaxNoticeParse_(text) {
  var t0 = String(text || '');
  var nat = /세\s*액\s*산\s*출\s*근\s*거/.test(t0) && /고\s*지\s*세\s*액/.test(t0);
  var loc = /납\s*기\s*내\s*세\s*액\s*산\s*출\s*내\s*역/.test(t0) || (/납\s*세\s*고\s*지\s*서/.test(t0) && /납\s*기\s*내\s*세\s*액/.test(t0) && /지\s*방\s*소\s*득\s*세/.test(t0));
  if (!nat && !loc) return null;
  if (/취\s*득\s*세|등\s*록\s*(?:면\s*허\s*)?세|재\s*산\s*세|자\s*동\s*차\s*세/.test(t0.slice(0, 1500)) && !/지\s*방\s*소\s*득\s*세/.test(t0)) return null;
  var t = t0.replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2'); // 글자인식이 "12, 836,930"처럼 쉼표 뒤를 띄운 것
  var r = { 종류: nat ? '납세고지서' : '지방세 납세고지서', 지방: !nat, 세목: '', 귀속: '', 납부금액: null, 납부기한: '', 전자납부번호: '', 고지: { 가산세내역: [], 검산: [] }, 경고: [] };
  var G = r.고지, m;
  // 세목·귀속 — "이 납부고지서는( 2019년1기분 )에 귀속되는( 부가가치세 )로서 ( 위장가공(매입불공제) )에 대한 것으로"
  m = /귀\s*속\s*되\s*는\s*\(?\s*([가-힣\s]{2,12}?세)\s*\)?\s*로\s*서/.exec(t); if (m) r.세목 = m[1].replace(/\s+/g, '');
  if (!r.세목 && !nat) r.세목 = '지방소득세';
  if (!r.세목) { var found = DOC_TAX_NAMES_.filter(function (n) { return t.replace(/\s+/g, '').indexOf(n) !== -1; }).filter(function (n) { return n !== '농어촌특별세'; }); r.세목 = found[0] || ''; if (found.length > 1) r.경고.push('세목 후보가 여럿(' + found.join('·') + ') — 원문 확인'); }
  m = /고\s*지\s*서\s*는\s*\(?\s*(\d{4})\s*년?\s*(?:(\d)\s*기)?/.exec(t) || /(\d{4})\s*년\s*(?:(\d)\s*기\s*분?)?\s*귀\s*속/.exec(t) || /과\s*세\s*대\s*상\s*(\d{4})\s*년()/.exec(t);
  if (m) r.귀속 = m[1] + '년' + (m[2] ? ' ' + m[2] + '기' : '');
  m = /로\s*서\s*\(?\s*([\s\S]{2,40}?)\s*\)?\s*에\s*대\s*한\s*것\s*으\s*로/.exec(t); if (m && !/^\s*$/.test(m[1])) G.사유 = m[1].replace(/\s+/g, ' ').trim();
  m = /고\s*지\s*에\s*대\s*한\s*안\s*내\s*말\s*씀\s*([\s\S]{10,160}?)(?:이\s*고\s*지\s*서\s*로|납부할\s*수|$)/.exec(t); if (m) G.안내 = m[1].replace(/\s+/g, ' ').trim().slice(0, 120);
  m = /납\s*부\s*기\s*한[\s:：]{0,6}(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t) || /납\s*기\s*내[\s:：]{0,10}(\d{4})-(\d{2})-(\d{2})/.exec(t) || /납\s*부\s*기\s*한[\s\S]{0,30}?(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t);
  if (m) r.납부기한 = docYmd_(m[1], m[2], m[3]);
  m = /전\s*자\s*납\s*부\s*번\s*호[^\d]{0,20}([\d][\d\s-]{10,30}\d)/.exec(t); if (m) r.전자납부번호 = m[1].replace(/\s+/g, '');
  m = /발\s*행\s*번\s*호[\s\S]{0,60}?(\d{8})(?!\d)/.exec(t); if (m) G.발행번호 = m[1];
  // 칸 이름 옆 값(읽은 값) — 칸이 섞일 수 있어 아래 계산식으로 확인된 것만 확정
  var L = nat ? {
    과세표준: docLabelAmt_(t, /과\s*세\s*표\s*준\s*은?/), 산출세액: docLabelAmt_(t, /산\s*출\s*세\s*액\s*은?/), 가산세: docLabelAmt_(t, /여\s*기\s*에\s*가\s*산\s*세/),
    공제세액: docLabelAmt_(t, /공\s*제\s*세\s*액/), 고지세액: docLabelAmt_(t, /고\s*지\s*세\s*액\s*은?/)
  } : {
    과세표준: null, 산출세액: docLabelAmt_(t, /①\s*합\s*계/), 가산세: docLabelAmt_(t, /가\s*산\s*된\s*세\s*액(?!의)/), 공제세액: docLabelAmt_(t, /차\s*감[\s\S]{0,20}?된\s*세\s*액/), 고지세액: docLabelAmt_(t, /납\s*기\s*내\s*세\s*액\s*\(/, 60)
  };
  // 세액산출근거의 세율은 "10.00 %"(소수 둘째 자리) 꼴 — 칸 이름과 떨어져 읽혀도 찾고, 가산세 표의 "40%,60%"를 세율로 잡지 않게 이 꼴부터
  var rateM = /(?<![\d.])(\d{1,2}\.\d{2})\s*%/.exec(t) || /세\s*율[^\n%]{0,20}?(\d{1,2}(?:\.\d{1,2})?)\s*%/.exec(t), rate = rateM ? Number(rateM[1]) : null;
  var amts = docAmtList_(t).map(function (a) { return a.v; }), seen = {}; amts.forEach(function (v) { seen[v] = 1; });
  var pool = Object.keys(seen).map(Number).filter(function (v) { return v >= 1000; });
  var near = function (p, x) { return x >= 0 && (p === x || p === Math.floor(x / 10) * 10); }; // 고지세액은 10원 미만 버림
  var taxOf = function (A) { // 과세표준 → 산출세액 후보(정률 세율 · 소득세 누진세율표 · 지방소득세 = 소득세의 10%)
    var out = [];
    if (rate) out.push({ tax: Math.floor(A * rate / 100), how: '과세표준 × ' + rate + '%' });
    DOC_FR_INCOME_RATES_.forEach(function (tb) { var p = docFrProgressive_(A, tb); if (p.tax > 0) { out.push({ tax: p.tax, how: '과세표준 × ' + p.rate + '% − 누진공제' }); if (!nat) out.push({ tax: Math.floor(p.tax / 10), how: '소득세 누진세율의 10%(지방소득세)' }); } });
    return out;
  };
  // 가산세 산출근거 표 — "부당과소신고 5,750,000 40% 2,300,000"처럼 줄마다 마지막 금액이 세액
  var gl = /((?:부\s*(?:당|정)\s*|일\s*반\s*)?(?:과\s*소|무)\s*신\s*고|납\s*부\s*\(?\s*환?\s*급?\s*\)?\s*불\s*성\s*실|납\s*부\s*지\s*연|세\s*금\s*계\s*산\s*서\s*[가-힣\s]{0,12}?(?:미\s*발\s*급|불\s*성\s*실|가\s*공|위\s*장)[가-힣]{0,4}|매\s*입\s*처\s*별[가-힣\s]{0,10}불\s*성\s*실|영\s*세\s*율[가-힣\s]{0,8}불\s*성\s*실)([^\n]{0,120})/g, gm;
  while ((gm = gl.exec(t))) { var ga = docAmtList_(gm[2]); if (ga.length) G.가산세내역.push({ 구분: gm[1].replace(/\s+/g, ''), 세액: ga[ga.length - 1].v }); }
  var gRowAmts = {}; (t.match(gl) || []).forEach(function (row) { docAmtList_(row).forEach(function (a) { gRowAmts[a.v] = 1; }); }); // 가산세 표 줄의 금액(대상금액·세액)은 산출·공제·고지세액 후보가 아니다
  // 1) 칸 이름 옆 값이 계산식에 맞으면 그대로
  var chainOk = function (T, Ga, D, P) { return [T, Ga, D, P].every(function (v) { return Number.isFinite(v); }) && near(P, T + Ga - D); };
  var pick = null;
  if (chainOk(L.산출세액, L.가산세 || 0, L.공제세액 || 0, L.고지세액)) pick = { T: L.산출세액, G: L.가산세 || 0, D: L.공제세액 || 0, P: L.고지세액, how: '칸 이름 옆 값' };
  // 2) 아니면 서류 안 금액끼리 산출세액 + 가산세 − 공제 = 고지세액이 맞는 조합(한 가지일 때만)
  if (!pick && pool.length <= 60) {
    var sols = [];
    pool.forEach(function (T) { pool.forEach(function (P) {
      if (P === T || gRowAmts[T] || gRowAmts[P]) return;
      if (near(P, T)) sols.push({ T: T, G: 0, D: 0, P: P });
      pool.forEach(function (Ga) { if (Ga === T || Ga === P) return; if (near(P, T + Ga)) sols.push({ T: T, G: Ga, D: 0, P: P }); pool.forEach(function (D) { if (D === T || D === P || D === Ga || D >= T + Ga || gRowAmts[D]) return; if (near(P, T + Ga - D)) sols.push({ T: T, G: Ga, D: D, P: P }); }); });
    }); });
    // 과세표준·세율로 산출세액까지 맞는 것, 납부할 금액이 두 번 이상 찍힌 것(영수증·납부서 두 장)을 앞에
    var cnt = {}; amts.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
    var score = function (s) { return (pool.some(function (A) { return A > s.T && taxOf(A).some(function (x) { return x.tax === s.T; }); }) ? 2 : 0) + (cnt[s.P] >= 2 ? 1 : 0) + (s.G > 0 ? 1 : 0) + (s.D > 0 ? 1 : 0); };
    if (sols.length) {
      var best = Math.max.apply(null, sols.map(score)), top = sols.filter(function (s) { return score(s) === best; });
      var key = function (s) { return [s.T, s.G, s.D, s.P].join('/'); };
      if (best >= 3 && top.every(function (s) { return key(s) === key(top[0]); })) { pick = top[0]; pick.how = '서류 안 금액끼리 계산식(칸 이름은 못 읽음)'; }
    }
  }
  if (pick) {
    G.산출세액 = pick.T; G.가산세 = pick.G; G.공제세액 = pick.D; G.고지세액 = pick.P; r.납부금액 = pick.P;
    G.검산.push('산출세액 ' + pick.T.toLocaleString('ko-KR') + (pick.G ? ' + 가산세 ' + pick.G.toLocaleString('ko-KR') : '') + (pick.D ? ' − 공제·감면 ' + pick.D.toLocaleString('ko-KR') : '') + ' = 고지세액 ' + pick.P.toLocaleString('ko-KR') + '원' + (pick.P !== pick.T + pick.G - pick.D ? '(10원 미만 버림)' : '') + ' ✓ — ' + pick.how);
    var As = (Number.isFinite(L.과세표준) ? [L.과세표준] : []).concat(pool).filter(function (A) { return A > pick.T; });
    for (var ai = 0; ai < As.length; ai++) { var hit = taxOf(As[ai]).filter(function (x) { return x.tax === pick.T; })[0]; if (hit) { G.과세표준 = As[ai]; G.세율 = hit.how; G.검산.push(hit.how + ' = 산출세액 ✓'); break; } }
    // 부가가치세 산출세액은 세금계산서별 세액의 합이라 과세표준 × 10%와 몇십 원 다를 수 있다(고객S 2018년 2기: 2,747,534,748 × 10% = 274,753,474 ↔ 274,753,455)
    if (!Number.isFinite(G.과세표준) && /부가/.test(r.세목) && rate && Number.isFinite(L.과세표준) && Math.abs(Math.floor(L.과세표준 * rate / 100) - pick.T) <= 1000) {
      G.과세표준 = L.과세표준; G.세율 = rate + '%'; G.검산.push('과세표준 × ' + rate + '% ≈ 산출세액(차이 ' + Math.abs(Math.floor(L.과세표준 * rate / 100) - pick.T).toLocaleString('ko-KR') + '원 — 부가세 산출세액은 세금계산서별 세액의 합)');
    }
    if (!Number.isFinite(G.과세표준)) { if (Number.isFinite(L.과세표준)) G.과세표준 = L.과세표준; r.경고.push('과세표준×세율로 산출세액을 맞추지 못함' + (Number.isFinite(L.과세표준) ? '(과세표준 칸 ' + L.과세표준.toLocaleString('ko-KR') + '원은 읽은 값)' : '') + ' — 원문 확인'); }
  } else {
    r.경고.push('산출세액·가산세·공제세액·고지세액을 계산식으로 확정하지 못함 — 원문 확인' + (Number.isFinite(L.고지세액) ? '(고지세액 칸 옆 값 ' + L.고지세액.toLocaleString('ko-KR') + '원은 읽은 값)' : ''));
    // 영수증·납부서 두 장에 같은 금액이 찍힌다 — 두 번 이상 나온 금액 중 가장 큰 것, 없으면 칸 옆 값(둘 다 확인필요)
    var cnt2 = {}; amts.forEach(function (v) { cnt2[v] = (cnt2[v] || 0) + 1; });
    var tw = Object.keys(cnt2).map(Number).filter(function (v) { return cnt2[v] >= 2 && v >= 1000; }).sort(function (a, b) { return b - a; });
    var guess = tw.length ? tw[0] : L.고지세액;
    if (Number.isFinite(guess)) { r.납부금액 = guess; r.금액확인필요 = true; }
  }
  if (G.가산세내역.length && Number.isFinite(G.가산세)) {
    var gs = G.가산세내역.reduce(function (s, x) { return s + x.세액; }, 0);
    if (gs === G.가산세) G.검산.push('가산세 ' + G.가산세내역.length + '줄 합 = 가산세 ' + gs.toLocaleString('ko-KR') + '원 ✓');
    else r.경고.push('가산세 줄 합 ' + gs.toLocaleString('ko-KR') + '원 ≠ 가산세 ' + G.가산세.toLocaleString('ko-KR') + '원 — 줄을 덜 읽었을 수 있음(원문 확인)');
  }
  if (!r.세목) r.경고.push('세목을 읽지 못함 — 원문 확인');
  if (!r.귀속) r.경고.push('귀속 연도·기를 읽지 못함 — 원문 확인');
  var won = function (v) { return Number.isFinite(v) ? v.toLocaleString('ko-KR') + '원' : ''; };
  var md = '### ' + r.종류 + '\n\n' + docMdTable_([['세목', r.세목], ['귀속', r.귀속], ['고지 사유', G.사유], ['과세표준', won(G.과세표준)], ['세율', G.세율], ['산출세액', won(G.산출세액)], ['가산세', won(G.가산세)], ['공제·감면세액', won(G.공제세액)], ['고지세액', won(G.고지세액) || (r.납부금액 ? won(r.납부금액) + ' ⚠ 확인필요' : '')], ['납부기한', r.납부기한], ['전자납부번호', r.전자납부번호]])
    + (G.가산세내역.length ? '\n\n| 가산세 구분 | 세액 |\n|---|---|\n' + G.가산세내역.map(function (x) { return '| ' + x.구분 + ' | ' + won(x.세액) + ' |'; }).join('\n') : '')
    + (G.검산.length ? '\n\n' + G.검산.map(function (x) { return '- 검산: ' + x; }).join('\n') : '') + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'payment', label: r.종류, result: r, md: md }; // type은 납부서와 같게(상속 공과금 등 납부서를 쓰는 곳이 그대로 읽음) — 고지 내역은 result.고지
}

// 불복 서면 — 이의신청서·심사청구서·심판청구서·불복(청구)이유서·처분청 의견서·답변서·항변서·결정서·과세예고통지 등(국세 불복).
//  토지수용 이의재결(보상금)은 다른 절차라 여기서 읽지 않는다.
function docAppealDocParse_(text) {
  var t0 = String(text || ''), head = t0.slice(0, 400).replace(/\s+/g, '');
  // [2026.10.18 정밀분석 원인13] 토지수용 절차 서류만 거른다 — "재결청"(국세 불복 심판·심사 기관)·"재결"(조세심판 결정) 낱말까지 걸러 불복 서면을 놓쳤다
  if (/수용재결|이의재결|토지수용|보상금/.test(t0.slice(0, 1500).replace(/\s+/g, ''))) return null;
  var kinds = [[/처분청의견서|불복청구에대한처분청의견/, '처분청 의견서'], [/조세심판청구서|심판청구서/, '심판청구서'], [/심사청구서/, '심사청구서'], [/이의신청서/, '이의신청서'], [/(?:청구|불복|신청)이유서|청구취지및이유/, '불복 이유서'], [/항변서|항변요지/, '항변서'], [/답변서/, '답변서'],
    [/(?:이의신청|심사청구|심판청구)?결정서|결정통지/, '결정서'], [/과세예고통지/, '과세예고통지'], [/과세전적부심사청구서/, '과세전적부심사 청구서'], [/보정요구서/, '보정요구서'], [/의견진술신청서/, '의견진술 신청서']];
  var kind = ''; for (var i = 0; i < kinds.length; i++) if (kinds[i][0].test(head)) { kind = kinds[i][1]; break; }
  if (!kind) return null;
  if (kind === '결정서' && !/세무서|국세청|조세심판원|과세|처분청/.test(t0.slice(0, 2000))) return null; // 법원·다른 기관 결정서
  var t = t0.replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2'), tn = t.replace(/\s+/g, ' ');
  var r = { 종류: kind, 처분청: '', 처분통지일: '', 처분일: '', 신청일: '', 쟁점금액: [], 쟁점공급가액: [], 검산: [], 경고: [] }, m;
  m = /처\s*분\s*청\s*[:：]?\s*([가-힣]{2,8}세무서)/.exec(tn) || /([가-힣]{2,8}세무서)장?\s*\(\s*이\s*하\s*["“”']?\s*처\s*분\s*청/.exec(tn); if (m) r.처분청 = m[1];
  m = /처\s*분\s*통\s*지\s*를?\s*받\s*은\s*날[^\d]{0,60}(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(tn); if (m) r.처분통지일 = docYmd_(m[1], m[2], m[3]);
  m = /(20\d{2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?\s*(?:자로\s*)?(?:경정\s*[·ㆍ.]?\s*)?(?:고지|부과|결정\s*고지)/.exec(tn); if (m) r.처분일 = docYmd_(m[1], m[2], m[3]);
  m = /(20\d{2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?\s*이\s*건\s*(이의신청|심사청구|심판청구)/.exec(tn) || /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:이의신청|심사청구|심판청구)/.exec(tn); if (m) r.신청일 = docYmd_(m[1], m[2], m[3]);
  // 서식 끝 "…와 같이 이의신청합니다. 2026년 2월 일"(날짜 칸이 빈 경우 월까지만)
  if (!r.신청일) { m = /(?:신청|청구)\s*합\s*니\s*다\.?\s*(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})?\s*일/.exec(tn); if (m) r.신청일 = m[3] ? docYmd_(m[1], m[2], m[3]) : m[1] + '-' + ('0' + m[2]).slice(-2); }
  // 쟁점 금액 — "부가가치세 169,314,077원, 소득세 523,638,493원, 총 692,952,570원"처럼 세목 + 금액(총·합계가 있으면 합으로 검산)
  var sre = /(부\s*가\s*가\s*치\s*세|종\s*합\s*소\s*득\s*세|(?<![가-힣])소\s*득\s*세|법\s*인\s*세|양\s*도\s*소\s*득\s*세|증\s*여\s*세|상\s*속\s*세|지\s*방\s*소\s*득\s*세)\s*[:：]?\s*(?:금\s*)?(\d{1,3}(?:,\d{3})+)\s*원/g;
  while ((m = sre.exec(tn))) {
    var nm = m[1].replace(/\s+/g, ''), v = Number(m[2].replace(/,/g, ''));
    if (!r.쟁점금액.some(function (x) { return x.세목 === nm && x.금액 === v; })) r.쟁점금액.push({ 세목: nm, 금액: v, 위치: m.index });
    var tail = tn.slice(sre.lastIndex, sre.lastIndex + 80), tm = /^[^가-힣\d]{0,6}(?:[가-힣\s]{0,12}?(?:\d{1,3}(?:,\d{3})+)\s*원\s*,?\s*)*?(?:총|합\s*계|계)\s*(?:금\s*)?(\d{1,3}(?:,\d{3})+)\s*원/.exec(tail);
    if (tm) { var tot = Number(tm[1].replace(/,/g, '')), grp = r.쟁점금액.filter(function (x) { return x.위치 >= m.index - 200 && x.위치 <= m.index; }); var s = grp.reduce(function (a, x) { return a + x.금액; }, 0); if (grp.length >= 2 && !r.검산.some(function (x) { return x.indexOf(tot.toLocaleString('ko-KR')) !== -1; })) { if (s === tot) r.검산.push(grp.map(function (x) { return x.세목 + ' ' + x.금액.toLocaleString('ko-KR'); }).join(' + ') + ' = 총 ' + tot.toLocaleString('ko-KR') + '원 ✓'); else r.경고.push('세목별 금액 합 ' + s.toLocaleString('ko-KR') + '원 ≠ 총 ' + tot.toLocaleString('ko-KR') + '원 — 원문 확인'); r.총액 = tot; } }
  }
  r.쟁점금액.forEach(function (x) { delete x.위치; });
  var txr = docTxRows_(t); r.거래 = txr.거래.slice(0, 200); r.거래검산 = txr.검산; // [2026.10.17 거래 단위] 서면 안 쟁점 거래 표(계약 한 건씩)
  var qre = /(?:공\s*급\s*가\s*액|쟁\s*점\s*(?:금\s*액|거\s*래\s*액|매\s*입\s*액|매\s*출\s*액))\s*(?:합\s*계\s*|총\s*)?(\d{1,3}(?:,\d{3})+)\s*원/g;
  while ((m = qre.exec(tn))) { var qv = Number(m[1].replace(/,/g, '')); if (r.쟁점공급가액.indexOf(qv) === -1) r.쟁점공급가액.push(qv); }
  if (!r.쟁점금액.length && /이의신청서|심사청구서|심판청구서/.test(kind)) r.안내 = '처분 내용(세목·세액)은 별지 — 고지서·처분청 의견서로 대조'; // 판독 실패가 아니라 서식이 그렇다(⚠ 질문으로 세지 않음)
  var won = function (v) { return Number(v).toLocaleString('ko-KR') + '원'; };
  var md = '### ' + kind + '\n\n' + docMdTable_([['처분청', r.처분청], ['처분통지를 받은 날', r.처분통지일], ['처분(고지)일', r.처분일], ['신청·청구일', r.신청일], ['쟁점 세액', r.쟁점금액.map(function (x) { return x.세목 + ' ' + won(x.금액); }).join(' · ') + (r.총액 ? ' (총 ' + won(r.총액) + ')' : '')], ['쟁점 공급가액', r.쟁점공급가액.slice(0, 4).map(won).join(' · ')]])
    + (r.검산.length ? '\n\n' + r.검산.map(function (x) { return '- 검산: ' + x; }).join('\n') : '') + (r.안내 ? '\n\n- 참고: ' + r.안내 : '') + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'appealdoc', label: kind, result: r, md: md };
}

// [2026.10.17 거래 단위] 표의 거래 줄 — 날짜 하나 + 금액이 있는 줄을 거래 한 건으로(서면의 "표 1 쟁점거래관련 계약내용", 대사표·지급내역).
//  열(몇 번째 금액)마다 합을 내서 서류 안 합계 줄과 같으면 검산 ✓. 글자인식이 표를 열 덩어리로 흩으면 줄을 못 만든다(그때는 빈 목록 — 지어내지 않음).
function docTxRows_(text) {
  var rows = [], lines = String(text || '').replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2').split(/\n/);
  var dre = /(?<!\d)(?:(20\d{2}|\d{2})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})(?!\d)|(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일)/;
  lines.forEach(function (ln, i) {
    var m = dre.exec(ln); if (!m) return;
    if (ln.length > 140 || /[가-힣](?:다|며|고|여|서)\s*[.,]|이하\s*["“”]/.test(ln)) return; // 서술 문장("…2025. 11. 3. 경정·고지하였다.")은 표 줄이 아니다
    var y = m[1] || m[4], mo = Number(m[2] || m[5]), d = Number(m[3] || m[6]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return;
    if (y.length === 2) y = '20' + y;
    var rest = ln.slice(m.index + m[0].length), am = docAmtList_(rest).filter(function (a) { return a.v >= 1000; });
    if (!am.length) return;
    var name = rest.slice(0, am[0].i).replace(/^[\s|·:]+|[\s|·:]+$/g, '').replace(/\s+/g, ' ').slice(0, 40);
    rows.push({ 날짜: docYmd_(y, mo, d), 내용: name, 금액: am.map(function (a) { return a.v; }), 줄: i, 원문: ln.replace(/\s+/g, ' ').trim().slice(0, 140) }); // [2026.10.18 원인13] 원문 — 지급 구분(현금·계좌)·은행 칸(계좌 조건 대조)
  });
  if (rows.length < 2) return { 거래: rows, 검산: [] };
  var chk = [], n = Math.max.apply(null, rows.map(function (r) { return r.금액.length; })), allAmt = docAmtList_(lines.join('\n')).map(function (a) { return a.v; });
  for (var k = 0; k < n; k++) {
    var col = rows.filter(function (r) { return r.금액.length > k; }); if (col.length < 2) continue;
    var s = col.reduce(function (a, r) { return a + r.금액[k]; }, 0);
    if (allAmt.indexOf(s) !== -1) chk.push((k + 1) + '번째 금액 열 ' + col.length + '줄 합 ' + s.toLocaleString('ko-KR') + '원 = 서류의 합계 ✓');
  }
  return { 거래: rows, 검산: chk };
}

// 대사표·지급내역·거래처원장·매입매출 내역(불복·조사 쟁점 거래를 한 줄씩 적은 표)
function docReconParse_(text) {
  var head = String(text || '').slice(0, 300).replace(/\s+/g, '');
  // [2026.10.18 정밀분석 원인13] 세금계산서 발급 내역·과세자료 내용·지급 내역 표도(작성일·공급가액 / 지급일·지급액 줄) — 계약 ↔ 세금계산서, 지급 ↔ 통장 대조
  var km = /(대사표|외상매입금[가-힣]{0,8}|거래처원장|매입매출내역|매입내역|매출내역|지급현황|지급내역|쟁점거래[가-힣]{0,10}|세금계산서[가-힣]{0,4}(?:발급|수취)내역|과세자료(?:내용|처리)[가-힣]{0,4})/.exec(head);
  if (!km) return null;
  var tr = docTxRows_(text); if (tr.거래.length < 2) return null; // 줄이 없으면 이 규칙 대상이 아님(다른 규칙에 맡김)
  var r = { 종류: km[1], 거래: tr.거래, 검산: tr.검산, 경고: [] };
  if (!tr.검산.length) r.경고.push('합계 줄과 맞는 열을 찾지 못함 — 줄을 덜 읽었을 수 있음(원문 확인)');
  var md = '### ' + r.종류 + ' — 거래 ' + r.거래.length + '줄\n\n| 날짜 | 내용 | 금액 |\n|---|---|---|\n' + r.거래.slice(0, 60).map(function (x) { return '| ' + x.날짜 + ' | ' + x.내용.replace(/\|/g, '/') + ' | ' + x.금액.map(function (v) { return v.toLocaleString('ko-KR'); }).join(' / ') + ' |'; }).join('\n')
    + (r.검산.length ? '\n\n' + r.검산.map(function (x) { return '- 검산: ' + x; }).join('\n') : '') + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'recon', label: r.종류, result: r, md: md };
}

// 문답서·진술서·거래사실 확인서(세무조사·수사 기록) — 진술인·작성일·문답 수와 금액이 나온 답만(판단은 세무사님)
function docInterviewParse_(text) {
  var t0 = String(text || ''), head = t0.slice(0, 300).replace(/\s+/g, '');
  var kind = /문답서/.test(head) ? (/거래사실/.test(head) ? '거래사실 확인 문답서' : '문답서') : /진술서/.test(head) ? '진술서' : /거래사실확인서/.test(head) ? '거래사실 확인서' : '';
  if (!kind) return null;
  if (/자경|농지|경작|인우\s*보증|거주\s*사실|임대\s*사실|재직|근무/.test(t0.slice(0, 600))) return null; // 자경·거주 확인용 진술서는 감면 서류 규칙(farmDocParse_ 등)이 읽는다
  var tn = t0.replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2');
  var r = { 종류: kind, 진술인: '', 작성일: '', 문답수: 0, 금액답: [], 경고: [] }, m;
  m = /(?:진\s*술\s*인|답\s*변\s*자|피\s*조\s*사\s*자|성\s*명)\s*[:：]?\s*([가-힣]{2,4})(?![가-힣])/.exec(tn); if (m) r.진술인 = m[1];
  var ds = []; var dre = /(20\d{2})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?/g; while ((m = dre.exec(tn))) ds.push(docYmd_(m[1], m[2], m[3]));
  if (ds.length) r.작성일 = ds[ds.length - 1]; // 서명 날짜는 끝에
  r.문답수 = (tn.match(/(?:^|\n)\s*(?:문|問)\s*\d*\s*[:：.)]/g) || []).length;
  tn.split(/\n/).forEach(function (ln) { if (/^\s*(?:답|答)\s*\d*\s*[:：.)]/.test(ln) && /\d{1,3}(?:,\d{3})+\s*원|\d+\s*(?:백만|천만|억)\s*원/.test(ln) && r.금액답.length < 8) r.금액답.push(ln.replace(/\s+/g, ' ').trim().slice(0, 140)); });
  var md = '### ' + kind + '\n\n' + docMdTable_([['진술인', r.진술인], ['작성일(끝 날짜)', r.작성일], ['문답 수', r.문답수 ? r.문답수 + '개' : '']]) + (r.금액답.length ? '\n\n금액이 나온 답:\n' + r.금액답.map(function (x) { return '- ' + x; }).join('\n') : '');
  return { type: 'interview', label: kind, result: r, md: md };
}

// 입금표(문구점 양식 — 공급자·귀하·작성일·합계) — 통장 거래와 대조할 거래 한 건
function docDepositSlipParse_(text) {
  var t0 = String(text || '');
  if (!/입\s*금\s*표/.test(t0.slice(0, 400)) || /입\s*금\s*표\s*(?:번\s*호|조\s*회)/.test(t0.slice(0, 400))) return null;
  var tn = t0.replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2');
  var r = { 종류: '입금표', 공급자: '', 공급자번호: '', 받는이: '', 작성일: '', 금액: null, 내용: '', 경고: [] }, m;
  m = /(\d{3}-\d{2}-\d{5})/.exec(tn); if (m) r.공급자번호 = m[1];
  m = /상\s*호\s*[:：]?\s*([가-힣A-Za-z()㈜\s]{2,20}?)(?:\s*성\s*명|\s*\n|$)/.exec(tn); if (m) r.공급자 = m[1].replace(/\s+/g, '').replace(/성$/, '');
  m = /([가-힣A-Za-z㈜ ]{2,20}?)[^\S\n]*귀[^\S\n]*하/.exec(tn.replace(/\([^)\n]*\)/g, ' ')); if (m) r.받는이 = m[1].replace(/\s+/g, '').replace(/^입금표/, ''); // 같은 줄에서만(윗줄 "(공급받는자 보관용)" 제외)
  m = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(tn) || /작\s*성\s*일[^\d]{0,10}(20\d{2})[.\-](\d{1,2})[.\-](\d{1,2})/.exec(tn); if (m) r.작성일 = docYmd_(m[1], m[2], m[3]);
  m = /합\s*계[^\d₩W]{0,40}[₩W]?\s*(\d{1,3}(?:,\d{3})+|\d{5,11})(?!\d)/.exec(tn) || /[₩W]\s*(\d{1,3}(?:,\d{3})+|\d{5,11})(?!\d)/.exec(tn);
  if (m) r.금액 = Number(m[1].replace(/,/g, '')); else r.경고.push('합계 금액을 읽지 못함(손글씨) — 원문 확인');
  m = /내[^\S\n]*용[^\S\n]*[:：]?[^\S\n]*([^\n]{2,40})/.exec(tn); if (m && !/^\s*영\s*수\s*자\s*$/.test(m[1])) r.내용 = m[1].trim();
  var md = '### 입금표\n\n' + docMdTable_([['공급자', r.공급자 + (r.공급자번호 ? '(' + r.공급자번호 + ')' : '')], ['받는 이(귀하)', r.받는이], ['작성일', r.작성일], ['합계', r.금액 ? r.금액.toLocaleString('ko-KR') + '원' : ''], ['내용', r.내용]]) + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'depositslip', label: '입금표', result: r, md: md };
}

// ───────────── [2026.10.18 정밀분석 원인13] 공사·용역·자재공급 계약서와 자재 목록(지급자재·자재 공급 LIST)·거래명세서 ─────────────
//  "시공 및 자재공급 계약서"·"물품 공급 계약서"·"자재, 장비 공급계약서"가 매매·분양계약 판별식("공급 계약서")에 걸려 부동산 매매계약서 서식으로 읽혔다
//  (고객S: 계약 12건이 '분양(공급)계약서'·매매대금 ⚠로, 지급자재 목록 12건은 종류 없음). 부동산 거래가 아니라 재화·용역의 공급 계약이다
//  (부가가치세법 §9 재화의 공급·§11 용역의 공급) — 계약 한 건(계약일·당사자·현장·금액 VAT 포함/별도)과 품목 한 줄씩(품명·수량·금액, 합계 검산)으로 읽는다.
//  양도 사건의 공사 계약서는 자본적지출 근거(소득세법 시행령 §163③)라 지급 증빙과 대조할 서류다.
// 서류 첫머리의 짧은 제목 줄이 공사·용역·자재공급 계약서인지 — 제목 문자열(띄어쓰기 없앤 것) 또는 ''(정규식 DOC_WORK_TITLE_RE_는 묶음 제목 표보다 앞에 둠)
function docWorkTitle_(text) {
  var ls = String(text || '').split('\n').slice(0, 25);
  for (var i = 0; i < ls.length; i++) {
    var s = ls[i].replace(/\s+/g, '');
    if (s.length < 5 || s.length > 34) continue;
    if (DOC_WORK_TITLE_RE_.test(s) && !/매매|분양|임대|전세|월세|증여|교환|부동산|아파트|주택|상가|오피스텔/.test(s)) return s;
  }
  return '';
}

// 품목 줄(품명·규격·수량·단가·금액) — 줄마다 마지막 금액이 그 줄 금액, 앞의 수가 수량(·단가). 수량×단가=금액이면 검산. 글자인식이 표를 열 덩어리로 흩으면
//  금액 열(합계 직전까지의 수 중 합이 합계와 맞는 연속 덩어리)만 찾는다 — 그래도 안 맞으면 줄을 비우고 합계만(지어내지 않음).
function docItemRows_(text) {
  var t = String(text || '').replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2');
  var tot = null, tm = /합\s*계\s*(?:금\s*액)?\s*[:：]?\s*[₩\\]?\s*(\d{1,3}(?:,\d{3})+|\d{1,3})(?![\d,])/.exec(t);
  if (tm) tot = Number(tm[1].replace(/,/g, ''));
  var body = tm ? t.slice(0, tm.index) : t, rows = [];
  body.split('\n').forEach(function (ln) {
    if (/합\s*계|소\s*계|단\s*위\s*[:：]|품\s*명|규\s*격|수\s*량|금\s*액|비\s*고/.test(ln) && !/\d{1,3},\d{3}/.test(ln)) return;
    var nums = [], m, re = /(?<![\d.,A-Za-z])(\d{1,3}(?:,\d{3})+|\d{1,7})(?![\d.,%])(?!\s*(?:SQ|sq|㎟|mm|C\b|P\b|EA|M\b))/g;
    while ((m = re.exec(ln))) nums.push({ v: Number(m[1].replace(/,/g, '')), at: m.index });
    var big = nums.filter(function (x) { return x.v >= 1000; });
    if (!big.length) return;
    var name = ln.slice(0, big[0].at).replace(/^[\s\d.)|\-]+/, '').replace(/[|]/g, ' ').replace(/\s+/g, ' ').replace(/(?:\s+\d[\d,]*)+$/, '').trim();
    if (!/[가-힣A-Za-z]/.test(name) && !rows.length) return;
    var amt = big[big.length - 1].v, rest = nums.filter(function (x) { return x.at < big[big.length - 1].at; }).map(function (x) { return x.v; });
    var row = { 품명: name.slice(0, 40), 수량: rest.length ? rest[0] : null, 단가: rest.length >= 2 ? rest[1] : null, 금액: amt };
    if (row.수량 && row.단가) row.곱 = row.수량 * row.단가 === amt;
    rows.push(row);
  });
  var r = { 품목: rows, 합계: tot, 검산: '', 경고: [] }, s = rows.reduce(function (a, x) { return a + x.금액; }, 0);
  if (tot && rows.length && s === tot) { r.검산 = '품목 ' + rows.length + '줄 합 ' + s.toLocaleString('ko-KR') + '원 = 합계 ✓'; return r; }
  if (tot && rows.length && Math.abs(s - tot) <= 10 && rows.length >= 5) { r.검산 = '품목 ' + rows.length + '줄 합 ' + s.toLocaleString('ko-KR') + '원 ≈ 합계 ' + tot.toLocaleString('ko-KR') + '원(' + Math.abs(s - tot) + '원 — 단가 끝수 버림)'; return r; }
  // 열 덩어리로 흩어진 표 — 합계 앞 수들 중 합이 합계인 연속 덩어리(금액 열)
  if (tot) {
    var all = (body.match(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d.,])/g) || []).map(function (x) { return Number(x.replace(/,/g, '')); });
    for (var len = Math.min(all.length, 80); len >= 1; len--) {
      for (var st = all.length - len; st >= 0; st--) {
        var seg = all.slice(st, st + len), ss = seg.reduce(function (a, v) { return a + v; }, 0);
        if (ss === tot && (len >= 2 || all.length === 1)) { r.품목 = seg.map(function (v) { return { 품명: '', 수량: null, 단가: null, 금액: v }; }); r.검산 = '금액 열 ' + len + '칸 합 ' + ss.toLocaleString('ko-KR') + '원 = 합계 ✓(글자인식이 표를 열로 흩어 품명은 짝짓지 않음)'; return r; }
      }
    }
    if (rows.length) r.경고.push('품목 ' + rows.length + '줄 합 ' + s.toLocaleString('ko-KR') + '원 ≠ 합계 ' + tot.toLocaleString('ko-KR') + '원 — 줄을 덜 읽었거나 서류의 합계가 다름(원문 확인)');
  }
  return r;
}

function docWorkContractParse_(text) {
  var t0 = String(text || ''), title = docWorkTitle_(t0);
  if (!title) return null;
  var t = t0.replace(/(\d),\s+(\d{3})(?!\d)/g, '$1,$2'), tn = t.replace(/[^\S\n]+/g, ' ');
  var kind = /시공|공사|도급|설치|용역|인테리어/.test(title) ? '공사·용역 계약서' : '물품·자재 공급계약서';
  var r = { 종류: kind, 제목: title, 계약일: '', 발주자: '', 수급자: '', 현장: '', 금액: null, 부가세: '', 공급가액: null, 계약기간: '', 상계약정: false, 붙임: '', 품목: [], 품목합계: null, 품목검산: '', 경고: [] }, m;
  var who = function (re) { var q = re.exec(tn); return q ? q[1].replace(/\s+/g, ' ').replace(/\s*(?:대\s*표|주\s*소|사\s*업\s*자|\(인\)).*$/, '').trim().slice(0, 30) : ''; };
  r.발주자 = who(/(?:발\s*주\s*자|발\s*주\s*처|도\s*급\s*인|구\s*매\s*자|매\s*수\s*자)\s*[:：]\s*([^\n]{2,40})/);
  r.수급자 = who(/(?:수\s*급\s*(?:시\s*공\s*)?(?:자|인|사)|공\s*급\s*자|시\s*공\s*자|납\s*품\s*자|수\s*탁\s*자)\s*[:：]\s*([^\n]{2,40})/);
  m = /(?:공\s*사\s*명|현\s*장\s*명|용\s*역\s*명|공\s*사\s*건\s*명|납\s*품\s*장\s*소|현\s*장)\s*[:：]\s*([^\n]{2,60})/.exec(tn); if (m) r.현장 = m[1].trim();
  m = /(?:공\s*사|계\s*약|용\s*역|공\s*급|도\s*급)\s*(?:금\s*액|대\s*금|가\s*액)\s*[:：]?[^\n\d]{0,40}?\(?\s*[₩\\]?\s*(\d{1,3}(?:,\d{3}){2,})\s*\)?\s*(?:원\s*)?(?:\(?\s*(VAT|V\.A\.T|부\s*가\s*세|부\s*가\s*가\s*치\s*세)\s*(포\s*함|별\s*도)?)?/i.exec(tn);
  if (m) { r.금액 = Number(m[1].replace(/,/g, '')); if (m[3]) r.부가세 = /포/.test(m[3]) ? '포함' : '별도'; else if (m[2]) r.부가세 = '포함'; }
  if (!r.부가세 && r.금액) { var vm = /(VAT|부\s*가\s*(?:가\s*치\s*)?세)\s*(포\s*함|별\s*도)/.exec(tn); if (vm) r.부가세 = /포/.test(vm[2]) ? '포함' : '별도'; }
  // 공급가액 = VAT 포함 금액 ÷ 1.1(나누어떨어질 때만 확정 — 아니면 세금계산서 공급가액으로 확인)
  if (r.금액 && r.부가세 === '포함') { if (r.금액 % 11 === 0) r.공급가액 = r.금액 / 11 * 10; else r.경고.push('VAT 포함 금액 ' + r.금액.toLocaleString('ko-KR') + '원이 1.1로 나누어떨어지지 않음 — 공급가액은 세금계산서로 확인'); }
  else if (r.금액 && r.부가세 === '별도') r.공급가액 = r.금액;
  m = /(?:계\s*약\s*|공\s*사\s*|공\s*급\s*|납\s*품\s*)?기\s*간\s*[:：]?\s*(20\d{2})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?\s*(?:부\s*터|~|∼|-)\s*(20\d{2})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})/.exec(tn);
  if (m) r.계약기간 = docYmd_(m[1], m[2], m[3]) + ' ~ ' + docYmd_(m[4], m[5], m[6]);
  // 계약일 — 서명 위 날짜(맨 끝 "2018 년 8 월 3 일"). 기간 줄의 날짜는 빼고, 날짜가 여럿이면 마지막(서명란)
  var ds = [], dre = /(20\d{2})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?/g;
  while ((m = dre.exec(tn))) { var ctx = tn.slice(Math.max(0, m.index - 12), m.index); if (/기\s*간|부\s*터|~|∼/.test(ctx) || /^\s*(?:부\s*터|~|∼|-\s*20)/.test(tn.slice(dre.lastIndex, dre.lastIndex + 5))) continue; ds.push(docYmd_(m[1], m[2], m[3])); }
  if (ds.length) r.계약일 = ds[ds.length - 1]; else r.경고.push('계약일을 읽지 못함 — 원문 확인');
  if (/지\s*급\s*(?:된|한)?\s*원?\s*부?\s*자\s*재\s*비?[^\n]{0,30}상\s*계|사급|상\s*계\s*하\s*기\s*로/.test(tn)) r.상계약정 = true; // 발주자가 자재를 대고 공사대금에서 상계(유상사급)
  m = /붙\s*임\s*[:：]?\s*([^\n]{2,30})/.exec(tn); if (m) r.붙임 = m[1].trim();
  if (!r.금액) r.경고.push('계약(공사)금액을 읽지 못함 — 원문 확인');
  // 견적·내역 품목이 함께 있는 공급계약(물품·자재 공급) — 품목 줄과 합계 검산
  var ih = t.search(/(?:^|\n)[^\n]{0,10}(?:품\s*명|품\s*목|견\s*적\s*(?:내\s*역|서)|산\s*출\s*내\s*역)[^\n]{0,40}(?:수\s*량|금\s*액|단\s*가)/), it = ih >= 0 ? docItemRows_(t.slice(ih)) : { 품목: [] }; // 품목 표 머리가 있을 때만(계약금액 줄을 품목으로 읽지 않게)
  if (it.품목.length >= 2) { r.품목 = it.품목.slice(0, 120); r.품목합계 = it.합계; r.품목검산 = it.검산; it.경고.forEach(function (w) { r.경고.push(w); }); }
  var won = function (v) { return v ? Number(v).toLocaleString('ko-KR') + '원' : ''; };
  var md = '### ' + kind + ' — ' + title + '\n\n' + docMdTable_([['계약일', r.계약일], ['계약기간', r.계약기간], ['발주자(구매자)', r.발주자], ['수급자(공급자)', r.수급자], ['현장·공사명', r.현장], ['계약금액', won(r.금액) + (r.부가세 ? '(VAT ' + r.부가세 + ')' : '')], ['공급가액', won(r.공급가액)], ['자재 상계 약정', r.상계약정 ? '있음 — 발주자가 지급한 원·부자재비를 공사대금에서 상계' : ''], ['붙임', r.붙임]])
    + (r.품목.length ? '\n\n품목 ' + r.품목.length + '줄' + (r.품목검산 ? ' — ' + r.품목검산 : '') : '') + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'workcontract', label: kind, result: r, md: md };
}

// 자재 공급 LIST·지급자재 목록·거래명세서(인수증) — 품목 한 줄씩 + 합계 검산. 거래명세서는 인도 수량 기록(금액 0원일 수 있음 — 대가는 계약 약정으로 정산)
function docMaterialListParse_(text) {
  var t = String(text || ''), head = t.slice(0, 300).replace(/\s+/g, '');
  var km = /(자재공급(?:LIST|목록|리스트)|지급자재(?:목록|LIST|명세)?|자재(?:LIST|목록|명세서)|공급자재(?:목록|LIST)|거래명세(?:서|표))/i.exec(head);
  if (!km) return null;
  // 은행 "정기예탁금 거래명세표"(통장 거래)는 아니다 — 거래명세서는 품목·수량 칸이 있고 계좌·예금주 칸이 없을 때만(고객A 신협 표지가 걸렸다)
  if (/거래명세/.test(km[1]) && (/예\s*금\s*주|예\s*탁\s*금/.test(t.slice(0, 600)) || !/품\s*(?:목|명)|수\s*량|규\s*격/.test(t))) return null;
  var kind = /거래명세/.test(km[1]) ? '거래명세서(인수증)' : '자재 공급 목록';
  var r = { 종류: kind, 현장: '', 발행일: '', 거래처: '', 품목: [], 합계: null, 검산: '', 경고: [] }, m;
  m = /(?:^|\n)\s*\d{1,2}\s*[.)]\s*([^\n]{2,40}(?:현장|공사)[^\n]{0,20})/.exec(t) /* [2026.10.29 땜질 심사] 한 사건 품목 낱말(케이블) 뺌 */ || /(?:현\s*장\s*명?|공\s*사\s*명)\s*[:：]\s*([^\n]{2,40})/.exec(t); if (m) r.현장 = m[1].replace(/\s+/g, ' ').trim();
  m = /(20\d{2})\s*[.년\-]\s*(\d{1,2})\s*[.월\-]\s*(\d{1,2})/.exec(t); if (m) r.발행일 = docYmd_(m[1], m[2], m[3]);
  m = /거\s*래\s*처\s*명?\s*[:：]?\s*([^\n]{2,30})/.exec(t) || /([^\n]{2,30}?)\s*귀\s*하/.exec(t); if (m) r.거래처 = m[1].replace(/\s*귀\s*하.*$/, '').replace(/\s+/g, ' ').trim();
  var it = docItemRows_(t.slice(km.index >= 0 ? 0 : 0));
  r.품목 = it.품목.slice(0, 120); r.합계 = it.합계; r.검산 = it.검산; it.경고.forEach(function (w) { r.경고.push(w); });
  if (!r.품목.length && !Number.isFinite(r.합계)) return null; // 표가 없으면 이 규칙 대상이 아님
  // 합계 0원 거래명세서(무상 인도 기록) — 줄의 수는 인도 수량이다(금액 아님)
  if (r.합계 === 0) { r.품목 = r.품목.map(function (x) { return { 품명: x.품명, 수량: x.금액, 단가: null, 금액: 0 }; }); r.경고 = []; r.검산 = '금액 0원 — 인도 수량 기록(대가는 계약 약정으로 정산)'; }
  var md = '### ' + kind + (r.현장 ? ' — ' + r.현장 : '') + '\n\n' + docMdTable_([['발행일', r.발행일], ['거래처', r.거래처], ['합계', Number.isFinite(r.합계) ? r.합계.toLocaleString('ko-KR') + '원' : ''], ['검산', r.검산]])
    + (r.품목.length ? '\n\n| 품명 | 수량 | 금액 |\n|---|---|---|\n' + r.품목.slice(0, 40).map(function (x) { return '| ' + (x.품명 || '').replace(/\|/g, '/') + ' | ' + (x.수량 == null ? '' : x.수량.toLocaleString('ko-KR')) + ' | ' + x.금액.toLocaleString('ko-KR') + ' |'; }).join('\n') : '') + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'matlist', label: kind, result: r, md: md };
}

// [2026.10.18 정밀분석 국외자산] 출입국사실증명(출입국관리법 시행규칙 별지 제138호서식) · 외국국적동포 국내거소신고증·외국인등록증 — 토큰 0, ES5
//  국외자산 양도소득은 "양도일까지 계속 5년 이상 국내에 주소 또는 거소를 둔 거주자"만 과세(소득세법 §118의2) — 그 판단 재료.
//  출입국사실증명 표는 「출국 | 입국」이 한 줄씩이라 글자인식은 날짜를 시간 순서대로 내놓는다. 첫 칸이 (Not Available)이면 조회 시작 전부터 국외에 있다가 들어온 것(그 앞은 이 서류로 확인 안 됨).
//  날짜가 시간 순서가 아니면(칸이 흩어짐) 체류 기간을 계산하지 않고 ⚠로 남긴다(지어내지 않음). 국내 거소 기간은 입국 다음 날부터 출국하는 날까지(시행령 §4①).
function docImmigrationParse_(text) {
  var t = String(text || ''), head = t.slice(0, 600).replace(/\s+/g, '');
  var ymd = function (y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); };
  // [2026.10.22 꿰맞추기 점검 묶음4·5] 날짜 모양 — 점(2018.08.20)만 보던 것을 기관 발급 서식의 공통 모양 전부로: 2018-08-20·2018/08/20·2018년 8월 20일(점·빗금·붙임표·년월일)
  var DRE = '((?:19|20)\\d{2})\\s*(?:[.\\-\\/]|년)\\s*(\\d{1,2})\\s*(?:[.\\-\\/]|월)\\s*(\\d{1,2})\\s*(?:일|\\.)?';
  var dates = function (s) { var out = [], m, re = new RegExp(DRE, 'g'); while ((m = re.exec(s))) if (Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31) out.push(ymd(m[1], m[2], m[3])); return out; };
  var r = null, type = '';
  if (/출입국에관한사실증명|출입국사실증명|CERTIFICATEOFENTRY&?(AND)?DEPARTURE/i.test(head) && /출\s*국|Departure/i.test(t) && /입\s*국|Entry/i.test(t)) {
    type = 'entryexit';
    r = { 종류: '출입국사실증명', 성명: '', 생년월일: '', 조회시작: '', 조회끝: '', 기록: [], 국외체류: [], 첫기록: null, 지금: '', 판독: false, 경고: [], 참고: [] };
    var en = /성\s*명\s*\(\s*Full\s*name\s*\)\s*[:：]?\s*([A-Z][A-Z ]{2,40}[A-Z])/i.exec(t) || /성\s*명\s*\(\s*Full\s*name\s*\)\s*[:：]?\s*([가-힣]{2,5})(?![가-힣])/i.exec(t);
    // [2026.10.22 시험가동 가상양도1] 한글만 있는 출입국사실증명(「성명 / 문지원」「생년월일 / 1968.05.14」 — 영문 괄호·빗금 없음)도 성명·생년월일을 읽는다
    if (!en) en = /성\s*명\s*[:：]?\s*([가-힣]{2,5})(?![가-힣])/.exec(t);
    if (en) r.성명 = en[1].replace(/\s+/g, ' ').trim();
    var bm = new RegExp('\\/\\s*' + DRE).exec(t) || new RegExp('생\\s*년\\s*월\\s*일(?:\\s*\\(\\s*Date\\s*of\\s*Birth\\s*\\))?\\s*[:：]?\\s*' + DRE, 'i').exec(t); if (bm) r.생년월일 = ymd(bm[1], bm[2], bm[3]);
    var hi = t.search(/출\s*국\s*\(\s*Departure|입\s*국\s*\(\s*Entry/i), ei = t.search(/이\s*하\s*빈\s*칸|\(\s*The\s*End\s*\)/i), pi = t.search(/조\s*회\s*기\s*간|Reference\s*Period/i);
    // 조회 기간 — 표 끝(이하빈칸) 뒤 「조회 기간」 앞뒤의 날짜 두 개
    //  [2026.10.22 시험가동 가상양도1] 조회 기간이 표 앞(머리)에 있는 서식은 칸 이름 바로 뒤 날짜 두 개를 먼저 — 앞쪽 60자에 생년월일이 걸려 조회 시작으로 잘못 읽히지 않게
    var pAfter = pi >= 0 ? dates(t.slice(pi, pi + 80)) : [];
    var pz = ei >= 0 && pi > ei ? dates(t.slice(ei, pi + 40)) : pAfter.length >= 2 ? pAfter : pi >= 0 ? dates(t.slice(Math.max(0, pi - 60), pi + 80)) : [];
    if (pz.length >= 2) { var pv = pz.slice(0, 2).sort(); r.조회시작 = pv[0]; r.조회끝 = pv[1]; } else r.경고.push('조회 기간을 읽지 못함 — 원문 확인');
    // [2026.10.22 시험가동 가상양도1] 한글만 있는 표(머리 「구분 / 출입국일자 / 출입국항 / 행선지」, 행 「출국 · 2018.08.20 · 인천공항 · 미국」) — 구분이 줄마다 적혀 있어
    //  줄 전체(또는 줄 첫머리)가 출국·입국인 줄과 바로 뒤(같은 줄·다음 줄) 날짜를 짝짓는다. 표 끝 표시(이하빈칸)가 없으면 「위 사실을 증명」 또는 문서 끝까지
    //  [2026.10.22 꿰맞추기 점검 묶음4·5] 영문 병기 서식도 줄마다 구분(출국·입국·Departure·Entry·Exit·Arrival)이 적혀 있으면 그 낱말로 정한다 — 예전엔 영문 병기 서식은
    //   날짜를 나온 순서대로 짝(출국)·홀(입국)로만 붙여, 칸이 하나 빠지거나 한 줄에 구분이 적힌 서식이면 출국·입국이 통째로 뒤바뀌었다.
    //   일반 규칙: 한 줄에 구분 낱말이 하나만(출국 또는 입국 — 머리 줄처럼 둘 다 있으면 머리) 있고 그 줄이나 다음 줄 첫머리에 날짜가 있으면 그 행. 구분 낱말 행이 표의 날짜를 모두 덮을 때만 쓰고,
    //   아니면 예전처럼 순서로(그때는 번갈아 나오는지·시간 순서인지 검사해 안 맞으면 ⚠)
    var DEP = /출\s*국|Departure|\bExit\b/i, ENT = /(?<!출\s*)입\s*국|\bEntry\b|Arrival/i;
    var rowsOf = function (s, stopAtEnd) {
      var ls = String(s).split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean), out = [];
      for (var q = 0; q < ls.length; q++) {
        if (stopAtEnd && /이\s*하\s*빈\s*칸|위\s*(?:의\s*)?사\s*실\s*을\s*증\s*명|\(\s*The\s*End\s*\)/i.test(ls[q])) break;
        var d0 = DEP.test(ls[q]), e0 = ENT.test(ls[q]);
        if (d0 === e0) continue; // 구분 낱말이 없거나 둘 다(머리 줄)
        var kd = dates(ls[q]); if (!kd.length && q + 1 < ls.length && new RegExp('^' + DRE).test(ls[q + 1])) kd = dates(ls[q + 1]);
        if (kd.length) out.push({ 구분: d0 ? '출국' : '입국', 날짜: kd[0] });
      }
      return out;
    };
    var kr = null;
    if (hi < 0) { kr = rowsOf(t, true); if (!kr.length) kr = null; }
    else {
      var segL = t.slice(hi, ei > hi ? ei : pi > hi ? pi : t.length), lr = rowsOf(segL, false), nAll = dates(segL).length;
      if (lr.length && lr.length === nAll) kr = lr; // 구분 낱말이 모든 날짜에 붙어 있을 때만
    }
    if (hi < 0 && !kr) r.경고.push('출국·입국 표를 찾지 못함 — 원문 확인');
    else {
      var tok = [], ok;
      if (kr) {
        // 구분이 적힌 행 — 첫 행이 입국이면 그 앞 출국은 조회 시작 전(기록 없음). 출국·입국이 번갈아 나와야 기간을 계산한다
        if (kr[0].구분 === '입국') tok.push(null);
        ok = true;
        kr.forEach(function (x) { if ((tok.length % 2 === 0) !== (x.구분 === '출국')) ok = false; tok.push(x.날짜); });
      } else {
        var seg = t.slice(hi, ei > hi ? ei : pi > hi ? pi : t.length), m2, re2 = new RegExp('\\(\\s*Not\\s*Available\\s*\\)|' + DRE, 'gi');
        while ((m2 = re2.exec(seg))) tok.push(m2[1] ? ymd(m2[1], m2[2], m2[3]) : null);
        ok = tok.length > 0 && ei > hi;
        if (tok.length) r.참고.push('출국·입국 구분 낱말이 행마다 붙어 있지 않아 표의 칸 순서(출국 | 입국)대로 짝지음');
      }
      for (var k = 1; k < tok.length; k++) if (tok[k] && tok[k - 1] && tok[k] < tok[k - 1]) ok = false;
      tok.forEach(function (v, i) { if (v === null && i !== 0 && i !== tok.length - 1) ok = false; });
      if (r.조회시작 && tok.some(function (v) { return v && (v < r.조회시작 || v > r.조회끝); })) ok = false;
      r.기록 = kr ? (tok[0] === null ? [{ 구분: '출국', 날짜: null }] : []).concat(kr.map(function (x) { return { 구분: x.구분, 날짜: x.날짜 }; })) // 한글 표는 적힌 구분 그대로
        : tok.map(function (v, i) { return { 구분: i % 2 === 0 ? '출국' : '입국', 날짜: v }; });
      r.판독 = ok;
      if (!tok.length) r.경고.push('출입국 기록 날짜를 읽지 못함 — 원문 확인');
      else if (!ok) r.경고.push('출입국 날짜가 시간 순서가 아니거나 표 끝을 찾지 못함(글자인식이 칸을 흩었을 수 있음) — 체류 기간을 계산하지 않음, 원문 확인');
      else {
        for (var j = 0; j < tok.length; j += 2) {
          var dep = tok[j], ent = j + 1 < tok.length ? tok[j + 1] : null;
          if (!dep && j === 0) continue; // 조회 시작 전 출국(이 서류에 기록 없음)
          r.국외체류.push({ 출국: dep, 입국: ent, 일수: dep && ent ? Math.round((new Date(ent) - new Date(dep)) / 86400000) : null });
        }
        r.첫기록 = tok[0] === null ? { 구분: '입국', 날짜: tok[1] || '', 앞기록없음: true } : { 구분: '출국', 날짜: tok[0], 앞기록없음: false };
        r.지금 = tok.length % 2 === 0 ? '국내(마지막 기록 입국 ' + (tok[tok.length - 1] || '') + ')' : '국외(마지막 기록 출국 ' + (tok[tok.length - 1] || '') + ')';
      }
    }
  } else if (/국내거소신고증|OVERSEASKOREANRESIDENTCARD|외국인등록증|RESIDENCECARD/i.test(t.slice(0, 150).replace(/\s+/g, '')) && /체류\s*자격|\d{6}\s*-\s*\d{7}/.test(t)) { // 제목이 머리에 있을 때만(계약서의 「주민등록증/외국인등록증」 같은 낱말이 아니라)
    type = 'residencecard';
    r = { 종류: /거소/.test(head) ? '외국국적동포 국내거소신고증' : '외국인등록증', 성명: '', 한글성명: '', 등록번호: '', 체류자격: '', 국적: '', 거소신고일: '', 거소: '', 경고: [], 참고: [] };
    var kn = /([A-Z][A-Z ]{3,40}[A-Z])\s*\(\s*([가-힣]{2,5})\s*\)/.exec(t) || /성\s*명\s*([A-Z][\s\S]{2,60}?)\(\s*([가-힣]{2,5})\s*\)/.exec(t);
    if (kn) { r.성명 = kn[1].replace(/\bName\b/gi, ' ').replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); r.한글성명 = kn[2]; }
    var rn = /(?:거소\s*신고\s*번호|외국인\s*등록\s*번호|등록\s*번호)\s*[:：]?\s*(\d{6}\s*-\s*\d{7})/.exec(t); if (rn) r.등록번호 = rn[1].replace(/\s+/g, '');
    var sq = /체류\s*자격\s*[:：]?\s*([가-힣A-Za-z]+\s*\(\s*[A-Z]-?\d{1,2}\s*\))/.exec(t); if (sq) r.체류자격 = sq[1].replace(/\s+/g, '');
    var cn = /국가\s*\/?\s*지역\s*[:：]?\s*([A-Z][A-Z .]{2,40}[A-Z])/.exec(t); if (cn) r.국적 = cn[1].trim();
    // [2026.10.22 꿰맞추기 점검 묶음4·5] 신고일·거소 — 칸 이름 다음 줄에만 값이 오던 배치("국내거소\n주소")에 맞춘 것을, 같은 줄(콜론·빈칸 뒤)·다음 줄·영문 병기 칸 이름(Residence·Date of Report)
    //  모두로. 날짜 모양도 점·붙임표·빗금·년월일. 일반 규칙: 칸 이름 바로 뒤(같은 줄 또는 다음 줄)의 값
    var sd = new RegExp('(?:신\\s*고\\s*일|Date\\s*of\\s*(?:Report|Registration))\\s*(?:\\([^)]{0,30}\\))?\\s*[:：]?\\s*\\n?\\s*' + DRE, 'i').exec(t); if (sd) r.거소신고일 = ymd(sd[1], sd[2], sd[3]);
    var ad = /(?:국내\s*거소|거\s*소\s*지|체\s*류\s*지|Residence(?:\s*in\s*Korea)?|Address)\s*(?:\([^)]{0,30}\))?\s*[:：]?\s*\n?\s*((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[^\n]{5,80})/i.exec(t); if (ad) r.거소 = ad[1].replace(/\s+/g, ' ').trim();
    if (!r.거소신고일) r.경고.push('국내거소 신고일을 읽지 못함 — 원문 확인');
    if (/PASSPORT/i.test(t)) r.참고.push('같은 파일에 여권 사본이 함께 있음');
  }
  if (!r) return null;
  var md = ['### ' + r.종류, '| 항목 | 내용 |', '|---|---|'];
  var row = function (k, v) { if (v) md.push('| ' + k + ' | ' + String(v).replace(/\|/g, '/') + ' |'); };
  if (type === 'entryexit') {
    row('성명', r.성명); row('생년월일', r.생년월일); row('조회 기간', r.조회시작 && (r.조회시작 + ' ~ ' + r.조회끝));
    if (r.첫기록) row('첫 기록', r.첫기록.구분 + ' ' + r.첫기록.날짜 + (r.첫기록.앞기록없음 ? ' (그 앞 출국 기록 없음 — 조회 시작 전부터 국외, 그 앞은 이 서류로 확인 안 됨)' : ''));
    row('지금', r.지금);
    row('국외 체류', r.국외체류.map(function (x) { return (x.출국 || '?') + '~' + (x.입국 || '(입국 기록 없음)') + (x.일수 != null ? '(' + x.일수 + '일)' : ''); }).join(', '));
  } else { row('성명', r.성명 + (r.한글성명 ? '(' + r.한글성명 + ')' : '')); row('국적', r.국적); row('체류자격', r.체류자격); row('국내거소 신고일', r.거소신고일); row('국내거소', r.거소); }
  if (r.참고.length) md.push('\n참고: ' + r.참고.join(' / '));
  if (r.경고.length) md.push('\n⚠ ' + r.경고.join(' / '));
  md.push('\n_국외자산 양도소득은 양도일까지 계속 5년 이상 국내에 주소·거소를 둔 거주자만 과세합니다(소득세법 §118의2). 이 서류는 그 판단 재료이며 판정하지 않습니다._');
  return { type: type, label: r.종류, result: r, md: md.join('\n') };
}

function docParseText_(text) {
  // [2026.10.17 묶음11] 준비서류·구비서류 안내(서류 이름 목록, 금액 없음) — 목록 속 "가족관계증명서·인감증명서" 낱말로 그 서류로 잘못 읽었다
  //  (고객G: 법무사가 보낸 "증여등기관련 준비서류" 사진이 법무사 정산서 → 가족관계증명서로). 서류가 아니라 안내라 정리하지 않는다.
  if (docIsChecklist_(text)) return { type: '', label: '', result: null, md: '자동 정리 대상이 아닙니다 — 준비서류(구비서류) 안내 목록입니다(증빙 아님).' };
  // [2026.10.18 정밀분석 12 블라인드] 질의회신·예규·판례·법령 원문(내용으로 앎) — 사전답변 '사실관계'의 날짜·금액이 다른 서류 규칙에 걸려 칸 후보로 새지 않게 정리하지 않는다
  var refK = docIsReferenceText_(text); if (refK) return { type: '', label: '', result: null, ref: refK, md: '자동 정리 대상이 아닙니다 — 참고자료(' + refK + '): 사건 증빙이 아니라 판단 참고용입니다.' };
  // [2026.10.17 묶음10 국외 원문] 영문 국외부동산 서류(정산서·증서·미국 세금 납부확인서·감정평가서) — 한글 서식 규칙에 걸리기 전에(영문 제목이 있을 때만)
  var ovp = docOverseasParse_(text); if (ovp) return ovp;
  // [2026.10.18 정밀분석 국외자산] 출입국사실증명·외국국적동포 국내거소신고증(외국인등록증) — 국외자산 5년 거주(§118의2)·거주자 판정 근거. 규칙이 없어 "종류 미정"·"신분증(무관)"으로 버려졌다
  var imm = docImmigrationParse_(text); if (imm) return imm;
  // [2026.10.17 2차 새 서류] 차용증·재산조회 회보서·임대차계약 신고이력 확인서·토지등 수용사실 확인서 — 서류 머리 제목으로만(회보서 "건축물 정보"가 건축물대장으로, 신고이력의 "민간임대주택"이 임대사업자 등록증으로 오인되기 전에)
  var ndk = docNewKindsParse_(text); if (ndk) return ndk;
  // [2026.10.18 3차 수정 N] 상속 협의분할 지분표(소유권 변동 현황)·상속인 사이 관리·정산 약정서 — 규칙이 없어 "종류 미정"으로 버려져 상속인 명단·지분을 못 썼다(고객A)
  var ocp = docOwnChangeParse_(text); if (ocp) return ocp;
  var hap = docHeirAgreeParse_(text); if (hap) return hap;
  // [2026.10.18 정밀분석 원인8] 은행 창구 송금의뢰 확인증·무통장 입금증 — 지점 이름("경희의료원지점")·"영수증, 계산서 겸용" 글자 때문에 병원·영수증으로 오인되기 전에(서식 제목이 있을 때만)
  var rmt = docRemitConfirmParse_(text); if (rmt) return rmt;
  var fst = docFinStmtParse_(text); if (fst) return fst; // [2026.10.18 원인8] 사업용 재무상태표 — 차입금·보증금·예수금 줄(상속 채무 후보)
  var inst = docInstallmentParse_(text); if (inst) return inst; // [2026.10.18 정밀분석 14] 분양대금 납부확인서 — 대금 회차표
  // [2026.10.10] 첫머리에 계약서·신고필증·확인설명서·확정일자 제목이 있으면 거래 서류 — 본문에 "토지대장·등기사항증명서" 같은
  // 첨부서류 이름이 들어 있어도 대장·등기부로 오인하지 않게 맨 먼저 본다(제목이 없으면 아래 기존 순서대로)
  // [2026.10.18 정밀분석 원인13] 공사·용역·자재공급 계약서와 자재 목록·거래명세서 — "자재공급 계약서"가 아래 매매·분양 판별에 걸리기 전에(제목 줄로만)
  var wcp = docWorkContractParse_(text); if (wcp) return wcp;
  var mlp = docMaterialListParse_(text); if (mlp) return mlp;
  if (docDealStrong_(text)) { var deal0 = docDealParseText_(text); if (deal0) return deal0; }
  // [2026.10.15] 감정평가서 — 본문의 "집합건축물대장·등기사항전부증명서" 출처 낱말 때문에 대장으로 잘못 분류되던 것(실사건: 증여 아파트 감정평가서)
  var apr = docAppraisalParse_(text); if (apr) return apr;
  // [2026.10.17 묶음12] 세목별 이미 낸 신고서(양도·증여·상속) — 본문의 "부동산·채무·잔액" 낱말로 다른 서류로 오인되기 전에(서식 제목이 있을 때만)
  var frp = docParseFiledReturn_(text); if (frp) return { type: 'filedret', label: frp.종류, result: frp, md: docFiledReturnToMarkdown_(frp) };
  // [2026.10.17 불복 경로] 납세고지서·불복 서면·문답서·진술서·입금표 — 본문의 계약·금액·잔액 낱말로 계약서·납부서·통장으로 오인되기 전에(서식 제목이 있을 때만)
  var tnp = docTaxNoticeParse_(text); if (tnp) return tnp;
  var apd = docAppealDocParse_(text); if (apd) return apd;
  var itv = docInterviewParse_(text); if (itv) return itv;
  var dsl = docDepositSlipParse_(text); if (dsl) return dsl;
  var rcn = docReconParse_(text); if (rcn) return rcn;
  var ldt0 = ldDetect_(text); // 건축물대장·토지대장은 등기부(표제부 낱말)로 오인되기 전에 먼저
  if (ldt0) { var lr0 = ldt0 === 'bldledger' ? ldParseBuilding_(text) : ldParseLand_(text); return { type: ldt0, label: lr0.종류, result: lr0, md: ldToMarkdown_(ldt0, lr0) }; }
  var reg = registryParse(text);
  if (reg.isRegistry) return { type: 'registry', label: '등기부', result: reg, md: registryToMarkdown_(reg, '') };
  // 상속 증빙(상속인 조회결과·사망 서류·보험증권·자동차등록증·부채증명원) — 조회결과의 "잔액"·보험 지급내역의 "소득세" 낱말 때문에
  // 잔고증명·원천징수영수증으로 오인되기 전에 먼저 본다
  // [2026.10.17] 병원·요양 서류(진료비 계산서·영수증, 진료내역서, 진료비 납입 확인서, 장기요양급여비 납부확인서) — 카드전표·현금영수증·세금계산서·사망진단서로 오인되기 전에
  //  (고객B 응급실 계산서가 같은 묶음의 세금계산서 330,000원으로, 고객A 진료내역서가 "사망진단서 10,000원" 줄 때문에 사망진단서로, 라온힐 계산서가 카드전표로 정리됐다). 장례 명세서 묶음은 제외
  var mdb = /장\s*례/.test(String(text || '').replace(/\s+/g, ' ').slice(0, 300)) ? null : tcMedBillParse_(text);
  if (mdb) return { type: 'medbill', label: mdb.종류, result: mdb, md: docMedBillMd_(mdb) };
  var cfp = docCremationFeeParse_(text); if (cfp) return cfp; // [2026.10.17] 화장장 사용료 영수증 — "봉안당" 칸 이름 때문에 봉안시설 계약서로 오인되기 전에
  var iht = ihDetect_(text);
  if (iht) { var ihr = ihParse_(iht, text); return { type: iht, label: ihr.종류, result: ihr, md: ihToMarkdown_(iht, ihr) }; }
  // 자경농지 감면 증빙(소득금액증명원·농업경영체 등록확인서·농지대장·자경 확인서) — 조특령 §66⑭ 연도별 제외 판정 포함
  var fp = farmDocParse_(text);
  if (fp) return fp;
  // 원천징수영수증·지급명세서 — 사업자등록번호·접수 같은 낱말이 있어 다른 서류로 오인되기 전에 먼저 본다
  var whs = whParseAll_(text);
  if (whs.length) return { type: 'withholding', label: whs.map(function (w) { return w.종류; }).join('·'), result: whs, md: whs.map(whToMarkdown_).join('\n\n---\n\n') };
  // [2026.10.14] 증여계약서·은행 거래내역 출력물(입금증) — 증여 사건 처리용(아래 판별보다 먼저: 계약서 본문의 '계좌'·'잔액' 낱말로 오인되지 않게)
  var gcp = docGiftContractParse_(text); if (gcp) return gcp;
  // [2026.10.14] 상속 사건 서류 — 상속재산분할협의서·장례비용 내역(지출표)·실거래가(매매사례) 출력물·봉안(안치단) 사용계약서
  var idp = docInhDivisionParse_(text); if (idp) return idp;
  var fsp = docFuneralStatementParse_(text); if (fsp) return fsp; // [2026.10.17] 유족 장례비 명세서 — 영수증·봉안 계약서로 오분류되기 전에
  var flp = docFuneralListParse_(text); if (flp) return flp;
  var rpp = docRealPriceParse_(text); if (rpp) return rpp;
  var bscp = docBldStdCalcParse_(text); if (bscp) return bscp; // [2026.10.16 1:1 고객X]
  var ofp = docOfficetelStdParse_(text); if (ofp) return ofp;
  var ncp = docNicheContractParse_(text); if (ncp) return ncp;
  var icp = docInterestCalcParse_(text); if (icp) return icp; // [2026.10.17] 예금 해약 이자계산서
  var bsp = docBankSlipParse_(text); if (bsp) return bsp;
  // [2026.10.17 임대보증금] 부가세 부동산임대공급가액명세서·임대차 현황표(계약서 없이 표만 있는 파일) — 임대보증금 검산표(고객A "임대명세서 2025.pdf": 종류 없음이던 것)
  if (/부\s*동\s*산\s*임\s*대\s*공\s*급\s*가\s*액\s*명\s*세\s*서/.test(String(text || '').slice(0, 300)) || (/임\s*대\s*차?\s*(?:계\s*약\s*)?현\s*황/.test(String(text || '').slice(0, 200)) && !/계\s*약\s*서/.test(String(text || '')))) {
    var llr = lsParseLeaseList_(text); if (llr) return { type: 'leaselist', label: llr.종류, result: llr, md: docDealMd_('leaselist', llr) };
  }
  var type = docDetectType_(text), r = null;
  // [2026.10.10] 매매계약서·신고필증·중개대상물 확인설명서·임대차계약서·임대차 신고서·확정일자 — 한 파일에 여러 서류가 묶여 있으면 나눠 정리하고 서로 대조
  if (!/^(resident|family|rent)$/.test(type)) { var deal = docDealParseText_(text); if (deal) return deal; }
  if (type === 'family') r = docParseFamily_(text);
  else if (type === 'payment') r = docParsePayment_(text);
  else if (type === 'receipt') r = docParseReceipt_(text);
  else if (type === 'bizreg') r = docParseBizReg_(text);
  else if (type === 'resident') r = jmParse_(text);
  else if (type === 'rent') r = rentParse_(text);
  else if (type === 'bldledger') r = ldParseBuilding_(text);
  else if (type === 'landledger') r = ldParseLand_(text);
  else if (type === 'balance') r = balParse_(text);
  else if (type === 'pubprice') r = ppParse_(text);
  else if (type === 'acqtax') r = acqParse_(text);
  else if (type === 'lawyerfee') r = lawParse_(text);
  else if (type === 'cashreceipt' || type === 'cardreceipt' || type === 'taxinvoice' || type === 'funeralbill') r = rcParse_(text);
  // [2026.10.17] 장례 결제 서류 — 한 파일에 결제가 여럿이면 결제마다(구간), 하나면 깨진 합계 칸만 바로잡는다("합계: 3,074, 00024" → 거래금액 3,074,000)
  // [2026.10.18 3차 수정 M] 장례식장 결제내역서(총괄·개별)·판매(반품)내역서는 한 장 판정(docFuneralPayStmt_)으로 끝 — 결제 구간 쪼개기·카드영수증 검산을 하지 않는다
  var fpay = type === 'funeralbill' && r ? docFuneralPayStmt_(text, r) : false;
  if (type === 'funeralbill' && r && !fpay) {
    var fseg = docFuneralSegments_(text);
    if (fseg.length >= 2) {
      r.구간 = fseg; r.묶음 = true; r.합계 = fseg.reduce(function (a, q) { return a + q.금액; }, 0);
      // [2026.10.18 3차 묶음] 묶음의 합계는 결제 여러 건의 합 — 한 장짜리 "공급가액+부가세=합계" 검산 ⚠는 맞지 않는다(결제마다 금액은 구간 안에서 두 번 찍힘·합으로 확인)
      r.경고 = (r.경고 || []).filter(function (w) { return !/공급가액\+부가세=합계 검산을 못 함/.test(w); }); r.검산 = null; r.묶음합계 = fseg.length;
      r.참고 = (r.참고 || []).concat(['한 파일에 결제 ' + fseg.length + '건 — ' + fseg.map(function (q) { return (q.상호 || q.분류) + ' ' + q.금액.toLocaleString('ko-KR') + '원(' + q.분류 + ')'; }).join(' · ')]);
    } else if (fseg.length === 1 && fseg[0].금액 !== r.합계 && (!r.합계 || (!r.검산 && fseg[0].금액 > r.합계 && String(fseg[0].금액).indexOf(String(r.합계)) === 0))) {
      r.경고.push('합계 칸 글자가 깨져 거래·승인금액 ' + fseg[0].금액.toLocaleString('ko-KR') + '원으로 읽음' + (r.합계 ? '(합계 칸: ' + r.합계.toLocaleString('ko-KR') + ')' : ''));
      r.합계 = fseg[0].금액;
    }
    if (!r.묶음) docFuneralBillDetail_(text, r);
  }
  // [2026.10.18 3차 수정 M] 다른 규칙이 하나도 못 잡은 서류만 — 합의서(손해배상·화해)·간이영수증(공급자 영수증 서식). 예전엔 "종류 미정"으로 버려져
  //  대출 사용처 판단 재료(고객A: 합의금 공동 310,000,000·고객A 관계인1 단독 60,000,000, 철거·수리 간이영수증)가 어디에도 안 갔다
  if (!r) { var ssp = docSettlementParse_(text) || docSimpleReceiptParse_(text) || docNewKinds2Parse_(text); if (ssp) return ssp; } // [2026.10.18 1번 세션] 등기완료통지서·수입인지·견적서·위임장·금융협회 조회 결과
  if (!r) {
    var why = reg.사유 ? reg.사유 : (String(text || '').replace(/\s/g, '').length < 30 ? '읽을 글자가 없음(사진·스캔 품질 확인)' : '자동 정리하는 서류 종류가 아님');
    return { type: '', label: '', result: null, md: '자동 정리 대상이 아닙니다 — ' + why + '. (정리 가능: 등기부, 가족관계증명서, 주민등록 등본·초본, 사업자등록증, 임대사업자 등록증, 홈택스 신고서 접수증, 국세 납부서, 잔고·잔액증명서, 공시가격, 취득세 납부확인서, 법무사 영수증·정산서, 카드·현금영수증·세금계산서, 원천징수영수증·지급명세서, 건축물대장·토지대장·임야대장, 매매계약서·신고필증·중개대상물 확인설명서, 임대차계약서·확정일자, 소득금액증명원·농업경영체 등록확인서·농지대장, 상속인 금융거래조회 결과·사망진단서·보험증권·자동차등록증·부채증명원, 통장 거래내역 엑셀·CSV)' };
  }
  // 한 PDF에 국세청 사업자등록증과 시·군·구 임대사업자 등록증이 함께 묶인 경우 — 둘 다 정리
  if (type === 'bizreg' && /임대\s*사업자\s*등록증|민간\s*임대\s*주택/.test(text)) {
    var r2 = rentParse_(text);
    if (r2.주택.length) return { type: 'bizreg', label: r.종류 + '+임대사업자 등록증', result: { 사업자: r, 임대: r2 }, md: docToMarkdown_('bizreg', r) + '\n\n---\n\n' + docToMarkdown_('rent', r2) };
  }
  return { type: type, label: r.종류, result: r, md: docToMarkdown_(type, r) };
}

// =========================================================
// [2026.10.18 1번 세션 — 최대 수집] 규칙이 없던 서류 5가지 — 두 개 이상 사건에 나오고 서식 제목이 일정한 것만(한 사건에만 있는 서류는 사실 목록의 공통 뽑기로 충분).
//  다른 규칙이 하나도 못 잡은 서류에서만 본다("종류 미정" 자리 — 기존 서류 판정은 바뀌지 않음). 서류 머리(앞 300자) 제목으로만 정한다.
//  등기필정보 및 등기완료통지서(고객B·고객O·고객W·고객AU·고객BD·고객BG), 정부수입인지(고객J·고객Q·고객W·고객AU),
//  견적서·법무사 비용 계산서(고객Q·고객G·고객A), 위임장(고객A·고객S), 금융협회·중앙회 조회 결과(고객A·고객BE).
//  칸은 서식에 있는 대로 넓게 받고, 못 읽은 칸은 비워 둔다(지어내지 않음).
// =========================================================
function docNk2Won_(n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : ''; }

function docNk2Head_(text) { return String(text || '').slice(0, 300).replace(/\s+/g, ''); }

function docNewKinds2Parse_(text) {
  return docRegDoneParse_(text) || docStampParse_(text) || docEstimateParse_(text) || docPoaParse_(text) || docFinAssocParse_(text)
    || docMarriageParse_(text) || docRegFeeSlipParse_(text) || docAmendReturnParse_(text);
}

// [2026.12.30 개선#S-0214] 종류는 아는데 값을 못 뽑던 서식 셋 — 읽어 둔 글 1,250장을 무작위로 돌려 두 장 이상 나온 정해진 서식만 더함.
//  못 읽은 칸은 비우고, 어느 칸인지 가릴 수 없는 숫자는 넣지 않고 경고로 남긴다.
// 혼인관계증명서 — 본인·배우자·혼인(이혼) 신고일(혼인합가 5·10년, 배우자공제·배우자 증여 관계 확인 재료)
function docMarriageParse_(text) {
  var f = String(text || '').replace(/\s+/g, ' '), m;
  if (!(/혼인관계증명서/.test(docNk2Head_(text)) || /위\s*혼\s*인\s*관\s*계\s*증\s*명\s*서/.test(f)) || !/등\s*록\s*기\s*준\s*지/.test(f) || !/본\s*인/.test(f)) return null;
  var D = '((?:19|20)\\d{2}\\s*년\\s*\\d{1,2}\\s*월\\s*\\d{1,2}\\s*일)', R = '(\\d{6}\\s*-\\s*[\\d*]{7})';
  var r = { 종류: '혼인관계증명서', 본인: '', 본인주민번호: '', 배우자: '', 배우자주민번호: '', 혼인신고일: '', 이혼신고일: '', 기록: [], 발급일: '', 경고: [] };
  var i0 = f.search(/구\s*분/), cut = f.search(/상\s*세\s*내\s*용/), top = f.slice(i0 < 0 ? 0 : i0, cut < 0 ? undefined : cut), low = cut < 0 ? '' : f.slice(cut).split(/위\s*혼\s*인\s*관\s*계/)[0];
  var who = function (lab) { var q = new RegExp(lab + '\\s+([가-힣]{2,5})[^\\d]{0,14}' + D + '\\s*' + R).exec(top); return q ? { n: q[1], id: q[3].replace(/\s+/g, '') } : null; };
  var me = who('본\\s*인'), sp = who('배\\s*우\\s*자');
  if (me) { r.본인 = me.n; r.본인주민번호 = me.id; }
  if (sp) { r.배우자 = sp.n; r.배우자주민번호 = sp.id; }
  var re = new RegExp('(혼인|이혼)(?:\\s*\\[\\s*신\\s*고\\s*일\\s*\\]\\s*' + D + '|\\s+' + D + '\\s*신\\s*고)', 'g');
  while ((m = re.exec(low))) { var nx = low.slice(m.index + m[0].length).split(/\s(?:혼인|이혼)\s/)[0], w = /\[?\s*배\s*우\s*자\s*\]?\s*([가-힣]{2,5})/.exec(nx); r.기록.push({ 구분: m[1], 신고일: docDateIso_(m[2] || m[3]), 배우자: w ? w[1] : '' }); }
  var mr = r.기록.filter(function (q) { return q.구분 === '혼인'; }), dv = r.기록.filter(function (q) { return q.구분 === '이혼'; });
  if (mr.length === 1) { r.혼인신고일 = mr[0].신고일; if (sp && mr[0].배우자 && mr[0].배우자 !== r.배우자) { r.경고.push('배우자 이름이 두 곳에서 다르게 읽힘 — 원문 확인'); r.배우자 = ''; } else if (!r.배우자) r.배우자 = mr[0].배우자; }
  else if (mr.length > 1) r.경고.push('혼인 기록이 ' + mr.length + '건 — 어느 혼인인지 원문 확인');
  if (dv.length === 1 && mr.length <= 1) r.이혼신고일 = dv[0].신고일;
  m = new RegExp('증\\s*명\\s*합\\s*니\\s*다\\s*\\.?\\s*' + D).exec(f); if (m) r.발급일 = docDateIso_(m[1]);
  if (!r.본인 && !r.기록.length) return null;
  if (!r.본인) r.경고.push('본인 칸을 읽지 못함 — 원문 확인');
  if (!r.기록.length) r.경고.push('혼인사항을 읽지 못함(혼인 기록이 없는 증명서일 수 있음) — 원문 확인');
  return { type: 'marriage', label: r.종류, result: r, md: '### 혼인관계증명서\n\n' + docMdTable_([['본인', r.본인], ['배우자', r.배우자], ['혼인신고일', r.혼인신고일], ['이혼신고일', r.이혼신고일], ['발급일', r.발급일]]) + docNk2Warn_(r) };
}
function docNk2Warn_(r) { return r.경고.length ? '\n\n⚠ ' + r.경고.join(' / ') : ''; }

// 등기신청수수료 전자납부 영수필확인서(인터넷등기소) — 한 장에 법원제출용·납부자보관용이 같은 값으로 두 번 찍힌다(두 번 세지 않음)
function docRegFeeSlipParse_(text) {
  var h = docNk2Head_(text); if (!/등기신청수수료/.test(h) || !/영수필확인서|납부내역서/.test(h)) return null;
  var f = String(text || '').replace(/\s+/g, ' '), m, uniq = function (a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); };
  var r = { 종류: '등기신청수수료 영수필확인서', 등기소: '', 금액: null, 납부번호: '', 납부의무자: '', 납부일: '', 경고: [] };
  m = /([가-힣]{2,10}법원(?:\s*[가-힣]{2,8}지원)?\s*[가-힣]{2,10}등기소)/.exec(f.replace(/인터넷\s*등기소/g, '')); if (m) r.등기소 = m[1];
  var nums = uniq((f.match(/납\s*부\s*번\s*호\s*\d{2}-\d{2}-\d{8}-\d/g) || []).map(function (x) { return x.replace(/[^\d-]/g, ''); }));
  var won = uniq((f.match(/\d{1,3}(?:,\d{3})+\s*원/g) || []).map(function (x) { return Number(x.replace(/[^\d]/g, '')); }));
  if (nums.length === 1) r.납부번호 = nums[0]; else if (nums.length > 1) r.경고.push('납부번호가 ' + nums.length + '건 — 건마다 나누어 확인');
  if (won.length === 1 && nums.length <= 1) r.금액 = won[0]; else r.경고.push(won.length ? '납부금액이 여럿 읽힘 — 원문 확인' : '납부금액을 읽지 못함 — 원문 확인');
  m = /납\s*부\s*의\s*무\s*자\s*(?:\(\s*납\s*부\s*인\s*\))?\s*성\s*명\s*([가-힣]{2,10})/.exec(f); if (m) r.납부의무자 = m[1];
  m = /((?:19|20)\d{2}\s*\.\s*\d{1,2}\s*\.\s*\d{1,2})\s*\.?\s*\[\s*\d{1,2}:\d{2}/.exec(f); if (m) r.납부일 = docDateIso_(m[1]);
  return { type: 'regfeeslip', label: r.종류, result: r, md: '### ' + r.종류 + '\n\n' + docMdTable_([['등기소', r.등기소], ['금액', docNk2Won_(r.금액)], ['납부의무자', r.납부의무자], ['납부번호', r.납부번호], ['납부일', r.납부일]]) + docNk2Warn_(r) };
}

// 과세표준수정신고서 및 추가자진납부계산서(국세기본법 시행규칙 서식) — 최초 신고·수정 신고 두 칸. 숫자가 하나만 읽히면 어느 칸인지 모르므로 넣지 않는다
function docAmendReturnParse_(text) {
  if (!/과세표준수정신고서/.test(docNk2Head_(text))) return null;
  var f = String(text || '').replace(/\s+/g, ' ').split(/구\s*비\s*서\s*류/)[0], m;
  var r = { 종류: '과세표준수정신고서', 신고인: '', 세목: '', 법정신고일: '', 최초신고일: '', 최초: {}, 수정: {}, 추가자진납부세액: null, 작성일: '', 세무서: '', 경고: [] };
  var seg = function (lab, next) { var a = new RegExp(lab).exec(f); if (!a) return null; var t = f.slice(a.index + a[0].length), b = next ? new RegExp(next).exec(t) : null; return b ? t.slice(0, b.index) : null; }; // 다음 칸 이름까지만
  var dt = function (t) { var q = /(?:19|20)\d{2}\s*[.년]\s*\d{1,2}\s*[.월]\s*\d{1,2}/.exec(t || ''); return q ? docDateIso_(q[0]) : ''; };
  m = /성\s*명\s+([가-힣]{2,5})\s/.exec(f); if (m && !/주민|사업|등록/.test(m[1])) r.신고인 = m[1];
  r.법정신고일 = dt(seg('법\\s*정\\s*신\\s*고\\s*일', '⑧')); r.최초신고일 = dt(seg('최\\s*초\\s*신\\s*고\\s*일', '⑨'));
  m = /⑩\s*세\s*목\s*([가-힣]{2,10}세)(?=\s)/.exec(f); if (m) r.세목 = m[1];
  [['과세표준', '⑪\\s*과\\s*세\\s*표\\s*준', '⑫'], ['산출세액', '⑫\\s*산\\s*출\\s*세\\s*액', '⑬'], ['가산세액', '⑬\\s*가\\s*산\\s*세\\s*액', '⑭'], ['공제감면세액', '⑭\\s*공\\s*제\\s*및\\s*감\\s*면\\s*세\\s*액', '⑮'], ['납부할세액', '⑮\\s*납\\s*부\\s*할\\s*세\\s*액', '⑯']].forEach(function (c) {
    var t = seg(c[1], c[2]); if (t == null) return;
    var n = (t.match(/(?:^|\s)-?(?:\d{1,3}(?:,\d{3})+|0)(?=\s|$)/g) || []).map(function (x) { return Number(x.replace(/[^\d-]/g, '')); });
    if (n.length === 2) { r.최초[c[0]] = n[0]; r.수정[c[0]] = n[1]; } else if (n.length) r.경고.push(c[0] + ' 숫자가 ' + n.length + '개 읽힘(최초·수정 어느 칸인지 모름) — 원문 확인');
  });
  m = /⑱?\s*추\s*가\s*자\s*진\s*납\s*부\s*세\s*액\s*(\d{1,3}(?:,\d{3})+)(?=\s)/.exec(f); if (m) r.추가자진납부세액 = Number(m[1].replace(/,/g, ''));
  m = /((?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일)\s*신\s*고\s*인/.exec(f); if (m) r.작성일 = docDateIso_(m[1]);
  m = /([가-힣]{2,8})\s*세\s*무\s*서\s*장\s*귀\s*하/.exec(f); if (m) r.세무서 = m[1] + '세무서';
  var w = docNk2Won_, keys = Object.keys(r.수정);
  if (!keys.length && !r.추가자진납부세액) r.경고.push('세액 칸을 읽지 못함 — 원문 확인');
  return { type: 'amendret', label: r.종류, result: r, md: '### 과세표준수정신고서\n\n' + docMdTable_([['신고인', r.신고인], ['세목', r.세목], ['법정신고일', r.법정신고일], ['최초신고일', r.최초신고일]].concat(keys.map(function (k) { return [k + '(최초 → 수정)', (r.최초[k] ? w(r.최초[k]) : '0원') + ' → ' + (r.수정[k] ? w(r.수정[k]) : '0원')]; }), [['추가자진납부세액', w(r.추가자진납부세액)], ['작성일', r.작성일], ['세무서', r.세무서]])) + docNk2Warn_(r) };
}

// 등기필정보 및 등기완료통지서 — 권리자·접수일·등기목적·원인과 일자·부동산 고유번호·소재(취득일·취득원인·명의 근거)
function docRegDoneParse_(text) {
  if (!/등기필정보및등기완료통지|등기완료통지서/.test(docNk2Head_(text))) return null;
  var f = String(text || '').replace(/\s+/g, ' '), m;
  var r = { 종류: '등기필정보 및 등기완료통지서', 접수번호: '', 권리자: '', 주민번호: '', 주소: '', 대리인: '', 고유번호: '', 소재지: '', 접수일: '', 등기목적: '', 원인: '', 원인일: '', 통지일: '', 등기소: '', 경고: [] };
  m = /접\s*수\s*번\s*호\s*[:：]?\s*(\d{3,9})/.exec(f); if (m) r.접수번호 = m[1];
  m = /권\s*리\s*자\s*[:：]\s*([가-힣]{2,5}(?:\s*외\s*\d+\s*인)?)/.exec(f); if (m) r.권리자 = m[1].replace(/\s+/g, '');
  m = /등\s*록\s*번\s*호\s*[:：]?\s*(\d{6}\s*-\s*[\d*]{1,7})/.exec(f); if (m) r.주민번호 = m[1].replace(/\s+/g, '');
  m = /주\s*소\s*[:：]\s*([^:：]{5,90}?)(?=\s*(?:부\s*동\s*산\s*고\s*유|대\s*리\s*인|\(\s*주\s*민|$))/.exec(f) || /소\s*[:：]\s*([가-힣][^:：]{5,90}?)(?=\s*(?:부\s*동\s*산\s*고\s*유|대\s*리\s*인))/.exec(f); if (m) r.주소 = m[1].trim();
  m = /대\s*리\s*인\s*[:：]\s*(법\s*무\s*사\s*[가-힣]{2,4}|[가-힣]{2,10})/.exec(f); if (m) r.대리인 = m[1].replace(/\s+/g, ' ');
  m = /부\s*동\s*산\s*고\s*유\s*번\s*호\s*[:：]?\s*(\d{4}-\d{4}-\d{6})/.exec(f); if (m) r.고유번호 = m[1];
  m = /부\s*동\s*산\s*소\s*재\s*[:：]?\s*(?:\[[^\]]{1,6}\]\s*)?([\s\S]{5,160}?)(?=\s*\(\s*도\s*로\s*명|\s*접\s*수\s*일\s*자)/.exec(f); if (m) r.소재지 = m[1].trim();
  m = /접\s*수\s*일\s*자\s*[:：]?\s*((?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일)/.exec(f); if (m) r.접수일 = docDateIso_(m[1]);
  m = /등\s*기\s*목\s*적\s*[:：]?\s*([가-힣\s]{2,20}?)(?=\s*등\s*기\s*원\s*인|$)/.exec(f); if (m) r.등기목적 = m[1].replace(/\s+/g, '');
  m = /등\s*기\s*원\s*인\s*및\s*일\s*자\s*[:：]?\s*((?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일)\s*([가-힣\s]{2,30}?)(?=\s*(?:부\s*착|적\s*색|대\s*법\s*원|등\s*기\s*필|$))/.exec(f); if (m) { r.원인일 = docDateIso_(m[1]); r.원인 = m[2].replace(/\s+/g, ' ').trim(); }
  m = /((?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일)\s*([가-힣]{2,12}(?:지방법원|지원)\s*[가-힣]{2,10}등기소)/.exec(f); if (m) { r.통지일 = docDateIso_(m[1]); r.등기소 = m[2].replace(/\s+/g, ' '); }
  if (!r.권리자 || !r.접수일) r.경고.push('권리자·접수일자 칸을 다 읽지 못함 — 원문 확인');
  return { type: 'regdone', label: r.종류, result: r, md: '### ' + r.종류 + '\n\n' + docMdTable_([['권리자', r.권리자], ['주민번호', r.주민번호], ['부동산 고유번호', r.고유번호], ['소재지', r.소재지], ['접수일자', r.접수일], ['접수번호', r.접수번호], ['등기목적', r.등기목적], ['등기원인·일자', (r.원인 || '') + (r.원인일 ? ' ' + r.원인일 : '')], ['대리인', r.대리인], ['통지', (r.통지일 || '') + ' ' + (r.등기소 || '')]]) + (r.경고.length ? '\n\n⚠ ' + r.경고.join('\n⚠ ') : '') };
}

// 정부수입인지(전자수입인지) — 금액·발급일·성명(상호)·생년월일/사업자번호·고유번호(취득·양도 계약서 인지대 = 필요경비 근거)
function docStampParse_(text) {
  if (!/정부수입인지|전자수입인지/.test(docNk2Head_(text))) return null;
  var f = String(text || '').replace(/\s+/g, ' '), m;
  var r = { 종류: '정부수입인지', 금액: null, 발급일: '', 성명: '', 등록번호: '', 고유번호: '', 용도: '', 경고: [] };
  var ws = (f.match(/(\d{1,3}(?:,\d{3})+)\s*원/g) || []).map(function (s) { return Number(s.replace(/[^\d]/g, '')); }).filter(function (v, i, a) { return a.indexOf(v) === i; });
  if (ws.length === 1) r.금액 = ws[0]; else if (ws.length > 1) r.경고.push('금액이 여럿 읽힘(' + ws.map(docNk2Won_).join('·') + ') — 원문 확인');
  m = /(?:발\s*)?급\s*일\s*자\s*[:：]?\s*((?:19|20)\d{2}\s*[.\-]\s*\d{1,2}\s*[.\-]\s*\d{1,2})/.exec(f); if (m) r.발급일 = docDateIso_(m[1]);
  m = /(\d{7}-\d{9}|\d{8}\s+\d{8})/.exec(f); if (m) r.고유번호 = m[1];
  m = /(?:생\s*년\s*월\s*일\s*\/?\s*사\s*업\s*자\s*번\s*호)\s*[:：]?\s*(\d{6,10})/.exec(f); if (m) r.등록번호 = m[1];
  m = /원\s+([가-힣]{2,4})\s+생\s*년\s*월\s*일/.exec(f) || /성\s*명\s*\(\s*상\s*호\s*\)\s*[:：]?\s*([가-힣]{2,10})/.exec(f); if (m) r.성명 = m[1];
  m = /용\s*도\s*[:：]?\s*(?:[가-힣]\s*)?([가-힣]{2,10}\s*납\s*부)/.exec(f) || /(인\s*지\s*세\s*납\s*부)/.exec(f); if (m) r.용도 = m[1].replace(/\s+/g, ' ');
  if (!r.금액) r.경고.push('인지 금액을 확정하지 못함 — 원문 확인');
  return { type: 'stamp', label: r.종류, result: r, md: '### ' + r.종류 + '\n\n' + docMdTable_([['금액', docNk2Won_(r.금액)], ['발급일', r.발급일], ['성명(상호)', r.성명], ['생년월일/사업자번호', r.등록번호], ['고유번호', r.고유번호], ['용도', r.용도]]) + (r.경고.length ? '\n\n⚠ ' + r.경고.join('\n⚠ ') : '') };
}

// 견적서·법무사 비용 계산서 — 견적일·공급자(상호·사업자번호)·현장·항목별 금액·합계(자본적지출·취득 부대비용 판단 재료 — 견적은 지급 증빙이 아님을 밝힘)
function docEstimateParse_(text) {
  var h = docNk2Head_(text);
  if (!/견적서|견적일자|비용간편계산서/.test(h) || /계약서/.test(h)) return null;
  var t = String(text || ''), f = t.replace(/\s+/g, ' '), m;
  var r = { 종류: /비용간편계산서/.test(h) ? '법무사 비용 계산서(견적)' : '견적서', 견적일: '', 상호: '', 사업자번호: '', 대표자: '', 현장: '', 고객: '', 항목: [], 합계: null, 경고: [], 참고: ['견적은 지급 증빙이 아님 — 실제 지급은 영수증·세금계산서·통장으로 확인'] };
  m = /(?:견\s*적\s*일\s*자?|일\s*자)\s*[:：]?\s*((?:19|20)\d{2}\s*[.\-년]?\s*\d{1,2}\s*[.\-월]?\s*\d{1,2})/.exec(f) || /((?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일)/.exec(f); if (m) r.견적일 = docDateIso_(m[1]) || docDateIso_(m[1].replace(/\s+/g, '.'));
  m = /상\s*호\s*[:：]?\s*(?:\(\s*법\s*인\s*명\s*\)\s*)?([가-힣A-Za-z()]{2,20})/.exec(f) || /사\s*무\s*소\s*[:：]\s*([가-힣]{2,20})/.exec(f); if (m) r.상호 = m[1];
  m = /(?<!\d)(\d{3}-\d{2}-\d{5})(?!\d)/.exec(f); if (m) r.사업자번호 = m[1];
  m = /성\s*명\s*[:：]?\s*([가-힣]{2,4})(?=\s)/.exec(f); if (m) r.대표자 = m[1];
  m = /고\s*객\s*명\s*\|?\s*([가-힣]{2,4})/.exec(f); if (m) r.고객 = m[1];
  m = /([가-힣]+(?:동|리|가|로|길)\s*\d{1,5}(?:-\d{1,5})?(?:\s*[가-힣]*\s*\d{1,4}\s*호)?)\s*(?:지하\s*)?(?:귀\s*하|토지|건물)/.exec(f); if (m) r.현장 = m[1].trim();
  // 항목 — 같은 줄의 "이름 … 금액"(줄마다). 표가 풀려 이름과 금액이 떨어진 줄은 금액만 남긴다
  t.split('\n').forEach(function (ln) {
    var mm = /^\s*\|?\s*([가-힣][가-힣\s()·]{1,24}?)\s*[:：|]?\s*(\d{1,3}(?:[,.]\d{3})+)\s*원?\s*$/.exec(ln);
    if (mm && !/합\s*계|총\s*액|소\s*계|등록번호|번호/.test(mm[1])) r.항목.push({ 항목: mm[1].replace(/\s+/g, ' ').trim(), 금액: Number(mm[2].replace(/[^\d]/g, '')) });
  });
  // 합계 — "합계(금액)", "원정(₩ 1,500,000)", "TOTAL 5.700.000"(글자인식이 쉼표를 점으로 읽음)
  m = /(?:합\s*계|총\s*액|견\s*적\s*금\s*액|총\s*견\s*적\s*가|TOTAL)\s*(?:금\s*액)?\s*[:：]?\s*[₩W￦]?\s*(\d{1,3}(?:[,.]\d{3})+)/i.exec(f) || /원\s*정\s*\(?\s*[₩W￦]\s*(\d{1,3}(?:,\d{3})+)/.exec(f); if (m) r.합계 = Number(m[1].replace(/[^\d]/g, ''));
  if (!r.합계) r.경고.push('합계 칸을 읽지 못함 — 원문 확인');
  return { type: 'estimate', label: r.종류, result: r, md: '### ' + r.종류 + '\n\n' + docMdTable_([['견적일', r.견적일], ['상호', r.상호], ['사업자번호', r.사업자번호], ['대표자', r.대표자], ['고객', r.고객], ['현장', r.현장], ['항목', r.항목.map(function (q) { return q.항목 + ' ' + docNk2Won_(q.금액); }).join(' · ')], ['합계', docNk2Won_(r.합계)]]) + '\n\n_' + r.참고[0] + '_' + (r.경고.length ? '\n\n⚠ ' + r.경고.join('\n⚠ ') : '') };
}

// 위임장 — 위임인·수임인(성명·주민번호·주소)·부동산 표시·위임 내용·날짜·사건번호(대리 관계·비용 부담자·관리 위임 근거)
function docPoaParse_(text) {
  var h = docNk2Head_(text);
  if (!/^.{0,30}(위임장|처분위임장|POWEROFATTORNEY)/i.test(h)) return null;
  var f = String(text || '').replace(/\s+/g, ' '), m, re;
  var r = { 종류: '위임장', 위임인: [], 수임인: [], 부동산표시: '', 내용: '', 날짜: '', 사건: '', 경고: [] };
  m = /부\s*동\s*산\s*의?\s*표\s*시\s*[:：]?\s*([\s\S]{4,120}?)(?=\s*(?:위\s*임\s*받|수\s*임\s*인|대\s*리\s*인|위\s*사\s*람))/.exec(f); if (m) r.부동산표시 = m[1].trim();
  m = /(\d{4}\s*(?:가합|가단|가소|타경|머|느|구합|누)\s*\d{2,7})/.exec(f); if (m) r.사건 = m[1].replace(/\s+/g, '');
  var cut = f.search(/위\s*임\s*인/), recv = cut === -1 ? f : f.slice(0, cut), giv = cut === -1 ? '' : f.slice(cut);
  re = /([가-힣]{2,4})\s*\(?\s*(\d{6}\s*-\s*[\d*]{7})\s*\)?/g;
  while ((m = re.exec(giv))) r.위임인.push({ 이름: m[1], 주민번호: m[2].replace(/\s+/g, '') });
  m = /(?:위\s*임\s*받\s*은\s*사\s*람|수\s*임\s*인)[\s\S]{0,40}?(?:성\s*명\s*[:：]?\s*)?(?:변\s*호\s*사\s+)?(?!변호사)(?<![가-힣])([가-힣]{2,4})(?=\s|$)/.exec(recv); if (m && !/성명|주소|변호사/.test(m[1])) { var who = { 이름: m[1] }; var mm = /(\d{6}\s*-\s*[\d*]{7})/.exec(recv); if (mm) who.주민번호 = mm[1].replace(/\s+/g, ''); r.수임인.push(who); }
  m = /(위\s*사\s*람을[\s\S]{5,240}?(?:위\s*임\s*한\s*다|위\s*임\s*함))/.exec(f); if (m) r.내용 = m[1].trim();
  var ds = f.match(/(?:19|20)\d{2}\s*[.년]\s*\d{1,2}\s*[.월]\s*\d{1,2}/g) || []; if (ds.length) r.날짜 = docDateIso_(ds[ds.length - 1]);
  if (!r.위임인.length && !r.수임인.length) return null;
  return { type: 'poa', label: r.종류, result: r, md: '### 위임장\n\n' + docMdTable_([['위임인', r.위임인.map(function (q) { return q.이름 + (q.주민번호 ? '(' + q.주민번호 + ')' : ''); }).join(', ')], ['수임인', r.수임인.map(function (q) { return q.이름; }).join(', ')], ['부동산 표시', r.부동산표시], ['사건', r.사건], ['위임 내용', r.내용], ['날짜', r.날짜]]) };
}

// 금융협회·중앙회 조회 결과(상속인 금융거래 조회의 기관별 회신 — 손해보험협회·생명보험협회·신협중앙회·새마을금고중앙회·여신금융협회·대부금융협회 등)
//  — 기관·조회 종류·접수번호·접수일·대상자·"내역 없음" 여부·회신에 적힌 금액 줄(상속재산·채무 누락 확인 근거)
function docFinAssocParse_(text) {
  var h = docNk2Head_(text);
  var org = /(손해보험협회|생명보험협회|신협중앙회|새마을금고중앙회|여신금융협회|대부금융협회|한국대부금융협회|저축은행중앙회|금융투자협회|은행연합회|산림조합중앙회|수협중앙회|우정사업본부)/.exec(h.replace(/"/g, ''));
  if (!org) return null;
  var t = String(text || ''), f = t.replace(/\s+/g, ' '), m;
  var r = { 종류: '금융협회 조회 결과', 기관: org[1], 조회: '', 접수번호: '', 접수일: '', 대상자: '', 주민앞: '', 신청인: '', 내역없음: false, 미회신: false, 줄: [], 경고: [] };
  m = /([가-힣]{2,12}\s*(?:조\s*회\s*결\s*과|거\s*래\s*내\s*역|내\s*역\s*조\s*회))/.exec(f.slice(0, 400)); if (m) r.조회 = m[1].replace(/\s+/g, '');
  m = /접\s*수\s*번\s*호\s*[:：]?[\s\S]{0,40}?(\d{8,14})/.exec(f); if (m) r.접수번호 = m[1];
  m = /((?:19|20)\d{2}-\d{2}-\d{2})/.exec(f); if (m) r.접수일 = m[1];
  m = /성\s*명\s*[:：]?\s*([가-힣]{2,4})(?=\s|$)/.exec(f) || /([가-힣]{2,4})\s+(\d{6})\s*-\s*\d?\*/.exec(f); if (m) r.대상자 = m[1];
  m = /(\d{6})\s*-\s*[\d]?\*{3,}/.exec(f); if (m) r.주민앞 = m[1];
  r.내역없음 = /조\s*회\s*(?:된|된\s*)?\s*내\s*역\s*이?\s*없|내\s*역\s*이\s*존\s*재\s*하\s*지\s*않|해\s*당\s*(?:사\s*항|내\s*역)\s*없/.test(f);
  r.미회신 = /미\s*회\s*신/.test(f);
  t.split('\n').forEach(function (ln) { var mm = /([가-힣][가-힣\s()]{1,30}?)\s+(-?\d{1,3}(?:,\d{3})+)\s*원?/.exec(ln); if (mm) r.줄.push({ 내용: mm[1].trim(), 금액: Number(mm[2].replace(/,/g, '')) }); });
  return { type: 'finassoc', label: r.종류 + '(' + r.기관 + ')', result: r, md: '### 금융협회 조회 결과 — ' + r.기관 + '\n\n' + docMdTable_([['조회', r.조회], ['접수번호', r.접수번호], ['접수일', r.접수일], ['대상자', r.대상자 + (r.주민앞 ? '(' + r.주민앞 + ')' : '')], ['결과', r.내역없음 ? '조회된 내역 없음' : r.미회신 ? '미회신 회원사 안내' : (r.줄.length ? r.줄.length + '줄' : '')], ['금액 줄', r.줄.slice(0, 10).map(function (q) { return q.내용 + ' ' + docNk2Won_(q.금액); }).join(' · ')]]) };
}

// [2026.10.18 3차 수정 M] 합의서(손해배상·화해 합의서) — 지급 조항을 당사자 한 사람(또는 "공동")·금액 한 줄씩. 서류 머리에 "합의서" 제목과 원고·피고(갑·을) 당사자가 있을 때만.
//  쓰는 곳: 상속 대출 사용처 표 — 합의금 송금(같은 합계)의 근거, 단독 부담 몫은 그 사람 채무(피상속인 몫이 아님 §14①), 비용 분담(절반) 조항은 근거 메모
function docSettlementParse_(text) {
  var t = String(text || ''), head = t.slice(0, 300).replace(/\s+/g, '');
  if (!/^.{0,40}합의서|^.{0,40}화해(?:조서|계약서)/.test(head) || !/원고|피고|갑|을/.test(head + t.slice(300, 900).replace(/\s+/g, ''))) return null;
  var fl = t.replace(/\s+/g, ' '), m;
  var r = { 종류: '합의서', 사건: '', 원고: '', 피고: '', 지급: [], 합계: 0, 기한: '', 분담: '', 합의일: '', 경고: [] };
  m = /(\d{4}\s*[가-힣]{1,2}\s*\d{2,7})\s*([가-힣()]{2,15})?/.exec(fl.slice(0, 300)); if (m && /가합|가단|가소|머|느/.test(m[1])) r.사건 = m[1].replace(/\s+/g, '') + (m[2] ? ' ' + m[2] : '');
  m = /원\s*고\s*[:：]?\s*(?!에게|들|와|는|및|측|간)([가-힣]{2,4})/.exec(fl); if (m) r.원고 = m[1];
  m = /피\s*고\s*[:：]?\s*(?!에게|들|와|는|및|측|간)([가-힣]{2,4}(?:\s*외\s*\d+)?)/.exec(fl); if (m) r.피고 = m[1].replace(/\s+/g, '');
  // 지급 조항 — "피고들은 공동하여 310,000,000원, 피고 고객A 관계인1는 60,000,000원을"
  var re = /(\d{1,3}(?:,\d{3})+)\s*원/g;
  while ((m = re.exec(fl))) {
    var before = fl.slice(Math.max(0, m.index - 40), m.index), v = Number(m[1].replace(/,/g, ''));
    if (v < 10000 || /계좌|번호/.test(before.slice(-12))) continue;
    var who = /공\s*동\s*하\s*여\s*$|공\s*동\s*으\s*로\s*$|연\s*대\s*하\s*여\s*$/.test(before) ? '공동' : ((/(?:피\s*고|원\s*고|갑|을)\s+([가-힣]{2,4})\s*[은는이가]\s*$/.exec(before) || [])[1] || '');
    if (!who) continue;
    r.지급.push({ 누가: who, 금액: v });
  }
  r.합계 = r.지급.reduce(function (s, q) { return s + q.금액; }, 0);
  m = /(\d{4})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?\s*까\s*지/.exec(fl); if (m) r.기한 = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = /([^.。]{0,80}각\s*절\s*반\s*씩?\s*부\s*담[^.。]{0,10})/.exec(fl); if (m) r.분담 = m[1].trim().slice(-90);
  var ds = fl.match(/(?:19|20)\d{2}\s*\.\s*\d{1,2}\s*\.\s*\d{1,2}\s*\.(?!\s*까)/g) || []; if (ds.length) { var d0 = ds[ds.length - 1].replace(/\s+/g, '').split('.'); r.합의일 = d0[0] + '-' + ('0' + d0[1]).slice(-2) + '-' + ('0' + d0[2]).slice(-2); }
  if (!r.지급.length && !r.분담) return null;
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  return { type: 'settlement', label: '합의서', result: r, md: '### 합의서\n\n' + docMdTable_([['사건', r.사건], ['원고', r.원고], ['피고', r.피고], ['지급', r.지급.map(function (q) { return (q.누가 === '공동' ? '피고 공동' : q.누가 + ' 단독') + ' ' + won(q.금액); }).join(' + ') + (r.지급.length > 1 ? ' = ' + won(r.합계) : '')], ['지급기한', r.기한], ['비용 분담', r.분담], ['합의일', r.합의일]]) };
}

// [2026.10.18 3차 수정 M] 간이영수증(공급자 손글씨·인쇄 영수증 — "위 금액을 정히 영수(청구)함", "부가가치세법 시행규칙 제25조"). 한 장에 여러 장이 붙은 사진이 많고 손글씨 금액은
//  글자인식이 자주 틀린다(고객A 철거비 영수증: ₩570,000이 "570000"·"5700"으로). 상호·사업자번호·작성일은 읽고, 금액은 ₩·합계 칸에 쉼표 금액이 하나로 분명할 때만 —
//  아니면 읽은 숫자는 후보로만 두고 "원문 확인"(지어내지 않음)
function docSimpleReceiptParse_(text) {
  var t = String(text || ''), fl = t.replace(/\s+/g, ' ');
  if (!/영\s*수\s*\(\s*청\s*구\s*\)\s*함|부\s*가\s*가\s*치\s*세\s*법\s*시\s*행\s*규\s*칙\s*제?\s*25\s*조/.test(fl)) return null;
  if (!/상\s*호|공\s*급\s*자|사\s*업\s*자/.test(fl) || /세\s*금\s*계\s*산\s*서|매\s*출\s*전\s*표|현\s*금\s*영\s*수\s*증|승\s*인\s*번\s*호/.test(fl)) return null;
  var r = { 종류: '간이영수증', 상호: [], 사업자번호: [], 날짜: '', 금액후보: [], 합계: null, 경고: [] }, m, re;
  re = /상\s*호\s*[:：]?\s*([가-힣A-Za-z()]{2,15})/g; while ((m = re.exec(fl))) if (r.상호.indexOf(m[1]) === -1) r.상호.push(m[1]);
  re = /\b(\d{3}-\d{2}-\d{5})\b/g; while ((m = re.exec(fl))) if (r.사업자번호.indexOf(m[1]) === -1) r.사업자번호.push(m[1]);
  m = /((?:19|20)\d{2})\s*[-.년]\s*(\d{1,2})\s*[-.월]\s*(\d{1,2})/.exec(fl); if (m) r.날짜 = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  re = /[₩W￦]\s*(\d[\d,.]{2,12}\d)/g; while ((m = re.exec(fl))) { var v = Number(m[1].replace(/[^\d]/g, '')); if (v >= 1000 && r.금액후보.indexOf(v) === -1) r.금액후보.push(v); }
  var clean = (fl.match(/[₩W￦]\s*\d{1,3}(?:,\d{3})+(?![\d,.])/g) || []).map(function (s) { return Number(s.replace(/[^\d]/g, '')); }).filter(function (v, i, a) { return a.indexOf(v) === i; });
  var many = r.사업자번호.length > 1 || r.상호.length > 1;
  if (clean.length === 1 && !many) r.합계 = clean[0];
  // 금액을 확정 못 한 영수증은 계산에 쓰지 않으므로(쓰는 곳에 "금액 확정 못 함"으로 표시) 질문으로 내지 않고 참고로만 — 사진·PDF 사본마다 같은 질문이 나가지 않게
  r.참고 = [];
  if (many) r.참고.push('한 장에 영수증 여러 장이 붙은 것으로 보임(상호·사업자번호 ' + Math.max(r.상호.length, r.사업자번호.length) + '개) — 영수증마다 금액 원문 확인');
  if (!r.합계) r.참고.push('손글씨 금액을 글자로 확정하지 못함' + (r.금액후보.length ? '(읽힌 숫자 ' + r.금액후보.map(function (v) { return v.toLocaleString('ko-KR'); }).join('·') + ' — 후보일 뿐)' : '') + ' — 원문 확인');
  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  return { type: 'simplereceipt', label: '간이영수증', result: r, md: '### 간이영수증\n\n' + docMdTable_([['상호', r.상호.join(', ')], ['사업자번호', r.사업자번호.join(', ')], ['작성일', r.날짜], ['금액', r.합계 ? won(r.합계) : '확정 못 함']]) + '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') };
}

// [2026.10.17 묶음11] 준비서류 안내 — 머리 400자 안에 "준비·구비·필요·제출 서류", 번호 매긴 줄 3개 이상, 세 자리 쉼표 금액 없음
function docIsChecklist_(text) {
  var t = String(text || '');
  if (t.length > 3000 || !/(준\s*비|구\s*비|필\s*요|제\s*출)\s*서\s*류/.test(t.slice(0, 400))) return false;
  if (/\d{1,3}(?:,\d{3})+/.test(t)) return false;
  return (t.match(/(?:^|\n|\s)\d{1,2}\s*[.)]\s*[가-힣]/g) || []).length >= 3;
}

// [2026.10.18 정밀분석 14 분양대금 납부확인서] "분양금 납부 확인서"(신탁사·시행사 출력 — 차수·약정일·약정금액·납부일·실납입금액·부가세 표)를 대금 한 회차씩 쪼갠다.
//  세무사님 원칙: 대금 회차표가 있는 서류는 회차 한 줄이 항목 — Σ회차 = 합계, Σ부가세 = 부가세 합계로 검산. 규칙이 없어 "종류 미정"이 되고
//  파일 이름의 "납부"로 아래 '종류 없는 지급 증빙' 갈래에 들어가 합계 153,422,800원 한 덩어리가 취득 부대비용 후보가 됐다(고객AU).
//  계약자가 납세자면 회차 합 = 취득가액 후보(부가세 포함·제외 두 값, 소득세법 §97①1호가목)·잔금 납부일 = 취득일 후보(시행령 §162①), 아니면 주택 수·임대주택 판단 참고 사실
function docInstallmentParse_(text) {
  var t = String(text || ''), head = t.slice(0, 600).replace(/\s+/g, ' ');
  if (!/분\s*양\s*(?:금|대\s*금)\s*(?:납\s*부|납\s*입)\s*(?:확\s*인\s*서|내\s*역\s*서?|증\s*명\s*서?)/.test(head)) return null;
  var f = t.replace(/\s+/g, ' '), num = function (s) { return Number(String(s).replace(/[^\d]/g, '')) || 0; };
  var ymd = function (s) { var m = /((?:19|20)\d{2})[-.\/]\s?(\d{1,2})[-.\/]\s?(\d{1,2})/.exec(s); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; };
  var lab = /(계\s*약\s*금|(?:제?\s*\d{1,2}\s*차\s*)?중\s*도\s*금(?:\s*\d{1,2}\s*차)?|잔\s*금)/g, m, pos = [];
  while ((m = lab.exec(f))) pos.push({ at: m.index, end: lab.lastIndex, name: m[1].replace(/\s+/g, '') });
  var sumAt = f.search(/합\s*계|총\s*계/), rows = [];
  pos.forEach(function (p, i) {
    var end = i + 1 < pos.length ? pos[i + 1].at : f.length; if (sumAt > p.end && sumAt < end) end = sumAt;
    var seg = f.slice(p.end, Math.min(end, p.end + 220));
    var ds = (seg.match(/(?:19|20)\d{2}[-.\/]\s?\d{1,2}[-.\/]\s?\d{1,2}/g) || []).map(ymd), am = (seg.match(/\d{1,3}(?:,\d{3})+/g) || []).map(num).filter(function (v) { return v >= 10000; });
    if (!am.length) return;
    var cnt = {}; am.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
    var main = am.slice().sort(function (a, b) { return (cnt[b] - cnt[a]) || (b - a); })[0];
    var vat = am.filter(function (v) { return v < main && v >= main * 0.03 && v <= main * 0.12; }).pop() || null;
    rows.push({ 차수: p.name, 약정일: ds[0] || '', 납부일: ds[1] || ds[0] || '', 금액: main, 부가세: vat });
  });
  if (!rows.length) return null;
  var r = { 종류: '분양대금 납부확인서', 회차: rows, 경고: [] };
  var cm = /계\s*약\s*자\s*(?:성\s*명)?\s*[:：]?\s*([가-힣]{2,4})(?=\s|$|\()/.exec(f); if (cm) r.계약자 = cm[1];
  var hm = /(?:동\s*호\s*수?|호\s*실|물\s*건)\s*[:：]?\s*(\S[\s\S]{0,30}?\d{1,4}\s*호)/.exec(f); if (hm) r.물건 = hm[1].trim();
  if (sumAt >= 0 && /\d{1,3}(?:,\d{3})+/.test(f.slice(sumAt, sumAt + 200))) { var tv = (f.slice(sumAt, sumAt + 200).match(/\d{1,3}(?:,\d{3})+/g) || []).map(num); r.합계 = Math.max.apply(null, tv); var vv = tv.filter(function (v) { return v < r.합계 && v >= r.합계 * 0.03 && v <= r.합계 * 0.12; }); if (vv.length) r.부가세합계 = vv[vv.length - 1]; }
  var s1 = rows.reduce(function (s, x) { return s + x.금액; }, 0), s2 = rows.reduce(function (s, x) { return s + (x.부가세 || 0); }, 0);
  r.회차합 = s1;
  if (r.합계) r.검산 = s1 === r.합계 ? '회차 합 = 합계 일치' : '회차 합 ' + s1.toLocaleString('ko-KR') + ' ≠ 합계 ' + r.합계.toLocaleString('ko-KR');
  if (r.부가세합계 && s2) r.부가세검산 = s2 === r.부가세합계 ? '부가세 회차 합 = 부가세 합계 일치' : '부가세 회차 합 ' + s2.toLocaleString('ko-KR') + ' ≠ ' + r.부가세합계.toLocaleString('ko-KR');
  if (r.검산 && !/일치$/.test(r.검산)) r.경고.push('⚠ ' + r.검산 + ' — 원문 확인');
  var jan = rows.filter(function (x) { return /잔금/.test(x.차수); }).pop(); if (jan && jan.납부일) r.잔금납부일 = jan.납부일;
  var won = function (n) { return n == null ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  var md = '### 분양대금 납부확인서' + (r.물건 ? ' · ' + r.물건 : '') + '\n\n| 차수 | 약정일 | 납부일 | 납입금액 | 그중 부가세 |\n|---|---|---|---|---|\n' + rows.map(function (x) { return '| ' + [x.차수, x.약정일, x.납부일, won(x.금액), won(x.부가세)].join(' | ') + ' |'; }).join('\n')
    + '\n\n' + [r.계약자 ? '계약자: ' + r.계약자 : '', r.합계 ? '합계 ' + won(r.합계) + (r.검산 ? ' (' + r.검산 + ')' : '') : '', r.부가세합계 ? '부가세 합계 ' + won(r.부가세합계) + (r.부가세검산 ? ' (' + r.부가세검산 + ')' : '') : ''].filter(Boolean).join(' · ') + (r.경고.length ? '\n\n' + r.경고.join('\n') : '');
  return { type: 'installment', label: r.종류, result: r, md: md };
}

function docNewKindsParse_(text) {
  var t = String(text || ''), head = t.slice(0, 400).replace(/\s+/g, '');
  var r = null, type = '';
  if (/임대차계약신고이력확인서/.test(head)) { r = docLeaseHistParse_(t); type = 'leasehist'; }
  else if (/토지등?수용사실확인서/.test(head)) { r = docExpropCertParse_(t); type = 'expropcert'; }
  else if (/^.{0,60}(금전소비대차(계약|약정)서?|차용(증서?|금증서)|금전차용증서?)/.test(head)) { r = docLoanParse_(t); type = 'loan'; }
  else if ((/재산조회(결과|회보)/.test(head) || (t.slice(0, 3000).replace(/\s+/g, '').match(/(어선|차량|건축물|토지|부동산)정보조회내역/g) || []).length >= 2) && !ihDetect_(t) && !/안심상속|금융재산조회/.test(head) /* [2026.10.23 ㄷ6] 금융재산 조회 결과(안심상속)는 유형자산 회보서가 아님 */) { r = docPropQueryParse_(t); type = 'propquery'; } // 금융 조회가 섞인 상속인 조회결과(안심상속)는 기존 규칙(inhquery)으로
  // [2026.10.18 정밀분석 07_4] 구청 "재산조회 통합처리 신청 접수증" + 건축물 정보 조회 내역 + 지적전산자료 조회결과를 한 파일로 받은 것(고객B 재산조회서) —
  //  안내문이 길어 구역 제목이 3,000자 뒤에 있고, 뒤에 붙은 우체국 알림톡 때문에 안심상속으로도 보여 건축물대장으로 잘못 정리됐다(피상속인 아파트 1/3을 소유자 "2026-04-27 1/1"로 지어냄).
  //  유형자산(건축물·토지) 구역이 있으면 재산조회 회보서로 읽고, 섞인 금융 조회 결과는 r.금융조회에 따로 담아 둔다(금융재산 규칙이 쓸 수 있게 — 지금은 쓰지 않음)
  else if (/재산조회통합처리/.test(head) && /(건축물|토지|어선|차량)정보조회내역|지적전산자료조회결과/.test(t.replace(/\s+/g, ''))) {
    r = docPropQueryParse_(t); type = 'propquery'; r.종류 = '재산조회 통합처리 결과(유형자산)';
    if (ihDetect_(t) === 'inhquery') { try { r.금융조회 = ihParseQuery_(t); r.참고.push('같은 파일에 상속인 금융거래 조회 결과(안심상속)가 함께 있음 — 금융재산은 그 결과·잔액증명으로'); } catch (e) {} }
  }
  if (!r) return null;
  return { type: type, label: r.종류, result: r, md: docNewKindsMd_(type, r) };
}

// [2026.10.18 3차 수정 N] 상속 협의분할 지분표 「소유권 변동 현황」(법무사·사무소가 만든 인별 상속전·감소·증가·상속후·비율·비고 표) — 사람 한 줄씩.
//  증가 = 상속후 − 상속전(비고 '신규'면 상속전 0). 피상속인 줄은 감소(− 표시)로 0이 된다. 검산: 증가 합 = 피상속인 감소(고객A 84/168 = 7/14).
//  쓰는 곳: 상속인 명단(받은 사람 = 협의분할 상속인 — 피상속인 가족관계증명서에 없는 사람은 대습상속 확인 대상), 상속인별 취득 지분
function docOwnChangeParse_(text) {
  var t = String(text || ''), head = t.slice(0, 200).replace(/\s+/g, '');
  if (!/소유권변동현황/.test(head)) return null;
  var f = t.replace(/\s+/g, ' ');
  var r = { 종류: '소유권 변동 현황(상속 지분표)', 행: [], 경고: [] };
  var cm = /변\s*동\s*원\s*인\s*[:：]?\s*([^\n*]{4,80})/.exec(t);
  if (cm) {
    r.원인 = cm[1].replace(/\s+/g, ' ').trim();
    var dm = /((?:19|20)\d{2})\s*[.\-년]\s*(\d{1,2})\s*[.\-월]\s*(\d{1,2})/.exec(r.원인); if (dm) r.개시일 = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2);
    var pm = /([가-힣]{2,4})\s*사망/.exec(r.원인.replace(/일(?=\s*[가-힣]{2,4}\s*사망)/, ' ')); if (pm) r.피상속인 = pm[1];
    r.협의분할 = /협\s*의\s*분\s*할/.test(r.원인);
  }
  var body = f.split(/\*?\s*변\s*동\s*원\s*인/)[0];
  var frac = function (a, b) { return Number(b) ? Number(a) / Number(b) : null; };
  var re = /([가-힣]{2,4})((?:\s+(?:-\s*\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+(?:\.\d+)?\s*%|기존|신규|[01](?![\d\/.])))+)/g, m;
  while ((m = re.exec(body))) {
    var name = m[1];
    if (/^(인별|상속전|상속후|감소|증가|비율|비고|기존|신규|합계)$/.test(name)) continue;
    var L = [], dec = null, pct = null, note = '', tk, tre = /(-\s*)?(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?)\s*%|(기존|신규)|(?:^|\s)([01])(?![\d\/.])/g;
    while ((tk = tre.exec(m[2]))) {
      if (tk[2]) { var v = { v: frac(tk[2], tk[3]), txt: tk[2] + '/' + tk[3] }; if (tk[1]) dec = v; else L.push(v); }
      else if (tk[4]) pct = Number(tk[4]);
      else if (tk[5]) note = tk[5];
      else if (tk[6]) L.push({ v: Number(tk[6]), txt: tk[6] });
    }
    if (!L.length) continue;
    var before = (note === '신규' && !dec) ? null : L[0], after = L[L.length - 1];
    if (note === '신규' && L.length === 1) after = L[0];
    var inc = (after ? after.v : 0) - (before ? before.v : 0);
    var row = { 이름: name, 상속전: before ? before.txt : '', 감소: dec ? dec.txt : '', 상속후: after ? after.txt : '', 비율: pct, 비고: note };
    if (inc > 1e-9) row.증가 = (note === '신규' ? L[0].txt : (L.length >= 3 ? L[1].txt : '')) || String(Math.round(inc * 1e6) / 1e6);
    row.증가값 = inc > 1e-9 ? inc : 0;
    r.행.push(row);
  }
  if (!r.행.length) return null;
  var decRow = r.행.filter(function (x) { return x.감소; })[0];
  if (decRow && !r.피상속인) r.피상속인 = decRow.이름;
  var sumInc = r.행.reduce(function (s, x) { return s + (x.증가값 || 0); }, 0);
  if (decRow) { var dv = (function () { var q = /(\d+)\/(\d+)/.exec(decRow.감소); return q ? Number(q[1]) / Number(q[2]) : null; })(); if (dv !== null) { r.검산 = Math.abs(dv - sumInc) < 1e-6 ? '증가 합 = 피상속인 감소 ' + decRow.감소 + ' 일치' : '증가 합 ≠ 피상속인 감소 ' + decRow.감소; if (!/일치$/.test(r.검산)) r.경고.push('⚠ ' + r.검산 + ' — 원문 확인'); } }
  r.받은사람 = r.행.filter(function (x) { return x.증가값 > 0; }).map(function (x) { return x.이름; });
  var md = '### 소유권 변동 현황(상속 지분표)' + (r.원인 ? ' — ' + r.원인 : '') + '\n\n| 이름 | 상속전 | 감소 | 증가 | 상속후 | 비율 | 비고 |\n|---|---|---|---|---|---|---|\n' + r.행.map(function (x) { return '| ' + [x.이름, x.상속전, x.감소, x.증가 || '', x.상속후, x.비율 === null ? '' : x.비율 + '%', x.비고].join(' | ') + ' |'; }).join('\n')
    + (r.검산 ? '\n\n검산: ' + r.검산 : '') + (r.경고.length ? '\n\n' + r.경고.join('\n') : '');
  return { type: 'ownchange', label: r.종류, result: r, md: md };
}

// [2026.10.18 3차 수정 N] 상속인 사이 「상속재산 관리 및 정산에 관한 약정서」 — 협의분할로 한 상속인 명의 등기 + 내부 지분 정산.
//  읽는 것: 피상속인·사망일, 상속인(이름·주민번호/여권번호), 등기 명의 상속인, 관리·처분 대표 상속인, 약정 지분(상속인별).
//  등기 명의와 실제 귀속이 다르다는 사실을 남긴다(협의분할 등기 뒤 지분을 다시 나누면 증여 — 상증법 §4③, 상속인별 상속재산 명세는 협의분할 기준).
function docHeirAgreeParse_(text) {
  var t = String(text || ''), head = t.slice(0, 80).replace(/\s+/g, '');
  if (!(/상속/.test(head) && /약정서/.test(head)) || /분할/.test(head)) return null; // 「상속재산 분할 약정서」는 분할협의서 규칙으로
  var r = { 종류: '상속재산 관리·정산 약정서(상속인 사이)', 상속인: [], 약정지분: [], 경고: [], 참고: [] };
  var j = function (s) { return String(s || '').replace(/\s+/g, ''); };
  var dm = /피\s*상\s*속\s*인\s*망\s*([가-힣]{2,4})/.exec(t); if (dm) r.피상속인 = dm[1];
  var sm = /((?:19|20)\d{2})\s*년?\s*(\d{1,2})\s*월?\s*(\d{1,2})\s*일?[^\n]{0,40}?사\s*망/.exec(t); if (sm && +sm[2] >= 1 && +sm[2] <= 12 && +sm[3] >= 1 && +sm[3] <= 31) r.개시일 = sm[1] + '-' + ('0' + sm[2]).slice(-2) + '-' + ('0' + sm[3]).slice(-2);
  var re = /상\s*속\s*인\s+((?:[가-힣]\s*){2,4}?)\s*서\s*명/g, m;
  while ((m = re.exec(t))) {
    var n = j(m[1]); if (r.상속인.some(function (q) { return q.이름 === n; })) continue;
    var w = t.slice(re.lastIndex, re.lastIndex + 120), rn = /(\d{6})\s*-\s*(\d{7})/.exec(w), pp = /여\s*권\s*번\s*호[\s,:：]*(\w{6,12})/.exec(w);
    r.상속인.push({ 이름: n, 주민번호: rn ? rn[1] + '-' + rn[2] : '', 여권번호: !rn && pp ? pp[1] : '', 외국국적: !rn && /시\s*민\s*권|외\s*국\s*인/.test(w) });
  }
  var sre = /[*＊]\s*[:：]?\s*(\d+)\s*\/\s*(\d+)\s*상\s*속\s*인\s*((?:[가-힣]\s*){2,4})/g;
  while ((m = sre.exec(t))) r.약정지분.push({ 이름: j(m[3]).slice(0, 4), 지분: m[1] + '/' + m[2] });
  var rp = /상\s*속\s*인\s*((?:[가-힣]\s*){2,4}?)\s*(?:은|는)\s*위\s*대\s*상\s*부\s*동\s*산[\s\S]{0,60}?대\s*표/.exec(t); if (rp) r.대표 = j(rp[1]);
  var mm = /상\s*속\s*인\s*((?:[가-힣]\s*){2,4}?)\s*명\s*의\s*로/.exec(t); if (mm) r.명의 = j(mm[1]);
  if (!r.상속인.length && !r.약정지분.length) return null;
  if (r.명의 && r.약정지분.length) r.참고.push('등기 명의는 상속인 ' + r.명의 + ', 내부 약정 지분은 ' + r.약정지분.map(function (q) { return q.이름 + ' ' + q.지분; }).join(' · ') + ' — 협의분할 등기 뒤 지분을 다시 나누면 증여(상증법 §4③), 상속인별 상속재산 명세는 협의분할(등기) 기준');
  var md = '### ' + r.종류 + '\n\n' + [r.피상속인 ? '피상속인: ' + r.피상속인 : '', r.개시일 ? '사망일: ' + r.개시일 : '', r.명의 ? '등기 명의 상속인: ' + r.명의 : '', r.대표 ? '관리·처분 대표: ' + r.대표 : ''].filter(Boolean).join(' · ')
    + (r.상속인.length ? '\n\n| 상속인 | 주민번호 | 비고 |\n|---|---|---|\n' + r.상속인.map(function (q) { return '| ' + q.이름 + ' | ' + (q.주민번호 || '') + ' | ' + (q.여권번호 ? '여권번호 ' + q.여권번호 : '') + (q.외국국적 ? ' 외국 국적' : '') + ' |'; }).join('\n') : '')
    + (r.약정지분.length ? '\n\n약정 지분: ' + r.약정지분.map(function (q) { return q.이름 + ' ' + q.지분; }).join(' · ') : '') + (r.참고.length ? '\n\n' + r.참고.join('\n') : '');
  return { type: 'heiragree', label: r.종류, result: r, md: md };
}

// 한글·숫자 섞인 금액 → 원("일억구천사백만" 194,000,000 · "2억 1700만원" 217,000,000 · "1300만" 13,000,000). 모르는 글자가 있으면 null(지어내지 않음)
function docKrMoney_(s) {
  s = String(s || '').replace(/[\s,]/g, '').replace(/원.*$/, '');
  if (!s) return null;
  var DIG = { 영: 0, 공: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 }, SM = { 십: 10, 백: 100, 천: 1000 }, BG = { 만: 1e4, 억: 1e8, 조: 1e12 };
  var total = 0, sec = 0, num = 0, i = 0, any = false;
  while (i < s.length) {
    var ch = s.charAt(i);
    if (/\d/.test(ch)) { var dm = /^\d+/.exec(s.slice(i)); num = Number(dm[0]); i += dm[0].length; any = true; continue; }
    if (DIG[ch] !== undefined) num = DIG[ch];
    else if (SM[ch]) { sec += (num || 1) * SM[ch]; num = 0; }
    else if (BG[ch]) { total += ((sec + num) || 1) * BG[ch]; sec = 0; num = 0; }
    else return null;
    any = true; i++;
  }
  return any ? total + sec + num : null;
}

function docNdDates_(s) {
  var out = [], m, re = new RegExp(DOC_ND_DATE_RE_.source, 'g');
  while ((m = re.exec(s))) { if (+m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) out.push({ v: ctYmd_(m[1], m[2], m[3]), at: m.index, end: re.lastIndex }); }
  return out;
}

function docNdWon_(n) { return n || n === 0 ? Number(n).toLocaleString('ko-KR') + '원' : ''; }

// ---- 금전소비대차계약서(차용증) ----
//  대여인(채권자)·차용인(채무자)·대여일·원금(한글 금액과 대조)·변제기·이자(무이자/연 이율, 일부만 이자부)·상환 방법·상환 계좌·작성일.
//  당사자·날짜가 빈칸이면 서명 전 초안으로 밝힌다(고객AP). 원금 × 적정이자율(4.6%)과 약정 이자의 차이로 상증법 §41의4 대출이익(연 1천만원 기준)을 참고로 계산한다.
function docLoanParse_(text) {
  var t = String(text || ''), F = t.replace(/\s+/g, ' ').replace(/(^|\s)년\s+월\s+일(?=\s)/g, '$1');
  var r = { 종류: '금전소비대차계약서(차용증)', 대여인: '', 차용인: '', 대여일: '', 원금: null, 원금한글: null, 변제기: '', 이자: { 방식: '' }, 상환방법: '', 상환계좌: null, 작성일: '', 초안: false, 검산: [], 참고: [], 경고: [] };
  var nm = function (re) { var m = re.exec(F); return m ? m[1] : ''; };
  r.대여인 = nm(/(?:대\s*여\s*인|채\s*권\s*자|대\s*주)\s*[:：]?\s*([가-힣]{2,4})\s*\(\s*이\s*하/);
  r.차용인 = nm(/(?:차\s*용\s*인|채\s*무\s*자|차\s*주)\s*[:：]?\s*([가-힣]{2,4})\s*\(\s*이\s*하/);
  // 서명란 성명(대여인·채권자 칸이 먼저인 서식) — 본문 이름과 대조
  var sig = [], sm, sre = /성\s*명\s*[:：]\s*([가-힣]{2,4})(?![가-힣])/g;
  while ((sm = sre.exec(F))) sig.push(sm[1]);
  if (sig.length >= 2) {
    if (!r.대여인) r.대여인 = sig[0];
    if (!r.차용인) r.차용인 = sig[1];
    if (sig.indexOf(r.대여인) === -1 || sig.indexOf(r.차용인) === -1) r.경고.push('⚠ 본문 당사자(' + r.대여인 + '·' + r.차용인 + ')와 서명란 성명(' + sig.join('·') + ')이 다름 — 원문 확인');
  }
  var blankSig = /성\s*명\s*[:：]/.test(F) && !sig.length, blankDate = /(?:^|\s)20\s+년\s+월\s+일/.test(t.replace(/\s+/g, ' '));
  // 원금 — 대여금·차용금액 칸 뒤 첫 금액(100만원 이상), 칸 이름이 금액 뒤에 오는 글자층이면 첫 금액
  var nums = [], m, nre = /(\d{1,3}(?:,\d{3})+)(?![\d,])/g;
  while ((m = nre.exec(F))) { var v = ctNum_(m[1]); if (v >= 1000000) nums.push({ v: v, at: m.index }); }
  var li = F.search(/대\s*여\s*금|차\s*용\s*금\s*액|차\s*용\s*금|원\s*금|대\s*출\s*금/);
  var pv = nums.filter(function (x) { return li < 0 || x.at > li; })[0] || nums[0];
  if (pv) r.원금 = pv.v; else r.경고.push('⚠ 원금(대여금)을 읽지 못함 — 원문 확인');
  m = /금\s*([일이삼사오육칠팔구십백천만억조]{2}[일이삼사오육칠팔구십백천만억조\s]{0,28}?)\s*원/.exec(F);
  if (m) {
    r.원금한글 = docKrMoney_(m[1]);
    if (r.원금 && r.원금한글 && r.원금한글 !== r.원금) r.경고.push('⚠ 한글 금액 "' + m[1].replace(/\s+/g, '') + '"(' + docNdWon_(r.원금한글) + ') ≠ 숫자 금액 ' + docNdWon_(r.원금) + ' — 어느 쪽이 맞는지 원문·송금 내역으로 확인');
    else if (r.원금 && r.원금한글) r.검산.push('한글 금액 = 숫자 금액 ' + docNdWon_(r.원금));
  }
  // 대여일·변제기 — 표 머리(대여일자 | 대여금 | 대여기한)가 값보다 먼저 나오면 값 날짜를 머리 순서대로
  var D = docNdDates_(F);
  var lend = /(?:대\s*여|차\s*용|대\s*출)\s*일\s*자?|차\s*용\s*일/.exec(F), due = /대\s*여\s*기\s*한|원\s*금\s*변\s*제\s*기|변\s*제\s*기\s*(?:일|한)?|상\s*환\s*기\s*(?:일|한)|만\s*기\s*일/.exec(F);
  var after = function (pos, span) { return D.filter(function (d) { return d.at >= pos && d.at - pos <= span; })[0]; };
  if (lend && due && due.index > lend.index && !D.some(function (d) { return d.at > lend.index && d.at < due.index; })) {
    var hd = D.filter(function (d) { return d.at > due.index; });
    if (hd[0]) r.대여일 = hd[0].v;
    if (hd[1] && hd[1].v > (hd[0] || {}).v) r.변제기 = hd[1].v;
  } else {
    if (lend) { var d1 = after(lend.index + lend[0].length, 30); if (d1) r.대여일 = d1.v; }
    if (due) { var d2 = after(due.index + due[0].length, 30); if (d2) r.변제기 = d2.v; }
  }
  if (!r.대여일) {
    var ym = /((?:19|20)\d{2})\s*년?\s+(\d{1,2})\s*월?\s*,?\s*(?:일\s*)?상\s*기\s*금\s*액/.exec(F);
    r.경고.push('⚠ 대여(차용)일을 읽지 못함' + (ym ? '(' + ym[1] + '년 ' + Number(ym[2]) + '월까지만 적혀 있고 일(日)이 빈칸)' : '') + ' — 송금일로 확인');
  }
  var sgn = /(?:보\s*관|증\s*명)\s*한\s*다\s*\.?/g, lastS = -1; // 맺음말(보관·증명한다) 뒤 날짜만 — 본문 조항 "확약한다" 뒤 날짜는 변제기일 수 있다(고객AP)
  while ((m = sgn.exec(F))) lastS = sgn.lastIndex;
  if (lastS >= 0) { var d3 = after(lastS, 40); if (d3 && d3.v !== r.변제기) r.작성일 = d3.v; }
  // 이자 — 무이자 / 연 이율(일부 금액에만: "2억 1700만원을 제외한 1300만원에 대한 이자는 연 4.6%(총액 782,000원)")
  var rm = /연\s*(\d{1,2}(?:\.\d{1,3})?)\s*%/.exec(F);
  var ex = /([\d억천백십만,\s]{2,24}원?)\s*을\s*제\s*외\s*한\s*([\d억천백십만,\s]{2,24}원?)\s*에\s*대\s*한\s*이\s*자/.exec(F);
  var tot = /총\s*액\s*([\d,]{3,})\s*원/.exec(F);
  if (rm) {
    var I = r.이자; I.방식 = '연 ' + rm[1] + '%'; I.연이율 = Number(rm[1]);
    if (ex) { I.무이자원금 = docKrMoney_(ex[1]); I.이자부원금 = docKrMoney_(ex[2]); I.방식 += '(일부 금액만 이자부)'; }
    else if (!/무\s*이\s*자/.test(F)) I.이자부원금 = r.원금;
    if (tot) I.연이자총액 = ctNum_(tot[1]);
    if (I.무이자원금 && I.이자부원금 && r.원금) {
      if (I.무이자원금 + I.이자부원금 === r.원금) r.검산.push('무이자 ' + docNdWon_(I.무이자원금) + ' + 이자부 ' + docNdWon_(I.이자부원금) + ' = 원금 ' + docNdWon_(r.원금));
      else r.경고.push('⚠ 무이자 ' + docNdWon_(I.무이자원금) + ' + 이자부 ' + docNdWon_(I.이자부원금) + ' ≠ 원금 ' + docNdWon_(r.원금) + ' — 원문 확인');
    }
    if (I.이자부원금 && I.연이자총액) {
      var expI = Math.round(I.이자부원금 * I.연이율 / 100);
      if (expI === I.연이자총액) r.검산.push('이자부 원금 ' + docNdWon_(I.이자부원금) + ' × 연 ' + I.연이율 + '% = 이자 총액 ' + docNdWon_(I.연이자총액));
      else {
        var back = Math.round(I.연이자총액 * 100 / I.연이율);
        r.참고.push('이자 조항 금액이 서로 안 맞음: 이자 총액 ' + docNdWon_(I.연이자총액) + ' ≠ 이자부 원금 ' + docNdWon_(I.이자부원금) + ' × 연 ' + I.연이율 + '% = ' + docNdWon_(expI) + ' — 총액으로 거꾸로 계산하면 이자부 원금 ' + docNdWon_(back) + (r.원금 && back < r.원금 ? '(무이자 부분 ' + docNdWon_(r.원금 - back) + ')' : '') + '. 조항의 금액 중 어느 쪽이 맞는지 원문·실제 이자 입금으로 확인');
      }
    }
  } else if (/무\s*이\s*자/.test(F)) { r.이자.방식 = '무이자'; r.이자.연이율 = 0; r.이자.이자부원금 = 0; r.이자.무이자원금 = r.원금; }
  else r.경고.push('이자 조건을 읽지 못함 — 원문 확인');
  // 상환 방법·계좌
  var lump = /만\s*기\s*일?\s*까\s*지\s*(?:전\s*액\s*)?(?:일\s*시\s*)?상\s*환|일\s*시\s*상\s*환/.test(F);
  m = /매\s*월\s*(?:말\s*)?[^.]{0,12}?(\d[\d,]*)\s*(만)?\s*원\s*씩/.exec(F);
  if (m) r.상환방법 = '매월 ' + docNdWon_(ctNum_(m[1]) * (m[2] ? 10000 : 1)) + '씩 분할 상환' + (lump ? ' · 잔액 만기 일시상환' : '');
  else if (/분\s*할\s*상\s*환/.test(F)) r.상환방법 = '매월 분할 상환(금액 칸 글자 순서가 섞여 금액 못 읽음 — 원문 확인)' + (lump ? ' · 잔액 만기 일시상환' : '');
  else if (lump) r.상환방법 = '만기 일시상환';
  if (/원\s*리\s*금\s*을\s*매\s*월|이\s*자\s*(?:는|를)?\s*매\s*월/.test(F)) r.상환방법 = (r.상환방법 ? r.상환방법 + ' · ' : '') + '이자(원리금) 매월 입금';
  var ai = F.search(/계\s*좌/);
  if (ai >= 0) {
    var seg = F.slice(Math.max(0, ai - 60), ai + 140);
    var am = /(\d{2,6}(?:\s*[-–]\s*|\s+)\d{2,6}\s*[-–]\s*\d{2,7}(?:\s*[-–]\s*\d{1,4})?)/.exec(seg);
    var bm = /(KB\s*국\s*민|국\s*민|신\s*한|우\s*리|하\s*나|농\s*협|기\s*업|우\s*체\s*국|새\s*마\s*을|신\s*협|수\s*협|카\s*카\s*오|SC\s*제\s*일|씨\s*티|부\s*산|대\s*구|경\s*남|광\s*주|전\s*북|제\s*주|케\s*이)\s*(?:은\s*행)?/.exec(seg);
    var hm = /예\s*금\s*주\s*[:：]?\s*([가-힣](?:\s?[가-힣]){1,3})(?![가-힣])/.exec(seg) || /은\s*행\s*,\s*([가-힣]{2,4})\s*,/.exec(seg);
    if (am) r.상환계좌 = { 은행: bm ? bm[1].replace(/\s+/g, '') : '', 계좌: am[1].replace(/\s*[-–]\s*|\s+/g, '-'), 예금주: hm ? hm[1].replace(/\s+/g, '') : '' };
    if (r.상환계좌 && r.상환계좌.예금주 && r.대여인 && r.상환계좌.예금주 !== r.대여인) r.참고.push('상환 계좌 예금주 ' + r.상환계좌.예금주 + ' ≠ 대여인 ' + r.대여인 + ' — 실제 채권자가 누구인지 확인');
  }
  if (blankSig || blankDate) { r.초안 = true; r.경고.push('⚠ 당사자 성명' + (blankDate ? '·작성일' : '') + '이 빈칸 — 서명 전 초안으로 보임(실제 차용 증빙은 서명된 원본과 통장 송금으로 확인)'); }
  if (!r.대여인 && !r.초안) r.경고.push('⚠ 대여인(채권자)을 읽지 못함 — 원문 확인');
  if (!r.차용인 && !r.초안) r.경고.push('⚠ 차용인(채무자)을 읽지 못함 — 원문 확인');
  if (r.상환계좌 && r.상환계좌.예금주 && !r.대여인) r.참고.push('채권자 칸은 빈칸 — 상환 계좌 예금주(' + r.상환계좌.예금주 + ')가 채권자로 보임(확인 필요)');
  // 상증법 §41의4 — 1억원 이상을 무상·저리로 빌리면 (원금 × 적정이자율 − 실제 이자)가 연 1천만원 이상일 때 그 이익이 증여(1년마다 새로 계산, §41의4②)
  if (r.원금 && r.이자.방식) {
    var fair = Math.round(r.원금 * DOC_LOAN_FAIR_RATE_ / 100);
    var paidA = r.이자.연이자총액 || (r.이자.이자부원금 && r.이자.연이율 ? Math.round(r.이자.이자부원금 * r.이자.연이율 / 100) : 0);
    var paidB = r.이자.이자부원금 && r.이자.연이율 ? Math.round(r.이자.이자부원금 * r.이자.연이율 / 100) : paidA;
    var gainA = fair - paidA, gainB = fair - paidB;
    var verdict = function (g) { return g >= 10000000 ? '1천만원 이상 → 그 이익이 증여재산' : '1천만원 미만 → 증여 아님'; };
    var line = '대출이익(상증법 §41의4, 적정이자율 ' + DOC_LOAN_FAIR_RATE_ + '%): 원금 ' + docNdWon_(r.원금) + ' × ' + DOC_LOAN_FAIR_RATE_ + '% = ' + docNdWon_(fair) + ' − 약정 이자 ' + docNdWon_(paidA) + ' = 연 ' + docNdWon_(gainA) + '(' + verdict(gainA) + ')';
    if (gainB !== gainA) line += ' / 조항 금액으로 계산한 이자 ' + docNdWon_(paidB) + '이면 연 ' + docNdWon_(gainB) + '(' + verdict(gainB) + ')';
    if (r.원금 < 100000000) line = '원금 1억원 미만 — 대출이익 증여(§41의4)는 연 이익 1천만원 기준이라 대개 해당 없음(' + line + ')';
    if ((gainA >= 10000000) !== (gainB >= 10000000)) r.경고.push('⚠ ' + line + ' — 이자 조항 금액에 따라 판정이 갈림');
    else r.참고.push(line + ' — 약정대로 실제 이자를 냈는지 통장으로 확인. 1년마다 새로 계산(§41의4②)');
  }
  return r;
}

// ---- 재산조회 회보서(유형자산: 어선·차량·건축물·토지) ----
//  구역마다 "소유내역이 존재하지 않습니다"면 없음, 건축물 줄은 대장종류·대지위치·건물명·동·호·변동원인·지분·도로명·주용도·면적·변동일자로 쪼갠다.
//  같은 호실이 지분 줄 여럿(1/2 + 1/2)이면 한 물건으로 묶어 지분을 더하고 줄마다 취득(변동)일을 남긴다(고객AO: 역삼 909호 2008·2010 각 1/2).
function docPropQueryParse_(text) {
  var t = String(text || '');
  var r = { 종류: '재산조회 회보서(유형자산)', 소유자: '', 구역: [], 물건: [], 참고: [], 경고: [] };
  var m = /([가-힣]{2,4})\s*\(\s*\d{6}\s*-/.exec(t); if (m) r.소유자 = m[1];
  // [2026.10.18 정밀분석 07_4·11] 재산조회 "통합처리" 결과(구청 출력)는 토지 구역 제목이 "지적전산자료 조회결과"다(고객B 재산조회서) — 같은 토지 구역으로 본다.
  //  안내 문구 속 "…조회되는 건축물 정보 조회내역을 제공합니다"는 구역 제목이 아니다(빈 구역으로 ⚠가 붙었다)
  var heads = [], hre = /(어\s*선|차\s*량|건\s*축\s*물|토\s*지|부\s*동\s*산)\s*정\s*보\s*조\s*회\s*내\s*역|(지\s*적\s*전\s*산\s*자\s*료)\s*조\s*회\s*결\s*과/g;
  while ((m = hre.exec(t))) { if (/되는\s*$/.test(t.slice(Math.max(0, m.index - 8), m.index))) continue; heads.push({ k: m[2] ? '토지' : m[1].replace(/\s+/g, ''), at: m.index, end: hre.lastIndex }); }
  heads.forEach(function (h, i) {
    var seg = t.slice(h.end, i + 1 < heads.length ? heads[i + 1].at : t.length);
    var z = { 구분: h.k, 없음: /소\s*유\s*내\s*역\s*이\s*존\s*재\s*하\s*지\s*않/.test(seg), 줄: [] };
    if (!z.없음 && h.k === '건축물') z.줄 = docPropQueryBldRows_(seg);
    else if (!z.없음 && h.k === '토지') { var lq = docPropQueryLandRows_(seg); z.줄 = lq.rows; lq.notes.forEach(function (x) { r.참고.push(x); }); }
    else if (!z.없음 && h.k === '차량') { var cr = seg.match(/\d{2,3}\s*[가-힣]\s*\d{4}/g) || []; z.줄 = cr.map(function (x) { return { 차량번호: x.replace(/\s+/g, '') }; }); }
    if (!z.없음 && !z.줄.length) r.경고.push('⚠ ' + h.k + ' 구역에 소유 줄이 있는 것 같은데 칸을 읽지 못함 — 원문 확인');
    r.구역.push(z);
  });
  // 같은 호실(대지위치·동·호가 같음) 줄을 한 물건으로 — 지분을 더한다
  var frac = function (s) { var q = /(\d+)\s*\/\s*(\d+)/.exec(String(s || '')); return q && +q[2] ? [+q[1], +q[2]] : null; };
  var gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
  (r.구역.filter(function (z) { return z.구분 === '건축물'; })[0] || { 줄: [] }).줄.forEach(function (row) {
    var key = String(row.대지위치 || '').replace(/\s+/g, '') + '|' + (row.동 || '') + '|' + (row.호 || '');
    var o = r.물건.filter(function (x) { return x._k === key; })[0];
    if (!o) { o = { _k: key, 구분: '건축물', 대장: row.대장, 소재지: row.대지위치, 도로명: row.도로명, 명칭: row.명칭, 동: row.동, 호: row.호, 용도: row.용도, 면적: row.면적, 지분합: '', 줄: [] }; r.물건.push(o); }
    o.줄.push({ 지분: row.지분, 원인: row.원인, 일자: row.일자 });
  });
  // 토지 줄(지적전산자료) — 필지마다 한 물건. 지분은 회보에 없고 "공동소유(공유인수 n)"만 나오면 지분은 비워 둔다(등기부·대장으로 확인)
  r.구역.filter(function (z) { return z.구분 === '토지'; }).forEach(function (z) {
    z.줄.forEach(function (row) { r.물건.push({ 구분: '토지', 소재지: row.소재지, 용도: row.지목, 면적: row.면적, 공유인수: row.공유인수 || null, 유형: row.유형 || '', 개별지가: row.개별지가 || null, 지분합: '', 줄: [{ 지분: row.유형 === '단독소유' ? '1/1' : '', 원인: row.원인 || '', 일자: row.일자 || '' }] }); });
  });
  r.물건.forEach(function (o) {
    var n = 0, d = 1, ok = true;
    o.줄.forEach(function (q) { var f = frac(q.지분); if (!f) { ok = false; return; } n = n * f[1] + f[0] * d; d = d * f[1]; var g = gcd(n, d); n /= g; d /= g; });
    o.지분합 = ok ? (n === d ? '1/1(전부)' : n + '/' + d) : '';
    if (o.줄.length > 1) r.참고.push((o.명칭 || o.소재지) + (o.호 ? ' ' + o.호 + '호' : '') + ' — 같은 호실 줄 ' + o.줄.length + '개: ' + o.줄.map(function (q) { return (q.지분 || '지분?') + '(' + (q.일자 || '날짜?') + ' ' + (q.원인 || '') + ')'; }).join(' + ') + (o.지분합 ? ' = ' + o.지분합 : '') + ' — 한 물건(취득일이 지분마다 다름)');
    if (ok && n > d) r.경고.push('⚠ ' + (o.명칭 || o.소재지) + ' 지분 합 ' + n + '/' + d + '이 1을 넘음 — 원문 확인');
    delete o._k;
  });
  return r;
}

function docPropQueryBldRows_(seg) {
  var F = String(seg || '').replace(/\s+/g, ' ');
  // 줄 나누기 — 대장종류 값(전유부·일반·총괄표제부·표제부)이 줄 머리
  // [2026.10.18 정밀분석 07_4] 재산조회 통합처리 결과는 대장종류가 "일반건축물"로 붙어 나온다(고객B 사당동 000-00) — 그 꼴도 줄 머리로
  var cuts = [], m, cre = /(?:^|\s)(전\s*유\s*부|총\s*괄\s*표\s*제\s*부|표\s*제\s*부|일\s*반)(?:\s*건\s*축\s*물)?(?=\s)/g;
  while ((m = cre.exec(F))) cuts.push({ at: m.index, k: m[1].replace(/\s+/g, '') });
  var SIDO = '(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[가-힣]*';
  var jre = new RegExp('(' + SIDO + '\\s+[가-힣]+(?:시|군|구)(?:\\s+[가-힣]+(?:구|시|군))?\\s+[가-힣0-9]+(?:동|읍|면|리|가)\\s*(?:산\\s*)?\\d+(?:-\\d+)?)');
  var rre = new RegExp('(' + SIDO + '\\s+[가-힣]+(?:시|군|구)[^가-힣]{0,2}[가-힣0-9\\s]*?(?:로|길)\\s*\\d+(?:-\\d+)?(?:\\s*\\([가-힣0-9,\\s]+\\))?)');
  var rows = [];
  cuts.forEach(function (c, i) {
    var s = F.slice(c.at, i + 1 < cuts.length ? cuts[i + 1].at : F.length);
    var row = { 대장: c.k };
    var j = jre.exec(s); if (j) row.대지위치 = j[1].trim();
    var rd = rre.exec(s.replace(j ? j[1] : '', '')); if (rd) row.도로명 = rd[1].trim();
    var w = /(?:^|\s)(\d{1,6}\s*\/\s*\d{1,6})(?=\s|$)/.exec(s); if (w) row.지분 = w[1].replace(/\s+/g, '');
    var dt = /(?:^|\s)((?:19|20)\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=\s|$)/.exec(s); if (dt) row.일자 = dt[1] + '-' + dt[2] + '-' + dt[3];
    var cz = /(소\s*유\s*권\s*이\s*전|소\s*유\s*권\s*보\s*존|등\s*기\s*명\s*의\s*인\s*표\s*시\s*변\s*경|신\s*규\s*등\s*록|상\s*속|증\s*여|매\s*매|신\s*축|분\s*할|합\s*병)/.exec(s); if (cz) row.원인 = cz[1].replace(/\s+/g, '');
    var us = /(업무시설|공동주택|단독주택|다가구주택|다세대주택|연립주택|아파트|오피스텔|제\s*[12]\s*종\s*근린생활시설|근린생활시설|판매시설|숙박시설|공장|창고시설|교육연구시설|노유자시설|의료시설)\s+(\d{1,6}(?:\.\d{1,3})?)(?=\s|$)/.exec(s);
    if (us) { row.용도 = us[1].replace(/\s+/g, ''); row.면적 = Number(us[2]); }
    var dg = /(?:^|\s)(\d{1,4})\s*동(?=\s|$)/.exec(s); if (dg) row.동 = dg[1];
    var ho = /(?:^|\s)(\d{1,4})\s*호?(?=\s+(?:소\s*유\s*권|등\s*기|신\s*규|상\s*속|증\s*여|매\s*매|신\s*축))/.exec(s); if (ho) row.호 = ho[1];
    // 건물 명칭 — 대지위치 바로 뒤부터 동·호·변동원인 앞까지(줄바꿈으로 갈라진 "역삼SK허브 블루" → "역삼SK허브블루")
    if (j) {
      var rest = s.slice(s.indexOf(j[1]) + j[1].length), stop = rest.search(/(?:^|\s)\d{1,4}\s*(?:동|호)?(?=\s+(?:\d{1,4}\s*호|소\s*유\s*권|등\s*기|신\s*규|상\s*속|증\s*여|매\s*매|신\s*축))|(?:^|\s)\d{1,4}\s*동(?=\s)/);
      var nmx = (stop >= 0 ? rest.slice(0, stop) : rest.slice(0, 30)).replace(/\s+/g, '');
      if (nmx && !/\d{6}-/.test(nmx) && nmx.length <= 30) row.명칭 = nmx;
    }
    if (row.대지위치 || row.지분) rows.push(row);
  });
  return rows;
}

// [2026.10.18 정밀분석 07_4] 지적전산자료 조회결과(재산조회 통합처리의 토지 구역) — 줄마다 "변동일자 · 토지소재 · 지번 · 지목 · 면적 · 공유인수 · … · 개별지가 · 변동원인 · 유형".
//  집합건물 대지권 줄("… 321동 3층 302호 대 176010.00 56.104/176010")은 건물 물건의 대지권이라 따로 세지 않고 참고로만(같은 재산을 두 번 세지 않게)
function docPropQueryLandRows_(seg) {
  var F = String(seg || '').replace(/\s+/g, ' '), rows = [], notes = [];
  var SIDO = '(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[가-힣]*';
  var num = function (s) { s = String(s || ''); if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); return Number(s.replace(/,/g, '')); }; // 글자인식이 소수점을 쉼표로("150,00")
  var re = new RegExp('((?:19|20)\\d{2}-\\d{2}-\\d{2})\\s+(' + SIDO + '\\s+[가-힣]+(?:시|군|구)(?:\\s+[가-힣]+(?:구|시|군))?(?:\\s+[가-힣]+(?:읍|면))?\\s+[가-힣0-9]+(?:동|리|가))\\s+(산?\\s*\\d{1,5}(?:-\\d{1,5})?)\\s+(' + LD_JIMOK_ + ')\\s+(\\d[\\d,]*(?:\\.\\d{1,2})?)(?:\\s+(\\d{1,3})(?=\\s))?', 'g'), m, hits = [];
  while ((m = re.exec(F))) hits.push({ m: m, at: m.index, end: re.lastIndex });
  hits.forEach(function (h, i) {
    var m2 = h.m, tail = F.slice(h.end, i + 1 < hits.length ? hits[i + 1].at : Math.min(F.length, h.end + 260));
    var row = { 일자: m2[1], 소재지: m2[2].trim() + ' ' + m2[3].replace(/\s+/g, ''), 지목: m2[4], 면적: num(m2[5]), 공유인수: m2[6] ? Number(m2[6]) : null };
    var pv = /(?:^|\s)(\d{1,3}(?:,\d{3}){1,})(?=\s)/.exec(tail); if (pv) row.개별지가 = num(pv[1]);
    var cz = /(소\s*유\s*권\s*이\s*전|소\s*유\s*권\s*보\s*존|상\s*속|증\s*여|매\s*매|신\s*규\s*등\s*록|분\s*할|합\s*병)/.exec(tail); if (cz) row.원인 = cz[1].replace(/\s+/g, '');
    var ty = /(공\s*동\s*소\s*유|부\s*분\s*소\s*유|단\s*독\s*소\s*유)/.exec(tail); if (ty) row.유형 = ty[1].replace(/\s+/g, '');
    rows.push(row);
  });
  var dj = new RegExp('(' + SIDO + '\\s+[가-힣]+(?:시|군|구)\\s+[가-힣0-9]+(?:동|리|가))\\s+([^\\d]{0,30}?)\\s*(\\d{1,5}(?:-\\d{1,5})?)\\s+(?:\\d{5,12}\\s+)?(\\d{1,4})\\s*동\\s*(\\d{1,3})\\s*층\\s*([A-Z]?\\d{1,5})\\s*호\\s+(' + LD_JIMOK_ + ')\\s+([\\d.,]+)\\s+(\\d[\\d.]*\\s*\\/\\s*\\d[\\d.]*)', 'g');
  while ((m = dj.exec(F))) notes.push('지적전산자료 집합건물 대지권: ' + m[1] + ' ' + m[3] + (m[2].trim() ? ' ' + m[2].trim() : '') + ' ' + m[4] + '동 ' + m[6] + '호 — 대지 ' + m[8] + '㎡ 중 대지권비율 ' + m[9].replace(/\s+/g, '') + '(건물 물건의 대지권 — 따로 세지 않음)');
  return { rows: rows, notes: notes };
}

// ---- 임대차계약 신고이력 확인서(민간임대주택법 시행규칙 별지 제23호의2) ----
//  주택마다(소재지·건설/매입·등록 중/말소·종류·유형·전용면적·임대개시일) 계약 줄(순번·개시일·종료일·보증금·월세·인상률)로 쪼갠다.
//  인상률이 5%를 넘는 줄, 보증금·월세가 그대로인데 인상률이 있는 줄은 ⚠, 앞 계약이 끝나기 전 새 계약은 참고로 밝힌다.
function docLeaseHistParse_(text) {
  var t = String(text || '');
  var r = { 종류: '임대차계약 신고이력 확인서', 임대사업자: '', 공동사업자: [], 발급일: '', 주택: [], 참고: [], 경고: [] };
  var CK = '\\[\\s*[^\\]\\s]\\s*\\]\\s*';
  var pick = function (s, opts) { var m = new RegExp(CK + '(' + opts + ')').exec(s); return m ? m[1].replace(/\s+/g, '') : ''; };
  var F = t.replace(/\s+/g, ' ');
  var nmRe = /성\s*명\s+([가-힣]{2,4})\s+주\s*민/g, m;
  while ((m = nmRe.exec(F))) { if (!r.임대사업자) r.임대사업자 = m[1]; else if (r.공동사업자.indexOf(m[1]) === -1 && m[1] !== r.임대사업자) r.공동사업자.push(m[1]); }
  var ism = /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:[가-힣]+(?:도|시)\s*)?[가-힣]*(?:시장|군수|구청장)/.exec(F); if (ism) r.발급일 = ctYmd_(ism[1], ism[2], ism[3]);
  var hs = [], hre = /민\s*간\s*임\s*대\s*주\s*택\s*의\s*소\s*재\s*지/g;
  while ((m = hre.exec(F))) hs.push({ at: m.index, end: hre.lastIndex });
  var rowRe = /(?:^|\s)(\d{1,2})\s+((?:19|20)\d{2}-\d{2}-\d{2})\s+((?:19|20)\d{2}-\d{2}-\d{2})\s+((?:\d+\s*년\s*)?(?:\d+\s*개월\s*)?(?:\d+\s*일)?)\s*(\d{1,3}(?:,\d{3})*|0)\s+(\d{1,3}(?:,\d{3})*|0)\s+(-?\d{1,3}(?:\.\d{1,2})?)\s*%/g;
  hs.forEach(function (h, i) {
    var s = F.slice(h.end, i + 1 < hs.length ? hs[i + 1].at : F.length);
    var loc = /^\s*(.+?)\s+주\s*택\s*구\s*분/.exec(s);
    var o = { 소재지: loc ? loc[1].trim() : '', 구분: pick(s, '건\\s*설|매\\s*입'), 상태: pick(s, '등\\s*록\\s*중|말\\s*소'), 종류: pick(s, '공공지원민간임대주택|장기일반민간임대주택|단기민간임대주택|준공공임대주택|기업형임대주택'), 유형: pick(s, '단독주택|다가구주택|아파트\\(도시형생활주택\\)|아파트|연립주택|다세대주택|기숙사|오피스텔'), 전용면적: null, 임대개시일: '', 계약: [], 참고: [] };
    var am = /전\s*용\s*면\s*적\s*\(?\s*㎡?\s*\)?\s*(\d{1,4}(?:\.\d{1,3})?)/.exec(s); if (am) o.전용면적 = Number(am[1]);
    var sm2 = /임\s*대\s*개\s*시\s*일\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(s); if (sm2) o.임대개시일 = sm2[1];
    var rm2, rr = new RegExp(rowRe.source, 'g'), seen = {};
    while ((rm2 = rr.exec(s))) {
      var k = rm2[1] + rm2[2];
      if (seen[k]) continue; seen[k] = 1;
      o.계약.push({ 순번: Number(rm2[1]), 개시일: rm2[2], 종료일: rm2[3], 기간: rm2[4].replace(/\s+/g, ' ').trim(), 보증금: ctNum_(rm2[5]) || 0, 월세: ctNum_(rm2[6]) || 0, 인상률: Number(rm2[7]) });
    }
    o.계약.sort(function (a, b) { return a.순번 - b.순번; });
    o.계약.forEach(function (c, k) {
      if (c.인상률 > 5) r.경고.push('⚠ ' + (o.소재지 || '주택') + ' ' + c.순번 + '번 계약(' + c.개시일 + ') 인상률 ' + c.인상률 + '% — 5% 초과(민간임대주택법 §44② 증액 상한, 임대주택 세제 특례 요건 — 소득세법 시행령 §155⑳·§167의3, 조특법 §97의3)');
      if (!k) return;
      var p = o.계약[k - 1];
      if (c.인상률 > 0 && c.보증금 <= p.보증금 && c.월세 <= p.월세) r.경고.push('⚠ ' + (o.소재지 || '주택') + ' ' + c.순번 + '번 계약 — 보증금·월세가 앞 계약보다 늘지 않았는데 인상률 ' + c.인상률 + '% — 원문 확인');
      if (c.개시일 < p.종료일) o.참고.push(c.순번 + '번 계약(' + c.개시일 + ')이 앞 계약 종료일(' + p.종료일 + ') 전에 시작 — 중도 재계약·갱신 시점 확인');
    });
    if (!o.계약.length) r.경고.push('⚠ ' + (o.소재지 || '주택') + ' 계약 줄을 읽지 못함 — 원문 확인');
    if (o.상태 === '말소') o.참고.push('등록 말소 — 말소일은 이 확인서에 없음(임대사업자 등록증 변경 이력·말소 신고서로 확인)');
    r.주택.push(o);
  });
  if (!r.주택.length) r.경고.push('⚠ 임대주택 소재지 칸을 찾지 못함 — 원문 확인');
  return r;
}

// ---- 토지등 수용사실 확인서(양도소득세 신고용) ----
//  사업시행자·양도자·사업명·근거법령·사업인정 고시일·고시번호, 보상금 지급 내용(총·현금·채권·대토), 필지 줄(소재지·지번·공부/실제 지목·면적·보상금·
//  보상금 수령일·등기 접수일·산정 기준일). 필지 합 = 총보상액 검산. 양도일 후보 = 보상금 수령일·등기 접수일 중 빠른 날(소득세법 시행령 §162①7호).
function docExpropCertParse_(text) {
  var t = String(text || ''), F = t.replace(/\s+/g, ' ');
  var r = { 종류: '토지등 수용사실 확인서', 사업시행자: '', 양도자: '', 사업명: '', 근거법령: '', 사업인정고시일: '', 고시번호: '', 총보상액: null, 현금보상액: null, 채권보상액: 0, 대토보상액: 0, 필지: [], 필지합계: 0, 검산: [], 양도일후보: '', 양도일근거: '', 참고: [], 경고: [] };
  var m = /사\s*업\s*시\s*행\s*자[\s\S]{0,80}?전\s*화\s*번\s*호\s+([가-힣()㈜]{2,20}?)(?=\s)/.exec(F); if (m) r.사업시행자 = m[1];
  m = /양\s*도\s*자\s+([가-힣]{2,4})(?=\s)/.exec(F); if (m) r.양도자 = m[1];
  m = /고\s*시\s*번\s*호\s+([^「]{4,120}?)\s*「/.exec(F); if (m && /사업|공사|개설|도로|택지|지구|단지|정비|철도|하천/.test(m[1])) r.사업명 = m[1].trim();
  m = /「\s*([^」]{2,40}?)\s*」\s*(제\s*\d+\s*조(?:\s*의\s*\d+)?)?/.exec(F); if (m) r.근거법령 = '「' + m[1].replace(/\s+/g, ' ') + '」' + (m[2] ? ' ' + m[2].replace(/\s+/g, '') : '');
  var pn = /사\s*업\s*인\s*정\s*고\s*시\s*일/.exec(F);
  if (pn) { var dd = docNdDates_(F.slice(pn.index)); if (dd[0]) r.사업인정고시일 = dd[0].v; }
  m = /([가-힣]{1,10}\s*고\s*시\s*제?\s*\d{2,4}\s*[-–]\s*\d+\s*호)/.exec(F); if (m) r.고시번호 = m[1].replace(/\s+/g, ' ');
  var pi = F.search(/보\s*상\s*금\s*지\s*급\s*내\s*용/), oi = F.search(/물\s*건\s*별/);
  if (pi >= 0) {
    var blk = F.slice(pi, oi > pi ? oi : pi + 400), amts = (blk.match(/\d{1,3}(?:,\d{3})+/g) || []).map(ctNum_);
    if (amts[0]) r.총보상액 = amts[0];
    if (amts[1]) r.현금보상액 = amts[1];
    if (amts.length > 2) r.경고.push('⚠ 보상금 지급 내용에 금액이 ' + amts.length + '개(채권·대토 보상 포함 가능) — 칸 확인');
    else if (r.총보상액 && r.현금보상액 === r.총보상액) r.검산.push('총 보상액 = 현금보상액 ' + docNdWon_(r.총보상액) + '(채권·대토 보상 없음)');
  }
  var JM = '(?:임야|공장용지|학교용지|주차장|주유소용지|창고용지|도로|철도용지|제방|하천|구거|유지|양어장|수도용지|공원|체육용지|유원지|종교용지|사적지|묘지|잡종지|과수원|목장용지|광천지|염전|대|전|답|과|목|임|광|염|장|학|차|주|창|도|철|제|천|구|유|양|수|공|체|원|종|사|묘|잡)';
  var rowRe = new RegExp('\\[\\s*(토\\s*지|건\\s*물|지\\s*장\\s*물|물\\s*건)\\s*\\]\\s*(.+?)\\s+(' + JM + ')\\s+(' + JM + ')\\s+(\\d{1,7}(?:\\.\\d{1,2})?)\\s+(\\d{1,3}(?:,\\d{3})+)((?:\\s+(?:19|20)\\d{2}\\.\\s?\\d{2}\\.\\s?\\d{2})*)', 'g');
  var body = oi >= 0 ? F.slice(oi) : F;
  while ((m = rowRe.exec(body))) {
    var ds = (m[7].match(/(?:19|20)\d{2}\.\s?\d{2}\.\s?\d{2}/g) || []).map(function (x) { var q = x.replace(/\s/g, '').split('.'); return q[0] + '-' + q[1] + '-' + q[2]; });
    var lot = /([가-힣]+(?:동|리|읍|면|가))\s*(산\s*)?(\d+(?:-\d+)?)(?:\s*\(\s*(\d+(?:-\d+)?)\s*\))?/.exec(m[2]);
    var row = { 구분: m[1].replace(/\s+/g, ''), 소재지: m[2].trim(), 지번: lot ? (lot[2] ? '산' : '') + lot[3] : '', 원래지번: lot && lot[4] ? lot[4] : '', 공부지목: m[3], 실제지목: m[4], 면적: Number(m[5]), 금액: ctNum_(m[6]) };
    if (ds.length === 3) { row.수령일 = ds[0]; row.등기접수일 = ds[1]; row.기준일 = ds[2]; }
    else if (ds.length) { row.날짜 = ds; r.경고.push('⚠ ' + row.소재지 + ' 줄 날짜가 ' + ds.length + '개(수령일·등기접수일·기준일 중 빈칸) — 어느 칸인지 원문 확인'); }
    if (row.면적 && row.금액 && Math.round(row.금액 / row.면적 * 100) % 100 === 0) row.단가 = row.금액 / row.면적;
    if (row.공부지목 !== row.실제지목) r.참고.push(row.소재지 + ' — 공부상 지목 ' + row.공부지목 + ' ≠ 실제 지목 ' + row.실제지목 + '(비사업용 토지·감면 판정은 실제 지목 기준 검토)');
    r.필지.push(row);
  }
  r.필지합계 = r.필지.reduce(function (a, x) { return a + (x.금액 || 0); }, 0);
  if (!r.필지.length) r.경고.push('⚠ 물건별 보상 줄을 읽지 못함 — 원문 확인');
  else if (r.총보상액 && r.필지합계 === r.총보상액) r.검산.push('필지 ' + r.필지.length + '줄 보상금 합 = 총 보상액 ' + docNdWon_(r.총보상액));
  else if (r.총보상액) r.경고.push('⚠ 필지 ' + r.필지.length + '줄 보상금 합 ' + docNdWon_(r.필지합계) + ' ≠ 총 보상액 ' + docNdWon_(r.총보상액) + ' — 빠진 줄 확인');
  // 양도일 — 대금 청산일(보상금 수령·공탁일)·수용 개시일·소유권이전 등기 접수일 중 빠른 날(시행령 §162①7호). 이 확인서엔 수용 개시일(재결)이 없다
  var ends = []; r.필지.forEach(function (x) { if (x.수령일) ends.push({ v: x.수령일, k: '보상금 수령일' }); if (x.등기접수일) ends.push({ v: x.등기접수일, k: '등기 접수일' }); });
  if (ends.length) {
    ends.sort(function (a, b) { return a.v < b.v ? -1 : a.v > b.v ? 1 : 0; });
    var uq = function (k) { return ends.filter(function (e) { return e.k === k; }).map(function (e) { return e.v; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); };
    r.양도일후보 = ends[0].v;
    r.양도일근거 = '보상금 수령일 ' + (uq('보상금 수령일').join('·') || '없음') + ' · 등기 접수일 ' + (uq('등기 접수일').join('·') || '없음') + ' 중 빠른 날(소득세법 시행령 §162①7호 — 재결 수용이면 수용 개시일도 비교)';
    if (uq('보상금 수령일').length > 1 || uq('등기 접수일').length > 1) r.참고.push('필지마다 수령일·접수일이 다름 — 양도일을 필지별로 볼 수 있음');
  }
  if (r.사업인정고시일) r.참고.push('사업인정 고시일 ' + r.사업인정고시일 + ' — 공익사업 수용 감면(조특법 §77①)은 이 날부터 소급 2년 이전에 취득한 토지만, 비사업용 토지 제외(소득세법 시행령 §168의14③)도 이 날 기준 취득 시기로 판정');
  if (!r.사업인정고시일) r.경고.push('⚠ 사업인정 고시일을 읽지 못함 — 원문 확인');
  return r;
}

function docNewKindsMd_(type, r) {
  var won = docNdWon_, out = ['### ' + r.종류];
  if (type === 'loan') {
    var I = r.이자 || {};
    out.push(docMdTable_([['대여인(채권자)', r.대여인], ['차용인(채무자)', r.차용인], ['대여일', r.대여일], ['원금', r.원금 ? won(r.원금) + (r.원금한글 ? '(한글 ' + won(r.원금한글) + ')' : '') : ''], ['변제기', r.변제기],
      ['이자', (I.방식 || '') + (I.무이자원금 && I.이자부원금 ? ' — 무이자 ' + won(I.무이자원금) + ' / 이자부 ' + won(I.이자부원금) : '') + (I.연이자총액 ? ' · 연 이자 총액 ' + won(I.연이자총액) : '')],
      ['상환 방법', r.상환방법], ['상환 계좌', r.상환계좌 ? [r.상환계좌.은행, r.상환계좌.계좌, r.상환계좌.예금주].filter(Boolean).join(' ') : ''], ['작성일', r.작성일], ['초안', r.초안 ? '예(서명 전)' : '']]));
  } else if (type === 'propquery') {
    out.push(docMdTable_([['소유자', r.소유자], ['구역', r.구역.map(function (z) { return z.구분 + ' ' + (z.없음 ? '없음' : z.줄.length + '줄'); }).join(' · ')]]));
    if (r.물건.length) out.push('\n| 물건 | 소재지 | 동·호 | 용도 | 면적(㎡) | 지분 | 변동(취득)일·원인 |\n|---|---|---|---|---|---|---|\n' + r.물건.map(function (o) { return '| ' + [o.명칭 || '', o.소재지 || '', (o.동 ? o.동 + '동 ' : '') + (o.호 ? o.호 + '호' : ''), o.용도 || '', o.면적 || '', o.지분합 || o.줄.map(function (q) { return q.지분; }).join('+'), o.줄.map(function (q) { return (q.일자 || '?') + ' ' + (q.원인 || '') + (o.줄.length > 1 ? '(' + (q.지분 || '') + ')' : ''); }).join(' / ')].map(function (x) { return String(x).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n'));
  } else if (type === 'leasehist') {
    out.push(docMdTable_([['임대사업자', r.임대사업자 + (r.공동사업자.length ? ' (공동 ' + r.공동사업자.join(', ') + ')' : '')], ['발급일', r.발급일], ['주택 수', r.주택.length + '채']]));
    r.주택.forEach(function (o) {
      out.push('\n**' + (o.소재지 || '소재지 ?') + '** — ' + [o.구분, o.상태, o.종류, o.유형, o.전용면적 ? o.전용면적 + '㎡' : '', o.임대개시일 ? '임대개시 ' + o.임대개시일 : ''].filter(Boolean).join(' · '));
      if (o.계약.length) out.push('\n| 순번 | 개시일 | 종료일 | 보증금 | 월세 | 인상률 |\n|---|---|---|---|---|---|\n' + o.계약.map(function (c) { return '| ' + [c.순번, c.개시일, c.종료일, won(c.보증금), won(c.월세), c.인상률 + '%' + (c.인상률 > 5 ? ' ⚠' : '')].join(' | ') + ' |'; }).join('\n'));
      if (o.참고.length) out.push('_참고: ' + o.참고.join(' / ') + '_');
    });
  } else if (type === 'expropcert') {
    out.push(docMdTable_([['사업시행자', r.사업시행자], ['양도자', r.양도자], ['사업명', r.사업명], ['근거법령', r.근거법령], ['사업인정 고시일', r.사업인정고시일 + (r.고시번호 ? ' (' + r.고시번호 + ')' : '')],
      ['총 보상액', won(r.총보상액)], ['현금 보상액', won(r.현금보상액)], ['양도일 후보', r.양도일후보 ? r.양도일후보 + ' — ' + r.양도일근거 : '']]));
    if (r.필지.length) out.push('\n| 소재지 | 지목(공부/실제) | 면적(㎡) | 보상금 | 단가 | 수령일 | 등기 접수일 | 산정 기준일 |\n|---|---|---|---|---|---|---|---|\n' + r.필지.map(function (x) { return '| ' + [x.소재지, x.공부지목 + '/' + x.실제지목, x.면적, won(x.금액), x.단가 ? won(x.단가) + '/㎡' : '', x.수령일 || '', x.등기접수일 || '', x.기준일 || ''].join(' | ') + ' |'; }).join('\n'));
  }
  if ((r.검산 || []).length) out.push('\n✅ 검산: ' + r.검산.join(' · '));
  (r.참고 || []).forEach(function (x) { out.push('\n_참고: ' + x + '_'); });
  (r.경고 || []).forEach(function (w) { out.push('\n' + (/^⚠/.test(w) ? w : '⚠ ' + w)); });
  return out.join('\n');
}

// 드라이브 OCR(문서 복사)은 짧은 시간에 여러 장을 보내면 "User rate limit exceeded"가 난다 — 잠깐 쉬었다 두 번 더 시도
function docOcrRetry_(id) {
  for (var i = 0; ; i++) {
    try { return ocrFileText_(id); } catch (e) {
      if (i >= 2 || !/rate limit|rateLimit|quota/i.test(String(e && e.message))) throw e;
      Utilities.sleep(4000 * (i + 1));
    }
  }
}

// [2026.10.10] 서류 PDF·사진 → 무료 OCR + 규칙 정리(토큰 0). body.fileId
function docParseFile_(body) {
  var id = String(body && body.fileId || '');
  if (!id) return { error: '파일이 없습니다.' };
  var f = DriveApp.getFileById(id), name = f.getName(), mime = f.getMimeType();
  // 거래내역 엑셀·CSV는 글자인식 없이 숫자를 그대로 읽어 잔액 검산(bankParseFile_)
  if (/spreadsheet|excel|csv/i.test(mime) || /\.(xlsx|xls|csv)$/i.test(name)) return bankParseFile_(body);
  if (!/pdf|image/.test(mime)) return { error: name + ' — PDF·이미지·엑셀(거래내역)만 정리할 수 있습니다.' };
  // [2026.10.14] 규칙을 만들고 고칠 때 — 글자인식 원문을 그대로 돌려준다(정리하지 않음). 파일 내려받기(readFile)와 같은 권한.
  if (body.withText) return { ok: true, name: name, text: String(tc_docText_({ id: id, mimeType: mime, modified: f.getLastUpdated().getTime() }) || '') };
  // [2026.10.20] docp4→5: 등기부 순위번호 누락 기재 되살리기·거래가액 칸 — 배포 직후 6시간 동안 옛 요약이 나가지 않게
  var cache = CacheService.getScriptCache(), key = 'docp5_' + id + '_' + f.getLastUpdated().getTime();
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  // [2026.10.15 1:1] 글자는 사건처리와 같은 기억분(tc_docText_)으로 — 따로 글자인식하다 한 번 빈 글자가 나오면 "읽을 글자 없음"을 6시간 기억해
  //  가족관계증명서가 멀쩡한데도 자동 정리 화면엔 "정리 대상 아님"으로 보였다(사건처리 쪽은 정상으로 읽음). 정리 못 한 결과는 기억하지 않는다.
  var text = '';
  try { text = tc_docText_({ id: id, mimeType: mime, modified: f.getLastUpdated().getTime() }) || ''; } catch (e) { text = ''; }
  if (!text.trim()) text = docOcrRetry_(id);
  var p = docParseText_(text);
  var res = { ok: true, name: name, type: p.type, label: p.label, isRegistry: p.type === 'registry', result: p.result, md: '**' + name + '**\n\n' + p.md };
  try { var s = JSON.stringify(res); if (p.type && s.length < 95000) cache.put(key, s, 21600); } catch (e) { /* 캐시 실패는 무시 */ }
  return res;
}

function jmDateList_(s) { var out = [], re = /\b((?:19|20)\d{2})-(\d{2})-(\d{2})\b/g, m; while ((m = re.exec(s))) out.push(m[1] + '-' + m[2] + '-' + m[3]); return out; }

// 쪽 나누기 — 쪽마다 "문서확인번호/발급확인번호"와 "n/m"이 찍힌다. 쪽 순서가 OCR에서 섞이면 n으로 다시 줄 세운다.
function jmPages_(text) {
  var t = String(text || '');
  var cuts = [], re = /(문서확인번호|발급확인번호)\s*[:：]/g, m;
  while ((m = re.exec(t))) cuts.push(m.index);
  // 확인번호를 못 읽은 쪽도 "[다음장계속]"(쪽 끝 표시) 뒤에서 나눈다(#22: 세대원 쪽 + 주소변동 쪽)
  var re2 = /\[\s*다음\s*장\s*계속\s*\]/g;
  while ((m = re2.exec(t))) { var e2 = re2.lastIndex; if (!cuts.some(function (c) { return Math.abs(c - e2) < 400; })) cuts.push(e2); }
  cuts.sort(function (a, b) { return a - b; });
  if (!cuts.length) return [{ n: 1, text: t }];
  var pages = [];
  cuts.forEach(function (c, i) {
    var seg = t.slice(i === 0 ? 0 : c, i + 1 < cuts.length ? cuts[i + 1] : t.length);
    if (i === 0 && cuts.length > 1) seg = t.slice(0, cuts[1]);
    var pm = /(?:^|\n)\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*(?:\n|$)/.exec(seg);
    pages.push({ n: pm ? Number(pm[1]) : 1000 + i, of: pm ? Number(pm[2]) : 0, text: seg, order: i });
  });
  // 같은 쪽 번호가 둘이면(한 쪽이 둘로 잘림) 원래 순서
  pages.sort(function (a, b) { return a.n - b.n || a.order - b.order; });
  return pages;
}

function jmEdit_(a, b) {
  var d = [], i, j;
  for (i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (j = 0; j <= b.length; j++) d[0][j] = j;
  for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// 한 줄에 바탕 글씨 조각("대구광 전입")·등록상태("전입 거주자")가 붙어 나와도 낱말 단위로 사유를 찾는다.
function jmReasonOf_(line) {
  var words = String(line || '').replace(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g, ' ').replace(/[^가-힣\s]/g, ' ').split(/\s+/).filter(function (x) { return x; });
  if (!words.length || words.length > 4) return '';
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (/^(거주자|본인|등록상태|세대주|사망|말소자)$/.test(w) || /의$/.test(w)) continue;
    if (w === '전입' || w === '전임' || w === '진입') return '전입'; // OCR이 전입을 "전임"으로 자주 읽는다
    if (w === '전출') return '전출';
    if (w.length < 4) continue;
    var best = '', bd = 99;
    JM_REASONS_.forEach(function (r) { if (r.length < 4) return; var d = jmEdit_(w, r); if (d < bd) { bd = d; best = r; } });
    if (bd === 0 || bd <= (best.length >= 5 ? 2 : 1)) return best;
  }
  return '';
}

function jmRowReason_(L) {
  // [2026.10.22 ㄴ5] "전출(○○로 전입)"·"전입(세대분가)"처럼 사유 뒤 괄호에 설명(옮겨 간 주소 등)이 붙은 줄 — 괄호 앞 낱말이 사유(주민등록표 변동사유 칸은 사유 + 괄호 보충 표기). 예전엔 낱말이 4개를 넘어 사유를 못 읽었다
  var mp = /^(전입|전출|세대분가|세대합가|세대주변경|재등록|말소)\s*[\(（]/.exec(String(L || '').trim()); if (mp) return mp[1];
  var r = jmReasonOf_(L); if (r) return r;
  var w = String(L || '').replace(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g, ' ').replace(/[^가-힣\s]/g, ' ').trim().split(/\s+/).filter(function (x) { return x; });
  if (!w.length || w.length > 3) return '';
  for (var j = 0; j < w.length; j++) if (JM_REASONS_.indexOf(w[j]) !== -1) return w[j]; // 짧은 사유(재등록·말소)는 편집거리 비교에서 빠지므로 그대로 같은 낱말로
  for (var i = 0; i < w.length; i++) if (/^[가-힣]{2,16}(말소|정리|정정|완료|분가|합가|분리)$/.test(w[i])) return w[i]; // 사유표에 없는 사유(무단전출직권말소·가족관계등록사항에의한정리·구획정리완료 등)는 원문 그대로
  return '';
}

function jmHistoryByRowNo_(pg, lines) {
  var isAddr = function (a) { return JM_SIDO_RE_.test(a + ' ') && /^\S+\s+\S+\s+\S+/.test(a) && !/(시장|구청장|군수|읍장|면장|동장)(\s|$)/.test(a); };
  var rows = [], cur = null, pend = [], lastN = null, nums = 0, seenAddr = false;
  var newTop = function () { var t = { n: null, lines: [], addr: '', addr2: '', ann: false }; pend.push(t); return t; };
  var clean = lines.map(function (x) { return String(x).replace(/\s+/g, ' ').trim().replace(/^[iIl|]\s+(?=[가-힣]{2,9}(?:시|도)\s)/, '1 '); }); // 행번호 1을 "i"로 읽은 줄(고객C 관계인1 말소자초본)
  for (var i = 0; i < clean.length; i++) {
    var L = clean[i];
    if (!L || /^※/.test(L) || /주민등록번호|^(번호|주|소|동|사|유|변|등록상태)$/.test(L)) continue;
    if (/^\[/.test(L)) { // 주석 행 — 주소가 아직 없는 행이면 그 행이 주석, 아니면 다음 행번호의 머리가 주석
      if (pend.length) { if (!pend[pend.length - 1].addr) pend[pend.length - 1].ann = true; else newTop().ann = true; }
      else if (cur && !cur.addr) cur.ann = true; else newTop().ann = true;
      continue;
    }
    var nm = /^(\d{1,3})(?:\s+(.*))?$/.exec(L);
    if (nm && !/\d{4}-\d{2}-\d{2}/.test(L)) {
      var N = Number(nm[1]), rest = nm[2] || '';
      var fits = lastN === null ? (N >= 1 && N <= 300 && (seenAddr || clean.slice(i + 1, i + 5).some(function (x) { return isAddr(x.replace(/^\d{1,3}\s+/, '')); }) || (rest && isAddr(rest)))) : (N > lastN && N <= lastN + 3);
      if (lastN !== null && N === lastN) continue; // 같은 번호가 두 번(행이 두 줄 높이)
      if (fits) {
        nums++;
        if (pend.length) { var top = pend.pop(); pend.forEach(function (p) { p.noNum = true; p.lines.forEach(function (o) { o.top = false; }); rows.push(p); }); pend = []; top.n = N; rows.push(top); cur = top; }
        else { cur = { n: N, lines: [], addr: '', addr2: '', ann: false }; rows.push(cur); }
        lastN = N;
        if (!rest) continue;
        L = rest;
      } else if (!rest && lastN !== null && isAddr((clean[i + 1] || '').replace(/^\d{1,3}\s+/, '')) && !pend.length && cur && cur.addr) {
        // 순서에 안 맞는 숫자인데 바로 다음 줄이 새 주소 — 행번호를 잘못 읽은 것(고객X 사진: 9를 6으로) → 다음 번호로 본다
        nums++; cur = { n: lastN + 1, lines: [], addr: '', addr2: '', ann: false, numGuess: true }; rows.push(cur); lastN = lastN + 1; continue;
      } else if (!rest) continue; // 순서에 안 맞는 숫자 한 줄(바탕 글씨·쪽 조각)
    }
    if (isAddr(L)) {
      seenAddr = true;
      var tg;
      if (pend.length) { var lp = pend[pend.length - 1]; tg = (lp.addr || lp.ann) ? newTop() : lp; }
      else if (cur && !cur.addr && !cur.ann) tg = cur; else tg = newTop();
      tg.addr = L; continue;
    }
    var tgt = pend.length ? pend[pend.length - 1] : cur;
    if (!tgt) continue; // 표 머리
    if (!/(?:19|20)\d{2}-\d{2}-\d{2}/.test(L) && tgt.addr && !tgt.addr2 && (L.length >= 3 || /^\d층$/.test(L)) && JM_ADDR2_RE_.test(L) && !JM_ROWREL_RE_.test(L) && !jmRowReason_(L) && !/발생일|신고일|세대주|등록상태|www|정부24/.test(L)) { tgt.addr2 = L; continue; }
    tgt.lines.push({ L: L, top: tgt !== cur }); // top: 행번호가 나오기 전(행의 위 칸) 줄
  }
  pend.forEach(function (p) { p.noNum = true; p.lines.forEach(function (o) { o.top = false; }); rows.push(p); });
  if (nums < 2) return null;
  // 행마다 사유(같은 줄 날짜 = 신고일)·따로 선 날짜·세대주및관계. 행번호 뒤에서 사유 앞에 따로 선 날짜는 그 사유의 날짜(사유가 여럿 몰린 행 — 고객X: "1990-05-01 ⏎ 행정구역변경 ⏎ 1991-04-11 ⏎ 1991-04-22 ⏎ 전입"),
  //  행번호 앞(위 칸)의 날짜와 마지막 사유 뒤에 남은 날짜는 그 행 자신(마지막 사유)의 날짜
  rows.forEach(function (rw) {
    rw.ev = []; rw.ds = []; rw.rel = [];
    var buf = [];
    rw.lines.forEach(function (o) {
      var L = o.L, ds = jmDateList_(L), rs = jmRowReason_(L);
      if (rs) { rw.ev.push({ r: rs, same: ds, pre: buf }); buf = []; }
      else if (JM_ROWREL_RE_.test(L)) rw.rel.push(L);
      else if (ds.length) { if (o.top) rw.ds = rw.ds.concat(ds); else buf = buf.concat(ds); }
    });
    if (rw.ev.length) rw.ev[rw.ev.length - 1].pre = rw.ev[rw.ev.length - 1].pre.concat(buf); else rw.ds = rw.ds.concat(buf);
    // 사유가 여럿인 행 — 한 사유가 쓸 날짜 수(표시변경·말소·재등록 1개, 전입류 2개)보다 앞 날짜가 많으면 남는 날짜는 다음 사유 것
    //  (고객O 관계인1: "2011-11-22 ⏎ 2011-10-31 도로명주소 ⏎ 2011-11-22 ⏎ 전입" — 첫 날짜는 전입의 발생일). 같은 줄 날짜로 다 찼으면 앞 날짜는 모두 다음 사유로
    for (var e = 0; e + 1 < rw.ev.length; e++) {
      var E = rw.ev[e], need = (JM_ONE_DATE_RE_.test(E.r) || /(재등록|말소|정리|정정|완료)$/.test(E.r)) ? 1 : 2;
      var keep = Math.max(0, need - E.same.length);
      // 같은 줄 날짜로 찬 때만(날짜만 몰린 줄은 누구 것인지 몰라 그대로 두고 확인 표시)
      if (E.same.length >= need && E.pre.length > keep) { rw.ev[e + 1].pre = E.pre.slice(keep).concat(rw.ev[e + 1].pre); E.pre = E.pre.slice(0, keep); }
    }
  });
  var live = rows.filter(function (rw) { return !(rw.ann && !rw.addr); });
  // ④ 사유가 뒤로 몰린 행 — 바로 앞의 사유 없는 행들에 앞쪽 사유부터 돌려준다(세대주및관계 줄도 같은 방식)
  live.forEach(function (rw, i) {
    ['ev', 'rel'].forEach(function (k) {
      if (rw[k].length < 2) return;
      var empt = [];
      for (var j = i - 1; j >= 0 && !live[j][k].length; j--) empt.unshift(live[j]);
      var m = Math.min(rw[k].length - 1, empt.length);
      empt = empt.slice(empt.length - m);
      for (var q = 0; q < m; q++) empt[q][k].push(rw[k].shift());
    });
  });
  var out = [];
  live.forEach(function (rw) {
    var ev = rw.ev.length ? rw.ev[rw.ev.length - 1] : null, r = ev ? ev.r : '';
    var S = ev ? ev.same : [], D = rw.ds.concat(ev ? ev.pre : []), tot = S.length + D.length, occ = '', rep = '', bad = rw.ev.length > 1;
    var one = JM_ONE_DATE_RE_.test(r);
    if (one) { rep = S[0] || D[D.length - 1] || ''; if (tot !== 1) bad = true; }
    else if (r) {
      if (S.length && D.length) { occ = D[0]; rep = S[0]; }
      else if (S.length >= 2) { occ = S[0]; rep = S[1]; }
      else if (D.length >= 2) { occ = D[0]; rep = D[1]; }
      else if (tot === 1) { if (/(재등록|말소|정리|정정|완료)$/.test(r)) rep = S[0] || D[0]; else { occ = S[0] || D[0]; bad = true; } } // 재등록·말소·표시정리는 신고일 하나로도 적힌다, 전입인데 날짜 하나면 확인
      if (tot > 2) bad = true;
    } else if (tot) bad = true;
    var addr = jmAddrComma_((rw.addr + (rw.addr2 ? ' ' + rw.addr2 : '')).replace(/\s+/g, ' ').replace(/\s*,\s*$/, '').replace(/[,.]$/, '').trim());
    var row = { 쪽: pg.n, 번호: rw.n, 사유: r, 발생일: one ? '' : occ, 신고일: rep, 주소: addr, 날짜확인필요: bad || !(occ || rep), 짝확인필요: !addr || !r || !!rw.noNum };
    if (rw.rel.length) row.세대주관계 = rw.rel[0];
    if (occ && rep && (new Date(rep) - new Date(occ)) / 86400000 > 90) row.날짜확인필요 = true;
    out.push(row);
  });
  return out;
}

// [2026.10.19 3번 세션 — 이름 정확도] 도로명주소 「…00번길 00-00, 000동 000호」의 쉼표를 글자인식이 마침표로 읽는다(개발용 4사건 11줄: 고객BB·고객E·고객BE·고객R) —
//  건물번호 바로 뒤 「. 」 다음이 동·호·층·지하면 쉼표로 되돌린다(원본 주민등록표의 도로명주소 꼴)
function jmAddrComma_(s) { return String(s).replace(/(\d)\.\s+(?=(?:\d+\s*동\s*)?\d+\s*호|\d+\s*층|지하|[A-Za-z가-힣]?\d+\s*동\s)/g, '$1, '); }

function jmHistory_(pages) {
  var rows = [], unsure = 0;
  pages.forEach(function (pg) {
    var body = pg.text;
    var st = body.search(/성\s*명\s*\(\s*한\s*자\s*\)/);
    if (st < 0) st = body.search(/주민등록번호|세대주\s*및\s*관계/); // OCR이 "성명(한자)" 칸 이름을 못 읽은 쪽
    if (st < 0 || !/세대주\s*및\s*관계|발\s*생\s*일|변\s*동\s*사\s*유|변\s*동\s*일|전\s*입\s*일/.test(body)) return; // [2026.10.22 ㄴ5] 표 머리 칸 이름은 서식 판(연도·지자체 출력 양식)마다 "발생일/신고일·세대주및관계" 또는 "전입일/변동일·변동사유"로 다르다 — 어느 쪽이든 주소 이력 표
    // 표 끝 — "이하 여백" 또는 병역사항 칸(입영일 등 날짜가 주소 이력에 섞이지 않게)
    // [2026.10.22 ㄴ5] 발급 도장 줄("YYYY년 M월 D일 ○○동장/구청장/시장/군수" 또는 "발급번호")도 표 끝 — 주소 이력 표 뒤에 오는 발급란이 마지막 행 주소에 붙지 않게(어느 지자체 서식이든 발급란은 표 아래)
    var en = body.search(/이\s*하\s*\n?\s*여\s*백|병\s*역\s*\n?\s*사\s*항|역\s*종\s*\[|입영\s*\(|(?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일\s*[^\n]{0,40}?(?:동\s*장|구\s*청\s*장|시\s*장|군\s*수|읍\s*장|면\s*장)(?![가-힣])|발\s*급\s*번\s*호\s*[:：]?\s*[\d-]{6,}/);
    var lines = body.slice(st, en > st ? en : body.length).split('\n');
    // [2026.10.19 3번 읽기 — 시험 묶음 종류별 정확도 "초본 주소이력 표 줄 50%"] 스캔 글자인식이 오른쪽 칸(발생일/신고일·변동사유)을 표 끝 "이하 여백" 뒤로 미뤄 읽으면
    //  끝 쪽 행들의 날짜·사유가 통째로 빠졌다(고객AA 등본 2쪽: 4~6번 도로명주소·전입·전입이 "이하 여백" 뒤에). 표 끝 표시와 안내문("※ 1.") 사이가 날짜·사유뿐(주소 줄 없음)이면 표에 붙인다
    if (en > st && /이\s*하\s*\n?\s*여\s*백/.test(body.slice(en, en + 12))) {
      var mk = /이\s*하\s*\n?\s*여\s*백\s*(?:\n?\s*=+)?/.exec(body.slice(en)), from = en + (mk ? mk[0].length : 0);
      var fn = body.slice(from).search(/※\s*1\s*\.|\n\s*※/), tailT = body.slice(from, fn >= 0 ? from + fn : body.length);
      var tl = tailT.split('\n').map(function (z) { return z.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      if (tl.length && tl.length <= 40 && jmDateList_(tailT).length && !tl.some(function (z) { return JM_SIDO_RE_.test(z.replace(/^\d{1,3}\s+/, '') + ' ') && /^\S+\s+\S+\s+\S+/.test(z); })) lines = lines.concat(tl);
    }
    var byNo = null; try { byNo = jmHistoryByRowNo_(pg, lines); } catch (e) { byNo = null; }
    if (byNo && byNo.length) { if (byNo.some(function (x) { return x.날짜확인필요 || x.짝확인필요; })) unsure++; byNo.forEach(function (x) { rows.push(x); }); return; }
    var addrs = [], reasons = [], dates = [];
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i].replace(/\s+/g, ' ').trim();
      if (!L || /^※/.test(L)) continue;
      if (/^\[/.test(L)) continue; // [조례·법률에 의한 변경] 주석 줄
      var a = L.replace(/^\d{1,3}\s+/, '');
      // 위조방지 용지 바탕에 시·도 이름이 찍혀 OCR에 "경상북도" 같은 줄이 섞인다 — 시·도 뒤에 두 낱말 이상 있어야 주소
      if (JM_SIDO_RE_.test(a + ' ') && /^\S+\s+\S+\s+\S+/.test(a) && !/(시장|구청장|군수|읍장|면장|동장)(\s|$)/.test(a)) {
        var full = a;
        // [2026.10.19 3번 세션 — 이름 정확도] 주소 칸이 두 줄일 때 글자인식은 주소 첫 줄 → 그 줄의 날짜(발생일·신고일) → 주소 둘째 줄(「2층」·「가동 202호」) 차례로 내기도 한다 —
        //  바로 다음 줄만 보던 것을 날짜만 있는 줄 둘까지 건너뛰고 본다(개발용 원본 대조: 고객F 초본 「산본동 00-00 2층」의 「2층」이 빠짐)
        for (var k = i + 1, skip = 0; k < lines.length && skip <= 2; k++) {
          var nx = (lines[k] || '').replace(/\s+/g, ' ').trim();
          if (!nx) continue;
          if (/^\(?[^\n]{0,30}(\d+동\s*)?\d+호|^\([가-힣]+동|^\d+층/.test(nx) && !JM_SIDO_RE_.test(nx + ' ')) { full += ' ' + nx; break; }
          if (/^(\d{4}[-.]\s?\d{1,2}[-.]\s?\d{1,2}\.?\s*){1,2}$/.test(nx)) { skip++; continue; }
          break;
        }
        addrs.push(jmAddrComma_(full.replace(/\s+/g, ' ').replace(/[,.]$/, '')));
        continue;
      }
      if (/주민등록번호/.test(L)) continue;
      var ds = jmDateList_(L);
      dates = dates.concat(ds);
      var rs = jmReasonOf_(L);
      if (rs) reasons.push(rs);
    }
    var need = reasons.reduce(function (s, r) { return s + (JM_ONE_DATE_RE_.test(r) ? 1 : 2); }, 0);
    var datesOk = dates.length === need, addrOk = addrs.length === reasons.length && reasons.length > 0;
    var sorted = dates.slice().sort(), si = 0;
    if (!(datesOk && addrOk)) unsure++;
    reasons.forEach(function (r, idx) {
      var one = JM_ONE_DATE_RE_.test(r), occ = '', rep = '';
      if (datesOk) { if (one) rep = sorted[si++]; else { occ = sorted[si++]; rep = sorted[si++]; } }
      var row = { 쪽: pg.n, 사유: r, 발생일: one ? '' : occ, 신고일: rep, 주소: addrOk ? addrs[idx] : '', 날짜확인필요: !datesOk, 짝확인필요: !addrOk };
      // 전입 신고는 이사 후 14일 안 — 발생일과 신고일이 90일 넘게 벌어지면 OCR이 숫자 하나를 잘못 읽었을 가능성(예: 2018→2015)
      if (occ && rep && (new Date(rep) - new Date(occ)) / 86400000 > 90) row.날짜확인필요 = true;
      rows.push(row);
    });
    if (!reasons.length && addrs.length) addrs.forEach(function (a) { rows.push({ 쪽: pg.n, 사유: '', 발생일: '', 신고일: '', 주소: a, 날짜확인필요: true, 짝확인필요: true }); });
  });
  return { rows: rows, unsurePages: unsure };
}

// 거주기간 — 전입(출생등록·재등록 포함)부터 다음 전입 전날까지. 도로명주소·통반변경·행정구역변경·세대주변경은 같은 집.
function jmResidences_(rows, endDate) {
  var res = [];
  rows.forEach(function (r) {
    var day = r.발생일 || r.신고일;
    // 날짜를 못 읽은 이사 행 — 건너뛰면 앞 집 거주기간이 다음 집까지 늘어나 틀린 기간이 되므로, 앞뒤 기간을 끊고 확인필요로 남긴다
    if (/^(전입|출생등록|재등록|세대합가|전출)$/.test(r.사유) && !day) {
      if (res.length && !res[res.length - 1].끝) { res[res.length - 1].끝 = '?'; res[res.length - 1].날짜확인필요 = true; }
      res.push({ 시작: '', 끝: '', 주소: r.주소, 짝확인필요: r.짝확인필요, 날짜확인필요: true });
      return;
    }
    if (/^(전입|출생등록|재등록|세대합가)$/.test(r.사유) && day) {
      if (res.length) { res[res.length - 1].끝 = day; if (r.날짜확인필요) res[res.length - 1].날짜확인필요 = true; }
      res.push({ 시작: day, 끝: '', 주소: r.주소, 짝확인필요: r.짝확인필요, 날짜확인필요: !!r.날짜확인필요, 세대주관계: r.세대주관계 || '' }); // [2026.10.18 정밀분석 원인10 ③] 세대주및관계(「고객AS의 자녀」 = 피상속인 세대 동거 — §23의2·혼인합가 판단 근거)
    } else if (res.length && r.주소 && /(도로명주소|명칭변경|행정구역변경|통반변경|지번변경|번지변경)/.test(r.사유)) {
      res[res.length - 1].주소변경후 = r.주소;
    } else if (/(사망신고말소|말소|국외이주)/.test(r.사유) && res.length && day) {
      res[res.length - 1].끝 = day; res[res.length - 1].종료사유 = r.사유;
    } else if (/^전출/.test(r.사유) && res.length && day) {
      // [2026.10.22 ㄴ5] 날짜 있는 "전출" 행 = 그 집 거주 끝(시행령 §154⑥ 거주기간 = 전입일~전출일). 예전엔 날짜 없는 전출만 다뤄 끝이 "현재"로 남았다. 같은 주소의 전출이면 그 기간을 닫고, 다음 전입 행이 새 기간을 연다
      res[res.length - 1].끝 = day; res[res.length - 1].종료사유 = '전출'; if (r.날짜확인필요) res[res.length - 1].날짜확인필요 = true;
    }
  });
  res.forEach(function (x) {
    var e = x.끝 || endDate || '';
    x.끝표시 = x.끝 === '?' ? '확인필요' : (x.끝 || (endDate ? '현재(' + endDate + ')' : '현재'));
    if (!x.시작) x.시작표시 = '확인필요';
    if (x.끝 === '?') e = '';
    if (x.시작 && e) {
      var d = Math.round((new Date(e) - new Date(x.시작)) / 86400000);
      // 날짜가 거꾸로면(OCR이 행 날짜를 섞음) 기간을 만들지 않고 확인필요
      if (d < 0) { x.기간 = ''; x.날짜확인필요 = true; }
      else { x.일수 = d; x.기간 = Math.floor(d / 365.25) + '년 ' + Math.floor((d % 365.25) / 30.44) + '개월'; }
    }
  });
  return res;
}

function jmParse_(text) {
  var t = String(text || '');
  // 등본은 "세대주 성명" · "세대구성 사유 및 일자" 칸이 있다(파일 이름보다 내용으로 판별)
  // [2026.10.22 ㄴ5] 제목이 먼저 — "주민등록표(초본)"·"이 초본은…"·"초본"이 머리에 있으면 초본, "(등본)"·"이 등본은…"이면 등본(주민등록법 시행규칙 별지 서식의 제목 칸). 제목이 없을 때만 칸 이름으로 짐작한다.
  //  예전엔 칸 이름만 보고 "세대별 주민등록표·세대 구성 사유" 글자가 있으면 등본으로 봐 초본의 주소 이력·거주기간을 아예 안 읽었다(가상양도9·10 "거주 기록을 찾지 못했습니다")
  var head0 = t.slice(0, 400);
  var isCho = /\(\s*초\s*본\s*\)|이\s*초\s*본\s*은|주민등록표\s*초본|^\s*초\s*본/m.test(head0) ? true : /\(\s*등\s*본\s*\)|이\s*등\s*본\s*은|주민등록표\s*등본/.test(head0) ? false : !/세대\s*구성\s*사유|세대주\s*성명|세대별\s*주민등록표/.test(t);
  var r = { 종류: isCho ? '주민등록표 초본' : '주민등록표 등본', 경고: [] };
  if (/말소된|말소자/.test(t)) r.말소자 = true;
  var im = /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t);
  if (im) r.발급일 = im[1] + '-' + ('0' + im[2]).slice(-2) + '-' + ('0' + im[3]).slice(-2);
  var nm = /성명\s*\(\s*한자\s*\)\s*\n?\s*([가-힣]{2,5})/.exec(t);
  // [2026.10.18 정밀분석 원인10 ③] 닫는 괄호를 놓친 "성명(한자 ⏎ 고객AQ"·"성명(한지)"도(고객X: 성명이 비어 이름 대조에서 초본이 빠짐)
  if (!nm) nm = /성\s*명\s*\(\s*한\s*[자지]\s*\)?\s*\n?\s*([가-힣]{2,5})(?![가-힣])/.exec(t);
  if (nm && (/^(주민|등록)/.test(nm[1]) || /^(한자|한지)$/.test(nm[1]))) nm = null; // [2026.10.22 ㄴ5] "한자·한지"는 낱말 전체가 그것일 때만 이름이 아님 — "한지우"·"한자연"처럼 그 글자로 시작하는 이름을 지우지 않게(가상양도10 성명이 비어 초본이 양도인과 안 맞춰짐)
  if (nm) r.성명 = nm[1];
  var rq = /(\d{6})\s*-\s*([\d*]{7})/.exec(t);
  if (rq) r.주민번호 = rq[1] + '-' + rq[2].charAt(0) + '******';
  var pages = jmPages_(t);
  r.쪽수 = pages.length;
  if (isCho) {
    var h = jmHistory_(pages);
    r.주소이력 = h.rows;
    r.거주기간 = jmResidences_(h.rows, r.말소자 ? '' : r.발급일);
    if (h.unsurePages) r.경고.push(h.unsurePages + '쪽에서 주소와 날짜 짝을 확정하지 못함 — 해당 행은 원문으로 주소 확인');
    // [2026.10.16 1:1 고객X] 표 끝("이하 여백")이 없으면 뒷장이 빠진 것 — 1쪽(1968~1991)만 있어 지금 집 거주기간을 알 수 없었다
    // [2026.10.22 ㄴ5] 표 끝 "이하 여백"이 없어도 발급 도장 줄(발급일 + 기관장·발급번호)이 표 뒤에 있으면 마지막 쪽이다 — 뒷장 빠짐으로 보지 않는다(발급란은 늘 마지막 쪽 아래)
    var hasFoot = /(?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일\s*[^\n]{0,40}?(?:동\s*장|구\s*청\s*장|시\s*장|군\s*수|읍\s*장|면\s*장)(?![가-힣])|발\s*급\s*번\s*호\s*[:：]?\s*[\d-]{6,}/.test(t.slice(Math.max(0, t.length - 1500)));
    if (h.rows.length && !/이\s*하\s*\n?\s*여\s*백/.test(t) && !hasFoot) { var lastD = h.rows.map(function (x) { return x.신고일 || x.발생일 || ''; }).filter(String).sort().pop(); r.뒷장없음 = true; r.경고.push('초본 마지막 쪽("이하 여백")이 없음 — 뒷장이 빠졌을 수 있음(읽은 마지막 기록 ' + (lastD || '?') + ', 지금 집 전입일·거주기간 확인 불가)'); }
    // 과거 주소변동 포함 여부 — 발급 선택 문구가 인쇄되지 않으므로 이력 모양으로 판단
    var mv = h.rows.filter(function (x) { return /^(전입|출생등록|재등록)$/.test(x.사유); });
    var first = h.rows.length ? h.rows[0] : null;
    // [2026.10.18 정밀분석 원인10 ③] 앞장 빠짐 — 첫 행번호가 1이 아니면(고객O 관계인1: 2/2쪽만, 11번부터) 앞 이력이 없는 초본이라 "포함"으로 판정하지 않는다
    var firstNo = h.rows.map(function (x) { return x.번호; }).filter(function (n) { return n; })[0];
    //  1번 행번호만 못 읽은 경우와 가르려고 2번이면 쪽 표시(n/m의 n>1)까지 본다
    if (firstNo && firstNo > 1 && (firstNo >= 3 || (pages[0] && pages[0].n > 1 && pages[0].n < 1000))) { r.앞장없음 = true; r.경고.push('초본 첫 행번호가 ' + firstNo + '번 — 앞장이 빠졌음(그 전 주소 이력 확인 불가, 전체 쪽을 다시 받으세요)'); r.주소변동포함 = '확인 불가(앞장 빠짐 — ' + firstNo + '번부터)'; }
    else if (h.rows.length <= 1) r.주소변동포함 = '미포함으로 보임';
    else if (first && first.사유 === '출생등록') r.주소변동포함 = '전체 포함(출생등록부터)';
    else if (first && first.발생일 && r.발급일 && (new Date(r.발급일) - new Date(first.발생일)) / 86400000 < 365.25 * 5 + 60 && mv.length) r.주소변동포함 = '최근 5년만 포함된 것으로 보임';
    else r.주소변동포함 = '포함(첫 기록 ' + (first && (first.발생일 || first.신고일) || '?') + ')';
    if (/미포함|5년/.test(r.주소변동포함)) r.경고.push('과거 주소변동사항이 ' + (/5년/.test(r.주소변동포함) ? '최근 5년만' : '빠진 채') + ' 발급된 것으로 보임 — 거주기간 판단에는 "과거의 주소 변동 사항: 전체 포함"으로 다시 발급');
    var rel = (t.match(/(본인|배우자|자녀|의\s*처|의\s*남편|의\s*자|의\s*부|의\s*모|세대주)\s*(?:\n|거주자|$)/g) || []).length;
    r.세대주관계포함 = rel > 0 ? '포함' : '미포함으로 보임';
    if (!rel) r.경고.push('세대주 성명·관계가 빠진 것으로 보임 — 세대 판단이 필요하면 "세대주의 성명과 관계 포함"으로 다시 발급');
  } else {
    var hm = /세대주\s*성명\s*\(\s*한자\s*\)\s*\n?\s*([가-힣]{2,5})/.exec(t);
    if (hm) r.세대주 = hm[1];
    // [2026.10.18 3차 수정 N] 사유와 날짜 사이에 표 칸 이름 조각(1~3글자 줄 "발변" 등)이 끼어도 — 고객K: "세대 구성 사유 및 일자 ⏎ 전입 ⏎ 발변 ⏎ 1990-03-26"을 놓쳤다
    var cm = /세대\s*구성\s*사유\s*및\s*일자\s*\n?\s*([가-힣]{2,8})\s*\n?(?:\s*[가-힣]{1,3}\s*\n){0,2}\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(t);
    if (cm) { r.세대구성사유 = cm[1]; r.세대구성일 = cm[2]; }
    var am = /현\s*주\s*소\s*[:：]\s*\n?\s*([^\n]{4,60}(?:\n[^\n]{0,40}호[^\n]*)?)/.exec(t);
    if (am) r.현주소 = am[1].replace(/\s*\n\s*(?:(?:19|20)\d{2}-\d{2}-\d{2}\s*\n\s*)?/g, ' ').replace(/\s+/g, ' ').trim();
    // [2026.10.18 정밀분석 원인10 ④] 현주소 칸 다시 조립 — 글자인식이 "도로명 줄 ⏎ 날짜 ⏎ 현주소: ⏎ 동·호 줄"(고객G: 처리개요 수증자·증여자 주소가 「000동 000호 (평촌동, 꿈마을아파트)」로 잘림)이나
    //  "현주소: ⏎ 도로명 줄 ⏎ 날짜 ⏎ 동·호 줄"(고객B: 동·호 빠짐)로 흩어진다. 앞뒤 몇 줄에서 시·도 주소 줄 + 동·호 줄을 잇고, 옆 날짜·사유(전입 등)를 현주소 전입일로 남긴다
    (function () {
      var hk = t.search(/현\s*주\s*소\s*[:：]/); if (hk < 0) return;
      var trim = function (x) { return String(x || '').replace(/\s+/g, ' ').trim(); };
      var isDateOnly = function (L) { return jmDateList_(L).length && !L.replace(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g, '').trim(); };
      var isSido = function (L) { return JM_SIDO_RE_.test(L + ' ') && /^\S+\s+\S+\s+\S+/.test(L); };
      var before = t.slice(Math.max(0, hk - 300), hk).split('\n').map(trim).filter(function (x) { return x; }).slice(-4);
      var after = t.slice(hk).replace(/^현\s*주\s*소\s*[:：]\s*/, '').split('\n').map(trim).slice(0, 9);
      var parts = [], ds = [], reason = '', done = false;
      for (var i = 0; i < after.length; i++) {
        var L = after[i]; if (!L || /^(유|사|동|변|발|!+|=+)$/.test(L)) continue; // 표 칸 이름 조각
        if (isDateOnly(L)) { ds = ds.concat(jmDateList_(L)); continue; }
        var rs = jmReasonOf_(L);
        if (rs) { reason = rs; ds = ds.concat(jmDateList_(L)); break; }
        if (/세대주|성명|주민등록번호|^(공|란|번호)$/.test(L)) break;
        if (done) { if (isSido(L)) break; continue; }
        if (!parts.length) { if (isSido(L) || JM_ADDR2_RE_.test(L)) parts.push(L); else break; }
        else if (parts.length === 1 && isSido(parts[0]) && !isSido(L) && JM_ADDR2_RE_.test(L)) { parts.push(L); done = true; }
        else break;
      }
      if (parts.length && !isSido(parts[0])) { // 동·호 줄만 뒤에 — 바로 앞쪽의 시·도 주소 줄을 앞에 붙인다(그 사이 날짜는 현주소 날짜)
        for (var j = before.length - 1; j >= 0; j--) {
          if (isDateOnly(before[j])) { ds = jmDateList_(before[j]).concat(ds); continue; }
          if (isSido(before[j])) { parts.unshift(before[j]); break; }
          break;
        }
      }
      if (!parts.length || !isSido(parts[0])) return;
      r.현주소 = parts.join(' ').replace(/(\d)\.\s/g, '$1, ').replace(/\s+/g, ' ').replace(/[,.\s]+$/, '').trim();
      if (ds.length && reason) { r.현주소일자 = ds[0]; if (ds[1]) r.현주소신고일 = ds[1]; } // 사유가 함께 있을 때만(세대원 표 날짜가 섞이지 않게)
      if (reason) r.현주소사유 = reason;
      if (ds.length && /^(전입|세대합가|출생등록|재등록)$/.test(reason)) r.현주소전입일 = ds[0];
    })();
    r.세대원 = jmMembers_(t);
    // 관계 "본인"은 세대주 자신 — 위 칸의 세대주 성명이 더 또렷하므로 그것을 쓴다
    r.세대원.forEach(function (x) { if (x.관계 === '본인' && r.세대주 && x.이름 !== r.세대주) { x.이름 = r.세대주; if (x.관계) x.확인필요 = !x.전입일; } });
    if (!r.세대원.length) r.경고.push('세대원 표를 읽지 못함 — 원문 확인');
    if (r.세대원.length && r.세대원.every(function (x) { return !x.전입일; })) r.경고.push('세대원 전입일이 하나도 없음 — "세대원의 전입일/변동일 포함"으로 발급됐는지 확인');
    else if (r.세대원.some(function (x) { return !x.전입일; })) r.경고.push('전입일을 읽지 못한 세대원이 있음 — 원문 확인');
    // 세대 주소 이력(과거 주소변동 포함으로 뗀 등본) — 세대원 표 앞까지만 잘라 초본과 같은 방식으로 읽는다
    // 세대구성 사유·일자 칸("전입 2015-11-04")은 주소 이력 행이 아니므로 빼고, 세대원 표(첫 주민번호 앞 머리줄)부터는 자른다
    // 머리 칸 "세대 구성 사유 및 일자"는 쪽마다 같다 — 쪽마다 칸 이름 "발생일" 앞 날짜 모음의 교집합이 하나면 그것이 머리 칸 날짜(고객AA 등본: 1쪽 {2020-06-19, 2008-12-24} ∩ 2쪽 {2008-12-24})
    var jmHeadSets = jmPages_(t).map(function (pg) {
      var hm0 = /세대\s*구성\s*사유\s*및\s*일자\s*\n?\s*[가-힣]{0,10}\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})?/.exec(pg.text); if (!hm0) return null;
      if (hm0[1]) return [hm0[1]];
      var rest = pg.text.slice(hm0.index + hm0[0].length), h0 = rest.search(/발\s*생\s*일/);
      return h0 > 0 ? (rest.slice(0, h0).match(/(?:19|20)\d{2}-\d{2}-\d{2}/g) || []) : null;
    }).filter(function (s) { return s && s.length; });
    var jmHeadDate = '';
    if (jmHeadSets.length >= 2) { var inter = jmHeadSets[0].filter(function (d) { return jmHeadSets.every(function (s) { return s.indexOf(d) !== -1; }); }).filter(function (d, i, a) { return a.indexOf(d) === i; }); if (inter.length === 1) jmHeadDate = inter[0]; }
    var dp = jmPages_(t).map(function (pg) {
      var x = pg.text, hm = /세대\s*구성\s*사유\s*및\s*일자\s*\n?\s*[가-힣]{0,10}\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})?/.exec(x);
      if (hm) {
        x = x.slice(0, hm.index) + ' ' + x.slice(hm.index + hm[0].length);
        // [2026.10.19 3번 읽기 — 2번 넘김 "주소이력 날짜 모순"] 스캔 글자인식이 머리 칸 날짜를 떼어 표 첫 행 사이로 읽으면(고객B 피상속인 말소자등본 2쪽: 세대구성 2015-07-20이
        //  1번 전입 행 날짜로 잡혀 거주 시작이 2013 → 2015로) — 칸 이름 "발생일/신고일" 앞에 처음 나오는 날짜 하나가 머리 칸 날짜. 발생일 > 신고일 자체는 원본에도 있음(고객C 16번·고객X 3번)
        //  그 사이 날짜가 딱 하나일 때만 — 둘 이상이면(고객AA 등본: 현주소 전입 2020-06-19와 세대구성 2008-12-24가 같이 앞에 옴) 어느 것이 머리 칸 것인지 몰라 그대로(확인필요)
        var hd = x.search(/발\s*생\s*일/), seg0 = !hm[1] && hd > hm.index ? x.slice(hm.index, hd) : '', dl = seg0.match(/(?:19|20)\d{2}-\d{2}-\d{2}/g) || [];
        var dm = dl.length === 1 ? /(?:19|20)\d{2}-\d{2}-\d{2}/.exec(seg0) : (dl.length > 1 && jmHeadDate && dl.indexOf(jmHeadDate) !== -1 ? new RegExp(jmHeadDate).exec(seg0) : null);
        if (dm) x = x.slice(0, hm.index + dm.index) + ' ' + x.slice(hm.index + dm.index + dm[0].length);
      }
      var k = x.search(JM_MEMBER_HEAD_RE_), f = x.search(/\d{6}\s*-\s*[\d*]{7}/);
      if (k < 0 && f > 0) { var lines = x.slice(0, f).split('\n'); k = x.slice(0, f).length - lines.slice(-6).join('\n').length; }
      return { n: pg.n, text: k > 0 ? x.slice(0, k) : x };
    });
    var dh = jmHistory_(dp);
    // [2026.10.19 3번 읽기] 등본 1쪽 "현주소" 칸(번호 없는 행)은 주소변동 표의 마지막 행과 같은 일 — 번호 행 중 같은 사유·같은 날짜가 있으면 빼고, 없으면 맨 뒤로
    //  (고객AA 등본: 1쪽 현주소 전입 2020-06-19가 맨 앞에 놓여 거주기간이 "2020-06-19 ~ 2008-12-24"로 거꾸로 생겼다)
    if (dh.rows.some(function (x) { return x.번호; })) {
      var cur0 = dh.rows.filter(function (x) { return !x.번호 && x.쪽 === (dp[0] && dp[0].n); }); // 날짜 없는 현주소 행도 같이(차례 그대로)
      cur0.forEach(function (x) {
        var dup = (x.발생일 || x.신고일) && dh.rows.some(function (y) { return y !== x && y.번호 && y.사유 === x.사유 && (y.발생일 || y.신고일) === (x.발생일 || x.신고일); });
        dh.rows.splice(dh.rows.indexOf(x), 1);
        if (!dup) dh.rows.push(x);
      });
    }
    if (dh.rows.length > 1) {
      r.주소이력 = dh.rows;
      r.거주기간 = jmResidences_(dh.rows, r.발급일);
      r.주소변동포함 = '포함(세대 주소 이력 ' + dh.rows.length + '행)';
      if (dh.unsurePages) r.경고.push('세대 주소 이력 ' + dh.unsurePages + '쪽에서 주소와 날짜 짝을 확정하지 못함 — 원문 확인');
    } else r.주소변동포함 = '현주소만(과거 주소변동 미포함)';
  }
  // [2026.10.18 정밀분석 원인10 ③] 말소자 등·초본의 「사망신고말소」 — 발생일 = 사망일(신고는 그 뒤라 두 날짜 중 빠른 것), 상속개시일 후보(caseProcBaseDateCands_)
  if (r.말소자) {
    var dm = (r.주소이력 || []).filter(function (x) { return x.사유 === '사망신고말소' && (x.발생일 || x.신고일); }).pop();
    if (dm) { var dd = [dm.발생일, dm.신고일].filter(function (x) { return x; }).sort(); r.사망신고말소일 = dd[0]; if (dd[1]) r.사망신고일 = dd[1]; if (dm.날짜확인필요 || dd.length < 2) r.사망말소확인필요 = true; }
    else if (r.현주소사유 === '사망신고말소' && r.현주소일자) { var d2 = [r.현주소일자, r.현주소신고일].filter(function (x) { return x; }).sort(); r.사망신고말소일 = d2[0]; if (d2[1]) r.사망신고일 = d2[1]; r.사망말소확인필요 = d2.length < 2; }
  }
  return r;
}

// 등본 세대원 — 행마다 주민번호가 꼭 하나 있다(OCR 순서: 이름(漢) · 날짜 1~2개 · 번호 · 관계 · 변동사유 · 주민번호 · 등록상태).
// 그래서 주민번호를 행의 끝으로 삼아 "앞 주민번호 뒤 ~ 이 주민번호"를 한 행으로 읽는다.
function jmMembers_(t) {
  // 세대원 표는 주소 표 다음 — 첫 주민번호(세대원 행에만 있음) 앞쪽부터 "이하 여백"까지
  var f = t.search(/\d{6}\s*-\s*[\d*]{7}/);
  if (f < 0) return [];
  var hs = t.search(JM_MEMBER_HEAD_RE_);
  if (hs < 0 || hs > f) { hs = Math.max(t.lastIndexOf('사 유', f), t.lastIndexOf('사유', f), t.lastIndexOf('상태', f), t.lastIndexOf('공', f), t.lastIndexOf('란', f)); if (hs < 0) hs = Math.max(0, f - 200); }
  var s = t.slice(hs), en = s.search(/이\s*하\s*\n?\s*여\s*백|※/);
  if (en > 0) s = s.slice(0, en);
  var all = s.split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return x; });
  // 행 시작 = 이름 줄(이름 뒤 같은 줄이나 다음 줄에 "(漢字"). 바로 앞 줄이 관계·행번호면 거기서 시작(#10형: 번호·관계·이름 순)
  var starts = [];
  all.forEach(function (L, i) {
    if (!/^[가-힣]{2,4}(\s*\(\s*[一-鿿]|$)/.test(L)) return;
    if (!/\(\s*[一-鿿]/.test(L) && !/^\(\s*[一-鿿]/.test(all[i + 1] || '')) return;
    if (JM_REL_RE_.test(L) || /^(거주자|세대주|성명|관계)$/.test(L)) return;
    var st = i;
    while (st > 0 && (JM_REL_RE_.test(all[st - 1]) || /^\d{1,2}$/.test(all[st - 1])) && i - st < 2) st--;
    starts.push(st);
  });
  var rowsLines = [];
  if (starts.length && starts.length === (s.match(/\d{6}\s*-\s*[\d*]{7}/g) || []).length) {
    starts.forEach(function (st, k) { rowsLines.push(all.slice(st, k + 1 < starts.length ? starts[k + 1] : all.length)); });
  } else {
    // 이름 줄로 못 나누면 주민번호를 행 끝으로 삼아 나눈다(앞 주민번호 뒤 ~ 이 주민번호 + 다음 줄 상태)
    var cur = [];
    all.forEach(function (L) { cur.push(L); if (/\d{6}\s*-\s*[\d*]{7}/.test(L)) { rowsLines.push(cur); cur = []; } });
    if (cur.length && rowsLines.length) rowsLines[rowsLines.length - 1] = rowsLines[rowsLines.length - 1].concat(cur);
  }
  var out = [];
  rowsLines.forEach(function (lines) {
    var joined = lines.join('\n'), m = /(\d{6})\s*-\s*([\d*]{7})/.exec(joined);
    if (!m) return;
    var p = { 관계: '', 이름: '', 한자: '', 주민번호: m[1] + '-' + m[2].charAt(0) + '******', 전입일: '', 신고일: '', 변동사유: '', 상태: '' };
    var ds = [];
    lines.forEach(function (L) {
      ds = ds.concat(jmDateList_(L));
      var w = L.replace(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g, ' ').replace(/^\d{1,2}\s+/, '').replace(/\s+/g, ' ').trim();
      if (!w) return;
      if (!p.관계 && JM_REL_RE_.test(w)) { p.관계 = w.replace(/\s+/g, ''); return; }
      var rs = jmReasonOf_(w);
      if (!p.변동사유 && rs) { p.변동사유 = rs; return; }
      if (/\d{6}\s*-/.test(w) || /^(거주자|거주불명자|말소자)$/.test(w)) return;
      var nm = /^([가-힣]{2,4})(?:\s*\(\s*([一-鿿]{1,5}))?/.exec(w);
      if (!p.이름 && nm && !/^(거주자|세대주|등록상태|변동사유|성명|관계|번호)$/.test(nm[1]) && !/^(주민|등록|발생|신고|변동|세대|사유|상태|이하|여백)/.test(nm[1])) { p.이름 = nm[1]; p.한자 = nm[2] || ''; }
    });
    p._ds = ds.slice(); // 글자 순서 그대로(아래에서 앞 행 몫 날짜를 되돌려 줄 때 씀)
    ds.sort(); // 발생일(전입일) ≤ 신고일
    p.전입일 = ds[0] || ''; p.신고일 = ds[1] || ds[0] || '';
    var st = /(거주불명자|거주자|말소자|재외국민|국외이주)/.exec(joined);
    if (st) p.상태 = st[1];
    if (!p.관계 || !p.이름) p.확인필요 = true;
    if (ds.length > 2) p.확인필요 = true; // 다른 행 날짜가 섞임
    out.push(p);
  });
  // [2026.10.18 3차 수정 N] 날짜가 한 행씩 밀린 표 — 글자인식이 "(漢字" 닫는 괄호와 함께 앞 행의 발생일·신고일을 다음 행 이름 뒤에 둔다
  //  (고객K 등본: 배우자 고객K 배우자 행에 날짜가 없고 자녀 고객K 자녀 행에 날짜 4개 "1991-02-07 1991-02-12 / 1996-02-01 1996-02-01" → 고객K 자녀 전입일이 1991-02-07로 잘못 붙음).
  //  한 행에 날짜 짝(발생일·신고일)이 둘 이상이고 바로 앞 행들이 날짜가 없으면, 글자 순서대로 앞 짝부터 앞 행에 되돌려 준다(행마다 한 짝 — 표 칸 순서와 같음)
  for (var k = 0; k < out.length; k++) {
    var q = out[k], dsk = q._ds || [];
    if (dsk.length < 4 || dsk.length % 2) continue;
    var empties = [];
    for (var j = k - 1; j >= 0 && !(out[j]._ds || []).length; j--) empties.unshift(out[j]);
    var give = Math.min(empties.length, dsk.length / 2 - 1);
    if (!give) continue;
    empties.slice(empties.length - give).forEach(function (e, i) {
      var pr = dsk.slice(i * 2, i * 2 + 2).sort();
      e.전입일 = pr[0]; e.신고일 = pr[1]; e._ds = pr; e.날짜보정 = '다음 행 글자에서 옮김(표 칸 순서)';
      if (!e.변동사유 && q.변동사유) e.변동사유 = q.변동사유;
      e.확인필요 = true; // [2026.10.29 땜질 심사] 옮긴 날짜는 원문 칸에서 읽은 것이 아니므로 확인 표시를 지우지 않는다(예전엔 지워 확정처럼 보였다)
    });
    var rest = dsk.slice(give * 2).sort();
    q.전입일 = rest[0]; q.신고일 = rest[1] || rest[0]; q._ds = rest; q.날짜보정 = q.날짜보정 || '앞 행으로 날짜 일부를 옮김(표 칸 순서)';
    q.확인필요 = true;
  }
  out.forEach(function (p) { delete p._ds; });
  return out;
}

// [2026.10.15] 국세청 기준시가(상업용 건물/오피스텔) 조회 — "고시일자 단위면적당 기준시가 건물면적" 연도별 표. 토지 포함 기준시가 = 단가 × 면적.
// 고시일(매년 1월 1일)부터 적용(공동주택·공시지가의 4월 말 고시와 다름 → 행에 jan 표시)
// [2026.10.16 1:1 고객X — 세무사님: "건물기준시가 자료를 제대로 해독하지 못하고 있다"] 홈택스 "건물기준시가(양도)" 계산 결과 출력물 —
//  취득·양도 연도, 건물면적, ㎡당 개별공시지가(취득·양도 당시), 취득·양도 당시 건물기준시가. 개별공시지가 표로 잘못 읽어 "연도별 가격 못 읽음"이라 물었다
function docBldStdCalcParse_(text) {
  var t = String(text || '');
  var num = function (x) { return Number(String(x || '').replace(/[^\d]/g, '')) || 0; };
  // [2026.10.17 묶음11] 홈택스 "건물기준시가(상속/증여)" 계산 결과 — 본문의 "m2당 개별공시지가" 낱말 때문에 개별공시지가 표로 잘못 읽어 "연도별 가격 못 읽음"이라 물었다(고객G 상가 증여).
  //  상속·증여 당시 건물기준시가 = ㎡당 금액 × 건물면적 — 곱해서 맞을 때만 확정(보충적 평가 §61①, 토지분은 공시지가 × 대지권 면적으로 따로)
  if (/건\s*물\s*기\s*준\s*시\s*가\s*\(\s*상\s*속\s*\/?\s*증\s*여\s*\)/.test(t) && /기\s*준\s*시\s*가\s*계\s*산\s*결\s*과/.test(t)) {
    var g = { 종류: '건물기준시가 계산(상속·증여, 홈택스)', 경고: [] }, gm, fl = t.replace(/\s+/g, ' ');
    gm = /상\s*속\s*\(?\s*증\s*여\s*\)?\s*당\s*시\s*\(\s*((?:19|20)\d{2})\s*\)\s*건\s*물\s*기\s*준\s*시\s*가\s*=\s*([\d,]+)\s*원\s*\/\s*m\s*2?\s*[xX×]\s*([\d.]+)\s*m\s*2?\s*=\s*([\d,]+)\s*원/.exec(fl);
    if (gm) { g.평가연도 = Number(gm[1]); g.면적당금액 = num(gm[2]); g.건물면적 = Number(gm[3]); g.건물기준시가 = num(gm[4]); }
    gm = /신\s*축\s*년\s*도\s*((?:19|20)\d{2})/.exec(fl); if (gm) g.신축연도 = Number(gm[1]);
    if (!g.건물면적) { gm = /건\s*물\s*면\s*적\s*([\d.]+)\s*(?:m2|㎡|m²)/.exec(fl); if (gm) g.건물면적 = Number(gm[1]); }
    if (!g.평가연도) { gm = /상\s*속\s*\(?\s*증\s*여\s*\)?\s*년\s*도\s*((?:19|20)\d{2})/.exec(fl); if (gm) g.평가연도 = Number(gm[1]); }
    gm = /m\s*2\s*당\s*개\s*별\s*공\s*시\s*지\s*가\s*([\d,]{5,})/.exec(fl.replace(/㎡/g, 'm2')); if (gm) g.토지단가 = num(gm[1]); // 토지분 계산용(대지권 면적은 등기부·계약서에서)
    // 검산: ㎡당 금액 × 면적(원 미만 버림) = 건물기준시가
    if (g.건물기준시가 && g.면적당금액 && g.건물면적) g.검산 = Math.floor(g.면적당금액 * g.건물면적) === g.건물기준시가 ? '일치(㎡당 금액 × 면적)' : '불일치';
    if (!g.건물기준시가) g.경고.push('상속·증여 당시 건물기준시가를 읽지 못함 — 원문 확인');
    else if (g.검산 === '불일치') g.경고.push('㎡당 금액 × 면적이 건물기준시가와 다름 — 원문 확인');
    var gw = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : '—'; };
    var gmd = '### ' + g.종류 + '\n\n' + docMdTable_([['평가연도(상속·증여 당시)', g.평가연도], ['신축연도', g.신축연도], ['건물면적', g.건물면적 ? g.건물면적 + '㎡' : ''], ['㎡당 금액', g.면적당금액 ? gw(g.면적당금액) : ''], ['건물기준시가', g.건물기준시가 ? gw(g.건물기준시가) + (g.검산 ? ' (' + g.검산 + ')' : '') : ''], ['㎡당 개별공시지가(토지분 계산용)', g.토지단가 ? gw(g.토지단가) : '']])
      + '\n\n- 참고: 건물분만의 기준시가 — 토지분은 ㎡당 개별공시지가 × 대지권 면적으로 따로 더함(상증법 §61①)' + (g.경고.length ? '\n' + g.경고.map(function (x) { return '- ⚠ ' + x; }).join('\n') : '');
    return { type: 'bldstd', label: g.종류, result: g, md: gmd };
  }
  if (!/건\s*물\s*기\s*준\s*시\s*가\s*\(\s*양\s*도\s*\)/.test(t) || !/기\s*준\s*시\s*가\s*계\s*산\s*결\s*과/.test(t)) return null;
  var r = { 종류: '건물기준시가 계산(양도, 홈택스)', 경고: [] }, m;
  var line = function (re) { var x = re.exec(t); if (!x) return null; var seg = t.slice(x.index, x.index + 160).split(/\n/)[0]; var am = seg.match(/\d{1,3}(?:,\d{3})+/g) || []; return { y: Number(x[1]), v: am.length ? num(am[am.length - 1]) : 0 }; };
  var tr = line(/양\s*도\s*당\s*시\s*\(\s*((?:19|20)\d{2})\s*\)\s*건\s*물\s*기\s*준\s*시\s*가/); if (tr) { r.양도연도 = tr.y; r.양도건물기준시가 = tr.v; }
  var aq = line(/취\s*득\s*당\s*시\s*\(\s*((?:19|20)\d{2})\s*\)\s*건\s*물\s*기\s*준\s*시\s*가/); if (aq) { r.취득연도 = aq.y; r.취득건물기준시가 = aq.v; }
  m = /건\s*물\s*면\s*적\s*\n?\s*([\d.]+)\s*(?:m2|㎡|m²)/.exec(t); if (m) r.건물면적 = Number(m[1]);
  m = /취\s*득\s*당\s*시\s*건\s*물\s*구\s*조\s*\n?\s*([^\n]{2,30}?조)/.exec(t); if (m) r.취득구조 = m[1].replace(/\s+/g, '');
  m = /취\s*득\s*당\s*시\s*m2?\s*당?\s*개\s*별\s*공\s*시\s*지\s*가[^\d]{0,20}(\d{1,3}(?:,\d{3})+)/.exec(t.replace(/㎡/g, 'm2')); if (m) r.취득공시지가단가 = num(m[1]);
  m = /양\s*도\s*당\s*시\s*m2?\s*당?\s*개\s*별\s*공\s*시\s*지\s*가[^\d]{0,20}(\d{1,3}(?:,\d{3})+)/.exec(t.replace(/㎡/g, 'm2')); if (m) r.양도공시지가단가 = num(m[1]);
  if (!r.취득건물기준시가) r.경고.push('취득당시 건물기준시가를 읽지 못함 — 원문 확인');
  if (!r.양도건물기준시가) r.경고.push('양도당시 건물기준시가를 읽지 못함 — 원문 확인');
  var w = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : '—'; };
  var md = '### ' + r.종류 + '\n\n| 구분 | 연도 | 건물기준시가 | ㎡당 개별공시지가 |\n|---|---|---|---|\n| 취득당시 | ' + (r.취득연도 || '—') + ' | ' + w(r.취득건물기준시가) + ' | ' + w(r.취득공시지가단가) + ' |\n| 양도당시 | ' + (r.양도연도 || '—') + ' | ' + w(r.양도건물기준시가) + ' | ' + w(r.양도공시지가단가) + ' |\n\n건물면적 ' + (r.건물면적 || '—') + '㎡' + (r.경고.length ? '\n\n' + r.경고.map(function (x) { return '⚠ ' + x; }).join('\n') : '');
  return { type: 'bldstd', label: r.종류, result: r, md: md };
}

function docOfficetelStdParse_(text) {
  var t = String(text || '');
  // [2026.10.23 ㄷ4] 홈택스 조회 화면 제목이 "상업용 건물·오피스텔 기준시가"(가운뎃점)로도 나온다 — 어느 쪽이든 같은 국세청 고시(상증법 §61①3호 오피스텔·상업용 건물 기준시가)
  if (!/기\s*준\s*시\s*가\s*\(\s*상\s*업\s*용\s*건\s*물\s*\/?\s*오\s*피\s*스\s*텔|상\s*업\s*용\s*건\s*물\s*[·ㆍ/,및]\s*오\s*피\s*스\s*텔\s*기\s*준\s*시\s*가|오\s*피\s*스\s*텔\s*기\s*준\s*시\s*가\s*조\s*회/.test(t)) return null;
  var r = { 종류: '기준시가(상업용 건물/오피스텔)', 가격: [], 경고: [] };
  var m = /상\s*세\s*주\s*소\s*\n+\s*([^\n]{6,80})\n+\s*([^\n]{2,40}호)/.exec(t.replace(/입\s*력\s*주\s*소\s*\n+\s*상\s*세\s*주\s*소/, '상세주소'));
  if (m) r.소재지 = (m[1] + ' ' + m[2]).replace(/\s+/g, ' ').trim();
  var re = /((?:19|20)\d{2})\.01\.01\s+(\d{1,3}(?:,\d{3})+)\s+(\d{1,4}(?:\.\d+)?)/g, x;
  while ((x = re.exec(t))) r.가격.push({ 연도: Number(x[1]), 기준일: x[1] + '-01-01', 단가: ppNum_(x[2]), 면적: Number(x[3]), 가격: Math.floor(ppNum_(x[2]) * Number(x[3])), jan: true });
  // [2026.10.23 ㄷ4] 호 단위 조회 결과(건물명·호·소재지·전용면적·고시 기준일·㎡당 기준시가·기준시가 합계 — 칸이 줄마다 하나씩) — 합계 칸이 있으면 그것이 그 호의 기준시가(건물+부속토지, 홈택스 안내문).
  //  예전엔 연도별 표("YYYY.01.01 단가 면적") 꼴만 읽어 호 단위 결과가 종류 미정이 됐고 오피스텔에 아파트 공동주택가격이 붙었다(가상상속4 — 결함 B4)
  if (!r.가격.length) {
    var fl = t.replace(/\s+/g, ' ');
    var tm = /기\s*준\s*시\s*가\s*합\s*계\s*\(?\s*원?\s*\)?\s*[:：]?[^\d]{0,40}?(\d{1,3}(?:,\d{3}){2,})/.exec(fl) || /(\d{1,3}(?:,\d{3})+)\s+(\d{1,3}(?:,\d{3}){2,})(?![\d,])/.exec(fl);
    var ym = /((?:19|20)\d{2})\s*[-.]\s*0?1\s*[-.]?\s*0?1(?![\d])/.exec(fl) || /고\s*시[^\d]{0,30}((?:19|20)\d{2})/.exec(fl);
    var um = /(?:㎡|m2|m²)\s*당\s*기\s*준\s*시\s*가[^\d]{0,30}?(\d{1,3}(?:,\d{3})+)/.exec(fl), am = /전\s*용\s*면\s*적[^\d]{0,30}?(\d{1,4}(?:\.\d+)?)/.exec(fl);
    var tot = tm ? ppNum_(tm[tm.length - 1]) : 0, unit = um ? ppNum_(um[1]) : (tm && tm.length > 2 ? ppNum_(tm[1]) : 0), area = am ? Number(am[1]) : 0;
    if (tot && ym) { var row = { 연도: Number(ym[1]), 기준일: ym[1] + '-01-01', 가격: tot, jan: true, 호단위: true }; if (unit) row.단가 = unit; if (area) row.면적 = area; if (unit && area && Math.abs(Math.floor(unit * area) - tot) > tot * 0.02) row.확인필요 = true; r.가격.push(row); }
    if (!r.소재지) {
      var lm = /([가-힣A-Za-z0-9]{2,20})\s+(\d{1,5})\s+((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[가-힣]*\s+[가-힣]+(?:시|군|구)\s+[가-힣0-9]+(?:동|읍|면|리|가))\s*(?:\(\s*[가-힣]*\s*\))?\s*(?:호\s*)?(\d{1,5}(?:-\d{1,5})?)?/.exec(fl);
      if (lm) r.소재지 = (lm[3] + (lm[4] ? ' ' + lm[4] : '') + ' ' + lm[1] + ' ' + lm[2] + '호').replace(/\s+/g, ' ').trim();
    }
  }
  if (!r.가격.length) return null;
  var md = '### ' + r.종류 + (r.소재지 ? ' · ' + r.소재지 : '') + '\n\n| 고시일 | ㎡당 | 면적 | 기준시가 |\n|---|---|---|---|\n' + r.가격.map(function (q) { return '| ' + q.기준일 + ' | ' + q.단가.toLocaleString('ko-KR') + ' | ' + q.면적 + ' | ' + q.가격.toLocaleString('ko-KR') + ' |'; }).join('\n');
  return { type: 'pubprice', label: r.종류, result: r, md: md };
}

// =========================================================
// [2026.10.10] 매매계약서·부동산거래계약 신고필증·중개대상물 확인설명서(+중개보수 영수증) 자동 정리 — 토큰 0, ES5
// 세 서류를 함께 읽어 금액·계약일·잔금일·면적·소재지·당사자를 서로 대조한다(세무사님: "함께 작업하면 보완이 많이 된다").
// 원칙: 계약금+중도금+잔금=매매대금처럼 스스로 검산되는 값만 확정, 나머지는 ⚠확인필요(지어내지 않음).
// =========================================================
// 금액 글자 → 숫자. OCR이 천 단위 쉼표를 마침표로 읽기도 한다("184,003.296" "49.312,500").
function ctNum_(s) {
  var x = String(s || '').replace(/\s/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(x)) return Number(x.replace(/[.,]/g, ''));
  x = x.replace(/,/g, '');
  return /^\d+(\.\d+)?$/.test(x) ? Number(x) : null;
}

// 한글 금액("일억이천오백만", "금 삼천만원정") → 숫자
function ctKorAmt_(k) {
  k = String(k || '').replace(/[\s금원정整]/g, '');
  if (!/^[일이삼사오육칠팔구십백천만억영]+$/.test(k)) return null;
  var D = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 영: 0 }, U = { 십: 10, 백: 100, 천: 1000 };
  var total = 0, sect = 0, num = 0;
  for (var i = 0; i < k.length; i++) {
    var ch = k[i];
    if (D[ch] !== undefined) num = D[ch];
    else if (U[ch]) { sect += (num || 1) * U[ch]; num = 0; }
    else if (ch === '만' || ch === '억') { sect += num; num = 0; total += (sect || 1) * (ch === '만' ? 10000 : 100000000); sect = 0; }
  }
  return (total + sect + num) || null;
}

// 글 속 금액 모두: ₩123,000,000 / 123,000,000원 / 금 일억이천만원 / 1억 6500만원
function ctMoneyList_(s) {
  // 표준양식은 "계약금 -金이천사백만 원整"처럼 한자 金 + 한글 숫자 — OCR이 金을 "숲", 억을 "역"으로 읽기도 한다
  // ₩를 OCR이 "#"이나 "W"로 읽기도 한다(W는 천 단위 쉼표가 있을 때만)
  var out = [], m, re = /(?:[₩#]\s*([\d][\d,.\s]{2,18}\d)|W\s*(\d{1,3}(?:[,.]\d{3})+))|([\d]{1,3}(?:[,.]\s?\d{3}){1,4})\s*원|(?:金|숲|금|-)\s*-?\s*([일이삼사오육칠팔구십백천만억역영]{2,20}(?:\s+[일이삼사오육칠팔구십백천만억역영]{1,10}){0,3})|(\d{1,4})\s*억\s*(?:(\d{1,4})\s*천)?\s*(?:(\d{1,4})\s*만)?\s*원?/g;
  while ((m = re.exec(s))) {
    var v = null;
    if (m[1]) v = ctNum_(m[1]);
    else if (m[2]) v = ctNum_(m[2]);
    else if (m[3]) v = ctNum_(m[3]);
    else if (m[4]) { var kw = m[4].replace(/역/g, '억').replace(/\s+/g, ''); v = /[만억]/.test(kw) ? ctKorAmt_(kw) : null; }
    else if (m[5]) v = Number(m[5]) * 100000000 + (m[6] ? Number(m[6]) * 10000000 : 0) + (m[7] ? Number(m[7]) * 10000 : 0);
    if (v && v >= 10000) out.push({ v: v, at: m.index, end: re.lastIndex, won: !!(m[1] || m[2]) });
  }
  return out;
}

function ctYmd_(y, m, d) { return docYmd_(y, m, d); } // [2026.10.23 코드정리] docYmd_와 같던 복제

function ctDates_(s) {
  var out = [], m, re = /((?:19|20)\d{2})\s*[년.\-/]\s*(\d{1,2})\s*[월.\-/]\s*(\d{1,2})\s*일?/g;
  while ((m = re.exec(s))) { var mo = Number(m[2]), da = Number(m[3]); if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) out.push({ d: ctYmd_(m[1], mo, da), at: m.index, end: re.lastIndex }); }
  return out;
}

// 이름표 뒤 첫 금액(다음 이름표 전까지)
function ctMoneyAfter_(s, labelRe, span) {
  var m = labelRe.exec(s);
  if (!m) return null;
  var seg = s.slice(m.index + m[0].length, m.index + m[0].length + (span || 120));
  var stop = seg.search(/(매매\s*대금|계\s*약\s*금|중\s*도\s*금|잔\s*금|융\s*자\s*금|보\s*증\s*금|임대\s*보증금)/);
  if (stop > 0) seg = seg.slice(0, stop);
  var l = ctMoneyList_(seg);
  return l.length ? l[0].v : null;
}

// 같은 이름표가 여러 번 나올 때(제목 "월세 계약서"와 칸 "월 세 -金삼십오만") 금액이 붙은 첫 자리
function ctMoneyAfterAny_(s, labelRe, span) {
  var re = new RegExp(labelRe.source, 'g'), m;
  while ((m = re.exec(s))) { var v = ctMoneyAfter_(s.slice(m.index), labelRe, span); if (v) return v; }
  return null;
}

// 금액 목록에서 합이 total이 되는 조합(2~5개) — 하나뿐일 때만 돌려준다(여럿이면 어느 것인지 모르므로 null)
function ctUniqueSubset_(total, cands) {
  // 같은 금액이 두 번 쓰인 분할(중도금 2.8억 두 번 등)도 맞추도록 금액마다 최대 2번까지 쓸 수 있게 하되, 값이 같은 조합은 하나로 센다
  var cnt = {};
  cands.forEach(function (x) { if (x > 0 && x < total) cnt[x] = Math.min(2, (cnt[x] || 0) + 1); });
  var c = [];
  Object.keys(cnt).map(Number).sort(function (a, b) { return b - a; }).slice(0, 12).forEach(function (x) { for (var k = 0; k < cnt[x]; k++) c.push(x); });
  var sols = {}, nSol = 0;
  (function rec(i, sum, pick) {
    if (nSol > 1) return;
    if (sum === total && pick.length >= 2) { var key = pick.slice().sort().join(','); if (!sols[key]) { sols[key] = pick.slice(); nSol++; } return; }
    if (i >= c.length || sum > total || pick.length >= 5) return;
    pick.push(c[i]); rec(i + 1, sum + c[i], pick); pick.pop(); rec(i + 1, sum, pick);
  })(0, 0, []);
  return nSol === 1 ? sols[Object.keys(sols)[0]] : null;
}

// ---- 서류 묶음 나누기 — 한 PDF에 계약서+확인설명서+신고필증이 같이 스캔된 경우가 많다 ----
function ctSplit_(text) {
  var t = String(text || ''), marks = [], m;
  var res = [
    ['dealreport', /부\s*동\s*산\s*거\s*래\s*계\s*약\s*신\s*고\s*필\s*증\s*(?:\n|$)/g],
    ['brokerdesc', /중\s*개\s*대\s*상\s*물\s*확\s*인\s*[·ㆍᆞ•.]?\s*설\s*명\s*서\s*\[\s*[ⅠⅡⅢⅣIVl1-4]+\s*\]/g],
    ['contract', /(?:^|\n)[^\n]{0,40}(?:매\s*매|공\s*급|분\s*양)\s*(?:전\s*자\s*)?계\s*약\s*서(?=\s|$)(?![^\n]{0,6}(?:를|을|에|의|상))/g]
  ];
  res.forEach(function (x) { while ((m = x[1].exec(t))) { if (x[0] === 'contract' && DOC_WORK_TITLE_RE_.test(m[0].replace(/\s+/g, ''))) continue; marks.push({ type: x[0], at: m.index }); } }); // [2026.10.18 원인13] "시공 및 자재공급 계약서" 제목 줄은 매매·분양 계약서가 아님
  marks.sort(function (a, b) { return a.at - b.at; });
  // 같은 종류가 이어지면 하나로(여러 쪽짜리 서류)
  var segs = [];
  marks.forEach(function (k) { if (!segs.length || segs[segs.length - 1].type !== k.type) segs.push({ type: k.type, at: k.at }); });
  if (!segs.length) return [];
  segs[0].at = 0; // 첫 제목 앞 글(계약서 머리 등)은 첫 서류에
  return segs.map(function (s, i) { return { type: s.type, text: t.slice(s.at, i + 1 < segs.length ? segs[i + 1].at : t.length) }; });
}

function ctParseContract_(text) {
  var t = String(text || ''), flat = t.replace(/\s+/g, ' ');
  // [2026.10.17 세무사님 원칙 — 내용 항목별로] 조합원입주권·분양권 매매계약서(협회 서식) — 분양금액·권리가액·추가분담금·납부분담금·프리미엄 표와 승계 융자·승계 분담금을 항목으로 읽는다(고객AA).
  //  같은 PDF 뒤에 붙은 "종전토지 매매계약서"(입주권 계약서의 내용에 따른다)는 같은 거래의 부속 계약서라 따로 읽어 대조만 하고 금액을 겹쳐 세지 않는다
  var ipHead = t.slice(0, 600), isIpju = /조\s*합\s*원\s*입\s*주\s*권[^\n]{0,8}매\s*매/.test(ipHead) || (/입\s*주\s*권/.test(ipHead) && /권\s*리\s*가\s*액/.test(t) && /프\s*리\s*미\s*엄/.test(t)), isBunGwon = !isIpju && /분\s*양\s*권[^\n]{0,8}(?:매\s*매|전\s*매)/.test(ipHead);
  var annexRe = /종\s*전\s*토\s*지\s*계\s*약\s*서|입\s*주\s*권\s*계\s*약\s*서\s*의\s*내\s*용\s*에\s*따/, annex = null;
  if (isIpju || isBunGwon) {
    var anm = /(?:^|\n|\s)[^\n]{0,12}매\s*매\s*계\s*약\s*서/g, an; anm.lastIndex = 200;
    while ((an = anm.exec(t))) { if (annexRe.test(t.slice(an.index))) { annex = ctParseContract_(t.slice(an.index)); t = t.slice(0, an.index); flat = t.replace(/\s+/g, ' '); break; } }
  }
  var r = { 종류: isIpju ? '조합원입주권 매매계약서' : isBunGwon ? '분양권 매매계약서' : /공\s*급\s*계\s*약|분\s*양\s*계\s*약/.test(t) ? '분양(공급)계약서' : /손실\s*보상|보상\s*계약|협의\s*취득/.test(t) ? '보상(협의취득)계약서' : '매매계약서', 경고: [] };
  if (!isIpju && !isBunGwon && annexRe.test(t)) r.종전토지부속 = true; // 따로 스캔된 종전토지 계약서 — 부르는 쪽이 입주권 계약서와 묶는다
  if (annex) r.종전토지계약 = { 매매대금: annex.매매대금 || null, 계약금: annex.계약금 || null, 잔금: annex.잔금 || null, 잔금일: annex.잔금일 || '', 소재지: annex.소재지 || '' };
  // 소재지 — "소재지" 뒤 또는 "1. (부동산의 표시)" 뒤 첫 주소 모양
  var sm = /소\s*재\s*지\s*[:：]?\s*([^\n]{6,80})/.exec(t);
  if (sm && /\d/.test(sm[1]) && /(시|군|구|동|읍|면|리|로|길)\s/.test(sm[1] + ' ')) r.소재지 = sm[1].replace(/\s+/g, ' ').trim();
  if (!r.소재지) { var am = new RegExp(CT_SIDO_RE_.source + '[^\\n]{2,60}').exec(t.slice(0, 1500)); if (am) r.소재지 = am[0].trim(); }
  // [2026.10.17] 표의 같은 줄에 이어진 칸 이름(토지·지목·면적·구조·용도·대지권)까지 소재지로 읽던 것을 자른다(고객W: "…1421호 토 지지목 대"가 계산기 소재지 칸에 들어감)
  if (r.소재지) r.소재지 = r.소재지.replace(/^(.*?(?:\d|호|번지))\s+(?:토\s*지|지\s*목|면\s*적|구\s*조|용\s*도|대\s*지\s*권)(?=\s|$|[가-힣:：]).*$/, '$1');
  // [2026.10.17] 입주권·분양 계약서의 물건 표시 줄은 "…000동 0000호 TYPE 74 계약면적 169.33㎡ 분양면적 …"처럼 평형·면적 칸이 이어진다 — 호수에서 자른다(고객AA)
  if (r.소재지) r.소재지 = r.소재지.replace(/^(.*?\d\s*호)\s+(?:TYPE|타\s*입|계\s*약\s*면\s*적|분\s*양\s*면\s*적|전\s*용\s*면\s*적|공\s*급\s*면\s*적|\d{2,3}\s*[A-Z]?\s*(?:형|타입)|\d[\d.,]*\s*(?:㎡|m2|m²))(?=\s|$|\d|[가-힣]).*$/i, '$1');
  // [2026.10.17] 집합건물 계약서 — 소재지 줄은 "…빌라 제3동"(1동 건물 표시)에서 끝나고 호수는 "건물의 번호: 제3동 제3층 제301호" 줄에 따로 있다(고객X).
  //  공동주택가격·건축물대장 조회는 동·호가 있어야 그 호를 찾으므로, 소재지에 호가 없으면 건물의 번호 줄의 층·호를 붙인다
  if (r.소재지 && !/\d\s*호(?![가-힣])/.test(r.소재지)) { var bno = /건\s*물\s*의\s*번\s*호\s*[:：]?\s*[^\n\[]{0,20}?((?:제?\s*\d{1,3}\s*층\s*)?제?\s*\d{1,5}\s*호)(?![가-힣])/.exec(t); if (bno) r.소재지 += ' ' + bno[1].replace(/\s+/g, ' ').trim(); }
  // [2026.10.16] 여러 필지를 한 계약서로 판 경우(고객Y: 511-1·511-3·511-4 답 3필지 일괄 5천만원) — 부동산 표시(제1조 앞)의 주소를 모두 모은다.
  //  첫 필지만 소재지로 잡아 등기부(511-3) 거래와 짝이 안 맞고 양도거래가 2건으로 갈라졌다.
  var hEnd = t.search(/계\s*약\s*내\s*용|제\s*1\s*조/), head = t.slice(0, hEnd > 0 ? hEnd : 1500), lre = new RegExp(CT_SIDO_RE_.source + '[^\\n]{2,60}', 'g'), lm, locs = [];
  while ((lm = lre.exec(head))) { var lv = lm[0].replace(/\s+/g, ' ').trim(); if (/\d/.test(lv) && locs.indexOf(lv) === -1) locs.push(lv); }
  if (locs.length >= 2) r.소재지목록 = locs;
  var jm = /지\s*목\s*[:：]?\s*(대|전|답|임야|잡종지|과수원|목장용지|공장용지|창고용지|도로|구거|하천|주차장|주유소용지)(?=\s|$|\d)/.exec(t);
  if (jm) r.지목 = jm[1];
  var areas = [], ar = /([\d][\d,.]*)\s*(?:m2|㎡|m'|평방미터|m²)/g, a;
  while ((a = ar.exec(flat))) { var av = Number(a[1].replace(/,/g, '')); if (av > 0 && av < 1e7) areas.push(av); }
  if (areas.length) { r.토지면적 = areas[0]; if (areas.length > 1) r.건물면적 = areas[areas.length > 2 ? 2 : 1]; }
  var dj = /(\d[\d,.]*)\s*분의\s*(\d[\d,.]*)/.exec(flat);
  if (dj) r.대지권비율 = dj[1] + '분의 ' + dj[2];
  var um = /용\s*도\s*[:：]?\s*([가-힣]{2,10}(?:주택|시설|아파트|빌라|오피스텔|상가|근린생활시설))/.exec(flat);
  if (um) r.건물용도 = um[1];
  var gm = /구\s*조\s*[:：]?\s*([가-힣\s]{2,16}(?:조|구조))/.exec(flat);
  if (gm) r.구조 = gm[1].replace(/\s+/g, '');
  // 금액 — 이름표 뒤 금액, 그다음 검산
  // [2026.10.17] 입주권·분양권 계약서는 표의 "분양금액"이 "매매대금"보다 앞에 있다 — 매매대금 이름표를 먼저(고객AA: 분양금액 5.047억을 매매대금으로 읽었다)
  r.매매대금 = ((isIpju || isBunGwon) ? ctMoneyAfterAny_(flat, /매\s*매\s*대\s*금/, 140) : null) || ctMoneyAfter_(flat, /매\s*매\s*대\s*금|공\s*급\s*(?:금액|대금)|분\s*양\s*(?:금액|대금)|총\s*(?:매매|공급|분양)\s*(?:대금|금액)|보\s*상\s*금\s*액/, 140);
  r.계약금 = ctMoneyAfter_(flat, /계\s*약\s*금/, 120);
  r.잔금 = ctMoneyAfter_(flat, /잔\s*금\s*[:：]?/, 140);
  var mids = [], mr = /중\s*도\s*금/g, mm;
  while ((mm = mr.exec(flat))) { var v = ctMoneyAfter_(flat.slice(mm.index), /중\s*도\s*금/, 100); if (v && mids.indexOf(v) === -1) mids.push(v); }
  r.중도금 = mids;
  // 융자금·승계보증금은 그 칸 안의 금액만 — 빈칸이면 다음 칸 금액을 잘못 잡는다.
  // [2026.10.17] 칸 끝(원정·원整·승계)까지 읽고 ₩숫자를 먼저 쓴다 — 8자만 보던 때는 "금 일억이천팔백만원(₩128,000,000)"을 "일억이천"에서 잘라 100,002,800으로 읽었다(고객AA)
  var cellMoney = function (labelRe) {
    var lm0 = labelRe.exec(flat); if (!lm0) return null;
    var seg = flat.slice(lm0.index + lm0[0].length, lm0.index + lm0[0].length + 80), stop = seg.search(/매\s*매\s*대\s*금|계\s*약\s*금|중\s*도\s*금|잔\s*금|보\s*증\s*금|특\s*약|제\s*\d+\s*조/);
    if (stop >= 0) seg = seg.slice(0, stop);
    var close = /원\s*[정整은]|승\s*계/.exec(seg); if (close) seg = seg.slice(0, close.index + close[0].length);
    var l = ctMoneyList_(seg), w = l.filter(function (x) { return x.won; })[0] || l[0];
    return w ? w.v : null;
  };
  r.융자금 = cellMoney(/융\s*자\s*금\s*-?\s*/);
  r.승계보증금 = ctMoneyAfter_(flat, /(?:임대\s*)?보\s*증\s*금[^\n]{0,20}승\s*계|승\s*계[^\n]{0,20}보\s*증\s*금/, 40);
  // [2026.10.17] 대금표의 보증금 칸 "보 증 금 -金 일억구천만(₩190,000,000) … 원은 현상태에서 승계한다"(고객Q) — 칸 안 금액(₩ 먼저, 한글 숫자도)
  if (!r.승계보증금) { var bsm = /보\s*증\s*금\s*[-:：]?\s*(?:[金금숲]\s*-?\s*)?([^.]{0,70}?)(?:현\s*상\s*태\s*(?:에\s*서|대\s*로|로)?|그\s*대\s*로)?\s*(?:매\s*수\s*인\s*이\s*)?승\s*계(?!\s*하\s*지|\s*(?:불|없|안\s*함))/.exec(flat); if (bsm && !/중\s*도\s*금|잔\s*금|계\s*약\s*금/.test(bsm[1])) { var bl = ctMoneyList_('금 ' + bsm[1]), bw = bl.filter(function (x) { return x.won; })[0] || bl[0]; if (bw) { r.승계보증금 = bw.v; r.승계방식 = '보증금 승계'; } } }
  //  표 서식은 글자인식이 칸 이름(보증금 …)과 칸 끝 문구("원은 현상태에서 승계한다")를 떼어 놓는다 — 보증금 칸 금액 + 뒤 250자 안 "승계" + 계약금·중도금·잔금·보증금 합 = 매매대금 검산이 맞을 때만(고객Q: 5천만 + 2.9억 + 1.9억 = 5.3억; 예전엔 1.9억을 중도금으로 읽음)
  var tgtW = ctMoneyList_(flat).filter(function (x) { return x.won; }).map(function (x) { return x.v; }), tgt = r.매매대금 || (tgtW.length ? Math.max.apply(null, tgtW) : 0); // 매매대금 이름표를 못 읽었으면 ₩금액 중 가장 큰 것(아래 대금 보정과 같은 기준)
  if (!r.승계보증금 && tgt) {
    var btm = /보\s*증\s*금\s*[-:：]?\s*/.exec(flat), btv = btm ? ctMoneyAfter_(flat.slice(btm.index), /보\s*증\s*금\s*[-:：]?\s*/, 40) : null;
    if (btv && /승\s*계/.test(flat.slice(btm.index, btm.index + 250)) && (r.계약금 || 0) + mids.reduce(function (s2, x) { return s2 + x; }, 0) + (r.잔금 || 0) + btv === tgt) { r.승계보증금 = btv; r.승계방식 = '대금표 보증금 칸 — 현상태에서 승계'; }
  }
  // [2026.10.17] "중도금은 현전세보증금으로 대체하기로 한다(임대보증금:100,000,000원)"(고객F) · "중도금은 현재 전세금으로 한다"(고객BB) — 승계 문구 없이 중도금(잔금)을 임차인 보증금으로 갈음한 것도 승계보증금.
  //  금액이 괄호로 적혀 있으면 그 금액, 없으면 그 중도금(잔금) 칸 금액
  if (!r.승계보증금) {
    var rpm = /(중\s*도\s*금|잔\s*금)\s*(?:은|는)?\s*[^.\n]{0,12}?(?:현\s*(?:재\s*)?)?(?:의\s*)?(?:전\s*세|임\s*대\s*차?|임\s*차)\s*(?:보\s*증\s*)?금\s*((?:금\s*)?[\d,]{1,12}\s*억?\s*[\d,]{0,5}\s*천?\s*[\d,]{0,5}\s*만?\s*원?)?\s*(?:으\s*로)?\s*(?:대\s*체|갈\s*음|한\s*다|승\s*계)/.exec(flat);
    if (rpm) {
      // 금액이 문장 안("전세보증금 1억9천만원으로 대체" — 고객Q 특약) 또는 뒤 괄호("(임대보증금:100,000,000원)")에 있으면 그 금액
      var rpp = /^[^(（]{0,16}[(（]([^)）]{0,40})/.exec(flat.slice(rpm.index + rpm[0].length, rpm.index + rpm[0].length + 60)), rpl = rpm[2] ? ctMoneyList_(rpm[2]) : [];
      if (!rpl.length && rpp) rpl = ctMoneyList_(rpp[1]);
      var rpv = rpl.length ? rpl[0].v : (/중/.test(rpm[1]) ? (mids.length === 1 ? mids[0] : null) : r.잔금);
      if (rpv) { r.승계보증금 = rpv; r.승계방식 = rpm[1].replace(/\s+/g, '') + '을 임대보증금으로 대체'; }
    }
  }
  // 입주권·분양권 표 항목 — 이름표 뒤 그 칸 금액(₩ 먼저)
  if (isIpju || isBunGwon) {
    var ipLab = /분\s*양\s*금\s*액|권\s*리\s*가\s*액|추\s*가\s*분\s*담\s*금|납\s*부\s*분\s*담\s*금|납\s*부\s*옵\s*션|옵\s*션\s*비\s*용|프\s*리\s*미\s*엄|매\s*매\s*대\s*금|계\s*약\s*내\s*용|제\s*\d+\s*조/;
    var ipAmt = function (labelRe) { // 같은 이름표가 제목("2. 종전토지 및 분양금액·프리미엄 등에 관한 내역")에도 있어 금액이 붙은 첫 자리
      var g = new RegExp(labelRe.source, 'g'), lm1;
      while ((lm1 = g.exec(flat))) {
        var seg = flat.slice(lm1.index + lm1[0].length, lm1.index + lm1[0].length + 90), stop = seg.search(ipLab); if (stop >= 0) seg = seg.slice(0, stop);
        var l = ctMoneyList_(seg), w = l.filter(function (x) { return x.won; })[0] || l[0];
        if (w) return w.v;
        if (/\(\s*₩\s*0\s*\)|₩\s*0(?!\d)/.test(seg)) return 0;
      }
      return null;
    };
    var ip = { 분양금액: ipAmt(/분\s*양\s*(?:금\s*액|가)/), 권리가액: ipAmt(/권\s*리\s*가\s*액/), 추가분담금: ipAmt(/추\s*가\s*분\s*담\s*금/), 납부분담금: ipAmt(/납\s*부\s*분\s*담\s*금/), 프리미엄: ipAmt(/프\s*리\s*미\s*엄\s*(?:금\s*액)?/) };
    // 잔금 중 매수인이 승계하는 분담금(조합에 앞으로 낼 미납 분담금) — "위 잔금 중 금 …(₩192,525,000)원정은 납부하여야 할 분담금 등으로 매수인이 승계"
    var sbm = /잔\s*금\s*중\s*([^.]{0,80}?)(?:은|는)?\s*(?:납\s*부\s*하\s*여\s*야\s*할\s*)?(?:분\s*담\s*금|청\s*산\s*금|중\s*도\s*금)[^.]{0,30}?승\s*계/.exec(flat);
    if (sbm) { var sl = ctMoneyList_(sbm[1]), sw = sl.filter(function (x) { return x.won; })[0] || sl[0]; if (sw) ip.승계분담금 = sw.v; }
    var jsm = /종\s*전\s*(?:토\s*지|자\s*산|부\s*동\s*산)[\s\S]{0,60}?소\s*재\s*지\s*[:：]?\s*([^\n]{6,60}?)(?=\s+(?:지\s*목|토\s*지\s*면\s*적|면\s*적|대\s*지\s*권|건\s*물)|\n|$)/.exec(t);
    if (jsm && /\d/.test(jsm[1])) ip.종전소재지 = jsm[1].replace(/\s+/g, ' ').trim();
    var ck = [];
    if (ip.분양금액 && ip.권리가액 && ip.추가분담금 != null) ck.push('분양금액 − 권리가액 = 추가분담금 ' + (ip.분양금액 - ip.권리가액 === ip.추가분담금 ? '일치' : '불일치'));
    if (r.매매대금 && ip.분양금액 && ip.프리미엄) ck.push('분양금액 + 프리미엄 = 매매대금 ' + (ip.분양금액 + ip.프리미엄 === r.매매대금 ? '일치' : '불일치'));
    if (ip.추가분담금 && ip.납부분담금 != null && ip.승계분담금) ck.push('추가분담금 − 납부분담금 = 승계 분담금 ' + (ip.추가분담금 - ip.납부분담금 === ip.승계분담금 ? '일치' : '불일치'));
    if (annex && annex.매매대금 && ip.권리가액 && ip.프리미엄) ck.push('종전토지 계약 매매대금 = 권리가액 + 프리미엄 ' + (annex.매매대금 === ip.권리가액 + ip.프리미엄 ? '일치' : '불일치'));
    ip.검산 = ck;
    if (ck.some(function (x) { return /불일치$/.test(x); })) r.경고.push('입주권 표 검산 불일치(' + ck.filter(function (x) { return /불일치$/.test(x); }).join(', ') + ') — 원문 확인');
    r.입주권 = ip; if (ip.승계분담금) r.승계분담금 = ip.승계분담금;
  } else {
    // [2026.10.17] 조합원(토지등소유자) 공급계약서 — "분양가(A) · 권리가(B) · 분담금(C)=(A−B)" 표(고객AB)·"분양금액 권리금액 분담금 및 환급금" 표(고객AA 공급계약서).
    //  세 금액이 A − B = C로 맞을 때만. 뒤따르는 분담금 납부 회차 금액들이 분담금과 맞으면 회차로 쪼갠다. 권리가 = 종전 부동산 평가액(취득가액 아님), 분담금 = 새 집 취득에 더 낸 돈
    var abm = /분\s*양\s*(?:가|금\s*액)[\s\S]{0,160}?권\s*리\s*(?:가\s*액|금\s*액|가)[\s\S]{0,220}?분\s*담\s*금([\s\S]{0,500})/.exec(flat);
    if (abm) {
      var ns = (abm[1].match(/\d{1,3}(?:,\d{3}){2,}/g) || []).map(function (x) { return Number(x.replace(/,/g, '')); });
      for (var ai = 0; ai + 2 < Math.min(ns.length, 8); ai++) {
        if (ns[ai] - ns[ai + 1] !== ns[ai + 2] || !ns[ai + 2]) continue;
        var jo = { 분양가: ns[ai], 권리가액: ns[ai + 1], 분담금: ns[ai + 2], 검산: '분양가 − 권리가 = 분담금 일치' }, rest2 = ns.slice(ai + 3).filter(function (x) { return x >= 100000; }), acc = 0;
        for (var aj = 0; aj < Math.min(rest2.length, 10); aj++) { acc += rest2[aj]; if (acc === jo.분담금 && aj >= 1) { jo.납부 = rest2.slice(0, aj + 1); break; } if (acc > jo.분담금) break; }
        r.조합원분양 = jo; r.종류 = '조합원 공급계약서(분양가·권리가·분담금)'; break;
      }
    }
  }
  // [2026.10.18 3차 묶음] 분양(공급)계약서의 "납부일정별 분양금액" 표 — 계약금·중도금 n회·잔금 칸 이름과 금액 줄이 떨어져 읽혀(이름표 뒤 120자 안에 금액이 없음)
  //  계약금·중도금·잔금을 하나도 못 읽었다(고객W 2001 분양: 2천만 + 1,600만×6 + 15,742,000). 표 이름 뒤 금액이 앞에서부터 이어 더해 분양금액(합계)과 딱 맞을 때만
  //  첫 금액 = 계약금, 마지막 = 잔금, 그 사이 = 중도금 회차(소득세법 시행령 §162①: 취득일은 잔금 청산일 — 회차를 지어내지 않고 검산으로 확인된 것만)
  var bunPay = null;
  if (!isIpju && !isBunGwon && !r.조합원분양 && /분\s*양|공\s*급/.test(r.종류) && r.매매대금 && !r.계약금 && !r.잔금 && !mids.length) {
    //  표 머리(표 이름부터 첫 금액 앞까지)에 계약금·잔금 칸 이름이 있어야 납부일정 표 — 본문 "아래의 납부방법에 의하여" 뒤의 토지·건물·부가세 금액표는 회차가 아니다
    var bpre = /납\s*부\s*(?:일\s*정|방\s*법|조\s*건)|분\s*양\s*대\s*금\s*납\s*부/g, bpm;
    while (!bunPay && (bpm = bpre.exec(flat))) {
      var bseg = flat.slice(bpm.index, bpm.index + 900), bnum = [], bx, bre = /(?<![\d,.\-])(\d{1,3}(?:,\d{3}){1,4})(?![\d,])/g;
      while ((bx = bre.exec(bseg))) { var bv = Number(bx[1].replace(/,/g, '')); if (bv >= 100000) bnum.push({ v: bv, at: bx.index }); }
      if (!bnum.length) continue;
      var bhead = bseg.slice(0, bnum[0].at);
      if (!/계\s*약\s*금/.test(bhead) || !/잔\s*금/.test(bhead) || /부\s*가\s*가\s*치\s*세/.test(bhead)) continue;
      for (var bi = 0, bsum = 0; bi < bnum.length; bi++) { bsum += bnum[bi].v; if (bsum === r.매매대금 && bi >= 1) { bunPay = { list: bnum.slice(0, bi + 1).map(function (q) { return q.v; }), head: bhead }; break; } if (bsum > r.매매대금) break; }
    }
    if (bunPay) {
      r.계약금 = bunPay.list[0]; r.잔금 = bunPay.list[bunPay.list.length - 1]; mids = bunPay.list.slice(1, -1); r.중도금 = mids;
      r.분양회차 = { 회차: bunPay.list.length, 검산: '계약금 + 중도금 ' + mids.length + '회 + 잔금 = 분양금액 일치' };
    }
  }
  var all = ctMoneyList_(flat).map(function (x) { return x.v; });
  // ₩숫자 금액(가장 믿을 만함)이 이름표로 읽은 매매대금과 다르면 — 한글 금액이 OCR에서 잘린 것("오억칠천만"→"오억")
  var wons = ctMoneyList_(flat).filter(function (x) { return x.won; }).map(function (x) { return x.v; });
  var wonMax = wons.length ? Math.max.apply(null, wons) : null;
  if (wonMax && r.매매대금 && wonMax !== r.매매대금 && wonMax > r.매매대금) { r.경고.push('한글 금액(' + r.매매대금.toLocaleString('ko-KR') + ')과 숫자 금액(₩' + wonMax.toLocaleString('ko-KR') + ')이 달라 숫자 금액을 씀 — 확인'); r.매매대금 = wonMax; }
  if (!r.매매대금 && wonMax) r.매매대금 = wonMax;
  if (!r.매매대금 && all.length) { r.매매대금 = Math.max.apply(null, all); r.대금추정 = true; }
  // 이름표가 총액을 잘못 잡은 경우(빈 칸 뒤 다음 금액) — 부분 금액이 총액과 같으면 버린다(일시불은 원문 확인)
  ['계약금', '잔금', '융자금', '승계보증금'].forEach(function (f) { if (r[f] && r.매매대금 && r[f] === r.매매대금) r[f] = null; });
  mids = mids.filter(function (x) { return x !== r.매매대금; }); r.중도금 = mids;
  if (r.융자금 && (r.융자금 === r.잔금 || mids.indexOf(r.융자금) !== -1)) r.융자금 = null;
  // 잔금 칸 이름표를 OCR이 놓쳐 잔금이 중도금으로 들어간 경우 — 중도금 지급일 칸이 비어 있고 중도금이 하나뿐이면 그것이 잔금
  if (!r.잔금 && mids.length === 1 && /중\s*도\s*금[\s\S]{0,80}?년\s*월\s*일에\s*지불/.test(t)) { r.잔금 = mids[0]; mids = []; r.중도금 = mids; }
  // 검산: 계약금 + 중도금들 + 잔금 (+융자금/승계보증금) = 매매대금
  var parts = (r.계약금 || 0) + mids.reduce(function (s2, x) { return s2 + x; }, 0) + (r.잔금 || 0);
  var extra = [0, r.융자금 || 0, r.승계보증금 || 0, (r.융자금 || 0) + (r.승계보증금 || 0)];
  r.검산 = '';
  if (r.매매대금 && r.계약금 && (r.잔금 || mids.length)) {
    if (extra.some(function (e) { return parts + e === r.매매대금; })) r.검산 = '일치';
    else r.검산 = '불일치(계약금+중도금+잔금 ' + parts.toLocaleString('ko-KR') + ' ≠ 매매대금)';
  } else if (r.매매대금 && r.계약금 && !r.잔금 && !mids.length) {
    r.잔금 = r.매매대금 - r.계약금; r.잔금계산 = true; r.검산 = '잔금은 매매대금-계약금으로 계산(원문에 숫자 없음)';
  }
  // 한 칸만 비었고 "매매대금-나머지" 금액이 실제로 문서에 적혀 있으면 그 칸의 값으로 확정(문서에 있는 숫자라 지어낸 것이 아님)
  if (r.매매대금 && r.검산 !== '일치') {
    var midSum = (r.중도금 || []).reduce(function (s2, x) { return s2 + x; }, 0);
    var has = function (v) { return v > 0 && all.indexOf(v) !== -1; };
    if (r.계약금 && !r.잔금 && has(r.매매대금 - r.계약금 - midSum)) { r.잔금 = r.매매대금 - r.계약금 - midSum; r.검산 = '일치'; } // [2026.10.23 코드정리] 늘 참이던 괄호(… || true) 지움 — 동작 같음
    else if (!r.계약금 && r.잔금 && has(r.매매대금 - r.잔금 - midSum)) { r.계약금 = r.매매대금 - r.잔금 - midSum; r.검산 = '일치'; }
    else if (r.계약금 && r.잔금 && !midSum && has(r.매매대금 - r.계약금 - r.잔금)) { r.중도금 = [r.매매대금 - r.계약금 - r.잔금]; r.검산 = '일치'; }
    if (r.검산 === '일치') r.경고 = r.경고.filter(function (w) { return !/검산 불일치/.test(w); });
  }
  // 이름표 짝이 안 맞거나 비면(표준양식은 OCR이 ₩금액을 이름표와 떨어뜨려 읽는다) — 글 속 금액들 중 합이 매매대금이 되는
  // 조합이 딱 하나면 그것으로 나눈다: 계약금은 가장 작은 것(계약 때 먼저 내는 돈), 잔금은 가장 큰 것, 나머지는 중도금.
  // 이름표로 읽은 계약금이 조합에 있으면 그것을 계약금으로. 조합이 여럿이면 확정하지 않는다.
  if (r.매매대금 && r.검산 !== '일치') {
    var sol = ctUniqueSubset_(r.매매대금, all);
    if (sol) {
      sol.sort(function (a, b) { return a - b; });
      var kye = r.계약금 && sol.indexOf(r.계약금) !== -1 ? r.계약금 : sol[0];
      var rest = sol.slice(); rest.splice(rest.indexOf(kye), 1);
      var jan = r.잔금 && rest.indexOf(r.잔금) !== -1 ? r.잔금 : Math.max.apply(null, rest);
      rest.splice(rest.indexOf(jan), 1);
      r.계약금 = kye; r.잔금 = jan; r.중도금 = rest; r.잔금계산 = false;
      r.검산 = '일치(금액 조합으로 맞춤 — 계약금·중도금·잔금 구분은 원문 확인)'; r.구분확인필요 = true;
      r.경고 = r.경고.filter(function (w) { return !/검산 불일치/.test(w); });
    }
  }
  if (r.융자금 && (r.융자금 === r.잔금 || r.융자금 === r.계약금 || (r.중도금 || []).indexOf(r.융자금) !== -1)) r.융자금 = null;
  // 계약금 칸만 OCR이 놓쳤고 중도금·잔금은 이름표로 읽힌 경우 — 매매대금에서 빼서 계산(⚠계산값으로 표시)
  if (r.매매대금 && r.검산 !== '일치' && r.검산.indexOf('일치(') !== 0 && !r.계약금 && r.잔금) {
    var rem = r.매매대금 - r.잔금 - (r.중도금 || []).reduce(function (s2, x) { return s2 + x; }, 0);
    if (rem > 0 && rem < r.잔금) { r.계약금 = rem; r.계약금계산 = true; r.검산 = '계약금은 매매대금-중도금-잔금으로 계산(원문에서 못 읽음)'; }
  }
  // 중도금 칸만 놓친 경우(중도금 지급일은 적혀 있음) — 매매대금-계약금-잔금으로 계산(⚠계산값)
  if (r.매매대금 && r.계약금 && r.잔금 && !(r.중도금 || []).length && r.검산.indexOf('불일치') === 0 && /중\s*도\s*금[\s\S]{0,160}?(?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일\s*에?\s*지불하며/.test(t)) {
    var rem2 = r.매매대금 - r.계약금 - r.잔금;
    if (rem2 > 0) { r.중도금 = [rem2]; r.중도금계산 = true; r.검산 = '중도금은 매매대금-계약금-잔금으로 계산(원문에서 못 읽음)'; r.경고 = r.경고.filter(function (w) { return !/검산 불일치/.test(w); }); }
  }
  // 일시 지급(계약금·중도금 칸이 비고 같은 날 전액) — 매매대금과 같은 금액이 두 번 이상 나오고 나눌 조합이 없을 때
  if (r.매매대금 && !r.계약금 && !r.잔금 && !(r.중도금 || []).length && all.filter(function (x) { return x === r.매매대금; }).length >= 2) {
    r.일시지급추정 = true; r.검산 = '계약금·중도금 칸이 비어 일시 지급으로 보임 — 원문 확인';
    // [2026.10.18 정밀분석 11 계약서] 일시 지급 확정 — 매매대금 칸("금 이억삼천구백만 원정(₩239,000,000)") 말고 다른 자리(잔금·일시금 칸)에도 같은 금액이 한 번 더 적혀 있으면
    //  계약금·중도금 칸이 빈 일시 지급 계약이다(잔금 = 매매대금 → 검산 일치). 같은 칸의 한글·₩ 두 표기는 한 번으로 센다(30자 안이면 같은 칸).
    //  예전엔 "검산 안 됨"으로 남아 양도가액 칸이 비고 "계약금·중도금·잔금 합이 매매대금과 안 맞는다"는 사실과 다른 질문이 나갔다(고객X 2.39억·고객Y 5천만).
    //  띄어 쓴 한글 금액("지불하며 이억삼천구백만" — 金·금 머리 없음)도 센다.
    var lumpAt = ctMoneyList_(flat).filter(function (x) { return x.v === r.매매대금; }).map(function (x) { return x.at; });
    var bareRe = /(?:^|[^가-힣])([일이삼사오육칠팔구십백천]{1,6}억[일이삼사오육칠팔구십백천만]{0,12}|[일이삼사오육칠팔구십백천]{1,8}만)(?=\s*원|\s|$)/g, bm0;
    while ((bm0 = bareRe.exec(flat))) { if (ctKorAmt_(bm0[1]) === r.매매대금) lumpAt.push(bm0.index + 1); }
    lumpAt.sort(function (a, b) { return a - b; });
    //  사이에 다른 대금 이름표(계약금·중도금·잔금)가 끼면 30자 안이어도 다른 칸("계약금 금오천만원정(₩50,000,000원) 중도금 잔 금 금오천만원정" — 고객Y)
    var lumpCells = lumpAt.filter(function (p, i) { return i === 0 || p - lumpAt[i - 1] > 30 || /계\s*약\s*금|중\s*도\s*금|잔\s*금|일\s*시\s*금/.test(flat.slice(lumpAt[i - 1], p)); }).length;
    if (lumpCells >= 2) { r.잔금 = r.매매대금; r.일시지급 = true; r.일시지급추정 = false; r.검산 = '일치(일시 지급 — 계약금·중도금 칸이 비고 잔금 = 매매대금)'; }
  }
  if (!r.매매대금 && !r.조합원분양) r.경고.push('매매대금을 읽지 못함'); // 조합원 공급계약서는 매매대금이 아니라 분양가·권리가·분담금
  else if (r.대금추정) r.경고.push('매매대금 이름표를 못 읽어 가장 큰 금액으로 잡음 — 확인필요');
  if (r.검산.indexOf('불일치') === 0) r.경고.push('금액 검산 불일치 — 원문 확인');
  // 날짜 — 지급일(…일에 지불/지급), 잔금일, 계약일
  var ds = ctDates_(t);
  var pay = ds.filter(function (d) { return /^\s*(?:에|까지)?\s*(?:지불|지급|영수)/.test(t.slice(d.end, d.end + 8)); });
  // 잔금일 — 표준양식은 중도금 줄이 "…일에 지불하며,", 잔금 줄이 "…일에 지불한다."로 끝난다. 그 "지불한다" 날짜 중 가장 늦은 것.
  // OCR이 줄 순서를 섞어도 문장 끝맺음은 남으므로 "잔금" 글자 근처 날짜보다 믿을 만하다.
  // 잔금은 마지막으로 치르는 돈 — 지급 문구(지불/지급/영수)가 붙은 날짜 중 가장 늦은 날이 잔금일
  if (pay.length) r.잔금일 = pay.map(function (d) { return d.d; }).sort().pop();
  var jg = /잔\s*금/.exec(t);
  if (!r.잔금일 && jg) { var after = ds.filter(function (d) { return d.at > jg.index && d.at - jg.index < 160; }); if (after.length) { r.잔금일 = after[0].d; r.잔금일확인필요 = true; } }
  if (!r.잔금일 && pay.length) { r.잔금일 = pay.map(function (d) { return d.d; }).sort().pop(); r.잔금일확인필요 = true; }
  // 지급일이 하나뿐인데 중도금 칸 하나에만 금액이 있고 잔금이 비었으면 — 그 금액이 잔금(중도금 칸 이름표를 OCR이 끌어 붙인 것)
  var payDays = pay.map(function (d) { return d.d; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
  // [2026.10.29 땜질 심사] 옮기되 표시 없이 바꾸지 않는다 — 원문과 달리 읽은 것이므로 구분 확인 표시와 경고를 남긴다(구분확인필요 = 계약금·중도금·잔금 나눔을 원문으로 확인)
  if (!r.잔금 && (r.중도금 || []).length === 1 && payDays.length <= 1) { r.잔금 = r.중도금[0]; r.중도금 = []; r.구분확인필요 = true; r.경고.push('지급일이 하나뿐인데 중도금 칸에만 금액이 있어 그 금액(' + Number(r.잔금).toLocaleString('ko-KR') + '원)을 잔금으로 봄 — 원문 확인'); }
  var jd = /중\s*도\s*금/.exec(t);
  if (jd) { var md = ds.filter(function (d) { return d.at > jd.index && d.at - jd.index < 120 && d.d !== r.잔금일; }); if (md.length) r.중도금일 = md[0].d; }
  var gm2 = /교부\s*일자\s*[:：]?\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t) || /계약\s*(?:체결)?\s*일\s*[:：]?\s*((?:19|20)\d{2})\s*[년.\-]\s*(\d{1,2})\s*[월.\-]\s*(\d{1,2})/.exec(t);
  if (gm2) r.계약일 = ctYmd_(gm2[1], gm2[2], gm2[3]);
  if (!r.계약일) {
    // 서명란 바로 앞뒤 날짜("…각 1통씩 보관한다. 2020년 06월 29일")
    var sg = t.search(/각\s*(?:자\s*)?(?:서명|1\s*통)|이의\s*없음을\s*확인/);
    if (sg >= 0) { var near = ds.filter(function (d) { return d.at > sg && d.at - sg < 260; }); if (near.length) r.계약일 = near[0].d; }
  }
  // [2026.10.17] 서명란 머리 날짜 — 맺음 문구 없이 "…무효로 함. 2015년 8월 29일 매도인 매수인 고객AA"(고객AA 취득)·"2018년 10월 25일 매도인 성명 …"(고객F)처럼 날짜 바로 뒤에 당사자 이름표가 오면 그 날짜가 계약일.
  //  지급일(…일에 지불) 문구가 붙은 날짜는 빼고, 당사자 이름표가 바로 뒤(20자 안)에 오는 마지막 날짜
  if (!r.계약일) {
    var sgd = ds.filter(function (d) { return !/^\s*(?:에|까지)?\s*(?:지불|지급|영수)/.test(t.slice(d.end, d.end + 8)) && /^[\s.,:：]{0,4}(?:\(?\s*[월화수목금토일]\s*\)?\s*)?(?:매\s*도\s*(?:인|자)|매\s*수\s*(?:인|자)|공\s*급\s*(?:자|받\s*는\s*자)|양\s*도\s*인|양\s*수\s*인|계\s*약\s*자)/.test(t.slice(d.end, d.end + 20)); });
    if (sgd.length) r.계약일 = sgd[sgd.length - 1].d;
  }
  // [2026.10.22 ㄴ4] 표준 매매계약서(공인중개사협회 서식·법무부 서식 모두)는 본문(특약) 끝에 "YYYY년 M월 D일" 한 줄(계약 체결일)을 두고 바로 아래에 당사자 표
  //  (머리 칸 구분·주소·주민등록번호·성명·서명/날인 → 매도인 → 매수인 → 개업공인중개사)가 온다. 일반 규칙: 지급 문구(지불·지급·영수)가 붙지 않은 날짜 뒤 120자 안에 당사자 이름표가 오고,
  //  그 사이에 표 머리 낱말과 기호만 있으면 그 날짜가 계약일(마지막 것). 예전 규칙은 날짜 뒤 20자 안에 이름표가 와야 해서 글자층 PDF·세로로 칸을 읽은 OCR처럼 표 머리가 끼면
  //  못 읽었다(가상양도7·9·10 매도·매수 계약서 모두 "계약일을 확정하지 못함"). 연도·기관이 달라도 "날짜 줄 → 당사자 표" 구조는 같다.
  if (!r.계약일) {
    var hdrOnly = /^[\s.,:：|()（）]*(?:(?:구\s*분|주\s*소|주\s*민\s*등\s*록\s*번\s*호|성\s*명|서\s*명|날\s*인|인\s*적\s*사\s*항|전\s*화|생\s*년\s*월\s*일|연\s*락\s*처|\(인\))[\s.,:：|()（）/]*){0,8}(?:매\s*도\s*(?:인|자)|매\s*수\s*(?:인|자)|양\s*도\s*인|양\s*수\s*인|계\s*약\s*자|공\s*급\s*(?:자|받\s*는\s*자))/;
    var sgd2 = ds.filter(function (d) { return !/^\s*(?:에|까지)?\s*(?:지불|지급|영수)/.test(t.slice(d.end, d.end + 8)) && hdrOnly.test(t.slice(d.end, d.end + 120)); });
    if (sgd2.length) { r.계약일 = sgd2[sgd2.length - 1].d; r.계약일근거 = '본문 끝 날짜 줄(당사자 표 바로 위)'; }
  }
  // [2026.10.18 3차 묶음] 분양 납부일정 표의 날짜 줄 — 회차 수만큼 날짜가 있으면 마지막이 잔금일, 잔금 칸이 "입주지정일"(날짜 없음)이면 잔금일을 비운다.
  //  예전엔 "잔금" 낱말 뒤 첫 날짜(계약금 날짜 2001-02-15)를 잔금일로 읽어 취득일 후보가 계약일과 같아졌다
  if (bunPay) {
    var bds = ctDates_(bunPay.head);
    if (bds.length === bunPay.list.length) { r.잔금일 = bds[bds.length - 1].d; r.잔금일확인필요 = false; }
    else if (/입\s*주\s*(?:지\s*정|예\s*정)\s*일\s*$/.test(bunPay.head.trim())) { r.잔금일 = ''; r.잔금일확인필요 = false; r.경고.push('분양 잔금 납부일 칸이 "입주지정일"(날짜 없음) — 취득일(잔금 청산일, 소득세법 시행령 §162①)은 잔금 영수증·입주일·등기 접수일로 확인'); }
    if (!r.계약일 && bds.length) r.계약일 = bds[0].d;
  }
  if (!r.계약일) r.경고.push('계약일을 확정하지 못함');
  if (r.계약일 && r.잔금일 && r.잔금일 < r.계약일) { r.경고.push('잔금일이 계약일보다 앞섬 — 날짜 확인필요'); r.잔금일확인필요 = true; }
  // 당사자 — "매도인 ○○○" / 성명 칸. 확신 없으면 비움.
  // [2026.10.17] 서식 머리말("매도인과 매수인 쌍방은 …")의 낱말을 이름으로 잡던 것(고객F: 매수인 = "쌍방은") — 이름표가 여러 번 나오면 차례로 보며 이름이 아닌 낱말은 건너뛴다
  var notName = /^(주소|성명|주민|등록|번호|전화|인적|사항|매수인|매도인|대리인|쌍방|쌍방은|쌍방간|쌍방이|상호|상호간|양측|양자|당사자|합의|합의하여|다음과|아래와|아래|본인|공동명의인|공동명의|명의인|부담|부담한다|부담하며|승계|승계한다|승계함|은|는|에게|측|측은|간에|사이|으로|에게서|이|가|의|과|와)$/;
  //  첫 이름표 뒤 낱말이 이름이 아니면(머리말) 서명란(맺음 문구 뒤 매도인 → 매수인 순서, tcContractParties_)의 이름으로 — 서명란도 못 읽으면 비움
  var hdrHit = false, nameAfter = function (re) { var x = re.exec(t); if (!x) return ''; var w = /^[\s:：]*(?:성\s*명\s*[:：|]?\s*)?([가-힣]{2,4})(?=\s|\(|$)/.exec(t.slice(x.index + x[0].length, x.index + x[0].length + 30)); if (w && notName.test(w[1]) && !/^(주소|성명|주민|등록|번호|전화)$/.test(w[1])) hdrHit = true; return w && !notName.test(w[1]) && !nameNotPerson_(w[1]) ? w[1] : ''; };
  r.매도인 = nameAfter(/매\s*도\s*인\s*(?=[^\n]{0,4}[가-힣])/);
  r.매수인 = nameAfter(/매\s*수\s*인\s*(?=[^\n]{0,4}[가-힣])/);
  // [2026.10.19 3번 읽기 — 시험 묶음 종류별 정확도 "계약서 당사자 표 54%"] 머리말 낱말이 없어도("매도인과 매수인은 …") 이름표 바로 뒤에 이름이 없으면 서명란 표를 본다 — 개발용 매매계약서 48개 중 매도인 34·매수인 39가 비어 있었다
  if (hdrHit && (!r.매도인 || !r.매수인)) { try { var pp0 = tcContractParties_(t)[0]; if (pp0) { if (!r.매도인 && pp0.seller && pp0.seller.name) r.매도인 = pp0.seller.name; if (!r.매수인 && pp0.buyer && pp0.buyer.name) r.매수인 = pp0.buyer.name; } } catch (e) {} }
  //   그 밖(머리말 낱말 없음)은 확실할 때만: 분양·공급 계약서는 빼고(매도인이 회사 — 위 서명란 규칙이 따로 봄, 한 파일에 매매·분양이 같이 든 고객W 스캔에서 매매 서명란이 분양에 붙었다),
  //   이름이 글 안에 두 번 넘게 나올 때만(서명·계좌·특약에 되풀이 — 한 번뿐인 "노하"·"실히" 같은 글자인식 조각은 버림)
  else if ((!r.매도인 || !r.매수인) && !/분양|공급/.test(String(r.종류 || ''))) { try { var pp1 = tcContractParties_(t)[0], rep1 = function (nm) { return !!nm && t.split(nm).length - 1 >= 2; }; if (pp1) { if (!r.매도인 && pp1.seller && rep1(pp1.seller.name)) r.매도인 = pp1.seller.name; if (!r.매수인 && pp1.buyer && rep1(pp1.buyer.name) && pp1.buyer.name !== r.매도인) r.매수인 = pp1.buyer.name; } } catch (e) {} }
  //  서명란 맺음 문구가 없는 서식 — 글 끝 400자(서명란) 안의 이름표 뒤 낱말만(본문 조항의 "매수인 명의로" 같은 낱말을 이름으로 잡지 않게)
  if (hdrHit && (!r.매도인 || !r.매수인)) {
    // [2026.10.27 ㅎ2] 서명란 표가 "이름표 / 주소 / 주민등록번호 / 성명 / (인)" 순서(표준 서식의 당사자 표)면 이름표 바로 뒤 낱말은 주소 첫 낱말("경기도")이다 — 가상양도15·17·18·9·10의 매도인·매수인이 모두 "경기도"로 읽혔다.
    //  일반 규칙: 이름표 뒤 낱말이 시·도 이름으로 시작하면 그 뒤 200자 안의 주민등록번호(앞 6자리-뒤 7자리, 가린 *도) 다음 2~4글자를 이름으로, 주민번호가 없으면 "(인)"·"(서명)" 바로 앞 낱말을 이름으로 본다. 어느 기관 서식이든 주소·주민번호·성명 칸 순서로 판정(이름 버릇 아님)
    //  [ㅎ2] 서명란 시작은 당사자 표 머리("구분 / 주소 / 주민등록번호 / 성명")가 있으면 거기서부터 — 글 끝 400자만 보면 중개사 칸이 길거나 빈 줄이 많은 글(가상양도9·16)에서 매수인 줄이 밖에 남는다. 머리가 없으면 예전처럼 끝 400자
    var sigHdrAt = (function () { var g = /(?:구\s*분\s*\n?\s*)?주\s*소\s*\n?\s*(?:\(?\s*법\s*인\s*소\s*재\s*지\s*\)?\s*)?주\s*민\s*등\s*록\s*번\s*호\s*(?:\(?\s*법\s*인\s*등\s*록\s*번\s*호\s*\)?\s*)?\n?\s*성\s*명/g, m, last = -1; while ((m = g.exec(t))) last = m.index; return last; })();
    var tail0 = sigHdrAt >= 0 ? sigHdrAt : Math.max(0, t.length - 400), sigName = function (re) { var g = new RegExp(re.source, 'g'), x, last = ''; g.lastIndex = tail0; while ((x = g.exec(t))) { var seg = t.slice(x.index + x[0].length, x.index + x[0].length + 200); var w = /^[\s:：]*(?:(?:주\s*소|성\s*명)[^\n]{0,40}?성\s*명\s*[:：|]?\s*|성\s*명\s*[:：|]?\s*)?([가-힣]{2,4})(?=\s|\(|$)/.exec(seg.slice(0, 60)); if (/^[\s:：]*(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)/.test(seg)) { var rn = /\d{6}\s*[-–―]?\s*[\d*]{7}\s*\n?\s*([가-힣]{2,4})(?=\s|\(|$)/.exec(seg) || /([가-힣]{2,4})\s*\(\s*(?:인|서명|날인)\s*\)/.exec(seg); w = rn && !notName.test(rn[1]) ? [rn[0], rn[1]] : null; } if (w && !notName.test(w[1])) last = w[1]; } return last; };
    if (!r.매도인) r.매도인 = sigName(/매\s*도\s*인\s*/);
    if (!r.매수인) r.매수인 = sigName(/매\s*수\s*인\s*/);
  }
  var tk = /특\s*약\s*사\s*항\s*[:：]?/.exec(t);
  if (tk) {
    var body = t.slice(tk.index + tk[0].length, tk.index + tk[0].length + 500);
    var cut = body.search(/본\s*계약을\s*증명|이\s*계약을\s*증명|본\s*계약에\s*대하여|매\s*도\s*인\s*[:：]?\s*\n|개업\s*공인중개사\s*\n/);
    body = (cut > 0 ? body.slice(0, cut) : body).replace(/\s+/g, ' ').trim();
    if (body.length >= 4) r.특약 = body.slice(0, 300);
  }
  return r;
}

// ---- 부동산거래계약 신고필증 ----
function ctParseDealReport_(text) {
  var t = String(text || ''), flat = t.replace(/\s+/g, ' ');
  var r = { 종류: '부동산거래계약 신고필증', 경고: [] };
  var m = /관리\s*번호\s*([\d\-]{10,30})/.exec(flat); if (m) r.관리번호 = m[1];
  m = /접수\s*일\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(flat); if (m) r.접수일 = ctYmd_(m[1], m[2], m[3]);
  // 금액 — 신고필증 표는 OCR에서 "18,400,330 원 계약체결일 … 110,401,976원 중도금 지급일 … 55,200,990 원 잔금 지급일"처럼
  // 금액이 다음 칸 이름표 바로 앞에 붙어 나온다. 그 짝을 먼저 쓰고, 총액 = 계약금+중도금+잔금 검산으로 확인한다.
  var ml = ctMoneyList_(flat);
  var before = function (labRe) { for (var q = 0; q < ml.length; q++) { var tail = flat.slice(ml[q].end, ml[q].end + 14); if (labRe.test(tail)) return ml[q].v; } return null; };
  var tot = ctMoneyAfter_(flat, /거래\s*가격\s*\(\s*전\s*체\s*\)|총\s*실제\s*거래\s*가격|실제\s*거래\s*가격\s*\(\s*전\s*체\s*\)/, 80);
  var freq = {}; ml.forEach(function (x) { freq[x.v] = (freq[x.v] || 0) + 1; });
  var maxV = ml.length ? Math.max.apply(null, ml.map(function (x) { return x.v; })) : null;
  r.총거래가격 = tot || (maxV && freq[maxV] >= 2 ? maxV : null);
  r.계약금 = before(/^\s*원?\s*계\s*약\s*체\s*결/);
  r.중도금 = before(/^\s*원?\s*중\s*도\s*금\s*지\s*급/);
  r.잔금 = before(/^\s*원?\s*잔\s*금\s*지\s*급/);
  ['계약금', '중도금', '잔금'].forEach(function (f) { if (r[f] && r[f] === r.총거래가격) r[f] = null; }); // 총액을 잘못 끌어온 칸
  if (r.총거래가격 && !((r.계약금 || 0) + (r.중도금 || 0) + (r.잔금 || 0) === r.총거래가격)) {
    var sol = ctUniqueSubset_(r.총거래가격, ml.map(function (x) { return x.v; }));
    if (sol) { sol.sort(function (a, b) { return a - b; }); r.계약금 = sol[0]; r.잔금 = sol[sol.length - 1]; r.중도금 = sol.length > 2 ? sol.slice(1, -1).reduce(function (s2, x) { return s2 + x; }, 0) : null; r.구분확인필요 = true; }
  }
  var d = function (re) { var x = re.exec(flat); return x ? ctYmd_(x[1], x[2], x[3]) : ''; };
  r.계약일 = d(/계약\s*체결\s*일\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  r.중도금지급일 = d(/중도금\s*지급\s*일\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  r.잔금지급일 = d(/잔금\s*지급\s*일\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  // 소재지 — 거래대상 칸("종류 … 소재지/지목/면적") 쪽의 주소. 매도인·매수인 주소 칸("주소(법인소재지)")보다 뒤에 있다.
  var lines = t.split('\n'), from = 0;
  for (var i0 = 0; i0 < lines.length; i0++) if (/토지\s*및\s*건축물|\[\s*[^\]]?\s*\]\s*건축물|종\s*류|입주권|분양권|거래\s*대상/.test(lines[i0])) { from = i0; break; }
  for (var j = from; j < lines.length; j++) {
    var L = lines[j].replace(/\s+/g, ' ').trim();
    if (CT_SIDO_RE_.test(L) && /\d/.test(L) && !/전화|사무소|중개|법무사/.test(L)) { r.소재지 = L.replace(/^.*?소재지\s*/, ''); break; }
  }
  var ta = /토지\s*면적\s*[^\d]{0,12}([\d][\d,.]*)\s*(?:m|㎡)/.exec(flat); if (ta) r.토지면적 = Number(ta[1].replace(/,/g, ''));
  var ba = /건\s*축\s*물[^\d]{0,30}([\d][\d,.]*)\s*(?:m|㎡)|([\d][\d,.]*)\s*(?:m2|㎡)\s*건\s*축\s*물/.exec(flat); if (ba) r.건물면적 = Number((ba[1] || ba[2]).replace(/,/g, ''));
  var dj = /대지권\s*비율[^\d]{0,20}([\d][\d,.]*)\s*분의\s*([\d][\d,.]*)/.exec(flat); if (dj) r.대지권비율 = dj[1] + '분의 ' + dj[2];
  // 성명 — "매도인" 칸 앞뒤 "성명(법인명)" 다음 줄
  var nm = []; var nr = /성\s*명\s*\(\s*법\s*인\s*명\s*\)\s*\n\s*([가-힣]{2,4}|\(주\)[가-힣]{2,20}|주식회사\s?[가-힣]{2,20}|[가-힣]{2,20}(?:주식회사|\(주\)))\s*\n/g, n2;
  while ((n2 = nr.exec(t))) nm.push(n2[1]);
  if (nm[0]) r.매도인 = nm[0]; if (nm[1]) r.매수인 = nm[1];
  // 신고관청·필증 발급일 — 끝부분 날짜와 "…시장/구청장/군수"
  var ds = ctDates_(t), last = ds.length ? ds[ds.length - 1] : null;
  if (last && last.at > t.length * 0.6) r.발급일 = last.d;
  var gw = /([가-힣]{2,10}(?:시장|구청장|군수))(?!\s*[·ㆍ])/.exec(t.slice(Math.floor(t.length * 0.5))); if (gw) r.신고관청 = gw[1];
  var parts = (r.계약금 || 0) + (r.중도금 || 0) + (r.잔금 || 0);
  if (r.총거래가격 && r.계약금 && parts === r.총거래가격) r.검산 = '일치';
  else if (r.총거래가격 && r.계약금) { r.검산 = '불일치'; r.경고.push('계약금+중도금+잔금이 총 거래가격과 다름 — 원문 확인'); }
  if (!r.총거래가격) r.경고.push('실제 거래가격을 읽지 못함');
  if (!r.계약일) r.경고.push('계약체결일을 읽지 못함');
  return r;
}

// ---- 중개대상물 확인·설명서 / 중개보수 영수증 ----
function ctParseBroker_(text) {
  var t = String(text || ''), flat = t.replace(/\s+/g, ' ');
  var isReceipt = /현금\s*영수증|카드\s*영수증|영\s*수\s*증/.test(t) && !/확인\s*[·ㆍᆞ.]?\s*설명서|거래\s*예정\s*금액/.test(t);
  var r = { 종류: isReceipt ? '중개보수 영수증' : '중개대상물 확인·설명서', 경고: [] };
  var m;
  if (isReceipt) {
    var nums = (flat.match(/\d[\d,\s]{3,14}\d/g) || []).map(function (x) { return Number(x.replace(/[,\s]/g, '')); }).filter(function (x) { return x >= 10000 && x < 1e9; });
    // 공급가액 + 부가세 = 합계 검산(단말기 영수증 숫자 칸이 "1 6 6 4 0 0 0"처럼 띄어 나오기도)
    for (var i = 0; i < nums.length && !r.합계; i++) for (var j = 0; j < nums.length; j++) { if (i !== j && nums.indexOf(nums[i] + nums[j]) !== -1 && Math.abs(nums[j] - Math.round(nums[i] / 10)) <= 1) { r.중개보수 = nums[i]; r.부가세 = nums[j]; r.합계 = nums[i] + nums[j]; break; } }
    if (!r.합계 && nums.length === 1) r.합계 = nums[0];
    // [2026.10.22 ㄴ3] "합계" 이름표가 있으면 그 금액이 합계(부가세 포함 — 실제 지급액). 검산 짝(공급가+부가세)이 안 맞아도 합계 칸은 믿는다(영수증 서식의 합계 = 받은 돈)
    m = /합\s*계\s*(?:금\s*액)?\s*[:：]?\s*(\d{1,3}(?:,\d{3})+)\s*원?/.exec(flat); if (m) { var sumL = ctNum_(m[1]); if (sumL >= 10000 && (!r.합계 || r.합계 !== sumL)) { if (r.중개보수 && r.부가세 && r.중개보수 + r.부가세 !== sumL) r.경고.push('합계 칸 ' + sumL.toLocaleString('ko-KR') + '원이 공급가+부가세와 다름 — 원문 확인'); r.합계 = sumL; } }
    // [2026.10.22 ㄴ3] 거래일 — 연·월·일이 다 있는 날짜만(옛 규칙 /(\d{2,4})[.\-/년]/은 사업자등록번호 "215-20-00731"을 날짜로 읽어 거래일이 "215-20-00"이 됐다 — 가상양도9·10).
    //  수령일·거래일·일자·발행일 이름표 뒤 날짜가 먼저, 없으면 글 안 첫 날짜. 사업자번호·전화번호 자리는 ctDates_가 4자리 연도만 받아 걸러진다
    var dsR = ctDates_(t), lab = /(?:수\s*령\s*일|거\s*래\s*일|발\s*행\s*일|작\s*성\s*일|일\s*자|승\s*인\s*일)\s*[:：]?\s*$/;
    var dLab = dsR.filter(function (d) { return lab.test(t.slice(Math.max(0, d.at - 14), d.at)); })[0];
    r.거래일 = (dLab || dsR[0] || {}).d || '';
    // [2026.10.22 ㄴ3] 거래 내용의 "매도인 측·매수인 측"과 산출식 "거래금액 × 요율"(공인중개사법 §32 보수 = 거래금액 × 요율) — 어느 거래(양도·취득)의 중개보수인지 가르는 근거.
    //  양도가액과 같은 거래금액 또는 매도인 측이면 양도비용(시행령 §163⑤1호), 취득가액과 같거나 매수인 측이면 취득 부대비용(§163①). 날짜만으로 가르던 예전 규칙(양도일 90일 안)은 날짜를 못 읽으면 "취득"이 됐다
    m = /매\s*도\s*(?:인|자)\s*(?:측|부\s*담|분)|매\s*도\s*측/.exec(flat); if (m) r.당사자측 = '매도인';
    else { m = /매\s*수\s*(?:인|자)\s*(?:측|부\s*담|분)|매\s*수\s*측/.exec(flat); if (m) r.당사자측 = '매수인'; }
    m = /(\d{1,3}(?:,\d{3}){2,})\s*원?\s*[x×*]\s*([\d.]+)\s*%/.exec(flat); if (m) { r.거래금액 = ctNum_(m[1]); r.요율 = Number(m[2]); var calcR = Math.round(r.거래금액 * r.요율 / 100); if (r.중개보수 && Math.abs(calcR - r.중개보수) <= 10) r.보수검산 = '일치(' + r.거래금액.toLocaleString('ko-KR') + ' × ' + r.요율 + '%)'; }
    m = /(\d{3}-\d{2}-\d{5})/.exec(flat); if (m) r.사업자등록번호 = m[1];
    if (!r.합계) r.경고.push('금액을 확정하지 못함 — 원문 확인'); else if (!r.부가세) r.경고.push('공급가액·부가세 검산을 못 함 — 원문 확인');
    return r;
  }
  if (/\(\s*주거용\s*건축물\s*\)/.test(t)) r.서식 = '주거용 건축물'; else if (/비\s*주거용/.test(t)) r.서식 = '비주거용 건축물'; else if (/\(\s*토지\s*\)/.test(t)) r.서식 = '토지';
  var sm = /소\s*재\s*지\s*[:：]?\s*([^\n]{6,80})/.exec(t);
  if (sm && /\d/.test(sm[1]) && CT_SIDO_RE_.test(sm[1])) r.소재지 = sm[1].replace(/\s+/g, ' ').trim();
  m = /지\s*목\s*[^\n]{0,20}?(대|전|답|임야|잡종지|과수원|공장용지|창고용지|주차장)(?=\s|$)/.exec(t); if (m) r.지목 = m[1];
  m = /전\s*용\s*면\s*적\s*\(?\s*(?:m2|㎡)?\s*\)?\s*[:：]?\s*([\d][\d,.]*)/.exec(flat); if (m) r.전용면적 = Number(m[1].replace(/,/g, ''));
  m = /대\s*지\s*지\s*분\s*\(?\s*(?:m2|㎡)?\s*\)?\s*[:：]?\s*([\d][\d,.]*)/.exec(flat); if (m) r.대지지분 = Number(m[1].replace(/,/g, ''));
  m = /건축물대장상\s*용도\s*[:：]?\s*([가-힣]{2,12})|용\s*도\s*건축물대장상\s*용도\s*([가-힣]{2,12})/.exec(flat); if (m) r.용도 = m[1] || m[2];
  m = /구\s*조\s*[:：]?\s*([가-힣]{2,12}(?:조|구조))/.exec(flat); if (m) r.구조 = m[1];
  m = /사용\s*승인\s*(?:일|연도)?[^\d]{0,12}((?:19|20)\d{2})\s*[년.\-]?\s*(\d{1,2})?/.exec(flat); if (m) r.사용승인 = m[1] + (m[2] ? '-' + ('0' + m[2]).slice(-2) : '');
  r.거래예정금액 = ctMoneyAfter_(flat, /거\s*래\s*예\s*정\s*금\s*액/, 60);
  m = /개별\s*공시\s*지가\s*\(?\s*(?:m2|㎡)\s*당\s*\)?\s*([\d][\d,.]*)/.exec(flat); if (m) r.공시지가 = ctNum_(m[1]);
  m = /(?:건물\s*\(?\s*주택\s*\)?\s*)?공시\s*가격\s*([\d][\d,.]{4,})/.exec(flat); if (m) r.공시가격 = ctNum_(m[1]);
  // 등기부 권리관계 — "소유권에 관한 사항" / "소유권 외의 권리사항"
  m = /소유권\s*외의?\s*권리\s*사항\s*([^\n]{0,80})/.exec(t); if (m) r.권리사항 = m[1].replace(/\s+/g, ' ').trim();
  if (/근\s*저\s*당/.test(t)) r.근저당 = '있음(원문 확인)';
  // 중개보수 — 산출내역 "400,000,000 x 0.40%"로 검산
  r.중개보수 = ctMoneyAfter_(flat, /중\s*개\s*보\s*수\s*(?!등에|및|는|를|:)/, 60);
  m = /([\d][\d,.]{5,})\s*[x×*]\s*([\d.]+)\s*%/.exec(flat);
  if (m) { var base = ctNum_(m[1]), rate = Number(m[2]); r.보수산출 = base.toLocaleString('ko-KR') + ' × ' + rate + '%'; var calc = Math.round(base * rate / 100); if (r.중개보수 && Math.abs(calc - r.중개보수) <= 10) r.보수검산 = '일치'; else if (r.중개보수) { r.보수검산 = '불일치(산출 ' + calc.toLocaleString('ko-KR') + ')'; r.경고.push('중개보수가 산출내역과 다름 — 원문 확인'); } if (!r.거래예정금액) r.거래예정금액 = base; }
  m = /VAT\s*[:：]?\s*([\d][\d,.]*)\s*원/.exec(flat) || /부\s*가\s*세\s*[:：]?\s*([\d][\d,.]*)\s*원/.exec(flat); if (m) r.부가세 = ctNum_(m[1]);
  m = /계\s*([\d][\d,.]{4,})\s*원/.exec(flat); if (m) r.보수합계 = ctNum_(m[1]);
  m = /실\s*비\s*[:：]?\s*([\d][\d,.]*)\s*원/.exec(flat); if (m) r.실비 = ctNum_(m[1]);
  // 작성일(거래당사자 서명란 위 날짜)
  var sg = t.search(/수령합니다|수령\s*합니다/);
  if (sg >= 0) { var dd = ctDates_(t.slice(sg, sg + 200)); if (dd.length) r.작성일 = dd[0].d; }
  var nameAfter = function (re) { var x = re.exec(t); if (!x) return ''; var w = /^[\s:：]*(?:성\s*명\s*)?\n?\s*([가-힣]{2,4})(?=\s|$)/.exec(t.slice(x.index + x[0].length, x.index + x[0].length + 20)); return w && !/^(주소|성명|생년|월일|전화|번호|서명|날인|임대인|임차인|매수인)$/.test(w[1]) ? w[1] : ''; };
  r.매도인 = nameAfter(/매\s*도\s*인/); r.매수인 = nameAfter(/매\s*수\s*인/);
  if (!r.거래예정금액) r.경고.push('거래예정금액을 읽지 못함');
  if (!r.중개보수) r.경고.push('중개보수를 읽지 못함');
  return r;
}

// ---- 대조표 — 같은 거래의 서류들끼리 금액·날짜·면적·소재지·당사자 비교 ----
function ctCompare_(docs) {
  var C = docs.filter(function (d) { return d.type === 'contract'; }).map(function (d) { return d.r; });
  var D = docs.filter(function (d) { return d.type === 'dealreport'; }).map(function (d) { return d.r; });
  var B = docs.filter(function (d) { return d.type === 'brokerdesc'; }).map(function (d) { return d.r; });
  if ((C.length ? 1 : 0) + (D.length ? 1 : 0) + (B.length ? 1 : 0) < 2) return null;
  var c = C[0] || {}, d = D[0] || {}, b = B.filter(function (x) { return x.종류 !== '중개보수 영수증'; })[0] || {}, br = B.filter(function (x) { return x.종류 === '중개보수 영수증'; })[0] || {};
  var normA = function (s) { return String(s || '').replace(/\s+/g, '').replace(/[(),.]/g, '').replace(/(특별시|광역시|특별자치시|특별자치도|도)/, ''); };
  var rows = [];
  var add = function (label, vals, cmp) {
    var vs = vals.filter(function (v) { return v.v !== undefined && v.v !== null && v.v !== ''; });
    if (vs.length < 1) return;
    var same = vs.length < 2 ? '' : vs.every(function (v) { return (cmp || function (a, b2) { return a === b2; })(v.v, vs[0].v); }) ? '일치' : '⚠불일치';
    rows.push({ 항목: label, 값: vals, 결과: same });
  };
  add('거래금액', [{ src: '계약서', v: c.매매대금 }, { src: '신고필증', v: d.총거래가격 }, { src: '확인설명서', v: b.거래예정금액 }]);
  add('계약금', [{ src: '계약서', v: c.계약금 }, { src: '신고필증', v: d.계약금 }]);
  add('잔금', [{ src: '계약서', v: c.잔금 }, { src: '신고필증', v: d.잔금 }]);
  add('계약일', [{ src: '계약서', v: c.계약일 }, { src: '신고필증', v: d.계약일 }, { src: '확인설명서', v: b.작성일 }]);
  add('잔금일', [{ src: '계약서', v: c.잔금일 }, { src: '신고필증', v: d.잔금지급일 }]);
  add('건물(전용)면적', [{ src: '계약서', v: c.건물면적 }, { src: '신고필증', v: d.건물면적 }, { src: '확인설명서', v: b.전용면적 }], function (a, b2) { return Math.abs(Number(a) - Number(b2)) < 0.1; });
  add('소재지', [{ src: '계약서', v: c.소재지 }, { src: '신고필증', v: d.소재지 }, { src: '확인설명서', v: b.소재지 }], function (a, b2) { var x = normA(a), y = normA(b2); return x.slice(0, 10) === y.slice(0, 10) || x.indexOf(y.slice(0, 12)) !== -1 || y.indexOf(x.slice(0, 12)) !== -1; });
  add('매도인', [{ src: '계약서', v: c.매도인 }, { src: '신고필증', v: d.매도인 }, { src: '확인설명서', v: b.매도인 }]);
  add('매수인', [{ src: '계약서', v: c.매수인 }, { src: '신고필증', v: d.매수인 }, { src: '확인설명서', v: b.매수인 }]);
  add('중개보수', [{ src: '확인설명서', v: b.중개보수 }, { src: '영수증(공급가액)', v: br.중개보수 }]);
  return rows;
}

// 제목으로 거래 서류임이 분명한지(첫 400자)
function docDealStrong_(text) {
  var head = String(text || '').slice(0, 400);
  if (docWorkTitle_(text)) return false; // [2026.10.18 정밀분석 원인13] "시공 및 자재공급 계약서"·"물품 공급 계약서"는 거래(부동산) 서류가 아님
  return/(매\s*매|분\s*양|공\s*급|전\s*세|월\s*세|임\s*대\s*차|임\s*대)\s*(?:전\s*자\s*)?계\s*약\s*서|부\s*동\s*산\s*거\s*래\s*계\s*약\s*신\s*고\s*필\s*증|중\s*개\s*대\s*상\s*물\s*확\s*인\s*[·ㆍᆞ•.]?\s*설\s*명\s*서|확\s*정\s*일\s*자\s*(?:부여)?\s*현\s*황|임대차\s*계약\s*신고\s*(?:서|필증)|신고서\s*\([^)\n]{0,6}\)\s*\n?\s*임대차\s*계약/.test(head);
}

// ---- 거래 서류 판별 — 한 파일 안의 서류들(묶음 스캔)로 나눠 돌려준다 ----
function docDealDetect_(text) {
  var t = String(text || ''), head = t.slice(0, 400);
  if (docWorkTitle_(t)) return []; // [2026.10.18 정밀분석 원인13] 공사·용역·자재공급 계약서는 부동산 거래 서류가 아님(docWorkContractParse_)
  var saleHead = /(매\s*매|분\s*양|공\s*급)\s*(?:전자\s*)?계\s*약\s*서|매매\s*계약을\s*체결/.test(head);
  // 임대차: 신고서·확정일자 현황 / 계약서 (시·군·구 임대사업자 등록증은 계약서 제목이 없어 걸리지 않는다). 매매 계약서 머리면 매매 쪽으로.
  if (!saleHead && /확\s*정\s*일\s*자\s*(?:부여)?\s*현\s*황|임대차\s*계약\s*신고\s*(?:서|필증)|주택\s*임대차\s*신고\s*필증|신고서\s*\([^)\n]{0,6}\)\s*\n?\s*임대차\s*계약/.test(t) && !/(전세|월세|임대차|임대)\s*계약서/.test(head)) return [{ type: 'leasereport', text: t }];
  if (!saleHead && /(?:^|\n)[^\n]{0,24}(전\s*세|월\s*세|임\s*대\s*차|임\s*대)\s*계\s*약\s*서/.test(head) || (/임\s*대\s*인/.test(t) && /임\s*차\s*인/.test(t) && /보\s*증\s*금/.test(t) && /임대차\s*(?:계약|기간)/.test(t) && !/매\s*도\s*인/.test(t))) return lsSplitLeases_(t);
  var segs = ctSplit_(t);
  if (segs.length) return segs;
  if (/중\s*개\s*보\s*수/.test(t) && /(영\s*수\s*증|TOTAL|합\s*계)/.test(t) && !/계\s*약\s*서/.test(head)) return [{ type: 'brokerdesc', text: t }];
  if (/거\s*래\s*예\s*정\s*금\s*액|중개\s*보수\s*등에\s*관한\s*사항|중개\s*대상물\s*확인/.test(t) && /중\s*개\s*보\s*수/.test(t)) return [{ type: 'brokerdesc', text: t }];
  if (!saleHead && /부\s*동\s*산\s*거\s*래\s*계\s*약\s*신\s*고\s*필\s*증/.test(t) && /거\s*래\s*가\s*격|계\s*약\s*체\s*결\s*일/.test(t)) return [{ type: 'dealreport', text: t }];
  // [2026-11-27 목적점검 3차 F4] 분양계약서 표준 당사자 칸 「분양자·수분양자」도 — 제목 뒤에 괄호·꺾쇠가 붙으면(「아파트 분양계약서(101동 1001호)」「[분양계약서]」) 제목 판별(ctSplit_)을 못 지나 여기로 오는데, 당사자 칸 이름이 없어 「종류 미정」이 됐다
  if ((saleHead || /(매\s*매|공\s*급|분\s*양)\s*계\s*약\s*서|부동산\s*매매\s*계약/.test(t)) && /(매\s*도\s*인|매\s*수\s*인|공급\s*받는\s*자|분양\s*받는\s*자|수?\s*분\s*양\s*자|매\s*도\s*자)/.test(t) && ctMoneyList_(t.replace(/\s+/g, ' ')).length) return [{ type: 'contract', text: t }];
  // [2026.10.17] 조합원(토지등소유자) 공급계약서 — 당사자 칸 이름이 "조합·조합원"이라 위 조건에 안 걸렸다(고객AB: 분양가·권리가·분담금 표)
  if (/(공\s*급|분\s*양)\s*계\s*약\s*서/.test(head) && /분\s*담\s*금/.test(t) && /권\s*리\s*(?:가|금\s*액)/.test(t) && /\d{1,3}(?:,\d{3}){2,}/.test(t)) return [{ type: 'contract', text: t }];
  return [];
}

function docDealParseOne_(seg) {
  if (seg.type === 'contract') return ctParseContract_(seg.text);
  if (seg.type === 'dealreport') return ctParseDealReport_(seg.text);
  if (seg.type === 'brokerdesc') return ctParseBroker_(seg.text);
  if (seg.type === 'lease') return lsParseLease_(seg.text);
  if (seg.type === 'leasereport') return lsParseLeaseReport_(seg.text);
  if (seg.type === 'leaselist') return lsParseLeaseList_(seg.text);
  return null;
}

function docDealMd_(type, r) {
  var won = function (n) { return n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/\|/g, '/').replace(/\n/g, ' '); };
  var kv = function (rows) { return docKvTable_(rows, esc); };
  var warn = function (b) { return b ? ' ⚠' : ''; };
  var out = [];
  if (type === 'contract') {
    out.push('### ' + r.종류);
    out.push(kv([['소재지', r.소재지], ['토지', [r.지목, r.토지면적 ? r.토지면적 + '㎡' : '', r.대지권비율 ? '대지권 ' + r.대지권비율 : ''].filter(Boolean).join(' · ')], ['건물', [r.건물용도, r.구조, r.건물면적 ? r.건물면적 + '㎡' : ''].filter(Boolean).join(' · ')],
      ['매매대금', won(r.매매대금) + warn(r.대금추정)], ['계약금', won(r.계약금) + (r.계약금계산 ? ' (계산값)' : '') + warn(r.구분확인필요 || r.계약금계산)], ['중도금', (r.중도금 || []).map(won).join(' / ') + (r.중도금계산 ? ' (계산값)' : '') + warn((r.중도금 || []).length && (r.구분확인필요 || r.중도금계산))],
      ['잔금', won(r.잔금) + warn(r.구분확인필요)], ['융자금(승계)', won(r.융자금)], ['보증금(승계)', won(r.승계보증금)], ['금액 검산', r.검산],
      ['계약일', r.계약일], ['중도금일', r.중도금일], ['잔금일', (r.잔금일 || '') + warn(r.잔금일확인필요)], ['매도인', r.매도인], ['매수인', r.매수인], ['특약(발췌)', r.특약]]));
  } else if (type === 'dealreport') {
    out.push('### 부동산거래계약 신고필증');
    out.push(kv([['소재지', r.소재지], ['실제 거래가격', won(r.총거래가격)], ['계약금', won(r.계약금) + warn(r.구분확인필요)], ['중도금', won(r.중도금)], ['잔금', won(r.잔금)], ['금액 검산', r.검산],
      ['계약체결일', r.계약일], ['중도금 지급일', r.중도금지급일], ['잔금 지급일(예정)', r.잔금지급일], ['토지면적', r.토지면적 ? r.토지면적 + '㎡' : ''], ['건물면적', r.건물면적 ? r.건물면적 + '㎡' : ''], ['대지권비율', r.대지권비율],
      ['매도인', r.매도인], ['매수인', r.매수인], ['접수일', r.접수일], ['신고관청', r.신고관청], ['관리번호', r.관리번호]]));
  } else if (type === 'brokerdesc') {
    out.push('### ' + r.종류 + (r.서식 ? ' (' + r.서식 + ')' : ''));
    if (r.종류 === '중개보수 영수증') out.push(kv([['중개보수(공급가액)', won(r.중개보수)], ['부가세', won(r.부가세)], ['합계', won(r.합계)], ['거래일', r.거래일], ['중개사무소 사업자번호', r.사업자등록번호]]));
    else out.push(kv([['소재지', r.소재지], ['지목', r.지목], ['전용면적', r.전용면적 ? r.전용면적 + '㎡' : ''], ['대지지분', r.대지지분 ? r.대지지분 + '㎡' : ''], ['용도', r.용도], ['구조', r.구조], ['사용승인', r.사용승인],
      ['거래예정금액', won(r.거래예정금액)], ['공시가격', won(r.공시가격)], ['개별공시지가(㎡당)', won(r.공시지가)], ['권리사항', r.권리사항], ['근저당', r.근저당],
      ['중개보수', won(r.중개보수) + (r.보수산출 ? ' (' + r.보수산출 + (r.보수검산 ? ', 검산 ' + r.보수검산 : '') + ')' : '')], ['부가세', won(r.부가세)], ['실비', won(r.실비)], ['보수 합계', won(r.보수합계)], ['작성일', r.작성일], ['매도인', r.매도인], ['매수인', r.매수인]]));
    out.push('\n_중개보수는 양도소득세 필요경비 증빙입니다(실제 지급 영수증·계좌이체와 함께 보관)._');
  } else if (type === 'lease') {
    out.push('### ' + r.구분 + ' ' + r.형태 + ' 임대차계약서' + (r.갱신 ? ' (갱신)' : ''));
    out.push(kv([['소재지', r.소재지], ['임대 부분', r.임대부분], ['보증금', won(r.보증금)], ['계약금', won(r.계약금) + warn(r.구분확인필요)], ['중도금', won(r.중도금)], ['잔금', won(r.잔금) + warn(r.구분확인필요)], ['금액 검산', r.검산],
      ['월세(차임)', won(r.월세)], ['관리비', won(r.관리비)], ['계약기간', (r.시작일 || '?') + ' ~ ' + (r.종료일 || '?') + (r.개월 ? ' (' + r.개월 + '개월)' : '')], ['계약일', r.계약일], ['확정일자', r.확정일자],
      ['종전 보증금', won(r.종전보증금)], ['증액분', won(r.증액분)], ['증액 검산', r.증액검산], ['특약(발췌)', r.특약]]));
    out.push('\n_세무 쓰임: 부담부증여 인수채무·상속 공제채무는 증여·상속일 현재 유효한 계약의 보증금으로 확인하세요(계약기간·확정일자)._');
  } else if (type === 'leasereport') {
    out.push('### ' + r.종류);
    out.push(kv([['소재지', r.소재지], ['계약기간', (r.시작일 || '?') + ' ~ ' + (r.종료일 || '?')], ['보증금', won(r.보증금)], ['월세(차임)', won(r.월세)], ['확정일자', r.확정일자 ? r.확정일자 + (r.확정번호 ? ' (번호 ' + r.확정번호 + ')' : '') : ''], ['조회일', r.조회일], ['신고일', r.신고일], ['접수번호', r.접수번호]]));
    if (r.계약조건 && r.계약조건.length > 1) {
      out.push('\n**신고된 계약 조건(종전 → 갱신 순)**\n\n| 기간 | 보증금 | 월세 |\n|---|---|---|');
      r.계약조건.forEach(function (x) { out.push('| ' + x.시작일 + ' ~ ' + x.종료일 + ' | ' + won(x.보증금) + ' | ' + (won(x.월세) || '0원') + ' |'); });
    }
  } else if (type === 'leaselist') {
    out.push('### ' + r.종류 + (r.과세기간 ? ' (' + r.과세기간 + ')' : ''));
    out.push(kv([['소재지', r.소재지], ['소유자', r.소유자], ['기간', r.시작일 ? r.시작일 + ' ~ ' + r.종료일 : ''], ['보증금 합계', won(r.보증금합계)], ['검산', r.검산]]));
    if (r.행.length && r.행[0].호) { out.push('\n| 층 | 호 | 상호 | 보증금 | 월임대료 |\n|---|---|---|---|---|'); r.행.forEach(function (x) { out.push('| ' + esc(x.층) + ' | ' + esc(x.호) + ' | ' + esc(x.상호) + ' | ' + won(x.보증금) + ' | ' + won(x.월세) + ' |'); }); }
    out.push('\n_세무 쓰임: 상속·증여일 현재 임대보증금(채무)의 검산표 — 계약서 보증금 합과 대조합니다._');
    (r.증액비교 || []).forEach(function (p) {
      var inc = lsIncrease_(p.종전, p.새);
      if (inc && inc.증액률 != null) out.push('\n임대료 증액률 ' + p.종전.시작일 + ' → ' + p.새.시작일 + ': **' + inc.증액률 + '%** — ' + inc.판정 + ' · ' + inc.방법 + (inc.경고 ? ' ⚠' + inc.경고 : '') + ' (앞 계약이 끝날 무렵 시작한 계약끼리 비교 — 같은 집인지 원문 확인)');
    });
  }
  if (r.참고 && r.참고.length) out.push('\n참고: ' + r.참고.join(' / '));
  if (r.경고 && r.경고.length) out.push('\n⚠ ' + r.경고.join(' / '));
  return out.join('\n');
}

// 여러 서류(한 파일 묶음 또는 여러 파일) 대조표 + 같은 집 임대차 앞뒤 계약 증액률
function docDealCompareMd_(docs) {
  var won = function (n) { return n == null || n === '' ? '' : (typeof n === 'number' ? Number(n).toLocaleString('ko-KR') + '원' : n); };
  var out = [];
  var rows = ctCompare_(docs);
  if (rows && rows.length) {
    out.push('### 매매 서류 대조(계약서·신고필증·확인설명서)\n\n| 항목 | 계약서 | 신고필증 | 확인설명서 | 결과 |\n|---|---|---|---|---|');
    rows.forEach(function (x) {
      var fmt = function (v) { return /금액|금$|보수/.test(x.항목) ? won(v) : /면적/.test(x.항목) ? v + '㎡' : v; };
      var g = function (src) { var f = x.값.filter(function (v) { return v.src.indexOf(src) === 0; })[0]; return f && f.v != null && f.v !== '' ? String(fmt(f.v)).replace(/\|/g, '/') : ''; };
      out.push('| ' + x.항목 + ' | ' + g('계약서') + ' | ' + g('신고필증') + ' | ' + (g('확인설명서') || g('영수증')) + ' | ' + (x.결과 || '') + ' |');
    });
  }
  // 임대차 — 계약서와 신고서·확정일자 현황 대조, 같은 집 앞뒤 계약 증액률
  var L = docs.filter(function (d) { return d.type === 'lease'; }).map(function (d) { return d.r; });
  var R = docs.filter(function (d) { return d.type === 'leasereport'; }).map(function (d) { return d.r; });
  if (L.length && R.length) {
    out.push('\n### 임대차 서류 대조\n\n| 항목 | 계약서 | 신고서·확정일자 | 결과 |\n|---|---|---|---|');
    var l = L[L.length - 1], q = R[R.length - 1];
    [['보증금', l.보증금, q.보증금], ['월세', l.월세 || 0, q.월세 || 0], ['시작일', l.시작일, q.시작일], ['종료일', l.종료일, q.종료일]].forEach(function (x) {
      if (!x[1] && !x[2]) return;
      out.push('| ' + x[0] + ' | ' + won(x[1]) + ' | ' + won(x[2]) + ' | ' + (x[1] && x[2] ? (x[1] === x[2] ? '일치' : '⚠불일치') : '') + ' |');
    });
  }
  if (L.length >= 2) {
    // [2026.10.17 임대보증금] 묶음 PDF를 계약서별로 나누면서 한 건물의 다른 호실이 "같은 집"으로 비교되지 않게 층·임대 부분까지 열쇠로
    var key = function (r) { return String(r.소재지 || '').replace(/\s+/g, '').slice(0, 14) + '|' + (r.층 || '') + '|' + String(r.임대부분 || '').replace(/\s+/g, ''); };
    var byHouse = {};
    L.forEach(function (r) { (byHouse[key(r)] = byHouse[key(r)] || []).push(r); });
    Object.keys(byHouse).forEach(function (k) {
      var arr = byHouse[k].filter(function (r) { return r.보증금 && r.시작일; }).sort(function (a, b) { return a.시작일 < b.시작일 ? -1 : 1; });
      if (arr.length < 2) return;
      out.push('\n### 같은 집 임대료 증액률(임대사업자 5% 상한 판단)\n\n| 종전 계약 | 새 계약 | 증액률 | 판정 | 방법 |\n|---|---|---|---|---|');
      for (var i = 1; i < arr.length; i++) {
        var inc = lsIncrease_(arr[i - 1], arr[i]);
        if (!inc) continue;
        out.push('| ' + arr[i - 1].시작일 + ' ' + won(arr[i - 1].보증금) + (arr[i - 1].월세 ? '/월' + won(arr[i - 1].월세) : '') + ' | ' + arr[i].시작일 + ' ' + won(arr[i].보증금) + (arr[i].월세 ? '/월' + won(arr[i].월세) : '') + ' | ' + (inc.증액률 != null ? inc.증액률 + '%' : '') + ' | ' + (inc.판정 || '') + ' | ' + inc.방법 + (inc.경고 ? ' ⚠' + inc.경고 : '') + ' |');
      }
      out.push('\n_전월세 전환율은 주택임대차보호법 시행령 제9조(10%와 기준금리+2%p 중 낮은 것, 2020.9.29 이후) 기준입니다. 임대사업자 증액 제한(민간임대주택법 제44조)에 적용하기 전 계약 시점 기준금리를 확인하세요._');
    });
  }
  return out.join('\n');
}

// 한 파일 텍스트 → 거래 서류 결과 묶음(없으면 null)
function docDealParseText_(text) {
  var segs = docDealDetect_(text);
  if (!segs.length) return null;
  var docs = segs.map(function (s) { return { type: s.type, r: docDealParseOne_(s) }; }).filter(function (d) { return d.r; });
  if (!docs.length) return null;
  var md = docs.map(function (d) { return docDealMd_(d.type, d.r); }).join('\n\n---\n\n');
  var cmp = docs.length > 1 ? docDealCompareMd_(docs) : '';
  // 파일 종류는 첫 서류 — 단 임대 현황표가 계약서 묶음 앞에 붙은 것이면 계약서(lease)로(2026.10.17)
  var main = docs.filter(function (d) { return d.type !== 'leaselist'; })[0] || docs[0];
  return { type: main.type, label: docs.map(function (d) { return d.r.종류 || (d.type === 'lease' ? '임대차계약서' : ''); }).join('+'), result: { docs: docs }, md: md + (cmp ? '\n\n---\n\n' + cmp : '') };
}

// [2026.10.10] 여러 파일을 함께 정리 — 각 파일 결과 + 거래 서류끼리 대조표(계약서↔신고필증↔확인설명서, 임대차↔신고·확정일자, 앞뒤 임대차 증액률)
function docParseMulti_(body) {
  var ids = (body && body.fileIds || []).slice(0, 10);
  if (!ids.length) return { error: '파일이 없습니다.' };
  var results = ids.map(function (id) { try { return docParseFile_({ fileId: id }); } catch (e) { return { error: String(e && e.message || e), fileId: id }; } });
  var deal = [];
  results.forEach(function (x) { if (x && x.result && x.result.docs) x.result.docs.forEach(function (d) { deal.push(d); }); });
  var cmp = deal.length > 1 ? docDealCompareMd_(deal) : '';
  return { ok: true, results: results, compareMd: cmp };
}

// =========================================================
// [2026.10.10] 상속 증빙 자동 정리 — 토큰 0, ES5
// 상속인 금융거래조회·안심상속 결과, 사망 서류(사망진단서·시체검안서·기본증명서·제적등본), 보험증권·보험금 지급내역,
// 자동차등록증·원부, 부채증명원·대출잔액증명. 상증법 §8(보험금)·§14(채무)·§15(추정상속재산)·§22(금융재산공제) 판단 재료만 정리하고 단정하지 않는다.
// =========================================================
function ihYmd_(y, m, d) { return docYmd_(y, m, d); } // [2026.10.23 코드정리] docYmd_와 같던 복제

function ihNum_(s) { var v = String(s == null ? '' : s).replace(/[^\d]/g, ''); return v ? Number(v) : null; }

function ihDate_(s) {
  var m = /((?:19|20)\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(String(s || ''));
  return m ? ihYmd_(m[1], m[2], m[3]) : '';
}

// 판별 — 다른 서류 규칙(잔고증명·장례비·가족관계)보다 먼저 본다
function ihDetect_(text) {
  var t = String(text || '');
  // [2026.10.18 정밀분석 14 안심상속] 안내(자주 묻는 질문) 화면은 조회결과가 아니다 — "안심상속" 낱말로 조회결과가 되어 "표를 읽지 못함" 질문이 났다(고객BE FAQ 화면)
  if (/자\s*주\s*묻\s*는\s*질\s*문|FAQ|질\s*문\s*내\s*용[\s\S]{0,400}답\s*변/.test(t.slice(0, 1500)) && !/조\s*회\s*결\s*과|조\s*사\s*기\s*준\s*일|총\s*\d+\s*건/.test(t)) return '';
  // [2026.10.23 ㄷ6] 드라이브 글자인식은 큰 제목 글자를 "안 심 상 속 원 스 톱 서 비 스"처럼 글자마다 띄운다(가상상속5: 안심상속 결과가 재산조회 회보서(유형자산)로 가 금융재산 0원) — 낱말마다 글자 사이 공백 허용. 어느 기관·연도 서식이든 제목은 큰 글자라 같은 현상
  if (/상\s*속\s*인\s*(?:금\s*융\s*거\s*래|내\s*역)|안\s*심\s*상\s*속|보\s*험\s*가\s*입\s*내\s*역\s*조\s*회|미\s*수\s*령\s*금|휴\s*면\s*보\s*험\s*금\s*조\s*회|상\s*속\s*인\s*금\s*융\s*내\s*역/.test(t)) return 'inhquery';
  // [2026.10.18 정밀분석 14 안심상속] "상속인·안심상속" 낱말이 없는 기관 화면도 칸 이름으로 — 새마을금고 "조회대상자·조사기준일·계좌보유여부"(고객BE 17,155원),
  //  미청구보험금 조회, 여신·대부금융협회·신용정보원 상속 조회 화면
  if (/조\s*회\s*대\s*상\s*자/.test(t) && /조\s*사\s*기\s*준\s*일|계\s*좌\s*보\s*유\s*(?:여\s*부)?|총\s*잔\s*액/.test(t)) return 'inhquery';
  if (/미\s*청\s*구\s*보\s*험\s*금\s*(?:조\s*회|내\s*역)/.test(t)) return 'inhquery';
  if (/여\s*신\s*금\s*융\s*협\s*회|대\s*부\s*금\s*융\s*협\s*회|신\s*용\s*정\s*보\s*원/.test(t.slice(0, 800)) && /피\s*상\s*속\s*인|사\s*망\s*자|조\s*회\s*결\s*과|조\s*회\s*대\s*상/.test(t)) return 'inhquery';
  // [2026.10.16] 병원 진료내역서·진료비 영수증 안의 "사망진단서(제증명료)" 항목 때문에 사망진단서로 오인하던 것 — 첫머리가 진료비 서류면 아님(고객A 사건)
  var medHead = /진\s*료\s*(내\s*역|비)|약\s*제\s*비|계\s*산\s*서\s*[·.]?\s*영\s*수\s*증/.test(t.slice(0, 80));
  if (!medHead && /사\s*망\s*진\s*단\s*서|시\s*체\s*검\s*안\s*서/.test(t)) return 'death';
  if (!medHead && /기\s*본\s*증\s*명\s*서/.test(t) && /사\s*망/.test(t)) return 'death';
  if (/제\s*적\s*등\s*본|제적\s*초본/.test(t)) return 'death';
  // 금융거래확인서(예금·대출 함께)는 잔고증명 규칙(balance)이 읽으므로 여기서는 부채증명원·대출잔액증명만
  if (/부\s*채\s*증\s*명|대\s*출\s*잔\s*액\s*증\s*명|채\s*무\s*(?:잔액\s*)?확\s*인\s*서/.test(t)) return 'debtcert';
  // [2026.10.23 ㄷ4] 사망퇴직금 지급 명세서·확인서(회사 발행) — 간주상속재산(상증법 §10: 피상속인에게 지급될 퇴직금·퇴직수당 등으로 사망으로 지급되는 것). 퇴직소득 원천징수영수증(whDetect 'retire')과 다름
  if (/퇴\s*직\s*(?:금|급\s*여)[^\n]{0,24}(?:지\s*급\s*)?(?:명\s*세|확\s*인|내\s*역)\s*서?/.test(t.slice(0, 200)) && !/원\s*천\s*징\s*수\s*영\s*수\s*증|지\s*급\s*명\s*세\s*서\s*\(\s*소\s*득/.test(t.slice(0, 300))) return 'retirepay';
  // [2026.10.16] 구비서류 목록(체크리스트)은 서류 이름이 줄줄이 나와 엉뚱한 종류(자동차등록증)로 오인됐다 — 목록이면 종류 없음
  if (/구\s*비\s*서\s*류|제\s*출\s*서\s*류\s*목\s*록|준\s*비\s*서\s*류|필\s*요\s*서\s*류/.test(t.slice(0, 120))) return '';
  if (/자\s*동\s*차\s*등\s*록\s*(?:증|원\s*부)/.test(t)) return 'carreg';
  // 예금 잔액증명서 안의 보험 상품 줄 때문에 보험금 지급내역으로 오인하던 것(고객B) — 잔액증명이면 잔고 규칙이 읽는다
  if (!/잔\s*액\s*증\s*명|예\s*금\s*잔\s*액|잔\s*고\s*증\s*명/.test(t.slice(0, 300)) && /(보\s*험\s*증\s*권|보\s*험\s*금\s*지\s*급|기\s*지\s*급|지\s*급\s*내\s*역\s*서|보\s*험\s*계\s*약\s*사\s*항)/.test(t) && /(계\s*약\s*자|피\s*보\s*험\s*자|수\s*익\s*자|보험\s*계약자)/.test(t)) return 'insurance'; // [2026.10.23 ㅍ2] 제목 글자 띄움(가상상속8 "보 험 금 지 급 확 인 서")
  return '';
}

function ihParseQuery_(text) {
  var t = String(text || ''), r = { 종류: '상속인 조회결과', 행: [], 없음: [], 경고: [] };
  for (var i = 0; i < IH_ORGS_.length; i++) if (IH_ORGS_[i][0].test(t)) { r.기관 = IH_ORGS_[i][1]; break; }
  // [2026.10.17 조사 보고] 조회 "결과" 문서 본문의 안내문("…알림톡 또는 문자메시지 등을 통하여 확인")에도 알림톡 낱말이 있다 — 결과 문구가 있으면 접수 안내 화면이 아님(고객A 04 금융자산 조회서)
  if (/알림톡|kakao/i.test(t) && !/조\s*회\s*결\s*과|조회\s*된\s*정\s*보|의뢰\s*조회\s*결과/.test(t)) { r.접수안내 = true; r.경고.push('조회 "결과"가 아니라 접수·처리 안내(알림톡) 화면 — 결과 문서를 받으면 다시 정리'); }
  var m = /피\s*상\s*속\s*인\s*(?:성\s*명)?\s*[:：]\s*([가-힣]{2,5})/.exec(t) || /조회\s*대상자[\s\S]{0,60}?성\s*명\s*\n(?:[^\n]*\n){0,3}?\s*([가-힣]{2,5})\s*\n/.exec(t); if (m) r.대상이름 = m[1];
  m = /조\s*사\s*기\s*준\s*일\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(t); if (m) r.조사기준일 = m[1];
  r.사망일잔액 = /사\s*망\s*일\s*(?:현\s*재\s*)?잔\s*액/.test(t); // [2026.10.23 ㄷ7] 통합 결과표 칸 이름 "사망일 잔액(원)" — 금융기관이 사망일 현재 잔액을 통보한 것(행안부 안심상속 원스톱 서비스 결과 양식)
  m = /(?:생년월일|주민등록번호)\s*[:：]?\s*\n?\s*(\d{6})(?!\d)/.exec(t) || /주민등록번호[\s\S]{0,80}?(\d{6})\s*-\s*[\d*]/.exec(t); if (m) r.대상생년6 = m[1];
  m = /접수\s*(?:일자|일)\s*[:：]?\s*\n?\s*((?:19|20)\d{2}[-.]\d{2}[-.]\d{2}|(?:19|20)\d{6})/.exec(t);
  if (m) r.접수일 = m[1].length === 8 ? ihYmd_(m[1].slice(0, 4), m[1].slice(4, 6), m[1].slice(6)) : ihDate_(m[1]);
  m = /접수\s*번호\s*[:：]?\s*\n?\s*([\d-]{8,20})/.exec(t); if (m) r.접수번호 = m[1];
  m = /총\s*(\d+)\s*건/.exec(t); if (m) r.총건수 = Number(m[1]);
  // 거래 없음 문구
  // [2026.10.18 정밀분석 14 안심상속] "없음" 문구를 넓힌다 — "조회된 내역이 없습니다"(이/가)·"조회 된"·"거래내역이 없습니다"·"…없음을 알려드립니다"·"잔고없음·채무없음"·"총 0건"·
  //  "미청구보험금 내역이 없습니다"·"가입사항이 없습니다". 예전엔 "내역가 없습니다"만 받아 손해보험협회·산림조합·여신·금투협 등 15곳이 "표를 읽지 못함" 질문이 됐다(고객A)
  var none = t.match(/((?:조\s*회\s*된|거\s*래|[가-힣]{2,6}\s*보\s*험\s*금)?\s*(?:데\s*이\s*터|내\s*역)\s*(?:이|가)?\s*(?:없\s*습\s*니\s*다|존\s*재\s*하\s*지\s*않\s*습\s*니\s*다)|조회된내역이없습니다|계좌\s*없음|잔\s*액\s*없\s*음|잔\s*고\s*없\s*음|채\s*무\s*없\s*음|해당\s*사항\s*없음|존재하지\s*않습니다|가\s*입\s*사\s*항\s*이\s*없\s*습\s*니\s*다|없\s*음\s*을\s*알\s*려|총\s*0\s*건)/g);
  if (none) r.없음 = none.map(function (x) { return x.replace(/\s+/g, ''); });
  // [2026.10.18 정밀분석 14 안심상속] 묶음 조회서(여러 기관 결과를 한 PDF로) — 기관 머리말(따옴표 제목 "생명 보험 협회!"·'손해보험협회'·"손해보험협회-2"·은행연합회")로
  //  구간을 나눠 기관마다 행·없음을 붙인다. 신협형 "예금 및 출자금 33,319" 금액 열도 행으로 읽는다(출자금은 금융재산, 상증령 §19①)
  var secRe = /(?:^|\n)\s*["'“”‘’「]?\s*([가-힣](?:[가-힣\s]{1,14}?)(?:협\s*회|혐\s*의|연\s*합\s*회|중\s*앙\s*회|공\s*사|사\s*업\s*본\s*부|결\s*제\s*원|정\s*보\s*원|진\s*흥\s*원|금\s*고|조\s*합))\s*(?:-\s*\d)?\s*["'“”‘’」!]{1,2}\s*(?=\n|$)/g, sm0, secs = [];
  while ((sm0 = secRe.exec(t))) secs.push({ at: sm0.index, name: sm0[1].replace(/\s+/g, '').replace(/혐의$/, '협회') });
  if (secs.length >= 2) {
    r.기관별 = secs.map(function (s, i) {
      var seg = t.slice(s.at, i + 1 < secs.length ? secs[i + 1].at : t.length), org = s.name;
      for (var q = 0; q < IH_ORGS_.length; q++) if (IH_ORGS_[q][0].test(s.name)) { org = IH_ORGS_[q][1]; break; }
      var nn = seg.match(/(?:데\s*이\s*터|내\s*역)\s*(?:이|가)?\s*없\s*습\s*니\s*다|가\s*입\s*사\s*항\s*이\s*없\s*습\s*니\s*다|잔\s*고\s*없\s*음|없\s*음\s*을\s*알\s*려|총\s*0\s*건/g) || [];
      var sx = /(예\s*금\s*및\s*출\s*자\s*금|출\s*자\s*금)(?![\s\S]{0,4}이\s*['‘’"]?0)[\s\S]{0,600}?(\d{1,3}(?:,\d{3})+)(?![\d-])/.exec(seg); // 신협 표는 금액 열이 안내문 뒤에 떨어져 읽힌다("예금 및 출자금 … 안내 … 33,319")
      if (sx) r.행.push({ 기관: org, 종류: '예금·출자금', 점포: '', 금액: ihNum_(sx[2]), 상환일: '', 채무: false });
      return { 기관: org, 없음: nn.length > 0, 행수: sx ? 1 : 0 };
    });
  } else {
    var sx1 = /(예\s*금\s*및\s*출\s*자\s*금|출\s*자\s*금)\s*[:：]?\s*(\d{1,3}(?:,\d{3})+)/.exec(t);
    if (sx1) r.행.push({ 기관: r.기관 || '신협', 종류: '예금·출자금', 점포: '', 금액: ihNum_(sx1[2]), 상환일: '', 채무: false });
  }
  // 은행연합회형 표: 기관 / 거래종류 / 점포 / 금액 / 상환일 / 대표번호 — 거래종류 줄을 닻으로 삼는다
  var L = t.split('\n').map(function (x) { return x.replace(/[\s　]+/g, ' ').trim(); }).filter(function (x) { return x; });
  for (var k = 1; k < L.length; k++) {
    if (!IH_KINDS_RE_.test(L[k])) continue;
    var org = L[k - 1].replace(/\s+/g, '');
    if (/^(은행|금융거래종류|구분|상품명)$/.test(org) || /\d/.test(org) || org.length > 12) continue;
    var amt = null, due = '', j = k + 1, branch = '';
    if (j < L.length && !/^[\d,]+$/.test(L[j]) && !IH_KINDS_RE_.test(L[j])) { branch = L[j]; j++; }
    if (j < L.length && /^[\d,]+(?:\s*원)?$/.test(L[j])) { amt = ihNum_(L[j]); j++; }
    if (j < L.length && /^(?:19|20)\d{2}-\d{2}-\d{2}$|^0000-00-00$/.test(L[j]) && L[j] !== '0000-00-00') due = L[j];
    var kind = L[k].replace(/\s+/g, '');
    r.행.push({ 기관: org, 종류: kind, 점포: branch, 금액: amt, 상환일: due, 채무: /대출|카드금액|보증|할부|리스/.test(kind) });
  }
  // [2026.10.23 ㄷ3] 안심상속 원스톱서비스 통합 결과(예금·보험·대출이 한 장, 행안부 "사망자 재산조회 통합처리" 통보서) — "1. 예금 / 2. 보험 / 3. 대출(채무)" 절로 나눠
  //  예금은 금융기관·상품·계좌번호·잔액·미수이자 한 줄 = 한 계좌(미수이자는 따로 한 행 — 상속재산 §7, 원천세 차감 전 금액), 보험은 기관 + "사망보험금 ○원", 대출은 기관·종류·원금잔액·미납이자.
  //  기관 이름이 칸 폭 때문에 줄 끝에서 끊겨도("삼성생 ⏎ 명") 붙여 읽는다. 예전엔 은행연합회 개별 표 꼴만 읽어 통합 통보서는 "표를 읽지 못함"이 되고 예금 3건·보험·대출이 모두 칸에 못 갔다(가상상속4 — 결함 B5)
  if (!r.행.length) {
    var secOf = function (re) { var i0 = t.search(re); if (i0 < 0) return ''; var rest = t.slice(i0); var nx = rest.slice(10).search(/\n\s*\d\s*\.\s*[가-힣]/); return nx >= 0 ? rest.slice(0, nx + 10) : rest; };
    var ORG0 = '([가-힣]{1,6}\\s?(?:은\\s?행|농\\s?협|수\\s?협|신\\s?협|저축은행|금\\s?고|증\\s?권|생\\s?명|화\\s?재|손해보험|보\\s?험|카\\s?드|캐피탈|우체국))';
    var dep0 = secOf(/\n\s*\d\s*\.\s*예\s*금/).replace(/\s+/g, ' '), dm2;
    var depRe = new RegExp(ORG0 + '\\s+([가-힣A-Za-z0-9+]{2,12}(?:예금|적금|신탁|펀드|통장|출자금|예탁금))\\s+([\\d*\\-]{6,30})\\s+(\\d{1,3}(?:,\\d{3})+|0)\\s+(\\d{1,3}(?:,\\d{3})+|0)', 'g');
    while ((dm2 = depRe.exec(dep0))) {
      var og0 = dm2[1].replace(/\s+/g, ''), ia0 = ihNum_(dm2[5]) || 0;
      r.행.push({ 기관: og0, 종류: '예금', 상품: dm2[2], 점포: '', 계좌: dm2[3], 금액: ihNum_(dm2[4]), 상환일: '', 채무: false, 통합결과: true });
      if (ia0) r.행.push({ 기관: og0, 종류: '미수이자', 상품: dm2[2] + ' 미수이자', 점포: '', 계좌: dm2[3], 금액: ia0, 상환일: '', 채무: false, 통합결과: true });
    }
    var ins0 = secOf(/\n\s*\d\s*\.\s*보\s*험/).replace(/\s+/g, ' '), im2, insRe2 = new RegExp(ORG0 + '([^\\d]{0,160}?)(사망\\s*보험금|보험금|해약\\s*환급금|만기\\s*보험금)\\s*(\\d{1,3}(?:,\\d{3})+)\\s*원', 'g');
    while ((im2 = insRe2.exec(ins0))) r.행.push({ 기관: im2[1].replace(/\s+/g, ''), 종류: '보험', 점포: '', 금액: ihNum_(im2[4]), 사유: im2[3].replace(/\s+/g, ''), 내용: im2[2].replace(/^[\s|·—-]+|[\s|·—-]+$/g, ''), 상환일: '', 채무: false, 통합결과: true }); // [2026.10.23 ㅍ3] 내용(계약자·피보험자·수익자 글)도 둔다
    var loan0 = secOf(/\n\s*\d\s*\.\s*대\s*출/).replace(/\s+/g, ' ');
    if (loan0) {
      var lo = new RegExp(ORG0).exec(loan0), lk = /([가-힣A-Za-z0-9]{2,16}대출)/.exec(loan0), amts0 = [], am2, amRe = /(\d{1,3}(?:,\d{3})+)\s*원?/g;
      while ((am2 = amRe.exec(loan0))) { var v0 = ihNum_(am2[1]); if (v0 >= 10000) amts0.push({ v: v0, at: am2.index, tail: loan0.slice(am2.index, am2.index + 50) }); }
      var prin = amts0.slice().sort(function (a, b) { return b.v - a.v; })[0], unp = amts0.filter(function (q) { return q !== prin && /이\s*자/.test(q.tail); })[0]; // 가장 큰 금액 = 원금잔액, 그 밖에 "이자" 설명이 붙은 금액 = 미납이자
      if (prin) { var lrow = { 기관: lo ? lo[1].replace(/\s+/g, '') : '', 종류: lk ? lk[1] : '대출', 점포: '', 금액: prin.v, 상환일: '', 채무: true, 통합결과: true }; if (unp) lrow.미납이자 = unp.v; r.행.push(lrow); }
    }
    if (!r.대상이름) { var dn0 = /피\s*상\s*속\s*인\s*[:：]?\s*([가-힣]{2,5})\s*\(?\s*\d{6}/.exec(t); if (dn0) r.대상이름 = dn0[1]; }
    if (!r.조사기준일) { var cb1 = /조\s*회\s*기\s*준\s*일\s*[:：]?\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(t); if (cb1) r.조사기준일 = cb1[1]; }
    if (r.행.length) r.통합결과 = true;
  }
  // 보험협회형 표: 상품명 줄 다음에 증권번호·계약관계(계약자/피보험자/수익자)·기간
  var insRe = /\n\s*([A-Z0-9]{8,20})\s*\n(?:[^\n]*\n){0,2}?\s*(계약자|피보험자|수익자)\s*\n\s*((?:19|20)\d{2}-\d{2}-\d{2})\s*\n\s*((?:19|20)\d{2}-\d{2}-\d{2})/g, im;
  while ((im = insRe.exec(t))) r.행.push({ 기관: r.기관 || '', 종류: '보험', 증권번호: im[1], 계약관계: im[2], 시작일: im[3], 종료일: im[4], 금액: null, 채무: false });
  if (/9,999,999,999/.test(t) && r.행.some(function (x) { return x.금액 === 9999999999; })) r.경고.push('채무금액이 9,999,999,999로 표시된 행 — 금액 미확정, 해당 기관 문의 필요');
  r.행.forEach(function (x) { if (x.금액 === 9999999999) { x.금액 = null; x.금액확인필요 = true; } });
  var sum = 0, hasAmt = false;
  r.행.forEach(function (x) { if (!x.채무 && x.금액) { sum += x.금액; hasAmt = true; } });
  if (hasAmt) r.자산합계 = sum;
  var dsum = 0, hasD = false;
  r.행.forEach(function (x) { if (x.채무 && x.금액) { dsum += x.금액; hasD = true; } });
  if (hasD) r.채무합계 = dsum;
  var rowN = r.행.filter(function (x) { return x.종류 !== '예금·출자금'; }).length; // [2026.10.18] 묶음 조회서의 신협 구간 행은 은행연합회 "총 n건"에 들지 않음
  if (r.총건수 != null && rowN && rowN !== r.총건수 && !r.행.some(function (x) { return x.종류 === '보험'; })) r.경고.push('총 ' + r.총건수 + '건 중 ' + rowN + '건만 읽음 — 원문 확인');
  if (!r.행.length && !r.없음.length && !r.접수안내) r.경고.push('조회 내역 표를 읽지 못함(기관마다 화면 모양이 다름) — 원문 확인');
  r.경고.push('조회결과의 금액은 접수일 기준·원금 기준일 수 있음 — 상속개시일 잔액은 잔고증명서로 확인(금융재산공제 §22 근거)');
  return r;
}

// ---- ② 사망 서류 ----
function ihParseDeath_(text) {
  var t = String(text || ''), r = { 경고: [] };
  r.종류 = /시\s*체\s*검\s*안\s*서/.test(t) ? '시체검안서' : /사\s*망\s*진\s*단\s*서/.test(t) ? '사망진단서' : /제\s*적/.test(t) && !/기\s*본\s*증\s*명/.test(t) ? '제적등본' : '기본증명서';
  var m;
  // 사망일시 — 기본증명서 "[사망일시] 2025년 12월 18일 06시 10분", 진단서 "8 사망일시 2026년05월 12일 06시15분", 검안서는 칸이 섞여 "년 04월 06일 07시 32분 이전 2026"
  m = /사\s*망\s*일\s*시\s*\]?\s*\n?\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:(\d{1,2})\s*시\s*(\d{1,2})\s*분)?/.exec(t);
  if (m) { r.사망일 = ihYmd_(m[1], m[2], m[3]); if (m[4]) r.사망시각 = ('0' + m[4]).slice(-2) + ':' + ('0' + m[5]).slice(-2); }
  if (!r.사망일) {
    var w = (/사\s*망\s*일\s*시([\s\S]{0,160})/.exec(t) || [])[1] || '';
    var mm = /(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(\d{1,2})\s*시\s*(\d{1,2})\s*분/.exec(w), yy = /((?:19|20)\d{2})/.exec(w);
    if (mm && yy) { r.사망일 = ihYmd_(yy[1], mm[1], mm[2]); r.사망시각 = ('0' + mm[3]).slice(-2) + ':' + ('0' + mm[4]).slice(-2); r.사망일확인필요 = true; }
    if (/이전/.test(w)) r.사망시각비고 = '"…이전"(추정 시각)으로 기재';
  }
  m = /사\s*망\s*장\s*소\s*\]?\s*\n?\s*([^\n\[]{6,80})/.exec(t);
  if (m && /[시군구]\s|로\s*\d|길\s*\d|동\s*\d/.test(m[1])) r.사망장소 = m[1].trim();
  if (!r.사망장소) { m = /사\s*망\s*일\s*시[\s\S]{0,200}?주\s*소\s*([^\n]{6,80})/.exec(t); if (m) r.사망장소 = m[1].trim(); }
  m = /\[\s*√\s*\]\s*(주택|의료기관|사회복지시설|도로|산업장)|[■√☑]\s*(주택|의료기관)/.exec(t); if (m) r.사망장소구분 = m[1] || m[2];
  m = /\[\s*√\s*\]\s*(병사|외인사|기타\s*및\s*불상)/.exec(t); if (m) r.사망의종류 = m[1].replace(/\s+/g, ' ');
  m = /(?:실제\s*생년월일|생\s*년\s*월\s*일)\s*\n?\s*((?:18|19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t); if (m) r.생년월일 = ihYmd_(m[1], m[2], m[3]);
  m = /본인\s*([가-힣]{2,4})\s*(?:\([^)]*\))?\s*사망\s*\n?\s*((?:18|19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t); if (m && !r.생년월일) r.생년월일 = ihYmd_(m[2], m[3], m[4]);
  m = /\[\s*신\s*고\s*일\s*\]\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t); if (m) r.신고일 = ihYmd_(m[1], m[2], m[3]);
  m = /\[\s*폐\s*쇄\s*일\s*\]\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t); if (m) r.폐쇄일 = ihYmd_(m[1], m[2], m[3]);
  m = /의료\s*기관\s*(?:명칭|명)\s*[:：]\s*([^\n]{2,40})/.exec(t); if (m) r.의료기관 = m[1].trim();
  m = /(?:발행일|발\s*급\s*일)\s*[:：]?\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})/.exec(t); if (m) r.발행일 = ihYmd_(m[1], m[2], m[3]);
  if (r.종류 === '제적등본') {
    m = /본\s*적\s*\n?\s*([^\n]{4,60})/.exec(t); if (m) r.본적 = m[1].trim();
    if (!r.사망일) r.경고.push('제적등본은 옛 호적(한자 기재)이라 사망일·사유를 자동으로 읽지 못함 — 원문 확인');
  }
  if (r.사망일) r.상속개시일 = r.사망일;
  else if (r.종류 !== '제적등본') r.경고.push('사망일을 읽지 못함 — 원문 확인');
  if (r.사망일확인필요) r.경고.push('사망일시 칸이 글자인식에서 흩어져 날짜를 조합해 읽음 — 원문 대조');
  if (r.상속개시일) r.참고 = (r.참고 || []).concat(['상속개시일 ' + r.상속개시일 + ' — 신고기한(개시일이 속한 달 말일부터 6개월), 잔고증명 기준일, 추정상속재산(§15: 1년 2억·2년 5억) 기간 계산의 기준']); // [2026.10.14] 안내라 ⚠ 아님(실사용: 안내가 ⚠로 세어져 질문이 됨)
  // [2026.10.18 정밀분석 원인10 ②·④] 사망진단서·시체검안서의 성명·주민번호·주소 — 예전엔 성명·주소 칸을 읽지 않아 피상속인을 사건 납세자 이름 우회로로만 정했고
  //  피상속인 주소(납세지 §6)가 비었다(고객C·고객O·고객B). 칸이 "1 성 ⏎ 명 ⏎ 고객C 관계인1"처럼 쪼개져도, "병록 번호" 줄이 끼어도 이름만 있는 줄을 찾는다.
  //  주소는 진단서 앞부분(사망원인 칸 전)에서 시·도로 시작하는 첫 주소 줄 — "주소 …"로 시작하는 줄은 사망장소(병원) 주소라 뺀다.
  var head = t.slice(0, (function () { var k = t.search(/사\s*망\s*의?\s*원\s*인|직\s*접\s*사\s*인|가족관계\s*증명서|기본\s*증명서\s*\(/); return k > 0 ? k : Math.min(t.length, 1500); })());
  if (r.종류 === '사망진단서' || r.종류 === '시체검안서' || /사\s*망\s*진\s*단\s*서|시\s*체\s*검\s*안\s*서/.test(head)) {
    var ns = head.search(/(?:^|\n)[ \t]*\d?[ \t]*성[ \t]*(?:\n|명)/); // "1 성명" · "1 성 ⏎ 명" · "1 성 ⏎ 3 주민등록번호 … ⏎ 명 ⏎ 고객A 피상속인"
    if (ns >= 0) {
      if (head[ns] === '\n') ns++; // [2026-12-24] 맞은 자리가 앞 줄의 줄바꿈이라 첫 줄이 늘 빈 줄 — 「1 성명 ○○○」처럼 한 줄에 적힌 이름을 못 읽었다(가짜 서류 시험 fake-docs-check)
      var nl = head.slice(ns).split('\n').slice(1, 10).map(function (x) { return x.trim(); });
      var nm0 = /^(?:\d\s*)?성\s*명\s*[:：]?\s*([가-힣]{2,4})$/.exec(head.slice(ns).split('\n')[0].trim());
      var hit = nm0 && !nameNotPerson_(nm0[1]) ? nm0[1] : (nl.filter(function (x) { return /^[가-힣]{2,4}$/.test(x) && !/^(성별|직업|주소|명|성명|연번호|병록|번호|생년월일|실제생년월일|사망진단서|시체검안서|원본대조필|원부대조필|등록기준지)$/.test(x) && !nameNotPerson_(x); })[0] || '');
      if (hit) r.성명 = hit;
    }
    var rr = /주\s*민\s*등\s*록\s*번\s*호\s*[,:：]?\s*(\d{6})\s*-\s*(\d{7})/.exec(head);
    if (!rr) rr = /(\d{6})\s*-\s*(\d{7})/.exec(head); // 칸 이름과 번호 사이에 등록번호·연번호가 끼면 앞부분의 첫 주민번호(진단서에는 고인 번호뿐)
    if (rr) r.주민번호 = rr[1] + '-' + rr[2];
    var sido = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[가-힣]*\s+\S/;
    var al = head.split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return sido.test(x) && /(로|길|동|리|읍|면|가)\s*\d/.test(x); })[0];
    if (al) r.주소 = al.replace(/\(\s*전화[\s\S]*$/, '').replace(/[,.\s]+$/, '').replace(/(\d)\.\s/g, '$1, ').trim();
  }
  // [2026.10.28] 기본증명서(상세) — 가족관계등록 서식의 "구분 성명 출생연월일 주민등록번호 성별 본" 표 첫 줄 "본인 ○○○(漢字) 사망"이 피상속인 성명·주민번호다.
  //  예전엔 이 칸을 읽지 않아 성명이 늘 비었고, 피상속인을 "글 어디든 사건 납세자 이름" 우회로로 정하다 신고인(상속인) 이름에 걸렸다. 어느 관서·연도의 기본증명서든 같은 칸(대법원 전자가족관계등록 서식)
  if (!r.성명 && /기\s*본\s*증\s*명\s*서/.test(t.slice(0, 300))) {
    var bm = /본\s*인\s+([가-힣]{2,4})\s*(?:\([^)\n]{0,12}\))?\s*(?:사\s*망)?\s*\n?[^\n]{0,30}?\n?\s*(?:(?:19|20)\d{2}\s*년[^\n]{0,20}\n\s*)?(\d{6})\s*-\s*(\d{7})/.exec(t);
    if (bm) { r.성명 = bm[1]; if (!r.주민번호) r.주민번호 = bm[2] + '-' + bm[3]; }
    else { var bm2 = /본\s*인\s+([가-힣]{2,4})\s*(?:\([^)\n]{0,12}\))?\s*사\s*망/.exec(t); if (bm2) r.성명 = bm2[1]; }
  }
  // 한 파일에 가족관계증명서가 함께 들어 있으면 그 부분도 정리
  // [2026.10.18 정밀분석 원인10 ②] 사망 서류 묶음(기본증명서·피상속인 가족관계증명서 + 상속인별 가족관계증명서 — 고객A 01 기본증명.pdf 약 30종)에서
  //  첫 번째 증명서만 읽던 것을 증명서 머리마다 나눠 모두 읽는다(r.가족관계목록). 같은 본인(이름·생년)의 증명서가 두 번 나오면 한 번만.
  if (typeof docParseFamily_ === 'function') {
    var heads = [], hre = /(?:^|\n)[ \t]*가족관계\s*증명서\s*(?:\((?:상세|일반|특정)\))?[ \t]*(?=\n)/g, hm;
    while ((hm = hre.exec(t))) heads.push(hm.index);
    var list = [], seenMe = {};
    heads.forEach(function (a, i) {
      try {
        var fr = docParseFamily_(t.slice(a, i + 1 < heads.length ? heads[i + 1] : t.length));
        var me = (fr.가족 || []).filter(function (q) { return q.관계 === '본인'; })[0];
        if (!me || !me.이름) return;
        var k = me.이름 + '|' + (me.생년월일 || '');
        if (seenMe[k]) return; seenMe[k] = 1;
        list.push(fr);
      } catch (e) { /* 함께 정리 실패는 무시 */ }
    });
    if (list.length) {
      r.가족관계목록 = list;
      // 대표(예전 r.가족관계 자리) — 본인 사망이 적힌 증명서(피상속인), 없으면 첫 증명서
      r.가족관계 = list.filter(function (fr) { return (fr.가족 || []).some(function (q) { return q.관계 === '본인' && q.사망; }); })[0] || list[0];
    } else {
      var fa = t.search(/가족관계\s*증명서/);
      if (fa >= 0) { try { r.가족관계 = docParseFamily_(t.slice(fa)); } catch (e) { /* 함께 정리 실패는 무시 */ } }
    }
  }
  return r;
}

// ---- ③ 보험증권·보험금 지급내역 ----
function ihParseInsurance_(text) {
  var t = String(text || ''), r = { 경고: [] }, m;
  r.종류 = /보증\s*보험|납세\s*보증/.test(t) ? '보증보험증권' : /기\s*지\s*급|지\s*급\s*내\s*역|보\s*험\s*금\s*지\s*급/.test(t) ? '보험금 지급내역' : '보험증권'; // [2026.10.23 ㅍ2] 제목 글자 띄움
  m = /(?:증권|증서|계약)\s*번호\s*[:：]?\s*(?:제\s*)?([\dA-Z][\dA-Z -]{6,30}?)\s*(?:호|\n|$)/.exec(t); if (m) r.증권번호 = m[1].trim();
  m = /(?:상\s*품\s*명?|품)\s*[:：]\s*([^\n]{2,40})/.exec(t); if (m) r.상품 = m[1].trim();
  m = /보증\s*내용\s*([^\n]{2,40})/.exec(t); if (m) r.보증내용 = m[1].trim();
  var who = function (lab) {
    var j = new RegExp(lab + '\\s*/\\s*피\\s*보\\s*험\\s*자\\s*[:：]?\\s*\\n?\\s*([가-힣]{2,4})\\s*(?:\\(\\s*(\\d{6}))?').exec(t); if (j) return j[2] ? { 이름: j[1], 생년6: j[2] } : { 이름: j[1] }; // [2026.10.23 ㅍ2] 두 칸 묶음 서식
    var x = new RegExp(lab + '\\s*[:：]?\\s*\\n?\\s*(\\d{6})\\s*-?\\s*[\\d*]').exec(t); if (x) return { 생년6: x[1] };
    x = new RegExp(lab + '\\s*[:：]?\\s*\\n?\\s*([가-힣]{2,4})(?=\\s|\\n|\\(|$)').exec(t);
    return x && !/^(보험|외\s*\d|관계)/.test(x[1]) ? { 이름: x[1] } : null;
  };
  r.계약자 = who('(?:보험\\s*)?계\\s*약\\s*자'); r.피보험자 = who('피\\s*보\\s*험\\s*자'); r.수익자 = who('수\\s*익\\s*자');
  m = /계약\s*일자?\s*[:：]?\s*((?:19|20)\d{2}[-.]\d{2}[-.]\d{2})/.exec(t); if (m) r.계약일 = ihDate_(m[1]);
  m = /만기\s*일자?\s*[:：]?\s*((?:19|20)\d{2}[-.]\d{2}[-.]\d{2})/.exec(t); if (m) r.만기일 = ihDate_(m[1]);
  m = /보험\s*기간\s*((?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일)\s*부터\s*((?:19|20)\d{2}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일)/.exec(t);
  if (m) { r.계약일 = r.계약일 || ihDate_(m[1]); r.만기일 = r.만기일 || ihDate_(m[2]); }
  m = /지급\s*일자?\s*[:：]?\s*((?:19|20)\d{2}[-.]\d{2}[-.]\d{2})/.exec(t); if (m) r.지급일 = ihDate_(m[1]);
  m = /(사망\s*(?:준비금|보험금|급여금)|만기\s*보험금|해약\s*환급금|중도\s*인출)/.exec(t); if (m) r.지급사유 = m[1].replace(/\s+/g, '');
  m = /계약\s*상태\s*[:：]?\s*([가-힣]{2,8})/.exec(t); if (m) r.계약상태 = m[1];
  var money = function (re) { var x = re.exec(t); return x ? ihNum_(x[1]) : null; };
  r.총납입액 = money(/총\s*납입\s*액\s*[:：]?\s*([\d,.]{3,})/);
  // 보증보험증권은 "금 팔천육백사십육만일천 원정 / ￦86,461,000-" 처럼 한글 금액이 함께 적힌다 — 한글 금액과 같은 숫자를 가입금액으로 확정
  // (칸이 섞여 "보험가입금액￦486,370"처럼 보험료가 이름표 옆에 붙어 나오기도 함)
  var kor = /금\s*([일이삼사오육칠팔구십백천만억\s]{2,30})\s*원\s*정/.exec(t), korV = null;
  if (kor && typeof regAmount_ === 'function') { try { korV = regAmount_('금' + kor[1].replace(/\s+/g, '') + '원정'); } catch (e) { korV = null; } }
  var wons = (t.match(/￦\s*([\d,]{4,})/g) || []).map(function (x) { return ihNum_(x); });
  if (korV && wons.indexOf(korV) !== -1) { r.보험가입금액 = korV; var rest = wons.filter(function (v) { return v !== korV; }); if (rest.length && /보\s*험\s*료/.test(t)) r.보험료 = rest[0]; }
  if (!r.보험가입금액) r.보험가입금액 = money(/보험\s*가입\s*금액\s*[:：]?\s*￦?\s*([\d,]{3,})/);
  if (!r.보험료) r.보험료 = money(/(?:^|[^주])보험료\s*[:：]\s*([\d,.]{3,})/);
  r.지급액 = money(/(?:실\s*지급\s*액|지급\s*계|기\s*지급\s*액)\s*[:：]?\s*\n?\s*([\d,.]{3,})/);
  // [2026.10.23 ㄷ4] 보험금 지급 확인서 꼴 — "지급보험금 ⏎ 사망보험금 200,000,000원"(이름표 다음 줄에 사유 + 금액), "계약자 / 피보험자 ⏎ ○○○ / ○○○"(두 칸을 빗금으로 묶은 서식),
  //  "납입보험료 총액 ⏎ 38,400,000원". 보험사마다 서식이 달라도 지급보험금·계약자·피보험자·수익자·납입보험료 낱말은 같다(가상상속4: 지급액·계약자가 비어 간주상속재산에 못 들어감 — 결함 B6)
  if (!r.지급액) { m = /지\s*급\s*보\s*험\s*금\s*(?:액)?\s*[:：]?\s*\n?\s*(?:[가-힣]{2,8}\s*)?([\d,]{3,})\s*원/.exec(t); if (m) { r.지급액 = ihNum_(m[1]); var sy = /지\s*급\s*보\s*험\s*금\s*(?:액)?\s*[:：]?\s*\n?\s*([가-힣]{2,8})\s*[\d,]{3,}/.exec(t); if (sy && !r.지급사유) r.지급사유 = sy[1]; } }
  if (!r.총납입액) { m = /납\s*입\s*(?:보\s*험\s*료\s*)?총\s*액\s*[:：]?\s*\n?\s*([\d,]{3,})\s*원/.exec(t); if (m) r.총납입액 = ihNum_(m[1]); }
  if ((!r.계약자 || !r.피보험자) && (m = /계\s*약\s*자\s*\/\s*피\s*보\s*험\s*자\s*[:：]?\s*\n?\s*([가-힣]{2,4})\s*\/\s*([가-힣]{2,4})/.exec(t))) { if (!r.계약자) r.계약자 = { 이름: m[1] }; if (!r.피보험자) r.피보험자 = { 이름: m[2] }; }
  if (!r.수익자) { m = /수\s*익\s*자\s*[:：]?\s*\n?\s*([가-힣]{2,4})\s*(?:\(|\n|$)/.exec(t); if (m) r.수익자 = { 이름: m[1] }; }
  if (!r.지급일) { m = /지\s*급\s*일\s*[:：]?\s*\n?\s*((?:19|20)\d{2}[-.]\d{2}[-.]\d{2})/.exec(t); if (m) r.지급일 = ihDate_(m[1]); }
  if (!r.지급사유 && /사\s*망\s*보\s*험\s*금/.test(t)) r.지급사유 = '사망보험금';
  // 같은 금액이 두 번 이상(기지급액·지급계·실지급액) 나오면 확정, 한 번이면 확인필요
  if (r.지급액) { var cnt = (t.replace(/\./g, ',').match(new RegExp(String(r.지급액).replace(/\B(?=(\d{3})+(?!\d))/g, ','), 'g')) || []).length; if (cnt < 2) r.지급액확인필요 = true; }
  if (r.종류 === '보증보험증권') {
    m = /세\s*액\s*￦?\s*([\d,]{4,})/.exec(t); if (m) r.보증세액 = ihNum_(m[1]);
    m = /세금\s*종류\s*([가-힣]{2,8})/.exec(t); if (m) r.세목 = m[1];
    r.경고.push('납세보증보험(연부연납 담보 등) — 상속재산이 아니라 연부연납 기간·보증금액 관리용');
  } else {
    r.경고.push('간주상속재산(상증법 §8) 판단: 피상속인이 보험계약자이거나 보험료를 실제 낸 사람이고 사망으로 받는 보험금이면 상속재산 후보 — 계약자·납부자·수익자를 원문으로 확인(단정하지 않음)');
    if (r.총납입액 && r.지급액 && r.지급액 > r.총납입액 * 3) r.경고.push('지급액이 납입액보다 크게 많음 — 사망보험금 성격인지 확인');
  }
  if (!r.계약자 && !r.피보험자) r.경고.push('계약자·피보험자를 읽지 못함 — 원문 확인');
  return r;
}

// ---- ④ 자동차등록증·원부 ----
function ihParseCar_(text) {
  var t = String(text || ''), r = { 종류: /자\s*동\s*차\s*등\s*록\s*증/.test(t) ? '자동차등록증' : '자동차등록원부', 경고: [] }, m; // 등록증 안내문에도 "원부(을)"라는 말이 있어 등록증을 먼저 본다
  m = /(\d{2,3}\s*[가-힣]\s*\d{4})/.exec(t); if (m) r.등록번호 = m[1].replace(/\s+/g, ' ');
  m = /차\s*종\s*([가-힣 ]{2,12})/.exec(t) || /종\s+(대형|중형|소형|경형)\s*(승용|승합|화물|특수)/.exec(t);
  if (m) r.차종 = (m[2] ? m[1] + ' ' + m[2] : m[1]).trim();
  m = /차\s*명\s*\n?\s*([A-Za-z0-9가-힣 -]{2,20})\s*\n/.exec(t) || /명\s*\n\s*([A-Za-z0-9가-힣 -]{2,20})\s*\n\s*\d?\s*형식/.exec(t); if (m) r.차명 = m[1].trim();
  m = /모델\s*연도[\s\S]{0,80}?\b((?:19|20)\d{2})\b/.exec(t) || /\n\s*((?:19|20)\d{2})\s*\n[\s\S]{0,40}자동차관리법/.exec(t); if (m) r.모델연도 = m[1];
  m = /차\s*대\s*번\s*호\s*\n?\s*([A-HJ-NPR-Z0-9]{17})/.exec(t); if (m) r.차대번호 = m[1];
  m = /최초\s*등록\s*일\s*[:：]?\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t) || /\n\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*\n\s*제\s*\d{6}-\d+\s*호/.exec(t);
  if (m) r.최초등록일 = ihYmd_(m[1], m[2], m[3]);
  m = /용\s*도\s*\n?\s*(자가용|영업용|관용)/.exec(t); if (m) r.용도 = m[1];
  m = /출고\s*\(?취득\)?\s*가격[^:\n]*[:：]\s*([\d,]{4,})/.exec(t); if (m) r.출고가격 = ihNum_(m[1]);
  m = /(\d{6})\s*-\s*[\d*]{7}/.exec(t); if (m) r.소유자생년6 = m[1];
  r.저당권 = /저당권\s*(?:설정|등록)[^\n]{0,30}\d{4}/.test(t) ? '설정 기록 있음(원부 을구 확인)' : '등록증에는 내역 없음(자동차등록원부 을구로 확인)';
  r.경고.push('상속재산 평가: 차량은 시가(중고차 시세) 원칙, 없으면 지방세 시가표준액 — 모델연도·차명으로 확인');
  if (!r.등록번호) r.경고.push('차량 등록번호를 읽지 못함');
  return r;
}

// ---- ⑤ 부채증명원·대출잔액증명·금융거래확인서(대출) ----
function ihParseDebt_(text) {
  var t = String(text || ''), r = { 종류: /부\s*채\s*증\s*명/.test(t) ? '부채증명원' : /금\s*융\s*거\s*래\s*확\s*인\s*서/.test(t) ? '금융거래확인서(대출)' : '대출잔액증명서', 행: [], 경고: [] }, m;
  // [2026.10.17 조사 보고] 단위는 서식(쪽)마다 따로 — 팩스 묶음(금융거래확인서는 천원, 부채증명원은 원)에서 한 번 정한 천원을 전체에 곱해
  //  450,000,000원을 4,500억으로 읽었다(고객A). 금액 위치 바로 앞의 "단위" 표시를 따르고, 금액은 여기서 원 단위로 바꿔 둔다(r.단위는 두지 않음)
  var unitMarks = []; (function () { var ur = /단\s*위\s*[:：]?\s*\(?\s*(?:원\s*화\s*-?\s*)?(천\s*원|백\s*만\s*원|원)/g, um; while ((um = ur.exec(t))) unitMarks.push({ at: um.index, k: um[1].replace(/\s+/g, '') }); })();
  var mulAt = function (pos) { var k = ''; unitMarks.forEach(function (u) { if (u.at < pos) k = u.k; }); return k === '천원' ? 1000 : k === '백만원' ? 1000000 : 1; };
  var thousand = unitMarks.some(function (u) { return u.k === '천원'; });
  m = /(?:작성\s*)?기준\s*일\s*[:：]?\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t) || /((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*현재/.exec(t);
  if (m) r.기준일 = ihYmd_(m[1], m[2], m[3]);
  m = /(?:발행일|발급일)\s*[:：]?\s*((?:19|20)\d{2}[-.]\d{2}[-.]\d{2})/.exec(t); if (m) r.발행일 = ihDate_(m[1]);
  m = /([가-힣]{2,10}(?:은행|농협|수협|신협|금고|저축은행|캐피탈|카드|보험))(?:\s*귀하|\s+[가-힣]{0,6}지점)/.exec(t) || /발급\s*점\s*[:：]\s*([가-힣]{2,12})/.exec(t);
  if (m) r.기관 = m[1];
  m = /(?:채무자|주민\(?(?:법인|사업자)?\)?\s*번호)[^\n]{0,20}?(\d{6})\s*-/.exec(t); if (m) r.채무자생년6 = m[1];
  // [2026.10.17 조사 보고] 채무자 이름·생년 — 피상속인 채무인지 가르려고(고객A: 부채증명원 채무자 고객A 관계인1 540820, 피상속인 고객A 피상속인 291121 — 피상속인은 담보만 제공)
  m = /채\s*무\s*자\s*명?\s*\n?(?:\s*(?:주\s*소|성\s*명)\s*\n)?\s*([가-힣]{2,5})\s*\n/.exec(t) || /고\s*객\s*명\s*[:：]\s*([가-힣]{2,5})/.exec(t) || /(?:^|\n)\s*([가-힣]{2,4})\s*귀\s*하/.exec(t);
  if (m && !/^(주소|성명|실명|용도)|(은행|농협|수협|신협|금고|조합)$/.test(m[1])) r.채무자 = m[1];
  if (!r.채무자생년6) { m = /(?:실\s*명\s*번\s*호|주민\s*\(?\s*(?:법인|사업자)?\s*\)?\s*번\s*호)\s*[:：]?\s*\n?\s*(\d{6})\s*-/.exec(t); if (m) r.채무자생년6 = m[1]; }
  // 계좌별 — 대출과목·대출일·대출금액·잔액·상환기일
  var tot = /대출\s*잔액\s*\n?\s*([\d,]{4,})/.exec(t); if (tot) r.총잔액 = ihNum_(tot[1]) * mulAt(tot.index);
  var blocks = t.split(/계\s*좌\s*번\s*호/).slice(1);
  blocks.forEach(function (b) {
    var row = {};
    var x = /^\s*\n?\s*([\d-]{8,24})/.exec(b); if (x) row.계좌 = '…' + x[1].replace(/\D/g, '').slice(-4);
    x = /대출\s*과목\s*\n?\s*([가-힣 ]{2,20})/.exec(b); if (x) row.과목 = x[1].trim();
    x = /대출\s*일\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(b); if (x) row.대출일 = x[1];
    x = /대출\s*금액\s*\n?\s*([\d,]{4,})/.exec(b); if (x) row.대출금액 = ihNum_(x[1]);
    x = /대출\s*잔액\s*(?:\(\s*a\s*\))?\s*\n?\s*([\d,]{4,})/.exec(b); if (x) row.잔액 = ihNum_(x[1]);
    x = /상환\s*기일\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(b); if (x) row.상환기일 = x[1];
    x = /소재지\s*([^\n]{6,60})/.exec(b); if (x) row.담보 = x[1].trim();
    if (row.잔액 != null || row.대출금액 != null) r.행.push(row);
  });
  // 금융거래확인서형(표가 흩어짐) — 대출 종류 줄과 금액(천원)
  if (!r.행.length) {
    var re = /([가-힣]{2,20}대출)[\s\S]{0,120}?((?:19|20)\d{2}-\d{2}-\d{2})?[\s\S]{0,80}?\n\s*([\d,]{3,})\s*\n\s*([\d,]{3,})(?:\s+((?:19|20)\d{2}-\d{2}-\d{2}))?/g, x2;
    while ((x2 = re.exec(t))) { var mu = mulAt(x2.index); r.행.push({ 과목: x2[1], 대출일: x2[2] || '', 한도: ihNum_(x2[3]) * mu, 잔액: ihNum_(x2[4]) * mu, 상환기일: x2[5] || '', 행확인필요: true }); }
    // [2026.10.17] 팩스 묶음은 같은 대출이 여러 쪽에 다시 나온다 — 같은 잔액 행은 한 번만(고객A: 450,000,000원이 세 번 읽혀 행 합계가 18억)
    // [2026.10.29 땜질 심사] 잔액만 같으면 한 번만 세던 것 → 대출 과목까지 같을 때만(과목이 다른 두 대출이 같은 잔액이면 둘 다 남김)
    var nRow = r.행.length; r.행 = r.행.filter(function (x, i, a) { return !a.slice(0, i).some(function (y) { return y.잔액 === x.잔액 && String(y.과목 || '').replace(/\s+/g, '') === String(x.과목 || '').replace(/\s+/g, ''); }); });
    if (r.행.length < nRow) r.경고.push('같은 잔액의 대출 행이 여러 쪽에 나옴 — 한 번만 셈(같은 대출이 서식마다 다른 금액으로 적혔으면 원문 확인)');
  }
  // [2026.10.18 정밀분석 원인8] 같은 대출이 두 줄 후보가 되던 것(고객A 하나은행 460,000,000·450,000,000):
  //  ① 부채증명원 쪽 "잔액 (KRW)450,000,000"(원 단위 — 글자인식 "KAW")을 읽고, 금융거래확인서(천원 단위, 460,000)와 금액이 3% 안이면 같은 대출 — 원 단위 부채증명 값 하나만(차이는 알림)
  //  ② 한도 칸이 잔액의 1할도 안 되는 줄(이자 거래내역의 이자 금액을 한도로 읽은 상환·해지된 옛 대출 줄 — "기업운전자금대출 한도 1,274,557 / 450,000,000")은 대출 행이 아님
  var kre = /([가-힣]{2,20}대출)[\s\S]{0,240}?잔\s*액\s*\n?\s*\(\s*K[A-Z]{2}\s*\)\s*([\d,]{7,})/g, k2;
  while ((k2 = kre.exec(t))) { var kv = ihNum_(k2[2]); if (kv && !r.행.some(function (x) { return x.원단위 && x.잔액 === kv; })) r.행.push({ 과목: k2[1], 대출일: '', 잔액: kv, 상환기일: '', 원단위: true }); }
  var nR0 = r.행.length;
  r.행 = r.행.filter(function (x) { return !(x.한도 && x.잔액 && x.한도 < x.잔액 * 0.1); });
  if (r.행.length < nR0) r.경고.push('한도 칸이 잔액보다 훨씬 작은 줄(이자 거래내역의 옛 대출 줄로 보임)은 대출 행에서 뺌 — 원문 확인');
  var wonRows = r.행.filter(function (x) { return x.원단위; });
  if (wonRows.length) r.행 = r.행.filter(function (x) {
    if (x.원단위) return true;
    // [2026.10.29 땜질 심사] "잔액 3% 안이면 같은 대출" 문턱을 걷어냄 — 같은 대출로 보는 근거는 서류 내용: 천원 단위 반올림 차이 안(1,000원 미만)이거나 대출 과목 이름이 같을 때.
    //  그 밖에 금액만 가까운 줄은 합치지 않고 두 줄 모두 후보로 두되, 확인 표시와 알림을 남긴다(같은 대출이면 채무 확정에서 하나를 빼 주세요)
    var nm0 = function (s) { return String(s || '').replace(/\s+/g, ''); };
    var tw = wonRows.filter(function (w) { return Math.abs(w.잔액 - x.잔액) < 1000 || (nm0(w.과목) && nm0(w.과목) === nm0(x.과목)); })[0];
    if (!tw) {
      var near0 = wonRows.filter(function (w) { return Math.abs(w.잔액 - x.잔액) <= w.잔액 * 0.05; })[0];
      if (near0) { x.행확인필요 = true; r.경고.push('금융거래확인서 ' + (x.과목 || '대출') + ' ' + Number(x.잔액).toLocaleString('ko-KR') + '원과 부채증명원 ' + Number(near0.잔액).toLocaleString('ko-KR') + '원이 금액은 가깝지만 같은 대출인지 서류로 못 가림 — 두 줄 모두 후보(같은 대출이면 하나를 빼 주세요)'); }
      return true;
    }
    if (tw.잔액 !== x.잔액) r.경고.push('같은 대출(' + (x.과목 || '대출') + ')이 금융거래확인서에는 ' + Number(x.잔액).toLocaleString('ko-KR') + '원, 부채증명원에는 ' + Number(tw.잔액).toLocaleString('ko-KR') + '원 — 원 단위 부채증명원 값으로(차이 ' + Math.abs(tw.잔액 - x.잔액).toLocaleString('ko-KR') + '원 원문 확인)');
    if (!tw.과목 && x.과목) tw.과목 = x.과목; if (x.상환기일 && !tw.상환기일) tw.상환기일 = x.상환기일;
    return false;
  });
  // [2026.10.23 ㄷ4] 계좌번호 칸 없이 "대출원금 잔액 300,000,000원 / 미납이자 ⏎ 450,000원 / 대출종류 ⏎ 주택담보대출"로 적힌 증명서(한 건짜리 잔액 증명) — 이름표 뒤 금액 한 줄씩.
  //  은행마다 서식이 달라도 "대출원금(잔액)·미납이자·대출종류" 이름표는 같다(가상상속4: 종류는 알아봤는데 행이 비어 채무 3억이 빠짐 — 결함 B7). 미납이자는 개시일 현재 채무(§14①3호)라 따로 적는다
  if (!r.행.length) {
    var pm0 = /대\s*출\s*(?:원\s*금\s*)?잔\s*액\s*[:：]?\s*\n?\s*([\d,]{4,})\s*원?/.exec(t) || /원\s*금\s*잔\s*액\s*[:：]?\s*\n?\s*([\d,]{4,})\s*원?/.exec(t);
    if (pm0) {
      var row0 = { 과목: ((/대\s*출\s*(?:종\s*류|과\s*목)\s*[:：]?\s*\n?\s*([가-힣A-Za-z0-9]{2,16}대출)/.exec(t) || [])[1] || '대출'), 잔액: ihNum_(pm0[1]) * mulAt(pm0.index), 대출일: '', 상환기일: ((/만\s*기\s*[:：]?\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(t) || [])[1] || '') };
      var im0 = /미\s*납\s*이\s*자\s*[:：]?\s*\n?\s*([\d,]{3,})\s*원/.exec(t); if (im0) row0.미납이자 = ihNum_(im0[1]);
      var dm0 = /(?:^|\n)\s*담\s*보\s*(?:물|물건)?\s*[:：]?\s*\n?\s*([^\n]{6,80})/.exec(t); if (dm0 && !/^대출/.test(dm0[1])) row0.담보 = dm0[1].trim(); // 줄 첫머리 "담보" 칸만("주택담보대출" 낱말 아님)
      r.행.push(row0);
      if (!r.기준일) { var bm0 = /기\s*준\s*일\s*[:：]?\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(t); if (bm0) r.기준일 = bm0[1]; }
      if (!r.채무자) { var cm0 = /채\s*무\s*자\s*[:：]?\s*\n?\s*([가-힣]{2,5})\s*(?:\(|\n|$)/.exec(t); if (cm0) r.채무자 = cm0[1]; }
      if (!r.채무자생년6) { var cb0 = /채\s*무\s*자\s*[:：]?\s*\n?\s*[가-힣]{2,5}\s*\(?\s*(\d{6})\s*-/.exec(t); if (cb0) r.채무자생년6 = cb0[1]; }
      if (!r.기관) { var km0 = /(?:주식회사\s*)?([가-힣]{2,10}(?:은행|농협|수협|신협|금고|저축은행|캐피탈|카드|보험))/.exec(t); if (km0) r.기관 = km0[1]; }
    }
  }
  var sum = r.행.reduce(function (s, x) { return s + (x.잔액 || 0); }, 0);
  if (r.행.length) {
    r.잔액합계 = sum;
    var unpaid = r.행.reduce(function (s, x) { return s + (x.미납이자 || 0); }, 0); if (unpaid) r.미납이자합계 = unpaid; // [2026.10.23 ㄷ4]
    if (r.총잔액 != null) { if (r.총잔액 === sum) r.검산 = '계좌별 잔액 합 = 총 대출잔액 일치'; else { r.검산 = '불일치'; r.경고.push('계좌별 잔액 합(' + sum.toLocaleString('ko-KR') + ')과 총 대출잔액(' + r.총잔액.toLocaleString('ko-KR') + ')이 다름 — 원문 확인'); } }
  } else r.경고.push('대출 계좌 내역을 읽지 못함 — 원문 확인');
  if (thousand) r.경고.push('금액 단위가 천원인 서식 — 원 단위로 환산해 표시(행별 원문 대조 권장)');
  r.경고.push('상속 채무공제(§14): 상속개시일 현재 피상속인 채무여야 함 — 기준일이 상속개시일과 같은지 확인, 담보제공자·채무자가 다르면(담보만 제공) 공제 대상 아님에 유의');
  return r;
}

function ihParse_(type, text) {
  if (type === 'inhquery') return ihParseQuery_(text);
  if (type === 'death') return ihParseDeath_(text);
  if (type === 'insurance') return ihParseInsurance_(text);
  if (type === 'carreg') return ihParseCar_(text);
  if (type === 'debtcert') return ihParseDebt_(text);
  if (type === 'retirepay') return ihParseRetirePay_(text);
  return null;
}

// [2026.10.23 ㄷ4] 퇴직금(사망퇴직) 지급 명세서 — 근로자(피상속인)·회사·퇴직급여 금액·사망퇴직 여부·지급일·수령인. 간주상속재산(§10) 후보로 넘긴다(계산기 간주상속재산 칸 itemType 'retirement').
//  "퇴직급여 ⏎ 82,500,000원 (퇴직금 78,000,000 + 미지급 급여·연차수당 4,500,000)" — 이름표 다음 줄 첫 금액이 지급액. 회사마다 서식이 달라도 퇴직급여·근로자·지급일 이름표는 같다
function ihParseRetirePay_(text) {
  var t = String(text || ''), r = { 종류: '퇴직금 지급 명세서', 경고: [] }, m;
  m = /(?:회\s*사|사\s*업\s*장|지\s*급\s*자)\s*[:：]?\s*\n?\s*([^\n]{2,40}?)(?:\s*사업자등록번호|\n|$)/.exec(t); if (m) r.회사 = m[1].replace(/\s+/g, ' ').trim();
  m = /(?:근\s*로\s*자|퇴\s*직\s*자|성\s*명)\s*[:：]?\s*\n?\s*([가-힣]{2,4})\s*(?:\(\s*(\d{6})\s*-)?/.exec(t); if (m) { r.근로자 = m[1]; if (m[2]) r.근로자생년6 = m[2]; }
  m = /퇴\s*직\s*(?:급\s*여|금)\s*(?:액|총\s*액|합\s*계)?\s*[:：]?\s*\n?\s*([\d,]{4,})\s*원/.exec(t); if (m) r.퇴직급여 = ihNum_(m[1]);
  var parts = [], pre = /([가-힣·\s]{2,16})\s*([\d,]{4,})(?=\s*[+)]|\s*$)/g, pm0; var inner = /\(([^)]*\+[^)]*)\)/.exec(t.slice(t.search(/퇴\s*직\s*(?:급\s*여|금)/)));
  if (inner) while ((pm0 = pre.exec(inner[1]))) parts.push({ 항목: pm0[1].trim(), 금액: ihNum_(pm0[2]) });
  if (parts.length) { r.구성 = parts; var ps = parts.reduce(function (s, p) { return s + (p.금액 || 0); }, 0); r.검산 = r.퇴직급여 && ps === r.퇴직급여 ? '구성 합 = 퇴직급여' : '구성 합 ≠ 퇴직급여'; }
  r.사망퇴직 = /사\s*망\s*퇴\s*직|퇴\s*직\s*\(\s*사\s*망\s*\)|사\s*망\s*으\s*로/.test(t);
  m = /(?:퇴\s*직|사\s*망)\s*(?:\(\s*사\s*망\s*\)\s*)?[:：]?\s*((?:19|20)\d{2}-\d{2}-\d{2})/.exec(t); if (m) r.퇴직일 = m[1];
  m = /지\s*급\s*일\s*(?:\/\s*수\s*령\s*인)?\s*[:：]?\s*\n?\s*((?:19|20)\d{2}-\d{2}-\d{2})(?:\s*\/\s*([^\n]{2,30}))?/.exec(t); if (m) { r.지급일 = m[1]; if (m[2]) r.수령인 = m[2].trim(); }
  if (/퇴\s*직\s*소\s*득\s*세\s*[:：]?\s*\n?\s*(?:해\s*당\s*없\s*음|비\s*과\s*세|0\s*원)/.test(t)) r.퇴직소득세없음 = true;
  if (!r.퇴직급여) r.경고.push('퇴직급여 금액을 읽지 못함 — 원문 확인');
  r.경고.push('간주상속재산(상증법 §10): 피상속인의 사망으로 지급되는 퇴직금·퇴직수당·공로금은 상속재산 — 유족연금 등 §10 단서(국민연금법·공무원연금법 등에 따른 유족급여)는 제외');
  return r;
}

function ihToMarkdown_(type, r) {
  var won = function (n) { return n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/\|/g, '/').replace(/\n/g, ' '); };
  var kv = function (rows) { return docKvTable_(rows, esc); };
  var per = function (p) { return p ? (p.이름 || (p.생년6 ? '생년 ' + p.생년6 : '')) : ''; };
  var out = [];
  if (type === 'inhquery') {
    out.push('### 상속인 조회결과' + (r.기관 ? ' · ' + r.기관 : ''));
    out.push(kv([['조회대상 생년', r.대상생년6], ['접수일', r.접수일], ['접수번호', r.접수번호], ['총 건수', r.총건수 != null ? r.총건수 + '건' : '']]));
    if (r.행.length) {
      out.push('\n| 기관 | 종류 | 금액 | 비고 |\n|---|---|---|---|');
      r.행.forEach(function (x) { out.push('| ' + [x.기관, x.종류 + (x.채무 ? '(채무)' : ''), x.금액확인필요 ? '⚠미확정' : won(x.금액), x.종류 === '보험' ? (x.계약관계 + ' ' + (x.시작일 || '') + '~' + (x.종료일 || '')) : (x.상환일 ? '상환일 ' + x.상환일 : x.점포 || '')].map(esc).join(' | ') + ' |'); });
      if (r.자산합계 != null) out.push('\n자산 쪽 금액 합계: **' + won(r.자산합계) + '**');
      if (r.채무합계 != null) out.push('채무 쪽 금액 합계: **' + won(r.채무합계) + '**');
    }
    if (r.없음.length) out.push('\n조회 내역 없음 표시: ' + r.없음.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', '));
  } else if (type === 'death') {
    out.push('### ' + r.종류 + (r.상속개시일 ? ' · 상속개시일 ' + r.상속개시일 : ''));
    out.push(kv([['사망일', r.사망일 ? r.사망일 + (r.사망시각 ? ' ' + r.사망시각 : '') + (r.사망일확인필요 ? ' ⚠' : '') : ''], ['시각 비고', r.사망시각비고], ['사망장소', r.사망장소], ['장소 구분', r.사망장소구분], ['사망의 종류', r.사망의종류], ['생년월일', r.생년월일], ['사망신고일', r.신고일], ['등록부 폐쇄일', r.폐쇄일], ['의료기관', r.의료기관], ['본적', r.본적], ['발행일', r.발행일]]));
    if (r.가족관계 && r.가족관계.가족 && r.가족관계.가족.length && typeof docToMarkdown_ === 'function') out.push('\n**같은 파일의 가족관계증명서**\n\n' + docToMarkdown_('family', r.가족관계));
  } else if (type === 'insurance') {
    out.push('### ' + r.종류 + (r.상품 ? ' · ' + r.상품 : ''));
    out.push(kv([['증권번호', r.증권번호], ['보증내용', r.보증내용], ['계약자', per(r.계약자)], ['피보험자', per(r.피보험자)], ['수익자', per(r.수익자)], ['계약일', r.계약일], ['만기일', r.만기일], ['계약상태', r.계약상태], ['보험료', won(r.보험료)], ['총납입액', won(r.총납입액)], ['보험가입금액', won(r.보험가입금액)], ['지급사유', r.지급사유], ['지급일', r.지급일], ['지급액', r.지급액 ? won(r.지급액) + (r.지급액확인필요 ? ' ⚠확인필요' : '') : ''], ['보증 세목', r.세목], ['보증 세액', won(r.보증세액)]]));
  } else if (type === 'retirepay') { // [2026.10.23 ㄷ4]
    out.push('### ' + r.종류 + (r.회사 ? ' · ' + r.회사 : ''));
    out.push(kv([['근로자(피상속인)', r.근로자], ['퇴직급여', won(r.퇴직급여)], ['구성', (r.구성 || []).map(function (p) { return p.항목 + ' ' + won(p.금액); }).join(' + ')], ['검산', r.검산], ['사망퇴직', r.사망퇴직 ? '예' : ''], ['퇴직(사망)일', r.퇴직일], ['지급일', r.지급일], ['수령인', r.수령인], ['퇴직소득세', r.퇴직소득세없음 ? '해당 없음(사망퇴직)' : '']]));
  } else if (type === 'carreg') {
    out.push('### ' + r.종류);
    out.push(kv([['등록번호', r.등록번호], ['차종', r.차종], ['차명', r.차명], ['모델연도', r.모델연도], ['차대번호', r.차대번호], ['최초등록일', r.최초등록일], ['용도', r.용도], ['출고가격(부가세 제외)', won(r.출고가격)], ['소유자 생년', r.소유자생년6], ['저당권', r.저당권]]));
  } else if (type === 'debtcert') {
    out.push('### ' + r.종류 + (r.기관 ? ' · ' + r.기관 : ''));
    out.push(kv([['기준일', r.기준일], ['발행일', r.발행일], ['채무자', r.채무자], ['채무자 생년', r.채무자생년6], ['총 대출잔액', won(r.총잔액)], ['검산', r.검산]]));
    if (r.행.length) {
      out.push('\n| 계좌 | 과목 | 대출일 | 대출금액 | 잔액 | 상환기일 | 담보 |\n|---|---|---|---|---|---|---|');
      r.행.forEach(function (x) { out.push('| ' + [x.계좌, x.과목, x.대출일, won(x.대출금액 || x.한도), won(x.잔액) + (x.행확인필요 ? ' ⚠' : ''), x.상환기일, x.담보].map(esc).join(' | ') + ' |'); });
      out.push('\n잔액 합계: **' + won(r.잔액합계) + '**');
    }
  }
  if (r.참고 && r.참고.length) out.push('\n참고: ' + r.참고.join(' / '));
  if (r.경고 && r.경고.length) out.push('\n⚠ ' + r.경고.join(' / '));
  return out.join('\n');
}
