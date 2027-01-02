// [2026-12-24] 구글 할 일·달력·메일 잇기 흉내 시험 — 진짜 서버 코드(gs-backend/*.js 전부)를 가짜 시트·할 일·달력·메일 위에서 돌린다.
// 실행: node tools/google-link-check.js   (이름·날짜는 모두 지어낸 것)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend');
let pass = 0, fail = 0;
function ok(c, m, x) { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m + (x === undefined ? '' : ' → ' + JSON.stringify(x))); } }
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : stub), apply: () => stub, construct: () => stub });

// 시계 — 켜고 바꾸고 다시 맞추는 사이를 흘려보낸다
let shift = 0; const RD = Date;
class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } }
const later = min => { shift += min * 60000; };

const props = {}, cacheM = {}, files = {}, said = [];
const cache = { get: k => (cacheM[k] && cacheM[k].x > FD.now() ? cacheM[k].v : null), put: (k, v, s) => { cacheM[k] = { v: String(v), x: FD.now() + s * 1000 }; }, remove: k => { delete cacheM[k]; } };
// 구글 할 일
let tseq = 0, tcalls = 0, failInsertAt = 0; const lists = [{ id: 'L0', title: '내 할 일' }], tasks = { L0: {} };
const iso = () => new FD().toISOString();
const Tasks = {
  Tasklists: { list: () => ({ items: lists.map(x => ({ ...x })) }), insert: o => { const l = { id: 'L' + lists.length, title: o.title }; lists.push(l); tasks[l.id] = {}; return l; } },
  Tasks: {
    list: (id, o) => ({ items: Object.values(tasks[id]).filter(t => !o.updatedMin || t.updated >= o.updatedMin).map(t => ({ ...t })) }),
    insert: (b, id) => { tcalls++; if (failInsertAt && ++tseq >= failInsertAt) { failInsertAt = 0; throw new Error('일시 오류'); } const t = { id: 'T' + (++tseq), status: 'needsAction', ...b, updated: iso() }; tasks[id][t.id] = t; return { ...t }; },
    patch: (b, id, tid) => { tcalls++; const t = tasks[id][tid]; Object.keys(b).forEach(k => { if (b[k] === null) delete t[k]; else t[k] = b[k]; }); t.updated = iso(); return { ...t }; },
    remove: (id, tid) => { tcalls++; const t = tasks[id][tid]; if (!t) throw new Error('Not Found'); t.deleted = true; t.updated = iso(); }
  }
};
const phone = (t, o) => { Object.assign(t, o); t.updated = iso(); };
// 구글 달력
let eseq = 0, made = 0; const evs = [];
const ymd = d => new RD(d.getTime() + 9 * 3600000).toISOString().slice(0, 10);
function mkEv(title, date, o) { const e = { id: 'E' + (++eseq), title, date, desc: (o && o.description) || '', upd: new FD(), pop: 0,
  getId() { return this.id; }, getTitle() { return this.title; }, getDescription() { return this.desc; }, isAllDayEvent: () => true, getAllDayStartDate() { return new FD(this.date + 'T00:00:00+09:00'); },
  getLastUpdated() { return this.upd; }, setAllDayDate(d) { this.date = ymd(d); this.upd = new FD(); }, setTitle(t) { this.title = t; this.upd = new FD(); }, addPopupReminder() { this.pop++; }, deleteEvent() { evs.splice(evs.indexOf(this), 1); } }; evs.push(e); return e; }
const cal = { getEvents: () => evs.slice(), getEventsForDay: d => evs.filter(e => e.date === ymd(d)), getEventById: id => evs.find(e => e.id === id) || null, createAllDayEvent: (t, d, o) => { made++; return mkEv(t, ymd(d), o); } };
// 메일·드라이브
const mails = [], put = [];
const GmailApp = { search: () => mails.map(m => ({ getLastMessageDate: () => m.date, getMessages: () => [m] })), getMessageById: id => mails.find(m => m.getId() === id) };
const mkMail = (id, from, sub, atts) => { const m = { date: new FD(), getId: () => id, getFrom: () => from, getSubject: () => sub, getDate() { return this.date; }, getAttachments: () => atts.map(n => ({ getName: () => n, getSize: () => 10, getBytes: () => [37, 80, 68, 70], copyBlob: () => ({ setName: x => x }) })) }; mails.push(m); return m; };
const folder = { getId: () => 'SUB', getFilesByName: () => ({ hasNext: () => false }), createFile: b => { put.push(b); return { getId: () => 'F' + put.length }; } };

