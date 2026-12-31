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
// 화면마다 매뉴얼에 적는 자리(메뉴 이름, 설정은 탭까지) — 카드가 다른 메뉴나 탭으로 옮겨 가면 매뉴얼의 길 안내를 따라 옮긴다. 메뉴 이름 자체가 바뀐 것도 같은 길로
const plain = s => clean(s).replace(/^[^0-9A-Za-z가-힣+]+/, '');
function places(files) {
  const nav = {}, tab = {}, o = {};
  for (const [, h] of files) { for (const m of h.matchAll(/data-view="([\w-]+)"[^>]*>([^<]{2,24})</g)) nav[m[1]] = nav[m[1]] || plain(m[2]); for (const m of h.matchAll(/<button[^>]*class="nx-tab"[^>]*data-sttab="(\w+)"[^>]*>([^<]+)</g)) tab[m[1]] = clean(m[2]); }
  for (const [f, h] of files) {
    const v = /<div class="view" id="view-([\w-]+)"/.exec(h), menu = f === 'settings.html' ? '설정' : v && nav[v[1]]; if (!menu) continue;
    for (const k in scan([[f, h]])) { const id = k.split('#')[1], t = new RegExp('<[^>]*\\bid="' + id + '"[^>]*>').exec(h), tb = f === 'settings.html' && t && /data-sttab="(\w+)"/.exec(t[0]); o[id] = o[id] ? '' : menu + (tb && tab[tb[1]] ? ' › ' + tab[tb[1]] : ''); }
  }
  return o;
}
function moved(old, now, names, list) {
  const out = list.slice(), nm = {}; for (const k in names) nm[k.split('#')[1]] = names[k];
  for (const id in now) if (old[id] && now[id] && old[id] !== now[id] && nm[id] && !out.some(r => r[0] === nm[id] && r[1] === old[id] && r[2] === now[id])) out.push([nm[id], old[id], now[id]]);
  return out;
}
function diff(old, now, list) {
  const live = new Set(Object.values(now).filter(x => typeof x === 'string')), out = list.slice();
  for (const k in now) if (typeof old[k] === 'string' && old[k] && old[k] !== now[k] && !live.has(old[k]) && !out.some(r => r[0] === old[k] && r[1] === now[k])) out.push([old[k], now[k]]);
  return out;
}
const list = v => { const m = new RegExp(v + ' = (\\[[\\s\\S]*?\\n\\]);').exec(fs.readFileSync(OUT, 'utf8')); return eval(m[1]); };
function main() {
  const D = P('gs-backend/manage'), files = fs.readdirSync(D).filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(path.join(D, f), 'utf8')]), now = scan(files), at = places(files);
  const old = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : now, was = list('OG_RENAME_'), l = diff(old, now, was), wasM = list('OG_MOVE_'), lm = moved(old['@자리'] || {}, at, now, wasM);
  const put = (v, a) => fs.writeFileSync(OUT, fs.readFileSync(OUT, 'utf8').replace(new RegExp(v + ' = \\[[\\s\\S]*?\\n\\];'), () => v + ' = [\n' + a.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n];'));
  if (l.length > was.length) put('OG_RENAME_', l);
  if (lm.length > wasM.length) put('OG_MOVE_', lm);
  now['@자리'] = Object.fromEntries(Object.keys(at).sort().map(k => [k, at[k]]));
  const t = JSON.stringify(Object.fromEntries(Object.keys(now).sort().map(k => [k, now[k]])), null, 1); if (!fs.existsSync(BASE) || fs.readFileSync(BASE, 'utf8') !== t) fs.writeFileSync(BASE, t);
  return { n: Object.keys(now).length - 1, added: l.slice(was.length), moved: lm.slice(wasM.length) };
}
module.exports = { scan, diff, places, moved, main };
if (require.main === module) { const r = main(); console.log('화면 이름 ' + r.n + '개, 새로 옮길 이름 ' + r.added.length + (r.added.length ? ' ' + JSON.stringify(r.added) : '')); }
