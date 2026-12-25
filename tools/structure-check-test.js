// 구조 점검기 자체 시험 — 일부러 망가뜨린 작은 저장소를 만들어 하나하나 잡는지, 멀쩡한 판은 그냥 두는지 본다.
//   node tools/structure-check-test.js
const fs = require('fs'), os = require('os'), path = require('path');
const { check } = require('./structure-check.js');
let bad = 0;
const base = {
  'gs-backend/Code.js': 'function doPost(e) { return saveCase(e); }\nfunction saveCase(e) {\n  const r = withLock_(5000, function () { return e; });\n  return r;\n}\nfunction withLock_(ms, fn) { return fn(ms); }\n',
  'gs-backend/manage/taxcalc-engine.html': '<script>(function () { function taxOf_(a) { return a; } window.taxOf = taxOf_; })();</script>\n'
};
function run(name, change, want) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-structure-'));
  const files = Object.assign({}, base, change);
  for (const f of Object.keys(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), files[f]); }
  const r = check(dir, { allow: {}, noGit: true });
  fs.rmSync(dir, { recursive: true, force: true });
  const all = r.block.concat(r.warn);
  const ok = want ? all.some(x => x.includes(want)) : all.length === 0;
  if (!ok) bad++;
  console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' — 나온 것: ' + JSON.stringify(all)));
}
const code = base['gs-backend/Code.js'];
run('멀쩡한 판은 조용함', {}, '');
run('정의 없는 이름', { 'gs-backend/Code.js': code.replace('return r;', 'return r || caseId;') }, '정의가 없는 이름 — caseId');
run('다른 파일에 같은 이름', { 'gs-backend/Two.js': 'function saveCase(a) { return a; }\n' }, '같은 이름이 둘 — saveCase');
run('겹친 칸 이름', { 'gs-backend/Code.js': code.replace('return r;', 'return { a: r, b: 1, a: 2 };') }, '같은 칸 이름이 둘');
run('저장 실패를 버림', { 'gs-backend/Code.js': code.replace('const r = withLock_', 'const r = 1; withLock_') }, '저장');
run('세액 계산 두 벌', { 'gs-backend/Tax.js': 'function taxOf_(a) { return a; }\nfunction useTax() { return taxOf_(1) + useTax.length; }\n' }, '세액 계산이 두 벌');
run('부르는 곳 없는 함수', { 'gs-backend/Old.js': 'function oldThing_() { return 1; }\n' }, '부르는 곳이 없는 함수 — oldThing_');
run('사본에만 있는 이름은 부르는 곳이 아님', { 'gs-backend/Old.js': 'function oldThing_() { return 1; }\n', 'gs-backend/code-core/CodeCore.js': 'function x_() { return oldThing_(); }\nfunction oldThing_() { return 1; }\n' }, '부르는 곳이 없는 함수 — oldThing_');
run('화면의 정의 없는 이름', { 'gs-backend/manage/a.html': '<script>(function () { nothingHere(1); })();</script>\n' }, 'nothingHere');
console.log(bad ? '✗ ' + bad + '개 실패' : '모두 통과');
process.exit(bad ? 1 : 0);
