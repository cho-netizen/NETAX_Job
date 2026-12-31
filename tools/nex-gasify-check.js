// [2026-12-03] 넥스작업의 GAS화 시험 — 세무사님 「당장 되거나 보완하면 되는 일은 고치고 커푸배하라」
//  (총괄관리자/_기록/넥스작업_GAS화_전수조사_20261203.html T1~T4·B1~B4)
//  진짜 서버 코드(Telegram.js·CaseLedger.js·AutoWatch.js·Code.js·Federation.js의 해당 함수)를 흉내 낸 구글 서비스 위에서 돌린다.
//  넥스(AI)를 부르면 caseProcAiCall_ 흉내가 세어 「깨웠는지」를 본다.
//  쓰는 법: node tools/nex-gasify-check.js            (고치기 전 판으로: GASIFY_SRC_DIR=옛 gs-backend 폴더 — 실패로 잡혀야 한다)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.GASIFY_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0, pass = 0; const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else { pass++; console.log('  ✓ ' + m); } };
class TestDate extends Date { constructor(...a) { if (a.length) super(...a); else super(TestDate.now()); } static now() { return Date.parse('2026-12-03T10:00:00+09:00'); } }
const src = {}; ['Code.js', 'CaseLedger.js', 'AutoWatch.js', 'Telegram.js', 'Federation.js'].forEach(f => { src[f] = (fs.readFileSync(path.join(G, f), 'utf8') + ({ 'Code.js': '\n' + fs.readFileSync(path.join(G, 'DocRead.js'), 'utf8'), 'Federation.js': '\n' + fs.readFileSync(path.join(G, 'CommSeams.js'), 'utf8') }[f] || '')).replace(/\r\n/g, '\n'); }); // 12-17 서류 읽기·이음매 점검표를 새 파일로 옮김
function grab(file, name) { // 함수 하나를 괄호 짝으로(글자·정규식 안 괄호는 드물어 이 시험 범위에선 괄호 수로 충분)
  const s = src[file], i = s.indexOf('\nfunction ' + name + '(');
  if (i < 0) return null;
  let j = s.indexOf('{', i), d = 0, k = j;
  for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } }
  return s.slice(i + 1, k + 1);
}
function grabVar(file, name) { const m = new RegExp('\\n(var|const) ' + name + '\\s*=[\\s\\S]*?;\\s*(//[^\\n]*)?\\n').exec(src[file]); return m ? m[0].trim() : null; }
function load(ctx, list) { list.forEach(([file, name, isVar]) => { const code = isVar ? grabVar(file, name) : grab(file, name); if (code) vm.runInContext(code.replace(/^const /, 'var '), ctx); else ctx.__missing.push(name); }); }

// ── 흉내 구글 서비스·사건 기록
function env() {
  const props = {}, sv = {}, ledgers = {}, alerts = [], notes = [], logs = [], ai = [], defer = [];
  const ctx = vm.createContext({ console, JSON, Date, Math, String, Number, Object, Array, RegExp, isNaN, __missing: [],
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    Utilities: { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : k.slice(0, 10) + ' ' + k.slice(11, 16); }, getUuid: () => 'u' + Math.random().toString(36).slice(2) },
    CacheService: { getScriptCache: () => ({ put() {}, get() { return null; } }) },
    caseProcNow_: () => '2026-12-03 10:00', caseProcToday_: () => '2026-12-03',
    caseProcLoad_: id => JSON.parse(JSON.stringify(sv[id] || {})),
    caseProcPatch_: (id, fn) => { const o = sv[id] || (sv[id] = {}); fn(o); },
    caseProcLogTo_: (o, e) => { logs.push(e); }, caseProcAlertTo_: (o, kind, text) => { alerts.push({ kind, text }); },
    cpNexChatNote_: (c, text, tag) => { notes.push({ text, tag }); return { ok: true }; },
    caseProcAiCall_: (model, sys, tools, msgs, max, eff, meta) => { ai.push(meta && meta.kind); return { error: '시험 — 넥스 호출 막음' }; },
    caseProcAiLiveTools_: () => [{ name: 'case_files' }, { name: 'file_read' }], caseProcAiNexBase_: () => '', caseProcAiMask_: s => s, caseProcAiCacheMark_: m => m,
    ledgerLoad_: id => ({ rows: JSON.parse(JSON.stringify((ledgers[id] || {}).rows || {})), log: (ledgers[id] || {}).log || [] }),
    ledgerNexBrief_: () => ({}), CASEPROC_TAX_LABEL_: {}, DEFAULT_MODEL: 'm', work_updateCase: () => {},
    LEDGER_RANK_: { 세무사님: 3, 넥스: 2, 서류: 1, 규칙: 1, 추정: 1, 계산: 1 }, LEDGER_DOC_ROLES_: ['기타'] });
  return { ctx, props, sv, ledgers, alerts, notes, logs, ai, defer };
}

