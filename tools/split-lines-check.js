// [2026-12-24] 묶음 PDF 분리선·자르는 잣대·서류 규칙표 시험 — 세무사님 「맞으면 통과 아니면 내가 분리선을 추가,삭제,이동시키면 그대로 다시 분리작업이 되도록」
//  진짜 서버 코드를 모두 불러 드라이브만 흉내(가짜 이름만 씀). 쓰는 법: node tools/split-lines-check.js  (고치기 전 판: TIDY_SRC_DIR=옛 gs-backend)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.TIDY_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0; const ok = (c, m, x) => { if (!c) { fail++; console.log('✗ ' + m + (x === undefined ? '' : ' → ' + JSON.stringify(x))); } else console.log('✓ ' + m); };
const props = {}, svs = {}, files = {};
const it = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const mk = (id, name, parent, o) => (files[id] = Object.assign({ id, name, parent, size: 100, trash: false, desc: '', txt: '', mime: 'application/pdf' }, o || {}));
const H = (id) => { const f = files[id]; if (!f) throw new Error('없는 파일 ' + id); const h = { getId: () => id, getName: () => f.name, setName: (n) => { f.name = n; return h; }, getSize: () => f.size, isTrashed: () => f.trash, setTrashed: (v) => { f.trash = v; return h; }, getDescription: () => f.desc, setDescription: (d) => { f.desc = d; return h; }, getMimeType: () => f.mime, getParents: () => it(f.parent ? [H(f.parent)] : []), moveTo: (d) => { f.parent = d.getId(); return h; }, getBlob: () => ({ getDataAsString: () => f.txt }), setContent: (t) => { f.txt = t; return h; }, getLastUpdated: () => new Date(), getUrl: () => '', getDateCreated: () => new Date(f.made || Date.now()),
  getFilesByType: () => it(Object.values(files).filter((x) => x.parent === id && !x.dir && !x.trash).map((x) => H(x.id))), getFiles: () => h.getFilesByType(), getFilesByName: (n) => it(Object.values(files).filter((x) => x.parent === id && !x.dir && !x.trash && x.name === n).map((x) => H(x.id))), getFoldersByName: (n) => it(Object.values(files).filter((x) => x.parent === id && x.dir && x.name === n).map((x) => H(x.id))), createFolder: (n) => { mk('d' + n, n, id, { dir: true }); return H('d' + n); }, createFile: (n, t) => { const k = 'n' + Object.keys(files).length; mk(k, n, id, { txt: String(t) }); return H(k); } }; return h; };
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = { console: { log: () => {}, error: () => {} }, Math, Date, JSON, RegExp, String, Number, Array, Object, Error, parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent, Utilities: stub, Drive: { Comments: { list: () => ({ comments: [] }) }, Revisions: { list: () => ({ revisions: [{ id: 1 }] }) }, Files: stub }, SpreadsheetApp: stub, UrlFetchApp: stub, Session: stub, ScriptApp: stub, HtmlService: stub, ContentService: stub, Logger: stub, MailApp: stub, GmailApp: stub, CalendarApp: stub, DocumentApp: stub, XmlService: stub, Charts: stub, FormApp: stub, Maps: stub,
  LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) }, DriveApp: { getFileById: H, getFolderById: H },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) }, CacheService: { getScriptCache: () => ({ get: () => null, put: () => {}, remove: () => {} }) } };
