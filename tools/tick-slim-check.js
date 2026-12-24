// [2026-12-24] 1분 예약 줄이기(gs-backend/TickSlim.js) 시험 — 진짜 서버 코드(cpPrereadTick·cpWatchTick_·cpWatchCase_)를 드라이브 흉내 위에서 돌린다.
//  같은 일(새 서류·고침·옮김·버림…)을 끈 길(TS_OFF=all = 예전 길)과 새 길에 똑같이 겪게 하고, 사건 기록에 남은 변동이 같은지·드라이브를 얼마나 덜 묻는지 본다.
//  쓰는 법: node tools/tick-slim-check.js   (예전 판 코드로 맞대기: TS_OLD_CODE=옛 Code.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend');
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r/g, '');
const CODE = read(path.join(G, 'Code.js')), OLD = process.env.TS_OLD_CODE ? read(process.env.TS_OLD_CODE) : null;
const SLIM = read(path.join(G, 'TickSlim.js')), TIDY = read(path.join(G, 'AutoTidy.js')), BGQ = read(path.join(G, 'BgQueue.js'));
const picker = (src) => { const L = src.split('\n'); return {
  fn(name) { const i = L.findIndex(l => l.startsWith('function ' + name + '(')); if (i < 0) throw new Error('함수 없음: ' + name);
    const c = L[i].replace(/\/\/ .*$/, ''); if (/\}\s*$/.test(c) && (c.match(/\{/g) || []).length === (c.match(/\}/g) || []).length) return L[i];
    let j = i + 1; while (j < L.length && L[j] !== '}') j++; return L.slice(i, j + 1).join('\n'); },
  v(re) { const l = L.find(x => re.test(x)); if (!l) throw new Error('없음 ' + re); return l; } }; };
const T = (s, d) => new Date('2026-11-' + (d || '30') + 'T' + s + '+09:00').getTime(); // 11-30 월요일
const BF = (TIDY.match(/AT_BACKFILL_PROP_ = '([^']+)'/) || [])[1];

