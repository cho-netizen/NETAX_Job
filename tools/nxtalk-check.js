// [2026-12-02 넥스 대화 Cloud Run] job 서버 쪽 흉내 시험 — node tools/nxtalk-check.js
//  NexJob.js·NexTalk.js를 그대로 싣고 구글 서비스(속성·캐시·드라이브·바깥 호출·잠금)를 흉내 낸다.
//  맡기기(표) · 입구 인증 · 시작(일감 쥐기·짐·열쇠) · 단계(도구 반영·다음 짐) · 다시 보내기 · 끝(유료 기록) · 멈춤 · 남이 쥠 · 무료 몫 지킴이 · 쓴 몫 · 카드 줄 · 지금 길이 그대로 도는지
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const SRC = { job: fs.readFileSync(path.join(root, 'gs-backend/NexJob.js'), 'utf8'), talk: fs.readFileSync(path.join(root, 'gs-backend/NexTalk.js'), 'utf8') };

function makeEnv(opt) {
  opt = opt || {};
  const props = Object.assign({ ANTHROPIC_API_KEY: 'sk-real' }, opt.props || {}), cache = {}, files = {}, paid = [], tg = [], rounds = [];
  let fid = 0;
  const mkFile = (name, text) => { const id = 'f' + (++fid); files[id] = { name, text }; return { getId: () => id, setContent: t => { files[id].text = t; }, getBlob: () => ({ getDataAsString: () => files[id].text }) }; };
  const fileById = id => files[id] ? { getId: () => id, setContent: t => { files[id].text = t; }, getBlob: () => ({ getDataAsString: () => files[id].text }) } : null;
  const folder = { getFilesByName: n => { const ids = Object.keys(files).filter(k => files[k].name === n); let i = 0; return { hasNext: () => i < ids.length, next: () => fileById(ids[i++]) }; }, createFile: (n, t) => mkFile(n, t) };
  const ctx = {
    JSON, Math, Number, String, Object, Array, RegExp, Date, Buffer, encodeURIComponent, console: { log() {}, error() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
    DriveApp: { getFileById: id => { const f = fileById(id); if (!f) throw new Error('없음'); return f; } },
    Utilities: { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600e3); const p = n => String(n).padStart(2, '0'); return f === 'yyyyMM' ? k.getUTCFullYear() + p(k.getUTCMonth() + 1) : f === 'H' ? String(opt.hour != null ? opt.hour : k.getUTCHours()) : k.toISOString().slice(0, 19).replace('T', ' '); },
      getUuid: () => '1234abcd-0000-0000-0000-' + Math.random().toString(16).slice(2, 14), computeDigest: (a, s) => Array.from(Buffer.from(require('crypto').createHash('sha256').update(s).digest())), DigestAlgorithm: { SHA_256: 1 },
      base64EncodeWebSafe: b => Buffer.from(b).toString('base64url') },
    UrlFetchApp: { fetch: (url) => {
      const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)) });
      if (/tokeninfo/.test(url)) {
        const t = decodeURIComponent(url.split('id_token=')[1]);
        const good = { iss: 'https://accounts.google.com', aud: 'https://job.netax.kr/nxtalk', email: 'nex-talk@netax-job.iam.gserviceaccount.com', email_verified: 'true', exp: String(Math.floor(Date.now() / 1000) + 3600) };
        if (t === 'G'.repeat(120)) return res(200, good);
        if (t === 'W'.repeat(120)) return res(200, Object.assign({}, good, { email: 'someone@gmail.com' }));
        if (t === 'A'.repeat(120)) return res(200, Object.assign({}, good, { aud: 'other' }));
        return res(400, { error: 'invalid_token' });
      }
      if (/\/health$/.test(url)) return res(200, { ok: true, use: { sec: 2.5, n: 3, bytes: 1000 } });
      return res(404, {});
    } },
    withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(),
    my_getOrCreateSubfolder_: () => folder, ai_convFolder_: () => folder,
    ai_logPaid_: o => paid.push(o.entry), tg_jobDone_: () => {}, tg_sys_: t => tg.push(t),
    MODEL_CONFIG: { 'claude-sonnet-5': { provider: 'anthropic' }, 'gemini-x': { provider: 'gemini' } },
    // Claude 부르기 흉내 — 짐 꾸리기(__remotePrep)·받은 답(__remoteResult)·지금 길(그 밖)
    nxChatRound_: body => {
      rounds.push(body);
      if (body.__remotePrep) return opt.prepFail ? { error: '짐 오류' } : { remotePayload: { model: 'claude-sonnet-5', messages: body.messages, n: body.messages.length, wrap: !!body.forceWrapUp }, remoteBeta: 'web-fetch-2025-09-10' };
      const r = body.__remoteResult;
      if (r) {
        if (opt.againOnce && !rounds.some(x => x.__againDone)) { body.__againDone = true; return { remotePayload: { again: 1 }, remoteBeta: '', again: true }; }
        if (r.status !== 200) return { error: 'Claude API 오류 ' + r.status };
        const tool = (r.json.content || []).some(b => b.type === 'tool_use');
        return tool ? { done: false, assistantContent: r.json.content, toolResults: [{ type: 'tool_result', tool_use_id: 'tu', content: '{"ok":true}' }], usage: { costUsd: 0.01, model: 'claude-sonnet-5' }, clientActions: [{ type: 'ledger_changed' }] }
          : { done: true, reply: r.json.content[0].text, usage: { costUsd: 0.02, model: 'claude-sonnet-5' } };
      }
      return { done: true, reply: '지금 길 답', usage: { costUsd: 0.03, model: 'claude-sonnet-5' } };
    }
  };
  vm.createContext(ctx);
  vm.runInContext(SRC.job, ctx); vm.runInContext(SRC.talk, ctx);
  return { ctx, props, cache, files, paid, tg, rounds, job: id => ctx.nxJob_load_(id) };
}
const G = 'G'.repeat(120);
const start = (E, id, extra) => E.ctx.nxTalk_start_(Object.assign({ jobId: id, convId: 'c1', q: '물음', messages: [{ role: 'user', content: '물음' }], model: 'claude-sonnet-5', maxRounds: 14 }, extra || {}));
const toolMsg = { status: 200, json: { content: [{ type: 'text', text: '보겠습니다' }, { type: 'tool_use', id: 'tu', name: 'case_ledger', input: {} }] } };
const endMsg = { status: 200, json: { content: [{ type: 'text', text: '답입니다' }] } };

