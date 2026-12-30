// 경우(안) 계산 — 양도 한 건을 낱개 칸으로 주면 calculate_transfer_tax로 가라고 알려 주는지, 다른 입력은 그대로인지(2026-12-31 셀프혁신, S-0261)
// 쓰는 법: node tools/scenario-flat-input-check.js [Code.js 경로]
const fs = require('fs'), path = require('path');
const G = path.join(__dirname, '..', 'gs-backend');
const src = fs.readFileSync(process.argv[2] || path.join(G, 'Code.js'), 'utf8').replace(/\r\n/g, '\n');
const i = src.indexOf('\nfunction caseProcScenario_('); if (i < 0) { console.log('✗ 함수를 찾지 못함'); process.exit(1); }
const fnSrc = src.slice(i, src.indexOf('\n}\n', i) + 3);
let ran = 0;
const run = (body) => { ran = 0; try { return new Function('CASEPROC_TAX_LABEL_', 'caseProcWho_', 'trcRunBySeller_', fnSrc + 'return caseProcScenario_;')({ transfer: '양도소득세', gift: '증여세', inheritance: '상속세' }, () => '넥스', () => { ran++; return { ok: false, error: '여기까지 옴' }; })({ id: 'x', 세목: 'transfer' }, body); } catch (e) { return { error: '터짐 ' + e.message }; } };
let ok = 0, bad = 0; const is = (n, c) => { if (c) { ok++; console.log('✓ ' + n); } else { bad++; console.log('✗ ' + n); } };
const flat = { transferPrice: 1e9, acquisitionPrice: 5e8, acquisitionDate: '2020-01-02', transferDate: '2026-12-01', assetType: 'house' };
let r = run({ tax: 'transfer', input: flat });
is('낱개 칸 — 계산하지 않음', r.ok === false && ran === 0);
is('낱개 칸 — 갈 도구를 알려 줌', r.use === 'calculate_transfer_tax' && /calculate_transfer_tax/.test(r.error));
r = run({ tax: 'transfer', input: { acquisitionPrice: 1 } }); is('취득가액만 있어도 알려 줌', r.use === 'calculate_transfer_tax');
r = run({ tax: 'transfer', input: { transferAssets: [{}] } }); is('계산기 입력 — 예전처럼 계산으로 감', ran === 1 && /여기까지 옴/.test(r.error));
r = run({ tax: 'transfer', input: { foo: 1 } }); is('모르는 모양 — 예전 안내 그대로', !r.use && /transferAssets가 든/.test(r.error));
is('알려 준 도구가 실제로 있고 그 칸을 받음', (() => { const t = fs.readFileSync(path.join(G, 'NexTools.html'), 'utf8'); const k = t.indexOf("name: 'calculate_transfer_tax',"); const cut = t.slice(k, t.indexOf("name: 'calculate_transfer_tax_multi'", k)); return k > 0 && ['transferPrice', 'acquisitionPrice', 'acquisitionDate', 'transferDate', 'necessaryExpenses'].every((x) => cut.indexOf(x + ':') > 0); })());
console.log((bad ? '✗' : '✓') + ' 경우 계산 낱개 칸 안내: ' + ok + ' 통과 · ' + bad + ' 실패'); process.exit(bad ? 1 : 0);