console.log('T1. 텔레그램 — 「오늘 일정은?」·「내일」·사건 이름만');
{
  const E = env(); const ctx = E.ctx;
  load(ctx, [['Code.js', 'caseClosed_']]); // [2026.12.04 취소] 끝난 사건 잣대
  ctx.Date = TestDate; // 예약·법정일 자료가 2026-12-03·04 — 그날로 고정
  vm.runInContext(src['Telegram.js'], ctx);
  ctx.work_getCases = () => ({ cases: [{ id: 'k1', 사건명: '홍길동(홍부친)_상속_세무조사', 고객명: '홍길동', 상태: '진행', 법정일: '2026-12-04' }, { id: 'k2', 사건명: '김영희(김영희)_양도_신고', 고객명: '김영희', 상태: '진행', 세목: 'transfer', 법정일: '2026-12-03' }] });
  ctx.booking_getBookings = () => ({ bookings: [{ status: '확정', reservedDate: '2026-12-03', reservedTime: '14:00', name: '박민수' }, { status: '확정', reservedDate: '2026-12-04', reservedTime: '10:00', name: '김영희' }] });
  ctx.toolLookupCalendarEvents = (a, b) => ({ 일정: [{ 시작: a + ' 09:30', 종료: a + ' 10:30', 제목: '세무서 방문' }] });
  const p = ctx.tg_parseCmd_;
  const k = s => { const r = p(s); return r && r.k; };
  ok(k('오늘') === 'today' && k('/오늘') === 'today', '「오늘」·「/오늘」 그대로');
  ok(k('오늘 일정은?') === 'today' && k('오늘 뭐 있어?') === 'today' && k('오늘 할 일 알려줘') === 'today', '「오늘 일정은?」·「오늘 뭐 있어?」·「오늘 할 일 알려줘」 → 오늘(0원)');
  ok(k('내일 일정은?') === 'tomorrow' && k('내일') === 'tomorrow', '「내일 일정은?」·「내일」 → 내일(0원)');
  ok(p('오늘 강남 상담 어땠어?') === null && p('내일 김영희 서류 오나?') === null, '다른 낱말이 섞인 말은 예전처럼 넥스 질문');
  const st = p('홍길동'); ok(st && st.k === 'status' && st.arg === '홍길동', '「홍길동」(사건 이름만) → 그 사건 상태(0원)');
  ok(p('양도') === null && p('고마워') === null, '세목 낱말만·사건 없는 낱말은 명령 아님');
  const t = ctx.tg_dayText_(0).text, m = ctx.tg_dayText_(1).text;
  ok(/09:30 세무서 방문/.test(t) && /14:00 상담 예약 — 박민수/.test(t) && /오늘 법정일 1건: 김영희/.test(t) && /기한 지남/.test(t), '오늘 = 달력 일정 + 상담 예약 + 법정일 + 기한 지남');
  ok(/내일\(12-04\)/.test(m) && /10:00 상담 예약 — 김영희/.test(m) && /내일 법정일 1건: 홍길동/.test(m) && !/기한 지남/.test(m), '내일 = 내일 달력·예약·법정일');
}

