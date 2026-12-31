// [2026-12-02] 넥스 이어 하기 시험 — 세무사님 「받은 파일을 반영하여 검토하라고 했는데 뭘 이렇게 헤메고 있나?」
//  → 「이런 문제가 생기지 않도록 철저히 분석하여 조치하라 … 작성중인 검토서에 관련된 파일이 들어오면 자동으로 넥스가 검토를 이어서 하고 결과를 텔레그람으로 보고하도록」
//  실사건(검토서를 쓰는 중 고객이 이음챗으로 배우자 명의 신규주택 계약서 사진을 두 번 보냄)과 같은 모양을 흉내 위에 만들고 진짜 서버 코드를 돌린다.
//  ① 보관 폴더(_이전판 등) 사본은 넥스를 깨우지 않음 ② 새 서류가 줄에 서고 마지막 것 뒤 10분(12-10, 예전 4분) 넥스 일감이 만들어짐(사진은 PDF로 바뀌길 기다림·넥스가 이미 읽은 것은 뺌·하루 한도)
//  ③ 그 사건 넥스가 일하는 동안 뒤 일(물음 풀기·중요한 순간)은 미룸 ④ 뒤 일 첫 글에 사건 형편이 붙음 ⑤ 끝나면 텔레그램 보고·대화에 남김
//  ⑥ 원본 첨부는 한 단계 뒤 대화에서 빠짐 ⑦ 계약서 이름은 우리 쪽 사람·계약일 ⑧ 같은 사진 두 번은 한 장만
//  ⑨ GAS가 먼저 관련·무관·모름으로 가름 — 무관이면 넥스를 부르지 않고 대화에 한 줄만(세무사님 「관련성을 gas가 가려낼 수는 없나?」 → 「권장대로 만들고 커푸배하라」)
//  쓰는 법: node tools/nex-follow-check.js   (고치기 전 판으로: NF_SRC_DIR=옛 gs-backend 폴더 — 그러면 실패해야 맞다)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.NF_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
const read = (f) => { try { return fs.readFileSync(path.join(G, f), 'utf8'); } catch (e) { return ''; } };
const TEXTS = {}, RAW = {}; // 서류의 읽힌 글(없으면 못 읽은 것) · 드라이브 글 파일 내용
const SRC = { eum: read('EumWork.js').split('\n'), code: read('Code.js').split('\n'), job: read('NexJob.js').split('\n'), tg: read('Telegram.js').split('\n'), at: read('AutoTidy.js').split('\n') };
function pick(lines, name) {
  const i = lines.findIndex(l => l.startsWith('function ' + name + '('));
  if (i < 0) return '';
  if (/\}\s*(\/\/.*)?$/.test(lines[i]) && (lines[i].match(/\{/g) || []).length === (lines[i].match(/\}/g) || []).length) return lines[i];
  let j = i + 1; while (j < lines.length && lines[j].replace(/\r$/, '') !== '}') j++;
  return lines.slice(i, j + 1).join('\n');
}

