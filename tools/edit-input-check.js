// [2026-12-29] 넥스 파일 부분 고치기(edit_drive_file) 입력 이름표 시험 — node tools/edit-input-check.js [서버 폴더]
//  old_str·new_str로 넣어도 고쳐지는지 · 새 글이 아예 없으면 지우지 않는지 · 예규 문이 바뀐 이름으로도 걸리는지. 드라이브는 흉내.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = process.argv[2] || path.join(__dirname, '..', 'gs-backend');
const src = fs.readFileSync(path.join(G, 'Code.js'), 'utf8').replace(/\r\n/g, '\n');
const cut = n => { const i = src.indexOf('\nfunction ' + n + '('); return i < 0 ? '' : src.slice(i + 1, src.indexOf('\n}\n', i) + 2); };
let body = '';
const file = { getName: () => '종합검토서.md', getId: () => 'F1', getBlob: () => ({ getDataAsString: () => body }), setContent: s => { body = s; }, getParents: () => ({ hasNext: () => false }) };
const box = { console, String, JSON, DriveApp: { getFileById: id => { if (id !== 'F1') throw new Error('없음'); return file; } }, aiSaveCanOverwrite_: () => true, withLock_: (ms, f) => f(), aiSaveBackupPrev_: () => false,
  nrLockGuard_: (f, t) => ({ text: t, back: [] }), nrNorm_: s => s, nrLockNote_: () => '' };
vm.createContext(box);
vm.runInContext(cut('editInputFix_') + cut('toolEditDriveFile_'), box);
vm.runInContext(fs.readFileSync(path.join(G, 'NtsSets.js'), 'utf8'), box);
let ok = 0, bad = 0;
const t = (n, v, more) => { if (v) ok++; else { bad++; console.log('✗ ' + n + (more ? ' — ' + JSON.stringify(more) : '')); } };
const run = inp => { body = '가 나 다'; const r = box.toolEditDriveFile_(inp, {}); return { r, body }; };
let x = run({ fileId: 'F1', old_text: '나', new_text: '라' }); t('바른 이름표는 그대로', x.body === '가 라 다', x);
x = run({ fileId: 'F1', old_str: '나', new_str: '라' }); t('old_str·new_str', x.body === '가 라 다', x);
x = run({ fileId: 'F1', old_text: '', old_str: '나', new_text: '라' }); t('old_text가 빈 글이고 old_str만 있음', x.body === '가 라 다', x);
x = run({ fileId: 'F1', old_text: '나', old_str: '다', new_text: '라', new_str: '마' }); t('둘 다 있으면 바른 이름표를 씀', x.body === '가 라 다', x);
x = run({ fileId: 'F1', old_text: '나' }); t('새 글이 없으면 지우지 않고 거절', x.body === '가 나 다' && /new_text/.test(x.r.error || ''), x);
x = run({ fileId: 'F1', old_text: '나 ', new_text: '' }); t('빈 새 글을 주면 지움', x.body === '가 다', x);
x = run({ fileId: 'F1', new_text: '라' }); t('원래 글이 없으면 거절하며 이름표를 알려 줌', x.body === '가 나 다' && /old_text.*new_text/.test(x.r.error || ''), x);
// 문 앞에서 이름표를 맞추는지 — 실제 부르는 차례(Code.js)에서 그 줄이 문보다 먼저
const iFix = src.indexOf("if (block.name === 'edit_drive_file') editInputFix_(block.input)"), iGate = src.indexOf('ntxToolGate_(block, nxCaseId_, messages)');
t('예규 문보다 먼저 이름표를 맞춤', iFix > 0 && iFix < iGate, { iFix, iGate });
let seen = null; box.ntxGate_ = (c, n, text) => { seen = text; return { 돌려보냄: '막음' }; };
const block = { id: 'u', name: 'edit_drive_file', input: { fileId: 'F1', old_str: '나', new_str: '새 글' } };
if (box.editInputFix_) box.editInputFix_(block.input);
const g = box.ntxToolGate_(block, 'C', []); t('바뀐 이름으로 와도 예규 문이 새 글을 봄', seen === '새 글' && g && g.back, { seen });
console.log((bad ? '✗ ' + bad + ' 실패 · ' : '') + ok + ' 통과'); process.exit(bad ? 1 : 0);