console.log('T2. 중요한 순간 — 받을 서류만이면 GAS가 바로 알림');
{
  const E = env(); load(E.ctx, [['Code.js', 'cpMomentKey_'], ['Code.js', 'cpNexMomentGas_'], ['Code.js', 'cpNexMomentWake_'], ['Code.js', 'nfBgTail_']]);
  ok(!E.ctx.__missing.length, '함수 있음' + (E.ctx.__missing.length ? ' — 없음: ' + E.ctx.__missing.join(',') : ''));
  if (!E.ctx.__missing.length) {
    const c = { id: 'C1', 사건명: '가상갑 양도', 상태: '진행' };
    const items = ['새로 받을 서류 — 양도 매매계약서(양도가액·잔금일)', '새로 받을 서류 — 취득세 영수증'];
    const r = E.ctx.cpNexMomentWake_(c, items, {});
    ok(r && r.gas && r.won === 0 && E.ai.length === 0, '넥스를 깨우지 않음(0원)');
    ok(E.alerts.length === 1 && /받을 서류 2가지/.test(E.alerts[0].text) && /양도 매매계약서/.test(E.alerts[0].text) && /취득세 영수증/.test(E.alerts[0].text), '세무사님 알림에 받을 서류 목록');
    ok(E.notes.length === 1 && /^GAS/.test(E.notes[0].tag), '채팅 기록에 GAS 글로(넥스 🤖과 구분)');
    E.ctx.cpNexMomentWake_(c, items, {});
    ok(E.alerts.length === 1 && E.ai.length === 0, '같은 목록은 다시 알리지 않음(예전엔 22번까지 되풀이)');
    E.ctx.cpNexMomentWake_(c, items.concat(['가설과 서류가 다름 — 「취득일」 — 서류 값 2018-08-10']), {});
    ok(E.ai.length === 0 && E.alerts.length === 2 && /의뢰서와 서류 값이 다릅니다: 「취득일」/.test(E.alerts[1].text) && !/받을 서류/.test(E.alerts[1].text), '「가설과 서류가 다름」도 GAS가 바로 알림(새 것만)');
    E.ctx.cpNexMomentWake_(c, ['새 쟁점(가설) — 거주 요건 [검토서.md]', '새 쟁점(가설) — 다주택 [대화기록_1.json]', '법령 개정: 소득세법'], {});
    ok(E.alerts.length === 3 && /살펴볼 쟁점이 새로 보입니다: 거주 요건$/.test(E.alerts[2].text), '새 쟁점은 근거 글 없이 한 줄, 대화에서 나온 것·법령 개정은 뺌 — ' + (E.alerts[2] || {}).text);
    const lg = E.logs.length; E.ctx.cpNexMomentWake_(c, ['새 쟁점(가설) — 거주 요건 [다른글.md]'], {});
    ok(E.alerts.length === 3 && E.logs.length === lg, '같은 쟁점은 근거 글이 달라져도 다시 알리지 않음');
  }
}

