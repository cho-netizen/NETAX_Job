#!/usr/bin/env node
// [2026-12-24 셀프혁신 S-0085] 화면이 부르는 서버 입구 맞대기 — 올리기 전에 이 PC에서.
//  배포 직후 점검(SysAudit.js 「빠진 기능 감시」)은 올린 뒤에야 「화면은 부르는데 서버에 없음」을 알린다. 점검기가 입구를 못 센 헛경고가
//  네 번 되풀이됐다(@1196 knh_·@1458 sf_·@1512 지난 값 먼저·@1640 hpost_ 11개 — 그때마다 그 하나만 고침).
//  여기서는 서버 점검기의 바로 그 함수로 미리 세어, 못 세는 입구를 올리기 전에 알린다(change-check.js가 부름 — 알림만, 막지는 않음).
//   · 서버 글 어디에도 없는 이름 = 정말 끊긴 단추   · 있는데 못 셈 = 점검기가 모르는 모양(올리면 헛경고) → 이름을 목록으로 적거나 점검기를 고침
//  기장 입구(bk…_)는 Code.js가 앞글자로 기장 서버에 통째로 넘기므로(점검기는 늘 같은 줄로 보아 알리지 않음) 기장 파일에 이름이 있는지만 본다.
// 사용: node tools/screen-server-check.js [--rev <커밋>] [--self]   (--self: 일부러 망가뜨린 글로 이 점검이 잡는지 확인)
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const BK_FILE = /^(BizVatJob|Bookkeep\w*|Wehago\w*)\.js$/; // tools/build-bk.js와 같게
const LIST_CALL = /\b([A-Z][A-Z0-9_]*ACTIONS_?)\.indexOf\(\s*(?:body\.)?action\s*\)/g;

