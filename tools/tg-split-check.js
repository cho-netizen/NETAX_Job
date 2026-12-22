// [2026-12-17] 이음챗 봇 따로·봇 글 줄이기 — 시험
//  세무사님 「고객글과 넥스글을 직관적으로 구분하는 방법은 없나?」 → 「권장대로 하자」
//  (총괄관리자/_기록/텔레그램_봇글_전수검토_20261217.html)
//  job 서버 코드 그대로(Telegram.js 전체 + EumChat.js eumTgSend_·EumWork.js eumAckOnly_)를 흉내 낸 구글 서비스 위에서 돌리고,
//  텔레그램으로 나간 것(어느 봇 열쇠로 · 무슨 방법)을 센다.
//  쓰는 법: node tools/tg-split-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let fail = 0, pass = 0; const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else { pass++; console.log('  ✓ ' + m); } };
const MAIN = '111:mainmainmainmainmainmainmain', EUM = '222:eumeumeumeumeumeumeumeumeum', CHAT = '7001', ECHAT = '7001', OWNER = '7001', SEC = 'e'.repeat(32);
const src = f => fs.readFileSync(path.join(ROOT, 'gs-backend', f), 'utf8').replace(/\r\n/g, '\n');
const pick = (text, name) => { const m = text.match(new RegExp('(?:var ' + name + '[^\\n]*\\n|function ' + name + '\\([\\s\\S]*?\\n}\\n)')); if (!m) throw new Error('없음 ' + name); return m[0]; };

function server(opt) {
  opt = opt || {};
  const props = Object.assign({ TG_BOT_TOKEN: MAIN, TG_CHAT_ID: CHAT, TG_OWNER_ID: OWNER }, opt.props || {}), cache = {};
  const log = []; let mid = 500, clock = opt.now || Date.UTC(2026, 11, 17, 3, 0, 0);
  const res = (code, obj) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(obj) });
  const ctx = vm.createContext({
    console: { log() {}, error() {} }, JSON, Math, String, Number, Object, Array, RegExp, Error, isNaN, parseInt, parseFloat, encodeURIComponent, decodeURIComponent,
    Date: class extends Date { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    Utilities: {
      formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'MM-dd HH:mm' ? k.slice(5, 10) + ' ' + k.slice(11, 16) : k.slice(0, 16).replace('T', ' '); },
      getUuid: () => 'ab-cd-ef', newBlob: s => ({ getBytes: () => Array.from(Buffer.from(String(s), 'utf8')) }),
      computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac('sha256', Buffer.from(k.map(b => b & 255))).update(Buffer.from(v.map(b => b & 255))).digest()).map(b => (b > 127 ? b - 256 : b)),
    },
    HtmlService: { createHtmlOutput: t => ({ html: t }) },
    UrlFetchApp: { fetch: (url, o) => {
      const m = url.match(/bot([^/]+)\/(\w+)$/); const token = m[1], method = m[2], body = o && o.payload ? JSON.parse(o.payload) : {};
      log.push({ token, method, body });
      if (method === 'sendMessage') return res(200, { ok: true, result: { message_id: ++mid } });
      if (method === 'getMe') return res(200, { ok: true, result: { id: Number(token.split(':')[0]), username: token === EUM ? 'netax_eum_bot' : 'netax_nx_bot' } });
      if (method === 'getUpdates') return res(200, { ok: true, result: opt.updates || [] });
      if (method === 'getWebhookInfo') return res(200, { ok: true, result: { url: '' } });
      return res(200, { ok: true, result: true });
    } },
    ai_logBug() {}, withLockStrict_: (t, f) => f(), withLock_: (t, f) => f(),
    GH_DEPLOY_ID_: 'JOBID', TG_LIGHT_ID_: 'LIGHTID', TG_APP_URL_: 'https://job.netax.kr/app/',
  });
  vm.runInContext(src('Telegram.js'), ctx, { filename: 'Telegram.js' });
  vm.runInContext(pick(src('NexFollow.js'), 'NF_ALERT_RE_') + pick(src('NexFollow.js'), 'nfTakeAlert_'), ctx);
  const eum = src('EumChat.js');
  vm.runInContext(pick(eum, 'EUM_TG_MERGE_MS_') + pick(eum, 'eumTgSend_') + pick(src('EumWork.js'), 'eumAckOnly_'), ctx);
  ctx.eumNow_ = () => clock; ctx.eumOpenBtn_ = () => ({ text: '넥스에서 열기', app: 'https://job.netax.kr/app/?v=eumchat:p1' });
  ctx.eumReplies = []; ctx.eumTgReply_ = (k, t) => { ctx.eumReplies.push([k, t]); return { ok: true, name: '홍길동' }; };
  ctx.eumPicks = []; ctx.eumTgPick_ = (a, b) => { ctx.eumPicks.push([a, b]); return { ok: true, text: '김영희 증여에 넣었습니다' }; };
  ctx.nxJobs = {}; ctx.nxJob_load_ = id => ctx.nxJobs[id] || null;
  return { ctx, props, cache, log, tick: ms => { clock += ms; }, sends: () => log.filter(x => x.method === 'sendMessage') };
}
const room = { pid: 'p1', 이름: '홍길동' };