// ── 흉내
let NOW = new Date('2026-12-02T20:30:00+09:00').getTime();
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const props = {}, cache = {};
const SV = {}; // 사건 기록
const CASE = { id: 'c1', 사건명: '가상갑 양도 신고', 상태: '진행', 폴더ID: 'F' };
let FILES = [], JOBS = {}, OPEN = [], SENT = [], CHAT = [], CONVS = {}, LOGS = [], QUEUE = { q: [], moment: [] }, WOKE = [], NIGHTS = [], LIGHT = { impact: true }, /* 싼 길의 가짜 답 — 글을 못 읽은 서류는 싼 길을 거쳐 검토서로 이어진다 */ LLOG = [];
const ctx = {
  Date: FakeDate, JSON, Math, Object, Array, String, Number, RegExp, console,
  Utilities: { formatDate: (d, tz, f) => { const k = new RealDate(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'yyyyMMdd_HHmm' ? k.slice(0, 16).replace(/[-:T]/g, '') : k.slice(0, 19).replace('T', ' '); } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(),
  akReadCase_: id => (id === CASE.id ? CASE : null),
  caseProcLoad_: id => JSON.parse(JSON.stringify(SV[id] || {})),
  caseProcPatch_: (id, fn) => { const s = SV[id] = SV[id] || {}; fn(s); },
  caseProcLogTo_: (sv, rec) => { LOGS.push(rec); },
  caseProcNow_: () => new RealDate(NOW + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' '),
  caseProcToday_: () => new RealDate(NOW + 9 * 3600000).toISOString().slice(0, 10),
  caseProcNexAllFiles_: () => FILES.map(f => Object.assign({}, f)),
  caseProcAiMask_: s => s, caseProcHypTextsForget_: () => {},
  cpNexChatNote_: (c, text, tag) => { CHAT.push({ text, tag }); return { ok: true }; },
  atOn_: () => true,
  ledgerObjList_: () => ({ 물건: [{ 소유자: '가상을(배우자) 단독', 종류: '주택', 소재지: '경기도 가상시 가상동 1 가상아파트 101동 101호', 취득일: '2023-12-20(등기접수, 잠정)' }] }),
  ai_convFolder_: () => ({}), ai_convReadIndex_: () => ({ list: [{ id: 'conv1', caseId: 'c1', fileId: 'convfile', updatedAt: '2026-12-02T20:00:00' }] }),
  DriveApp: { getFileById: id => ({ getBlob: () => ({ getDataAsString: () => (id in RAW ? RAW[id] : JSON.stringify(CONVS[id] || {})) }) }) },
  tc_docText_: f => TEXTS[f.id] || '',
  docParseText_: t => (/매매\s*계약서/.test(t) ? { type: 'contract', label: '매매계약서' } : /가입증명/.test(t) ? { type: 'pension', label: '국민연금 가입증명서' } : /이체확인/.test(t) ? { type: 'bank', label: '이체확인증' } : null),
  caseProcScanName_: p => (p && p.l) || '',
  ai_convLoad: ({ id }) => ({ conversation: JSON.parse(JSON.stringify(CONVS.convfile)) }),
  ai_convSave: ({ conversation }) => { CONVS.convfile = conversation; return { success: true, id: 'conv1' }; },
  nxReplyStat_: () => ({}),
  tg_convIdFor_: () => 'conv1',
  tg_jobsAdd_: id => { QUEUE.tgjobs = (QUEUE.tgjobs || []).concat([id]); }, tg_jobsDrop_: () => {}, tg_kickSoon_: () => {},
  tg_send_: (text, opt) => { SENT.push({ text, opt }); return { ok: true }; }, tg_openBtn_: () => ({ text: '넥스에서 열기' }), tg_ready_: () => true,
  nxJob_openList_: () => OPEN.slice(),
  nxJob_load_: id => JOBS[id] || null,
  nxJob_create_: body => { JOBS[body.jobId] = { id: body.jobId, convId: body.convId, caseId: body.context.linkedCase.id, q: body.q, kind: body.kind, status: 'run', createdMs: NOW, base: { context: body.context, tg: body.tg }, messages: body.messages, maxRounds: body.maxRounds }; OPEN.push(body.jobId); return { id: body.jobId }; },
  cpNexPrereadWake_: (c, o) => { WOKE.push(o); return Object.assign({ ok: true, impact: false, line: '', closed: 0, set: 0, handed: 0, won: 1 }, LIGHT); }, cpNexQHand_: () => {}, cpPrereadGasSplit_: (c, p) => ({ gas: [], wait: [], nex: p }), cpPrereadGasMark_: () => {}, LEDGER_DOC_ROLES_: ['기타'], caseProcAiCut_: (x, n) => String(x).slice(0, n), ledgerLoad_: () => ({ rows: {}, log: LLOG }), nrTs_: x => Date.parse(String(x).replace(' ', 'T') + ':00+09:00'), cpPrereadAtMs_: x => Date.parse(String(x).replace(' ', 'T') + ':00+09:00'), nrFiled_: () => false, nrProtected_: () => ['세무사님 문단'], nrSnapRead_: () => null,
  cpNexMomentAdd_: (id, items) => { QUEUE.moment.push({ id, items }); }, cpNexMomentWake_: () => { WOKE.push('m'); return { impact: false, won: 0 }; },
  // 이음챗
  eumCases_: () => [], eumCaseRooms_: () => [{ pid: 'r1', 고객ID: 'k1', 이름: '가상갑' }], eumCasesOf_: () => ({ own: [CASE] }),
  EUM_M_: 'M', EUM_MH_: [], eumRows_: () => ({ rows: [{ pid: 'r1', 누가: 't', 때: NOW - 5 * 3600000, 글: '가상아파트 취득계약서를 확인해야 합니다. 여기로 올려주시면 고맙겠습니다', 파일: '[]', 사건ID: 'c1' }, { pid: 'r1', 누가: 'c', 때: NOW, 글: '', 파일: '[{"name":"Screenshot_1.jpg"}]', 사건ID: 'c1' }] }),
  eumMsgOfCase_: () => true, eumJson_: (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } }, eumHm_: t => new RealDate(Number(t) + 9 * 3600000).toISOString().slice(5, 16).replace('T', ' '),
};
vm.createContext(ctx);
const nfSrc = read('NexFollow.js');
ok(!!nfSrc, 'NexFollow.js가 있다');
if (nfSrc) vm.runInContext(nfSrc, ctx);
['cpWatchCase_', 'cpNexWroteSame_', 'cpWatchPending_', 'cpNexMomentRun_', 'nfBgTail_', 'tcPdfConvName_', 'tcCaseKnownNames_'].forEach(n => { const s = pick(SRC.code, n); if (s) vm.runInContext(s, ctx); });
{ const i = SRC.eum.findIndex(l => l.startsWith('var EUM_DOC_SYN_')); if (i >= 0) { let j = i; while (!/\];\s*$/.test(SRC.eum[j])) j++; vm.runInContext(SRC.eum.slice(i, j + 1).join('\n') + '\n' + ['eumDocNorm_', 'eumDocKey_', 'eumDocSame_'].map(n => pick(SRC.eum, n)).join('\n'), ctx); } }
vm.runInContext("var TC_NO_NEW_OCR_ = false; var CP_NEXQ_SUPPRESS_ = false, CP_NEX_MOMENT_ = 'cp_nex_moment';", ctx);
['nxJob_dropSeenDocs_', 'nxJob_appendToConv_', 'nxJob_snap_'].forEach(n => { const s = pick(SRC.job, n); if (s) vm.runInContext(s, ctx); });
// [2026-12-23] 봇 글 재검토 — 저절로 이어 하기는 🤖 머리·「알림:」 한 줄·「그대로」 안 보냄(Telegram.js 도우미 함께)
ctx.tg_nightNote_ = k => { NIGHTS.push(k); };
['tg_jobDone_', 'tg_autoHead_', 'tg_unrelated_', 'tg_quiet_'].forEach(n => { const s = pick(SRC.tg, n); if (s) vm.runInContext(s, ctx); });
ctx.tg_ackDrop_ = () => {};
{ const s = pick(SRC.at, 'atDropDupImgs_'); if (s) vm.runInContext(s, ctx); }
const has = n => typeof ctx[n] === 'function';
const min = n => { NOW += n * 60000; };
const held = () => !!JSON.parse(props.NF_FOLLOW || '{}').c1; // 사건 받은함에 있나

// ── 사건 폴더: 검토서 작성 중, 서류 몇 개
let fz = 100; const F = (id, name, dir, extra) => Object.assign({ id, name, dir, size: ++fz, modified: NOW, kind: 'doc' }, extra || {});
FILES = [F('rv', '개별검토서_일시적2주택비과세.md', '보고서'), F('d1', '등기부_가상동.pdf', '제출자료'), F('memo', '의뢰서_양도신고.md', '')];
CONVS.convfile = { id: 'conv1', caseId: 'c1', messages: [{ role: 'user', content: '일시적2주택 비과세 해당여부를 먼저 검토하라' }, { role: 'assistant', content: '조건부입니다 — 신규주택 계약서가 필요합니다.' }] };
SV.c1 = { remaining: [{ id: 'ledger:신규주택 취득일 — 잔금청산일', turn: '세무사님', text: '신규주택 취득일 — 잔금청산일 확인할 매매계약서·잔금 영수증이 필요합니다' }], decisions: {} };
ctx.cpWatchFiles_ = () => FILES.map(f => Object.assign({}, f));
const watch = () => ctx.cpWatchCase_(CASE, { ledger: false });
watch(); // 처음 대조 — 지문만