function world(o) {
  o = o || {};
  const W = { now: T('10:00:00'), files: {}, folders: {}, log: [], props: {}, cache: {}, svs: {}, flows: [], cnt: { list: 0, chg: 0, search: 0, get: 0, open: 0, walk: 0, eum: 0, cases: 0 }, chgFail: false, first: [], noSweep: true };
  const { files, folders, props, cnt } = W;
  const note = (id) => W.log.push(id);
  W.folder = (id, name, parent) => { folders[id] = { id, name, parent }; note(id); };
  W.file = (id, name, parent, x) => { x = x || {}; files[id] = { id, name, parent, mod: x.mod || W.now, cre: x.cre || W.now, mime: x.mime || 'application/pdf', size: x.size || 1000, desc: '', trashed: false }; note(id); };
  W.edit = (id, x) => { Object.assign(files[id], x); if (!('mod' in x) && x.size) files[id].mod = W.now; note(id); };
  W.moveFolder = (id, p) => { folders[id].parent = p; note(id); };
  const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  const fo = (id) => { const f = folders[id]; if (!f) throw new Error('폴더 없음 ' + id); return { getId: () => id, getName: () => f.name, getParents: () => iter(f.parent && folders[f.parent] ? [fo(f.parent)] : []),
    getFiles: () => iter(Object.values(files).filter(x => x.parent === id && !x.trashed).map(x => fi(x.id))), getFolders: () => iter(Object.values(folders).filter(x => x.parent === id).map(x => fo(x.id))) }; };
  const fi = (id) => { cnt.open++; const f = files[id]; if (!f) throw new Error('파일 없음 ' + id); return { getId: () => id, getName: () => f.name, getMimeType: () => f.mime, getLastUpdated: () => new Date(f.mod), getSize: () => f.size, isTrashed: () => f.trashed,
    getParents: () => iter(folders[f.parent] ? [fo(f.parent)] : []), getDescription: () => f.desc, setDescription: (d) => { f.desc = d; }, setName: (x) => { f.name = x; } }; };
  const ms = (q, k) => { const m = q.match(new RegExp(k + " > '([^']+)'")); return m ? Date.parse(m[1]) : null; };
  const walk = (fid, dir, out) => { Object.values(files).filter(f => f.parent === fid && !f.trashed && !/^_/.test(f.name)).forEach(f => out.push({ id: f.id, name: f.name, dir, size: f.size, modified: f.mod, mimeType: f.mime, kind: 'doc' }));
    Object.values(folders).filter(x => x.parent === fid).forEach(x => walk(x.id, dir ? dir + '/' + x.name : x.name, out)); return out; };
  W.cases = [{ id: 'C1', 사건명: '가상갑 양도', 고객명: '가상갑', 상태: '진행', 폴더ID: 'CASE' }, { id: 'C2', 사건명: '가상을 증여', 고객명: '가상을', 상태: '진행', 폴더ID: 'CASE2' }];
  const cg = (k) => { if (k === 'at_sweep_gap' && W.noSweep) return '1'; const c = W.cache[k]; if (!c) return null; if (c.till <= W.now) { delete W.cache[k]; return null; } return c.v; };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const ctx = {
    console: { log: (m) => { (W.logs = W.logs || []).push(String(m)); } }, JSON, Math, Object, Array, String, Number, RegExp, Error, parseInt, isNaN,
    Date: class extends Date { constructor(...a) { if (!a.length) super(W.now); else super(...a); } static now() { return W.now; } static parse(s) { return Date.parse(s); } },
    DriveApp: { getFileById: fi, getFolderById: fo, searchFiles: (q) => { cnt.search++; const t = ms(q, 'modifiedDate'); return iter(Object.values(files).filter(f => !f.trashed && f.mod > t).map(f => fi(f.id))); } },
    Drive: { Files: { list: (a) => { cnt.list++; const t = ms(a.q, 'createdTime'); return { files: Object.values(files).filter(f => !f.trashed && f.cre > t).map(f => ({ id: f.id, modifiedTime: new Date(f.mod).toISOString() })) }; },
      get: (id) => { cnt.get++; const f = folders[id]; if (!f) throw new Error('File not found'); return { id, name: f.name, parents: f.parent ? [f.parent] : [] }; } },
      Changes: { getStartPageToken: () => ({ startPageToken: String(W.log.length + 1) }), list: (pt) => { cnt.chg++; if (W.chgFail) throw new Error('목록 오류'); const from = Number(pt) - 1, seg = W.log.slice(from, from + 200), last = new Map(); seg.forEach(id => { last.delete(id); last.set(id, 1); });
        const changes = [...last.keys()].map(id => { const f = files[id] || folders[id]; return { fileId: id, file: f ? { id, name: f.name, mimeType: files[id] ? f.mime : 'application/vnd.google-apps.folder', trashed: !!f.trashed, parents: f.parent ? [f.parent] : [], modifiedTime: new Date(f.mod || 0).toISOString() } : null }; });
        const end = from + seg.length; return end < W.log.length ? { changes, nextPageToken: String(end + 1) } : { changes, newStartPageToken: String(W.log.length + 1) }; } } },
    Session: { getScriptTimeZone: () => 'Asia/Seoul' },
    Utilities: { formatDate: (d, z, f) => { const k = new Date(d.getTime() + 32400000), i = k.toISOString(); if (f === 'H') return String(k.getUTCHours()); if (f === 'yyyyMMdd') return i.slice(0, 10).replace(/-/g, ''); if (f === 'u') return String(k.getUTCDay() || 7); if (f === 'yyyy-MM-dd') return i.slice(0, 10); return i.slice(0, 16).replace('T', ' '); } },
    CacheService: { getScriptCache: () => ({ get: cg, getAll: (ks) => { const r = {}; ks.forEach(k => { const v = cg(k); if (v != null) r[k] = v; }); return r; }, put: (k, v, s) => { W.cache[k] = { v: String(v), till: W.now + (s || 600) * 1000 }; }, remove: (k) => { delete W.cache[k]; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), getProperties: () => ({ ...props }), setProperty: (k, v) => { if (Buffer.byteLength(String(v)) > 9216) throw new Error('속성 한 칸 9KB 넘음 ' + k); props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
    getDefaultFolder: () => fo('ROOT'), MY_SHEET_ID: 'MYSHEET', WORK_SHEET_ID: 'WORKSHEET',
    work_getCases: () => { cnt.cases++; return { cases: W.cases }; }, awCases_: () => W.cases, awVirtual_: () => false, akReadCase_: (id) => W.cases.find(c => c.id === id),
    caseProcLoad_: (id) => clone(W.svs[id] || {}), caseProcPatch_: (id, fn) => { fn(W.svs[id] || (W.svs[id] = {})); }, caseProcLogTo_: (s, e) => { (s.workLog = s.workLog || []).push(e); }, caseProcHypTextsForget_: () => {},
    cpWatchFiles_: (c) => { cnt.walk++; return walk(c.폴더ID, '', []); }, t6PrereadDirectOn_: () => true, cpFlowQueueAdd_: (id, w, k) => W.flows.push(id),
    cpNexPrereadWake_: (c) => { (W.wakes = W.wakes || []).push(c.id); return { read: 0, files: 0, won: 0 }; }, cpLedgerStaleRun_: () => [], cpNexQuestionRun_: () => '', cpFlowQueueRun_: () => [], cpNexMomentRun_: () => [],
    cpFirstPassOne_: (c) => { W.first.push(c.id); if (W.slowFirst) W.now += W.slowFirst; return c.사건명; }, nfEumScan_: () => { cnt.eum++; return []; }, uwReadDay_: (p, pre, d) => (W.rt && W.rt[d]) || {},
    caseProcParsed_: () => ({ sg: [] }), t6OcrMemWrite_: () => ({}), tc_docText_: () => '글자', docBundleCuts_: () => [], TC_NO_NEW_OCR_: false, tcRenameSuggest_: () => null, tcMemCarry_: () => {}, caseProcRenameApply_: () => ({ done: [] }) };
  vm.createContext(ctx);
  const P = picker(o.old ? OLD : CODE);
  const parts = [P.v(/^var CASEPROC_SKIP_DIR_RE_/), P.v(/^var CP_PREREAD_SINCE_/), P.v(/^var CP_WATCH_PENDING_/), P.v(/^var CASEPROC_IMAGE_RE_/), P.v(/^var T6_OCRMEM_FILE_/),
    ...['tcBlandName_', 'caseProcScanBase_', 'caseProcScanSerial_', 'caseProcFolderRule_', 'caseIsFiledReturnFolder_', 'tcIsSubmitDir_', 'caseProcRefDirName_', 'tcIsOrigPhotoDir_', 'tcFolderKey_', 'caseClosed_', 'caseProcNow_', 'cpNexWroteSame_',
      'cpWatchCaseOf_', 'cpWatchPending_', 'cpPrereadInCases_', 't6CaseFolderOf_', 'cpWatchCase_', 'cpWatchTick_', 'cpPrereadTick', 'cpGap_', 'cpFirstPassScan_', 'caseProcDirKind_', 'caseProcFileRule_', 'caseProcIsIntakeMemo_'].map(x => P.fn(x)),
    TIDY, picker(BGQ).fn('runLease_'), o.old ? '' : SLIM];
  vm.runInContext(parts.join('\n'), ctx);
  W.R = (s) => vm.runInContext(s, ctx);
  if (o.off) props.TS_OFF = o.off;
  props[BF] = JSON.stringify({ done: true });
  W.folder('ROOT', '고객사건', null); W.folder('OUT', '딴 폴더', null); W.folder('CASE', '가상갑_양도', 'ROOT'); W.folder('SUB', '제출자료', 'CASE'); W.folder('REP', '보고서', 'CASE'); W.folder('CASE2', '가상을_증여', 'ROOT');
  for (let i = 0; i < 6; i++) W.file('A' + i, '계약서 ' + i + '.pdf', 'SUB', { mod: T('09:00:00', '20'), cre: T('09:00:00', '20') });
  W.file('B0', '의뢰서.md', 'CASE2', { mod: T('09:00:00', '20'), cre: T('09:00:00', '20'), mime: 'text/markdown' });
  W.file('X0', '딴 서류.pdf', 'OUT', { mod: T('09:00:00', '10'), cre: T('09:00:00', '10') });
  props.cp_preread_since = String(W.now - 60000); props.cp_drive_chg_token = String(W.log.length + 1);
  ['C1', 'C2'].forEach(id => ctx.cpWatchCase_(W.cases.find(c => c.id === id), {})); // 처음 대조
  props.TS_FP_IDS = 'C1,C2'; W.flows.length = 0; Object.keys(cnt).forEach(k => { cnt[k] = 0; });
  W.tick = (m) => { W.now += (m || 1) * 60000; W.R('TS_RUN_ALIVE_ = 0; typeof TS_RUN_ !== "undefined" && (TS_RUN_ = { folders: {}, cases: null, casesAt: 0 })'); W.R('cpPrereadTick()'); };
  W.run = (k) => { for (let i = 0; i < k; i++) W.tick(1); };
  W.seen = (id) => (W.svs[id].fileChanges || []).map(x => x.kind + ':' + x.id + ':' + x.dir).sort();
  W.fpOk = (id) => { const c = W.cases.find(x => x.id === id), now = {}; walk(c.폴더ID, '', []).forEach(f => { now[f.id] = [f.name, f.dir, f.size, f.modified].join('|'); }); const fp = {}; Object.entries(W.svs[id].fileFp).forEach(([k, v]) => { fp[k] = [v.n, v.d, v.s, v.m].join('|'); }); const s = (x) => JSON.stringify(Object.entries(x).sort()); return s(now) === s(fp); };
  return W;
}

// ① 같은 일을 예전 길과 새 길에
const both = [['새 서류', w => w.file('N1', '등기부.pdf', 'SUB')], ['고침', w => w.edit('A1', { size: 2000 })], ['스캔 시각이 옛 파일이 들어옴', w => w.file('N2', '초본.pdf', 'SUB', { mod: T('08:00:00', '01') })],
  ['글 파일(의뢰서) 고침', w => w.edit('B0', { size: 1500 })], ['다른 폴더에서 옮겨 넣음(시각 옛 것)', w => w.edit('X0', { parent: 'SUB' })], ['사건 맨 위에 새 서류', w => w.file('N3', '메모.pdf', 'CASE2')],
  ['두 사건에 하나씩', w => { w.file('N4', '가.pdf', 'SUB'); w.file('N5', '나.pdf', 'CASE2'); }], ['사건 폴더 밖 파일', w => w.file('N6', '밖.pdf', 'OUT')], ['GAS 기록 파일(_)', w => w.file('N7', '_기록.json', 'CASE', { mime: 'application/json' })]];
console.log('— ① 예전 길과 새 길이 같은 변동을 적는지' + (OLD ? '(예전 판 코드로)' : '(TS_OFF=all)'));
both.forEach(([name, act]) => {
  const a = world(OLD ? { old: true } : { off: 'all' }), b = world(); [a, b].forEach(w => { w.tick(); act(w); w.run(5); });
  const s = (w) => JSON.stringify([w.seen('C1'), w.seen('C2')]);
  ok(s(a) === s(b) && b.fpOk('C1') && b.fpOk('C2'), name + ' → ' + s(b) + (s(a) === s(b) ? '' : '  ≠ 예전 ' + s(a)));
});

console.log('— ② 새 길만의 것(폴더째 옮김·버림)');
{ const w = world(); w.tick(); w.folder('MV', '추가서류', 'OUT'); w.file('M1', 'ㄱ.pdf', 'MV', { mod: 1, cre: 1 }); w.file('M2', 'ㄴ.pdf', 'MV', { mod: 1, cre: 1 }); w.run(4); w.moveFolder('MV', 'SUB'); w.run(5);
  ok(w.seen('C1').length === 2 && w.fpOk('C1'), '폴더째 옮겨 넣으면 안의 서류 둘을 바로 앎 ' + w.seen('C1'));
  w.moveFolder('MV', 'CASE2'); w.run(5); ok(w.fpOk('C1') && w.fpOk('C2'), '다른 사건으로 폴더를 옮기면 두 사건 기록이 모두 맞음');
  w.edit('A2', { trashed: true }); w.run(4); ok(w.seen('C1').some(x => /^없어짐:A2/.test(x)) && w.fpOk('C1'), '버린 서류는 없어짐으로'); }

console.log('— ③ 잇달아 들어오면 2분 조용할 때 한 번, 길어도 10분');
{ const w = world(); w.tick(); for (let i = 0; i < 5; i++) { w.file('Q' + i, i + '번.pdf', 'SUB'); w.tick(); } const mid = w.flows.length; w.run(3);
  ok(mid === 0 && w.flows.length === 1 && w.seen('C1').length === 5, '5분 동안 다섯 장 → 도는 동안 ' + mid + '번, 조용해진 뒤 ' + w.flows.length + '번에 다섯 장 모두');
  ok(w.cnt.walk === 0, '사건 폴더 전체를 걷지 않음(' + w.cnt.walk + ')'); ok(!w.props.TS_QUIET, '줄이 비움');
  const v = world(); v.tick(); let at = 0; for (let i = 0; i < 14; i++) { v.file('Q' + i, i + '번.pdf', 'SUB'); v.tick(); if (!at && v.flows.length) at = i; } v.run(4);
  ok(at >= 9 && at <= 11 && v.seen('C1').length === 14 && v.fpOk('C1'), '쉬지 않고 들어와도 약 10분째(' + at + '분)에 한 번, 끝내 열네 장 모두');
  const u = world(); u.tick(); for (let i = 0; i < 60; i++) u.file('L' + i, '아주 긴 한글 이름의 서류 번호 ' + i + '.pdf', 'SUB'); u.run(4); ok(u.seen('C1').length === 60 && u.fpOk('C1'), '한꺼번에 60장도 빠짐없이(속성 한 칸 한도 안)'); }

console.log('— ④ 안 될 때');
{ const w = world(); w.tick(); w.chgFail = true; w.file('E1', '오류중.pdf', 'SUB'); w.run(5); ok(w.seen('C1').some(x => /E1/.test(x)), '바뀐 것 목록이 안 돼도 예전 두 검색으로 알아챔'); ok(w.cnt.search > 0, '예전 검색을 씀');
  w.edit('X0', { parent: 'SUB' }); w.run(3); w.chgFail = false; w.run(5); ok(w.seen('C1').some(x => /X0/.test(x)) && w.fpOk('C1'), '목록이 돌아오면 그사이 옮겨 넣은 것도 잡음');
  const v = world(); v.tick(); delete v.props.cp_drive_chg_token; v.file('E2', '표없음.pdf', 'SUB'); v.run(5); ok(v.seen('C1').some(x => /E2/.test(x)) && v.props.cp_drive_chg_token, '자리 표가 없으면 예전 길로 알아채고 자리 표를 새로 받음');
  const z = world(); z.chgFail = true; z.run(24); z.chgFail = false; z.file('E3', '열번뒤.pdf', 'SUB'); z.run(5); ok(z.seen('C1').some(x => /E3/.test(x)) && z.fpOk('C1'), '스무 번 넘게 실패한 뒤에도 다시 이어짐');
  ['chg', 'quiet', 'night', 'slow'].forEach(k => { const o = world({ off: k }); o.tick(); o.file('S', '스위치.pdf', 'SUB'); o.run(5); ok(o.seen('C1').length === 1 && o.fpOk('C1'), '스위치 ' + k + '만 꺼도 알아챔'); }); }

console.log('— ⑤ 돌아가며 보기에서야 드러난 것 세기');
{ const w = world(); w.tick(); w.files.H1 = { id: 'H1', name: '몰래.pdf', parent: 'SUB', mod: 5, cre: 5, mime: 'application/pdf', size: 9, desc: '', trashed: false }; w.noSweep = false; w.run(45);
  ok(w.seen('C1').some(x => /H1/.test(x)), '목록에 안 뜬 서류도 돌아가며 보기가 잡음'); ok(/1건\(가상갑 양도\)/.test(w.R('ts_briefLine_()')), '아침 브리핑 줄: ' + w.R('ts_briefLine_()'));
  const v = world(); v.noSweep = false; v.file('H2', '보통.pdf', 'SUB'); v.run(45); ok(v.R('ts_briefLine_()') === '', '제때 잡은 것은 세지 않음'); }

console.log('— ⑥ 진행 사건 훑기·이음챗 훑기');
{ const w = world(); w.run(60); ok(w.first.length === 0, '낮 한 시간 동안 첫 바퀴 훑기 0번'); ok(w.cnt.eum <= 1, '새 글 없으면 이음챗 훑기 한 시간에 한 번(' + w.cnt.eum + ')'); const e0 = w.cnt.eum;
  w.files.MYSHEET = { id: 'MYSHEET', name: '창구', parent: 'OUT', mod: 1, cre: 1, mime: 'application/vnd.google-apps.spreadsheet', size: 0, trashed: false }; w.log.push('MYSHEET'); w.run(4); ok(w.cnt.eum === e0 + 1, '이음챗 시트가 바뀌면 곧 훑음');
  w.files.WORKSHEET = { ...w.files.MYSHEET, id: 'WORKSHEET' }; w.folder('CASE3', '가상병_상속', 'ROOT'); w.file('Z1', '새 사건 서류.pdf', 'CASE3'); w.cases.push({ id: 'C3', 사건명: '가상병 상속', 상태: '진행', 폴더ID: 'CASE3' }); w.log.push('WORKSHEET'); w.run(5);
  ok(w.first.length >= 1 && w.first.every(x => x === 'C3'), '새로 진행이 된 사건만 첫 바퀴 ' + w.first); w.first.length = 0;
  w.now = T('00:10:00', '30') + 86400000; w.run(30); ok(['C1', 'C2', 'C3'].every(x => w.first.filter(y => y === x).length === 1), '밤엔 진행 사건 모두 한 번씩 ' + w.first);
  const v = world(); v.slowFirst = 200000; v.now = T('00:10:00', '30') + 86400000; v.run(6); ok(['C1', 'C2'].every(x => v.first.filter(y => y === x).length === 1), '시간이 모자라 못 본 사건은 다음 틱에 이어서 ' + v.first); }

console.log('— ⑦ 하루 300분 넘으면 밤 3분에 한 번');
{ const night = (min) => { const w = world(); w.props.TS_BORN = '20261129'; w.rt = { 20261130: { t: [1, min * 60000] } }; w.now = T('00:10:00', '30') + 86400000; w.tick(); w.cnt.chg = 0; w.run(30); return w; };
  const a = night(320), b = night(250); ok(a.props.TS_SLOW === '1' && a.cnt.chg === 10, '320분이면 켜짐 — 30분에 ' + a.cnt.chg + '번'); ok(!b.props.TS_SLOW && b.cnt.chg === 30, '250분이면 그대로 — 30분에 ' + b.cnt.chg + '번');
  a.file('D1', '밤 서류.pdf', 'SUB'); a.run(8); ok(a.seen('C1').some(x => /D1/.test(x)), '밤에 들어온 서류도 8분 안에 앎'); a.now = T('09:00:00', '30') + 86400000; a.cnt.chg = 0; a.run(10); ok(a.cnt.chg === 10, '낮엔 1분마다 그대로'); }

console.log('— ⑧ 드라이브 묻는 횟수(조용한 한 시간 / 서류 열 장)');
{ const f = (o) => { const w = world(o); w.run(60); const q = { ...w.cnt }; for (let i = 0; i < 10; i++) { w.file('K' + i, i + '.pdf', 'SUB'); w.tick(); } w.run(4); return [q, w.cnt, w.flows.length]; };
  const a = f({ off: 'all' }), b = f(), s = (c) => c.list + c.chg + c.search + c.get; console.log('   예전 ' + s(a[0]) + '번 → 새 ' + s(b[0]) + '번 · 폴더 전체 걷기 ' + a[1].walk + ' → ' + b[1].walk + ' · 장부 다시 적기 ' + a[2] + ' → ' + b[2]);
  ok(s(b[0]) <= s(a[0]) / 2 && b[1].walk < a[1].walk && b[2] < a[2], '반 아래로 줄어듦'); }
console.log(fail ? '\n실패 ' + fail + ' / ' + n : '\n모두 통과 ' + n); process.exit(fail ? 1 : 0);