// 1) 맡기기 — 일감은 만들되 돌리지 않고, 표를 준다(캐시)
{
  const E = makeEnv();
  const r = start(E, 'j1');
  ok(r.id === 'j1' && r.talk && /^https:\/\/netax-nex-talk-/.test(r.talk.url) && r.talk.ticket.length >= 20, '맡기기: 주소·표');
  ok(E.job('j1').status === 'run' && E.job('j1').round === 0 && E.rounds.length === 0, '맡기기: 일감 만들기만(Claude 안 부름)');
  ok(E.cache['nxtalk_tk_j1'] === r.talk.ticket, '맡기기: 표를 캐시에');
  const g = start(E, 'j1g', { model: 'gemini-x' });
  ok(g.talk === null && /제미니/.test(g.why), '제미니 모델은 지금 길로');
  const E2 = makeEnv({ props: { NXTALK_ON: '0' } });
  ok(start(E2, 'j1o').talk === null, '새 길 끔(NXTALK_ON=0)이면 표 없음');
}
// 2) 입구 인증 — 서비스 계정 ID 토큰만
{
  const E = makeEnv(); const t = start(E, 'j2').talk.ticket;
  ok(E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j2', ticket: t, _idt: 'x' }).error === '인증 실패', '토큰 없음 → 인증 실패');
  ok(E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j2', ticket: t, _idt: 'W'.repeat(120) }).error === '인증 실패', '남의 계정 토큰 → 인증 실패');
  ok(E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j2', ticket: t, _idt: 'A'.repeat(120) }).error === '인증 실패', '받는 이 다른 토큰 → 인증 실패');
  ok(!!E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j2', ticket: 'nope', _idt: G }).fallback, '표가 틀리면 거절');
  ok(E.job('j2').lease === null, '거절된 동안 일감은 안 쥠');
}
// 3) 시작 → 단계(도구) → 단계(끝)
{
  const E = makeEnv(); const t = start(E, 'j3').talk.ticket;
  const b = E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j3', ticket: t, _idt: G, use: { sec: 1, n: 1, bytes: 10 } });
  ok(b.ok && b.key === 'sk-real' && b.payload.n === 1 && b.beta === 'web-fetch-2025-09-10', '시작: 짐·열쇠·베타');
  ok(E.job('j3').lease && E.job('j3').lease.by === 'talk', '시작: 일감을 talk가 쥠');
  const s1 = E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j3', ticket: t, _idt: G, result: toolMsg });
  const j = E.job('j3');
  ok(s1.payload && s1.payload.n === 3 && j.round === 1 && j.messages.length === 3 && j.toolN === 1, '단계1: 도구 반영·다음 짐(대화 3개)');
  ok(j.actions.length === 1 && j.usage.usd === 0.01 && j.doing, '단계1: 화면 할 일·비용·지금 하는 일');
  ok(E.rounds.some(x => x.__remoteResult && x.costMeta && x.costMeta.round === 1), '단계1: 받은 답을 같은 단계 몸으로 처리');
  const s2 = E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j3', ticket: t, _idt: G, result: endMsg });
  const j2 = E.job('j3');
  ok(s2.done && s2.snap.status === 'done' && s2.snap.reply === '답입니다', '단계2: 끝·답');
  ok(j2.lease === null && j2.endedMs > 0 && E.paid.length === 1 && Math.abs(E.paid[0].usd - 0.03) < 1e-9, '끝: 일감 놓음·유료 기록 한 번(0.03달러)');
  const again = E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j3', ticket: t, _idt: G, result: endMsg });
  ok(again.done && E.paid.length === 1, '끝난 뒤 다시 와도 두 번 안 셈');
  const u = E.ctx.nxTalk_useGet_();
  ok(u.talk.sec === 1 && u.talk.bytes === 10, '쓴 몫이 그달 칸에');
}
// 4) 같은 단계 다시(pause_turn·잘림) — 단계·대화 그대로, 다시 보낼 짐
{
  const E = makeEnv({ againOnce: true }); const t = start(E, 'j4').talk.ticket;
  E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j4', ticket: t, _idt: G });
  const s = E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j4', ticket: t, _idt: G, result: toolMsg });
  ok(s.again && s.payload && s.payload.again === 1 && E.job('j4').round === 0 && E.job('j4').messages.length === 1, '다시 보내기: 단계·대화 그대로');
}
// 5) 멈춤 — 세무사님 멈춤 단추면 다음 단계 앞에서 멈추고 기록
{
  const E = makeEnv(); const t = start(E, 'j5').talk.ticket;
  E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j5', ticket: t, _idt: G });
  E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j5', ticket: t, _idt: G, result: toolMsg });
  E.ctx.nxJob_stop_('j5');
  const s = E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j5', ticket: t, _idt: G, result: endMsg });
  ok(s.done && s.snap.status === 'stopped' && E.paid.length === 1 && E.job('j5').lease === null, '멈춤: 멈춤으로 끝·유료 기록');
}
// 6) 다른 실행이 쥐고 있으면 시작 안 함 · 단계 중 남이 가져갔으면 fallback
{
  const E = makeEnv(); const t = start(E, 'j6').talk.ticket;
  const j = E.job('j6'); j.lease = { by: 'tick', until: Date.now() + 60000 }; E.ctx.nxJob_save_(j);
  const b = E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j6', ticket: t, _idt: G });
  ok(b.fallback && !b.key, '남이 쥠: 시작 안 함·열쇠 안 줌');
  const j2 = E.job('j6'); j2.lease = { by: 'talk', until: Date.now() + 60000 }; E.ctx.nxJob_save_(j2);
  const j3 = E.job('j6'); j3.lease = { by: 'screen', until: Date.now() + 60000 }; E.ctx.nxJob_save_(j3);
  ok(!!E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j6', ticket: t, _idt: G, result: toolMsg }).fallback, '단계 중 남이 쥠: fallback');
}
// 7) 놓기 — talk가 쥔 것만 풀고, 지금 길(nxJob_run_)이 그 단계부터 이어 감
{
  const E = makeEnv(); const t = start(E, 'j7').talk.ticket;
  E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j7', ticket: t, _idt: G });
  E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j7', ticket: t, _idt: G, result: toolMsg });
  E.ctx.nxTalk_entry_({ action: 'nxtalk_release', id: 'j7', ticket: t, _idt: G });
  ok(E.job('j7').lease === null && E.job('j7').round === 1, '놓기: 쥔 것 풀고 1단계까지 남음');
  const r = E.ctx.nxJob_run_('j7', 'screen', 60000);
  ok(r.status === 'done' && r.reply === '지금 길 답' && r.round === 2, '지금 길이 2단계부터 이어서 끝');
}
// 8) 다음 짐을 못 꾸리면 — 이 단계까지 저장하고 놓음(지금 길이 이어 감)
{
  const E = makeEnv(); const t = start(E, 'j8').talk.ticket;
  E.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j8', ticket: t, _idt: G });
  const E8 = E; E8.ctx.nxTalk_prep_ = () => ({ error: '짐 오류' });
  const s = E.ctx.nxTalk_entry_({ action: 'nxtalk_step', id: 'j8', ticket: t, _idt: G, result: toolMsg });
  ok(s.fallback && E.job('j8').round === 1 && E.job('j8').lease === null && E.job('j8').status === 'run', '짐 못 꾸림: 1단계 저장·놓음·run 그대로');
}
// 9) 무료 몫 지킴이 — 90%면 닫고 이달 한 번 텔레그램, 전송 1달러도
{
  const E = makeEnv();
  // 넥스 대화 0.25 vCPU: CPU 무료 4.32달러의 90% = 3.888달러 → 3.888 / (0.25 × 0.0000336) ≈ 462,857초
  E.props['NXTALK_USE_' + E.ctx.nxTalk_ym_()] = JSON.stringify({ talk: { sec: 470000, n: 10, bytes: 0 }, reader: { sec: 0, n: 0 } });
  const r = start(E, 'j9');
  ok(r.talk === null && /무료 몫 9\d/.test(r.why) && E.tg.length === 1, '90%: 닫고 텔레그램 한 번');
  start(E, 'j9b');
  ok(E.tg.length === 1, '같은 달 두 번째엔 텔레그램 안 함');
  ok(E.job('j9') && E.job('j9').status === 'run', '닫혀도 일감은 만들어 둠(지금 길이 돌림)');
  const E2 = makeEnv();
  E2.props['NXTALK_USE_' + E2.ctx.nxTalk_ym_()] = JSON.stringify({ talk: { sec: 10, n: 1, bytes: 6 * 1073741824 }, reader: { sec: 0, n: 0 } });
  ok(start(E2, 'j9c').talk === null, '전송 6GiB(1.14달러) → 닫힘');
  const E3 = makeEnv();
  E3.props['NXTALK_USE_' + E3.ctx.nxTalk_ym_()] = JSON.stringify({ talk: { sec: 100000, n: 300, bytes: 3e8 }, reader: { sec: 50000, n: 40000 } });
  const s3 = E3.ctx.nxTalk_spend_();
  ok(start(E3, 'j9d').talk && s3.cpuPct > 0 && s3.cpuPct < 90, '직결 합쳐 ' + s3.cpuPct + '% — 열림');
  // 시작하는 순간에도 다시 봄
  const E4 = makeEnv(); const t4 = start(E4, 'j9e').talk.ticket;
  E4.props['NXTALK_USE_' + E4.ctx.nxTalk_ym_()] = JSON.stringify({ talk: { sec: 470000, n: 10, bytes: 0 }, reader: { sec: 0, n: 0 } });
  const b4 = E4.ctx.nxTalk_entry_({ action: 'nxtalk_begin', id: 'j9e', ticket: t4, _idt: G });
  ok(b4.fallback && !b4.key && E4.job('j9e').lease === null, '시작 순간 90%면 열쇠 안 주고 놓음');
}
// 10) 1분 틱 — 근무 시간에만 깨우고 쓴 몫을 받아 적음 · 직결 /health 몫
{
  const E = makeEnv({ hour: 10 });
  const r = E.ctx.nxTalk_tick_();
  ok(r.ok && E.ctx.nxTalk_useGet_().talk.sec === 2.5, '10시: 깨우고 2.5초 받아 적음');
  const E2 = makeEnv({ hour: 23 });
  ok(E2.ctx.nxTalk_tick_().skip && E2.ctx.nxTalk_useGet_().talk.sec === 0, '23시: 안 깨움');
  const E3 = makeEnv({ hour: 7 });
  ok(!!E3.ctx.nxTalk_tick_().skip, '7시: 안 깨움');
  E.ctx.nxTalk_readerUse_(JSON.stringify({ ok: true, use: { sec: 40, n: 60 } }));
  ok(E.ctx.nxTalk_useGet_().reader.sec === 40, '직결 /health 몫 받아 적음');
  E.ctx.nxTalk_readerUse_('이상한 글'); ok(true, '직결 답이 이상해도 멈추지 않음');
}
// 11) 카드 줄
{
  const E = makeEnv();
  E.props['NXTALK_USE_' + E.ctx.nxTalk_ym_()] = JSON.stringify({ talk: { sec: 28800, n: 200, bytes: 3e8 }, reader: { sec: 3600, n: 43000 } });
  const it = E.ctx.nxTalk_uwItem_();
  ok(it.id === 'cloudrun_free' && it.unit === '%' && it.used > 0 && it.used < 20 && /넥스 대화 480분/.test(it.note), '카드 줄: ' + it.used + '% · ' + it.note.slice(0, 40));
}
console.log('넥스 대화 Cloud Run(job 서버 쪽) 흉내 시험: 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
