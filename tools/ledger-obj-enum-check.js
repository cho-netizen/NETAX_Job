// ============================================================
// [2026-12-06 셀프혁신] 물건 목록 고르기 칸 덧말 — 「주거(전세임대)」·「양도(2027.3 매도계획)」가 거절되지 않고
//  값만 남고 덧말은 메모·근거로 가는지(돈 0원·서버 호출 0). CaseLedger.js 원본 함수를 그대로 떼어 와 가짜 장부로 부른다.
// 실행: node tools/ledger-obj-enum-check.js [CaseLedger.js 경로 — 비우면 이 저장소 판]
// ============================================================
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const file = process.argv[2] || path.join(ROOT, 'gs-backend', 'CaseLedger.js');
const cl = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const DECL = /^(?:function\s+([\w$]+)|(?:var|const|let)\s+([\w$]+)\s*=)/;
const chunk = (src, name) => { const L = src.split('\n'); const i = L.findIndex((l) => { const m = DECL.exec(l); return m && (m[1] || m[2]) === name; }); if (i < 0) return null; let j = i + 1; while (j < L.length && !DECL.test(L[j]) && !/^\/\//.test(L[j])) j++; return L.slice(i, j).join('\n'); };
const M = vm.createContext({ console }); M.globalThis = M;
['LEDGER_OBJ_FIELDS_', 'LEDGER_OBJ_ENUM_', 'LEDGER_OBJ_KIND_RE_', 'LEDGER_RANK_', 'ledgerObjKind_', 'ledgerObjEnumTrim_', 'ledgerObjSet_'].forEach((n) => { const c = chunk(cl, n); if (c) vm.runInContext(c, M); });
const L = { obj: { list: [], seq: 0 }, log: [] };
Object.assign(M, {
  caseProcNow_: () => '2026-12-06 02:00', ledgerMutate_: (id, f) => f(L), ledgerLogTo_: (X, x) => X.log.push(x),
  ledgerObjAddrKey_: (f) => [f.소재지 || '', f.동 || '', f.호 || ''].join('|'), ledgerObjHouseGuess_: () => ({ v: '모름', why: '규칙' }),
  ledgerObjOut_: (r) => Object.assign({ id: r.id }, r.f), ledgerObjState_: () => '추정'
});
if (typeof M.LEDGER_RANK_ === 'undefined') M.LEDGER_RANK_ = { 규칙: 1, 넥스: 2, 세무사님: 3 };
const set = (input) => vm.runInContext('ledgerObjSet_', M)({ id: 'V-시험' }, input, '넥스');
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };

let r = set({ f: { 종류: '주택', 쓰임: '주거(전세임대)', 소재지: '가상시 가상구 1', 쓸곳: '양도(2027.3 매도계획)', 메모: '시험 줄' }, why: '시험 행2' });
ok(r.ok, '「주거(전세임대)」·「양도(2027.3 매도계획)」 받음 — ' + (r.error || r.message));
const row = L.obj.list[0] || { f: {} };
ok(row.f.쓰임 === '주거' && row.f.쓸곳 === '양도', '값만 남음: 쓰임 ' + row.f.쓰임 + ' · 쓸곳 ' + row.f.쓸곳);
ok(/쓰임: 전세임대/.test(row.f.메모 || '') && /쓸곳: 2027\.3 매도계획/.test(row.f.메모 || ''), '덧말은 메모로: ' + row.f.메모);
ok(/다듬음/.test(JSON.stringify(r)), '넥스에게 덧말을 뗐다고 알림');

r = set({ f: { 종류: '주택', 쓰임: '주거 (월세임대)', 소재지: '가상시 가상구 2' }, why: '시험 행3' });
const row2 = L.obj.list[1] || { f: {}, srcs: [] };
ok(r.ok && row2.f.쓰임 === '주거' && row2.f.메모 === undefined, '메모 칸을 안 넘기면 메모를 새로 쓰지 않음(있는 메모 덮지 않게)');
ok(JSON.stringify(row2.srcs || []).indexOf('월세임대') !== -1, '그때 덧말은 근거 글로: ' + JSON.stringify(row2.srcs));

r = set({ f: { 쓰임: '주거용', 소재지: '가상시 가상구 3' } });
ok(!r.ok && /받지 않는 칸·값/.test(r.error || ''), '붙은 글자 「주거용」은 그대로 거절');
r = set({ f: { 쓰임: '상가', 소재지: '가상시 가상구 4' } });
ok(!r.ok, '고르는 값이 아닌 「상가」는 그대로 거절');
r = set({ f: { 주택수: '안 든다(저가주택)', 소재지: '가상시 가상구 5' } });
const row5 = L.obj.list.filter((x) => x.f.소재지 === '가상시 가상구 5')[0] || { f: {} };
ok(r.ok && row5.f.주택수 === '안 든다', '「안 든다(저가주택)」 → 안 든다(든다와 헷갈리지 않음)');
r = set({ f: { 쓰임: '업무', 소재지: '가상시 가상구 6' } });
ok(r.ok && !/다듬음/.test(JSON.stringify(r)), '바른 값은 그대로·알림 없음');

console.log(bad ? '\n✗ ' + bad + '개 실패' : '\n✓ 모두 통과');
process.exit(bad ? 1 : 0);
