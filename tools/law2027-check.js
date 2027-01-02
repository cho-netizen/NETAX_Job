// 2026-12-22 공포 세법 개정(2027·2028 시행분) 시행일 갈래 시험 — node tools/law2027-check.js
// 가짜 자료만 씁니다. 시행일 전 분의 기대값은 고치기 전 엔진이 내던 숫자 그대로입니다.
// 근거: 상증법 제22150호 §52의2③·§18의2·§72의2 / 부가가치세법 제22149호 §46①3호 / 법인세법 제22148호 §27의2③·§55의2①3호
//       종합부동산세법 제22153호 / 조세특례제한법 제22152호 §30의6·§30의7 와 각 부칙 적용례.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) pass++; else { fail++; console.log('✗ ' + name + '\n   나온 값 ' + g + '\n   맞는 값 ' + w); } };

const NX_HOLIDAY_DATES_ = new Function(rd('gs-backend/HolidayDates.js') + '; return NX_HOLIDAY_DATES_;')();
const W = { NX_HOLIDAY_DATES_ };
new Function('window', rd('gs-backend/manage/taxcalc-engine.html').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, ''))(W);
const fin = vm.createContext({ console });
['BizVat', 'BizCorp', 'BizAdj', 'BizJong'].forEach(f => vm.runInContext(rd('gs-fin/' + f + '.js'), fin));
const J = vm.createContext({ console, getUiCalcEngine_: () => W });
['FamilyMap', 'JudgeMore'].forEach(f => vm.runInContext(rd('gs-backend/' + f + '.js'), J));
const uk = 1e8;

// ── 1. 장애인 신탁 한도(상증법 §52의2③, 부칙 §7) — 쌓인 2억이 먼저 있고 이번에 12억
[['', 3], ['2026-12-31', 3], ['2027-01-01', 8]].forEach(([d, ok]) =>
  eq('장애인신탁 ' + (d || '날짜 없음'), W.calculateDisabledPersonTrustExclusionJS({ meetsRequirements: true, amount: 12 * uk, giftDate: d, priorCumulativeAmount: 2 * uk }).과세가액불산입액, ok * uk));
eq('장애인신탁 한도 안', W.calculateDisabledPersonTrustExclusionJS({ meetsRequirements: true, amount: 4 * uk, giftDate: '2027-01-01', priorCumulativeAmount: 2 * uk }).과세가액산입액, 0);
[['2026-12-31', 8.5], ['2027-01-01', 3.5]].forEach(([d, v]) =>
  eq('증여세 안 장애인신탁 ' + d, W.calculateGiftTaxJS({ giftAmount: 12 * uk, giftValue: 12 * uk, giftDate: d, relation: '직계존속', disabledTrustAmount: 12 * uk, disabledTrustPriorCumulative: 2 * uk }).과세표준, v * uk));

// ── 2. 신용카드 발행세액공제(부가가치세법 §46①3호) — 일반 10억·간이 5천만
[[2026, 1e7, 650000], [2027, 1e7, 650000], [2028, 5e6, 500000]].forEach(([y, a, b]) => {
  eq('카드공제 일반 ' + y, fin.bizVatCalc({ 기간: { 구분: '확정', 연: y, 기: 1 }, 사업자: { 개인: true, 카드업종: true, 직전공급가액: 5 * uk }, 매출: { 과세세금계산서: 20 * uk }, 경감: { 카드발행금액: 10 * uk } }).칸['(20)'].세액, a);
  eq('카드공제 간이 ' + y, fin.bizVatCalc({ 갈래: '간이', 기간: { 연: y }, 업종: [{ 갈래: '소매', 공급대가: 9e7 }], 공제: { 카드매출: 5e7 } }).칸['(22)'].세액, b);
});

// ── 3. 업무용승용차 감가상각비 한도(법인세법 §27의2③·부칙 §7)·비사업용 토지(§55의2①3호·부칙 §8)
[['', false, false, 800], ['', false, true, 400], ['2026-12-31', true, false, 800], ['2026-12-31', false, true, 400], ['2027-01-01', true, false, 1000], ['2027-01-01', false, false, 700], ['2027-01-01', true, true, 400]].forEach(([d, e, s, cap]) =>
  eq('승용차 한도 ' + [d || '날짜 없음', e ? '전기·수소' : '그 밖', s ? '임대주업' : ''].join(' '), fin.bizAdjCalc({ 승용차: { 부동산임대주업: s, 차량: [{ 번호: '가', 감가상각비: 12e6, 취득일: d, 전기수소: e, 운행기록: true, 총주행: 100, 업무주행: 100 }] } }).승용차.차량[0].한도, cap * 1e4));
