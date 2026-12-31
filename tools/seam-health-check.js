// 소통 이음매 점검의 /health 물음 — 429·503(잠깐 바쁨)이면 두 번 더 묻고, 진짜 끊김은 그대로 잡는지(2026-12-31 셀프혁신, S-0226)
// 쓰는 법: node tools/seam-health-check.js [CommSeams.js 경로]
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'gs-backend', 'CommSeams.js'), 'utf8');
let ok = 0, bad = 0;
const is = (name, got, want) => { if (got === want) { ok++; console.log('✓ ' + name); } else { bad++; console.log('✗ ' + name + ' — 바람 ' + JSON.stringify(want) + ' / 나옴 ' + JSON.stringify(got)); } };
const helper = (src.match(/function commSeamHealth_\([\s\S]*?\r?\n}\r?\n/) || [''])[0];
const line = src.split(/\r?\n/).filter((l) => /길: '화면 → Cloud Run 시험 서비스\(\/health'/.test(l))[0];
if (!line) { console.log('✗ 직결 /health 줄을 찾지 못함'); process.exit(1); }
function run(codes, body) {
  let n = 0, slept = 0;
  const g = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === 'T6_READER_URL' ? 'https://example.invalid' : '1') }) },
    ScriptApp: { getIdentityToken: () => 't' }, Utilities: { sleep: (ms) => { slept += ms; } },
    UrlFetchApp: { fetch: () => { const c = codes[Math.min(n, codes.length - 1)]; n++; if (c === 'x') throw new Error('닿지 않음'); return { getResponseCode: () => c, getContentText: () => body || '{"ok":true}' }; } }
  };
  const list = new Function(...Object.keys(g), helper + 'return [' + line.trim() + '];')(...Object.values(g));
  return { say: list[0].fn(), n, slept };
}
let r = run([200]); is('바로 200 — 이상 없음', r.say, ''); is('바로 200 — 한 번만 물음', r.n, 1); is('바로 200 — 쉬지 않음', r.slept, 0);
r = run([429, 200]); is('429 뒤 200 — 이상 없음', r.say, ''); is('429 뒤 200 — 두 번 물음', r.n, 2);
r = run([503, 429, 200]); is('503·429 뒤 200 — 이상 없음', r.say, '');
r = run([429]); is('계속 429 — 그대로 알림', r.say, '/health 응답 429'); is('계속 429 — 세 번까지만', r.n, 3);
r = run([500]); is('500 — 바로 알림', r.say, '/health 응답 500'); is('500 — 다시 묻지 않음', r.n, 1);
r = run([200], '{"ok":false}'); is('ok가 아닌 답 — 알림', r.say, '/health 응답이 ok가 아님');
r = run(['x']); is('닿지 못함 — 알림', /^시험 서비스를 못 부름/.test(r.say), true);
is('/health를 부르는 세 줄이 모두 같은 길', (src.match(/commSeamHealth_\([a-z.]+ \+ '\/health'/g) || []).length, 3);
console.log((bad ? '✗' : '✓') + ' 이음매 /health 점검: ' + ok + ' 통과 · ' + bad + ' 실패'); process.exit(bad ? 1 : 0);
