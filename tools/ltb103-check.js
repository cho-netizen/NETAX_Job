// 장기거주주택 기본공제 2,500만원(소득세법 §103①단서·④, 법률 제22151호 부칙 §13 — 2027.1.1. 이후 양도) 시험 — node tools/ltb103-check.js
// 가짜 자료만 씁니다. 맞는 값은 엔진을 쓰지 않고 조문 산식으로 손셈한 숫자입니다.
const fs = require('fs'), path = require('path');
const W = {}; new Function('window', fs.readFileSync(path.join(__dirname, '..', 'gs-backend/manage/taxcalc-engine.html'), 'utf8').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, ''))(W);
W.__NX_REF_HISTORY_ON = true;
let pass = 0, fail = 0;
const eq = (name, got, want) => { if (got === want) pass++; else { fail++; console.log('✗ ' + name + ' — 나온 값 ' + got + ' · 맞는 값 ' + want); } };
const H = (o) => Object.assign({ assetType: 'house', acquisitionDate: '2014-01-15', transferDate: '2027-01-15', transferPrice: 2e9, acquisitionPrice: 1e9, necessaryExpenses: 0, isOneHouseOneFamily: true, residenceYears: 12 }, o);
const L = (o) => Object.assign({ assetType: 'other', acquisitionDate: '2024-06-01', transferDate: '2027-03-02', transferPrice: 3e8, acquisitionPrice: 2e8, necessaryExpenses: 0 }, o);
const one = (n, o, bd, tax) => { const r = W.calculateTransferTaxSingleJS(H(o)); eq(n + ' 기본공제', r.기본공제, bd); if (tax != null) eq(n + ' 산출세액', r.산출세액, tax); const m = W.calculateTransferTaxMultiJS([H(o)]); eq(n + ' 합산 한 건 기본공제', m.기본공제, bd); if (tax != null) eq(n + ' 합산 한 건 산출세액', m.산출세액_합계, tax); return r; };
// 한 건 — 소득금액 8천만 = 차익 10억 × 8/20 × (1 − 80%)
one('2026.12.31. 양도(시행 전)', { transferDate: '2026-12-31' }, 2500000, 12840000);
one('2027.1.1. 양도(시행일)', { transferDate: '2027-01-01' }, 25000000, 7440000);
one('거주 10년', { residenceYears: 10 }, 25000000, 7440000);
one('거주 9년(장특 76%)', { residenceYears: 9 }, 2500000, 17285000);
one('양도가액 30억', { transferPrice: 3e9 }, 25000000, 61760000);
one('양도가액 30억 넘음', { transferPrice: 3000001000 }, 2500000);
one('특수관계인에게 양도', { ltb103RelatedBuyer: true }, 2500000, 12840000);
one('1세대1주택 아님', { isOneHouseOneFamily: false }, 2500000);
one('부부 공동 1/2', { transferPrice: 1e9, acquisitionPrice: 5e8, wholeHouseTransferPrice: 2e9 }, 25000000, 990000);
one('남과 공동 1/2', { transferPrice: 1e9, acquisitionPrice: 5e8, wholeHouseTransferPrice: 2e9, ltb103NonSpouseCoOwned: true }, 12500000, 2865000);
one('지분은 작아도 주택 전체 30억 넘음', { transferPrice: 1.6e9, acquisitionPrice: 8e8, wholeHouseTransferPrice: 3.2e9 }, 2500000);
eq('비거주자', W.calculateTransferTaxSingleJS(H({ isTransferorResident: false })).기본공제, 2500000);
eq('12억 이하 비과세는 세금 0', W.calculateTransferTaxSingleJS(H({ transferPrice: 1.2e9 })).납부세액, 0);
// 같은 해 여러 건 — 250만원은 먼저 판 자산부터(§103②), 넘는 몫은 장기거주주택 소득에서만
const multi = (n, list, f, bd, tax) => { const r = W.calculateTransferTaxMultiJS(list, f || {}); eq(n + ' 기본공제', r.기본공제, bd); eq(n + ' 산출세액', r.산출세액_합계, tax); };
multi('토지 먼저 + 집', [L({}), H({ transferDate: '2027-06-01' })], null, 25000000, 38960000);
multi('집 소득이 2,250만원보다 작음(800만)', [L({}), H({ transferDate: '2027-06-01', acquisitionPrice: 1.9e9 })], null, 10500000, 18685000);
multi('단기 토지 먼저 + 집', [L({ acquisitionDate: '2025-10-01' }), H({ transferDate: '2027-06-01' })], null, 25000000, 47040000);
// 2회째 예정신고(§107②) — 산출세액_합계는 앞서 신고한 세액을 빼기 전 값. 앞서 판 것이 토지 / 앞서 판 것이 장기거주주택
multi('토지 신고 뒤 집', [H({ transferDate: '2027-06-01' })], { priorFiledIncomeAmount: 1e8, priorFiledBasicDeduction: 2500000, priorFiledTaxAmount: 18685000 }, 22500000, 38960000);
multi('집 신고(2,500만 씀) 뒤 토지', [L({ acquisitionDate: '2024-10-01', transferDate: '2027-08-02' })], { priorFiledIncomeAmount: 8e7, priorFiledBasicDeduction: 25000000, priorFiledTaxAmount: 7440000 }, 0, 38960000);
multi('2026년은 앞 신고 공제가 250만원까지', [L({ acquisitionDate: '2023-12-01', transferDate: '2026-08-02' })], { priorFiledIncomeAmount: 8e7, priorFiledBasicDeduction: 25000000, priorFiledTaxAmount: 12840000 }, 0, W.calculateTransferTaxMultiJS([L({ acquisitionDate: '2023-12-01', transferDate: '2026-08-02' })], { priorFiledIncomeAmount: 8e7, priorFiledBasicDeduction: 2500000, priorFiledTaxAmount: 12840000 }).산출세액_합계);
// 서버가 사건 장부로 계산하는 길(trcEngineInputsBySeller_) — 계약 양수인 관계·공동양도인 지분이 그대로 들어가나
{ const src = fs.readFileSync(path.join(__dirname, '..', 'gs-backend/Code.js'), 'utf8').replace(/\r\n/g, '\n');
  const cut = (n) => { const i = src.indexOf('\nfunction ' + n + '('), j = src.indexOf('\n}\n', i); return src.slice(i, j + 3); };
  const money = /\nvar TRC_MONEY_SCALE_ = [^\n]*/.exec(src)[0];
  const f = new Function('getUiCalcEngine_', 'trcDigits_', money + ['trcEngineInputs_', 'trcShareFrac_', 'trcAllocList_', 'trcEngineInputsBySeller_'].map(cut).join('') + '; return trcEngineInputsBySeller_;')(() => W, (v) => String(v).replace(/[^\d.-]/g, ''));
  const st = (rel, sellers) => ({ transferSellers: sellers || [{}], transferContracts: [{ id: 'c1', date: '2027-01-15', totalPrice: 2e9, buyers: [{ relation: rel }] }], transferAssets: [{ transferContractId: 'c1', assetType: 'house', acquisitionDate: '2014-01-15', acquisitionPrice: 1e9, isOneHouseOneFamily: true, residenceYears: 12 }] });
  const run = (s) => f(s).map((p) => W.calculateTransferTaxMultiJS(p.inputs));
  eq('장부 — 제3자에게 양도', run(st('none'))[0].기본공제, 25000000);
  eq('장부 — 형제에게 양도', run(st('sibling'))[0].기본공제, 2500000);
  const two = run(st('none', [{ share: '1/2' }, { share: '1/2' }])); eq('장부 — 부부 공동 두 사람 산출세액', two.map((r) => r.산출세액_합계).join(), '990000,990000');
}
console.log((fail ? '✗ 실패 ' + fail + ' · ' : '') + '통과 ' + pass); process.exit(fail ? 1 : 0);
