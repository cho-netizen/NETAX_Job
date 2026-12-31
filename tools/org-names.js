// 화면 이름이 바뀌면 매뉴얼로 옮길 목록(gs-backend/OrgNames.js)에 저절로 더한다 — node tools/org-names.js (올리기 전 점검이 돌림)
// 카드·단추의 id는 그대로인데 글자가 바뀐 것만 센다. 옛 이름을 아직 쓰는 다른 화면이 있으면 옮기지 않는다
const fs = require('fs'), path = require('path');
const P = f => path.join(__dirname, '..', f), OUT = P('gs-backend/OrgNames.js'), BASE = P('tools/org-names-baseline.json');
const clean = s => s.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
function scan(files) {
  const o = {};
  for (const [f, h] of files) {
    for (const m of h.matchAll(/<button\b[^>]*\bid="([\w-]+)"[^>]*>([^<]{2,40})<\/button>/g)) if (!/['+$]/.test(m[2])) o[f + '#' + m[1]] = clean(m[2]);
    for (const m of h.matchAll(/<(?:div|section|details)\b[^>]*\bid="([\w-]+)"[^>]*>\s*(?:<summary[^>]*>\s*)?<h[23][^>]*>\s*(?:<span class="st-nm">)?([^<]{2,40})/g)) o[f + '#' + m[1]] = clean(m[2]);
  }
  return o;
}
function diff(old, now, list) {
  const live = new Set(Object.values(now)), out = list.slice();
  for (const k in now) if (old[k] && old[k] !== now[k] && !live.has(old[k]) && !out.some(r => r[0] === old[k] && r[1] === now[k])) out.push([old[k], now[k]]);
  return out;
}
const list = () => { const m = /OG_RENAME_ = (\[[\s\S]*\]);/.exec(fs.readFileSync(OUT, 'utf8')); return eval(m[1]); };
function main() {
  const D = P('gs-backend/manage'), now = scan(fs.readdirSync(D).filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(path.join(D, f), 'utf8')]));
  const old = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : now, was = list(), l = diff(old, now, was);
  if (l.length > was.length) fs.writeFileSync(OUT, fs.readFileSync(OUT, 'utf8').replace(/OG_RENAME_ = \[[\s\S]*\];/, () => 'OG_RENAME_ = [\n' + l.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n];'));
  const t = JSON.stringify(now, Object.keys(now).sort(), 1); if (!fs.existsSync(BASE) || fs.readFileSync(BASE, 'utf8') !== t) fs.writeFileSync(BASE, t);
  return { n: Object.keys(now).length, added: l.slice(was.length) };
}
module.exports = { scan, diff, main };
if (require.main === module) { const r = main(); console.log('화면 이름 ' + r.n + '개, 새로 옮길 이름 ' + r.added.length + (r.added.length ? ' ' + JSON.stringify(r.added) : '')); }
