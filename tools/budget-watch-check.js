// [2027-01-01 예산실 지켜보기] BudgetWatch.js uwWatch_·uwStage_·uwCycle_·uwGuide_ 흉내 시험 — node tools/budget-watch-check.js
// 구글 서비스는 모두 이 안의 가짜(속성·파일·시트는 메모리)라 운영 서버와 드라이브에 닿지 않는다.
// node tools/budget-watch-check.js --html 파일이름 : 실제 카드 코드에 가짜 서버 답을 넣어 미리보기를 쓴다
const fs = require('fs'), vm = require('vm'), path = require('path');
const gs = f => fs.readFileSync(path.join(__dirname, '..', 'gs-backend', f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const code = gs('Code.js'), cut = (a, b) => { const i = code.indexOf(a), j = code.indexOf(b, i); if (i < 0 || j < 0) throw new Error('Code.js에서 못 찾음: ' + a); return code.slice(i, j); };

function env(now, opt) {
  opt = opt || {}; let t = new Date(now + '+09:00').getTime(); const RD = Date, props = Object.assign({ AI_COST_SHEET_ID: 'S' }, opt.props), files = {}, sheets = {}, E = { props, files, sheets, cases: opt.cases || [], out: [], rows: 0 };
  class D extends RD { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } }
  const fmt = (d, z, f) => { const k = new RD(d.getTime() + 9 * 3600e3).toISOString(); return f === 'd' ? String(+k.slice(8, 10)) : f.replace('yyyy', k.slice(0, 4)).replace('MM', k.slice(5, 7)).replace('dd', k.slice(8, 10)).replace('HH', k.slice(11, 13)).replace('mm', k.slice(14, 16)).replace('ss', k.slice(17, 19)); };
  const ctx = E.ctx = { Date: D, console: { log() {}, error: m => E.out.push(String(m)) }, Utilities: { formatDate: fmt }, Session: { getScriptTimeZone: () => 'Asia/Seoul' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
    SpreadsheetApp: { openById: () => { if (opt.sheetThrow) throw new Error('시트 막힘'); return { getSheetByName: n => sheets[n] && { getLastRow: () => sheets[n].length + 1, getRange: () => ({ getValues: () => { E.rows++; return sheets[n]; } }) } }; } },
    UrlFetchApp: { fetch: u => { E.out.push('바깥 호출 ' + u); throw new Error('바깥 호출'); } },
    envReadJson_: (n, d) => { if (E.readThrow) throw new Error('읽기 막힘'); return n in files ? JSON.parse(files[n]) : d; }, envWriteJson_: (n, o) => { files[n] = JSON.stringify(o); },
    withLockStrict_: (ms, f) => f(), caseProcNow_: () => 'now', work_getCases: () => { if (E.caseThrow) throw new Error('사건 막힘'); return { success: true, cases: E.cases }; }, or_deleWeek_: () => null, cs_weekText_: () => [] };
  vm.createContext(ctx); require('./org-seat-fix.js').put(ctx);
  [gs('HolidayDates.js'), gs('BookkeepCal.js'), cut('const WORK_SEMOK_LABELS_', '\n'), cut('const WORK_DEADLINE_MONTHS_', '\nconst WORK_MANUAL_DEADLINE_TYPES_'), cut('const WORK_MANUAL_DEADLINE_TYPES_', '\n'), cut('const WORK_FIXED_HOLIDAYS_', '\n// 법정일 옆에 보일 안내'), cut('function work_addMonthsClamped_', '\n}') + '\n}', cut('function caseClosed_(c)', '\n'), gs('AutoWatch.js'), gs('NexOrderWays.js'), gs('UsageWatch.js'), gs('BudgetWatch.js')].forEach(s => vm.runInContext(s, ctx));
  E.at = n => { t = new RD(n + '+09:00').getTime(); };
  // 비용 한 줄 — 달러로 받는다
  E.pay = (d, usd, c, kind) => { const ym = d.slice(0, 7); (sheets[ym] = sheets[ym] || []).push([d + ' 10:00:00', c || '', '', '', kind || (c ? '사건처리' : '넥스 대화'), 'claude-x', 0, 0, 0, 0, 0, 0, 0, 0, 0, usd * 1400, '', '', '', '']); return E; };
  E.set = o => ctx.uwDispatch_(Object.assign({ action: 'uw_budget_set' }, o)); E.night = () => ctx.uwWatchNightly_(); E.notices = () => JSON.parse(props.aw_notices || '[]'); E.log = () => JSON.parse(files['_구독지켜보기기록.json'] || '[]');
  return E;
}
const ymd = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const kase = (id, due, o) => Object.assign({ id, 고객명: '홍보기', 사건명: '보기사건' + id, 세목: 'transfer', 업무유형: '신고', 상태: '진행', 의뢰일: '2027-01-05', 기준일: '2026-11-10', 법정일: due, 사건개요: '{}' }, o);
// 재기가 끝난 상태 — since부터 오늘 앞날까지 날마다 perDay달러, 끝난 양도 신고 세 건(한 건 5달러)
function measured(today, perDay, since, opt) {
  since = since || '2027-01-01'; const E = env(today + 'T04:00:00', opt); for (let d = since; d < today; d = ymd(d, 1)) E.pay(d, perDay);
  ['d1', 'd2', 'd3'].forEach(i => { E.cases.push(kase(i, '2027-01-31', { 상태: '완료' })); }); E.set({ since }); return E;
}

const B = env('2027-01-01T10:00:00'), c = B.ctx;
// 1) 단계 경계
eq([null, 0, 79.9, 80, 100, 100.1, 200, 200.1, 500].map(v => c.uwStage_(v, null)), [0, 1, 1, 2, 2, 3, 3, 5, 5], '단계 경계 80·100·200');
eq([c.uwStage_(200.1, 0), c.uwStage_(250, 0), c.uwStage_(250, 50), c.uwStage_(250, 49), c.uwStage_(150, 0)], [4, 4, 3, 5, 3], '구독이 덮는 값을 알 때');
eq([c.uwStageNow_(338, 65, '맥스'), c.uwStageNow_(338, null, '맥스'), c.uwStageNow_(338, 0, '맥스'), c.uwStageNow_(338, 65, '프로'), c.uwStageNow_(338, 65, '울트라'), c.uwStageNow_(338, 0, '울트라'), c.uwStageNow_(null, 65, '맥스'), c.uwStageNow_(150, 0, '맥스')], [3, 3, 4, 3, 5, 4, 0, 3], '울트라보다 맥스 구독이 먼저');
eq(Object.keys(c.UW_PLANS_).map(k => [k, c.UW_PLANS_[k].fee, c.UW_PLANS_[k].credit]), [['프로', 20, 0], ['맥스', 100, 100], ['울트라', 200, 200]], '요금제 셋');
eq([50, 80, 100, 150, 200, 300].map(v => c.uwPlansOf_(v, '맥스').map(p => p.total)), [[70, 100, 200], [100, 100, 200], [120, 100, 200], [170, 150, 200], [220, 200, 200], [320, 300, 300]], '계획서 2절 총액 표');
// 2) 결제일 주기
const cy = (d, p) => { const x = c.uwCycle_(d, p); return [x.from, x.to, x.byPay]; };
eq(cy('2027-02-15', 31), ['2027-01-31', '2027-02-28', true], '31일 — 2월은 말일'); eq(cy('2027-02-28', 31), ['2027-02-28', '2027-03-31', true], '2월 말일이 결제일'); eq(cy('2028-02-28', 30), ['2028-01-30', '2028-02-29', true], '윤년');
eq(cy('2027-04-30', 31), ['2027-04-30', '2027-05-31', true], '30일까지인 달'); eq(cy('2027-01-03', 15), ['2026-12-15', '2027-01-15', true], '해를 넘음'); eq(cy('2027-12-20', 15), ['2027-12-15', '2028-01-15', true], '해를 넘음(뒤)'); eq(cy('2027-01-20', null), ['2027-01-01', '2027-02-01', false], '결제일 없으면 달력의 달');
// 3) 주간 한도
const rs = (d, r) => { const x = c.uwReset_(new Date(d + '+09:00').getTime(), r || c.UW_RESET_); return [x.last, x.next]; };
eq(rs('2027-01-01T10:00:00'), ['2026-12-29 13:00', '2027-01-05 13:00'], '화요일 13시 — 다음은 1월 5일'); eq(rs('2027-01-05T12:59:00')[1], '2027-01-05 13:00', '차기 바로 앞'); eq(rs('2027-01-05T13:00:00')[1], '2027-01-12 13:00', '찬 바로 뒤');
eq(c.uwSubLeft_({ pct: 30, at: '2027-01-05', hm: '12:00' }, '2027-01-05 13:00').left, null, '새로 차기 전에 적은 값은 모름'); eq(c.uwSubLeft_({ pct: 30, at: '2027-01-05', hm: '14:00' }, '2027-01-05 13:00').left, 70, '남은 %');
// 4) 적는 칸
ok(B.set({ payDay: '31', since: '2027-01-01', resetDow: '3', resetHm: '09:30', subWork: '끔' }).ok, '저장'); eq([c.uwSet_().payDay, c.uwSet_().since, c.uwSet_().reset, c.uwSet_().subWork], [31, '2027-01-01', { dow: 3, hm: '09:30' }, '끔'], '저장된 값');
const keep = B.props.UW_SET; [{ payDay: '32' }, { payDay: '0' }, { since: '2026-12-31' }, { since: '2027-02-31' }, { resetDow: '', resetHm: '10:00' }, { subWork: '자동' }].forEach(o => ok(B.set(Object.assign({ creditUsd: '1' }, o)).ok === false && B.props.UW_SET === keep, '틀린 값은 아무것도 저장하지 않음 ' + JSON.stringify(o)));
B.set({ payDay: '', since: '', resetDow: '', resetHm: '', subWork: '지켜보기' }); ok(!('payDay' in c.uwSet_()) && !('since' in c.uwSet_()) && !('reset' in c.uwSet_()), '비우면 지움');
// 5) 처음 상태 — 기록 없음·결제일 없음
{ const E = env('2027-01-01T04:00:00', { cases: [kase('a', '2027-01-31'), kase('b', '2027-01-12'), kase('v', '2027-01-12', { 사건명: '가상양도1' }), kase('h', '2027-01-12', { 상태: '보류' }), kase('t', '2027-01-08', { 기준일: '' }), kase('l', '2026-12-31', { 업무유형: '자문' })] }); for (let i = 1; i < 30; i++) E.pay('2026-12-' + String(i).padStart(2, '0'), 50);
  const w = E.ctx.uwBudget_() && E.set({}).watch; ok(!w.error && w.mode === '지켜보기' && w.stage === 0 && w.measuring && w.usd === null && w.payDay === null && !w.cycle.byPay && w.reset.def, '처음엔 재는 중: ' + JSON.stringify(w).slice(0, 200));
  ok(w.cycle.forecast === null, '12월 기록으로 크레딧 전망을 내지 않음: ' + w.cycle.forecast);
  eq(w.weeks.filter(x => x.n).map(x => [x.from, x.to, x.n, x.usd]), [['2027-01-12', '2027-01-18', 1, null], ['2027-01-26', '2027-02-01', 1, null]], '1월 31일(일) → 2월 1일, 가상·보류·임시 기한은 빼고 금액은 재는 중'); eq([w.noDue, w.late], [1, 1], '기한 모름·지난 것 따로');
  const l = E.night(); ok(l.send === '모름' && !l.stage && !E.notices().length && !w.guide.needs, '재는 중에는 알리지 않음'); ok(/재는 중/.test(E.ctx.uwWatchLine_(w)), '보고 줄도 재는 중'); }
{ const E = env('2027-01-05T04:00:00', { props: { AI_COST_SHEET_ID: '' } }), w = E.set({ since: '2027-01-01' }).watch; ok(w.cycle.used === null && w.stage === 0 && /모름/.test(w.guide.why[0]), '시트가 없으면 0달러가 아니라 모름'); }
{ const E = env('2027-01-20T04:00:00', { sheetThrow: 1 }); E.caseThrow = 1; const r = E.set({ since: '2027-01-01' }), w = r.watch; ok(r.ok && !w.stage && w.weeks === null && w.due === null && w.notes.length === 2, '못 읽으면 까닭을 밝힘: ' + JSON.stringify(w.notes)); }
{ const E = measured('2027-01-07', 5); E.ctx.uwWatch_(); eq(E.ctx.uwWatch_().stage, 0, '엿새로는 단계를 정하지 않음'); E.pay('2027-01-07', 5); E.at('2027-01-08T04:00:00'); eq(E.ctx.uwWatch_().stage, 3, '이레부터 정함'); }
// 6) 사건 기한 전망
{ const E = measured('2027-02-10', 1); ['d1', 'd2', 'd3'].forEach((i, n) => E.pay('2027-01-20', 4 + n, i)); E.set({ payDay: '1' });
  E.cases.push(kase('x', '2027-02-15', { 기준일: '' , 업무유형: '자문' }), kase('p', '2027-02-26', { 세목: 'inheritance' }), kase('q', '2027-02-26')); E.pay('2027-02-05', 2, 'q');
  let w = E.ctx.uwWatch_(); eq(w.units, [{ name: '양도_신고', n: 3, usd: 5 }], '한 건 값'); ok(w.weeks.some(x => x.n === 2 && x.usd === null) && !w.solid && w.stage > 0, '모르는 유형이 섞이면 금액은 재는 중·단계는 잠정');
  E.cases = E.cases.filter(k => k.id !== 'x' && k.id !== 'p'); w = E.ctx.uwWatch_(); eq(w.weeks.filter(x => x.n).map(x => [x.n, x.usd]), [[1, 3]], '한 건 5달러에서 이미 쓴 2달러를 뺌'); ok(w.solid && Math.abs(w.usd - (9 + 2 + 3 + 18.8)) < 0.15, '전망 = 쓴 값 + 남은 사건 몫 + 사건 밖 하루 평균 × 남은 날: ' + w.usd);
  E.cases[0].의뢰일 = '2026-12-20'; w = E.ctx.uwWatch_(); ok(!w.solid && w.units[0].usd === null && w.units[0].n === 2, '재기 전에 맡은 사건은 한 건 값에 안 씀·두 건이면 재는 중'); }
// 7) 지켜보기 — 한 줄씩, 업무지시 길과 요금제는 그대로
{ const E = measured('2027-01-20', 10), ai = ['클내저', '클내고', '클외고', '젬내무', '젬웤', '젬외고', ''], via = () => ai.map(E.ctx.or_viaOf_).join(); E.set({ subPct: '40' }); const v0 = via(), set0 = E.props.UW_SET, k0 = Object.keys(E.props).sort().join();
  const a = E.night(); E.night(); ok(E.log().length === 1 && a.send === '예' && a.stage === 5, '하루 한 줄·구독으로 보냈을 것: ' + JSON.stringify(a)); ok(via() === v0 && E.props.UW_SET === set0, '업무지시의 길과 설정은 그대로'); eq(Object.keys(E.props).filter(k => !k0.includes(k)), ['UW_STAGE'], '새로 적는 속성은 단계 하나'); eq(Object.keys(E.files), ['_구독지켜보기기록.json'], '새로 적는 파일은 기록 하나'); ok(!E.out.length, '바깥 호출 없음: ' + E.out);
  ok(!/UW_STAGE|subWork|uwSend_|uwWatch_|구독지켜보기/.test(gs('NexOrderWays.js')), '업무지시 길이 지켜보기를 읽지 않음');
  for (let i = 0; i < 130; i++) { E.at(ymd('2027-01-21', i) + 'T04:00:00'); E.night(); } eq(E.log().length, 120, '120줄까지만');
  const n = E.log().length; E.readThrow = 1; let er = ''; try { E.night(); } catch (e) { er = e.message; } E.readThrow = 0; ok(er && E.log().length === n, '기록을 못 읽으면 덮어쓰지 않음');
  E.set({ subWork: '끔' }); E.at('2027-07-01T04:00:00'); ok(E.night() === null && E.log().length === n, '끔이면 적지 않음'); }
// 8) 안내 네 칸
const G = o => c.uwGuide_(Object.assign({ stage: 5, prev: 2, usd: 250, solid: true, plan: '맥스', used: 90, credit: 100, cycle: { from: '2027-01-15', to: '2027-02-15', byPay: true }, subLeft: 60, subWhy: '2027-01-20에 봄', resetNext: '2027-01-26 13:00', due: 7, out: '2027-01-28', closed: [null, null], send: '예', sendWhy: '넘음' }, o));
{ const g = G(); ok(g.needs && g.move === '올리기' && /맥스 → 울트라/.test(g.what) && /단계 2\./.test(g.what), '올리기는 바로: ' + g.what); ok(/쓴 값 90달러/.test(g.why[0]) && /250달러/.test(g.why[1]) && /60%/.test(g.why[3]) && /7건/.test(g.why[4]) && /같음/.test(g.why[5]), '까닭의 숫자: ' + g.why.join(' | ')); ok(/1\/28까지/.test(g.todo[0]) && /바로\(크레딧을 이미 다 씀/.test(G({ used: 100 }).todo[0]), '언제까지: ' + g.todo[0]);
  ['예', '아니오', '모름'].forEach(s => { const a = G({ send: s }).auto; ok(/실제로는 안 바꿈/.test(a) && !/처리함|했습니다|바꿨/.test(a) && /자동이/.test(a), '지켜보기에서 처리했다고 쓰지 않음: ' + a); });
  const u = G({ used: null, usd: null, stage: 0, subLeft: null, due: null }); ok(!u.needs && !u.todo.length && u.why.slice(0, 5).every(x => /모름/.test(x)), '모르는 숫자는 모름: ' + u.why.join(' | '));
  ok(!G({ solid: false }).needs, '잠정이면 안내 안 함'); ok(!G({ stage: 3, usd: 150 }).needs && !G({ stage: 3, usd: 150 }).todo.length, '요금제가 그대로면 하실 것 없음');
  const dn = cl => G({ plan: '울트라', credit: 200, stage: 1, usd: 50, closed: cl }); ok(!dn([null, null]).needs && !dn([50, null]).needs && !dn([50, 250]).needs && !dn([250, 50]).needs, '내리기는 두 달 이어야'); ok(dn([50, 60]).target === '프로' && dn([50, 90]).target === '맥스' && /덜 나감/.test(dn([50, 90]).why[5]), '두 달 이어 아래면 그중 높은 쪽으로'); ok(/2\/14까지/.test(dn([50, 60]).todo[0]), '내리기는 결제일 전날까지'); ok(/결제일을 적으셔야/.test(G({ out: '', cycle: { from: '2027-01-01', to: '2027-02-01', byPay: false } }).todo[0]), '결제일이 없으면 날을 지어내지 않음'); }
// 9) 알림 — 한 번만, 사건명·원 없음, 요금제를 바꾸면 새로 셈
{ const E = measured('2027-01-20', 10); ['d1', 'd2', 'd3'].forEach(i => E.pay('2027-01-19', 5, i)); E.cases.push(kase('z', '2027-01-29')); E.set({ plan: '맥스', payDay: '15', subPct: '20' });
  E.night(); ok(!E.notices().length && E.log()[0].stage === 3, '맥스 구독이 남았으면 올리기 안내 없이 구독 먼저'); E.set({ subPct: '100' });
  E.night(); let n = E.notices(); ok(n.length === 1 && n[0].kind === '예산' && /하실 것: claude\.ai/.test(n[0].text) && n[0].text.length < 300 && !/보기사건|홍보기|\d원/.test(n[0].text), '안내 한 번: ' + JSON.stringify(n)); ok(E.log()[0].guide, '기록에도');
  E.props.aw_notices = '[]'; for (const d of ['2027-01-21', '2027-01-22']) { E.pay(ymd(d, -1), 10); E.at(d + 'T04:00:00'); E.night(); } ok(!E.notices().length, '확인해 지우신 뒤에도 같은 까닭은 되풀이 안 함');
  const line = E.ctx.uwWatchLine_(E.ctx.uwWatch_()); ok(/하실 것/.test(line) && !/보기사건|홍보기|\d원/.test(line), '보고 줄: ' + line);
  E.set({ plan: '울트라' }); E.night(); ok(!E.notices().length && !Object.keys(JSON.parse(E.props.UW_STAGE).told).length, '바꾸시면 안내가 끝나고 알린 기록을 새로 셈'); }
{ const E = measured('2027-04-10', 1); ['d1', 'd2', 'd3'].forEach(i => E.pay('2027-01-19', 5, i)); E.night(); const n = E.notices(); ok(n.length === 1 && /울트라 → 프로/.test(n[0].text), '두 달 이어 낮으면 내리기 안내: ' + JSON.stringify(n)); }
{ const E = measured('2027-02-20', 1); ['d1', 'd2', 'd3'].forEach(i => E.pay('2027-01-19', 5, i)); E.night(); ok(!E.notices().length && E.log()[0].stage === 1, '한 달만 낮으면 기록만'); }
// 10) 월요일 보고와 밤 재기에 이어짐
{ const E = measured('2027-01-18', 5), w = E.ctx.uwWeek_(), t = E.ctx.uwWeekText_(w); ok((t.match(/구독 지켜보기: /g) || []).length === 1 && !/보기사건|\d원/.test(t), '월요일 예산보고에 한 줄: ' + t); ok(/uwWatchLine_\(w\.watch\)/.test(gs('NexOrders.js')), '비서실장 요약에도'); ok(/uwWatchNightly_\(\)/.test(String(E.ctx.uwRunNightly_)), '밤 재기에 얹음'); eq(E.rows, 2, '같은 달은 한 번만 읽음(설정 때 한 번, 보고 때 한 번)'); ok(!('watch' in E.ctx.uwBudgetView_('2026-12')), '지난달 보고는 그대로'); }

// 미리보기 — 실제 카드 글과 그리는 코드에 가짜 서버 답
const hi = process.argv.indexOf('--html');
if (hi > 0) {
  const s = gs('manage/settings.html'), card = s.slice(s.indexOf('<div class="card st-fold" data-sttab="check" id="stBudgetCard"'), s.indexOf('<!-- [2026-12-01 📊 무료 몫]')), a = s.indexOf('    (function(){\n      var b = document.getElementById(\'stBtnBudget\')'), js = s.slice(a, s.indexOf('    })();', a) + 9), css = gs('manage/style.html') + (s.match(/<style>[\s\S]*?<\/style>/) || [''])[0];
  const first = env('2027-01-01T10:00:00', { cases: [kase('a', '2027-01-31'), kase('b', '2027-01-25', { 세목: 'vat' }), kase('e', '2027-02-10', { 세목: 'gift' })] }); first.pay('2027-01-01', 1.2, 'a');
  const E = measured('2027-01-21', 5); ['d1', 'd2', 'd3'].forEach(i => E.pay('2027-01-18', 5, i)); for (let i = 0; i < 9; i++) E.cases.push(kase('z' + i, i < 7 ? '2027-01-31' : '2027-02-28')); E.set({ plan: '맥스', payDay: '15', subPct: '100' }); ['2027-01-19', '2027-01-20', '2027-01-21'].forEach((d, i) => { if (i) E.pay(ymd(d, -1), i * 20); E.at(d + 'T04:00:00'); E.night(); });
  const data = [first.set({}), E.set({})];
  fs.writeFileSync(process.argv[hi + 1], '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>예산 카드 미리보기</title>' + css + '<style>html,body{height:auto;overflow:auto}body{padding:16px}#view-settings{display:block;max-width:980px;margin:auto}</style></head><body><div id="view-settings"><p style="font-size:12.5px;">실제 카드 코드에 지어낸 숫자를 넣은 미리보기입니다. 사건과 금액은 모두 가상이고 서버에 닿지 않습니다.</p>'
    + '<div style="display:flex;gap:6px;"><button class="ghost-btn" type="button" id="pv0">처음 열었을 때</button><button class="ghost-btn" type="button" id="pv1">재기가 끝나고 바꿀 일이 생겼을 때</button></div><div id="host"></div></div>'
    + '<script>var DATA=' + JSON.stringify(data).replace(/</g, '\\u003c') + ',CARD=' + JSON.stringify(card.replace('st-fold"', 'st-fold open"')).replace(/</g, '\\u003c') + ',cur=0;window.sent=[];\nfunction escapeHtml(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;"}[c];});}\nfunction showToast(t){document.title=t;}\nfunction callGas(a,b){window.sent.push([a,b]);return Promise.resolve(JSON.parse(JSON.stringify(DATA[cur])));}\nfunction show(i){cur=i;document.getElementById("host").innerHTML=CARD;\n' + js + '\ndocument.getElementById("stBtnBudget").click();}\ndocument.getElementById("pv0").onclick=function(){show(0);};document.getElementById("pv1").onclick=function(){show(1);};show(1);</script></body></html>');
  console.log('미리보기 저장');
}
console.log((fail ? '✗' : '✓') + ' 예산 지켜보기 시험 ' + pass + ' 통과' + (fail ? ' · ' + fail + ' 실패' : '')); process.exit(fail ? 1 : 0);
