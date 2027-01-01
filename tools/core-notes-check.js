// [2027-01-01 성능정비 01] job 서버 올림 사본(gs-backend/code-core/CodeCore.js)에서 설명글만 빠졌는지 —
//  사본의 맨 위 선언마다 원본 Code.js의 같은 이름과 낱말(토큰)을 하나하나 맞대 본다. 글자 하나라도 다르면 실패.
//  돌리기: node tools/core-notes-check.js  (node에 든 문법 읽개를 쓰려고 스스로 --expose-internals로 다시 뜬다)
const fs = require('fs'), path = require('path'), cp = require('child_process');
if (process.execArgv.indexOf('--expose-internals') < 0) {
  const r = cp.spawnSync(process.execPath, ['--expose-internals', __filename], { stdio: 'inherit' });
  process.exit(r.status === null ? 1 : r.status);
}
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const GS = path.join(__dirname, '..', 'gs-backend');
function read(f) {
  const src = fs.readFileSync(path.join(GS, f), 'utf8').replace(/\r\n/g, '\n'), toks = [];
  let notes = 0;
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', onToken: toks, onComment: (b, t) => { notes += Buffer.byteLength(t); } });
  let k = 0; const out = [];
  ast.body.forEach((n) => {
    while (k < toks.length && toks[k].start < n.start) k++;
    const t = []; while (k < toks.length && toks[k].end <= n.end && toks[k].type !== acorn.tokTypes.eof) { t.push(toks[k].type.label + '\u0001' + src.slice(toks[k].start, toks[k].end)); k++; }
    const name = n.id ? n.id.name : n.declarations ? n.declarations.map((d) => d.id.name || '{}').join(',') : '(문장)' + t.slice(0, 6).join(' ');
    out.push({ name, key: t.join('\u0002') });
  });
  return { out, notes, bytes: Buffer.byteLength(src), toks: toks.length };
}
const A = read('Code.js'), C = read('code-core/CodeCore.js');
const have = new Map(); A.out.forEach((d) => { have.set(d.name, (have.get(d.name) || []).concat(d.key)); });
const bad = C.out.filter((d) => (have.get(d.name) || []).indexOf(d.key) < 0).map((d) => d.name);
const ok = !bad.length && C.out.length > 1000;
console.log((ok ? '✓' : '✗') + ' 올림 사본 맞대기 — 선언 ' + C.out.length + '개·낱말 ' + C.toks + '개 모두 원본과 ' + (ok ? '같음' : '다름: ' + bad.slice(0, 10).join(', ')) +
  ' · 사본 ' + (C.bytes / 1e6).toFixed(2) + 'MB(남은 설명글 ' + (C.notes / 1e6).toFixed(2) + 'MB)');
process.exit(ok ? 0 : 1);
