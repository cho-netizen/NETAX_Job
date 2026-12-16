// [2026.12.16] 양도코리아 맞대기에서 남았던 [확인 필요] 네 건 — 법령 원문으로 정리한 결론을 엔진 숫자로 확인
//  ① 예정신고 무신고 뒤 확정신고기한까지 기한후신고 → 무신고가산세 50% 감면(국세기본법 §48②3호라목 「제2호에도 불구하고」)
//  ② 납부지연 1일분 — 2026.7.1. 이후 납부는 「납부일의 전날까지」(§47의4①1호, 법률 제21212호 부칙 제1조 단서)
//  ③ 1990.8.30. 전 취득 토지 기준시가 100% 상한은 「1990.8.30. 직전 시가표준액 = 취득일 직전 시가표준액」일 때만(시행규칙 §80⑥ 단서)
//  ④ 주식등 의제취득일 1986.1.1.(시행령 §162⑥3호·⑦3호)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'gs-backend');
const hd = fs.readFileSync(path.join(root, 'HolidayDates.js'), 'utf8'); const NX_HOLIDAY_DATES_ = new Function(hd + '; return NX_HOLIDAY_DATES_;')();
const src = fs.readFileSync(path.join(root, 'manage/taxcalc-engine.html'), 'utf8').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, '');
const W = { NX_HOLIDAY_DATES_ }; new Function('window', src)(W);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
// ③ 상한
const a = W.calculatePre1990AcquisitionStandardPriceJS(10000, 300, 200, 300); // 직전=취득(300) → 분모 min(250,200)=200 → 비율 1.5 → 상한 10000
ok(a.취득당시기준시가 === 10000, '③ 직전 시가표준액 = 취득 시가표준액이면 100% 상한(' + a.취득당시기준시가 + ')');
const b = W.calculatePre1990AcquisitionStandardPriceJS(10000, 300, 200, 150); // 직전≠취득 → 분모 min((200+150)/2,200)=175 → 10000×300/175 = 17142.857 → 버림 17142
ok(b.취득당시기준시가 === 17142, '③ 다르면 100%를 넘어도 그대로(' + b.취득당시기준시가 + ', 손셈 17142)');
const c = W.calculatePre1990AcquisitionStandardPriceJS(10000, 100, 200, 150); // 10000×100/175 = 5714.28 → 5714
ok(c.취득당시기준시가 === 5714, '③ 100% 밑이면 그대로(' + c.취득당시기준시가 + ')');
// ④ 주식 의제취득일
const s1 = W.calculateStockTransferTaxJS({ assetCategory: 'domestic_stock', transferPrice: 300000000, acquisitionPrice: 100000000, transferDate: '2026-06-15', acquisitionDate: '1980-05-01', isDaejuju: true });
ok(s1 && !s1.error && /1986\.1\.1/.test(s1.의제취득일 || ''), '④ 1985.12.31. 전 취득 주식 → 의제취득일 알림');
const s2 = W.calculateStockTransferTaxJS({ assetCategory: 'domestic_stock', transferPrice: 300000000, acquisitionPrice: 100000000, transferDate: '2026-06-15', acquisitionDate: '1990-05-01', isDaejuju: true });
ok(s2 && !s2.error && !s2.의제취득일, '④ 1986년 뒤 취득은 알림 없음');
const s3 = W.calculateStockTransferTaxJS({ assetCategory: 'domestic_stock', transferPrice: 300000000, acquisitionPrice: 100000000, transferDate: '1986-06-15', acquisitionDate: '1985-11-01', isDaejuju: true });
const s4 = W.calculateStockTransferTaxJS({ assetCategory: 'domestic_stock', transferPrice: 300000000, acquisitionPrice: 100000000, transferDate: '1986-06-15', acquisitionDate: '1985-11-01', isDaejuju: true, holdingMonths: 7 });
const strip_ = (o) => JSON.stringify(Object.assign({}, o, { 의제취득일: undefined }));
ok(s3 && s4 && !s3.error && strip_(s3) === strip_(s4) && /1986\.1\.1/.test(s3.의제취득일 || ''), '④ 보유기간을 안 넣으면 의제취득일(1986.1.1.)부터 셈 — 7개월 넣은 결과와 같음');
const s5 = W.calculateStockTransferTaxJS({ assetCategory: 'domestic_stock', transferPrice: 300000000, acquisitionPrice: 100000000, transferDate: '1986-06-15', acquisitionDate: '1985-11-01', isDaejuju: true, holdingMonths: 13 });
ok(strip_(s5) !== strip_(s4), '④ (시험 자체 점검) 보유기간이 다르면 결과가 달라지는 경우');
// ① 감면율 ② 일수 — 엔진 양도 계산(양도코리아 가상 사건과 같은 거래: 2026-06-15 양도 → 예정신고기한 2026-08-31, 12-11 기한후신고·납부)
const t = { transferDate: '2026-06-15', acquisitionDate: '2019-03-20', transferPrice: 600000000, acquisitionPrice: 400000000, necessaryExpenses: 5000000, assetType: 'house', filingStatus: 'unreported', filingDate: '2026-12-11', paidDate: '2026-12-11' };
const r = W.calculateTransferTaxSingleJS(t);
if (r && !r.error) {
  const g = r.무신고가산세, cut = r.신고가산세_감면;
  ok(cut && cut.감면율 === 0.5 && /3호라목/.test(cut.적용조문 || ''), '① 예정신고 무신고 뒤 확정신고기한까지 기한후신고 → 50%(§48②3호라목): ' + JSON.stringify(cut).slice(0, 160));
  const rows = r.납부지연가산세_몫별 || [];
  ok(rows.length && rows.every(x => x.일수 === 101), '② 09-01~12-10 = 101일(납부일 전날까지): ' + rows.map(x => x.기산일 + ' ' + x.일수 + '일').join(', '));
} else { fail++; console.log('✗ 양도 계산 오류', r && r.error); }
console.log((fail ? '✗' : '✓') + ' 확인 필요 네 건 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