// ① 보관 폴더 사본
console.log('\n① 보관 폴더 사본');
min(1);
FILES.push(F('bk', '개별검토서_일시적2주택비과세.md', '보고서/_이전판'), F('org', 'IMG_0001.jpg', '제출자료/_원본사진'));
let w = watch();
ok(w.changes.filter(x => x.kind === '새').length === 2 && w.changes.every(x => x.nexSeen), '「_이전판」「_원본사진」에 생긴 파일은 넥스가 본 것으로(깨우지 않음)');
ok(ctx.cpWatchPending_(SV.c1).length === 0, '넥스가 못 본 변동 0개');
ok(!props.NF_FOLLOW, '보관 폴더 사본은 이어 하기 줄에 서지 않음');

// ② 새 서류 → 줄 → 넥스 일감
console.log('\n② 새 서류가 들어오면');
min(1);
FILES.push(F('j1', 'Screenshot_1.jpg', '제출자료', { kind: 'image', size: 777 }), F('j2', 'Screenshot_1.jpg', '제출자료', { kind: 'image', size: 777 }));
w = watch();
ok(held(), '검토서가 있는 사건에 새 서류가 오면 이어 하기 줄에 선다');
let lines = has('nfRun_') ? ctx.nfRun_(NOW, 300000) : [];
ok(Object.keys(JOBS).length === 0, '바로 시작하지 않는다(조용해지길 기다림)');
min(3); // 저절로 정리: 사진 → PDF(원본은 _원본사진으로, 같은 사진 하나는 중복으로 옮김)
FILES = FILES.filter(f => f.id !== 'j1' && f.id !== 'j2').concat([F('j1', 'Screenshot_1.jpg', '제출자료/_원본사진', { kind: 'image' }), F('j2', 'Screenshot_1.jpg', '제출자료/_원본사진', { kind: 'image' }), F('p1', '매매계약서_가상을_20230422.pdf', '제출자료')]);
SV.c1.tidyOwn = { p1: NOW }; FILES.find(f => f.id === 'p1').modified = NOW;
w = watch();
min(2); lines = has('nfRun_') ? ctx.nfRun_(NOW, 300000) : [];
ok(Object.keys(JOBS).length === 0, 'PDF가 생긴 뒤 20분이 안 됐으면 아직 기다린다');
min(18); lines = has('nfRun_') ? ctx.nfRun_(NOW, 300000) : [];
const jid = Object.keys(JOBS)[0], job = JOBS[jid];
ok(!!job, '20분 조용하면 넥스 일감이 만들어진다 — ' + (lines[0] || ''));
if (job) {
  const p = job.messages[0].content;
  ok(/제출자료\/매매계약서_가상을_20230422\.pdf/.test(p) && !/Screenshot/.test(p.split('작성 중인 검토서')[0]), '일감 글에 새 PDF만(원본 사진 폴더로 간 사진은 빠짐)');
  ok(/보고서\/개별검토서_일시적2주택비과세\.md/.test(p), '일감 글에 작성 중인 검토서');
  ok(/가상을\(배우자\)/.test(p) && /잔금청산일/.test(p) && /취득계약서를 확인해야/.test(p), '일감 글에 사건 형편(세대원 물건·받기로 한 증빙·이음챗 요청)');
  ok(/관련 없음/.test(p) && /read_drive_file raw\)는 쓰지 않는다/.test(p), '일감 글에 울타리(관련 없으면 한 줄로 끝·원본 통째 읽기 금지)');
  ok(job.kind === 'follow' && job.base.tg && job.base.tg.auto && job.base.context.linkedCase.id === 'c1' && job.convId === 'conv1', '일감이 그 사건·그 대화에 이어지고 텔레그램 보고 표시가 있다');
  ok((QUEUE.tgjobs || []).indexOf(jid) !== -1, '곧바로 돌릴 줄에 선다');
  ok((SV.c1.fileChanges || []).filter(x => x.id === 'p1').every(x => x.nexSeen), '그 서류는 미리 읽기가 또 깨어나지 않게 본 것으로');
  ok(!held() && SV.c1.nexFollow.runs.length === 1, '줄에서 빠지고 사건 기록에 남는다');
}

// ③ 넥스가 일하는 동안 뒤 일은 미룸
console.log('\n③ 넥스가 그 사건 일을 하는 동안');
ok(has('nfChatBusy_') && ctx.nfChatBusy_('c1') === true && ctx.nfChatBusy_('other') === false, '그 사건 일감이 도는 중임을 안다(다른 사건은 아님)');
{ props.NF_FOLLOW = JSON.stringify({ c1: { at: NOW - 3 * 3600000, last: NOW - 3 * 3600000, ids: [], q: 1 } }); WOKE = []; const l0 = props.NF_FOLLOW_LAST; delete props.NF_FOLLOW_LAST; const n0 = Object.keys(JOBS).length; ctx.nfRun_(NOW, 600000);
ok(!WOKE.length && Object.keys(JOBS).length === n0 && held(), '받은함은 깨우지 않고 그대로 둔다'); delete props.NF_FOLLOW; if (l0) props.NF_FOLLOW_LAST = l0; }
props.cp_nex_moment = JSON.stringify([{ id: 'c1', items: ['새 쟁점'] }]); WOKE = []; QUEUE.moment = [];
let mr = ctx.cpNexMomentRun_(NOW, 600000);
ok(WOKE.length === 0 && QUEUE.moment.length === 1, '중요한 순간도 깨우지 않고 줄에 다시 세운다 — ' + (mr[0] || ''));