const ctx = {
  Date: FD, console: { log(...a) { if (process.env.V) console.log(...a); }, warn() {}, error() {} }, Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
  CacheService: { getScriptCache: () => cache }, DriveApp: { getFolderById: () => folder }, CalendarApp: { getDefaultCalendar: () => cal }, LockService: stub, ScriptApp: stub, UrlFetchApp: stub,
  HtmlService: stub, ContentService: stub, Session: { getScriptTimeZone: () => 'Asia/Seoul', getActiveUser: () => stub, getEffectiveUser: () => ({ getEmail: () => 'me@example.com' }) },
  SpreadsheetApp: stub, GmailApp, DocumentApp: stub, MailApp: stub, Drive: stub, Calendar: stub, BigQuery: stub, Sheets: stub, Docs: stub, Slides: stub, Tasks,
  Utilities: { formatDate: (d, tz, f) => { const x = new RD(d.getTime() + 9 * 3600000), p = n => String(n).padStart(2, '0'); return f.replace(/'T'/, 'T').replace('yyyy', x.getUTCFullYear()).replace('MM', p(x.getUTCMonth() + 1)).replace('dd', p(x.getUTCDate())).replace('HH', p(x.getUTCHours())).replace('mm', p(x.getUTCMinutes())).replace('ss', p(x.getUTCSeconds())); },
    sleep: ms => { shift += ms; }, getUuid: () => 'u' + Math.random().toString(36).slice(2), newBlob: () => stub, base64Encode: s => Buffer.from(String(s)).toString('base64'), computeDigest: () => [], Charset: {}, DigestAlgorithm: {} }
};
vm.createContext(ctx);
fs.readdirSync(G).filter(f => /\.js$/.test(f)).forEach(f => { try { vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), ctx, { filename: f }); } catch (e) { console.log('  (읽기) ' + f + ': ' + e.message); } });

const H = vm.runInContext('WORK_HEADERS', ctx), data = [H.slice()], col = {}; H.forEach((h, i) => { col[h] = i; });
const J = v => JSON.stringify(v);
const addCase = o => data.push(H.map(h => (o[h] !== undefined ? o[h] : '')));
const old = () => new FD(FD.now() - 86400000);
addCase({ id: 'c1', 상태: '진행', 고객명: '가나다', 사건명: '가나다_양도_신고', 폴더ID: 'D1', 법정일: '2027-02-28', 수정일: old(), 하위업무: J([{ id: 'n1', title: '계약서 받기', dueDate: '2027-01-05', status: '대기', children: [{ id: 'n2', title: '잔금 3억 2천만원 확인', status: '대기' }] }, { id: 'n3', title: '끝낸 일', status: '완료' }]), 작업일지: J([{ id: 'l1', date: '2026-12-20', text: '구청 전화', dueDate: '2027-01-08' }]) });
addCase({ id: 'c2', 상태: '진행', 고객명: '라마바', 사건명: '라마바_증여_신고', 폴더ID: 'D2', 수정일: old(), 하위업무: J([{ id: 'n4', title: '통장 받기', dueDate: '2027-01-20', status: '대기' }]), 작업일지: '[]' });
addCase({ id: 'c3', 상태: '완료', 고객명: '사아자', 사건명: '사아자_상속_신고', 수정일: old(), 하위업무: J([{ id: 'n5', title: '남은 것', status: '대기' }]), 작업일지: '[]' });
const sheet = { getDataRange: () => ({ getValues: () => data.map(r => r.slice()) }), getSheetId: () => 1, getLastRow: () => data.length, getLastColumn: () => H.length,
  getRange: (r, c, nr, nc) => ({ getValues: () => data.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))), setValues: v => v.forEach((row, i) => row.forEach((q, j) => { data[r - 1 + i][c - 1 + j] = q; })), setValue: v => { data[r - 1][c - 1] = v; }, getValue: () => data[r - 1][c - 1], setNumberFormat() {}, setNote() {} }) };
