// 프로그램에 자리(팀) 이름이 박히지 않았나 — node tools/seat-name-check.js  (올리기 전 점검이 돌림)
// [2026-12-31] 세무사님 「코드에 팀이름을 박다니 한심하다」 — 이름은 업무분장표에만. 프로그램은 og_nm_('번호')로, 고정된 글은 {{번호}}와 og_tx_로 읽는다
const fs = require('fs'), path = require('path'), G = path.join(__dirname, '../gs-backend'), ids = require('./org-seat-fix.js').ids;
function find(names, files) {
  const re = new RegExp(names.join('|')), out = [];
  for (const [f, s] of files) s.split('\n').forEach((l, i) => { const c = l.replace(/(^|\s)\/\/.*$/, '').replace(/<!--.*?-->/g, ''), m = re.exec(c); if (m) out.push(f + ':' + (i + 1) + ' ' + c.slice(Math.max(0, m.index - 30), m.index + 30).trim()); });
  return out;
}
function run() {
  const l = d => fs.readdirSync(path.join(G, d)).filter(f => /\.(js|html)$/.test(f) && !/^(NameWords|OrgNames)\.js$/.test(f)).map(f => [path.join(d, f), fs.readFileSync(path.join(G, d, f), 'utf8')]); // NameWords = 사람 이름이 아닌 낱말 사전, OrgNames = 바뀐 화면 이름 목록
  return find(Object.values(ids), l('.').concat(l('manage')));
}
module.exports = { find, run };
if (require.main === module) { const r = run(); console.log(r.length ? '✗ 박힌 자리 이름 ' + r.length + '곳\n' + r.join('\n') : '박힌 자리 이름 없음'); process.exit(r.length ? 1 : 0); }
