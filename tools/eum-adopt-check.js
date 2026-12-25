// 이음챗 파일을 사건으로 옮기기(EumChat.js eumAdoptMsgs_) — node tools/eum-adopt-check.js
//   못 옮긴 파일이 있는 글은 사건 표시를 비워 다음 점검이 다시 옮기고, 다섯 번 안 되면 그만두고 처리일지에 남긴다.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../gs-backend/EumChat.js'), 'utf8');
const cut = n => { const a = src.indexOf('function ' + n + '('); if (a < 0) throw new Error(n + ' 없음'); return src.slice(a, src.indexOf('\n}', a) + 2); };
let ok = 0, bad = 0;
const eq = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } };
let rows = [], broken = { F2: 1 }, moves = [], logs = [];
const ctx = { console: { error() {} }, EUM_M_: 'm', EUM_MH_: [], EUM_ADOPT_TRY_: 5, eumNow_: () => 1000,
  eumJson_: (t, d) => { try { return JSON.parse(t); } catch (e) { return d; } }, withLockStrict_: (ms, fn) => fn(),
  eumRows_: () => ({ sh: {}, rows: rows.map(r => ({ ...r })) }), eumPut_: (sh, h, m) => { rows = rows.map(r => r.mid === m.mid ? { ...m } : r); },
  eumCaseUploadFolder_: () => ({ id: 'D' }), eumFiledToCase_() {}, workAppendLog_: o => logs.push(o.text),
  DriveApp: { getFileById: id => ({ getName: () => id, moveTo() { if (broken[id]) throw new Error('못 옮김'); moves.push(id); } }) } };
vm.createContext(ctx); vm.runInContext(cut('eumMissedNote_') + '\n' + cut('eumAdoptMsgs_'), ctx);
const reset = () => { rows = [{ mid: 'a', 누가: 'c', 사건ID: '', 파일: JSON.stringify([{ fid: 'F1', name: '계약서.pdf' }, { fid: 'F2', name: '등본.pdf' }]) }, { mid: 'b', 누가: 'c', 사건ID: '', 파일: '[]' }]; moves = []; logs = []; };
const run = () => ctx.eumAdoptMsgs_({ id: 'C1' }, rows.filter(r => !r.사건ID), '');
reset(); let r = run();
eq('한 파일 실패 — 센다', [r.moved, r.missed, r.tagged], [1, 1, 1]);
eq('그 글은 사건 비워 둠, 다른 글은 이음', rows.map(x => x.사건ID), ['', 'C1']);
broken = {}; r = run();
eq('다음 점검 — 남은 파일만 옮김', [moves, r.moved, r.missed, rows[0].사건ID], [['F1', 'F2'], 1, 0, 'C1']);
broken = { F2: 1 }; reset(); for (let i = 0; i < 4; i++) run();
eq('네 번까지 다시 시도·처리일지는 옮긴 때 한 줄', [rows[0].사건ID, logs.length, moves.length], ['', 1, 1]);
run(); eq('다섯 번째에 그만두고 남김', [rows[0].사건ID, logs.length, /1개/.test(logs[1])], ['C1', 2, true]);
console.log(bad ? `통과 ${ok} · 실패 ${bad}` : `모두 통과 ${ok}`); process.exit(bad ? 1 : 0);
