// [2026-12-01] 저절로 정리 줄에 오르는 길 시험 — 세무사님 「한 사건의 제출자료 폴더를 봐라 … 전혀 정리가 되어 있지 않다」
//  가상갑 사건과 같은 모양(「제출자료」에 숫자 이름 PDF 9개, 수정 시각은 스캔한 16:22~17:03·들어온 때는 17:23)을 드라이브 흉내 위에 만들고,
//  진짜 서버 코드(1분 틱 cpPrereadTick·서류 변동 감시 cpWatchCase_/cpWatchTick_·AutoTidy.js 전부)를 돌려
//  ① 만든 시각 검색 ② 감시가 찾은 새 파일 ③ 처음 대조 ④ 배포 뒤 한 번 훑기 ⑤ 돌아보기(넥스 안 깨움) ⑥ 2분 뒤 이름 바꾸기·나누기 맡김 까지 본다.
//  쓰는 법: node tools/tidy-watch-check.js   (고치기 전 판으로: TIDY_SRC_DIR=옛 gs-backend 폴더)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.TIDY_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

// ── 서버 코드에서 함수 꺼내기(맨 앞 줄 「function 이름(」 ~ 맨 앞 「}」)
const CODE = fs.readFileSync(path.join(G, 'Code.js'), 'utf8').split('\n');
function pick(name) {
  const i = CODE.findIndex(l => l.startsWith('function ' + name + '('));
  if (i < 0) throw new Error('함수 없음: ' + name);
  if (/\}\s*(\/\/.*)?$/.test(CODE[i]) && (CODE[i].match(/\{/g) || []).length === (CODE[i].match(/\}/g) || []).length) return CODE[i];
  let j = i + 1; while (j < CODE.length && CODE[j].replace(/\r$/, '') !== '}') j++;
  return CODE.slice(i, j + 1).join('\n');
}
function pickVar(re) { const l = CODE.find(x => re.test(x)); if (!l) throw new Error('없음 ' + re); return l; }

// ── 드라이브 흉내
const T = (s) => new Date('2026-11-30T' + s + '+09:00').getTime();
let NOW = T('17:24:00');
const files = {}, folders = {};
function mkFolder(id, name, parent) { folders[id] = { id, name, parent }; return folders[id]; }
function mkFile(id, name, parent, mod, cre, mime) { files[id] = { id, name, parent, mod, cre, mime: mime || 'application/pdf', desc: '', trashed: false }; return files[id]; }
const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
function folderObj(id) { const f = folders[id]; if (!f) throw new Error('폴더 없음 ' + id); return {
  getId: () => id, getName: () => f.name, getParents: () => iter(f.parent ? [folderObj(f.parent)] : []),
  getFiles: () => iter(Object.values(files).filter(x => x.parent === id && !x.trashed).map(x => fileObj(x.id))),
  getFolders: () => iter(Object.values(folders).filter(x => x.parent === id).map(x => folderObj(x.id))) }; }
function fileObj(id) { const f = files[id]; if (!f) throw new Error('파일 없음 ' + id); return {
  getId: () => id, getName: () => f.name, getMimeType: () => f.mime, getLastUpdated: () => new Date(f.mod), getSize: () => 1000,
  getParents: () => iter([folderObj(f.parent)]), getDescription: () => f.desc, setDescription: (d) => { f.desc = d; },
  setName: (n) => { f.name = n; } }; }
mkFolder('ROOT', '고객사건', null);
mkFolder('CASE', '시험사건_양도_신고', 'ROOT');
mkFolder('SUB', '제출자료', 'CASE'); mkFolder('REP', '보고서', 'CASE'); mkFolder('UND', '_신고제출', 'CASE');
const scans = [['20261130171553', '17:03:35', 3], ['20261130171349', '17:01:00', 1], ['20261130164412', '16:31:29', 1], ['20261130164241', '16:30:00', 2], ['20261130163952', '16:27:11', 2],
  ['20261130163928', '16:26:42', 1], ['20261130163648', '16:24:00', 1], ['20261130163631', '16:23:43', 1], ['20261130163448', '16:22:05', 2]];