console.log('T3. 검토서 — 서류 종류 표시·넥스가 넘긴 물음만 바뀐 날은 다시 고치지 않음');
{
  const E = env(); vm.runInContext(fs.readFileSync(path.join(G, 'NexFollow.js'), 'utf8'), E.ctx); load(E.ctx, [['AutoWatch.js', 'nrTs_']]);
  const c = { id: 'C1' };
  E.ledgers.C1 = { rows: {}, log: [
    { by: '넥스', what: '값 정함', path: 'doc:통장.pdf.role', at: '2026-12-02 10:00' },
    { by: '넥스', what: '물어볼것', path: 'c0.date', at: '2026-12-02 10:00' },
    { by: '세무사님', what: '값 정함', path: 'doc:계약서.pdf.role', at: '2026-12-02 10:00' }] };
  ok(E.ctx.nfSets_(c, {}, 1).length === 0, '서류 종류·넘긴 물음만 → 바뀐 것 0');
  E.ledgers.C1.log.push({ by: '세무사님', what: '값 정함', path: 'a0.acquisition.price', detail: '취득가액 6.2억', at: '2026-12-02 11:00' });
  ok(E.ctx.nfSets_(c, {}, 1).length === 1, '세무사님이 값을 정하면 바뀐 것으로 셈');
  ok(E.ctx.nfSets_(c, {}, Date.parse('2026-12-02T12:00:00+09:00')).length === 0, '그 뒤에 검토서를 고쳤으면 세지 않음');
}

console.log('T4. 안 쓰는 「서류에서 계산 칸 찾기」 AI 입구 걷음');
{
  ok(!/tc_extract_case_docs|function tc_extractCaseDocs_/.test(src['Code.js']), '서버에 입구·함수 없음');
  const scr = fs.readFileSync(path.join(G, 'manage', 'script.html'), 'utf8');
  ok(!/tc_extract_case_docs/.test(scr), '화면 이름표에도 없음');
}

console.log('B1. 물음 차례 표 — 서류로 풀 것만 넥스, 나머지는 처음부터 세무사님');
{
  const E = env(); load(E.ctx, [['CaseLedger.js', 'ledgerQAutoTurn_'], ['CaseLedger.js', 'ledgerQTurnOf_'], ['CaseLedger.js', 'ledgerQGroup_']]);
  const f = E.ctx.ledgerQAutoTurn_, t = E.ctx.ledgerQTurnOf_;
  ok(typeof f === 'function', '표 함수 있음');
  if (typeof f === 'function') {
    ok(f({ state: '물어볼것', group: '서류' }) === '넥스' && f({ state: '물어볼것', group: '서류 대조' }) === '넥스', '서류 종류·서류 대조 → 넥스');
    ok(f({ state: '증빙받을것', group: '서류' }) === '세무사님', '받을 서류(증빙받을것) → 세무사님');
    ok(f({ state: '물어볼것', group: '양도계약', cands: [{ v: '예', src: '선택지: 예' }] }) === '세무사님' && f({ state: '물어볼것', group: '특례·비용', cands: [] }) === '세무사님', '선택지만·후보 없음 → 세무사님(세무사님 말씀이 있어야)');
    ok(f({ state: '물어볼것', group: '양도계약', cands: [{ v: '2026-03-02', src: '매매계약서.pdf "잔금"' }] }) === '넥스', '서류에서 나온 후보 고르기 → 넥스');
    ok(t({ turn: '넥스', state: '물어볼것', group: '특례·비용', cands: [], src: { kind: '질문', who: 'GAS' } }, false) === '세무사님', '예전에 넥스 차례로 선 옛 줄도 바로 세무사님 차례');
    ok(t({ turn: '넥스', state: '물어볼것', group: '특례·비용', cands: [], src: { kind: '질문', who: '넥스' } }, false) === '넥스', '넥스가 일부러 넥스 차례로 둔 줄은 그대로');
  }
}

