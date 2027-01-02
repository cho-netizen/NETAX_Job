// [2026-12-23 차례 4] netax.kr 창구 「받을 서류」·「내가 보낸 서류」 시험(EumDocs.js) — 흉내 시트·달력은 tools/eum-desk-check.js의 앞부분을 그대로 쓴다
//  계획서 7절 차례 4의 「확인」 칸 그대로. 실제 고객 이름·번호는 넣지 않는다. 쓰는 법: node tools/eum-docs-check.js
const fs0 = require('fs'), path0 = require('path');
const head = fs0.readFileSync(path0.join(__dirname, 'eum-desk-check.js'), 'utf8').split('// ①')[0];
new Function('require', '__dirname', 'process', head + `
let FID = 0, FILES = {};
ctx.__upd2 = p => { const c = CASES.find(x => x.id === p.id); if (!c) return { success: false, error: '없음' }; if (p.기대수정일 && p.기대수정일 !== c.수정일) return { success: false, conflict: true }; Object.assign(c, p); delete c.기대수정일; c.수정일 = 'v' + (Number(String(c.수정일).slice(1)) + 1); return { success: true, case: c }; };
ctx.__folder = k => ({ createFile: b => { const id = 'f' + (++FID); FILES[id] = { where: k, name: b.name }; return { getId: () => id }; } });
run("work_updateCase = __upd2; eumCaseUploadFolder_ = c => __folder('제출자료:' + c.id); eumLooseFolder_ = (r, h) => __folder('받은자리'); eumFiledToCase_ = () => {}; bkcal_eumTarget_ = bke_eumTarget_ = bk_regQueue_ = undefined; Utilities.newBlob = (b, m, n) => ({ name: n, getDataAsString: () => String(b) }); Utilities.base64Decode = x => x; eumDobGate_ = () => null; DriveApp = { getFileById: id => ({ getName: () => id, getBlob: () => ({ getBytes: () => [1], getContentType: () => 'application/pdf' }) }) }");
const ev = (id, label, o) => Object.assign({ id, source: 'requested', label, note: '', status: '미확보' }, o || {});
CLIENTS.push({ id: 'k1', 성명: '가나다', 전화번호: NAMES.a[1] }, { id: 'k2', 성명: '라마바', 전화번호: NAMES.b[1] });
CASES.push({ id: 'c1', 세목: 'inheritance', 업무유형: '신고', 고객ID: 'k1', 고객명: '가나다', 납세자: '가나다', 사건명: '가나다_상속_신고', 상태: '진행', 폴더ID: 'D1', 수정일: 'v1', 사건개요: { 고객추가ID목록: ['k2'] },
  증빙목록: [ev('e1', '사망진단서'), ev('e2', '금융거래내역'), ev('e3', '토지 매매계약서', { 제안: '규칙' }), ev('e4', '건물 매매계약서'), { id: 'e5', source: 'auto', label: '등기부', status: '확보됨' }] },
  { id: 'c2', 세목: 'gift', 업무유형: '신고', 고객ID: 'k1', 고객명: '가나다', 사건명: '가나다_증여_신고', 상태: '진행', 폴더ID: 'D2', 수정일: 'v1', 증빙목록: [ev('g1', '증여계약서')] });
for (const [k, c] of [['a', 'k1'], ['b', 'k2']]) run("(function () { var x = eumRoom_('r" + k + "'); x.room.고객ID = '" + c + "'; x.room.상태 = '고객'; eumPut_(x.sh, EUM_RH_, x.room); })()");
const docs = k => run('eumApi_ ? eumDocsPub_(' + au(k) + ') : null'), E = (c, i) => CASES.find(x => x.id === c).증빙목록.find(e => e.id === i);
const up = (k, o) => run('eumUpload_(' + au(k) + ', ' + J(Object.assign({ name: 'IMG_1.pdf', mime: 'application/pdf', b64: 'QUJD' }, o)) + ')'), shown = b => run('eumDocsShown_(' + J(b) + ')');
ok(run("eumCasesOf_('k1').own.length") === 2 && run("eumCasesOf_('k2').own.length") === 1, '준비: 공동 의뢰인도 자기 사건으로 봄');

let d = docs('a'); ok(d.ok && d.todo === 0 && !d.cases.length, '보내기 전엔 아무것도 안 보임(제안 포함) ' + J(d));
let r = shown({ pid: 'ra', caseId: 'c1', items: ['e1', 'e3', 'e5'], mid: 'm-req1' }); ok(r.success && r.shown === 2, '요청 둘 보냄(자동 증빙은 안 올림) ' + J(r));
ok(!E('c1', 'e3').제안, '보내신 항목은 제안 표시가 걷힘'); ok(E('c1', 'e2') && !E('c1', 'e2').보임, '안 보낸 항목 그대로');
d = docs('a'); ok(d.todo === 2 && d.cases.length === 1 && d.cases[0].items.every(x => x.state === 'todo'), '고객 목록 「아직」 둘 ' + J(d.cases));
ok(d.cases[0].name === '상속세 신고 — 가나다 님 사건', '고객이 알아보는 사건 이름 ' + d.cases[0].name);
ok(!/c1|제안|규칙|금융거래내역|등기부/.test(J(d.cases)), '사건 번호·제안·안 보낸 항목은 안 나감');
ok(docs('b').cases.length === 0, '공동 의뢰인 다른 방에는 안 보임');
r = shown({ pid: 'rb', caseId: 'c2', items: ['g1'] }); ok(!r.success, '그 방의 사건이 아니면 거절');

// 사건이 둘이어도 항목이 사건을 정한다 · 한 묶음은 한 번
r = up('a', { item: 'e1', batch: 'bb1' }); ok(r.ok && r.item === 1, '항목으로 내기 ' + J(r)); up('a', { item: 'e1', batch: 'bb1', name: 'IMG_2.pdf' });
ok(FILES.f1.where === '제출자료:c1' && FILES.f2.where === '제출자료:c1', '그 사건 제출자료로 ' + J(FILES));
ok(E('c1', 'e1').고객냄.length === 1 && E('c1', 'e1').고객냄[0].수 === 2 && E('c1', 'e1').status === '미확보' && !E('c1', 'e1').받음, '「냄」 한 줄·두 장, 확보완료·받음은 그대로 ' + J(E('c1', 'e1')));
d = docs('a'); ok(d.todo === 1 && d.cases[0].items.find(x => x.id === 'e1').state === 'sent', '고객 화면 「냄 · 확인 전」');
ok(d.mine.length === 2 && d.mine[0].item === '사망진단서' && d.mine[0].state === 'case', '내가 보낸 서류 ' + J(d.mine));
let m = run('eumRows_(EUM_M_, EUM_MH_).rows').filter(x => x.pid === 'ra' && x.누가 === 'c').slice(-1)[0]; ok(m.사건ID === 'c1', '글도 그 사건 꼬리표');
ok(run('eumFile_(' + au('a') + ", { id: '" + m.mid + "', idx: 1 })").ok, '자기가 낸 파일은 열림'); ok(!run('eumFile_(' + au('b') + ", { id: '" + m.mid + "', idx: 1 })").ok, '남이 낸 파일은 안 열림');

// 보통 파일 제출 — 사건 둘이면 받은 자리(예전 그대로), GAS가 종류를 맞추면 「냄」
r = up('a', { batch: 'bb2' }); ok(r.ok && !r.item && FILES.f3.where === '받은자리', '보통 제출은 예전 그대로');
run("eumEvMark_('c1', ['토지매매계약서'], " + NOW + ")"); const w3 = E('c1', 'e3').받음; if (w3) { d = docs('a'); ok(d.cases[0].items.find(x => x.id === 'e3').state === 'sent', 'GAS 맞춤 → 「냄 · 확인 전」'); } else { E('c1', 'e3').받음 = { via: '이음챗', at: '2026-12-21' }; ok(docs('a').cases[0].items.find(x => x.id === 'e3').state === 'sent', '「받음」 표시 → 「냄 · 확인 전」'); }
E('c1', 'e1').status = '확보됨'; d = docs('a'); ok(d.cases[0].items.find(x => x.id === 'e1').state === 'ok' && d.mine.filter(x => x.state === 'ok').length === 2, '「확보됨」 → 「확인함」·보낸 서류도 「확인함」');
CASES[0].증빙목록 = CASES[0].증빙목록.filter(e => e.id !== 'e3'); ok(!docs('a').cases[0].items.some(x => x.id === 'e3'), '세무사님이 지우시면 고객 목록에서도 사라짐');
r = up('a', { item: 'e3', batch: 'bb3' }); ok(r.ok && !r.item, '그 사이 지운 항목으로 내면 보통 파일로 받음');

// 요청 글 회수 · 방 머리 숫자 · 저장이 겹칠 때
shown({ pid: 'ra', caseId: 'c1', items: ['e2'], mid: 'm-req2' }); ok(docs('a').todo === 1, '둘째 요청'); let L = run("eumDocsLeft_(eumCasesOf_('k1').own, 'ra')"); ok(L.n === 2 && L.todo === 1 && L.sent === 0, '방 머리 숫자 ' + J(L));
run("eumDocsUnshow_('ra', ['m-req2'])"); ok(docs('a').todo === 0 && !docs('a').cases[0].items.some(x => x.id === 'e2'), '요청 글을 회수하면 걷힘'); ok(docs('a').cases[0].items.length === 1, '다른 글의 항목은 그대로');
const real = ctx.__upd2; let hits = 0; ctx.__upd3 = p => { if (!hits++) { CASES[0].증빙목록 = CASES[0].증빙목록.concat([ev('e9', '그사이 더한 서류')]); CASES[0].수정일 = 'v99'; } return real(p); }; run('work_updateCase = __upd3');
r = shown({ pid: 'ra', caseId: 'c1', items: ['e2'], mid: 'm3' }); ok(r.success && E('c1', 'e9') && docs('a').todo === 1, '그 사이 다른 저장이 있어도 잃지 않음 ' + J(r));
run('eumApi_'); r = run("eumApi_({ action: 'eum_docs', token: 'x' })"); ok(!r.ok && r.auth === false, '기기표가 틀리면 거절');
console.log((fail ? '✗ ' + fail + ' / ' : '모두 통과 ') + n); process.exit(fail ? 1 : 0);
`)(require, __dirname, process);