// ⑤ 끝나면 텔레그램·대화
console.log('\n⑤ 끝나면');
if (job) {
  job.status = 'done'; job.reply = '검토서 결론이 조건부에서 비과세 요건 충족으로 바뀌었습니다.\n근거: 계약서 잔금 약정일과 등기접수일이 같습니다.'; job.actions = [];
  SENT = []; ctx.tg_jobDone_(job);
  ok(SENT.length === 1 && /^🤖 가상갑 양도 신고 · 서류 1개 — 바뀜\n/.test(SENT[0].text) && /비과세 요건 충족/.test(SENT[0].text) && SENT[0].opt.topic === 'work', '텔레그램 업무 주제로 「무슨 사건·무슨 서류 → 결론」이 간다');
  ctx.tg_jobDone_(job); ok(SENT.length === 1, '한 번만 보낸다');
  // [2026-12-23] 알림 한 줄
  const al = (reply, did) => { const j = { reply, did }; const a = ctx.nfTakeAlert_(j); return { k: a.k, t: a.t, reply: j.reply }; };
  let a = al('결론이 바뀌었습니다.\n근거 한 줄\n\n알림: [바뀜] 잔금일이 확인돼 비과세 요건 충족');
  ok(a.k === '바뀜' && a.t === '잔금일이 확인돼 비과세 요건 충족' && !/알림:/.test(a.reply) && /근거 한 줄/.test(a.reply), '「알림:」 줄을 떼고 보고는 대화에 그대로');
  a = al('**보고**\n본문\n**알림: [여쭘]** 취득가액을 정해 주셔야 함'); ok(a.k === '여쭘' && a.t === '취득가액을 정해 주셔야 함', '굵은 글씨로 감싸도 알아본다 — ' + JSON.stringify(a));
  ok(al('검토서는 그대로입니다.').k === '그대로' && al('정리했습니다.', { save: true }).k === '바뀜' && al('관련 없음 — 다른 사건 서류', { work: true }).k === '그대로' && al('취득계약서를 보내 주세요.').k === '여쭘', '표시가 없으면 실제로 한 일로 가른다');
  a = al('알림: [그대로] 달라진 것 없음'); ok(a.reply === '달라진 것 없음', '알림 줄만 있으면 그 글을 대화에 남긴다');
  const fin = (alert, hour) => { const j = Object.assign({}, job, { id: 'jx' + Math.random(), tgSent: false, alert }); const keep = NOW; NOW = Date.parse('2026-12-23T' + hour + ':00:00+09:00'); SENT = []; ctx.tg_jobDone_(j); NOW = keep; return SENT.slice(); };
  ok(fin({ k: '그대로', t: 'x' }, '14').length === 0, '「그대로」는 보내지 않는다');
  const day = fin({ k: '바뀜', t: 'x' }, '14'); NIGHTS = []; const night = fin({ k: '바뀜', t: 'x' }, '03');
  ok(!day[0].opt.silent && night[0].opt.silent === true && night[0].opt.alert && NIGHTS.length === 1, '밤 10시~아침 8시는 소리 없이, 밤 건수로 센다');
  // [2026-12-23] 1분 틱 둘이 겹쳐도 한 번만
  { const keepStart = ctx.nfStart_; let n = 0; vm.runInContext("nfSet_({ cz: { at: 1, last: 1, ids: ['f1'] } })", ctx);
    ctx.__inner = () => { n++; if (n === 1) { ctx.__second = vm.runInContext("nfClaim_('cz')", ctx); } return { why: '시험' }; };
    vm.runInContext("nfStart_ = function () { return __inner(); }; var __e1 = nfClaim_('cz'), __e2 = nfClaim_('cz');", ctx);
    ok(ctx.__e1 && ctx.__e1.ids[0] === 'f1' && ctx.__e2 === null && !vm.runInContext("nfGet_().cz", ctx), '먼저 꺼낸 틱만 일을 한다(둘째는 빈손)');
    vm.runInContext("nfSet_({ cz: { at: 5, last: 9, ids: ['f2'] } }); nfPutBack_('cz', __e1); nfFree_('cz');", ctx);
    const z = vm.runInContext('nfGet_().cz', ctx); ok(z.ids.join() === 'f1,f2' && z.at === 1 && z.last === 9, '되돌릴 때 그사이 온 서류와 합친다'); vm.runInContext('nfSet_({})', ctx); ctx.nfStart_ = keepStart; }
  ctx.nxJob_appendToConv_(job);
  const ms = CONVS.convfile.messages, last = ms[ms.length - 1];
  ok(last.role === 'assistant' && /^📎 저절로 이어 하기 — 새 서류/.test(last.content) && /비과세 요건 충족/.test(last.content), '대화에 넥스 글로 남는다(무슨 일이었는지 머리에)');
  ok(!ms.some(m => m.role === 'user' && /저절로 이어 하기/.test(m.content)), '세무사님이 하신 말처럼 넣지 않는다');
  ok(ctx.nfChatBusy_('c1') === false, '끝난 뒤에는 뒤 일을 막지 않는다');
}

// ④ 뒤 일 첫 글의 사건 형편
console.log('\n④ 뒤에서 도는 넥스가 받는 사건 형편');
const tail = has('nfBgTail_') ? ctx.nfBgTail_(CASE) : '';
ok(/가상을\(배우자\) 단독/.test(tail), '세대원 소유 물건');
ok(/잔금청산일/.test(tail), '받기로 한 증빙·열린 물음');
ok(/세무사님: 가상아파트 취득계약서를 확인해야/.test(tail) && /고객: \(글 없음\) \[파일 Screenshot_1\.jpg\]/.test(tail), '이음챗 요청과 고객이 보낸 파일');
ok(/「일시적2주택 비과세 해당여부를 먼저 검토하라」/.test(tail) && !/저절로 이어 하기 — 새 서류/.test(tail.split('최근 하신 말씀')[1] || ''), '세무사님이 넥스 창에서 하신 말씀(넥스 글은 아님)');
ok(/「무관」「기타」로 정하거나/.test(tail), '「무관」으로 적기 전에 맞대어 보라는 읽는 법');
['cpNexPrereadWake_'].forEach(n => ok(/nfBgTail_\(c\)/.test(pick(SRC.code, n)), n + ' 첫 글에 사건 형편이 붙는다'));
ok(/nfRun_\(started, DEADLINE\)/.test(pick(SRC.code, 'cpWatchTick_')) && !/cpNexPrereadWake_/.test(pick(SRC.code, 'cpWatchTick_')), '1분 틱은 받은함(nfRun_)만 돌리고 따로 깨우지 않는다');