console.log('B2. 서류 종류 맞춤표 — 넥스 물음 없이 잠정 종류');
{
  const E = env(); load(E.ctx, [['CaseLedger.js', 'LEDGER_DOC_NAMED_', 1], ['CaseLedger.js', 'LEDGER_DOC_GUESS_', 1], ['CaseLedger.js', 'ledgerDocGuess_'], ['CaseLedger.js', 'ledgerDocNamed_'], ['CaseLedger.js', 'ledgerDocRoles_']]);
  const g = E.ctx.ledgerDocGuess_;
  ok(typeof g === 'function', '맞춤표 함수 있음');
  if (typeof g === 'function') {
    const kinds = [['20261130_01.jpg', '건축물대장 일반건축물', '건축물대장'], ['스캔_202612010058.pdf', '등기사항전부증명서(말소사항 포함)', '등기부'], ['신한 거래내역조회.pdf', '', '입금·통장 내역'],
      ['KakaoTalk_20261126_1.jpg', '카드매출전표 승인번호 12345678', '영수증'], ['20261127.pdf', '세무조사 사전통지 귀하의 상속세', '세무조사 통지서'], ['abc.pdf', '주민등록표 (초본)', '등초본']];
    kinds.forEach(([n, h, want]) => { const r = g(n, h); ok(r && r.kind === want, n + ' → ' + want + (r ? '' : ' (못 맞춤)')); });
    ok(g('20261201.pdf', '여기에 아무 서류 이름도 없음') === null, '어디에도 안 맞으면 null(→ 「기타」 잠정)');
    // 장부에 넣는 길 — 종류를 못 정한 서류가 물음 대신 잠정 값으로
    const ops = []; E.ctx.ledgerBatch_ = (id, o) => { o.forEach(x => ops.push(x)); return { set: o.length, asked: 0 }; }; E.ctx.ledgerMutate_ = () => {}; E.ctx.ledgerLogTo_ = () => {};
    E.ledgers.C1 = { rows: { 'doc:넥스가정함.pdf.role': { state: '확정', v: '감정평가서', src: { kind: '넥스', who: '넥스' } } } };
    E.ctx.ledgerDocRoles_({ id: 'C1' }, [{ name: '20261201.pdf', p: { n: 500, head: '건축물대장 일반' } }, { name: '모름.pdf', p: { n: 300, head: '아무 글' } }, { name: '흐림.jpg', p: { nt: true } }, { name: '넥스가정함.pdf', p: { n: 300, head: '아무' } }],
      [{ name: '20261201.pdf' }, { name: '모름.pdf' }, { name: '흐림.jpg' }, { name: '넥스가정함.pdf' }]);
    const by = n => ops.filter(o => o.path === 'doc:' + n + '.role')[0];
    ok(by('20261201.pdf') && by('20261201.pdf').value === '건축물대장' && by('20261201.pdf').estimate && !by('20261201.pdf').ask, '첫머리 「건축물대장」 → 건축물대장(잠정, 물음 아님)');
    ok(by('모름.pdf') && by('모름.pdf').value === '기타' && by('모름.pdf').estimate, '맞는 것 없으면 「기타」 잠정(㉢)');
    ok(by('흐림.jpg') && by('흐림.jpg').ask && by('흐림.jpg').needDoc, '글자를 못 읽은 서류는 예전처럼 물음(받을 서류 → 세무사님 차례)');
    ok(!by('넥스가정함.pdf'), '넥스가 이미 정한 종류는 건드리지 않음');
  }
}