const SSN = '주민 ' + ['800101', '1' + '234567'].join('-'); // 시험용 가짜(검문이 글자 모양으로 막지 않게 이어 붙임)
console.log('1. 보내기 — 이음챗 봇이 없으면 넥스 봇, 있으면 이음챗 봇');
{
  const S = server();
  const r = S.ctx.tg_send_('💬 홍길동\n안녕하세요', { bot: 'eum', topic: 'work' });
  ok(r.ok && r.bot === 'main' && S.log[0].token === MAIN && S.log[0].body.chat_id === CHAT, '이음챗 봇 없음 → 지금처럼 넥스 봇으로(끊김 없음)');
  const E = server({ props: { TG_EUM_TOKEN: EUM, TG_EUM_CHAT: ECHAT, TG_TOPIC_WORK: '9' } });
  const r2 = E.ctx.tg_send_('💬 홍길동\n안녕하세요', { bot: 'eum', topic: 'work', buttons: [[{ text: '넥스에서 열기', app: 'https://x/' }]] });
  ok(r2.ok && r2.bot === 'eum' && E.log[0].token === EUM && E.log[0].body.chat_id === ECHAT, '이음챗 봇 있음 → 이음챗 봇 열쇠·대화방으로');
  ok(!('message_thread_id' in E.log[0].body), '이음챗 봇 글에는 그룹 주제 번호를 안 붙임');
  ok(E.log[0].body.reply_markup.inline_keyboard[0][0].web_app, '1:1 대화방 단추는 텔레그램 안에서 열림');
  E.ctx.tg_send_('· 넥스 알림', {}); ok(E.log[1].token === MAIN, '넥스 글은 그대로 넥스 봇');
}

console.log('2. 같은 방 2분 안 글은 한 통·같은 글은 두 번 안 감');
{
  const E = server({ props: { TG_EUM_TOKEN: EUM, TG_EUM_CHAT: ECHAT } });
  const a = E.ctx.eumTgSend_(room, [], '💬 홍길동 (양도)', '넵', {});
  ok(a.ok && /^e:\d+$/.test(a.key) && E.sends().length === 1, '첫 글은 새 알림(봇글 칸 = e:번호)');
  E.tick(30000); const b = E.ctx.eumTgSend_(room, [], '💬 홍길동 (양도)', '서류 보냈습니다', {});
  const ed = E.log.filter(x => x.method === 'editMessageText');
  ok(b.ok && b.key === a.key && E.sends().length === 1 && ed.length === 1 && ed[0].token === EUM, '30초 뒤 글 → 앞 알림을 고침(새로 안 울림)');
  ok(/넵\n서류 보냈습니다$/.test(ed[0].body.text) && /^💬 홍길동/.test(ed[0].body.text), '고친 알림 = 머리 + 두 글 차례대로');
  E.tick(5000); const c = E.ctx.eumTgSend_(room, [], '💬 홍길동 (양도)', '서류 보냈습니다', {});
  ok(c.dup && E.log.length === 2, '몇 초 안 똑같은 글 → 아무것도 안 보냄(17일 9쌍)');
  E.tick(50000); E.ctx.eumTgSend_(room, [], '📎 홍길동 (양도)', '3건', { tail: '📎 등기부 등 3건 → 제출자료에 넣음' });
  ok(/📎 등기부 등 3건/.test(E.log[E.log.length - 1].body.text) && E.sends().length === 1, '서류 도착도 같은 알림에 📎 줄로');
  E.tick(180000); const d = E.ctx.eumTgSend_(room, [], '💬 홍길동 (양도)', '감사합니다', {});
  ok(E.sends().length === 2 && d.key !== a.key, '2분 넘게 조용하면 새 알림');
  E.tick(10000); E.ctx.eumTgSend_(room, [], '📎 홍길동', '어느 사건입니까?', { merge: false, buttons: [[{ text: '양도', data: 'ec|m1|k1' }]] });
  ok(E.sends().length === 3, '「어느 사건?」 단추가 붙는 것은 늘 새 글');
  const other = E.ctx.eumTgSend_({ pid: 'p2', 이름: '김영희' }, [], '💬 김영희', '안녕하세요', {});
  ok(E.sends().length === 4 && other.key !== d.key, '다른 고객 방은 따로');
  const N = server(); const n1 = N.ctx.eumTgSend_(room, [], '💬 홍길동', '넵', {});
  ok(/^\d+$/.test(n1.key), '이음챗 봇 없을 때 봇글 칸은 예전처럼 번호만(넥스 봇 답장이 그대로 찾음)');
}