scans.forEach((s, i) => mkFile('P' + i, s[0] + '.pdf', 'SUB', T(s[1]), T('17:23:4' + i)));
mkFile('MD', '의뢰서_양도신고.md', 'CASE', T('17:00:00'), T('17:00:00'), 'text/markdown');
mkFile('JPG', '보고서그림.jpg', 'UND', T('16:00:00'), T('17:23:50'), 'image/jpeg'); // 밑줄 폴더 — 정리 대상 아님

// 드라이브 검색 흉내 — DriveApp.searchFiles(수정 시각) · Drive.Files.list(v3, 만든 시각)
const iso2ms = (q, key) => { const m = q.match(new RegExp(key + " > '([^']+)'")); return m ? Date.parse(m[1]) : null; };
const DriveApp = { getFileById: fileObj, getFolderById: folderObj,
  searchFiles: (q) => { const t = iso2ms(q, 'modifiedDate'); return iter(Object.values(files).filter(f => !f.trashed && f.mod > t).map(f => fileObj(f.id))); } };
const Drive = { Files: { list: (o) => { const t = iso2ms(o.q, 'createdTime'); if (t == null) throw new Error('잘못된 검색'); return { files: Object.values(files).filter(f => !f.trashed && f.cre > t).map(f => ({ id: f.id, modifiedTime: new Date(f.mod).toISOString() })) }; } } };

// ── 사건 기록부 흉내
const svs = {}; const clone = (o) => JSON.parse(JSON.stringify(o));
const cases = [{ id: 'C1', 사건명: '가상갑 양도', 고객명: '가상갑', 상태: '진행', 폴더ID: 'CASE' }];
const props = {}, cache = {}, wakes = [], flows = [];
// 감시 대상 파일 목록 — 사건 폴더 아래 모두(dir = 경로)
function walk(fid, dir, out) {
  Object.values(files).filter(f => f.parent === fid && !f.trashed).forEach(f => out.push({ id: f.id, name: f.name, dir, size: 1000, modified: f.mod, mimeType: f.mime, kind: /^_/.test(f.name) ? 'system' : 'doc' }));
  Object.values(folders).filter(x => x.parent === fid).forEach(x => walk(x.id, dir ? dir + '/' + x.name : x.name, out));
  return out;
}
// 이름 짐작(tcRenameSuggest_ 흉내) — 서류 종류를 아는 파일만, 하나는 모름
const KIND = { P1: '등기사항전부증명서', P2: '매매계약서', P5: '주민등록초본', P6: '취득세영수증', P7: '법무사정산서' };