// ② 덧 — 넥스가 이미 읽은 서류·하루 한도·검토서 없는 사건
console.log('\n② 덧 — 하지 않는 경우');
if (has('nfRun_')) {
  OPEN = []; JOBS = {}; delete props.NF_FOLLOW_LAST;
  min(10); FILES.push(F('p2', '잔금영수증.pdf', '제출자료')); watch();
  SV.c1.nexRead = { p2: { at: 'x', m: FILES.find(f => f.id === 'p2').modified } }; // 세무사님이 먼저 시키셔서 넥스가 읽음
  min(21); lines = ctx.nfRun_(NOW, 300000);
  ok(Object.keys(JOBS).length === 0 && /이미 읽었/.test(lines[0] || ''), '넥스가 이미 읽은 서류면 시작하지 않는다 — ' + (lines[0] || ''));
  // [2026-12-30] 3시간 사이·하루 2번 — 넘친 서류는 버리지 않고 다음 차례에 함께
  const go = () => { lines = ctx.nfRun_(NOW, 300000); return Object.keys(JOBS).length; }, day0 = NOW;
  NOW = Date.parse('2026-12-04T09:00:00+09:00'); FILES.push(F('p3', '이체내역1.pdf', '제출자료', { size: 301 })); watch(); min(21); ok(go() === 1, '첫 번');
  OPEN = []; min(5); FILES.push(F('p31', '이체내역2.pdf', '제출자료', { size: 302 })); watch(); min(30); ok(go() === 1 && held(), '3시간 안에는 다시 돌지 않고 줄에 둔다');
  min(160); ok(go() === 2, '3시간이 지나면 둘째 번');
  OPEN = []; min(5); FILES.push(F('p32', '이체내역3.pdf', '제출자료', { size: 303 })); watch(); min(240); ok(go() === 2 && held(), '하루 2번을 넘으면 그날은 줄에 둔다');
  NOW = Date.parse('2026-12-05T00:10:00+09:00'); ok(go() === 3 && /이체내역3/.test(Object.values(JOBS)[2].messages[0].content), '다음 날 그 서류로 돈다');
  OPEN = []; delete props.NF_FOLLOW_LAST; min(5); FILES.push(F('p33', '이체내역3(1).pdf', '제출자료', { size: 303 })); watch(); min(21); ok(go() === 3, '크기까지 같은 서류를 다시 보내면 돌지 않는다 — ' + (lines[0] || ''));
  const no = ['보고서_외부/설명서.pdf|보고서_외부', '건축물대장_가상동 1.pdf|확보자료', '토지이용계획_토지이음_가상동 1.pdf|확보자료', '납부서_가상갑.pdf|', '양도소득세_신고서.pdf|', '접수증.pdf|', 'x.pdf|양도코리아'];
  ok(no.every(x => { const [n, d] = x.split('|'); return !ctx.nfIncoming_({ name: n.split('/').pop(), dir: d }); }) && ['매매계약서.pdf|제출자료', '납부서_취득세.pdf|제출자료', '등기부.pdf|확보자료', '의뢰서.pdf|'].every(x => { const [n, d] = x.split('|'); return ctx.nfIncoming_({ name: n, dir: d }); }), '서버가 떼어 온 대장·우리가 낸 신고서는 새 서류가 아니고, 고객이 낸 것은 새 서류');
  NOW = Math.max(NOW, day0); JOBS = {}; OPEN = [];
  SV.c1.nexFollow.runs = [];
  FILES = FILES.filter(f => f.id !== 'rv'); min(1); FILES.push(F('p4', '주민등록초본.pdf', '제출자료')); watch();
  ok(held(), '검토서가 없는 사건도 같은 받은함에');
  WOKE = []; delete props.NF_FOLLOW_LAST; min(21); lines = ctx.nfRun_(NOW, 300000);
  ok(WOKE.length === 1 && WOKE[0].files.some(f => f.id === 'p4') && !Object.keys(JOBS).length && !held(), '검토서가 없으면 싼 길로 한 번 — ' + (lines[0] || ''));
  SV.c1.fileChanges.forEach(x => { x.nexSeen = true; });
  FILES.push(F('rv', '개별검토서_일시적2주택비과세.md', '보고서')); watch();
  min(1); FILES.push(F('n1', '개별검토서_일시적2주택비과세.md', '보고서', { id: 'n1x' })); SV.c1.nexWrote = {}; watch();
  ok(!held(), '보고서 폴더에 생긴 파일(넥스·세무사님이 쓴 글)은 들어온 서류가 아니다');
  props.NF_FOLLOW_OFF = '1'; min(1); FILES.push(F('p5', '가족관계증명서.pdf', '제출자료')); watch();
  ok(!held(), '끄기(NF_FOLLOW_OFF = 1)면 줄에 서지 않는다'); delete props.NF_FOLLOW_OFF;
}