const land = (a, b, d, m) => fin.bizCorpCalc({ 기간: { 개시일: a, 종료일: b }, 법인: { 중소기업: true }, 소득: { 당기순손익: uk }, 토지등: { 항목: [{ 구분: '비사업용토지', 양도소득: uk, 미등기: m, 양도일: d }] } });
const c140 = r => { const v = r.칸['140']; return v && v.금액 != null ? v.금액 : v; };
[['2026-01-01', '2026-12-31', '2026-06-01', 10], ['2027-01-01', '2027-12-31', '2027-12-31', 10], ['2027-07-01', '2028-06-30', '2027-12-31', 10], ['2027-07-01', '2028-06-30', '2028-01-01', 20], ['2028-01-01', '2028-12-31', '', 20], ['2027-07-01', '2028-06-30', '', 10]].forEach(([a, b, d, p]) => {
  eq('비사업용토지 ' + a + ' 양도 ' + (d || '없음'), c140(land(a, b, d, false)), p * 1e6);
  eq('비사업용토지 미등기 ' + a + ' 양도 ' + (d || '없음'), c140(land(a, b, d, true)), 40e6);
});
eq('걸친 사업연도에 양도일이 없으면 경고', (land('2027-07-01', '2028-06-30', '', false).경고 || []).some(x => /양도일이 없어/.test(x)), true);

// ── 4. 종합부동산세(제22153호) — 귀속연도 갈래
const jong = (y, o) => fin.bizJongCalc(Object.assign({ 연도: y, 납세자: '개인' }, o)).구분.주택.결정세액;
const one = (g, n) => ({ 일세대일주택: true, 나이: 70, 보유연수: 15, 거주: g, 거주연수: n, 주택: [{ 공시가격: 30 * uk, 재산세부과액: 5e6 }] });
eq('종부 1세대1주택 2026', jong(2026, one('거주', 15)), 1272453);
eq('종부 1세대1주택 2026 거주 칸은 안 봄', jong(2026, one('비거주', 0)), 1272453);
eq('종부 1세대1주택 2027 거주', jong(2027, one('거주', 15)), 1649359);
eq('종부 1세대1주택 2027 비거주', jong(2027, one('비거주', 0)), 3472925);
eq('종부 1세대1주택 2028 거주', jong(2028, one('거주', 15)), 2246793);
eq('종부 1세대1주택 2028 비거주', jong(2028, one('비거주', 0)), 6133586);
// [2027-01-02] §7① 납세의무 기준금액 — 1세대 1주택 14억원·그 밖의 개인 9억원 이하면 0원(공제금액이 더 적어도), 1원이라도 넘으면 과세
{ const d = (y, p, x) => { const r = vm.runInContext('bjMain_', fin)(Object.assign({ 연도: y, 납세자: '개인', 주택공정비율: 100, 주택: [{ 공시가격: p }] }, x || {})); return r.ok ? r.합계.결정세액 : r.error; };
  eq('종부 §7① 비거주 1주택 14억', d(2027, 14e8, { 일세대일주택: true, 거주: '비거주' }), 0);
  eq('종부 §7① 그 밖 9억', d(2027, 9e8), 0);
  eq('종부 §7① 비거주 1주택 14억 넘음', d(2027, 15e8, { 일세대일주택: true, 거주: '비거주' }) > 0, true);
  eq('종부 §7① 그 밖 9억 넘음', d(2027, 10e8) > 0, true);
  eq('종부 §7① 2026년엔 기준 없음(13억 1주택 과세)', d(2026, 13e8, { 일세대일주택: true }) > 0, true);
  eq('종부 §7① 법인은 0원 기준', d(2027, 5e8, { 납세자: '법인단일' }) > 0, true); }

// ── 5. 가업상속공제(상증법 §18의2, 부칙 §2②·§17) — 상속개시 2027.7.1. 앞뒤, 경영 연수 갈래
const inh = (d, y) => W.calculateInheritanceTaxJS({ dateOfDeath: d, taxableEstateAmount: 1900 * uk, totalAssetValue: 2000 * uk, businessInheritanceIndividualNetAssetValue: 1500 * uk, businessOwnershipYears: y, childrenCount: 1 }).가업상속공제;
[[9, 0, 0], [10, 300, 0], [19, 300, 0], [20, 400, 400], [29, 400, 580], [30, 600, 600], [49, 600, 980], [50, 600, 1000]].forEach(([y, old, nw]) => {
  eq('가업상속공제 2027-06-30 ' + y + '년', inh('2027-06-30', y), old * uk);
  eq('가업상속공제 2027-07-01 ' + y + '년', inh('2027-07-01', y), nw * uk);
});
const claw = (d, v, y) => { const r = W.calculateSuccessionDeductionClawbackJS({ violationCode: '02', inheritanceDate: d, violationDate: v, deductionAmount: 100 * uk, original: { dateOfDeath: d, taxableEstateAmount: 200 * uk, businessOwnershipYears: y } }); return r.error ? '기간 지남' : r.추징율; };
[['2027-06-30', '2032-06-29', 25, 1], ['2027-06-30', '2032-07-01', 25, '기간 지남'], ['2027-07-01', '2042-06-30', 25, 1], ['2027-07-01', '2042-07-02', 25, '기간 지남'], ['2027-07-01', '2037-06-30', 35, 1], ['2027-07-01', '2037-07-02', 35, '기간 지남']].forEach(([d, v, y, w]) =>
  eq('가업상속 추징 ' + d + ' → ' + v + ' 경영 ' + y + '년', claw(d, v, y), w));