console.log('B3. 미리 읽기 — GAS가 종류를 아는 서류는 넥스 안 깨움');
{
  const E = env(); vm.runInContext(fs.readFileSync(path.join(G, 'NexFollow.js'), 'utf8'), E.ctx); const woke = [];
  Object.assign(E.ctx, { awVirtual_: () => false, akReadCase_: () => ({ id: 'C1', 사건명: '가상갑 양도', 상태: '진행' }), caseProcNexAllFiles_: () => (E.sv.C1.fileChanges || []).map(x => ({ id: x.id, name: x.name, dir: '', modified: x.m, size: x.m })), cpNexPrereadWake_: (c, o) => { woke.push(o); return { ok: true, won: 0 }; } });
  load(E.ctx, [['Code.js', 'CP_PREREAD_NEX_NAME_', 1], ['Code.js', 'CP_PREREAD_NEX_ROLES_', 1], ['Code.js', 'cpPrereadAtMs_'], ['Code.js', 'cpPrereadGasSplit_'], ['Code.js', 'cpPrereadGasMark_'], ['Code.js', 'cpWatchPending_'], ['Code.js', 'nfBgTail_']]);
  ok(!E.ctx.__missing.length, '함수 있음' + (E.ctx.__missing.length ? ' — 없음: ' + E.ctx.__missing.join(',') : ''));
  if (!E.ctx.__missing.length) {
    const c = { id: 'C1', 사건명: '가상갑 양도', 상태: '진행' };
    const old = '2026-12-01 08:00', fresh = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
    E.sv.C1 = { fileChanges: [{ id: 'f1', name: '매매계약서.pdf', kind: '새', at: old, m: 1 }, { id: 'f2', name: '건축물대장.pdf', kind: '새', at: old, m: 2 }] };
    E.ledgers.C1 = { rows: { 'doc:매매계약서.pdf.role': { state: '확정', v: '양도계약서', src: { kind: '규칙' } }, 'doc:건축물대장.pdf.role': { state: '추정', v: '건축물대장', src: { kind: '규칙' } } } };
    const go = () => { delete E.props.NF_FOLLOW_LAST; return E.ctx.nfStart_('C1', { at: 1, last: 1, ids: [] }); }; // 받은함이 여는 문
    let r = go();
    ok(!r.woke && /GAS가 종류를 아는 서류 2개/.test(r.why) && E.ai.length === 0, '종류를 아는 서류 둘 → 넥스 안 깨움(0원)');
    ok(E.sv.C1.fileChanges.every(x => x.nexSeen && x.seenBy === 'GAS') && /양도계약서/.test(E.sv.C1.nexRead.f1.sum), '본 것으로 표시·GAS 한 줄(종류) 남김');
    E.sv.C1.fileChanges.push({ id: 'f3', name: '의뢰인 메모.pdf', kind: '새', at: old, m: 3 }, { id: 'f4', name: '세무조사통지.pdf', kind: '새', at: old, m: 4 });
    E.ledgers.C1.rows['doc:세무조사통지.pdf.role'] = { state: '확정', v: '세무조사 통지서', src: { kind: '규칙' } };
    woke.length = 0; r = go();
    ok(woke.length === 1 && woke[0].files.map(f => f.id).join() === 'f3,f4', '메모·세무조사 통지서처럼 넥스가 읽을 서류가 있으면 넥스를 깨움');
    woke.length = 0; E.sv.C1.fileChanges.forEach(x => { x.nexSeen = true; });
    E.sv.C1.fileChanges.push({ id: 'f5', name: '20261203.pdf', kind: '새', at: fresh, m: 5 });
    r = go();
    ok(!woke.length && r.wait && r.hold === 180000, 'GAS 서류 읽기 전(30분 안)이면 기다렸다 다시');
    E.sv.C1.fileChanges[4].at = old;
    r = go();
    ok(woke.length === 1, '30분 지나도 종류를 모르면 넥스가 읽음');
  }
}