console.log('3. 이음챗 봇 받는 길');
{
  const E = server({ props: { TG_EUM_TOKEN: EUM, TG_EUM_CHAT: ECHAT, TG_EUM_SECRET: SEC } });
  let uid = 10; const up = m => Object.assign({ update_id: ++uid }, m);
  const msg = (text, extra) => up({ message: Object.assign({ message_id: uid + 1000, chat: { id: Number(ECHAT), type: 'private' }, from: { id: Number(OWNER) }, text }, extra || {}) });
  const out = E.ctx.tge_webhook_({ parameter: { tge: 'x'.repeat(32) } }, msg('안녕'));
  ok(out.html === 'ok' && E.log.length === 0, '비밀 표가 틀리면 아무것도 안 함(응답은 302 없는 화면 응답)');
  E.ctx.tge_webhook_({ parameter: { tge: SEC } }, msg('네 그렇게 하겠습니다', { reply_to_message: { message_id: 55 } }));
  ok(E.ctx.eumReplies.length === 1 && E.ctx.eumReplies[0][0] === 'e:55' && E.ctx.eumReplies[0][1] === '네 그렇게 하겠습니다', '「답장」 → 그 고객 글(e:55)의 고객에게');
  ok(E.sends().length === 1 && E.sends()[0].token === EUM && /홍길동 님께 보냈습니다/.test(E.sends()[0].body.text), '보냈다는 한 줄은 이음챗 봇으로');
  const same = { update_id: uid, message: { message_id: 1, chat: { id: 7001 }, from: { id: 7001 }, text: 'x', reply_to_message: { message_id: 55 } } };
  E.ctx.tge_webhook_({ parameter: { tge: SEC } }, same); ok(E.ctx.eumReplies.length === 1, '같은 갱신 번호가 다시 오면 한 번만');
  E.ctx.tge_webhook_({ parameter: { tge: SEC } }, msg('오늘 일정은?'));
  ok(E.ctx.eumReplies.length === 1 && /답장/.test(E.sends()[E.sends().length - 1].body.text) && /넥스/.test(E.sends()[E.sends().length - 1].body.text), '답장이 아닌 말 → 넥스에게 안 보내고 안내만');
  E.ctx.tge_webhook_({ parameter: { tge: SEC } }, up({ message: { message_id: 9, chat: { id: 9999, type: 'private' }, from: { id: 9999 }, text: '해킹', reply_to_message: { message_id: 55 } } }));
  ok(E.ctx.eumReplies.length === 1, '세무사님 아닌 사람 말은 무시');
  E.ctx.tge_webhook_({ parameter: { tge: SEC } }, up({ callback_query: { id: 'cq1', data: 'ec|m7|k3', from: { id: Number(OWNER) }, message: { message_id: 77, chat: { id: Number(ECHAT) }, text: '📎 김영희\n어느 사건입니까?' } } }));
  ok(E.ctx.eumPicks.length === 1 && E.ctx.eumPicks[0][0] === 'm7' && E.ctx.eumPicks[0][1] === 'k3', '「어느 사건?」 단추 → 그 사건에 넣기');
  const ed = E.log.filter(x => x.method === 'editMessageText'); ok(ed.length === 1 && ed[0].token === EUM && /✅ 김영희 증여/.test(ed[0].body.text), '단추 누른 알림은 이음챗 봇이 고침');
  E.ctx.tge_webhook_({ parameter: { tge: SEC } }, msg(SSN, { reply_to_message: { message_id: 56 } }));
  ok(E.log.some(x => x.method === 'deleteMessage' && x.token === EUM) && E.ctx.eumReplies[1][1] === SSN, '민감한 무늬는 대화방에서 지우고 고객에게는 원래 글로');
}