// 가업승계 증여특례(조특법 §30의6, 부칙 §1 1호·§49) — 1,200억
const succ = (d, y) => { const r = W.calculateSpecialRateGiftTaxJS({ specialType: 'business_succession', giftDate: d, businessOwnershipYearsOfParent: y, giftValue: 1200 * uk, giftAmount: 1200 * uk }); return r.error ? '안 됨' : r.산출세액; };
[[9, '안 됨', '안 됨'], [19, 46 * uk, '안 됨'], [20, 66 * uk, 66 * uk], [29, 66 * uk, 102 * uk], [30, 106 * uk, 106 * uk], [49, 106 * uk, 182 * uk], [50, 106 * uk, 186 * uk]].forEach(([y, old, nw]) => {
  eq('가업승계 증여 2027-06-30 ' + y + '년', succ('2027-06-30', y), old);
  eq('가업승계 증여 2027-07-01 ' + y + '년', succ('2027-07-01', y), nw);
});
// 납부유예 추징(상증법 §72의2③) — 유예 10억, 지분 50% → 40%
const dfr = (d, o, y) => W.calculateBusinessSuccessionDeferralClawbackJS({ provision: 'inheritance', deferredTaxAmount: 10 * uk, triggerEvent: 'equity_decreased', yearsSinceBase: y, equityRatioAtBase: 0.5, currentEquityRatio: 0.4, baseDate: d, businessOwnershipYears: o }).추징세액;
[['', 25, 6, 2], ['2027-06-30', 25, 6, 2], ['2027-07-01', 25, 6, 10], ['2027-07-01', 25, 15, 10], ['2027-07-01', 25, 16, 2], ['2027-07-01', 35, 11, 2]].forEach(([d, o, y, w]) =>
  eq('납부유예 추징 ' + (d || '날짜 없음') + ' 경영 ' + o + '년 ' + y + '년째', dfr(d, o, y), w * uk));

// 판정 묶음
const fam = (d, s, ok) => J.judgeFamilyBiz_({ 상속개시일: d, 기업규모: '중소', 경영시작일: s, 지분율: 80, 상장: '아니오', 지분10년보유: '예', 대표재직: { 절반이상: '예' }, 상속인생년월일: '1985-01-01', 상속인종사년수: 10, 임원취임: '예', 업종해당: '예', 소비성서비스업: '아니오', 가업상속재산가액: 2000 * uk, 심사위원회인정: ok }).공제한도;
eq('가업상속 판정 2027-06-30 1990년 시작', fam('2027-06-30', '1990-01-01', '예'), 600 * uk);
eq('가업상속 판정 2027-07-01 1998년 시작', fam('2027-07-01', '1998-01-01', '예'), 580 * uk);
eq('가업상속 판정 2027-07-01 꼭 20년', fam('2027-07-01', '2007-07-01', '예'), 400 * uk);
eq('가업상속 판정 2027-07-01 꼭 50년', fam('2027-07-01', '1977-07-01', '예'), 1000 * uk);
const gb = d => J.judgeBizSuccessionGift_({ 증여일: d, 수증자나이: 35, 증여자나이: 65, 수증자거주자: '예', 증여자관계: '아버지', 기업규모: '중소', 계속경영연수: 25, 증여자지분율: 80, 지분보유연수: 25, 대표재직연수: 25, 영위연수: 25, 최대주주등에게서: '아니오', 주식가액: 2000 * uk, 총자산: 100 * uk, 사업무관자산: 0, 처벌: '아니오', 심사위원회인정: '예' });
eq('가업승계 판정 2027-06-30', [gb('2027-06-30').한도, gb('2027-06-30').사후관리끝], [400 * uk, '2032-06-30']);
eq('가업승계 판정 2027-07-01', [gb('2027-07-01').한도, gb('2027-07-01').사후관리끝], [500 * uk, '2037-07-01']);
const df = (d, t) => { const r = J.judgeDefer_({ 상속개시일: d, 중소기업: '예', 가업상속공제: '아니', 담보: '예', 상속세납부세액: 10 * uk, 가업상속재산가액: 60 * uk, 총상속재산가액: 100 * uk, 기준일: d, 경영연수: 35, 사유: [{ 일: t, 종류: '지분', 감소지분율: 10, 개시지분율: 50 }] }); return (r.징수 && r.징수[0] || r).징수세액; };
{
  const a = df('2027-06-30', '2033-01-01'), b = df('2027-07-01', '2033-01-01'), c = df('2027-07-01', '2038-01-01');
  eq('납부유예 판정: 5년 지난 뒤는 지분 비율만큼', a, 1.2 * uk); eq('납부유예 판정: 새 법 10년 안은 전액', b, 6 * uk); eq('납부유예 판정: 새 법 10년 지남', c, 1.2 * uk);
}

console.log(fail ? '✗ 실패 ' + fail + ' · 통과 ' + pass : '모두 통과 ' + pass);
process.exit(fail ? 1 : 0);