vm.createContext(ctx);
for (const f of fs.readdirSync(G).filter((f) => f.endsWith('.js'))) { try { vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), ctx, { filename: f }); } catch (e) { console.log('불러오기 ' + f + ': ' + e.message); fail++; } }
const R = (s) => vm.runInContext(s, ctx); ctx.__svs = svs;
R('caseProcLoad_ = function (id) { return JSON.parse(JSON.stringify(__svs[id] || {})); }; caseProcPatch_ = function (id, fn) { const s = __svs[id] || (__svs[id] = {}); fn(s); }; caseProcLog_ = function () {};');
const C = (fn, ...a) => { ctx.__a = a; return JSON.parse(JSON.stringify(R(fn + '.apply(null, __a)') ?? null)); };
const num = (a) => a + '-' + '0000-0000-0000';
// ── 1. 자르는 잣대
const cho = (nm, no, extra) => '주민등록표 초본\n이 초본은 개인별 주민등록표의 원본내용과 틀림없음을 증명합니다.\n성명 ' + nm + '\n' + (no ? '문서확인번호: ' + no + '\n' : '') + (extra || '번호 주소 전입일 변동사유');
const page = (t) => t + '\n' + '가상시 가상동 1번지 내용이 이어집니다. '.repeat(4);
const heads = (texts) => C('tcBundleSplitAll_', texts, '', null).map((s) => s.pages[0]);
if (typeof ctx.tcBundleSplitAll_ !== 'function') { console.log('✗ 새 자르는 잣대 없음 — 고치기 전 판'); process.exit(1); }
console.log('— 자르는 잣대');
let h = heads([page(cho('홍가상', '1111-1111-1111-1111')), page('번호 주소\n2 경기도 가상시'), page(cho('김가상', '2222-2222-2222-2222'))]);
ok(h.join() === '1,3', '사이에 번호 없는 쪽이 있어도 발급번호가 다르면 새 서류', h);
h = heads([page(cho('홍가상', '1111-1111-1111-1111')), page('사망진단서(시체검안서)\n성명 김가상\n사망일시 2026년 1월 1일'), page(cho('김가상', '2222-2222-2222-2222'))]);
ok(h.join() === '1,2,3', '사망진단서 뒤 초본 첫 장이 앞에 붙지 않음', h);
const noisy = (x) => page('이 용지는 위조식별표시가 되어 있음'+'\n발급확인번호: 1111万' + x + '\n( 말소자 초본)\n번호 주소 전입일');
h = heads([noisy('1111-2222-3333'), noisy('1111-2222-3333'), noisy('1111-4444-5555'), noisy('1111-4444-5555')]);
ok(h.join() === '1,3', '번호 첫 묶음에 글자가 섞여 읽혀도 같은 번호 두 장은 한 서류, 다른 번호는 새 서류', h);
h = heads([page('가족관계증명서\n본인 성명 홍가상'), page('금융거래 조회서비스 결과\n조회대상자 홍가상'), page('접수번호 1\n금융회사별 내역')]);
ok(h.join() === '1,2', '가족관계증명서 뒤 조회 결과는 새 서류', h);
h = heads([page('등기사항전부증명서(말소사항 포함)\n- 토지 -\n1/3'), page('【갑구】 소유권\n2/3'), page('【을구】\n3/3'), page('토지대장\n고유번호 111\n1/1')]);
ok(h.join() === '1,4', '등기부 끝에 토지대장이 붙지 않음', h);
h = heads([page('임대차계약서\n제1조 보증금\n제2조 차임'), page('제3조 해지\n제4조 특약'), page('제5조 기타')]);
ok(h.join() === '1', '계약서 조항이 이어지면 한 서류', h);
// ── 2. 쪽 덮임
console.log('— 쪽 검사');
ok(C('slCheck_', 3, [{ pages: [1, 2] }, { pages: [3] }], []) === '', '모든 쪽 한 번씩이면 통과');
ok(/3쪽이 빠짐/.test(C('slCheck_', 3, [{ pages: [1, 2] }], [])), '빠진 쪽은 막음');
ok(C('slCheck_', 2, [{ pages: [1, 2] }, { pages: [2] }], []) !== '', '겹친 쪽은 막음');
ok(C('slCheck_', 4, [{ pages: [1, 4] }, { pages: [2, 3] }], []) === '', '떨어진 쪽도 한 서류로');
// ── 3. 다시 나누기
console.log('— 다시 나누기·되돌리기');
mk('case', '홍가상_상속_신고', null, { dir: true }); mk('sub', '제출자료', 'case', { dir: true }); mk('keep', '_나누기전', 'sub', { dir: true }); mk('o1', '스캔1.pdf', 'keep');
mk('a', '가족관계증명서.pdf', 'sub'); mk('b', '초본.pdf', 'sub'); mk('x', '계약서.pdf', 'sub');
svs.c1 = { scanSplits: { o1: ['a', 'b', 'x'] }, bundleSplits: { o1: { at: 'T0', name: '스캔1.pdf', n: 6, auto: true, parts: [{ id: 'a', name: '가족관계증명서.pdf', pages: [1, 2], size: 100 }, { id: 'b', name: '초본.pdf', pages: [3, 4], size: 100 }, { id: 'x', name: '계약서.pdf', pages: [5, 6], size: 100 }] } }, autoTidy: [{ kind: 'split', orig: 'o1', from: 'sub', parts: [] }] };
const c = { id: 'c1' };
ok(C('slNeeds_', svs.c1, 'o1') === true, '저절로 나눈 묶음은 확인 전 — 원본을 읽음');
let v = C('slView_', c, { orig: 'o1' }); ok(v.ok && v.n === 6 && v.folderId === 'sub' && v.parts.length === 3 && v.state === '확인 전', '지금 선을 돌려줌', v);
let L = C('slList_', c, {}, null); ok(L.need === 1 && L.items[0].orig === 'o1', '확인할 묶음 1', L);
ok(C('slPass_', c, { orig: 'o1', by: '넥스' }).error, '넥스는 통과를 못 누름');
mk('a2', '새1.pdf', 'sub'); mk('b2', '새2.pdf', 'sub');
let r = C('slRedo_', c, { orig: 'o1', n: 6, baseAt: 'T0', parts: [{ id: 'a2', name: '가족관계증명서.pdf', pages: [1] }, { id: 'b2', name: '초본.pdf', pages: [3, 4] }, { id: 'x', name: '계약서.pdf', pages: [5, 6] }] });
ok(r.error && !files.a.trash, '2쪽이 빠지면 거절·옛 조각 그대로', r);
r = C('slRedo_', c, { orig: 'o1', n: 6, baseAt: '옛것', parts: [{ id: 'a2', pages: [1] }, { id: 'b2', pages: [2, 3, 4] }, { id: 'x', pages: [5, 6] }] }); ok(r.stale, '다른 창에서 고쳤으면 멈춤');
r = C('slRedo_', c, { orig: 'o1', n: 6, baseAt: 'T0', parts: [{ id: 'zz', pages: [1] }, { id: 'b2', pages: [2, 3, 4] }, { id: 'x', pages: [5, 6] }] }); ok(r.error && !files.b.trash, '새 조각이 저장 안 됐으면 멈춤');
files.b.desc = '세무사 메모';
const good = [{ id: 'a2', name: '가족관계증명서.pdf', pages: [1] }, { id: 'b2', name: '초본.pdf', pages: [2, 3, 4] }, { id: 'x', name: '계약서.pdf', pages: [5, 6] }];
r = C('slRedo_', c, { orig: 'o1', n: 6, baseAt: 'T0', parts: good });
ok(r.ok && files.a.trash && !files.b.trash && r.left.length === 1 && !files.x.trash && !files.o1.trash, '고친 조각만 바뀜·손댄 조각과 원본은 남음', r);
ok(C('slNeeds_', svs.c1, 'o1') === false && svs.c1.scanSplits.o1.join() === 'a2,b2,x', '세무사님이 나누시면 확인된 것 — 조각을 읽음');
v = C('slView_', c, { orig: 'o1' }); ok(v.state === '확인함' && v.parts[1].pages.join() === '2,3,4', '다시 열어도 고친 선');
ok(C('slWant_', c, { orig: 'o1', sections: [{ pages: [1, 2, 3, 4, 5, 6], name: '한 서류' }] }).error, '세무사님이 확인하신 묶음은 넥스가 못 바꿈');
r = C('slBack_', c, { orig: 'o1' }); ok(r.ok && !files.a.trash && files.a2.trash && files.b2.trash && !files.x.trash && svs.c1.bundleSplits.o1.parts.map((p) => p.id).join() === 'a,b,x', '직전 모양으로', r);
ok(C('slNeeds_', svs.c1, 'o1') === true, '되돌리면 처음처럼 확인 전');
r = C('slBack_', c, { orig: 'o1' }); ok(r.ok && !files.a2.trash && files.a.trash, '다시 누르면 고친 모양으로', r);
C('slBack_', c, { orig: 'o1' });
r = C('slPass_', c, { orig: 'o1', baseAt: svs.c1.bundleSplits.o1.at }); ok(r.ok && !C('slNeeds_', svs.c1, 'o1'), '통과하면 조각을 읽음', r);
// ── 4. 넥스가 정한 선
console.log('— 넥스');
delete svs.c1.bundleSplits.o1.ok; delete svs.c1.bundleSplits.o1.okBy;
ok(C('slWant_', c, { orig: 'o1', sections: [{ pages: [1], name: '가' }] }).error, '쪽이 빠지면 거절');
r = C('slWant_', c, { orig: 'o1', sections: [{ pages: [1], name: '가족관계증명서' }, { pages: [2, 3, 4], name: '초본' }], skip: [5, 6] }); ok(r.queued, '선을 줄에 세움(떼지 않을 쪽은 숫자로도)', r);
r = C('atScreenJob_', { who: '시험' }); ok(r.job && r.job.kind === 'resplit' && r.job.view.folderId === 'sub' && r.job.parts.length === 2, '넥스 창이 일감을 받음', r);
mk('a3', 'ㄱ.pdf', 'sub'); mk('b3', 'ㄴ.pdf', 'sub');
r = C('slRedo_', c, { orig: 'o1', n: 6, by: '넥스', baseAt: r.job && r.job.view.at, parts: [{ id: 'a3', name: '가족관계증명서.pdf', pages: [1] }, { id: 'b3', name: '초본.pdf', pages: [2, 3, 4] }], skip: [{ pages: [5, 6], label: '빈 쪽' }] });
ok(r.ok && r.needPass && C('slNeeds_', svs.c1, 'o1') && !svs.c1.splitWant.o1 && svs.c1.splitWantDone.o1.ok, '다시 나눴고 확인은 세무사님 몫으로 남음', r);
// ── 5. 처음 나누기(기록 없는 묶음)
mk('o2', '스캔2.pdf', 'sub'); mk('p1', '1.pdf', 'sub'); mk('p2', '2.pdf', 'sub');
r = C('slRedo_', c, { orig: 'o2', n: 2, parts: [{ id: 'p1', name: '토지대장.pdf', pages: [1] }, { id: 'p2', name: '건축물대장.pdf', pages: [2] }] });
ok(r.ok && svs.c1.bundleSplits.o2.ok === true && !files.o2.trash, '아직 안 나눈 묶음도 정한 선대로', r);
// ── 5-2. 나눈 기록이 없던 묶음 — 세무사님이 고르신 옛 조각만 치움·되돌리기 · 저장하다 만 조각 치우기
mk('o3', '스캔3.pdf', 'keep'); mk('q1', '옛1.pdf', 'sub'); mk('q2', '옛2.pdf', 'sub', { desc: '세무사 메모' }); mk('q3', '상관없는.pdf', 'sub'); mk('n1', 'n1.pdf', 'sub'); mk('n2', 'n2.pdf', 'sub');
r = C('slRedo_', c, { orig: 'o3', n: 2, near: ['q1', 'q2'], parts: [{ id: 'n1', name: '토지대장(2).pdf', pages: [1] }, { id: 'n2', name: '건축물대장(2).pdf', pages: [2] }] });
ok(r.ok && files.q1.trash && !files.q2.trash && !files.q3.trash && r.left.length === 1, '고르신 옛 조각만 휴지통·손댄 것과 안 고른 것은 남음', r);
r = C('slBack_', c, { orig: 'o3' }); ok(r.ok && !files.q1.trash && files.n1.trash && files.n2.trash && !svs.c1.bundleSplits.o3 && !svs.c1.scanSplits.o3, '되돌리면 처음처럼(기록도 없음)', r);
mk('n3', 'n3.pdf', 'sub'); mk('n4', 'n4.pdf', 'sub');
r = C('slRedo_', c, { orig: 'o3', n: 2, by: '넥스', near: ['q1'], parts: [{ id: 'n3', name: '가.pdf', pages: [1] }, { id: 'n4', name: '나.pdf', pages: [2] }] }); ok(r.ok && !files.q1.trash, '넥스는 옛 조각을 못 치움', r);
mk('d1', '만들다만.pdf', 'sub'); mk('d2', '옛서류.pdf', 'sub', { made: Date.now() - 3600000 }); mk('d3', '딴폴더.pdf', 'case');
r = C('slDrop_', c, { orig: 'o3', ids: ['d1', 'd2', 'd3', 'n3', 'o3'] }); ok(r.dropped === 1 && files.d1.trash && !files.d2.trash && !files.d3.trash && !files.n3.trash && !files.o3.trash, '방금 만든 남은 조각만 휴지통', r);
// ── 6. 규칙표
console.log('— 서류 규칙표');
mk('biz', '업무관리자', null, { dir: true });
R('docRulesFile_ = function (create) { const it = DriveApp.getFolderById("biz").getFilesByName("_서류규칙표.json"); if (it.hasNext()) return it.next(); return create ? DriveApp.getFolderById("biz").createFile("_서류규칙표.json", JSON.stringify({ items: [], prev: [] })) : null; };');
const st = (b) => C('docRulesStep_', c, b);
r = st({ do: 'save', kind: 'title', word: '가상꾸러미 안내장', scope: 'all', by: '세무사님' }); ok(r && !r.error, '낱말 넣기', r);
const rules = C('docRulesFor_', 'c1'); const T = [page('공제증서\n계약자 홍가상'), page('가상꾸러미 안내장\n꼭 읽어 주세요')];
ok(C('tcBundleSplitAll_', T, '', rules).map((s) => s.pages[0]).join() === '1,2', '넣은 낱말로 바로 잘림(배포 없이)', C('tcBundleSplitAll_', T, '', rules));
const li = st({ do: 'list' }); const rid = JSON.stringify(li).match(/"id":"([^"]+)"/); ok(rid, '목록', li);
ok(st({ do: 'off', id: rid && rid[1], by: '넥스' }).error, '세무사님 규칙은 넥스가 못 지움');
r = st({ do: 'save', kind: 'doctype', word: '가상조회서', to: '금융거래조회', scope: 'case', by: '넥스' }); ok(r && !r.error, '넥스가 이 사건 규칙을 넣음', r);
ok(JSON.stringify(C('docRulesFor_', 'c1')).includes('가상조회서') && !JSON.stringify(C('docRulesFor_', 'c9')).includes('가상조회서'), '이 사건만이면 다른 사건엔 안 먹음');
r = st({ do: 'off', id: rid && rid[1], by: '세무사님' }); ok(!r.error && C('tcBundleSplitAll_', T, '', C('docRulesFor_', 'c1')).length === 1, '지우면 원래대로', r);
r = st({ do: 'back', by: '세무사님' }); ok(!r.error && JSON.stringify(C('docRulesFor_', 'c1')).includes('가상꾸러미 안내장'), '직전 판으로', r);
console.log(fail ? '\n실패 ' + fail : '\n모두 통과'); process.exit(fail ? 1 : 0);