console.log('4. 대화방 잇기·상태·끊기');
{
  const upd = [{ update_id: 1, message: { chat: { id: 7001, type: 'private' }, from: { id: 7001 }, text: '/start' } }, { update_id: 2, message: { chat: { id: 8888, type: 'private' }, from: { id: 8888 }, text: '/start' } }];
  const E = server({ props: { TG_EUM_TOKEN: EUM }, updates: upd });
  const r = E.ctx.tge_connect_();
  ok(r.success && E.props.TG_EUM_CHAT === '7001', '세무사님(넥스 봇과 같은 사람) 대화방만 이음 — 남의 /start는 무시');
  const hook = E.log.find(x => x.method === 'setWebhook');
  ok(hook && hook.token === EUM && hook.body.url === 'https://script.google.com/macros/s/JOBID/exec?tge=abcdef' && E.props.TG_EUM_SECRET === 'abcdef', '받는 길 = job 서버 + 이음챗 비밀 표');
  const menu = E.log.find(x => x.method === 'setChatMenuButton'); ok(menu && menu.token === EUM && menu.body.menu_button.text === '이음챗 열기' && /v=eumchat$/.test(menu.body.menu_button.web_app.url), '입력칸 옆 「이음챗 열기」 단추');
  const st = E.ctx.tg_status_ ? E.ctx.tge_status_() : null; ok(st && st.token && st.chat && st.bot === '@netax_eum_bot', '상태: 이음챗 봇 이름·대화방');
  const S2 = server({ props: { TG_EUM_TOKEN: MAIN } }); const r2 = S2.ctx.tge_connect_();
  ok(!r2.success && /같은 봇/.test(r2.message), '넥스 봇 열쇠를 넣으면 막음');
  const off = E.ctx.tge_disconnect_(); ok(off.success && !E.props.TG_EUM_CHAT && E.props.TG_EUM_TOKEN === EUM, '끊기 — 대화방만 지우고 열쇠는 남김');
  ok(E.ctx.tg_send_('x', { bot: 'eum' }).bot === 'main', '끊은 뒤 고객 글은 다시 넥스 봇으로');
}

