// [2026-12-10] 모두 반응 시험 — 세무사님 「이음챗으로 들어오는 글이나 파일에 모두 반응하도록 하고, 수동으로 폴더에 들어오는 파일도 반응하도록 하라」
//  / 「마지막 파일이나 글이 들어오고 나서 충분한 시간을 기다렸다가 반응하면 되지 않나?」 → 「권커푸배」
//  진짜 서버 코드(NexFollow.js·Code.js·AutoWatch.js의 해당 함수)를 흉내 위에서 돌린다.
//  ① GAS 고객 글 가름 ② 처음엔 지난 글 표시만 ③ 사건에 이어진 글 → 사건 기록·장부 기록·반응 줄(무관만이면 줄 안 섬, 꼬리표 전·빠른 길 글은 기다림)
//  ④ 사건 시계(조용 10분·한도 1시간) ⑤ 검토서 있는 사건 → 넥스 이어 하기에 고객 글 ⑥ 검토서 없는 사건 → 넥스 미리 읽기에 고객 글
//  ⑦ 1분 틱 미리 읽기도 시계를 따름 ⑧ 밤 검토서 갱신이 고객 글을 「바뀐 것」으로
//  쓰는 법: node tools/eum-react-check.js   (고치기 전 판으로: NF_SRC_DIR=옛 gs-backend 폴더 — 그러면 실패해야 맞다)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.NF_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
const read = (f) => { try { return fs.readFileSync(path.join(G, f), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return ''; } };
const SRC = { code: read('Code.js').split('\n'), aw: read('AutoWatch.js').split('\n'), lg: read('CaseLedger.js').split('\n') };
function pick(lines, name) {
  const i = lines.findIndex(l => l.startsWith('function ' + name + '('));
  if (i < 0) return '';
  if (/\}\s*(\/\/.*)?$/.test(lines[i]) && (lines[i].match(/\{/g) || []).length === (lines[i].match(/\}/g) || []).length) return lines[i];
  let j = i + 1; while (j < lines.length && lines[j] !== '}') j++;
  return lines.slice(i, j + 1).join('\n');
}

