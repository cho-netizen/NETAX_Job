// [2026-12-16] 화면 입구 목록 만들기 — 세무사님 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다」
//  화면 원본(gs-backend/manage/*.html)이 부르는 서버 입구(callGas('이름', {값…}))를 모두 뽑아
//  gs-backend/NexScreenGen.js(NEX_SCREEN_GEN_ = { 입구: { f:[화면 파일], k:[값 이름] } })로 쓴다.
//  넥스 대행 도구 screen_action(NexScreen.js)이 이 목록으로 「넥스가 무엇을 어떤 값으로 부를 수 있나」를 안다.
//  [2026-12-23] callGas를 감싼 함수로 부르는 입구도 잡는다(아래 WRAPPERS).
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
// [2026-12-23] 감싼 호출도 잡는다 — 세무사님 「넥스가 gas를 모두 도구로 사용할 수 있는지 … 전수조사 해봐라」 → 「권커푸배」.
//  화면은 빨리 열려고 callGas를 감싼 함수(지난 값 먼저·나중에 저장·조회 감싸기 등)로 서버를 부르는 곳이 많아,
//  callGas('이름')만 뽑던 때는 입구 60여 개가 대장 밖에 있어 넥스 대행 검문이 헛통과했다(전수조사서 2-2절).
//  ① 아래 감싼 함수 이름 ② (… || callGas)('이름') ③ callGas(조건 ? '갑' : '을') ④ 서버 입구 분기(Code.js)에 있는 이름을
//  첫 값으로 받는 그 밖의 함수(화면 안 작은 감싸기 act·load 등)도 모두 입구로 본다.
const WRAPPERS = ['callGas', 'callGasRaw_', 'nxSwr_', 'nxSwrKey_', 'nxSaveLater_', 'nxCacheFirst_', 'nxCacheFirstOnce_', 'nxCacheRecent_', 'nxCacheDrop_',
  'nxAiJobCall_', 'nxLookup_', 'docsSendLater_', 'dashFollowSave_', 'bkGas_'];
function serverActions() {
  const code = fs.readFileSync(path.join(root, 'gs-backend', 'Code.js'), 'utf8');
  const i0 = code.indexOf('function dispatchClientAction0_'), i1 = code.indexOf('\nfunction ', i0 + 10);
  return new Set(Array.from(code.slice(i0, i1 > 0 ? i1 : undefined).matchAll(/action === '([A-Za-z0-9_]+)'/g)).map((m) => m[1]));
}
function scan() {
  const acts = {}, disp = serverActions(), W = new Set(WRAPPERS);
  const put = (f, t, a, at) => {
    const o = acts[a] = acts[a] || { f: [], k: [] };
    if (o.f.indexOf(f) === -1) o.f.push(f);
    if (at >= 0 && t[at] === '{') objKeys(t, at).forEach(k => { if (o.k.indexOf(k) === -1 && !/^_/.test(k)) o.k.push(k); });
  };
  fs.readdirSync(dir).filter(f => /\.html$/.test(f)).sort().forEach(f => {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    const re = /(\.?)([A-Za-z_$][\w$]*|\))\s*\(\s*'([A-Za-z0-9_]+)'\s*(,\s*)?/g; let m;
    while ((m = re.exec(t))) {
      const dot = m[1], fn = m[2], a = m[3], end = m.index + m[0].length;
      let ok = false;
      if (fn === ')') ok = /callGas\s*\)$/.test(t.slice(Math.max(0, m.index - 40), m.index + 1));
      else if (!dot && W.has(fn)) ok = true;
      else if (!dot && disp.has(a)) ok = true;
      if (ok) put(f, t, a, m[4] ? end : -1);
    }
    const re2 = /callGas\(\s*[^'()]{1,40}\?\s*'([A-Za-z0-9_]+)'\s*:\s*'([A-Za-z0-9_]+)'/g;
    while ((m = re2.exec(t))) { put(f, t, m[1], -1); put(f, t, m[2], -1); }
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