// ⑨ GAS 관련성 판정
console.log('\n⑨ GAS가 먼저 가른다');
if (has('nfRelate_')) {
  RAW.rv = '# 검토서\n\n## 결론\n조건부\n\n## 확인 필요 사항\n| ① | 신규주택 매매계약서·잔금 영수증 | 고객에게 |\n\n## 부록\n';
  const pad = ' 이 서류는 시험용으로 만든 글이며 숫자 2026 1234 5678 을 포함한다 그리고 충분히 길다';
  const T = { contract: '아파트 매매계약서 소재지 경기도 가상시 가상동 1 가상아파트 101동 101호 매수인 성명 가상을' + pad, pension: '국민연금 가입증명서 성명 가상갑 가입기간' + pad, bank: '이체확인증 받는 분 가상병 보낸 분 가상을 금액' + pad, far: '아파트 매매계약서 소재지 부산광역시 다른구 다른동 5 다른아파트 2동 3호 매수인 성명 가상정' + pad };
  const base = ctx.nfRelateBase_(CASE, { remaining: [], decisions: {} }, { id: 'rv' });
  ok(/매매계약서/.test(base.need) && base.objs.length === 1 && base.names.join() === '가상을', '맞댈 거리: 검토서 「확인 필요 사항」·장부 물건 낱말·세대원 이름(납세자 본인 이름은 뺌)');
  const rl = (id, t) => { TEXTS[id] = t; return ctx.nfRelate_(CASE, { id, name: id + '.pdf' }, base); };
  let r = rl('x1', T.contract);
  ok(r.v === '관련' && r.why.some(w => /확인 필요 사항/.test(w)) && r.why.some(w => /장부 물건 1번/.test(w)) && r.why.some(w => /세대원 이름/.test(w)), '배우자 명의 신규주택 계약서 → 관련(' + r.why.length + '가지 근거)');
  r = rl('x2', T.pension); ok(r.v === '무관' && r.kind === '국민연금 가입증명서', '납세자 이름만 나오는 다른 종류 서류 → 무관 — ' + r.why[0]);
  r = rl('x3', T.bank); ok(r.v === '관련' && /세대원 이름/.test(r.why.join()), '종류는 안 맞아도 세대원 이름이 나오면(배우자 이체확인증) → 관련');
  r = rl('x4', ''); ok(r.v === '모름', '글자가 안 읽힌 서류 → 모름(넥스가 읽어 보고 정함)');
  r = rl('x5', '무슨 서류인지 알 수 없는 글' + pad); ok(r.v === '모름', '종류를 못 알아본 서류 → 모름');
  const b2 = ctx.nfRelateBase_(Object.assign({}, CASE, { 증빙목록: [{ source: 'requested', label: '취득 매매계약서(신규주택)', status: '미확보' }] }), { remaining: [{ id: 'q', text: '이체확인증으로 잔금 지급일 확인' }], decisions: {} }, null);
  TEXTS.x6 = T.far; r = ctx.nfRelate_(CASE, { id: 'x6', name: 'x6.pdf' }, Object.assign({}, b2, { objs: [], names: [] }));
  ok(r.v === '관련' && /받기로 한 증빙/.test(r.why[0]), '받기로 한 증빙과 종류가 맞으면 → 관련 — ' + r.why[0]);
  TEXTS.x7 = '이체확인증 받는 분 가상병' + pad; r = ctx.nfRelate_(CASE, { id: 'x7', name: 'x7.pdf' }, Object.assign({}, b2, { ev: [], objs: [], names: [] }));
  ok(r.v === '관련' && /열린 물음/.test(r.why[0]), '열린 물음에 그 서류 종류가 나오면 → 관련');
  ctx.ledgerLoad_ = () => ({ rows: { 'ev:잔금': { state: '증빙받을것', label: '잔금 이체확인증', ask: '잔금 실제 지급일' }, 'x.y': { state: '확정', label: '매매계약서' } } });
  const b3 = ctx.nfRelateBase_(CASE, { remaining: [], decisions: {} }, null);
  ok(b3.ev.length === 1 && /잔금 이체확인증/.test(b3.ev[0]), '장부의 「증빙받을것」 줄도 받기로 한 증빙으로 본다(확정 줄은 아님)');
  ctx.ledgerLoad_ = () => ({ rows: {}, log: LLOG });
  // 흐름 — 무관만 오면 넥스를 부르지 않는다
  LIGHT = {};
  OPEN = []; JOBS = {}; SENT = []; CHAT = []; SV.c1.nexFollow = { runs: [] }; SV.c1.nexRead = {}; delete props.NF_FOLLOW;
  { const seen = {}; FILES = FILES.filter(f => (f.id === 'rv' || f.id === 'd1') && !seen[f.id] && (seen[f.id] = 1)); } watch(); delete props.NF_FOLLOW; // 검토서와 예전부터 있던 등기부만 남김
  min(1); FILES.push(F('u1', '국민연금 가입증명서_20261130.pdf', '제출자료')); TEXTS.u1 = T.pension; watch(); min(21); delete props.NF_FOLLOW_LAST;
  lines = ctx.nfRun_(NOW, 300000);
  ok(Object.keys(JOBS).length === 0 && SENT.length === 0, '무관한 서류만 오면 넥스 일감도 텔레그램도 없다 — ' + (lines[0] || ''));
  ok(CHAT.length === 1 && CHAT[0].tag === 'GAS 새 서류 확인' && /국민연금 가입증명서_20261130\.pdf/.test(CHAT[0].text) && /검토를 잇지 않았습니다/.test(CHAT[0].text), '대화에 GAS 글 한 줄');
  ok((SV.c1.fileChanges || []).filter(x => x.id === 'u1').every(x => x.nexSeen) && !held(), '그 서류로 미리 읽기도 깨우지 않고 줄에서 빠진다');
  // [2026-12-31 한 길로] 모르는 서류뿐이면 싼 길로 먼저 — 달라질 만하지 않으면 거기서 끝, 달라질 만하면 검토서를 잇는다
  min(1); FILES.push(F('k0', '스캔0000.pdf', '제출자료')); watch(); min(21); delete props.NF_FOLLOW_LAST; WOKE = []; lines = ctx.nfRun_(NOW, 300000);
  ok(WOKE.length === 1 && WOKE[0].quiet && !Object.keys(JOBS).length, '모르는 서류뿐 → 싼 길로 읽고 끝 — ' + (lines[0] || '')); SV.c1.fileChanges.forEach(x => { x.nexSeen = true; });
  min(1); FILES.push(F('k9', '스캔0009.pdf', '제출자료')); watch(); min(21); delete props.NF_FOLLOW_LAST; WOKE = []; LIGHT = { impact: true }; ctx.nfRun_(NOW, 300000);
  ok(WOKE.length === 1 && Object.keys(JOBS).length === 1, '달라질 만하면 이어서 검토서 일감 하나'); LIGHT = {}; OPEN = []; JOBS = {};
  // 일감 만들기가 안 되면 10분 뒤 다시, 세 번까지 — 싼 길을 되풀이하지 않는다
  { const mk = ctx.nxJob_create_; ctx.nxJob_create_ = () => ({ error: '막힘' }); min(1); FILES.push(F('k8', '스캔0008.pdf', '제출자료')); watch(); min(21); delete props.NF_FOLLOW_LAST; WOKE = []; LIGHT = { impact: true };
    for (let i = 0; i < 6; i++) { ctx.nfRun_(NOW, 300000); min(11); } ok(WOKE.length === 1 && !held(), '일감을 못 만들어도 AI는 한 번만 — ' + WOKE.length); ctx.nxJob_create_ = mk; LIGHT = {}; SV.c1.fileChanges.forEach(x => { x.nexSeen = true; }); }
  // 급한 서류 — 3분, 3시간 사이 없이, 무관이라도 읽는다
  min(1); delete props.NF_FOLLOW; FILES.push(F('h1', '과세예고통지서.pdf', '제출자료')); TEXTS.h1 = T.pension; watch(); props.NF_FOLLOW_LAST = JSON.stringify({ c1: { t: NOW, d: new RealDate(NOW + 9 * 3600000).toISOString().slice(0, 10), n: 2 } }); min(4); WOKE = []; ctx.nfRun_(NOW, 300000);
  ok(WOKE.length === 1 && WOKE[0].files[0].id === 'h1', '과세예고 통지는 4분 만에, 하루 두 번을 다 썼어도 본다'); SV.c1.fileChanges.forEach(x => { x.nexSeen = true; });
  // 세무사님이 정하신 값 — 한 번만
  LLOG = [{ by: '세무사님', what: '값 정함', path: 'a0.price', detail: '5억', at: ctx.caseProcNow_() }, { by: '넥스', what: '값 정함', path: 'a0.x', at: ctx.caseProcNow_() }, { by: '세무사님', what: '값 정함', path: 'doc:가.role', at: ctx.caseProcNow_() }];
  delete props.NF_FOLLOW_LAST; delete props.NF_FOLLOW; WOKE = []; let gt = ctx.nfGather_(CASE, SV.c1); ok(gt && gt.sets === 1 && !WOKE.length && !Object.keys(JOBS).length, '밤 모으기는 넣기만(AI 0번), 세무사님 값 하나만 센다');
  min(21); ctx.nfRun_(NOW, 300000); const js = Object.values(JOBS)[0], ps = js ? js.messages[0].content : ''; ok(/a0\.price — 5억/.test(ps) && !/a0\.x/.test(ps) && /세무사님 문단/.test(ps) && !WOKE.length, '정하신 값은 검토서 일감으로, 세무사님 문단과 함께');
  ok(ctx.nfGather_(CASE, SV.c1) === null, '넘긴 값은 다음 밤에 다시 넣지 않는다'); LLOG = []; OPEN = []; JOBS = {}; WOKE = [];
  // 흐름 — 관련·무관·모름이 섞여 오면
  min(1); FILES.push(F('r1', '매매계약서_가상을_20230422.pdf', '제출자료'), F('u2', '국민연금 가입증명서(2).pdf', '제출자료'), F('k1', '스캔0001.pdf', '제출자료'));
  TEXTS.r1 = T.contract; TEXTS.u2 = T.pension; watch(); min(21); delete props.NF_FOLLOW_LAST; CHAT = []; lines = ctx.nfRun_(NOW, 300000);
  const j3 = JOBS[Object.keys(JOBS)[0]], p3 = j3 ? j3.messages[0].content : '';
  ok(!!j3 && /무관 1개는 뺌/.test(lines[0] || ''), '섞여 오면 관련·모름만 넥스에게 — ' + (lines[0] || ''));
  ok(/매매계약서_가상을_20230422\.pdf — GAS 판정 관련\(매매계약서\): /.test(p3) && /장부 물건 1번/.test(p3), '일감 글에 GAS 판정과 근거');
  ok(/스캔0001\.pdf — GAS 판정 모름/.test(p3) && !/국민연금 가입증명서\(2\)/.test(p3.split('작성 중인 검토서')[0]), '모름은 넥스에게, 무관은 일감 글에서 빠짐');
  ok(CHAT.length === 1 && /국민연금 가입증명서\(2\)\.pdf/.test(CHAT[0].text), '빠진 무관 서류는 대화에 한 줄');
} else ok(false, 'nfRelate_가 있다');

