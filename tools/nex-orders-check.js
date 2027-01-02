// 업무지시 장부(NexOrders.js) 흉내 시험 — node tools/nex-orders-check.js  (이름·주소는 모두 가짜)
// 진짜 서버 코드를 가짜 시트·가짜 드라이브·가짜 일감으로 돌린다: 말씀 → 배정 → 일 → 확인 → 보고 → 닫힘
const fs = require('fs'), vm = require('vm'), path = require('path');
const REAL = Date; let now = REAL.parse('2026-12-25T10:00:00+09:00');
class D extends REAL { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
const day = 86400000, fmt = (d, f) => { const s = new REAL(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? s.slice(0, 10) : s.slice(0, 10) + ' ' + s.slice(11, 16); };

// 가짜 시트
let grid = [], sheetName = '시트1', created = 0, openFail = false;
const chain = o => new Proxy(o, { get: (t, k) => (k in t ? t[k] : () => chain(o)) });
const sheet = {
  setName: n => { sheetName = n; }, setFrozenRows() {}, setColumnWidth() {}, getLastRow: () => grid.length,
  getRange: (r, c, n, w) => chain({
    setValues: v => { v.forEach((row, i) => { while (grid.length < r + i) grid.push([]); row.forEach((x, j) => { grid[r - 1 + i][c - 1 + j] = String(x).replace(/^'/, ''); }); }); return chain({}); },
    getDisplayValues: () => grid.slice(r - 1, r - 1 + n).map(x => Array.from({ length: w }, (_, j) => x[c - 1 + j] || ''))
  })
};
const book = { getId: () => 'BOOK', getUrl: () => 'https://docs.google.com/spreadsheets/d/BOOK', getSheetByName: n => (n === sheetName ? sheet : null), getSheets: () => [sheet] };

const props = {}, cache = {}, jobs = {}, files = {}, sent = [], manuals = ['넥스_팀매뉴얼_나팀.md', '넥스_팀매뉴얼_라팀.md'];
const flushed = []; let locked = false, lockFail = false, manualBroken = false;
let TABLE = '| 팀 | 맡는 일 | 내놓는 것 | 맡지 않는 일 |\n|---|---|---|---|\n| 나팀 [GAS+클AP] | 예규와 판례 찾기, 지침 고치기 | 원문과 근거 | 없음 |\n| 다팀 [GAS+젬AP] | 홍보 문구, 안내장 | 안내장 | 없음 |\n| 라팀 [GAS+클AP] | 서식 양식 점검, 계산 견주기 | 점검표 | 없음 |\n';
const ctx = {
  DEFAULT_MODEL: 'S', HIGH_MODEL: 'O', CASEPROC_AI_LIGHT_MODEL_: 'H',   console: { log() {}, error() {} }, Date: D, Utilities: { formatDate: (d, z, f) => fmt(d, f), sleep() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (cache[k] && cache[k].t > now ? cache[k].v : null), put: (k, v, s) => { cache[k] = { v, t: now + s * 1000 }; }, remove: k => { delete cache[k]; } }) },
  SpreadsheetApp: { flush: () => { flushed.push(locked); }, create: () => { created++; return book; }, openById: () => { if (openFail) throw new Error('못 엶'); return book; }, newDataValidation: () => chain({}) },
  DriveApp: { getFileById: id => { if (id === 'BOOK') return { moveTo() {} }; if (!files[id]) throw new Error('없음'); return files[id]; } },
  getChiefManagerFolder_: () => ({}), job_findCase_: id => ({ 사건명: '가상사건 ' + id }),
  getBusinessManagerFolder_: () => ({ getFiles: () => { let i = 0; return { hasNext: () => i < manuals.length, next: () => ({ getName: () => manuals[i++] }) }; } }),
  toolLoadBusinessManager: n => (n === '넥스_업무분장표' ? { content: TABLE } : manualBroken ? { error: '못 읽음' } : { content: '# 매뉴얼 본문' }),
  withLock_: (ms, fn) => { if (lockFail) return { error: '저장이 겹쳤습니다' }; if (locked) throw new Error('잠금 안에서 또 잠금'); locked = true; try { return fn(); } finally { locked = false; } },
  caseProcAiMask_: s => s, tg_jobsAdd_() {}, tg_kickSoon_() {}, tg_openBtn_: () => ({}), tg_send_: s => sent.push(s),
  nxJob_create_: b => { if (locked) throw new Error('잠금 안에서 일감'); jobs[b.jobId] = { id: b.jobId, status: 'run', createdMs: now, base: b.base || { order: b.order }, _b: b, actions: [] }; return { success: true }; },
  nxJob_load_: id => jobs[id] || null, nxJob_stop_: id => { if (locked) throw new Error('잠금 안에서 멈춤'); if (jobs[id]) jobs[id].status = 'stopped'; }
};
vm.createContext(ctx); require('./org-seat-fix.js').put(ctx);
vm.runInContext(/^function aiNoKey_.*$/m.exec(fs.readFileSync(path.join(__dirname, '../gs-backend/Federation.js'), 'utf8'))[0], ctx); // 진짜 열쇠 가림
['OrgSync', 'OrgClock', 'NexOrders', 'NexOrderWays', 'GemHow', 'GemList', 'GemDesk', 'NexOrderGuard'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/' + f + '.js'), 'utf8'), ctx));
let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : (bad++, console.log('✗ ' + n + (x === undefined ? '' : ' — ' + JSON.stringify(x).slice(0, 300)))); };
const api = (a, b) => ctx.or_(Object.assign({ action: 'order_' + a }, b)), L = () => api('list'), row = id => ctx.or_read_(sheet).find(o => o.id === id);
const jobOf = id => jobs[row(id).job];
const tool = (i, order, lc) => ctx.or_tool_(i, { order, context: lc ? { linkedCase: lc } : {} });
const finish = (id, st, extra) => { const j = jobOf(id); Object.assign(j, { status: st || 'done' }, extra); ctx.or_jobDone_(j); return row(id); };
const od = id => jobOf(id).base.order;
const min = m => { now += m * 60000; };

// 1. 처음 상태
t('장부 없을 때 목록', L().success && !L().rows.length && L().teams.length === 3 && !created);
t('장부 없으면 1분 점검은 아무것도 안 함', ctx.or_tick_() === null && ctx.or_briefLine_() === '');
t('매뉴얼 있는 팀만 받을 수 있음', L().teams.filter(x => x.ready).map(x => x.name).join() === '나팀,라팀');
t('빈 말씀', !api('add', { text: ' ' }).success);

// 2. 말씀 → 배정 → 일 → 확인 → 보고 → 닫힘
let r = api('add', { text: '일시적 2주택 예규와 판례 찾기' });
t('잠금을 풀기 전에 시트에 다 씀(둘이 겹쳐 사라지지 않게 — 2027-01-01)', flushed.length > 0 && flushed.every(x => x === true), flushed);
t('맡는 일로 배정', r.success && r.row.team === '나팀' && r.row.id === '지시-0001', r);
t('맡은 팀 한 줄', /나팀/.test(r.message) && /지시-0001/.test(r.message));
t('바로 시작', row('지시-0001').status === '하는 중' && !!jobOf('지시-0001'));
const q = JSON.stringify(jobOf('지시-0001')._b.messages);
t('매뉴얼과 말씀이 함께 감', /매뉴얼 본문/.test(q) && /일시적 2주택/.test(q));
t('대화방에 묶이지 않음', jobOf('지시-0001')._b.convId === '' && jobOf('지시-0001')._b.kind === 'order');
t('일감에 지시 번호', od('지시-0001') && od('지시-0001').id === '지시-0001', jobOf('지시-0001')._b);
t('지시 안에서 새 지시 못 함', !tool({ do: 'create', text: '예규 찾기' }, od('지시-0001')).ok);
t('빈 보고 거절', !tool({ do: 'report' }, od('지시-0001')).ok);
t('보고', tool({ do: 'report', result: '결론: 가능합니다. 근거 원문 둘.' }, od('지시-0001')).ok);
t('끝나면 확인 기다림', finish('지시-0001').status === '확인 기다림');
t('마무리를 두 번 불러도 그대로', (ctx.or_jobDone_(jobs[row('지시-0001').job]), row('지시-0001').status === '확인 기다림'));
t('보시면 끝', api('seen', { id: '지시-0001' }).success && row('지시-0001').status === '끝' && L().done.length === 1);
t('두 번 닫지 않음', !api('seen', { id: '지시-0001' }).success);
t('일감 밖에서는 보고 못 함', !tool({ do: 'report', result: '가나다라마' }).ok);

// 2-2. [2026-12-31] 말씀 속 고객 이름으로 사건 잇기 · 그 사건이 일하는 중이면 기다리기
{
  const C = [{ id: 'k1', 고객명: '가상갑', 사건명: '가상갑_양도' }, { id: 'k2', 고객명: '가상을', 사건명: '가상을_상속' }, { id: 'k3', 고객명: '가상을', 사건명: '가상을_양도' }];
  ctx.glCases_ = () => C; ctx.glCasesNamed_ = (cs, s) => cs.filter(c => s.indexOf(c.고객명) >= 0); const seat = ctx.cs_teamOf_; ctx.cs_teamOf_ = id => (id === 'k1' ? '라팀' : '');
  let busy = 'k1'; ctx.nfChatBusy_ = id => id === busy;
  let a = api('add', { text: '가상갑 그거 좀 봐라' });
  t('이름 하나면 그 사건·그 담당', a.success && a.row.caseId === 'k1' && a.row.team === '라팀' && /가상갑_양도/.test(a.message), a);
  t('그 사건이 일하는 중이면 기다림', row(a.row.id).status === '받음');
  busy = ''; min(1); ctx.or_tick_(); t('끝나면 시작', row(a.row.id).status === '하는 중', row(a.row.id));
  tool({ do: 'report', result: '결론을 적은 보고입니다.' }, od(a.row.id)); finish(a.row.id); api('seen', { id: a.row.id });
  t('같은 이름 사건이 둘이면 잇지 않음', api('add', { text: '가상을 그거 좀 봐라' }).needTeam === true);
  ctx.cs_teamOf_ = seat; ctx.glCases_ = () => []; ctx.nfChatBusy_ = () => false;
}

// 3. 못 가르는 말·받지 않는 팀·없는 팀
t('못 가르면 후보를 돌려줌', api('add', { text: '그거 좀 봐라' }).needTeam === true);
t('매뉴얼 없는 팀', api('add', { text: '안내장 홍보 문구' }).notReady === true);
t('없는 팀', !api('add', { text: '가', team: '없는팀' }).success);
t('넥스에게는 여쭙지 말고 고르라', /여쭙지/.test(tool({ do: 'create', text: '그거 좀 봐라' }).안내));
t('넥스에게는 그 대화에서 하라', /그대로/.test(tool({ do: 'create', text: '안내장 홍보 문구' }).안내));

// 4. 파일을 내놓는 일 — 있는지·새것인지 GAS가 봄
const ID = 'F'.repeat(30), OLD = 'O'.repeat(30);
files[OLD] = { isTrashed: () => false, getLastUpdated: () => new D(now - day), getName: () => '옛문서' };
r = tool({ do: 'create', text: '서식 양식 점검', team: '라팀', kind: 'file', out: '점검표' }, null, { id: 'C1' });
const f = r.지시.번호;
t('사건이 이어짐', row(f).caseId === 'C1');
t('주소 없는 파일 보고 거절', !tool({ do: 'report', result: '다 했습니다' }, od(f)).ok);
t('없는 파일 거절', !tool({ do: 'report', result: '다 했습니다', files: ['https://drive.google.com/file/d/' + 'Z'.repeat(30)] }, od(f)).ok);
t('지시 전 파일 거절', /그대로/.test(tool({ do: 'report', result: '다 했습니다', files: [OLD] }, od(f)).error));
t('거짓 보고로 끝나면 막힘', finish(f).status === '막힘' && !!row(f).why);
t('막힌 것은 「보심」으로 못 닫음', !api('seen', { id: f }).success);
t('다시 시키기', api('again', { id: f, text: '새로 만들어라' }).success && row(f).status === '하는 중' && /새로 만들어라/.test(row(f).text));
{ finish(f); const w0 = row(f).text; t('비워 두고 다시 시키기(12-31)', api('again', { id: f }).success && row(f).status === '하는 중' && row(f).text === w0, row(f)); }
min(1); files[ID] = { isTrashed: () => false, getLastUpdated: () => new D(now), getName: () => '점검표' };
t('진짜 파일이면 받음', tool({ do: 'report', result: '다 했습니다', files: ['https://drive.google.com/file/d/' + ID + '/view'] }, od(f)).ok && finish(f).status === '확인 기다림', row(f));

// 5. 일부러 막은 것·늦춘 것이 보고에 오름
r = api('add', { text: '급히 예규 찾기 셋째' }); const g = r.row.id;
t('급한 말씀은 오늘', r.row.pri === '급함' && r.row.due === '2026-12-25', r.row);
tool({ do: 'report', blocked: '원문 창고가 닫혀 있음' }, od(g));
t('막힌 지시', finish(g).status === '막힘');
t('급한 것이 막히면 봇 한 통', sent.length === 1 && sent[0].indexOf(g) >= 0, sent);
r = api('add', { text: '예규 찾기 12월 27일까지' }); const h = r.row.id;
t('말씀 속 기한', r.row.due === '2026-12-27', r.row.due);
now += 4 * day;
let b = ctx.or_briefLine_();
t('브리핑에 막힘·사흘 넘음·늦음', /여쭐 것 1/.test(b) && /사흘 넘음 1/.test(b) && /늦은 것 2/.test(b), b);
t('사흘 지나도 저절로 안 닫음', row(f).status === '확인 기다림');
ctx.or_tick_();
t('이틀 넘게 안 끝난 일은 막힘', row(h).status === '막힘' && /이틀/.test(row(h).why), row(h));
t('그 일감은 멈춤', Object.values(jobs).some(j => j.status === 'stopped'));

// 6. 거둠·옮김·한꺼번에 둘·같은 지시
api('drop', { id: g }); api('drop', { id: h });
t('거둠', row(g).status === '거둠' && !api('drop', { id: g }).success);
const a1 = api('add', { text: '예규 찾기 하나', team: '나팀' }).row.id, a2 = api('add', { text: '예규 찾기 둘', team: '나팀' }).row.id, a3 = api('add', { text: '예규 찾기 셋 급히', team: '나팀' }).row.id;
t('한꺼번에 둘까지', [a1, a2, a3].map(x => row(x).status).join() === '하는 중,하는 중,받음');
t('같은 지시는 한 번', api('add', { text: '예규 찾기 셋 급히', team: '나팀' }).dup === true);
let oldJob = row(a1).job; const od1 = od(a1);
t('다른 팀으로 옮김', api('move', { id: a1, team: '라팀' }).success && row(a1).team === '라팀' && jobs[oldJob].status === 'stopped');
t('매뉴얼 없는 팀으로는 못 옮김', !api('move', { id: a2, team: '다팀' }).success);
const lateRow = row(a1).status + row(a1).result; ctx.or_jobDone_(jobs[oldJob]);
t('옮긴 뒤 늦게 온 옛 답은 안 받음', row(a1).status + row(a1).result === lateRow);
const oj2 = row(a2).job, od2 = od(a2); api('drop', { id: a2 });
t('거두면 일감도 멈춤', jobs[oj2].status === 'stopped');
t('거둔 지시의 보고 거절', !tool({ do: 'report', result: '늦은 보고입니다' }, od2).ok);
[a1, a3].forEach(x => { if (row(x).status === '받음') { min(1); ctx.or_tick_(); } });
t('기다리던 지시를 1분 점검이 시작', row(a3).status === '하는 중' && row(a1).status === '하는 중', [row(a1).status, row(a3).status]);

t('옮긴 뒤 옛 일감의 보고는 새 일에 안 적힘', !tool({ do: 'report', result: '옛 일감의 늦은 보고' }, od1).ok && !/늦은 보고/.test(row(a1).result), row(a1));

// 7. 일감이 오류로 끝남·답만 하고 보고 안 함·남은 카드
t('오류로 끝나면 막힘', finish(a1, 'error', { error: '한도' }).status === '막힘');
t('보고 없이 답만 해도 결과로 남음', /답은 이것/.test(finish(a3, 'done', { reply: '답은 이것입니다', actions: [{ type: 'confirm_action', label: '문자 보내기' }] }).result) && /누르지 않고 남은 것/.test(row(a3).result));

// [2026.12.30] 운영에서 시켜 보니 넥스가 보고 도구를 못 받고, 하다 만 답이 결과로 올라갔다
t('넥스 일감은 job 도구가 실리는 자리(aiPanel)로', Object.values(jobs).length > 0 && Object.values(jobs).every(j => j._b.context && j._b.context.aiPanel === 'order'));
{ const J = { kind: 'order', round: 2, maxRounds: 16, messages: [{ role: 'user', content: 'x' }] };
  t('보고 없이 끝내려 하면 한 번만 돌려보냄', /work_order do=report/.test(ctx.or_back_(J)) && ctx.or_back_(J) === '');
  const rp = { role: 'assistant', content: [{ type: 'tool_use', name: 'work_order', input: { do: 'report', result: '됨' } }] };
  t('보고했거나 다른 대화·단계 끝이면 안 돌려보냄', ![{ messages: [rp] }, { kind: 'chat' }, { round: 15 }].some(x => ctx.or_back_(Object.assign({}, J, { orderBack: 0 }, x)))); }
t('보고 없이 끝난 결과에는 덜 끝났을 수 있다는 알림', /덜 끝난 일일 수/.test(row(a3).result));
t('넥스로 넘긴 까닭이 남음', /고객을 알아볼 말/.test(ctx.or_toNex_('말씀: 이름').why) && /말씀: 이름/.test(ctx.or_toNex_('말씀: 이름').why));

// 8. 시트에 직접 적음·고침
grid.push(['', '', '예규 찾기 시트에서']); grid.push(['', '', '안내장 홍보 문구']);
min(61); ctx.or_tick_();
const m = ctx.or_read_(sheet), s1 = m.find(o => /시트에서/.test(o.text)), s2 = m.find(o => /안내장/.test(o.text));
t('시트에 적은 줄도 받음', s1.id && s1.team === '나팀' && /받음|하는 중/.test(s1.status), s1);
t('받지 않는 팀이면 막힘', s2.status === '막힘' && s1.id !== s2.id, s2);
if (row(s1.id).status === '받음') { min(1); ctx.or_tick_(); }
oldJob = row(s1.id).job; grid[row(s1.id)._r - 1][2] = '예규 찾기 고친 말씀'; min(61); ctx.or_tick_(); if (row(s1.id).status === '받음') { min(1); ctx.or_tick_(); }
t('하는 중에 말씀을 고치면 다시', jobs[oldJob].status === 'stopped' && row(s1.id).job !== oldJob && row(s1.id).status === '하는 중', row(s1.id));
delete jobs[row(s1.id).job]; min(61); ctx.or_tick_();
t('일감이 사라지면 막힘', row(s1.id).status === '막힘');

// 9. 고장 — 잠금·매뉴얼·시트
const before = JSON.stringify(grid);
lockFail = true; t('저장이 겹치면 알리고 안 적음', !api('add', { text: '예규 찾기 겹침' }).success && JSON.stringify(grid) === before); lockFail = false;
openFail = true; t('장부를 못 열면 새로 만들지 않음', !L().success && !api('add', { text: '예규 찾기 못엶' }).success && created === 1); openFail = false;
manualBroken = true; r = api('add', { text: '예규 찾기 매뉴얼깨짐' }); t('매뉴얼을 못 읽으면 막힘', row(r.row.id).status === '막힘'); manualBroken = false;
t('모르는 일', !api('zzz').success && !tool({ do: 'zzz' }).ok);

// 10. 다시 돌려도 그대로
ctx.or_tick_(); min(61); ctx.or_tick_(); const g1 = JSON.stringify(grid); min(61); ctx.or_tick_(); min(61); ctx.or_tick_();
t('바뀐 것 없으면 장부 그대로', JSON.stringify(grid) === g1);
t('번호 안 겹침', new Set(ctx.or_read_(sheet).map(o => o.id)).size === ctx.or_read_(sheet).length);

// 11. 길마다 한 바퀴 — 클로드 앱·무료 제미나이·자동 흐름·붙여 넣기 (바깥 AI는 모두 흉내)
{
const disk = {}, calls = { free: 0, flow: 0 }, asked = []; let freeAns, flowAns, resAns, gateBad = /홍길동/, made = 0, oneId = '';
const out = f => { if (locked) throw new Error('잠금 안에서 바깥일'); return f(); };
Object.assign(ctx, {
  sv_readJson_: n => n === '_제미나이차례.json' ? (disk[n] ? { j: JSON.parse(disk[n]) } : null) : out(() => (disk[n] ? { j: JSON.parse(disk[n]) } : null)), sv_writeJson_: (n, j) => n === '_제미나이차례.json' ? void (disk[n] = JSON.stringify(j)) : out(() => { disk[n] = JSON.stringify(j); }),
  aiFreeGate_: s => ({ ok: !gateBad.test(s) }), freeGateMask_: s => ({ blocked: false, text: s }),
  geminiAsk_free_: (k, a) => out(() => { calls.free++; asked.push(a.question); return freeAns; }),
  geminiAsk_flow_: (k, a) => out(() => { calls.flow++; asked.push(a.question); return flowAns; }),
  geminiAsk_result_: n => out(() => resAns),
  getChiefManagerFolder_: () => ({ getFoldersByName: () => ({ hasNext: () => true, next: () => ({ createFile: (n, s) => out(() => { const id = ('M' + ++made).padEnd(30, 'm'); files[id] = { isTrashed: () => false, getLastUpdated: () => new D(now), getName: () => n }; return { getUrl: () => 'https://drive.google.com/file/d/' + id + '/view', setTrashed() {} }; }) }) }) })
});
TABLE = TABLE.trimEnd() + '\n' + [['앱팀', '클중', '화면 고치기'], ['무료팀', '젬AP', '법령 요약'], ['흐름팀', '젬웤', '자료 조사'], ['손팀', '젬앱', '깊은 조사']].map(x => '| ' + x[0] + ' [GAS+' + x[1] + '] | ' + x[2] + ' | 답 | 없음 |').join('\n') + '\n';
['앱팀', '무료팀', '흐름팀', '손팀'].forEach(x => manuals.push('넥스_팀매뉴얼_' + x + '.md'));
grid = grid.slice(0, 1); Object.keys(cache).forEach(k => delete cache[k]); min(61);
const give = (team, text, more) => { const x = api('add', Object.assign({ team, text }, more)); oneId = x.row && x.row.id; return oneId; };
const tick = m => { min(m || 1); ctx.or_tick_(); }, st = id => row(id).status, way = id => (L().rows.concat(L().done).find(x => x.id === id) || {}).way;
const see = id => api('seen', { id }).success && st(id) === '끝';
t('팀마다 길이 갈림', L().teams.map(x => x.name + x.via).join() === '나팀nex,다팀free,라팀nex,앱팀app,무료팀free,흐름팀flow,손팀hand', L().teams);

let a = give('나팀', '예규 하나'); t('넥스 길 그대로', st(a) === '하는 중' && way(a) === 'nex' && jobOf(a)._b.kind === 'order');
tool({ do: 'report', result: '결론은 이렇습니다' }, od(a)); t('넥스 길 한 바퀴', finish(a).status === '확인 기다림' && see(a));
{ // [2026-12-30] 결과를 낸 뒤 「보고함」으로 또 보고해도 앞 결과가 남는다
  const LONG = '결론은 이렇습니다. '.repeat(20).trim(), nw = x => api('add', { text: x, team: '나팀' }).row.id;
  let b = nw('두 번 보고 시험'); tool({ do: 'report', result: LONG }, od(b)); tool({ do: 'report', result: '보고함' }, od(b)); tool({ do: 'report', result: '보고를 모두 마쳤습니다.' }, od(b));
  t('짧은 두 번째 보고가 결과를 덮지 않음', finish(b).status === '확인 기다림' && row(b).result === LONG, row(b)); see(b);
  b = nw('카드 이름 시험'); tool({ do: 'report', result: LONG }, od(b)); jobs[row(b).job].actions = [{ type: 'calc_browsed', label: '양도소득세' }, { type: 'case_link', case: null }, { type: 'confirm_action', label: '사건 취소' }]; finish(b);
  t('누르는 카드만 남은 것으로 적음', /남은 것\] 사건 취소$/.test(row(b).result) && !/양도소득세|case_link/.test(row(b).result), row(b).result.slice(-80)); see(b);
  { // 이은 사건이 다음 단계로 넘어감 — 진짜 NexJob.js 단계 함수로
    const jc = { console: ctx.console, Date, JSON, Math, Object, Array, String, Number, RegExp };
    vm.createContext(jc); vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/NexJob.js'), 'utf8'), jc);
    const step = a => ({ done: false, clientActions: a, assistantContent: [], toolResults: [] }), j = { round: 1, maxRounds: 16, messages: [], base: { context: { aiPanel: 'order' } }, actions: [] }, lc = () => jc.nxJob_body_(j).context.linkedCase;
    jc.nxJob_applyRes_(j, step([{ type: 'case_link', case: { id: 'C1', 사건명: '가상사건' } }]));
    t('이은 사건이 다음 단계에 실림', lc() && lc().id === 'C1' && lc().name === '가상사건' && jc.nxJob_body_(j).context.aiPanel === 'order', lc());
    jc.nxJob_applyRes_(j, step([])); t('그 뒤 단계에도 남음', lc() && lc().id === 'C1');
    jc.nxJob_applyRes_(j, step([{ type: 'case_link', case: null }])); t('풀면 빠짐', !lc());
  }
  b = nw('고쳐 보고 시험'); tool({ do: 'report', result: LONG }, od(b)); tool({ do: 'report', result: LONG + ' 고침' }, od(b)); t('고친 결과는 새로 받음', / 고침$/.test(row(b).result)); tool({ do: 'report', blocked: '원문이 없음' }, od(b)); t('나중에 막혀도 결과는 남음', finish(b).status === '막힘' && / 고침$/.test(row(b).result), row(b)); api('drop', { id: b });
  b = nw('한마디 보고 시험'); const r1 = tool({ do: 'report', result: '보고함' }, od(b)); t('한마디뿐인 첫 보고는 거절', !r1.ok && /결과 글 전체/.test(r1.error) && !row(b).result, r1);
  tool({ do: 'report', result: LONG }, od(b)); finish(b); api('again', { id: b, text: '짧게 다시' }); tool({ do: 'report', result: '짧은 새 결과' }, od(b)); t('다시 시킨 일의 짧은 결과는 받음', finish(b).status === '확인 기다림' && row(b).result === '짧은 새 결과', row(b)); see(b);
}

// 클로드 앱
const APP = vm.runInContext('OR_APP_FILE_', ctx), DONE = vm.runInContext('OR_APP_DONE_', ctx), appRows = () => JSON.parse(disk[APP]).rows, appDone = x => { disk[DONE] = JSON.stringify({ rows: [].concat(x) }); };
a = give('앱팀', '단추 자리 고치기'); t('앱 길 — 목록에 오름', st(a) === '하는 중' && way(a) === 'app' && appRows().length === 1 && appRows()[0].id === a && appRows()[0].job === row(a).job, row(a));
tick(11); t('앱이 답하기 전엔 기다림', st(a) === '하는 중');
appDone({ id: a, job: 'app_옛일감', result: '옛 답입니다 옛 답' }); tick(11); t('다른 일감의 답은 안 받음', st(a) === '하는 중');
appDone({ id: a, job: row(a).job, result: '고침 준비했습니다' }); tick(11); t('앱 길 한 바퀴', st(a) === '확인 기다림' && !appRows().length && see(a), row(a));
a = give('앱팀', '둘째 고치기'); appDone({ id: a, job: row(a).job, blocked: '시험이 실패했습니다' }); tick(11); t('앱이 막혔다면 까닭과 함께 막힘', st(a) === '막힘' && /시험이 실패/.test(row(a).why));
api('drop', { id: a }); a = give('앱팀', '셋째 고치기'); tick(4 * 1440 + 5); t('나흘 넘으면 막힘', st(a) === '막힘' && !appRows().length); api('drop', { id: a });
a = give('앱팀', '넷째 고치기'); api('drop', { id: a }); t('거두시면 앱 목록에서도 빠짐', !appRows().length, appRows());

// 무료 제미나이
freeAns = { ok: true, 답: '요약 답입니다' }; a = give('무료팀', '법령 요약'); t('말씀하시는 자리에서 기다리게 하지 않음', st(a) === '받음' && !calls.free);
tick(); t('무료 길 한 바퀴', st(a) === '확인 기다림' && /요약 답입니다/.test(row(a).result) && /원문으로 확인/.test(row(a).result) && way(a) === 'free' && see(a), row(a));
t('매뉴얼과 말씀이 함께 감', /매뉴얼 본문/.test(asked[0]) && /법령 요약/.test(asked[0]));
a = give('무료팀', '법령 요약 하나'); const a2 = give('무료팀', '법령 요약 둘'); let n0 = calls.free; tick(); t('한 번에 하나만 물음', calls.free === n0 + 1); tick(); t('다음 점검에 이어서', st(a) === '확인 기다림' && st(a2) === '확인 기다림'); see(a); see(a2);
freeAns = { ok: false, 보냄: true, why: '오늘 몫을 다 썼습니다' }; a = give('무료팀', '법령 요약 셋'); tick(); t('무료 길이 막히면 까닭', st(a) === '막힘' && /몫/.test(row(a).why)); api('drop', { id: a });
n0 = calls.free; a = give('무료팀', '홍길동 건 요약'); tick(); t('고객 글이면 안 보내고 넥스가', calls.free === n0 && st(a) === '하는 중' && way(a) === 'nex' && !!jobOf(a), row(a)); finish(a); api('drop', { id: a });
freeAns = { ok: false, 보냄: false }; a = give('무료팀', '법령 요약 넷'); tick(); t('보내기 전에 걸려도 넥스가', way(a) === 'nex' && st(a) === '하는 중'); finish(a); api('drop', { id: a });
n0 = calls.free; r = tool({ do: 'create', text: '법령 요약', team: '무료팀' }, null, { id: 'C9' }); a = r.지시.번호; tick(); t('사건 딸린 지시는 넥스가', calls.free === n0 && way(a) === 'nex', row(a)); finish(a); api('drop', { id: a });
freeAns = { ok: true, 답: '파일에 담을 긴 글입니다' }; r = tool({ do: 'create', text: '법령 요약 표', team: '무료팀', kind: 'file', out: '요약표' }); a = r.지시.번호; tick(); t('파일로 내라 하면 GAS가 파일을 만듦', st(a) === '확인 기다림' && /M1m/.test(row(a).files), row(a)); see(a);

// 자동 흐름
const Q = i => 'Q' + fmt(new D(now), 'yyyy-MM-dd HH:mm').replace(/\D/g, '').slice(2) + '00' + String(i).padStart(2, '0');
flowAns = { ok: true, 번호: Q(1) }; resAns = { 기다림: true }; a = give('흐름팀', '자료 조사'); min(1); flowAns = { ok: true, 번호: Q(1) }; ctx.or_tick_();
t('흐름에 물음', st(a) === '하는 중' && way(a) === 'flow' && row(a).job.includes(Q(1).slice(0, 8)), row(a));
const b2 = give('흐름팀', '자료 조사 둘'); n0 = calls.flow; tick(); t('흐름은 하나씩', calls.flow === n0 && st(b2) === '받음');
resAns = { ok: true, 답: '조사한 답입니다', 알림: '출처 확인' }; flowAns = { ok: true, 번호: Q(2) }; tick(); t('흐름 길 한 바퀴', st(a) === '확인 기다림' && /출처 확인/.test(row(a).result) && see(a), row(a));
resAns = { ok: false, why: '답이 섞였습니다' }; tick(); tick(); t('섞인 답이면 막힘', st(b2) === '막힘' && /섞/.test(row(b2).why), row(b2)); api('drop', { id: b2 });
resAns = { 기다림: true }; min(1); flowAns = { ok: true, 번호: Q(3) }; a = give('흐름팀', '자료 조사 셋'); ctx.or_tick_(); tick(5); t('흐름 답을 기다림', st(a) === '하는 중'); tick(61); t('한 시간 넘으면 막힘', st(a) === '막힘', row(a)); api('drop', { id: a });
flowAns = { ok: false, 보냄: false }; a = give('흐름팀', '자료 조사 넷'); tick(); t('흐름이 차 있으면 기다렸다 다시', st(a) === '받음', row(a)); n0 = calls.flow; tick(); t('3분 안엔 다시 안 물음', calls.flow === n0); flowAns = { ok: true, 번호: Q(4) }; min(4); flowAns.번호 = Q(4); ctx.or_tick_(); t('그 뒤 다시 물음', st(a) === '하는 중' && calls.flow === n0 + 1, row(a)); api('drop', { id: a });
flowAns = { ok: false, 보냄: false, 걸린것: ['이름'] }; min(4); a = give('흐름팀', '자료 조사 다섯'); tick(); t('흐름에서 걸리면 넥스가', way(a) === 'nex', row(a)); finish(a); api('drop', { id: a });

// 붙여 넣기
a = give('손팀', '깊은 조사'); t('붙여 넣을 글 마련', st(a) === '하는 중' && way(a) === 'hand' && /깊은 조사/.test(row(a).result) && /매뉴얼 본문/.test(row(a).result), row(a));
tick(61); t('재촉 없이 기다림', st(a) === '하는 중'); t('빈 답 거절', !api('paste', { id: a, text: ' ' }).success);
t('붙여 넣은 답은 담당이 가려 마무리', api('paste', { id: a, text: '앱에서 받은 답입니다' }).success && way(a) === 'nex' && !row(a).result && /앱에서 받은 답입니다[\s\S]*네가 이 일의 담당이다/.test(jobOf(a)._b.messages[0].content), row(a)); tool({ do: 'report', result: '가려서 낸 결과입니다' }, od(a)); t('담당의 결과가 올라감', finish(a).status === '확인 기다림' && /^가려서 낸 결과입니다[\s\S]*\[제미나이 자문\] 직접 물으신 제미나이의 답을 담당이 가려 씀/.test(row(a).result) && see(a), row(a)); t('두 번 못 올림', !api('paste', { id: a, text: '또 올립니다 답' }).success);
a = give('손팀', '홍길동 깊은 조사'); t('고객 글이면 붙여 넣을 글 대신 넥스가', way(a) === 'nex' && st(a) === '하는 중', row(a)); t('넥스 일엔 답을 못 올림', !api('paste', { id: a, text: '답입니다 답' }).success); finish(a); api('drop', { id: a });
a = give('손팀', '셋째 깊은 조사'); grid[row(a)._r - 1][2] = '말씀을 고친 조사'; tick(61); tick(); t('말씀을 고치시면 글도 새로', st(a) === '하는 중' && /말씀을 고친/.test(row(a).result), row(a));

// 총괄실장 — 「팀」·「실」로 끝나지 않아도 장부로 일을 받는다(12-30)
const same0 = JSON.stringify(ctx.or_pick_('예규와 판례 찾기'));
TABLE = TABLE.trimEnd() + '\n| 총괄실장 [GAS+클AP] | 예규와 판례 찾기, 일 나누기 | 묶은 답 | 없음 |\n| 부총괄실장 [GAS+클AP] | 없는 자리 | 답 | 없음 |\n| 대표 | 신고 제출 | 결재 | 없음 |\n';
manuals.push('넥스_팀매뉴얼_총괄실장.md', '넥스_팀매뉴얼_부총괄실장.md'); Object.keys(cache).forEach(k => delete cache[k]);
t('총괄실장만 더 오름', L().teams.some(x => x.name === '총괄실장' && x.ready && x.via === 'nex') && !L().teams.some(x => /^(부총괄실장|대표)$/.test(x.name)), L().teams);
t('낱말로는 총괄실장에 안 감', JSON.stringify(ctx.or_pick_('예규와 판례 찾기')) === same0 && ctx.or_pick_('총괄실장이 묶어서 답하라').team.name === '총괄실장');
a = give('총괄실장', '어디까지 됐는지 묶어서 답하라'); t('총괄실장이 일을 받음', st(a) === '하는 중' && jobOf(a)._b.kind === 'order', row(a));
t('일하는 중엔 새로 맡기지 않음(돌지 않음)', tool({ do: 'create', team: '총괄실장', text: '다시 맡김' }, od(a)).ok === false);
t('총괄실장도 대표만 하는 일은 거절', !!ctx.or_guard_('delete_work_case', {}, { order: od(a).order || od(a) }));
tool({ do: 'report', result: '결론은 이렇습니다' }, od(a)); t('총괄실장 한 바퀴', finish(a).status === '확인 기다림' && see(a));

// 대표만 하는 일
const G = (n, i, o) => ctx.or_guard_(n, i, { order: o }), od1 = { id: a };
t('지시 안에서 지우기·보내기 거절', !!G('delete_work_case', {}, od1) && !!G('job_propose_action', { action: 'client_sms' }, od1));
t('직접 하시는 대화는 그대로', !G('delete_work_case', {}, undefined) && !G('job_propose_action', { action: 'client_sms' }, undefined));
t('길을 더해도 번호 안 겹침', new Set(ctx.or_read_(sheet).map(o => o.id)).size === ctx.or_read_(sheet).length);
}
{ // [2026-12-30] 화면 입구 찾기 — 낱말이 모두 맞는 것이 없으면 많이 맞는 차례로(팀이 있는 도구를 「없다」고 멈추지 않게)
  const s = { console, PropertiesService: ctx.PropertiesService, CacheService: ctx.CacheService }; vm.createContext(s);
  ['NexScreenGen.js', 'NexScreen.js'].forEach(n => vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend', n), 'utf8'), s));
  const F = q => s.nexScreenFind_(q), a = F('홈페이지 글 바깥에 올리기'), b = F('홈페이지 글 목록');
  t('일부만 맞아도 입구를 보여 줌', a.찾은입구 > 0 && a.입구.some(r => /^hpost_/.test(r.입구)) && !!a.알림, a.입구.map(r => r.입구));
  t('모두 맞으면 그것만', b.입구.some(r => r.입구 === 'hpost_list') && !b.알림);
  t('하나도 안 맞으면 0건', F('쿠쿠쿠 카카캉').찾은입구 === 0);
}
// [2026-12-31] 주간 업무보고
{
  const keep = [TABLE, grid.slice()], keepNow = now; Object.keys(cache).forEach(k => delete cache[k]); ctx.uwUsd_ = w => Math.round(w / 140) / 10;
  TABLE = '## 대표 직속\n| 자리 | 맡는 일 | 내놓는 것 | 넘길 곳 |\n|---|---|---|---|\n| 예산실 [GAS+클AP저] | 돈 | 표 | 없음 |\n## 재산세부 [GAS]\n| 자리 | 맡는 일 | 내놓는 것 | 넘길 곳 |\n|---|---|---|---|\n| 양도팀 [GAS+클AP] | 양도 | 판정 | 없음 |\n| 취득보유팀 | 취득 | 판정 | 없음 |\n## 지휘와 보고\n| 자리 | 하는 일 | 못 하는 일 | x |\n|---|---|---|---|\n';
  const day = n => fmt(new D(now - n * 86400000), 'yyyy-MM-dd'), R = (id, team, st, at, due, upd) => ['지시-' + id, at + ' 10:00', '홍길동 양도 보라', team, '', '답', due, '보통', st, '결과', '', '값 없음', '', '', upd + ' 10:00', ''];
  grid.length = 1; grid.push(R('0901', '양도팀', '끝', day(5), day(3), day(4)), R('0902', '양도팀', '막힘', day(5), day(1), day(4)), R('0903', '양도팀', '하는 중', day(40), day(-3), day(40)), R('0904', '양도팀', '끝', day(40), day(38), day(38)), R('0905', '옛팀', '받음', day(5), day(-1), day(5)));
  const w = ctx.or_week_({ from: day(7), to: day(1), teams: [{ name: '예산실', won: 14000 }] }), y = w.depts.find(d => d.name === '재산세부'), x = y.teams[0];
  t('부서로 묶음', w.depts.map(d => d.name).join() === '대표 직속,재산세부,업무분장표에 없는 자리', w.depts.map(d => d.name));
  t('팀 보고 — 받음·내놓음·남음·막힘·늦음', [x.got, x.done, x.open, x.stuck, x.late].join() === '2,1,1,1,1', x);
  t('부장 합계', y.got === 2 && y.late === 1 && w.all.got === 3 && w.all.won === 14000 && y.teams[1].idle);
  const W = { from: day(7), to: day(1), used: 14000, prevUsed: 0, teams: [{ name: '예산실', won: 14000 }], kinds: [{ name: '넥스 대화', won: 14000 }], month: { used: 14000, forecast: null, goal: 210000 } };
  const s = ctx.or_weekText_(w, W); t('비서실장 요약 — 번호만, 이름 없음', /모은 자리 4곳 · 그 가운데 한 일 없음 1곳/.test(s) && /지시-0902 양도팀 — 막힘, 늦음/.test(s) && /재산세부: 받음 2 · 내놓음 1 · 남음 1 · 막힘 1 · 늦음 1/.test(s) && /지난주 10달러 · 그 앞주 0달러/.test(s) && !/홍길동|값 없음/.test(s), s);
  const s2 = ctx.or_weekText_(w, Object.assign({}, W, { lastMonth: { used: 28000, goal: 210000, over: false }, room: { at: 'x', old: false, big: ['가'], tight: ['드라이브'], unknown: 1, warn: [] } })); t('요약에 지난달 결산·무료 사용량', /지난달 결산 20달러 · 목표 150달러 안/.test(s2) && /무료 사용량: 여유 적음 드라이브, 모름 1곳/.test(s2) && !/무료 사용량/.test(s), s2);
  const disk = {}; let wf = false, rf = false; ctx.uwWeek_ = () => W; ctx.uwWeekText_ = () => '예산 원본';
  ctx.envFolder_ = () => ({ getFilesByName: n => { if (rf) throw new Error('드라이브 막힘'); let left = disk[n] ? 1 : 0; return { hasNext: () => left > 0, next: () => (left--, { getBlob: () => ({ getDataAsString: () => disk[n] }) }) }; } });
  ctx.envWriteJson_ = (n, o) => { if (wf) throw new Error('용량'); disk[n] = JSON.stringify(o); };
  const dow = (new D(day(0) + 'T12:00:00Z').getUTCDay() + 6) % 7; W.from = day(dow + 7); W.to = day(dow + 1);
  let o1 = api('week'); t('보관 전이면 지금 셈한 것', o1.success && !o1.kept && o1.from === W.from && o1.budget === '예산 원본' && !Object.keys(disk).length, o1);
  wf = true; t('보관 실패를 요약에 적음', /원본을 보관하지 못했습니다/.test(ctx.or_weekKeep_(W).text)); wf = false;
  const k1 = ctx.or_weekKeep_(W); grid.length = 1; const o2 = api('week'), k2 = ctx.or_weekKeep_(W);
  t('굳힌 원본은 장부가 바뀌어도 그대로', !!k1.kept && o2.kept === k1.kept && JSON.stringify(o2.depts) === JSON.stringify(k1.depts) && o2.all.open > 0 && k2.text === k1.text);
  t('원본에는 말씀과 막힌 까닭', /홍길동/.test(JSON.stringify(o2.depts)));
  t('보관 안 된 주는 없다고', api('week', { from: '2026-01-05' }).none === true && !api('week', { from: '../x' }).success);
  rf = true; t('못 읽으면 오류로', !api('week').success);
  TABLE = keep[0]; grid.length = 0; keep[1].forEach(g => grid.push(g)); now = keepNow; Object.keys(cache).forEach(k => delete cache[k]);
}
console.log((bad ? '실패 ' + bad + ' / ' : '') + '통과 ' + ok); process.exit(bad ? 1 : 0);