const bg = [];
vm.runInContext('work_getSheet_ = function () { return __s; }; withLock_ = function (ms, fn) { return fn(); }; caseProcLoad_ = function (id) { return id === "c1" ? { autoDeadlines: [{ 이름: "예정신고", 날짜: "2027-03-31", 잠정: true }] } : {}; };'
  + ' ai_convFolder_ = function () { return { getFilesByName: function (n) { return { hasNext: function () { return n in __f; }, next: function () { return __mk(n); } }; }, createFile: function (n, t) { __f[n] = t; return __mk(n); } }; };'
  + ' tg_ready_ = function () { return true; }; tg_quiet_ = function () { return false; }; tg_send_ = function (t, o) { __said.push({ t: t, b: (o && o.buttons) || [] }); return { ok: true }; };'
  + ' bgEnqueue_ = function (k, a) { __bg.push([k, a]); return true; }; my_getOrCreateSubfolder_ = function (f, n) { __sub.push(n); return f; }; cpPrereadQueue_ = function () {}; cpPrereadEnsureTrigger_ = function () {};',
  Object.assign(ctx, { __s: sheet, __f: files, __said: said, __bg: bg, __sub: put.sub = [], __mk: n => ({ getBlob: () => ({ getDataAsString: () => files[n] }), setContent: t => { files[n] = t; } }) }));
const row = id => data.find(r => r[col.id] === id), tree = id => JSON.parse(row(id)[col.하위업무]), logs = id => JSON.parse(row(id)[col.작업일지]);
const touch = (id, f) => { f(row(id)); row(id)[col.수정일] = new FD(); };
const setTree = (id, f) => touch(id, r => { const t = JSON.parse(r[col.하위업무]); f(t); r[col.하위업무] = J(t); });
const tick = () => { later(31); ctx.googleLinkTick_(40000); };
const L = () => Object.values(tasks.L1 || {}).filter(t => !t.deleted), T = w => Object.values(tasks.L1).find(t => String(t.title).includes(w));
const caseOf = id => ctx.work_getCases({}).cases.find(c => c.id === id);
const mapT = () => JSON.parse(files['_구글잇기_할일.json']);