// ⑩ [2026-12-31] 일이 시작되는 곳 다시 점검 — 많이 와도 빠지지 않고, 멈춘 사건의 급한 서류는 알린다
console.log('\n⑩ 한꺼번에 많이 오면 · 멈춘 사건');
{
  const left0 = () => (JSON.parse(props.NF_FOLLOW || '{}').c1 || {}), seenN = () => (SV.c1.fileChanges || []).filter(x => /^many/.test(x.id) && x.nexSeen).length;
  ctx.nfc_ = x => String(x).normalize('NFC'); ctx.cpNexReadMark_ = () => {}; const long = i => '묶음' + i + ' ' + '계약 내용 '.repeat(260); // 서류마다 1,500자쯤 — 스무 개면 한 번에 싣는 한도(24,000자)를 넘는다
  ctx.ffRead_ = (c, fs) => { const notes = {}; fs.forEach(f => { notes[f.id] = { f: f.dir + '/' + f.name, t: long(f.id) }; }); return { notes, won: 0, err: '' }; };
  OPEN = []; JOBS = {}; WOKE = []; delete props.NF_FOLLOW; delete props.NF_FOLLOW_LAST; min(1);
  (SV.c1.fileChanges || []).forEach(x => { x.nexSeen = true; }); SV.c1.eumIn = [];
  for (let i = 1; i <= 27; i++) { FILES.push(F('many' + i, '매매계약서_가상을_2023042' + i + '.pdf', '제출자료')); TEXTS['many' + i] = TEXTS.r1 + ' 묶음' + i; }
  watch(); min(21); let ln = ctx.nfRun_(NOW, 300000), J1 = Object.values(JOBS)[0], p = J1 ? J1.messages[0].content : '';
  const shown = n => (p.match(/■ 제출자료\/매매계약서_가상을_2023042/g) || []).length;
  ok(J1 && shown() > 0 && seenN() === shown(), '「본 것」으로 적힌 서류 = 실제로 실린 서류 — ' + shown() + '/' + seenN() + ' · ' + (ln[0] || ''));
  ok((left0().ids || []).length === 27 - shown() && left0().more === 1, '나머지는 받은함에 남는다 — ' + (left0().ids || []).length);
  let turns = 1; while (left0().ids && turns < 5) { OPEN = []; JOBS = {}; min(21); ctx.nfRun_(NOW, 300000); J1 = Object.values(JOBS)[0]; turns++; }
  ok(seenN() === 27 && !held(), '3시간을 기다리지 않고 ' + turns + '번에 모두 읽는다');
  OPEN = []; JOBS = {}; delete props.NF_FOLLOW; delete props.NF_FOLLOW_LAST; min(1);
  SV.c1.eumIn = []; for (let i = 0; i < 20; i++) SV.c1.eumIn.push({ mid: 'x' + i, at: NOW, t: '글' + i + ' 배우자가 2021년에 산 아파트가 있습니다. ' + '가'.repeat(900) + '끝' + i + '번', v: '관련', why: '' });
  ctx.nfNoteText_(CASE, SV.c1.eumIn); min(26 * 60); ctx.nfRun_(NOW, 300000); p = Object.values(JOBS)[0].messages[0].content;
  const sn = SV.c1.eumIn.filter(x => x.seen); ok(sn.length > 0 && sn.length < 20 && sn.every(x => p.indexOf('끝' + x.mid.slice(1) + '번') !== -1) && left0().msgs.length === 20 - sn.length, '고객 글도 실린 것만 「본 것」 — ' + sn.length + '개, 남김 ' + (left0().msgs || []).length);
  SV.c1.eumIn = []; OPEN = []; JOBS = {}; delete props.NF_FOLLOW; delete props.NF_FOLLOW_LAST;
  const nt = {}; ctx.awNoticeAdd_ = (k, t, id, key) => (nt[key] ? false : (nt[key] = t, true)); SENT = [];
  const nf = (st, name) => ctx.nfNote_(Object.assign({}, CASE, { 상태: st }), [{ id: 'z' + name, kind: '새', name, dir: '제출자료' }]);
  nf('완료', '과세예고통지서.pdf'); nf('완료', '과세예고통지서.pdf'); nf('보류', '납세고지서.pdf'); nf('완료', '등기부.pdf'); nf('취소', '납세고지서.pdf'); nf('완료', '재산세 고지서.pdf');
  ok(Object.keys(nt).length === 2 && SENT.length === 2 && !held(), '완료·보류 사건의 고지서·통지는 한 번씩 알리고 넥스는 깨우지 않는다 — ' + SENT.length);
}