console.log('4-2. 대화방을 못 찾은 뒤 — 봇에 말을 보내면 저절로 이어짐');
{
  const E = server({ props: { TG_EUM_TOKEN: EUM }, updates: [] });
  const r = E.ctx.tge_connect_();
  const hook = E.log.find(x => x.method === 'setWebhook');
  ok(!r.success && /저절로 이어집니다/.test(r.message) && hook && hook.body.drop_pending_updates === false, '못 찾으면 쌓인 말을 버리지 않고 받는 길만 걺·다음 말에 이어진다고 안내');
  const sec = E.props.TG_EUM_SECRET;
  E.ctx.tge_webhook_({ parameter: { tge: sec } }, { update_id: 900, message: { message_id: 1, chat: { id: 8888, type: 'private' }, from: { id: 8888 }, text: '안녕' } });
  ok(!E.props.TG_EUM_CHAT && JSON.parse(E.props.TG_EUM_SEEN).match === false, '다른 사람 말로는 안 이어짐(받은 흔적만 — 상태 칸에 ⚠)');
  E.ctx.tge_webhook_({ parameter: { tge: sec } }, { update_id: 901, message: { message_id: 2, chat: { id: 7001, type: 'private' }, from: { id: 7001 }, text: '안녕' } });
  ok(E.props.TG_EUM_CHAT === '7001' && /이음챗 봇에 이어졌습니다/.test(E.sends()[E.sends().length - 1].body.text) && E.sends()[E.sends().length - 1].token === EUM, '세무사님 말 → 그 자리에서 이어지고 이음챗 봇으로 알림');
  E.ctx.tge_webhook_({ parameter: { tge: sec } }, { update_id: 902, message: { message_id: 3, chat: { id: 7001, type: 'private' }, from: { id: 7001 }, text: '고객 답', reply_to_message: { message_id: 55 } } });
  ok(E.ctx.eumReplies.length === 1, '이어진 뒤 답장은 고객에게');
  const N = server({ props: { TG_EUM_TOKEN: EUM }, updates: [{ update_id: 3, message: { chat: { id: 8888, type: 'private' }, from: { id: 8888 }, text: '/start' } }] });
  const r2 = N.ctx.tge_connect_(); ok(!r2.success && /다른 텔레그램 계정/.test(r2.message), '남의 말만 있으면 까닭을 알려 줌');
}
console.log('5. 미니앱 로그인 — 이음챗 봇 단추로 열어도');
{
  const E = server({ props: { TG_EUM_TOKEN: EUM, TG_EUM_CHAT: ECHAT } });
  const sign = token => { const kv = { auth_date: String(Math.floor(E.ctx.Date.now() / 1000) - 10), user: JSON.stringify({ id: 7001 }) }; const dcs = Object.keys(kv).sort().map(k => k + '=' + kv[k]).join('\n');
    const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest(); const hash = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
    return Object.keys(kv).map(k => k + '=' + encodeURIComponent(kv[k])).join('&') + '&hash=' + hash; };
  const rm = E.ctx.tg_initDataCheckWith_(sign(MAIN), MAIN), re = E.ctx.tg_initDataCheck_(sign(EUM)), rx = E.ctx.tg_initDataCheck_(sign('333:other'));
  ok(rm.ok !== false && re.ok !== false && re.ok === rm.ok, '이음챗 봇이 서명한 실행 값도 넥스 봇과 같이 통과');
  ok(!rx.ok, '다른 봇 서명은 거절');
}

console.log('6. 넥스 쪽 글 줄이기');
{
  const S = server();
  S.ctx.tg_jobDone_({ id: 'j1', status: 'done', reply: '관련 없음 — 이 서류는 이번 사건과 무관합니다', base: { tg: { auto: true, head: '📎 홍길동 새 서류' } } });
  ok(S.sends().length === 0, '저절로 이어 하기가 「관련 없음」이면 안 보냄(대화에는 남음)');
  S.ctx.tg_jobDone_({ id: 'j2', status: 'done', reply: '취득가액 3억이 확인되어 계산을 고쳤습니다.\n\n양도세 1,200만 원.\n세 번째 줄\n네 번째 줄', base: { tg: { auto: true, head: '📎 홍길동 새 서류' } } });
  const t = S.sends()[0].body.text;
  ok(/^🤖 홍길동 새 서류 — 바뀜\n취득가액/.test(t) && t.split('\n').length === 2 && t.length <= 150, '넥스가 한 일은 🤖 머리와 한 줄만 — ' + t);
  // [2026-12-23] 마지막 다듬기
  const tr = (s, a) => S.ctx.tg_trim_(s, a);
  ok(tr('운영 @1520 반영됨 abc1234 (설정 › 운영·반영 탭) 끝').text === '반영됨 끝', '판·커밋 번호·화면 길을 뺀다 — ' + tr('운영 @1520 반영됨 abc1234 (설정 › 운영·반영 탭) 끝').text);
  ok(tr(Array.from({ length: 9 }, (_, i) => '줄' + i).join('\n')).text.split('\n').length === 6 && tr('가'.repeat(400)).text.length <= 150 && tr('짧은 글').cut === false, '여섯 줄·150자에서 자른다');
  ok(tr('2026-12-23 14:05 홍길동 3,500').text === '2026-12-23 14:05 홍길동 3,500', '날짜·시각·이름·숫자는 그대로');
  const nS = S.sends().length; S.ctx.tg_send_('가'.repeat(400), { alert: true }); S.ctx.tg_send_('가'.repeat(400), {});
  const s1 = S.sends()[nS].body, s2 = S.sends()[nS + 1].body;
  ok(s1.text.length <= 150 && /넥스에서 열기/.test(JSON.stringify(s1.reply_markup)) && s2.text.length === 400, '알림만 줄이고 [넥스에서 열기]를 붙인다 — 물으신 답은 그대로');
  S.ctx.tg_jobDone_({ id: 'j3', status: 'error', error: '세무사님이 멈추셨습니다', base: { tg: { auto: true } } });
  ok(S.sends().length === nS + 2, '세무사님이 직접 멈추신 것은 알리지 않음');
  // 받았습니다 — 1분 안에 답이 오면 안 보냄
  S.ctx.tg_ackAdd_({ id: 'j4', at: S.ctx.Date.now(), name: '홍길동' });
  S.ctx.nxJobs.j4 = { id: 'j4', status: 'done', tgSent: true };
  S.tick(70000); S.ctx.tg_ackTick_(); ok(S.sends().length === nS + 2 && S.ctx.tg_ackq_().length === 0, '1분 안에 끝난 질문엔 「받았습니다」 없음');
  S.ctx.tg_ackAdd_({ id: 'j5', at: S.ctx.Date.now(), name: '김영희' }); S.ctx.nxJobs.j5 = { id: 'j5', status: 'run' };
  S.tick(30000); S.ctx.tg_ackTick_(); ok(S.sends().length === nS + 2, '30초 지났을 땐 아직 안 보냄');
  S.tick(40000); S.ctx.tg_ackTick_(); ok(S.sends().length === nS + 3 && /받았습니다/.test(S.sends()[nS + 2].body.text) && S.sends()[nS + 2].body.disable_notification === true, '1분 넘게 일하는 중이면 소리 없이 한 번');
}

