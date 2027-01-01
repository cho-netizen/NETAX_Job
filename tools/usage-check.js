// [2026-12-01 📊 무료 몫] UsageWatch.js·Light.js 동시 수 세기 흉내 시험 — node tools/usage-check.js
// 구글 서비스(속성·캐시·드라이브·바깥 호출·잠금)를 흉내 내고, 몫 재기·수준(70%·90%)·흐름·알림 한 번·아침 브리핑 줄·설정 저장을 본다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };

function makeEnv(opt) {
  opt = opt || {};
  const props = Object.assign({}, opt.props || {}), cache = {}, files = {}, sent = [], notices = [];
  let now = opt.now || new Date('2026-12-02T04:00:00+09:00');
  const pad = n => String(n).padStart(2, '0');
  const kst = d => new Date(d.getTime() + 9 * 3600e3);
  const fmt = (d, tz, f) => { const k = kst(d); const Y = k.getUTCFullYear(), M = pad(k.getUTCMonth() + 1), D = pad(k.getUTCDate()), h = pad(k.getUTCHours()), m = pad(k.getUTCMinutes());
    return f.replace('yyyy', Y).replace('MM', M).replace('dd', D).replace('HH', h).replace('mm', m).replace(/^d$/, String(k.getUTCDate())); };
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { if (!a.length) super(now.getTime()); else super(...a); } static now() { return now.getTime(); } }
  const ctx = {
    Date: FakeDate, JSON, Math, Number, String, Object, Array, RegExp, console: { log() {}, error() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { formatDate: fmt, getUuid: () => Math.random().toString(16).slice(2) + 'abcdef', newBlob: s => ({ getBytes: () => Buffer.from(String(s)) }), computeHmacSha256Signature: () => [1, 2, 3] },
    DriveApp: { getStorageUsed: () => { if (opt.driveThrow) throw new Error('드라이브 막힘'); return opt.driveUsed != null ? opt.driveUsed : 14e9; }, getStorageLimit: () => opt.driveLimit != null ? opt.driveLimit : 30 * 1073741824 },
    ScriptApp: { getProjectTriggers: () => new Array(opt.triggers || 9).fill({}), getScriptId: () => 'S', getOAuthToken: () => 'T' },
    UrlFetchApp: { fetch: (url) => {
      const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
      if (/github/.test(url)) return res(200, { resources: { core: { limit: 5000, remaining: 4900 } } });
      if (/solapi/.test(url)) return res(200, { balance: opt.balance != null ? opt.balance : 20000, point: 0 });
      if (/versions/.test(url)) return res(200, { versions: new Array(opt.versions || 40).fill({}) });
      if (/AKfycbxnru/.test(url)) return res(200, { ok: true, days: opt.lightDays || {} });
      return res(404, {});
    } },
    envReadJson_: (n, d) => (n in files ? JSON.parse(files[n]) : d), envWriteJson_: (n, o) => { files[n] = JSON.stringify(o); },
    ai_bugLogFile_: () => ({ getBlob: () => ({ getDataAsString: () => JSON.stringify(opt.bugs || []) }) }),
    aiUsage_: () => opt.aiUse || {}, AI_REGISTRY_: [{ id: 'gemini-free', provider: 'gemini' }, { id: 'claude', provider: 'anthropic' }],
    awNoticeAdd_: (k, t, c, key) => { if (notices.some(n => n.key === key)) return false; notices.push({ k, t, key }); return true; },
    tg_sys_: t => sent.push(t)
  };
  vm.createContext(ctx); require('./org-seat-fix.js').put(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gs-backend/UsageWatch.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gs-backend/BudgetWatch.js'), 'utf8'), ctx);
  return { ctx, props, cache, files, sent, notices, setNow: d => { now = d; } };
}

// 1) 예약 실행 하루 합 — 이름마다, 오류가 나도 더함
{
  const E = makeEnv({ now: new Date('2026-12-01T10:00:00+09:00') });
  E.ctx.uwAddRun_('1분 틱', 10000); E.ctx.uwAddRun_('1분 틱', 20000);
  let threw = false; try { E.ctx.uwTimed_('달력 맞추기', () => { throw new Error('x'); }, null, []); } catch (e) { threw = true; }
  ok(threw, '감싼 본체 오류는 그대로 던져야 함');
  ok(E.props['UW_RT_20261201_1분 틱'] === '[2,30000,20000]', '1분 틱 하루 합: ' + E.props['UW_RT_20261201_1분 틱']);
  ok(JSON.parse(E.props['UW_RT_20261201_달력 맞추기'])[0] === 1, '오류 난 실행도 셈');
  E.ctx.uwCount_('molit'); E.ctx.uwCount_('molit');
  ok(E.props['UW_CT_20261201_molit'] === '2', '실거래가 셈');
}
// 1-2) [2026-12-30 라-2] 예비 AI(Cloudflare) 줄 — 열쇠 둘이 있을 때만, 어제 것은 0으로
{
  const day = { FREE_CF_USE: JSON.stringify({ d: '2026-12-01', n: 1234, c: 5 }) }, key = { CF_AI_TOKEN: 'x', CF_ACCOUNT_ID: 'y' }, cf = (props, now) => makeEnv({ props, now: new Date(now || '2026-12-01T10:00:00+09:00') }).ctx.uwMeasure_().items.find(x => x.id === 'cf_neuron');
  ok(!cf(day), '열쇠가 없으면 예비 AI 줄이 없음'); ok((cf(Object.assign({}, day, key)) || {}).used === 1234, '예비 AI 오늘 쓴 뉴런'); ok((cf(Object.assign({}, day, key), '2026-12-02T10:00:00+09:00') || {}).used === 0, '아침 9시가 지나면 0부터');
}
// 2) 수준 — 69% 정상 · 71% 주의 · 91% 경고 · 100% 경고 (예약 실행 6시간 = 360분)
for (const [mins, want] of [[248, '정상'], [256, '주의'], [328, '경고'], [360, '경고']]) {
  const E = makeEnv({ props: { 'UW_RT_20261201_1분 틱': JSON.stringify([1440, mins * 60000, 60000]) } });
  const r = E.ctx.uwMeasure_();
  const it = r.items.find(x => x.id === 'gas_runtime');
  ok(it.level === want, mins + '분 → ' + want + ' 이어야 하는데 ' + it.level + '(' + it.pct + '%)');
  if (mins === 248) ok(/하루 112분 더/.test(it.moreText) && /한 번 4\.6초까지/.test(it.moreText), '더 얹을 크기 글: ' + it.moreText);
}
// 3) 재기 한 곳이 실패해도 나머지는 돎 — 「읽지 못함」
{
  const E = makeEnv({ driveThrow: true, props: { BIG: 'x'.repeat(3000) } });
  const r = E.ctx.uwMeasure_();
  const d = r.items.find(x => x.id === 'drive');
  ok(d && d.level === '모름' && /읽지 못함/.test(d.note), '드라이브 실패는 읽지 못함 줄');
  ok(r.items.some(x => x.id === 'gas_props' && x.used > 0), '드라이브가 실패해도 속성 크기는 잼');
  ok(r.errors.length === 1, '오류 하나만 적힘: ' + r.errors.join('/'));
}
// 4) 흐름 30일 — 드라이브가 날마다 0.2GiB 늘면 「언제 참」을 손셈과 맞춤
{
  const hist = []; for (let i = 29; i >= 1; i--) { const d = new Date(Date.parse('2026-12-02T12:00:00+09:00') - i * 86400e3); const k = new Date(d.getTime() + 9 * 3600e3); hist.push({ d: k.toISOString().slice(0, 10).replace(/-/g, ''), v: { drive: Math.round((20 - i * 0.2) * 10) / 10 } }); }
  const E = makeEnv({ driveUsed: 20 * 1073741824, driveLimit: 30 * 1073741824 });
  E.files['_무료몫기록.json'] = JSON.stringify(hist);
  const r = E.ctx.uwMeasure_();
  const d = r.items.find(x => x.id === 'drive');
  ok(d.left === 10 && Math.abs(d.perDay - 0.2) < 0.01, '드라이브 남은 몫 10·날마다 0.2: ' + d.left + '/' + d.perDay);
  ok(d.fullIn === 50, '이 빠르기면 50일 뒤 참: ' + d.fullIn);
  ok(JSON.parse(E.files['_무료몫기록.json']).length === 30, '기록이 하루 한 줄 더해짐');
  const r2 = E.ctx.uwMeasure_();
  ok(JSON.parse(E.files['_무료몫기록.json']).length === 30, '같은 날 다시 재도 줄이 늘지 않음');
}
// 5) 밤 알림 — 경고만, 같은 날 대시보드 알림은 한 번
{
  const E = makeEnv({ props: { 'UW_RT_20261201_1분 틱': JSON.stringify([1440, 340 * 60000, 60000]), SOLAPI_API_KEY: 'k', SOLAPI_API_SECRET: 's' }, balance: 2000 });
  E.ctx.uwRunNightly_();
  // [2026-12-17 봇 글 줄이기] 새벽 봇 경고는 안 보낸다 — 대시보드 「답하실 것」과 아침 브리핑에만
  ok(E.sent.length === 0 && E.notices.some(n => /예약 실행/.test(JSON.stringify(n))) && E.notices.some(n => /문자/.test(JSON.stringify(n))), '봇 경고 없이 대시보드 알림에 예약 실행·문자: ' + E.notices.length);
  const n1 = E.notices.length; E.ctx.uwRunNightly_();
  ok(E.notices.length === n1 && n1 >= 2, '같은 날 알림은 다시 안 쌓임(' + n1 + ')');
  const E2 = makeEnv({ props: { 'UW_RT_20261201_1분 틱': JSON.stringify([1440, 100 * 60000, 1000]) } });
  E2.ctx.uwRunNightly_();
  ok(E2.sent.length === 0, '모두 괜찮으면 텔레그램 안 감');
}
// 6) 아침 브리핑 — 안 돌았으면 경고 줄, 주의는 △ 줄, 여유 요약은 주간보고로(12-31)
{
  const E = makeEnv();
  let b = E.ctx.uwBrief_('2026-12-02', '2026-12-01');
  ok(b.bad.length === 1 && /돌지 않음/.test(b.bad[0]), '안 돌았으면 경고 줄');
  E.props['UW_RT_20261201_1분 틱'] = JSON.stringify([1440, 260 * 60000, 1000]);
  E.ctx.uwMeasure_();
  b = E.ctx.uwBrief_('2026-12-02', '2026-12-01');
  ok(b.bad.some(x => /△/.test(x) && /예약 실행/.test(x)), '72%는 △ 한 줄: ' + b.bad.join('|'));
  ok(b.extra.length === 0, '1일이 아니면 여유 요약 없음');
  const E1 = makeEnv({ now: new Date('2027-01-01T04:00:00+09:00') });
  E1.ctx.uwMeasure_();
  b = E1.ctx.uwBrief_('2027-01-01', '2026-12-31');
  ok(!b.extra.length, '매달 1일 브리핑에 따로 싣지 않음(예산실 주간보고로 옮김): ' + b.extra.join('|'));
  const rw = E1.ctx.uwRoomWeek_(); ok(rw.big.length && !rw.old && rw.at, '주간보고용 여유: ' + JSON.stringify(rw)); ok(makeEnv().ctx.uwRoomWeek_().old, '잰 적이 없으면 재지 못함');
}
// 7) 설정 — 월 예산·몫 적기·지우기, 예산 넘을 빠르기면 주의
{
  const E = makeEnv({ props: { 'AI_USAGE_2026-12': JSON.stringify({ 'claude-sonnet-5': { n: 3, usd: 10 } }), 'AI_USAGE_2026-11': JSON.stringify({ 'claude-sonnet-5': { n: 9, usd: 50 }, 'gemini-2.5-flash': { n: 9, usd: 99 } }) } });
  let r = E.ctx.uwMeasure_(), ai = r.items.find(x => x.id === 'ai_month');
  ok(ai.used === 14000 && ai.extra.propose === 110000, '넥스 이번 달 14,000원·제안 11만 원(제미니 값은 안 셈): ' + ai.used + '/' + ai.extra.propose);
  E.ctx.uwSetSave_({ budgetKrw: '50,000', quotas: { gemini: '500', molit: '' }, manual: { drive: { used: '', quota: '100' }, cloudrun: { used: '', quota: '' } } });
  const s = JSON.parse(E.props.UW_SET);
  ok(s.budgetKrw === 50000 && s.quotas.gemini === 500 && !('molit' in s.quotas) && s.manual.drive.quota === 100 && !s.manual.cloudrun, '설정 저장: ' + E.props.UW_SET);
  r = E.ctx.uwMeasure_(); ai = r.items.find(x => x.id === 'ai_month');
  ok(ai.level === '정상', '2일엔 빠르기를 견주지 않음(70% 아래면 정상): ' + ai.level + ' / ' + ai.note);
  ok(r.items.find(x => x.id === 'drive').quota === 100, '적은 드라이브 몫을 씀');
  { const E9 = makeEnv({ now: new Date('2026-12-10T04:00:00+09:00'), props: { UW_SET: JSON.stringify({ budgetKrw: 50000 }), 'AI_USAGE_2026-12': JSON.stringify({ 'claude-x': { n: 1, usd: 20000 / 1400 } }) } }); const a9 = E9.ctx.uwMeasure_().items.find(x => x.id === 'ai_month'); ok(a9.level === '주의' && a9.pct === 40, '10일에 2만 원(40%)이어도 이 달 빠르기 6.2만 원 > 예산 → 주의: ' + a9.level + ' ' + a9.pct); }
  E.ctx.uwSetSave_({ budgetKrw: '' }); ok(!('budgetKrw' in JSON.parse(E.props.UW_SET)), '예산 지우기');
}
// 7-2) [2026-12-31 예산실] 지출·전망·요금제 견주기·브리핑 줄·알림 한 번 — 비용 기록 시트 흉내
{
  const sheets = { '2026-12': [], '2026-11': [] };
  const row = (d, kind, won, o) => [d + ' 10:00:00', (o && o.c) || '', (o && o.n) || '', '', kind, (o && o.m) || 'claude-sonnet-x', 0, 0, 0, 0, won / 2, 0, won / 4, won / 4, 0, won, '', (o && o.q) || ''].concat(o && o.t ? [o.t, o.i] : []);
  const wire = E => { E.props.AI_COST_SHEET_ID = 'S'; E.ctx.SpreadsheetApp = { openById: () => ({ getSheetByName: n => sheets[n] ? { getLastRow: () => sheets[n].length + 1, getRange: () => ({ getValues: () => sheets[n].map(r => { if (r.length > 20) throw new Error('칸 넘침'); return r.concat('', '').slice(0, 20); }) }) } : null }) }; return E; };
  for (let d = 1; d <= 13; d++) sheets['2026-12'].push(row('2026-12-' + String(d).padStart(2, '0'), d % 2 ? '넥스 대화' : '사건처리', 10000, d === 13 ? { c: 'C1', n: '시험사건' } : null));
  sheets['2026-12'].push(row('2026-12-13', '넥스 대화', 99999, { m: 'gemini-x' })); sheets['2026-11'].push(row('2026-11-05', '넥스 대화', 70000));
  const E = wire(makeEnv({ now: new Date('2026-12-14T00:00:00+09:00') })), b = E.ctx.uwBudget_();
  ok(b.used === 130000 && b.prevUsed === 70000, '쓴 돈(claude만)·지난달: ' + b.used + '/' + b.prevUsed);
  ok(b.perDay === 10000 && b.forecast === 310000 && b.goal === 210000 && b.over, '하루 1만 원 × 남은 18일 → 31만 원, 목표 150달러 넘음: ' + b.forecast);
  const P = n => b.plans.find(x => x.name === n); ok(P('울트라').now && P('울트라').total === 221.4 && P('맥스').total === 221.4 && P('맥스').over === 121.4, '요금제별 총지출: ' + JSON.stringify(b.plans));
  ok(b.kinds[0].name === '넥스 대화' && b.kinds[0].won === 70000 && b.kinds[0].prev === 70000 && b.cases.length === 1 && b.cases[0].name === '시험사건', '일 종류·사건');
  const p = E.ctx.uwBudget_('2026-11'); ok(!p.cur && p.forecast === 70000 && !p.over && p.plans.find(x => x.name === '맥스').total === 100, '지난달 50달러면 맥스 총 100달러');
  E.ctx.uwRunNightly_(); E.ctx.uwRunNightly_(); ok(E.notices.filter(n => n.k === '예산').length === 1, '전망이 넘으면 알림 한 번');
  ok(!E.ctx.uwBrief_('2026-12-14', '2026-12-13').extra.length, '월요일 브리핑에는 겹쳐 싣지 않음');
  const s = E.ctx.uwDispatch_({ action: 'uw_budget_set', plan: '맥스', creditUsd: '42.5', subPct: '' }); ok(s.ok && s.plan === '맥스' && s.manual.credit.usd === 42.5 && s.manual.credit.at === '2026-12-14' && !s.manual.sub, '요금제·잔액 적기');
  ok(E.ctx.uwBudget_('2026-11').plan === '울트라' && E.ctx.uwBudgetSet_({ plan: '없는것' }).ok === false, '지난달 요금제는 그대로·모르는 요금제는 거절');
  ok(E.ctx.uwNexLookup_().예산.쓴돈원 === 130000, '넥스 조회에 예산');
  const F = wire(makeEnv({ now: new Date('2027-01-01T04:00:00+09:00') })); F.ctx.uwMeasure_(); ok(!F.ctx.uwBrief_('2027-01-01', '2026-12-31').extra.length, '1일 브리핑에 지난달 줄 없음');
  F.setNow(new Date('2027-01-04T06:00:00+09:00')); const fw = F.ctx.uwWeek_(), f = F.ctx.uwWeekText_(fw); ok(/■ 지난달 결산\n· 2026-12 넥스 92\.9달러/.test(f) && /맥스였다면 총 100달러/.test(f) && /■ 무료 사용량·서버용량\(잰 때 2027-01-01/.test(f) && /⚠ 어젯밤 재지 못함/.test(f) && /여유 큼: /.test(f) && !/\d원/.test(f), '그달 첫 주간보고에 지난달 결산·여유: ' + f);
  F.setNow(new Date('2027-01-11T06:00:00+09:00')); ok(F.ctx.uwWeek_().lastMonth === null, '둘째 월요일엔 지난달 결산 없음');
  { const T = E.ctx.uwTeams_, O = E.ctx.uwOrders_; sheets['2026-12'].push(row('2026-12-13', '넥스 대화', 40000, { t: '양도팀', i: 'W-1', q: '비과세 보라' }), row('2026-12-13', '판단 도구', 5000, { t: '양도팀', i: 'W-1' }), row('2026-12-13', '모델 견주기', 1000, { t: '양도팀', i: 'W-1' }));
    const b2 = E.ctx.uwBudget_('2026-12'), t = n => b2.teams.find(x => x.name === n) || {};
    ok(t('세무사님 직접').won === 70000 && t('세무사님 직접').prev === 70000 && t('양도팀').won === 45000 && t('양도팀').order === 45000 && t('팀을 모름').won === 60000 && t('인사실').won === 1000, '팀별 지출: ' + JSON.stringify(b2.teams));
    ok(b2.teams.reduce((s, x) => s + x.won, 0) === b2.used, '팀 합계 = 쓴 돈'); ok(b2.orders.length === 1 && b2.orders[0].team === '양도팀' && b2.orders[0].q === '비과세 보라' && b2.orders[0].won === 46000, '업무지시별: ' + JSON.stringify(b2.orders)); }
  { // 주간보고 — 월요일 6시에 한 번, 지난주(7~13일)와 그 앞주, 실패하면 세 번까지
    const at = t => wire(makeEnv({ now: new Date(t + '+09:00') })), hook = (E, okv) => { const out = []; E.ctx.tg_send_ = (t, o) => { out.push([t, o]); return (typeof okv === 'function' ? okv(t) : okv) ? { ok: true } : { ok: false, error: '막힘' }; }; E.ctx.tg_openBtn_ = () => ({}); E.ctx.or_weekKeep_ = w => ({ text: E.ctx.uwWeekText_(w) }); return out; };
    const A = at('2026-12-14T05:59:00'), a = hook(A, true); A.ctx.uwWeeklyTick_(); ok(!a.length, '6시 전에는 안 감');
    A.setNow(new Date('2026-12-14T06:00:00+09:00')); A.ctx.uwWeeklyTick_(); A.ctx.uwWeeklyTick_(); ok(a.length === 1 && !(a[0][1].silent), '6시에 비서실장 요약 한 통 한 번만');
    const t = a[0][0]; ok(/\(12\/7~12\/13\)/.test(t) && /지난주 82\.9달러 · 그 앞주 42\.9달러/.test(t) && /양도팀 32\.1달러/.test(t) && /■ 업무별/.test(t) && /W-1 양도팀/.test(t), '주간보고 글: ' + t);
    ok(!/\d원/.test(t) && !/시험사건|비과세 보라/.test(t), '봇 글에 원 금액·사건명·지시 말씀 없음');
    const B = at('2026-12-15T06:00:00'), b1 = hook(B, true); B.ctx.uwWeeklyTick_(); ok(!b1.length, '화요일엔 안 감');
    const C = at('2026-12-14T06:00:00'), c = hook(C, false); for (let i = 0; i < 5; i++) C.ctx.uwWeeklyTick_(); ok(c.length === 3 && C.notices.length === 1, '못 보내면 세 번까지, 그 뒤 알림: ' + c.length);
    const W = at('2027-01-04T06:00:00').ctx.uwWeek_(); ok(W.from === '2026-12-28' && W.to === '2027-01-03' && W.used === 0, '해를 넘는 주'); }
  sheets['2026-12'].length = 0; sheets['2026-11'].length = 0; const G = wire(makeEnv({ now: new Date('2026-12-02T04:00:00+09:00') })).ctx.uwBudget_(); ok(G.used === 0 && G.forecast === null && !G.over, '기록이 없으면 전망을 지어내지 않음');
}
// 8) 몫 오류 문구 — 오류 기록에서 서비스별로
{
  const E = makeEnv({ bugs: [{ at: '2026-12-01 10:00:00', message: 'Service using too much computer time for one day' }, { at: '2026-12-01 11:00:00', message: 'RESOURCE_EXHAUSTED gemini' }, { at: '2026-12-01 12:00:00', message: '보통 오류' }, { at: '2026-11-30 12:00:00', message: 'LIMITED' }] });
  const r = E.ctx.uwMeasure_(), q = r.items.find(x => x.id === 'quota_errs');
  ok(q.used === 2 && /앱스스크립트 1/.test(q.note) && /제미니 1/.test(q.note) && q.level === '주의', '몫 오류 2건: ' + q.note);
}
// 9) 관리 서버 동시 수 — 받아 적고, 오늘·어제 중 큰 값
{
  const E = makeEnv({ lightDays: { '20261201': { max: 7, n: 300 }, '20261202': { max: 3, n: 10 } } });
  const r = E.ctx.uwMeasure_(), c = r.items.find(x => x.id === 'gas_conc');
  ok(c.used === 7 && c.pct === 23.3 && /어제 7개/.test(c.note), '동시 수 7/30: ' + c.used + ' ' + c.note);
  ok(E.props['UW_CT_20261201_lightMax'] === '7', '어제 가장 많던 수를 속성에');
}
// 10) 지난 날 센 속성은 지움(오늘·어제만)
{
  const E = makeEnv({ props: { 'UW_RT_20261125_1분 틱': '[1,1,1]', 'UW_CT_20261125_molit': '5', 'UW_RT_20261201_1분 틱': '[1,1,1]' } });
  E.ctx.uwMeasure_();
  ok(!('UW_RT_20261125_1분 틱' in E.props) && !('UW_CT_20261125_molit' in E.props) && ('UW_RT_20261201_1분 틱' in E.props), '지난 날 속성 지움');
}
// 11) 관리 서버(gs-light) 기다려 받기 동시 수
{
  const cache = {}, ctx = { JSON, Math, Date, Object, Number, String, Array, CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = String(v); } }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => Math.random().toString(16).slice(2, 12), formatDate: (d) => { const k = new Date(d.getTime() + 9 * 3600e3); return k.toISOString().slice(0, 10).replace(/-/g, ''); } } };
  const src = fs.readFileSync(path.join(root, 'gs-light/Light.js'), 'utf8');
  const pick = n => { const i = src.indexOf('function ' + n + '('); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (!d) break; } } return src.slice(i, j + 1); };
  vm.createContext(ctx); vm.runInContext(['light_uwYmd_', 'light_uwMap_', 'light_uwBegin_', 'light_uwEnd_', 'light_uwStats_'].map(pick).join('\n'), ctx);
  const a = ctx.light_uwBegin_(), b = ctx.light_uwBegin_(), c = ctx.light_uwBegin_();
  ctx.light_uwEnd_(a); ctx.light_uwBegin_();
  const st = ctx.light_uwStats_(), today = Object.keys(st.days)[0];
  ok(st.now === 3 && st.days[today].max === 3 && st.days[today].n === 4, '동시 3·가장 많을 때 3·기다림 4: ' + JSON.stringify(st));
  ok(/b0 && b0.__uwStats/.test(src) && /light_doPostCore_\(e\)/.test(src), '입구가 숫자 묻기와 기다림 세기를 거침');
}
// 12) 이어진 자리(본문 글) — 고치기 전 판이면 여기서 잡힘
{
  const code = fs.readFileSync(path.join(root, 'gs-backend/Code.js'), 'utf8'), uw = fs.readFileSync(path.join(root, 'gs-backend/UsageWatch.js'), 'utf8'), brf = fs.readFileSync(path.join(root, 'gs-backend/Briefing.js'), 'utf8');
  const tickAt = code.indexOf('function cpPrereadTick()'); const tick = code.slice(tickAt, code.indexOf('\nfunction ', tickAt + 10)); // 본문 끝(다음 함수)까지 — 길이를 정해 자르면 틱이 길어질 때 헛실패(12-01)
  ok(/uwAddRun_\('1분 틱'/.test(tick) && /uwPollLight_\(\)/.test(tick), '1분 틱이 걸린 시간·동시 수를 셈');
  ok(/uwAddRun_\('아침 브리핑'/.test(code), '아침 브리핑 걸린 시간');
  ok(/uwRunNightly_\(\)/.test(uw.slice(uw.indexOf('function runEnvWatchNightly()'))), '밤 감시가 몫 재기를 부름');
  ok(/uwBrief_\(today, yest\)/.test(brf), '아침 브리핑이 몫 줄을 읽음');
  // 배포 직후 점검(화면 연결)은 서버 입구를 「body.action === '이름'」 글자 그대로 센다 — 묶음 식이면 「끊김」 헛경고(12-01 @1494)
  ok(/body\.action === 'uw_status'/.test(code) && /body\.action === 'uw_run'/.test(code) && /body\.action === 'uw_set'/.test(code) && /kind === 'usage'/.test(code) && /'eumchat', 'usage'[,\]]/.test(code), '서버 입구(글자 그대로)·넥스 조회 갈래');
  // 새벽 2시 묶음은 배포 점검이 본문 글자(awNightly_)를 읽으므로 감싸지 않고 본문 안에서 셈
  const night = code.slice(code.indexOf('function runNightlyChiefManager()'), code.indexOf('function runNightlyChiefManager()') + 6000);
  ok(night.indexOf('awNightly_') !== -1 && night.indexOf("uwAddRun_('밤 점검(2시)'") !== -1 && !/function runNightlyChiefManagerBody_/.test(code), '새벽 2시 묶음 본문 안에서 셈');
  ok((code.match(/uwCount_\('molit'\)/g) || []).length === 2, '실거래가 호출 두 곳 모두 셈');
  // 감싼 이름과 본체가 하나씩만(같은 이름 함수가 두 번이면 뒤 것이 이김)
  const all = fs.readdirSync(path.join(root, 'gs-backend')).filter(f => /\.js$/.test(f)).map(f => fs.readFileSync(path.join(root, 'gs-backend', f), 'utf8')).join('\n');
  for (const n of ['booking_checkCalendarSync', 'cpOcrBatchTick', 'nrNightTick', 'bgqRunSoon', 'tgJobKick', 'aiFederationNightly', 'runSysAuditAiNightly', 'runSysAuditAiRetry', 'runEnvWatchNightly', 'runEnvWatchMore']) {
    const w = (all.match(new RegExp('^function ' + n + '\\(', 'gm')) || []).length, bd = (all.match(new RegExp('^function ' + n + 'Body_\\(', 'gm')) || []).length;
    ok(w === 1 && bd === 1, n + ' 감싼 이름 ' + w + '·본체 ' + bd);
  }
}
console.log((fail ? '✗ ' : '✓ ') + '무료 몫 시험 ' + pass + ' 통과' + (fail ? ' · ' + fail + ' 실패' : ''));
process.exit(fail ? 1 : 0);
