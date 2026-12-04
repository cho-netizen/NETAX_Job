// 세무조정계산서 속 종합소득세 신고서 칸 읽기·성실신고/간이 기준 근접(gs-backend/BookkeepDocs.js) — node tools/bkdoc-inc-check.js
// 글자는 위하고 출력 세무조정계산서의 글자 모양만 본뜬 가짜 숫자(실제 거래처 자료 아님)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BookkeepDocs.js'), 'utf8'), ctx);
let ok = 0, bad = 0;
function eq(n, a, b) { if (a === b) ok++; else { bad++; console.log('✗', n, '받음', a, '기대', b); } }
const txt = [
  '세무조정계산서', '自 2025 年 1 月 1 日 至 2025 年 12 月 31 日', '종소세신고서',
  '세 액 의 계 산', '종 합 소 득 금 액 61,000,000', '소 득 공 제 3,000,000', '과 세 표 준 (-) 58,000,000',
  '세 율 24%', '산 출 세 액 8,640,000', '세 액 감 면 0', '세 액 공 제 70,000',
  '결 정 세 액 종 합 과 세 (--) 8,570,000 분 리 과 세 합 계 (+) 8,570,000',
  '가 산 세 0', '합 계 (++) 8,570,000', '기 납 부 세 액 9,000,000', '납 부 ( 환 급 ) 할 총 세 액 (-) △430,000',
  '신 고 기 한 내 납 부 할 세 액 (-) 0',
  '총수입금액 조정명세서', '조 정 후 총 수 입 금 액 (⑫+⑬-⑭=④) 640,000,000',
  '부가가치세 과세표준 ⑩ 계 (⑧+⑨) 92,000,000'
].join('\n');
const p = ctx.bkdoc_parse_(txt, '갑_2025_세무조정계산서.pdf'), d = p.detail || {};
eq('종류', p.kind, '세무조정계산서'); eq('세목', p.tax, '종합소득세'); eq('기간', p.period, '2025-01-01~2025-12-31');
eq('종합소득금액', d.종합소득금액, 61000000); eq('과세표준', d.과세표준, 58000000); eq('산출세액', d.산출세액, 8640000);
eq('결정세액(합계)', d.결정세액, 8570000); eq('기납부세액', d.기납부세액, 9000000); eq('환급(△)', d.납부할총세액, -430000);
eq('기한내', d.신고기한내납부할세액, 0); eq('조정후 총수입', d.조정후총수입금액, 640000000); eq('부가세 과세표준', d.부가세과세표준, 92000000);
eq('세액 = 총세액', p.amount, -430000);
// 성실신고 — 6.4억: 3호(5억) 이상, 2호(7.5억)의 80%(6억) 넘음
let f = ctx.bkdoc_scaleFlags_({ name: '갑', period: '2025' }, d, { vatType: '일반' });
eq('성실 한 줄', f.length, 1); eq('3호 이상', /3호.*5억원 이상/.test(f[0]), true); eq('2호 근접', /2호.*7억5천만원의 80% 넘음/.test(f[0]), true);
// 간이 — 9,200만 × 1.1 = 1억120만 → 1억4백만원의 80% 넘음(근접)
f = ctx.bkdoc_scaleFlags_({ name: '갑', period: '2025' }, d, { vatType: '간이' });
eq('간이 근접', f.some(s => /간이 기준 1억4백만원.*80% 넘음/.test(s)), true);
f = ctx.bkdoc_scaleFlags_({ name: '을', period: '2025' }, { 조정후총수입금액: 300000000, 부가세과세표준: 96000000 }, { vatType: '간이' });
eq('간이 이상', f.length === 1 && /이상 — 다음 해 7월/.test(f[0]), true);
f = ctx.bkdoc_scaleFlags_({ name: '병', period: '2025' }, { 조정후총수입금액: 100000000, 부가세과세표준: 50000000 }, { vatType: '간이' });
eq('먼 곳 없음', f.length, 0);
eq('신고서 없는 글', ctx.bkdoc_incDetail_('아무 글'), null);
// 법인세 세무조정계산서는 상세 칸 없음(견본 글자 없음 — 예전대로)
eq('법인 상세 없음', ctx.bkdoc_parse_('세무조정계산서 법인세 과세표준', 'x.pdf').detail, undefined);
console.log(bad ? '실패 ' + bad + ' / 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