console.log('1. 할 일');
ctx.googleLinkTick_(1000); ok(tcalls === 0 && lists.length === 1, '꺼져 있으면 아무것도 안 함');
let pv = ctx.gl_({ action: 'gl_preview', kind: 'task' }); ok(pv.success && pv.rows.length === 3, '켜기 전 목록 3건(완료·끝난 사건 뺌)', pv);
ok(ctx.gl_({ action: 'gl_set', kind: 'task', on: true }).success && props.GL_ON === 'task', '켬');
tick(); ok(L().length === 3 && !Object.keys(tasks.L0).length, '3개 올라감·기본 목록은 그대로', L().map(t => t.title));
ok(T('잔금') && !/3억/.test(T('잔금').title), '금액은 안 실림', T('잔금') && T('잔금').title);
ok(String(T('계약서').due).slice(0, 10) === '2027-01-05', '마감일이 하루 밀리지 않음', T('계약서').due);
let n0 = tcalls; tick(); ok(tcalls === n0 && L().length === 3, '다시 돌려도 바뀌는 것 없음');
phone(T('계약서'), { status: 'completed' }); tick(); ok(tree('c1')[0].status === '완료' && /휴대폰에서 완료/.test(logs('c1').slice(-1)[0].text), '휴대폰 완료 → 하위업무 완료·작업일지', tree('c1')[0]);
phone(T('계약서'), { status: 'needsAction' }); tick(); ok(tree('c1')[0].status !== '완료', '풀면 되돌아감');
phone(T('통장'), { due: '2027-01-25T00:00:00.000Z' }); tick(); ok(tree('c2')[0].dueDate === '2027-01-25', '휴대폰에서 날짜 고침 → 사건');
phone(T('통장'), { title: '통장 10년치 받기' }); tick(); ok(tree('c2')[0].title === '통장 10년치 받기' && /라마바 증여 — 통장 10년치/.test(T('10년치').title), '이름 고침 → 사건, 할 일 앞에 사건 이름 다시 붙음', T('10년치').title);
n0 = tcalls; tick(); ok(tcalls === n0, '그 뒤로 되풀이하지 않음');
setTree('c2', t => { t[0].dueDate = '2027-02-01'; }); tick(); ok(String(T('10년치').due).slice(0, 10) === '2027-02-01', '넥스에서 날짜 고침 → 할 일');
setTree('c2', t => { t[0].dueDate = ''; }); tick(); ok(!T('10년치').due, '넥스에서 날짜 비움 → 할 일도 빔');
phone(T('10년치'), { due: '2027-03-01T00:00:00.000Z' }); later(1); setTree('c2', t => { t[0].dueDate = '2027-03-09'; }); tick(); ok(tree('c2')[0].dueDate === '2027-03-09' && String(T('10년치').due).slice(0, 10) === '2027-03-09' && /나중에 고친 것을 따름/.test(logs('c2').slice(-1)[0].text), '둘 다 바뀌면 나중 것·앞 값은 작업일지에', logs('c2').slice(-1));
setTree('c2', t => { t[0].status = '완료'; }); tick(); ok(T('10년치').status === 'completed', '넥스에서 완료 → 할 일 완료');
phone(T('잔금'), { deleted: true }); said.length = 0; tick(); ok(said.length === 1 && tree('c1')[0].children.length === 1, '지우시면 하위업무는 두고 한 번 여쭘', said);
tick(); ok(said.length === 1, '같은 물음을 되풀이하지 않음'); let p = said[0].b[0][0].data.split(':');
let r = ctx.gl_tgButton_(p); ok(r.ok && !(tree('c1')[0].children || []).length, '[하위업무도 지우기]', r); ok(ctx.gl_tgButton_(p).ok, '두 번 눌러도 탈 없음');
tasks.L1.X1 = { id: 'X1', title: '우유 사기', status: 'needsAction', updated: iso() }; tasks.L1.X2 = { id: 'X2', title: '가나다 등기부 떼기', due: '2027-01-11T00:00:00.000Z', status: 'needsAction', updated: iso() };
said.length = 0; tick(); ok(said.length === 1 && /등기부/.test(said[0].t), '새로 적으신 것 — 고객 이름 있는 것만 여쭘', said.map(x => x.t));
r = ctx.gl_tgButton_(said[0].b[0][0].data.split(':')); let nn = tree('c1').find(n => /등기부/.test(n.title)); ok(r.ok && nn && nn.dueDate === '2027-01-11', '[넣기] → 하위업무로', r);
let cnt = L().length; tick(); ok(L().length === cnt && /^가나다 양도 — /.test(tasks.L1.X2.title), '한 벌 더 생기지 않고 사건 이름이 붙음', tasks.L1.X2.title);
touch('c1', q => { q[col.상태] = '취소'; }); tick(); ok(!L().some(t => /가나다/.test(t.title) && t.status !== 'completed'), '사건이 끝나면 남은 할 일은 빠짐', L().map(t => t.title));
touch('c1', q => { q[col.상태] = '진행'; }); tick(); ok(L().some(t => /계약서/.test(t.title)), '다시 진행이면 다시 올라감');
cnt = L().length; setTree('c2', t => { ['a', 'b', 'c'].forEach(x => t.push({ id: 'z' + x, title: '새일 ' + x, status: '대기' })); }); failInsertAt = tseq + 3; tick(); tick(); ok(L().filter(t => /새일/.test(t.title)).length === 3, '올리다 끊겨도 겹쳐 만들지 않음', L().filter(t => /새일/.test(t.title)).map(t => t.title));
lists.splice(1, 1); said.length = 0; tick(); ok(props.GL_ON === '' && said.length === 1, '목록을 지우시면 끄고 알림(새로 쏟아 넣지 않음)', said);

