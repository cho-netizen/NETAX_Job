// 낸 신고서에서 기본공제 읽기 — 2027.1.1. 이후 장기거주주택은 연 2,500만원(소득세법 §103①단서, 법률 제22151호 부칙 §13) — node tools/filed-bd103-check.js
// 가짜 신고서 글만 씁니다. 맞는 값은 조문 산식으로 손셈한 숫자입니다(8,000만 − 2,500만 = 5,500만 × 24% − 576만 = 744만).
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend');
const ctx = { console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(G, 'DocRead.js'), 'utf8'), ctx);
// 칸 이름표·세율표는 Code.js(다른 파일)에 있다 — 이름이 DOC_FR_인 것만 떠 온다
const code = fs.readFileSync(path.join(G, 'Code.js'), 'utf8').replace(/\r\n/g, '\n');
(code.match(/^(?:var|const|let) DOC_FR_\w+ = [\s\S]*?;[^\n]*(?=\n(?:var|const|let|function|\/\/|\n))/gm) || []).forEach((x) => vm.runInContext(x.replace(/^(?:const|let)/, 'var'), ctx));
const ak = fs.readFileSync(path.join(G, 'AnswerKey.js'), 'utf8').replace(/\r\n/g, '\n');
const i0 = ak.indexOf('function akTransferInputs_('); vm.runInContext(ak.slice(i0, ak.indexOf('\n}\n', i0) + 3), ctx);
let pass = 0, fail = 0;
const eq = (n, got, want) => { if (got === want) pass++; else { fail++; console.log('✗ ' + n + ' — 나온 값 ' + got + ' · 맞는 값 ' + want); } };
const w = (v) => Number(v).toLocaleString('en-US');
const form = (o) => ['양도소득 과세표준 예정신고 및 납부계산서', '양도일자 ' + o.d, '양도가액 ' + w(o.tp), '취득가액 ' + w(o.ap), '양도차익 ' + w(o.g), '장기보유특별공제 ' + w(o.g - o.inc),
  (o.noLabel ? '' : '양도소득금액 ') + w(o.inc), '양도소득기본공제 ' + w(o.bd), '과세표준 ' + w(o.b), '세율 ' + o.r + '%', '산출세액 ' + w(o.tax)].join('\n');
const read = (o) => (ctx.docParseFiledReturn_(form(o)) || { 칸: {} }).칸;
const A = { d: '2027-03-15', tp: 2000000000, ap: 1600000000, g: 400000000, inc: 80000000, bd: 25000000, b: 55000000, r: 24, tax: 7440000 };
let c = read(A); eq('2027년 장기거주주택 과세표준', c.과세표준, 55000000); eq('2027년 장기거주주택 기본공제', c.기본공제, 25000000); eq('2027년 장기거주주택 소득금액', c.양도소득금액, 80000000);
c = read(Object.assign({}, A, { noLabel: true })); eq('소득금액 이름을 못 읽어도 기본공제', c.기본공제, 25000000);
c = read(Object.assign({}, A, { bd: 2500000, b: 77500000, tax: 12840000 })); eq('2027년 보통 주택은 250만', c.기본공제, 2500000); eq('2027년 보통 주택 소득금액', c.양도소득금액, 80000000);
c = read(Object.assign({}, A, { d: '2026-03-15', bd: 2500000, b: 77500000, tax: 12840000 })); eq('2026년은 250만 그대로', c.기본공제, 2500000);
c = read(Object.assign({}, A, { d: '2026-03-15' })); eq('2026년 서류에는 2,500만을 쓰지 않음', c.기본공제, undefined);
// 정답지 쪽 — 숫자 묶음에서 양도가액·취득가액 찾기
const nums = [2000000000, 1600000000, 400000000, 320000000, 80000000, 25000000, 55000000, 7440000];
let r = ctx.akTransferInputs_(nums, 55000000); eq('정답지 양도가액', r.답_양도가액, 2000000000); eq('정답지 취득가액', r.답_취득가액, 1600000000);
r = ctx.akTransferInputs_([2000000000, 1600000000, 400000000, 320000000, 80000000, 2500000, 77500000], 77500000); eq('정답지 250만 그대로', r.답_양도가액, 2000000000);
r = ctx.akTransferInputs_([80000000, 25000000, 55000000], 55000000); eq('소득금액 − 공제를 양도가액 − 취득가액으로 짝짓지 않음', r.답_취득가액, undefined);
console.log((fail ? '✗ 실패 ' + fail + ' · ' : '') + '통과 ' + pass); process.exit(fail ? 1 : 0);