let NOW = new Date('2026-12-10T10:00:00+09:00').getTime();
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const kst = ms => new RealDate(ms + 9 * 3600000).toISOString();
const props = {}, cache = {}, SV = {}, LEDGER = {};
const CASES = { c1: { id: 'c1', 사건명: '가상갑 양도', 상태: '진행', 폴더ID: 'F1' }, c2: { id: 'c2', 사건명: '가상을 증여', 상태: '진행', 폴더ID: 'F2' }, c9: { id: 'c9', 사건명: '가상병 상속', 상태: '완료', 폴더ID: 'F9' } };
let MSGS = [], FILES = { c1: [], c2: [] }, JOBS = {}, CHAT = [], PREREAD = [], AICALLS = [], DEFER = [];
const ctx = {
  Date: FakeDate, JSON, Math, Object, Array, String, Number, RegExp, console,
  Utilities: { formatDate: (d, tz, f) => { const k = kst(d.getTime()); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'MM-dd HH:mm' ? k.slice(5, 16).replace('T', ' ') : f === 'H' ? String(Number(k.slice(11, 13))) : k.slice(0, 16).replace('T', ' '); } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(),
  akReadCase_: id => CASES[id] || null,
  awVirtual_: c => /가상가상/.test(c.사건명 || ''),
  caseProcLoad_: id => JSON.parse(JSON.stringify(SV[id] || {})),
  caseProcPatch_: (id, fn) => { const s = SV[id] = SV[id] || {}; fn(s); },
  caseProcLogTo_: (sv, rec) => { (sv.log = sv.log || []).push(rec); },
  caseProcNow_: () => kst(NOW).slice(0, 16).replace('T', ' '),
  caseProcToday_: () => kst(NOW).slice(0, 10),
  caseProcNexAllFiles_: c => (FILES[c.id] || []).map(f => Object.assign({}, f)),
  caseProcAiMask_: s => s,
  cpNexChatNote_: (c, text, tag) => { CHAT.push({ c: c.id, text, tag }); return { ok: true }; },
  atOn_: () => true,
  ledgerObjList_: () => ({ 물건: [] }), tcCaseKnownNames_: () => [],
  ledgerMutate_: (id, fn) => { const L = LEDGER[id] = LEDGER[id] || { log: [] }; return fn(L); },
  ledgerLoad_: id => JSON.parse(JSON.stringify(LEDGER[id] || { rows: {}, log: [] })),
  ai_convFolder_: () => ({}), ai_convReadIndex_: () => ({ list: [] }),
  DriveApp: { getFileById: id => ({ getBlob: () => ({ getDataAsString: () => '# 검토서\n## 확인 필요 사항\n- 신규주택 취득일\n' }) }) },
  tc_docText_: () => '', docParseText_: () => null, caseProcScanName_: () => '',
  nxJob_openList_: () => [], nxJob_load_: () => null,
  nxJob_create_: body => { JOBS[body.jobId] = body; return { id: body.jobId }; },
  tg_convIdFor_: () => 'conv1', tg_jobsAdd_: () => {}, tg_kickSoon_: () => {},
  eumRows_: () => ({ rows: MSGS }), EUM_M_: 'M', EUM_MH_: [],
  eumHm_: t => kst(Number(t)).slice(5, 16).replace('T', ' '),
  eumCaseRooms_: () => [], eumCases_: () => [],
  cpWatchDefer_: id => { DEFER.push(id); },
  // 미리 읽기(진짜 코드)가 부르는 것
  cpPrereadGasSplit_: (c, pend) => ({ gas: [], wait: [], nex: pend }), cpPrereadGasMark_: () => {},
  caseProcAiLiveTools_: () => [], caseProcAiNexBase_: () => '', CASEPROC_TAX_LABEL_: {}, nfBgTail_: () => '', caseProcAiCacheMark_: m => m,
  DEFAULT_MODEL: 'm',
  caseProcAiCall_: (model, system, tools, messages) => { AICALLS.push({ system, first: messages[0].content }); return { json: { content: [{ type: 'tool_use', id: 'u1', name: 'preread_done', input: { read: [], impact: true, line: '고객이 신규주택 취득일을 알려 왔습니다 — 서류로 확인할까요?' } }] }, won: 12 }; },
  caseProcAiText_: () => '', caseProcNexFindFile_: () => null, caseProcAlertTo_: () => {}, work_updateCase: () => ({ success: true }),
};
vm.createContext(ctx);
const nfSrc = read('NexFollow.js');
ok(!!nfSrc, 'NexFollow.js가 있다');
try { vm.runInContext(nfSrc, ctx); } catch (e) { ok(false, 'NexFollow.js 실행: ' + e.message); }
['cpWatchPending_', 'cpNexPrereadWake_'].forEach(n => { const s = pick(SRC.code, n); if (s) vm.runInContext(s, ctx); });
['nrTs_', 'nrAfter_', 'nrChanges_'].forEach(n => { const s = pick(SRC.aw, n); if (s) vm.runInContext(s, ctx); });
{ const s = pick(SRC.lg, 'ledgerLogTo_'); if (s) vm.runInContext(s, ctx); }
ctx.awYmd_ = () => ''; ctx.awNoticeList_ = () => [];
const has = n => typeof ctx[n] === 'function';
const min = n => { NOW += n * 60000; };
let seq = 0;
const say = (caseId, text, o) => { const m = Object.assign({ mid: 'm' + (++seq).toString().padStart(8, '0'), pid: 'r1', 때: NOW, 누가: 'c', 글: text, 파일: '[]', 사건ID: caseId || '', 봇글: '', 표시: '' }, o || {}); MSGS.push(m); return m; };
const scan = () => (has('nfEumScan_') ? ctx.nfEumScan_(NOW, 300000) : []);
const run = () => (has('nfRun_') ? ctx.nfRun_(NOW, 300000) : []);
const queued = id => { try { return JSON.parse(props.NF_FOLLOW || '{}')[id] || null; } catch (e) { return null; } };

console.log('\n① GAS 고객 글 가름');
const V = t => (has('nfTextVerdict_') ? ctx.nfTextVerdict_(t).v : '');
ok(V('네 감사합니다') === '무관' && V('네') === '무관' && V('알겠습니다~') === '무관' && V('ㅎㅎ') === '무관' && V('👍') === '무관', '인사·짧은 대답·이모티콘은 무관');
ok(V('내일 몇 시에 방문하면 될까요?') === '무관', '일정·방문만 묻는 글은 무관');
ok(V('작년 3월에 아파트를 5억에 팔았어요') === '관련' && V('남편 명의로 오피스텔이 하나 더 있습니다') === '관련' && V('잔금은 2024.5.30에 치렀습니다') === '관련', '금액·날짜·재산·가족 글은 관련');
ok(V('그 부분은 제가 잘 모르겠는데 다시 한번 설명해 주실 수 있을까요') === '모름', '그 밖의 긴 글은 모름(넥스가 읽고 정함)');

// [2026-12-30] 글만으로 넥스를 깨울 사실이 적혔나
const Fx = t => ctx.nfTextFact_(t);
['총 주택수가 2채인데 그중 1채를 양도했습니다', '다른 가구원이 소유한 주택은 없습니다', '외손녀입니다', '채무는 전혀 없습니다', '취득일이 2023년 9월 25일입니다', '[Web발신] 가상은행 입금 1,200,000원', '2018년부터 계속 거주했어요'].forEach(t => ok(Fx(t), '깨움 — ' + t));
['내일 몇 시에 방문하면 될까요?', '계약서는 내일 보내드리겠습니다', '수임료 110만원 송금했습니다', '언제쯤 신고가 되는지 궁금합니다', '등기부등본도 제출해야 하나요?', '네 감사합니다', '진행 상황 연락 부탁드립니다'].forEach(t => ok(!Fx(t), '안 깨움 — ' + t));

console.log('\n② 처음 한 번은 지난 글을 표시만');
say('c1', '예전에 보낸 글 — 아파트는 2019년에 샀어요');
let L = scan();
ok(/처음/.test(L[0] || '') && !queued('c1') && !(SV.c1 && SV.c1.eumIn), '배포 직후 지난 글로 넥스를 깨우지 않는다 — ' + (L[0] || ''));

console.log('\n③ 사건에 이어진 글 → 사건 기록·장부 기록·반응 줄');
min(1); const a1 = say('c1', '네 감사합니다');
L = scan();
ok(SV.c1 && (SV.c1.eumIn || []).length === 1 && SV.c1.eumIn[0].v === '무관', '인사 글도 사건 기록에는 남는다');
ok((LEDGER.c1 && LEDGER.c1.log || []).some(e => e.by === '고객' && e.what === '이음챗 글' && /무관/.test(e.detail)), '사건 장부 기록에 「고객 · 이음챗 글」');
ok(!queued('c1'), '인사뿐이면 반응 줄에 서지 않는다(넥스 안 깨움)');
const t0 = NOW; min(1); const a2 = say('c1', '참고로 남편 명의 오피스텔이 2023년 12월에 취득한 게 하나 있어요');
say('', '사건 꼬리표가 아직 없는 글 — 아파트 잔금 5억', { 표시: 'amb' });
say('c1', '빠른 길로 막 붙은 글 — 아파트 3억', { 표시: 'fast' });
L = scan();
const q1 = queued('c1');
ok(q1 && (q1.msgs || []).indexOf(a2.mid) !== -1 && (q1.msgs || []).length === 1, '사실 글은 반응 줄에(꼬리표 전·빠른 길 글은 아직) — ' + (L.join(' / ') || ''));
ok(q1 && q1.last === a2.때, '시계는 훑은 때가 아니라 글이 들어온 때로');
L = scan();
ok(((SV.c1.eumIn || []).length === 2), '같은 글을 두 번 올리지 않는다');
const amb = MSGS.find(m => m.표시 === 'amb'); amb.사건ID = 'c2'; // 세무사님이 사건 꼬리표를 고르심
L = scan();
ok(SV.c2 && (SV.c2.eumIn || []).length === 1 && queued('c2'), '꼬리표를 고르시면 다음 틱에 그 사건으로 잡힌다');
MSGS.find(m => m.표시 === 'fast').표시 = ''; // job 서버 마무리
L = scan();
ok((SV.c1.eumIn || []).length === 3, '빠른 길 글은 마무리된 뒤 잡힌다');
say('c9', '끝난 사건에 온 글 — 아파트 2억'); L = scan();
ok(!SV.c9 && !queued('c9'), '끝난 사건 글은 표시만(반응 안 함)');

console.log('\n④ 사건 시계 — 조용 20분·한도 2시간·글만이면 저녁 6시 뒤');
FILES.c1 = [{ id: 'rv', name: '종합검토서_양도.md', dir: '보고서', modified: 1 }];
delete props.NF_FOLLOW; JOBS = {}; SV.c1.eumIn.forEach(x => { x.seen = false; });
NOW = new RealDate('2026-12-10T14:00:00+09:00').getTime();
const b1 = say('c1', '잔금일은 2024.5.30 입니다'); scan();
min(6); const b2 = say('c1', '그리고 남편 오피스텔은 지금 세 주고 있어요'); scan();
min(6); L = run();
ok(Object.keys(JOBS).length === 0, '마지막 글 뒤 6분 — 아직 기다린다(고객이 이어 보내는 중)');
min(60); L = run();
ok(Object.keys(JOBS).length === 0 && queued('c1'), '낮에는 글만으로 깨우지 않고 모은다');
NOW = new RealDate('2026-12-10T18:05:00+09:00').getTime(); L = run();
ok(Object.keys(JOBS).length === 1, '저녁 6시 뒤 — 모아서 넥스 한 번 — ' + (L[0] || ''));
const J1 = JOBS[Object.keys(JOBS)[0]], P1 = J1 ? J1.messages[0].content : '';
ok(/고객 이음챗 글/.test(P1) && P1.indexOf('잔금일은 2024.5.30') !== -1 && P1.indexOf('세 주고 있어요') !== -1 && P1.indexOf('네 감사합니다') === -1, '넥스 일감에 고객 글(인사는 뺌)이 한꺼번에');
ok(/from=eum/.test(P1) && /고객에게 직접 답하지 않는다/.test(P1), '장부엔 고객 진술(from=eum)·고객에게 답하지 않음');
ok(J1 && / · 고객 글 \d+개$/.test(J1.tg.head), '텔레그램 머리 글 — 사건 이름 · 고객 글 n개 — ' + (J1 && J1.tg.head));
ok((SV.c1.eumIn || []).filter(x => x.mid === b1.mid || x.mid === b2.mid).every(x => x.seen && x.by === '이어 하기'), '넘긴 고객 글은 본 것으로(미리 읽기가 또 깨지 않음)');
// 한도 1시간 — 5분마다 이어 오면
delete props.NF_FOLLOW; delete props.NF_FOLLOW_LAST; JOBS = {}; SV.c1.nexFollow = { runs: [] };
const s0 = NOW; let started = false;
for (let k = 0; k < 30 && !started; k++) { say('c1', '추가로 말씀드리면 ' + (k + 1) + '번째 — 계약금 ' + (k + 1) + '천만원'); scan(); min(5); run(); started = Object.keys(JOBS).length > 0; if (started) ok(NOW - s0 >= 120 * 60000 && NOW - s0 <= 126 * 60000, '이어 들어와도 첫 것부터 2시간이 되면 그때까지 것으로 한 번 — ' + Math.round((NOW - s0) / 60000) + '분'); }
ok(started, '끝없이 이어 들어와도 결국 반응한다');

console.log('\n⑤⑥ 검토서 없는 사건 → 넥스 미리 읽기에 고객 글');
delete props.NF_FOLLOW; JOBS = {}; AICALLS = [];
FILES.c2 = []; min(1); const c2m = say('c2', '어머니가 2025년 1월에 아파트를 주셨어요'); scan(); min(21);
L = run();
ok(Object.keys(JOBS).length === 0 && AICALLS.length === 1, '검토서가 없으면 이어 하기 대신 미리 읽기 — ' + (L[0] || ''));
ok(AICALLS[0] && AICALLS[0].first.indexOf('어머니가 2025년 1월에 아파트를 주셨어요') !== -1 && /고객이 이음챗으로 보낸 글/.test(AICALLS[0].system), '미리 읽기 첫 글에 고객 글·읽는 법');
ok((SV.c2.eumIn || []).filter(x => x.mid === c2m.mid).every(x => x.seen), '미리 읽기가 본 고객 글은 본 것으로');
AICALLS = []; const r2 = has('cpNexPrereadWake_') ? ctx.cpNexPrereadWake_(CASES.c2, {}) : {};
ok(AICALLS.length === 0 && /못 본 변동 없음/.test(r2.skipped || ''), '본 글로 다시 깨지 않는다');

console.log('\n⑦ 시계가 서류도 함께 본다(손으로 넣은 파일)');
SV.c2.fileChanges = [{ at: ctx.caseProcNow_(), kind: '새', id: 'f1', name: '스캔.pdf', dir: '제출자료', nexSeen: false }];
let qz = has('nfQuiet_') ? ctx.nfQuiet_(ctx.caseProcLoad_('c2')) : { wait: false };
ok(qz.wait === true, '방금 들어온 서류가 있으면 기다린다');
min(21); qz = has('nfQuiet_') ? ctx.nfQuiet_(ctx.caseProcLoad_('c2')) : { wait: true };
ok(qz.wait === false, '서류 뒤 21분이면 반응');
const codeTick = SRC.code.join('\n');
ok(/nfQuiet_/.test(pick(SRC.code, 'cpWatchTick_')) && /nfEumScan_/.test(pick(SRC.code, 'cpWatchTick_')), '1분 틱의 넥스 미리 읽기가 시계를 따르고 고객 글을 훑는다');
ok(/Drive\.Changes\.list/.test(pick(SRC.code, 'cpPrereadTick')) && /CP_DRIVE_CHG_TOKEN_/.test(codeTick), '다른 폴더에서 옮겨 넣은 파일 — 드라이브 바뀐 것 목록');

console.log('\n⑦-2 1분 틱(진짜 cpWatchTick_) — 조용해질 때까지 미리 읽기 미룸');
{ const s = pick(SRC.code, 'cpWatchTick_'); if (s) vm.runInContext("var CP_WATCH_PENDING_ = 'cp_watch_pending';\n" + s, ctx); }
Object.assign(ctx, { cpLedgerStaleRun_: () => [], cpWatchCaseOf_: () => null, cpNexQuestionRun_: () => '', cpFirstPassScan_: () => '', cpFlowQueueRun_: () => [], cpNexMomentRun_: () => [] });
if (has('cpWatchTick_')) {
  delete props.NF_FOLLOW; AICALLS = [];
  SV.c2.fileChanges = [{ at: ctx.caseProcNow_(), kind: '새', id: 'f2', name: '손으로넣은계약서.pdf', dir: '제출자료', nexSeen: false }];
  props.cp_watch_pending = JSON.stringify(['c2']); DEFER = [];
  let w = ctx.cpWatchTick_({}, NOW, 300000);
  ok(AICALLS.length === 0 && DEFER.indexOf('c2') !== -1 && w.lines.some(l => /조용해지면/.test(l)), '방금 손으로 넣은 서류 — 넥스를 깨우지 않고 미룸 — ' + w.lines.join(' / '));
  min(21); props.cp_watch_pending = JSON.stringify(['c2']); DEFER = [];
  w = ctx.cpWatchTick_({}, NOW, 300000);
  ok(AICALLS.length === 1 && AICALLS[0].first.indexOf('손으로넣은계약서.pdf') !== -1, '20분 넘게 조용하면 미리 읽기가 그 서류를 읽음 — ' + w.lines.join(' / '));
}

console.log('\n⑧ 밤 검토서 갱신이 고객 글을 「바뀐 것」으로');
const since = NOW - 3 * 3600000;
SV.c1.eumIn.push({ mid: 'mx', at: NOW - 3600000, t: '전세 보증금은 2억입니다', v: '관련' });
SV.c1.eumIn.push({ mid: 'my', at: NOW - 3600000, t: '네 감사합니다', v: '무관' });
const ch = has('nrChanges_') ? ctx.nrChanges_(CASES.c1, ['rv'], since) : [];
ok(ch.some(s => /이음챗 고객 글/.test(s) && /전세 보증금은 2억/.test(s)), '검토서 뒤 온 사실 글이 바뀐 것에 — ' + ch.length + '줄');
ok(!ch.some(s => /네 감사합니다/.test(s)) && !ch.some(s => /사건 장부\(고객\): 이음챗 글/.test(s)), '인사 글·장부의 같은 기록은 두 번 넣지 않는다');
const chOld = has('nrChanges_') ? ctx.nrChanges_(CASES.c1, ['rv'], NOW) : [];
ok(!chOld.some(s => /이음챗 고객 글/.test(s)), '검토서를 고친 뒤면(낮에 반영됨) 밤에 다시 안 잡힌다');

console.log(fail ? '\n실패 ' + fail + '건' : '\n모두 통과');
process.exit(fail ? 1 : 0);
