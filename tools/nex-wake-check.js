// [2026-12-23 셀프개선 S-0053·S-0052·S-0110 등] 금융 서버 결과물은 넥스를 깨우지 않음 · 없는 파일 이름이면 비슷한 이름 후보
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'gs-backend', 'Code.js'), 'utf8');
const pick = n => { const m = src.match(new RegExp('function ' + n + '\\([\\s\\S]*?\\n\\}')); if (!m) throw new Error(n); return m[0]; };
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗', m); } };
const ctx = { console, Number, String, Object, Array, Date, Math, JSON, RegExp };
vm.createContext(ctx);
vm.runInContext([pick('cpWatchCase_'), pick('caseProcNexSimilar_')].join('\n'), ctx);
let SV = {}, FILES = [], LEDGER = 0;
Object.assign(ctx, {
  cpWatchFiles_: () => FILES, caseProcLoad_: () => SV, caseProcNow_: () => '2026-12-23 12:00',
  caseProcPatch_: (id, fn) => fn(SV), caseProcLogTo_: () => {}, cpNexWroteSame_: () => false, caseProcHypTextsForget_: () => {}, caseClosed_: () => false,
  t6PrereadDirectOn_: () => false, ledgerKbBuild_: () => { LEDGER++; return { ok: true }; }, cpFlowQueueAdd_: () => {}, cpLedgerStaleAdd_: () => {}, nfNoNeed_: x => /^보고서_외부/.test(x.dir), nfKeepDir_: d => /(^|\/)_/.test(String(d || ''))
});
const run = () => vm.runInContext('cpWatchCase_({ id: "c1" })', ctx);
FILES = [{ id: 's', name: '금융거래_통합_가나다', dir: '', size: 1, modified: 100 }, { id: 'r', name: '개별검토서_금융거래.md', dir: '보고서', size: 1, modified: 100 }, { id: 'd', name: '등기부.pdf', dir: '제출자료', size: 1, modified: 100 }];
run(); // 처음 — 지문만
FILES = FILES.map(f => Object.assign({}, f, { modified: 200 }));
run();
const ch = id => (SV.fileChanges || []).filter(x => x.id === id).slice(-1)[0] || {};
ok(ch('s').nexSeen === true && ch('s').by === 'GAS 금융', '금융 통합 시트 바뀜은 넥스 안 깨움');
ok(ch('r').nexSeen === true, '같은 바퀴 금융 보고서 바뀜도 넥스 안 깨움');
ok(ch('d').nexSeen === false, '보통 서류 바뀜은 넥스 깨움');
LEDGER = 0; FILES = FILES.map(f => f.id === 'd' ? f : Object.assign({}, f, { modified: 250 })); run();
ok(LEDGER === 0, '금융 결과물만 바뀐 바퀴는 장부 다시 모으기 안 함');
FILES = FILES.map(f => f.id === 'r' ? Object.assign({}, f, { modified: 300 }) : f);
run();
ok(ch('r').nexSeen === false, '시트가 안 바뀐 때 보고서만 고침(세무사님 손)은 넥스 깨움');
FILES = FILES.concat({ id: 'x', name: '설명서.pdf', dir: '보고서_외부', size: 1, modified: 1 }); run();
ok(ch('x').nexSeen === true && ch('x').seenBy === 'GAS', '우리가 쓴 보고서는 GAS가 본 것으로');
const sim = vm.runInContext('caseProcNexSimilar_', ctx);
const all = [{ name: '등기부_호계동 1052-3 308-507_20261207.pdf', dir: '제출자료' }, { name: '매매계약서_가나다_20071118.pdf', dir: '제출자료' }, { name: '종합검토서_양도세.md', dir: '보고서' }, { name: '등기부_호계동 1052-3 308-507_20261207.pdf', dir: '_나누기전' }];
ok(sim(all, '등기부_호계동 1052-3 308-507_20261207 (묶음 1-2).pdf').length === 1, '묶음 표시 붙은 이름 → 지금 판 하나(보관 폴더 뺌)');
ok(sim(all, '보고서/종합검토서.md')[0].name === '종합검토서_양도세.md', '줄인 보고서 이름 → 후보');
ok(sim(all, '제출자료/매매계약서_가나다_20071117.pdf')[0].name === '매매계약서_가나다_20071118.pdf', '날짜 하루 틀림 → 후보');
ok(sim(all, '전혀다른파일.hwp').length === 0, '엉뚱한 이름은 후보 없음');
console.log(fail ? '실패 ' + fail + ' / 통과 ' + pass : '모두 통과 ' + pass);
process.exit(fail ? 1 : 0);