const ctx = {
  console: { log: () => {} }, JSON, Math, Object, Array, String, Number, RegExp, Error, parseInt,
  Date: class extends Date { constructor(...a) { if (!a.length) super(NOW); else super(...a); } static now() { return NOW; } static parse(s) { return Date.parse(s); } },
  DriveApp, Drive,
  Session: { getScriptTimeZone: () => 'Asia/Seoul' },
  Utilities: { formatDate: (d) => new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ') },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
  getDefaultFolder: () => folderObj('ROOT'),
  work_getCases: () => ({ cases }), awCases_: () => cases, awVirtual_: () => false, akReadCase_: (id) => cases.find(c => c.id === id),
  caseProcLoad_: (id) => clone(svs[id] || {}), caseProcPatch_: (id, fn) => { const s = svs[id] || (svs[id] = {}); fn(s); },
  caseProcLogTo_: (sv, e) => { (sv.workLog = sv.workLog || []).push(e); }, caseProcHypTextsForget_: () => {},
  cpWatchFiles_: (c) => walk(c.폴더ID, '', []),
  t6PrereadDirectOn_: () => true, cpFlowQueueAdd_: (id, w, k) => flows.push(w),
  cpNexPrereadWake_: (c) => { wakes.push(c.id); return { read: 0, files: 0, won: 0 }; },
  cpLedgerStaleRun_: () => [], cpNexQuestionRun_: () => '', cpFirstPassScan_: () => '', cpFlowQueueRun_: () => [], cpNexMomentRun_: () => [],
  caseProcParsed_: (f) => { const n = scans.find((s, i) => 'P' + i === f.id); return n && n[2] > 1 ? { sg: Array.from({ length: n[2] }, (_, k) => [k, '서류' + (k + 1)]) } : { sg: [] }; },
  t6OcrMemWrite_: () => ({}),
  // [2026-12-10] 나누기 후보는 글자 전체로 본다(atSplitCand_) — 서류 여럿 든 스캔은 발급확인번호가 서류 수만큼, 한 장짜리는 하나
  tc_docText_: (f) => { const n = scans.find((s, i) => 'P' + i === f.id); const k = n ? n[2] : 1; return Array.from({ length: k }, (_, j) => '서류 본문 글자 ' + j + ' 발급확인번호: 1234-5678-9012-' + (1000 + j) + '\n여러 줄의 글자가 이어집니다 가나다라마바사').join('\n'); },
  docBundleCuts_: () => [], TC_NO_NEW_OCR_: false,
  tcRenameSuggest_: (c, f) => KIND[f.id] ? { name: KIND[f.id] + '_가상갑.pdf' } : null,
  tcMemCarry_: () => {},
  caseProcRenameApply_: (c, b) => ({ done: b.items.map(it => { files[it.id].name = it.newName; return { id: it.id, name: it.newName }; }) }),
};
vm.createContext(ctx);
const BF = (fs.readFileSync(path.join(G, 'AutoTidy.js'), 'utf8').match(/AT_BACKFILL_PROP_ = '([^']+)'/) || [])[1] || 'AUTOTIDY_BACKFILL_20261201'; // 배포 뒤 한 번 훑기 속성 이름(판마다 바뀜)
const parts = [
  pickVar(/^var CASEPROC_SKIP_DIR_RE_/), pickVar(/^var CP_PREREAD_SINCE_/), pickVar(/^var CP_WATCH_PENDING_/),
  ...['tcBlandName_', 'caseProcScanBase_', 'caseProcScanSerial_', 'caseProcFolderRule_', 'caseIsFiledReturnFolder_', 'tcIsSubmitDir_', 'caseProcRefDirName_', 'tcIsOrigPhotoDir_', 'tcFolderKey_',
    'caseClosed_', 'caseProcNow_', 'cpNexWroteSame_', 'cpWatchCaseOf_', 'cpWatchPending_', 'cpPrereadInCases_', 't6CaseFolderOf_', 'cpWatchCase_', 'cpWatchTick_', 'cpPrereadTick'].map(pick),
  fs.readFileSync(path.join(G, 'AutoTidy.js'), 'utf8')
];
{ // [2026-12-24] 겹침 막기 표시(BgQueue.js) — 고치기 전 판에는 없으니 있을 때만
  const bq = fs.readFileSync(path.join(G, 'BgQueue.js'), 'utf8').replace(/\r/g, ''), m = bq.match(/^function runLease_\([\s\S]*?^\}/m); if (m) parts.push(m[0]);
}
vm.runInContext(parts.join('\n'), ctx);
const R = (s) => vm.runInContext(s, ctx);
const Q = () => JSON.parse(props.AUTOTIDY_PENDING || '{}');
const tick = (at) => { NOW = T(at); delete cache.cp_preread_run; delete cache.cp_tick_front; return R('cpPrereadTick()'); };
// [2026.12.23 ㉡ 나] 돌아가며 보기는 10분에 한 사건 — 흉내 캐시는 시간이 안 흘러, 10분 지난 틱은 표시를 지우고 부른다
const tick10 = (at) => { delete cache.at_sweep_gap; return tick(at); };

// 감시가 이 사건을 처음 본 것은 사건 만들 때(17:14) — 그때 폴더는 비어 있었다(가상갑 기록과 같게)
svs.C1 = { fileFp: { MD: { n: '의뢰서_양도신고.md', d: '', s: 1000, m: T('17:00:00') } }, watch: { at: '2026-11-30 17:14', n: 1, first: true } };
props.cp_preread_since = String(T('17:22:00'));
props[BF] = JSON.stringify({ done: true }); // 이 시험(①~③)에서는 한 번 훑기를 끄고 본다

console.log('— ① 1분 틱: 스캔 시각이 옛 파일 9개가 17:23에 들어옴');
tick('17:24:00');
ok(Q().SUB, '「제출자료」 폴더가 정리 줄에 섬(만든 시각 검색 또는 감시)');
ok(!Q().UND, '밑줄 폴더(_신고제출)는 줄에 서지 않음');
const ch = (svs.C1.fileChanges || []).filter(x => x.kind === '새' && x.dir === '제출자료').length;
ok(ch === 9, '서류 변동 감시가 새 파일 9개를 앎 (' + ch + ')');

console.log('— ⑥ 2분 조용한 뒤 틱: 정리가 돎');
['17:25:00', '17:26:00', '17:27:00', '17:28:00'].forEach(tick); // 1분마다
const names = scans.map((s, i) => files['P' + i].name);
const renamed = names.filter(n => !/^\d{14}\.pdf$/.test(n)).length;
ok(renamed === 5, '종류를 아는 한 장짜리 5개 이름 바뀜 (' + renamed + '): ' + names.filter(n => !/^\d+\.pdf$/.test(n)).join(', '));
ok(files.P0.name === '20261130171553.pdf' && files.P3.name === '20261130164241.pdf', '종류 모르는 묶음은 이름 그대로(나누기 뒤에)');
const sq = Object.keys(svs.C1.autoSplitQ || {});
ok(sq.length === 4 && ['P0', 'P3', 'P4', 'P8'].every(k => sq.includes(k)), '서류 여럿 든 4개는 나누기 맡김 (' + sq.join(',') + ')');
const sno = svs.C1.autoSplitNo || {};
ok(['P1', 'P2', 'P5', 'P6', 'P7'].every(k => sno[k] && /서류 하나로 읽힘/.test(sno[k].why)), '[12-10] 한 장짜리 5개는 「안 나눔」과 까닭을 남김 (' + Object.keys(sno).join(',') + ')');
ok(/원래 이름: 20261130171349\.pdf/.test(files.P1.desc), '옛 이름은 파일 설명 칸에');
ok((svs.C1.autoTidy || []).filter(r => r.kind === 'rename').length === 5, '사건처리 기록에 정리 줄 5개');
ok(!Q().SUB, '정리한 폴더는 줄에서 내림');

console.log('— 다시 돌려도 그대로');
const before = JSON.stringify(names.map((_, i) => files['P' + i].name));
tick('17:30:00'); tick('17:33:00');
ok(JSON.stringify(scans.map((s, i) => files['P' + i].name)) === before, '이름이 또 바뀌지 않음');
ok(Object.keys(svs.C1.autoSplitQ || {}).length === 4, '나누기 맡김이 겹쳐 쌓이지 않음');

console.log('— ② 만든 시각 검색만으로(감시가 그 폴더를 안 볼 때도)');
Object.keys(props).forEach(k => { if (k !== BF) delete props[k]; });
props.cp_preread_since = String(T('17:40:00'));
mkFile('N1', 'KakaoTalk_20261130_174130.pdf', 'SUB', T('15:00:00'), T('17:41:00'));
const cw = ctx.cpWatchTick_; ctx.cpWatchTick_ = () => ({ cases: 0, changes: 0, woke: 0, deferred: 0, lines: [] }); vm.runInContext('cpWatchTick_ = this.cpWatchTick_', ctx);
tick('17:42:00');
ok(Q().SUB, '감시 없이도 만든 시각 검색이 폴더를 줄에 세움');
ctx.cpWatchTick_ = cw; vm.runInContext('cpWatchTick_ = this.cpWatchTick_', ctx);
 files.N1.trashed = true; // 다음 시험에 섞이지 않게

console.log('— ③ 감시가 처음 보는 사건(옮겨 넣어 두 시각 모두 옛 파일) + ⑤ 돌아보기');
delete props.AUTOTIDY_PENDING;
cases.push({ id: 'C2', 사건명: '옛 사건', 상태: '진행', 폴더ID: 'CASE2' });
mkFolder('CASE2', '김옛날_증여_신고', 'ROOT'); mkFolder('SUB2', '확보자료', 'CASE2');
mkFile('O1', 'IMG_2031.jpg', 'SUB2', T('09:00:00'), T('09:00:00'), 'image/jpeg');
mkFile('O2', '등기부등본_김옛날.pdf', 'CASE2', T('09:00:00'), T('09:00:00'));
props.cp_preread_since = String(T('17:50:00'));
const w0 = wakes.filter(x => x === 'C2').length;
tick10('17:51:00'); tick('17:51:30'); ok(!props.AUTOTIDY_PENDING || !JSON.parse(props.AUTOTIDY_PENDING).SUB2, '10분 안의 다음 틱은 돌아가며 보기를 건너뜀'); tick10('18:01:00'); // 진행 사건 둘을 돌아가며 — 10분 간격 두 번에 C2를 봄
ok(Q().SUB2, '처음 대조에서 뜻 없는 이름 사진이 든 폴더를 줄에 세움');
ok(!Q().CASE2, '뜻 있는 이름만 있는 폴더는 세우지 않음');
ok(wakes.filter(x => x === 'C2').length === w0, '돌아보기만 한 사건(바뀐 것 없음)에서는 넥스를 깨우지 않음');
mkFile('O3', '20260101_0001.pdf', 'SUB2', T('08:00:00'), T('08:00:00')); // 웹에서 옮겨 넣음 — 두 시각 모두 옛
delete props.AUTOTIDY_PENDING;
tick10('18:11:00'); tick10('18:21:00');
ok(Q().SUB2, '옮겨 넣은 파일도 돌아보기 감시가 찾아 줄에 세움');

console.log('— ④ 배포 뒤 한 번 훑기');
delete props.AUTOTIDY_PENDING; delete props[BF];
cases.push({ id: 'C3', 사건명: '예전에 들어온 사건', 상태: '진행', 폴더ID: 'CASE3' }, { id: 'C4', 사건명: '끝난 사건', 상태: '완료', 폴더ID: 'CASE4' });
mkFolder('CASE3', '박예전_양도_신고', 'ROOT'); mkFolder('SUB3', '제출자료', 'CASE3');
mkFile('B1', '20261120101010.pdf', 'SUB3', T('10:00:00'), T('10:00:00'));
mkFolder('CASE4', '최완료_양도_신고', 'ROOT'); mkFolder('SUB4', '제출자료', 'CASE4');
mkFile('B2', '20261001101010.pdf', 'SUB4', T('10:00:00'), T('10:00:00'));
svs.C3 = { fileFp: { B1: { n: '20261120101010.pdf', d: '제출자료', s: 1, m: T('10:00:00') } } };
svs.C4 = { fileFp: { B2: { n: '20261001101010.pdf', d: '제출자료', s: 1, m: T('10:00:00') } } };
const bf = R('atBackfillRun_(Date.now(), 270000)');
ok(Q().SUB3, '진행 사건에 이미 들어와 있던 숫자 이름 폴더를 줄에 (' + bf + ')');
ok(!Q().SUB4, '완료 사건은 손대지 않음');
ok(!Q().SUB, '이미 정리한 가상갑 폴더는 다시 세우지 않음');
ok(JSON.parse(props[BF]).done, '한 번 훑기 끝 표시');
delete props.AUTOTIDY_PENDING;
R('atBackfillRun_(Date.now(), 270000)');
ok(!Q().SUB3, '두 번째로 부르면 아무것도 안 함');

console.log(fail ? '\n실패 ' + fail : '\n모두 통과');
process.exit(fail ? 1 : 0);