// ⑥ 원본 첨부
console.log('\n⑥ 원본 첨부');
if (has('nxJob_dropSeenDocs_')) {
  const big = 'A'.repeat(50000);
  const j2 = { messages: [{ role: 'user', content: [{ type: 'text', text: '보라' }, { type: 'image', source: { type: 'base64', data: big } }] },
    { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'read_drive_file', input: {} }] },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: '파일을 첨부합니다.' }, { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: big } }] }, { type: 'tool_result', tool_use_id: 't2', content: '{"ok":true}' }] }] };
  const n = ctx.nxJob_dropSeenDocs_(j2), size = JSON.stringify(j2).length;
  ok(n === 1 && size < 60000 && j2.messages[2].content[0].content[0].text === '파일을 첨부합니다.', '도구가 준 원본 첨부는 글 한 줄로 바뀐다(' + size + '자)');
  ok(j2.messages[0].content[1].type === 'image', '세무사님이 붙이신 그림은 그대로');
  ok(/nxJob_dropSeenDocs_\(job\)[^\n]*\n\s*job\.messages = job\.messages\.concat/.test(pick(SRC.job, 'nxJob_applyRes_')), '새 도구 결과를 붙이기 전에(넥스가 한 단계 본 뒤) 뺀다');
} else ok(false, 'nxJob_dropSeenDocs_가 있다');

// ⑦ 계약서 이름
console.log('\n⑦ 계약서 이름');
if (has('tcPdfConvName_')) {
  ctx.caseProcScanName_ = () => '매매계약서'; ctx.caseProcScanSerial_ = () => true;
  const txt = '아파트 매매계약서\n매매대금 금 일십억 원\n계약금 금 일억 원은 계약시에 지불하고 영수함\n중도금 금 삼억 원은 2023년 06월 30일에 지불하며,\n잔금 금 육억 원은 2023년 12월 20일에 지불한다.\n(교부일자: 2023년 04월 22일)\n각 1통씩 보관한다. 2023년 04월 22일\n매도인 주소 가상시 성명 가상병\n매수인 주소 가상시 성명 가상을\n';
  const nm = ctx.tcPdfConvName_(CASE, { name: 'Screenshot_1.jpg' }, [txt], {});
  ok(nm === '매매계약서_가상을_20230422', '배우자가 산 집의 계약서 → 「' + nm + '」(매도인 이름·중도금 날짜가 아님)');
  ctx.ledgerObjList_ = () => ({ 물건: [] });
  const nm2 = ctx.tcPdfConvName_(CASE, { name: 'Screenshot_1.jpg' }, [txt], {});
  ok(nm2 === '매매계약서_20230422', '우리 쪽 사람을 모르면 사람 없이 → 「' + nm2 + '」');
  const txt3 = '부동산 매매 계약서\n잔금은 2026 년 11월 04일에 지불한다.\n인도일은 2026년 11월 04일로 한다.\n2026년 08월 24일\n매도인 성명 가상갑\n매수인 성명 가상정\n';
  const nm3 = ctx.tcPdfConvName_(CASE, { name: '1.pdf' }, [txt3], {});
  ok(nm3 === '매매계약서_가상갑_20260824', '납세자가 판 집의 계약서 → 「' + nm3 + '」');
  ctx.caseProcScanName_ = () => '주민등록초본';
  const nm4 = ctx.tcPdfConvName_(CASE, { name: '1.pdf' }, ['주민등록표(초본)\n성명 가상무\n발급일 2026년 11월 30일\n'], {});
  ok(nm4 === '주민등록초본_가상무_20261130', '계약서가 아닌 서류는 예전 그대로 → 「' + nm4 + '」');
}

// ⑧ 같은 사진 두 번
console.log('\n⑧ 같은 사진 두 번');
if (has('atDropDupImgs_')) {
  const moved = [], logged = [];
  ctx.Drive = { Files: { get: id => ({ md5Checksum: id === 'c' ? 'zzz' : 'same' }) } };
  ctx.DriveApp = { getFileById: id => ({ getName: () => id + '.jpg', getParents: () => ({ next: () => ({ getId: () => 'P' }) }), moveTo: () => { moved.push(id); } }) };
  ctx.tcOrigFolderOf_ = () => ({}); ctx.atLog_ = (c, r) => { logged.push(r); };
  const left = ctx.atDropDupImgs_(CASE, [{ id: 'a', name: 'S.jpg', size: 777, modified: 2 }, { id: 'b', name: 'S.jpg', size: 777, modified: 1 }, { id: 'c', name: 'T.jpg', size: 777, modified: 3 }, { id: 'd', name: 'U.jpg', size: 5, modified: 4 }]);
  ok(left.map(f => f.id).join() === 'b,c,d' && moved.join() === 'a' && logged[0].kind === 'dup' && logged[0].sameId === 'b', '크기·내용이 같은 사진은 먼저 온 한 장만 남기고 옮긴다(크기만 같고 내용이 다르면 그대로)');
  ok(/r\.kind !== 'dup'/.test(pick(SRC.at, 'atStatus_')), '중복 기록은 저절로 정리 목록에 줄로 뜨지 않는다');
} else ok(false, 'atDropDupImgs_가 있다');

console.log(fail ? '\n실패 ' + fail + '건' : '\n모두 통과');
process.exit(fail ? 1 : 0);