function load(rev) {
  const git = (a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const read = (p) => rev ? git(['show', rev + ':' + p]) : fs.readFileSync(path.join(ROOT, p), 'utf8');
  const names = (rev ? git(['ls-tree', '--name-only', rev, 'gs-backend/']).split('\n').map((f) => path.basename(f)) : fs.readdirSync(path.join(ROOT, 'gs-backend'))).filter((f) => /\.js$/.test(f));
  const js = {}; names.forEach((f) => { js[f] = read('gs-backend/' + f).replace(/\r/g, ''); });
  return { js, html: read('app/index.html') };
}
// 서버 점검기(sysAuditFeatureList_)와 같은 차례 — 실행 중 서버 대신 파일 글에서 함수·이름 목록을 찾는다
function check(src) {
  const C = {}; vm.createContext(C); vm.runInContext(src.js['SysAudit.js'], C, { filename: 'SysAudit.js' });
  const code = src.js['Code.js'], files = Object.keys(src.js), warn = [];
  const fnText = (n) => { for (const f of files) { const m = new RegExp('(?:^|\\n)function ' + n.replace(/\$/g, '\\$') + '\\(').exec(src.js[f]); if (m) { const s = src.js[f], j = s.indexOf('\n}', m.index + 1); return s.slice(m.index, j < 0 ? s.length : j + 2); } } return ''; };
  const others = {}, extra = [], seen = {};
  C.sysAuditPrefixRoutes_(code).forEach((r) => { const t = fnText(r.fn); if (t) others[r.fn] = t; else warn.push('넘겨받는 함수 ' + r.fn + '이(가) 서버 파일에 없음 — ' + r.prefix + ' 입구가 모두 안 됨'); });
  let m; LIST_CALL.lastIndex = 0;
  while ((m = LIST_CALL.exec(code))) {
    const n = m[1]; if (seen[n]) continue; seen[n] = 1;
    if (new RegExp('\\b(?:const|var|let)\\s+' + n + '\\s*=').test(code)) continue;
    const hit = files.map((f) => new RegExp('\\b(?:const|var|let)\\s+' + n + '\\s*=\\s*\\[([^\\]]*)\\]').exec(src.js[f])).find(Boolean);
    if (hit) for (const x of hit[1].matchAll(/['"]([A-Za-z0-9_]+)['"]/g)) extra.push(x[1]); else warn.push('이름 목록 ' + n + '이(가) 서버 파일에 없음');
  }
  const server = new Set(C.sysAuditServerActions_(code, others, extra)), screen = Array.from(C.sysAuditScreenActions_(src.html));
  const bkAll = /\/\^bk\[a-z\]\*_\/\.test\(String\(body\.action/.test(code), bkText = files.filter((f) => BK_FILE.test(f)).map((f) => src.js[f]).join('\n');
  const all = files.filter((f) => !/^NexScreen/.test(f)).map((f) => src.js[f]).join('\n'); // 화면 입구 대장(조립 때 화면에서 만든 것)은 서버에 있다는 근거가 아님
  const quoted = (t, a) => t.indexOf("'" + a + "'") >= 0 || t.indexOf('"' + a + '"') >= 0 || new RegExp('(?:^|[{,\\s])' + a + '\\s*:').test(t); // 'bk_get' 또는 이름표 bk_get: function
  const gone = [], uncounted = [];
  screen.filter((a) => !server.has(a)).forEach((a) => {
    if (bkAll && /^bk[a-z]*_/.test(a)) { if (!quoted(bkText, a)) gone.push(a); return; }
    (quoted(all, a) ? uncounted : gone).push(a);
  });
  if (gone.length) warn.push('화면은 부르는데 서버에 없는 입구 ' + gone.length + '개(누르면 안 됨): ' + gone.join('·'));
  if (uncounted.length) warn.push('서버에 있으나 배포 직후 점검이 못 세는 입구 ' + uncounted.length + '개(올리면 「빠진 기능」 헛경고): ' + uncounted.join('·') + ' — Code.js에 이름 목록(…_ACTIONS_)으로 적을 것');
  return { warn, screen: screen.length, server: server.size, gone, uncounted };
}
function self(src) {
  const bad = [], t = (name, f, want) => { const r = check(f({ js: Object.assign({}, src.js), html: src.html })); if (!want(r)) bad.push(name + ' → ' + JSON.stringify({ gone: r.gone, uncounted: r.uncounted, warn: r.warn.length })); };
  const base = check(src).warn.length;
  t('없는 입구를 부르는 단추', (s) => { s.html += "\ncallGas('zz_none_here')"; return s; }, (r) => r.gone.indexOf('zz_none_here') >= 0);
  t('없는 기장 입구', (s) => { s.html += "\ncallGas('bkzz_none')"; return s; }, (r) => r.gone.indexOf('bkzz_none') >= 0);
  t('점검기가 모르는 모양으로 받는 입구', (s) => { s.html += "\ncallGas('zz_odd')"; s.js['Zz.js'] = "function zz_(a){ return { 'zz_odd': 1 }[a]; }"; return s; }, (r) => r.uncounted.indexOf('zz_odd') >= 0 && r.gone.indexOf('zz_odd') < 0);
  t('이름 목록이 사라짐', (s) => { s.js['Code.js'] += '\nif (ZZGONE_ACTIONS_.indexOf(body.action) !== -1) {}'; return s; }, (r) => r.warn.length === base + 1);
  return bad;
}
module.exports = { load, check, self };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf('--rev'), src = load(i >= 0 ? a[i + 1] : ''), r = check(src);
  console.log('화면이 부르는 입구 ' + r.screen + ' · 서버가 받는 입구 ' + r.server + (r.warn.length ? '\n⚠ ' + r.warn.join('\n⚠ ') : ' — 모두 맞음'));
  let bad = r.warn.length;
  if (a.includes('--self')) { const b = self(src); console.log(b.length ? '✗ 이 점검이 못 잡음: ' + b.join(' / ') : '이 점검이 망가뜨린 글 네 가지를 모두 잡음'); bad += b.length; }
  process.exit(bad ? 1 : 0);
}
