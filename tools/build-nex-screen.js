// [2026-12-16] 화면 입구 목록 만들기 — 세무사님 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다」
//  화면 원본(gs-backend/manage/*.html)이 부르는 서버 입구(callGas('이름', {값…}))를 모두 뽑아
//  gs-backend/NexScreenGen.js(NEX_SCREEN_GEN_ = { 입구: { f:[화면 파일], k:[값 이름] } })로 쓴다.
//  넥스 대행 도구 screen_action(NexScreen.js)이 이 목록으로 「넥스가 무엇을 어떤 값으로 부를 수 있나」를 안다.
//  쓰는 법: node tools/build-nex-screen.js            — 다시 만든다
//           node tools/build-nex-screen.js --check    — 지금 화면과 생성 파일이 다르면 실패(검문용)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'gs-backend', 'manage');
const out = path.join(root, 'gs-backend', 'NexScreenGen.js');

function objKeys(s, i) { // s[i] === '{' — 맨 위 칸 이름만
  let depth = 0, j = i, keys = [], tok = '', str = null;
  for (; j < s.length && j < i + 4000; j++) {
    const ch = s[j];
    if (str) { if (ch === '\\') { j++; continue; } if (ch === str) str = null; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { str = ch; continue; }
    if (ch === '{' || ch === '[' || ch === '(') { depth++; continue; }
    if (ch === '}' || ch === ']' || ch === ')') { depth--; if (depth === 0) break; continue; }
    if (depth === 1) {
      if (/[A-Za-z0-9_$]/.test(ch)) tok += ch;
      else { if (ch === ':' && tok) keys.push(tok); else if ((ch === ',' ) && tok && /^[A-Za-z_$][\w$]*$/.test(tok)) keys.push(tok); if (!/\s/.test(ch)) tok = ''; }
    }
  }
  return keys;
}
function scan() {
  const acts = {};
  fs.readdirSync(dir).filter(f => /\.html$/.test(f)).sort().forEach(f => {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    const re = /callGas\(\s*'([A-Za-z0-9_]+)'\s*(,\s*)?/g; let m;
    while ((m = re.exec(t))) {
      const a = m[1]; const o = acts[a] = acts[a] || { f: [], k: [] };
      if (o.f.indexOf(f) === -1) o.f.push(f);
      const after = t.slice(m.index + m[0].length, m.index + m[0].length + 1);
      if (after === '{') objKeys(t, m.index + m[0].length).forEach(k => { if (o.k.indexOf(k) === -1 && !/^_/.test(k)) o.k.push(k); });
    }
    // [2026-12-23 셀프개선 S-0156] callGas(조건 ? 'a' : 'b', …)처럼 조건으로 고르는 입구 — 예전엔 놓쳐 달력 일정 넣기·고치기(sf_cal_add·sf_cal_update)가 넥스 대행 표에 없었다
    const re2 = /callGas\(\s*[^'(),]{1,80}\?\s*'([A-Za-z0-9_]+)'\s*:\s*'([A-Za-z0-9_]+)'\s*(,\s*)?/g; let m2;
    while ((m2 = re2.exec(t))) {
      [m2[1], m2[2]].forEach(a => { const o = acts[a] = acts[a] || { f: [], k: [] }; if (o.f.indexOf(f) === -1) o.f.push(f);
      });
    }
  });
  const keys = Object.keys(acts).sort(); const sorted = {}; keys.forEach(k => { acts[k].k.sort(); sorted[k] = acts[k]; });
  return sorted;
}
function render(acts) {
  return '// 자동 생성 — tools/build-nex-screen.js가 화면 원본(manage/*.html)의 callGas 입구를 뽑아 만든다. 직접 고치지 말 것.\n'
    + '// 넥스 대행 도구 screen_action(NexScreen.js)이 읽는다: 입구 → { f: 부르는 화면, k: 화면이 보내는 값 이름 }\n'
    + 'var NEX_SCREEN_GEN_ = ' + JSON.stringify(acts, null, 0).replace(/\},"/g, '},\n"') + ';\n';
}
if (require.main === module) { const acts = scan(); const text = render(acts);
if (process.argv.indexOf('--check') !== -1) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n') : '';
  if (cur !== text) { console.error('NexScreenGen.js가 지금 화면과 다릅니다 — node tools/build-nex-screen.js 로 다시 만드세요.'); process.exit(1); }
  console.log('화면 입구 ' + Object.keys(acts).length + '개 — 생성 파일 같음');
} else { fs.writeFileSync(out, text); console.log('화면 입구 ' + Object.keys(acts).length + '개 → gs-backend/NexScreenGen.js'); } }
module.exports = { scan };