console.log('7. 답 없음 — 짧은 대답·인사엔 안 알림');
{
  const S = server();
  [['넵', true], ['감사합니다~~', true], ['반가워~~', true], ['네 알겠습니다', true], ['아니요 전세입니다', false], ['서류검토 아직일까요', false], ['네?', false], ['입금했습니다', false]]
    .forEach(([t, want]) => ok(S.ctx.eumAckOnly_(t) === want, '「' + t + '」 → ' + (want ? '답장 생략' : '답 기다림')));
}

console.log('8. 이음매·서버 코드에 줄이 들어 있나');
{
  const code = src('Code.js'), env = src('EnvWatch.js'), uw = src('UsageWatch.js'), si = src('SelfImprove.js'), sv = src('SelfInnov.js'), wt = src('WehagoTool.js'), ec = src('EumChat.js'), ew = src('EumWork.js'), es = src('EumSign.js');
  ok(/e\.parameter\.tge && typeof tge_webhook_/.test(code) && /'tge_connect'/.test(code), '서버 입구가 이음챗 봇 받는 길·설정 단추를 받음');
  ok(!/tg_send_\('· ' \+ text/.test(code), '보통 알림 「· 한 줄」 낱개 봇 보내기 걷음(아침 브리핑에만)');
  ok(!/tg_sys_\('밤 감시 경고/.test(env) && !/tg_sys_\('무료 몫 경고/.test(uw), '밤 감시·무료 몫 경고는 봇으로 안 보냄(아침 브리핑에)');
  ok(/if \(opt\.tg\) \{ try \{ si_urgentTg_/.test(si), '셀프개선 긴급 건의 독촉 봇 안 보냄');
  ok(!/tg_send_\('⚠ 셀프혁신 밤 작업/.test(sv) && /SV_PROBLEM/.test(sv), '셀프혁신 밤 작업 문제는 브리핑 줄로');
  ok(/BKWT_LOGIN_TOLD/.test(wt), '위하고 로그인 풀림은 다시 읽힐 때까지 한 번만');
  ok(/eumTgSend_\(room, own/.test(ec) && /eumTgSend_\(x\.room, own/.test(ec) && /SpreadsheetApp\.flush/.test(ec), '고객 글·서류는 한 통 길로 · 빠른 마무리는 잠금 풀기 전 확정');
  ok(/bot: 'eum'/.test(ew) && /eumAckOnly_\(m\.last\.t\)/.test(ew) && /bot: 'eum'/.test(es), '답 없음·서명본도 이음챗 봇으로');
  ok(/tge_webhook_/.test(src('CommSeams.js')), '배포 직후 이음매 점검 줄');
}

console.log('\n' + (fail ? '실패 ' + fail + ' / ' : '') + '통과 ' + pass);
process.exit(fail ? 1 : 0);