console.log('B4. 사건폴더 조사 — 파일 이름에서 이름 찾기(GAS, AI 안 부름)');
{
  const E = env(); vm.runInContext(fs.readFileSync(path.join(G, 'NameWords.js'), 'utf8'), E.ctx); load(E.ctx, [['Code.js', 'nameNotPerson_'], ['Code.js', 'CLIENT_NAME_SURNAMES_', 1], ['Code.js', 'CLIENT_NAME_STOP_', 1], ['Code.js', 'CLIENT_NAME_DOC_SUFFIX_', 1], ['Code.js', 'CLIENT_NAME_REL_', 1], ['Code.js', 'CLIENT_NAME_NOT_CLIENT_', 1], ['Code.js', 'clientNameIsWord_'], ['Code.js', 'client_extractNamesFromFilenames_']]);
  const f = E.ctx.client_extractNamesFromFilenames_;
  ok(typeof f === 'function' && !/anthropic|UrlFetchApp/.test(String(f)), 'AI를 부르지 않음');
  if (typeof f === 'function') {
    const files = ['매수인김철수_계약서.pdf', '홍길동 등기부등본.pdf', '공인중개사 박중개 영수증.pdf', '배우자 이영희 가족관계증명서.pdf', '정기현_통장사본.pdf', '주민세 영수증.pdf', '부동산 매매계약서.pdf', '2026 정산서.xlsx', '신분증 사본.jpg', '이순'+'신 주민등록초본.pdf', '최민 확인서.pdf']
      .map(n => ({ name: n }));
    const r = f('홍길동(홍길동)_양도_신고', ['홍길동'], files), names = r.map(x => x.성명).sort();
    ok(r.some(x => x.성명 === '김철수' && x.관계 === '매수인'), '「매수인김철수_계약서」 → 김철수(매수인)');
    ok(r.some(x => x.성명 === '이영희' && x.관계 === '배우자'), '「배우자 이영희 …」 → 이영희(배우자)');
    ok(r.some(x => x.성명 === '정기현') && r.some(x => x.성명 === '이순신'), '세 글자 이름(정기현·이순신)');
    ok(!names.some(n => /홍길동|박중개|주민세|부동산|정산서|신분증/.test(n)), '이미 아는 사람·중개사·흔한 낱말은 뺌: ' + names.join(','));
    ok(!names.includes('최민'), '두 글자는 관계 낱말이나 파일 둘 이상이 있어야(확실하지 않으면 넣지 않음)');
  }
}

console.log('소통 이음매 — 배포 직후 점검 새 줄');
{
  const E = env(); const ctx = E.ctx;
  load(ctx, [['Code.js', 'caseClosed_']]); // [2026.12.04 취소] 끝난 사건 잣대
  vm.runInContext(src['Telegram.js'], ctx);
  ctx.work_getCases = () => ({ cases: [] }); ctx.toolLookupCalendarEvents = () => ({ 일정: [] });
  load(ctx, [['Code.js', 'cpMomentKey_'], ['Code.js', 'cpNexMomentGas_'], ['Code.js', 'cpNexMomentWake_'], ['CaseLedger.js', 'LEDGER_DOC_NAMED_', 1], ['CaseLedger.js', 'LEDGER_DOC_GUESS_', 1], ['CaseLedger.js', 'ledgerDocGuess_'], ['CaseLedger.js', 'ledgerDocRoles_'],
    ['Code.js', 'CP_PREREAD_NEX_ROLES_', 1], ['Code.js', 'cpPrereadGasSplit_'], ['Code.js', 'cpPrereadGasMark_'], ['Code.js', 'cpNexPrereadWake_'], ['Code.js', 'nfBgTail_'],
    ['Code.js', 'nameNotPerson_'], ['Code.js', 'CLIENT_NAME_SURNAMES_', 1], ['Code.js', 'CLIENT_NAME_STOP_', 1], ['Code.js', 'CLIENT_NAME_DOC_SUFFIX_', 1], ['Code.js', 'CLIENT_NAME_REL_', 1], ['Code.js', 'CLIENT_NAME_NOT_CLIENT_', 1], ['Code.js', 'clientNameIsWord_'], ['Code.js', 'client_extractNamesFromFilenames_'], ['Federation.js', 'commSeamList_']]);
  vm.runInContext(fs.readFileSync(path.join(G, 'NexFollow.js'), 'utf8'), ctx);
  if (typeof ctx.commSeamList_ !== 'function') ok(false, '이음매 목록 함수 없음');
  else {
    const seams = ctx.commSeamList_().filter(s => /^넥스작업의 GAS화/.test(s.길));
    ok(seams.length === 6, '새 이음매 줄 6개(T1·T2·T3·B2·B3·B4) — ' + seams.length + '개');
    seams.forEach(s => { let r; try { r = s.fn(); } catch (e) { r = '오류: ' + e.message; } ok(!r, s.길.slice(0, 40) + (r ? ' — ' + r : '')); });
  }
}

console.log('\n통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
