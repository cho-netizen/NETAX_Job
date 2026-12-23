// [2026-12-23 차례 5] netax.kr 창구 「받은 보고서」·「보기만」 시험(EumReport.js) — 흉내 시트는 tools/eum-desk-check.js 앞부분, 드라이브는 eum-fakedrive.js
//  계획서 7절 차례 5의 「확인」 칸 그대로. 실제 고객 이름·번호는 넣지 않는다. 쓰는 법: node tools/eum-report-check.js
const fs0 = require('fs'), path0 = require('path');
const head = fs0.readFileSync(path0.join(__dirname, 'eum-desk-check.js'), 'utf8').split('// ①')[0];
new Function('require', '__dirname', 'process', head + `
{
const FDX = require('./eum-fakedrive.js')(ctx); FDX.dir('가나다_상속_신고', '', 'DC1'); FDX.dir('사건2', '', 'DC2');
run("bkcal_eumTarget_ = bke_eumTarget_ = bk_regQueue_ = undefined; ");
CLIENTS.push({ id: 'k1', 성명: '가나다', 전화번호: NAMES.a[1], 생년월일: '1970-03-15' }, { id: 'k2', 성명: '라마바', 전화번호: NAMES.b[1] });
CASES.push({ id: 'c1', 세목: 'inheritance', 업무유형: '신고', 고객ID: 'k1', 고객명: '가나다', 사건명: '가나다_상속_신고', 상태: '진행', 폴더ID: 'DC1', 수정일: 'v1', 사건개요: {} }, { id: 'c2', 세목: 'gift', 업무유형: '신고', 고객ID: 'k2', 고객명: '라마바', 사건명: '라마바_증여_신고', 상태: '진행', 폴더ID: 'DC2', 수정일: 'v1' });
for (const [k, c] of [['a', 'k1'], ['b', 'k2']]) run("(function () { var x = eumRoom_('r" + k + "'); x.room.고객ID = '" + c + "'; x.room.상태 = '고객'; eumPut_(x.sh, EUM_RH_, x.room); })()");
const admX = (op, b) => run('eumAdmin_(' + J(Object.assign({ op }, b)) + ')'), pub = (k, a, b) => run('eumApi_(' + J(Object.assign({ action: a, token: ('tok' + k).padEnd(48, 'x') }, b)) + ')');
const rows = () => run('eumRows_(EUM_M_, EUM_MH_).rows'), room = k => run("eumAdmin_({ op: 'room', pid: 'r" + k + "' })"), opens = () => run('eumRows_(EUM_O_, EUM_OH_).rows');
ctx.Utilities.base64EncodeWebSafe = b => Buffer.from(b).toString('base64').replace(/[+]/g, '-').replace(/[/]/g, '_');
run("__byId0 = eumClientById_; eumClientById_ = function (i) { var c = __byId0(i); if (c && i === 'k1') c.rrn = '700315'; return c; }; client_decryptRRN_ = function (x) { return x; };");
{ const DH = run('EUM_DH_'), D = run('eumSheet_(EUM_D_, EUM_DH_)'); ['a', 'b', 'c'].forEach(k => { const t = ('tok' + k).padEnd(48, 'x'), o = { 표: run('eumHash_(' + J(t) + ')'), pid: 'r' + k, 만든때: NOW, 본때: NOW, 만료때: NOW + 3e10 }; D.appendRow(DH.map(h => o[h] === undefined ? '' : o[h])); }); }
const rep = FDX.dir('보고서', 'DC1'), PDF = Buffer.from('PDF-ONE').toString('base64'), src = FDX.file('검토보고서_상속.pdf', rep.getId(), PDF), pg = i => Buffer.from('PAGE' + i).toString('base64');
const last = k => pub(k, 'eum_read', { after: 0 }).list.filter(m => m.who === 'tax').slice(-1)[0];

// 파일로 보냄
let r = admX('reportSend', { pid: 'ra', caseId: 'c1', name: '검토보고서_상속.md', how: 'file', fileId: src, rep: 1, text: '검토 결과입니다' }); ok(r.success, '파일로 보냄 ' + J(r));
let m1 = last('a'), f = m1.files[0]; ok(f.rep === 1 && !f.view && f.name === '검토보고서_상속.pdf' && m1.text === '검토 결과입니다', '고객 글에 보고서 표시 ' + J(m1));
let raw = JSON.parse(rows().slice(-1)[0].파일)[0]; ok(raw.fid !== src && FDX.N[FDX.N[raw.fid].up].name === '_보낸 판', '보낸 그때 판이 따로 남음');
r = pub('a', 'eum_file', { id: m1.id, idx: 0 }); ok(r.needDob, '생년월일을 물음 ' + J(r)); r = pub('a', 'eum_file', { id: m1.id, idx: 0, dob: '700315' }); ok(r.ok && Buffer.from(r.b64, 'base64').toString() === 'PDF-ONE', '열림');
FDX.N[src].b64 = Buffer.from('PDF-TWO').toString('base64'); ok(Buffer.from(pub('a', 'eum_file', { id: m1.id, idx: 0 }).b64, 'base64').toString() === 'PDF-ONE', '「보고서」 폴더의 PDF를 다시 만들어도 보낸 판은 그대로');
ok(opens().length === 2 && opens()[0].갈래 === '파일' && opens()[0].pid === 'ra', '열람 기록 두 줄 ' + J(opens())); let a1 = room('a').list.find(x => x.id === m1.id); ok(a1.files[0].op.n === 2, '세무사님 화면 「열어 봄 2번」 ' + J(a1.files));

// 거절해야 하는 것
ok(!admX('reportSend', { pid: 'rb', caseId: 'c1', name: '보고서', how: 'file', fileId: src, rep: 1 }).success, '이 사건에 이어지지 않은 분께는 안 나감');
ok(!admX('reportSend', { pid: 'ra', caseId: 'c1', name: '종합검토서', how: 'file', fileId: src, rep: 1 }).success && !admX('reportPages', { pid: 'ra', caseId: 'c1', name: '개별검토서_쟁점', rep: 1, pages: [pg(1)] }).success, '검토서는 안 나감');
ok(!admX('reportSend', { pid: 'ra', caseId: 'c1', name: '보고서', how: 'view', set: 'DC1', n: 0 }).success, '아무 폴더나 보기만으로 못 보냄');

// 보기만
const base = { pid: 'ra', caseId: 'c1', name: '검토보고서_상속', rep: 1 };
let s = admX('reportPages', Object.assign({ pages: [pg(1), pg(2)] }, base)); ok(s.success && s.n === 2, '쪽 그림 둘 ' + J(s)); s = admX('reportPages', Object.assign({ set: s.set, from: 2, pages: [pg(3)] }, base)); ok(s.n === 3, '이어서 하나');
let p = FDX.N[s.set], up = FDX.N[p.up]; ok(up.name === '검토보고서_상속' && FDX.N[up.up].name === '_보기만' && FDX.N[FDX.N[up.up].up].name === '보고서', '「보고서/_보기만/문서 이름」 아래');
ok(!admX('reportSend', Object.assign({ how: 'view', set: s.set, n: 5 }, base)).success, '덜 올라간 채로는 안 나감');
r = admX('reportSend', Object.assign({ how: 'view', set: s.set, n: 3, days: 30, fileId: src }, base)); ok(r.success && r.closed === 0, '보기만 보냄 ' + J(r));
let m2 = last('a'); f = m2.files[0]; ok(f.view && f.view.n === 3 && f.view.until > NOW + 29 * 864e5 && f.view.until < NOW + 31 * 864e5, '기한 30일 ' + J(f)); ok(!J(m2).includes(src) && !/"[FD]X\\d+"/.test(J(m2)), '고객에게 드라이브 번호가 안 나감');
r = pub('a', 'eum_file', { id: m2.id, idx: 0 }); ok(!r.ok && !r.b64 && r.view, '원본 요청은 거절 ' + J(r));
r = pub('a', 'eum_page', { id: m2.id, idx: 0, from: 0 }); ok(r.ok && r.total === 3 && r.pages.length === 3 && Buffer.from(r.pages[2], 'base64').toString() === 'PAGE3', '쪽 그림 차례대로 ' + J(r));
ok(!pub('b', 'eum_page', { id: m2.id, idx: 0 }).ok, '다른 분은 못 봄'); ok(!pub('a', 'eum_page', { id: m1.id, idx: 0 }).ok, '파일로 보낸 것은 쪽 그림 길로 안 나감'); ok(pub('z', 'eum_page', { id: m2.id }).auth === false, '기기표가 틀리면 거절');
let a2 = room('a').list.find(x => x.id === m2.id).files[0]; ok(a2.op.n === 1 && a2.view.n === 3 && !a2.view.pages && a2.fid === src, '세무사님 화면: 열어 봄 1번·이름을 누르면 원본 ' + J(a2));
pub('a', 'eum_page', { id: m2.id, idx: 0, from: 2 }); ok(room('a').list.find(x => x.id === m2.id).files[0].op.n === 1, '이어 받는 쪽은 횟수에 안 셈');

// 닫기 · 늘리기 · 기한
ok(admX('viewClose', { pid: 'ra', id: m2.id, idx: 0 }).success && !pub('a', 'eum_page', { id: m2.id, idx: 0 }).ok, '닫으면 즉시 막힘'); ok(last('a').files[0].view.off === 1, '고객 화면 「닫힌 보고서」');
ok(admX('viewExtend', { pid: 'ra', id: m2.id, idx: 0, days: 5 }).success && pub('a', 'eum_page', { id: m2.id, idx: 0 }).ok, '기간 늘리면 다시 열림');
const keep = NOW; NOW += 6 * 864e5; r = pub('a', 'eum_page', { id: m2.id, idx: 0 }); ok(!r.ok && /기간/.test(r.message) && !r.pages, '기한이 지나면 한 장도 안 나감 ' + J(r)); r = pub('a', 'eum_page', { id: m2.id, idx: 0, from: 1 }); ok(!r.ok, '뒤쪽만 달라고 해도 안 나감'); NOW = keep + 1000;

// 다시 발행 — 앞의 보기만 판은 닫힘
s = admX('reportPages', Object.assign({ pages: [pg(9)] }, base)); r = admX('reportSend', Object.assign({ how: 'view', set: s.set, n: 1, days: 30 }, base)); ok(r.closed === 1, '앞 판 닫힘 ' + J(r));
r = pub('a', 'eum_page', { id: m2.id, idx: 0 }); ok(!r.ok && /새로 보낸 판/.test(r.message) && r.view.off === 2, '앞 판을 누르면 새 판 안내 ' + J(r)); let m3 = last('a'); ok(m3.id !== m2.id && pub('a', 'eum_page', { id: m3.id, idx: 0 }).ok, '새 판은 열림');

// 회수하면 어느 길로도 안 열림
admX('recall', { pid: 'ra', ids: [m3.id, m1.id] }); ok(!pub('a', 'eum_page', { id: m3.id, idx: 0 }).ok && !pub('a', 'eum_file', { id: m1.id, idx: 0 }).ok, '회수하면 안 열림');

// 사건 없는 분의 📎 보기만(보고서 표시 없음)
s = admX('reportPages', { pid: 'rc', name: '안내문.pdf', pages: [pg(1)] }); r = admX('reportSend', { pid: 'rc', name: '안내문.pdf', how: 'view', set: s.set, n: 1, days: 7 }); ok(r.success, '사건 없는 분께 보기만 ' + J(r)); f = last('c').files[0]; ok(f.view && !f.rep, '받은 보고서가 아니라 받은 파일');
ok(FDX.N[FDX.N[FDX.N[FDX.N[s.set].up].up].up].name === '이음챗 보낸 파일', '「1 상담사건/이음챗 보낸 파일」 아래');
console.log((fail ? '✗ ' + fail + ' / ' : '모두 통과 ') + n); process.exit(fail ? 1 : 0);
}
`)(require, __dirname, process);
