#!/usr/bin/env node
// [2026-12-30 라-2] 막힐 때의 예비 AI(gs-backend/FreeAi.js freeBackup_) — 일부러 막아 차례대로 넘어가는지, 고객 말이 막히는지, 열쇠가 없으면 예전과 같은지. 바깥으로 보내는 것 없음. 이름·번호는 모두 지어낸 것.
//  node tools/free-backup-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const GS = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(GS, f), 'utf8');
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log('✗ ' + n + (x === undefined ? '' : ' — ' + JSON.stringify(x).slice(0, 400))); };
const ACC = 'ab'.repeat(16), CF = { CF_ACCOUNT_ID: ACC, CF_AI_TOKEN: 'cf-token' };
const G1 = 'gemini-3.6-flash', G2 = 'gemini-3.8-flash', G3 = 'gemini-3.5-flash-lite', C = 'cloudflare';
const QUOTA = { code: 429, body: { error: { message: 'You exceeded your current quota, please check your plan and billing details.', status: 'RESOURCE_EXHAUSTED' } } };
const CFFULL = { code: 429, body: { errors: [{ code: 3036, message: 'You have used up your daily free allocation of 10,000 neurons.' }] } };
function mk(ans, o) {
  o = o || {}; const seq = [], sent = [], props = Object.assign({ GEMINI_API_KEY: 'g' }, o.props), errs = [];
  const okBody = (w) => w === C ? { choices: [{ message: { content: '예비 답' }, finish_reason: o.finish || 'stop' }], usage: o.usage === undefined ? { prompt_tokens: 1000, completion_tokens: 500 } : o.usage } : { candidates: [{ content: { parts: [{ text: w + ' 답' }] } }] };
  const ctx = { console: { log() {}, error: (m) => errs.push(String(m)) }, props, seq, sent, errs,
    Utilities: { formatDate: () => '12-30 00:00', sleep: () => { seq.push('쉼'); } },
    PropertiesService: { getScriptProperties: () => ({ getKeys: () => Object.keys(props), getProperties: () => props, deleteProperty: (k) => { delete props[k]; }, getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, LockService: { getScriptLock: () => ({ tryLock: () => !o.noLock, releaseLock() {} }) },
    UrlFetchApp: { fetchAll: (rs) => rs.map((q) => { const w = /cloudflare/.test(q.url) ? C : /models\/([^:]+):/.exec(q.url)[1]; seq.push(w); sent.push(q); const a = (ans || {})[w]; if (a === 'throw') throw new Error('끊김 https://api.cloudflare.com/client/v4/accounts/' + ACC); const r = Array.isArray(a) ? a.shift() : a; const v = r || { code: 200, body: okBody(w) }; return { getResponseCode: () => v.code, getContentText: () => JSON.stringify(v.body) }; }) }, ai_logDirect_() {} };
  vm.createContext(ctx);
  const code = rd('Code.js'); for (const n of ['CPF_SURNAME_', 'CPF_SURNAME2_']) vm.runInContext(new RegExp('^(?:var|const) ' + n + '\\s*=[^\\n]*', 'm').exec(code)[0].replace(/^const/, 'var'), ctx);
  for (const f of ['NameWords.js', 'FreeGate.js', 'SysAudit.js', 'Federation.js', 'FreeAi.js']) if (!(o.skip || []).includes(f)) vm.runInContext(rd(f), ctx, { filename: f });
  if (!o.skip) ctx.freeGateNames_ = () => o.names || ['구찬솔', '맹도윤'];
  ctx.team = (q) => ctx.geminiAsk_free_('team', { question: q || ASK }); ctx.use = () => JSON.parse(props.FREE_CF_USE || 'null');
  return ctx;
}
const ASK = '블로그에 올릴 쇼츠 대본을 써라. 주제는 상속세 신고기한을 놓치지 않는 방법이고 어려운 말은 쉽게 풀어 쓴다.';
const all = (x) => ({ [G1]: QUOTA, [G2]: QUOTA, [G3]: QUOTA, [C]: x });
const is = (c, a) => c.seq.join() === a.join();

// 1) 차례
{ const c = mk({}, { props: CF }), r = c.team(); t('안 막히면 늘 쓰던 것 하나만', r.ok && is(c, [G1]) && r.누가 === '무료 제미니' && !c.props.FREE_CF_USE, [r, c.seq]); }
{ const c = mk({ [G1]: QUOTA }, { props: CF }), r = c.team(); t('막히면 둘째 제미니', r.ok && is(c, [G1, G2]) && r.답 === G2 + ' 답', [r, c.seq]); }
{ const c = mk({ [G1]: QUOTA, [G2]: QUOTA }, { props: CF }), r = c.team(); t('둘째도 막히면 셋째 제미니', r.ok && is(c, [G1, G2, G3]), c.seq); }
{ const c = mk(all(), { props: CF }), r = c.team(), q = c.sent[3]; t('제미니가 다 막히면 Cloudflare', r.ok && is(c, [G1, G2, G3, C]) && r.답 === '예비 답' && /Cloudflare/.test(r.누가) && /Cloudflare/.test(r.알림), [r, c.seq]);
  t('주소·열쇠·글이 맞음', q.url === 'https://api.cloudflare.com/client/v4/accounts/' + ACC + '/ai/v1/chat/completions' && q.headers.Authorization === 'Bearer cf-token' && JSON.parse(q.payload).model.startsWith('@cf/') && /쇼츠 대본/.test(q.payload), q); }
{ const B = { code: 503, body: { error: { message: 'The model is overloaded.' } } }, c = mk({ [G1]: B }, { props: CF }), r = c.team(); t('붐비면 예전처럼 한 번 쉬고 다시, 그래도면 다음', r.ok && is(c, [G1, '쉼', G1, G2]), c.seq); }
{ const c = mk({ [G1]: { code: 400, body: { error: { message: 'API key not valid.' } } } }, { props: CF }), r = c.team(); t('열쇠가 틀리면 넘기지 않고 알림', !r.ok && is(c, [G1]) && /API key/.test(r.why), [r, c.seq]); }
{ const c = mk({ [G1]: QUOTA, [G2]: 'throw' }, { props: CF }), r = c.team(); t('예비 하나가 끊겨도 다음으로', r.ok && is(c, [G1, G2, G3]), c.seq); }
// 2) 고객 말 — 어디로도 안 나감
for (const [k, s] of Object.entries({ 전화: ' 연락처 010-0000-' + '1234', 주민번호: ' 700101-' + '1000000', 이름: ' 의뢰인 구찬솔의 사연', 모르는이름: ' 양도인 남궁휘의 사연', 주소: ' 물건은 가나동 123-4 201호' })) {
  const c = mk(all(), { props: CF }), p = ASK + s, r = c.freeCf_ask_(p, { mode: 'issue' }); t('Cloudflare 길에서 막음: ' + k, r.gate && !r.ok && !c.sent.length && !c.props.FREE_CF_USE, [r, c.seq]);
  const d = mk(all(), { props: CF }); d.team(p); t('전체 길에서 그 말이 안 나감: ' + k, !d.sent.some((q) => /0000-1234|1000000|구찬솔|남궁휘|가나동/.test(q.payload)), d.sent.map((q) => q.payload.slice(-80))); }
{ const c = mk(all(), { props: CF, names: [] }), r = c.team(); t('고객 이름을 못 읽으면 아무 데도 안 보냄', !r.ok && !c.sent.length, r); const x = c.freeCf_ask_(ASK, { mode: 'issue' }); t('〃 Cloudflare 길도', x.gate && !c.sent.length, x); }
{ const c = mk(all(), { props: CF, skip: ['NameWords.js', 'FreeGate.js'] }), x = c.freeCf_ask_(ASK, { mode: 'issue' }); t('검사 묶음이 없으면 안 보냄', x.gate && !c.sent.length, x); }
{ const c = mk(all(), { props: CF }); let n = 0; const g = c.aiFreeGate_; c.aiFreeGate_ = (p, o) => ++n > 3 ? { ok: false, why: '시험' } : g(p, o); const r = c.team(); t('마지막 순간에 검사가 막으면 Cloudflare로 안 감', !r.ok && r.보냄 === false && !c.seq.includes(C), [r, c.seq]); }
{ const c = mk(all(), { props: CF }), r = c.geminiAsk_({ do: 'issue', question: '1세대 1주택자가 상속받은 주택을 먼저 팔 때 비과세를 받는지' }); t('사건 쟁점 물음은 구글 밖으로 안 감', !r.ok && is(c, [G1, G2, G3]), c.seq); }
// 3) 열쇠가 없으면·끄면
for (const [k, p] of Object.entries({ '둘 다 없음': {}, '열쇠만': { CF_AI_TOKEN: 'x' }, '계정만': { CF_ACCOUNT_ID: ACC }, '계정 모양 틀림': { CF_AI_TOKEN: 'x', CF_ACCOUNT_ID: '../x' } })) {
  const c = mk(all(), { props: p }), r = c.team(); t('Cloudflare 꺼짐: ' + k, !r.ok && is(c, [G1, G2, G3]) && /exceeded your current quota/.test(r.why) && r.보냄 === true && !c.props.FREE_CF_USE && !c.errs.length, [r, c.seq, c.errs]); }
{ const c = mk(all(), { props: Object.assign({ FREE_BACKUP: '0' }, CF) }), r = c.team(); t('FREE_BACKUP=0이면 예전 그대로(하나만)', !r.ok && is(c, [G1]) && /exceeded/.test(r.why), c.seq); }
// 4) 하루 몫
{ const c = mk(all(), { props: CF }); c.team(); const u = c.use(); t('실제 쓴 만큼으로 적음(1,000·500토큰 = 23뉴런)', u.n === 23 && u.c === 1, u); c.team(); t('이어서 더함', c.use().n === 46 && c.use().c === 2, c.use()); }
{ const c = mk(all(), { props: CF, usage: null }); c.team(); t('쓴 양을 모르면 많이 잡은 채 둠', c.use().n > 218, c.use()); }
{ const c = mk(all(), { props: CF, usage: null }); for (let i = 0; i < 60; i++) c.team(); const n = c.seq.filter((x) => x === C).length; t('60번 막혀도 9,000 앞에서 멈춤', c.use().n <= 9000 && c.use().n > 8500 && n === c.use().c && n < 60, [c.use(), n]); }
{ const c = mk(all(CFFULL), { props: CF }); c.team(); c.team(); t('Cloudflare가 다 썼다 하면 그날은 다시 안 부름', c.seq.filter((x) => x === C).length === 1 && c.use().n === 0 && !!c.use().stop, [c.seq, c.use()]); }
{ const c = mk(all(), { props: Object.assign({ FREE_CF_USE: JSON.stringify({ d: '2026-01-01', n: 9000, c: 40, stop: '참', past: [] }) }, CF) }), r = c.team(); t('날이 바뀌면 새로 세고 지난 것은 남김', r.ok && c.use().n === 23 && !c.use().stop && c.use().past[0].n === 9000, c.use()); }
{ const c = mk(all(), { props: Object.assign({ FREE_CF_USE: '{깨짐' }, CF) }), r = c.team(); t('기록이 깨지면 안 보내고 덮어쓰지 않음', !r.ok && !c.seq.includes(C) && c.props.FREE_CF_USE === '{깨짐', c.seq); }
{ const c = mk(all(), { props: CF, noLock: true }), r = c.team(); t('셀 수 없으면 안 보냄', !r.ok && !c.seq.includes(C), c.seq); }
{ const c = mk(all('throw'), { props: CF }), r = c.team(); t('Cloudflare가 끊기면 첫 오류를 알리고 몫은 잡아 둠·계정 번호를 안 남김', !r.ok && /exceeded/.test(r.why) && c.use().n > 218 && !c.errs.join().includes(ACC), [r, c.errs]); }
{ const c = mk(all(), { props: CF, finish: 'length' }), r = c.team(); t('끊긴 답은 끊겼다고', r.ok && /끊김/.test(r.답), r); }
// 5) 열쇠 칸·오늘 쓴 양
{ let code = 200; const props = {}, urls = [], ctx = { console, PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, getProperties: () => props, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) }, Utilities: { formatDate: () => '2026-12-30' }, UrlFetchApp: { fetch: (u) => { urls.push(u); return { getResponseCode: () => code, getContentText: () => '{}' }; } } };
  vm.createContext(ctx); vm.runInContext(rd('EnvWatch.js'), ctx); const set = (name, value) => ctx.envKeySet_({ name, value });
  t('계정 번호 없이 열쇠부터 넣으면 알려 줌', !set('CF_AI_TOKEN', 'tok').success && !props.CF_AI_TOKEN); t('계정 번호 모양을 봄', !set('CF_ACCOUNT_ID', 'abc').success && set('CF_ACCOUNT_ID', ACC).success);
  code = 403; t('시험 호출이 안 되면 안 넣음', !set('CF_AI_TOKEN', 'tok').success && !props.CF_AI_TOKEN); code = 200; t('되면 넣음(목록 조회만)', set('CF_AI_TOKEN', 'tok-12345678').success && urls.every((u) => /\/ai\/models\/search\?/.test(u)), urls);
  const row = (k) => { ctx.envWatchLast_ = () => null; ctx.envSmsBalanceView_ = () => ({}); return ctx.envKeyStatus_().rows.find((x) => x.이름 === k); }; { const v = props.CF_AI_TOKEN; delete props.CF_AI_TOKEN; const r = row('CF_AI_TOKEN'); t('열쇠 관리 표에 「안 씀」과 넣기 칸', r.상태 === '안 씀' && r.바꾸기 && !r.넣어짐, r); props.CF_AI_TOKEN = v; t('넣은 뒤엔 끝 4자리만', row('CF_AI_TOKEN').끝 === '5678' && !JSON.stringify(ctx.envKeyStatus_()).includes('tok-1234')); }
  t('다시 확인도 됨', ctx.envKeyRecheck_({ name: 'CF_AI_TOKEN' }).success); }
console.log((fail ? '실패 ' + fail + ' · ' : '모두 통과 ') + pass); process.exit(fail ? 1 : 0);