console.log('2. 달력');
mkEv('[NX] 가나다_양도_신고 — 법정기한', '2027-02-28', { description: '[NX:work:c1]' }); const own = mkEv('치과', '2027-01-08', {}); made = 0;
ok(ctx.gl_({ action: 'gl_set', kind: 'cal', on: true }).success, '켬'); tick();
const E = w => evs.find(e => e.title.includes(w) && /가나다/.test(e.title));
ok(E('법정기한') && evs.filter(e => /가나다.*법정기한/.test(e.title)).length === 1, '예전 일정은 이어 씀(겹치지 않음)', evs.map(e => e.title));
ok(E('다음할일') && E('예정신고'), '다음할일·셈한 기한 올라감');
E('다음할일').desc = '[NX:work:c1]\n준비물 챙기기'; const idK = E('다음할일').id; made = 0;
later(20); ctx.work_syncCaseCalendar_(caseOf('c1')); ok(made === 0 && E('다음할일').id === idK && /준비물/.test(E('다음할일').desc), '사건을 저장해도 메모가 남음');
let m = E('다음할일'); m.date = '2027-01-15'; m.upd = new FD(); ctx.googleCalChanged(); tick(); ok(logs('c1').find(e => e.id === 'l1').dueDate === '2027-01-15' && m.date === '2027-01-15', '옮기신 다음할일 → 사건 날짜');
said.length = 0; m = E('법정기한'); m.date = '2027-03-05'; m.upd = new FD(); tick(); ok(m.date === '2027-02-28' && row('c1')[col.법정일] === '2027-02-28' && said.length === 1, '법정기한은 제자리·알림', said);
said.length = 0; E('법정기한').deleteEvent(); tick(); ok(E('법정기한') && E('법정기한').date === '2027-02-28' && said.length === 1, '지우시면 다시 올리고 알림', said);
said.length = 0; tick(); ok(!said.length, '알림을 되풀이하지 않음');
E('다음할일').deleteEvent(); tick(); ok(logs('c1').find(e => e.id === 'l1').dueDate === '' && !E('다음할일'), '다음할일을 지우시면 날짜만 비움(글은 남음)');
touch('c1', q => { q[col.법정일] = '2027-04-30'; }); ctx.work_syncCaseCalendar_(caseOf('c1')); ok(E('법정기한').date === '2027-04-30', '사건에서 고친 법정기한은 달력이 따라감');
ok(evs.includes(own) && own.date === '2027-01-08' && own.title === '치과', '직접 넣으신 일정은 안 건드림');
touch('c1', q => { q[col.상태] = '취소'; }); ctx.work_syncCaseCalendar_(caseOf('c1')); ok(!evs.some(e => /가나다/.test(e.title)) && evs.includes(own), '취소하면 넥스 일정만 빠짐'); touch('c1', q => { q[col.상태] = '진행'; });

console.log('3. 메일 첨부');
mkMail('m0', '가나다 <a@example.com>', '예전 메일', ['옛.pdf']); later(60);
ok(ctx.gl_({ action: 'gl_set', kind: 'mail', on: true }).success, '켬'); later(5);
mkMail('m1', '가나다 <a@example.com>', '계약서 보냅니다', ['계약서.pdf', '등본.pdf']); mkMail('m2', '광고 <b@example.com>', '할인', ['x.pdf']); mkMail('m3', 'Me <me@example.com>', '가나다 자료', ['y.pdf']);
said.length = 0; tick(); ok(said.length === 1 && /첨부 2개/.test(said[0].t), '고객 이름 있는 새 메일만 한 번(예전·광고·내가 보낸 것 뺌)', said.map(x => x.t));
ok(!put.length, '누르시기 전에는 안 넣음'); tick(); ok(said.length === 1, '되풀이하지 않음');
r = ctx.gl_tgButton_(said[0].b[0][0].data.split(':')); ok(r.ok && put.length === 2 && ctx.__sub.length === 1, '[넣기] → 사건 「제출자료」에 2개', r);

console.log('4. 상태');
r = ctx.gl_({ action: 'gl_status' }); ok(r.success && r.kinds.length === 3 && r.kinds.filter(k => k.on).length === 2 && !r.kinds.some(k => k.last && k.last.error), '상태', r);
files['_구글잇기_달력.json'] = '{깨짐'; const ec = evs.length; tick(); ok(evs.length === ec, '기록을 못 읽으면 달력을 안 건드림');
console.log('\n통과 ' + pass + ' · 실패 ' + fail); process.exit(fail ? 1 : 0);
