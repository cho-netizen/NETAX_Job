// 「답하실 것」(확인조치사항) 가르기 시험 — 넥스 사건 메모와 세무사님이 답하실 것이 섞이지 않는지(2026-12-31). 이름은 모두 가상.
//  node tools/followup-check.js   (망·드라이브를 쓰지 않음)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
let FILE = '';
const file = { getBlob: () => ({ getDataAsString: () => FILE }), setContent: t => { FILE = t; }, getId: () => 'f1', getName: () => '확인조치사항.md', getLastUpdated: () => new Date(), isTrashed: () => false };
const ctx = vm.createContext({ console, sanitizeDriveId_: x => x, PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'f1', setProperty() {} }) }, DriveApp: { getFileById: () => file },
  Utilities: { formatDate: () => '2026-12-31' }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) } });
vm.runInContext(fs.readFileSync(path.join(G, 'Followup.js'), 'utf8'), ctx);
FILE = ['# 확인', '## 결정할 것', '- [ ] 정할 것 하나', '- [ ] 답하신 것', '  - 💬 세무사님(2026-12-01): 그래라', '- [x] 끝난 것 (2026-12-01 완료)', '', '## 가나다 양도',
  '- [ ] [넥스] 가나다 신고기한 2027-02-01 (2026-12-01 추가)', '- [ ] [넥스] [여쭘] 가나다 수임 범위를 넓힐지 (2026-12-01 추가)', '- [ ] [넥스] 가나다 계약서 받기 (2026-12-02 추가)', '  - 💬 Claude(2026-12-03): 여쭐 것이 있습니다', ''].join('\n');
let r = ctx.followupGet_();
ok(r.asks === 3, '답하실 것 = 정할 것·[여쭘]·Claude가 되물은 줄 — ' + r.asks);
ok(r.memos === 1 && r.waitingClaude === 1 && r.open === 5 && r.closed === 1, '메모 1·Claude 차례 1·열림 5·끝남 1');
ok(r.asks + r.memos + r.waitingClaude === r.open, '열린 줄은 셋 가운데 꼭 한 곳(사라지는 줄 없음)');
const before = FILE;
r = ctx.followupChange_({ text: '[넥스] 가나다  신고기한 2027-02-01', section: '가나다 양도' }, 'add'); ok(!r.success && r.dup && FILE === before, '같은 줄은 다시 적지 않음');
r = ctx.followupChange_({ text: '가나다', why: '들어옴' }, 'nexdone'); ok(!r.success && FILE === before, '짧은 글로는 닫지 않음');
r = ctx.followupChange_({ text: '정할 것 하나', why: '끝' }, 'nexdone'); ok(!r.success && FILE === before, '세무사님 줄은 넥스가 닫지 못함');
r = ctx.followupChange_({ text: '가나다 신고기한' }, 'nexdone'); ok(!r.success && FILE === before, '까닭 없이는 닫지 않음');
r = ctx.followupChange_({ text: '가나다 신고기한', why: '접수증 확인' }, 'nexdone'); ok(r.success && r.memos === 0 && r.closed === 2 && /- \[x\] \[넥스\] 가나다 신고기한.*끝남: 접수증 확인 \(2026-12-31 완료\)/.test(FILE), '끝난 메모를 까닭과 함께 닫음');
ok(FILE.split('\n').filter((l, i) => l !== before.split('\n')[i]).length === 1, '그 줄 말고는 그대로');
r = ctx.followupChange_({ text: '[넥스] 가나다 신고기한 2027-02-01', section: '가나다 양도' }, 'add'); ok(r.success && r.memos === 1, '닫힌 줄과 같아도 새로 적을 수 있음');
// 넥스 도구 — Code.js의 followup_note 갈래를 그대로 떼어 돌림
const code = fs.readFileSync(path.join(G, 'Code.js'), 'utf8').replace(/\r\n/g, '\n'), a = code.indexOf("if (block.name === 'followup_note')"), z = code.indexOf('// [2026.11.12] 건전세정 사례 모음', a);
const run = vm.runInContext('(function (block) {' + code.slice(a, z) + '\n})', ctx), call = i => JSON.parse(run({ name: 'followup_note', id: 't', input: i }).content);
let o = call({ text: '라마바 등기부 받기 2027-01-10', section: '라마바' }); ok(o.ok && o.같은절_열린줄.length === 1 && ctx.followupGet_().asks === 3, '받을 서류는 답하실 것에 안 보탬');
o = call({ text: '라마바 분납할지', section: '라마바', ask: true }); ok(o.ok && ctx.followupGet_().asks === 4, '정하실 것(ask)만 답하실 것에');
o = call({ text: '가상갑 기한', section: '가상3차' }); ok(!o.ok, '가상 사건은 안 적음');
o = call({ do: 'done', text: '라마바 등기부 받기', why: '들어옴' }); ok(o.ok && o.닫음, '넥스가 도구로 닫음');
ok(/fu\.asks/.test(fs.readFileSync(path.join(G, 'Briefing.js'), 'utf8')), '아침 브리핑도 답하실 것만 셈');
// 보류·완료·취소 사건의 넥스 줄은 빼고, 진행으로 바꾸면 도로 나옴
FILE = ['## 가나다(라마바)_상속_세무조사', '- [ ] [넥스] 회신기한 2026-11-30', '## 사후관리', '- [ ] [넥스] 사아자 등기부 받기', '- [ ] [넥스] 모르는이 서류', '- [ ] [넥스] [여쭘] 가나다 집행정지', '- [ ] 가나다 세무사님 줄', ''].join('\n');
const keep = FILE; let CS = [{ 사건명: '가나다(라마바)_상속_세무조사', 고객명: '가나다', 상태: '보류' }, { 사건명: '사아자(사아자)_양도_신고', 상태: '완료' }, { 사건명: '사아자(사아자)_증여_신고', 상태: '진행' }];
ctx.awCases_ = () => CS; r = ctx.followupGet_();
ok(r.rests === 2 && r.memos === 2 && r.asks === 1, '보류 사건 줄 둘만 빠짐(진행 사건이 하나라도 있거나 모르는 사건·세무사님 줄은 그대로) — ' + [r.rests, r.memos, r.asks]);
CS[0].상태 = '진행'; r = ctx.followupGet_(); ok(r.rests === 0 && r.memos === 3 && r.asks === 2 && FILE === keep, '진행으로 바꾸면 도로 나오고 파일은 그대로');
ctx.awCases_ = () => { throw new Error('시트 막힘'); }; r = ctx.followupGet_(); ok(r.success && r.rests === 0 && r.memos === 3, '사건 목록을 못 읽으면 모두 보임');
console.log('followup-check: 통과 ' + pass + ' · 실패 ' + fail); process.exit(fail ? 1 : 0);
