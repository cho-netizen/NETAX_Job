// [2026-12-08 밤] 커넥터 직통 — 커넥터 쪽(C:\NX-extension\wehago-bg.js)과 서버 쪽(gs-backend/WehagoTool.js)을 맞물려 돌려 보는 흉내 시험. node tools/wehago-conn-check.js
//  세무사님 「커넥터가 넥스화면을 거치지 않도록 하라」 — 넥스 화면 없이: 서버에 걸린 일감 → 커넥터가 30초 알람으로 직접 받아 감 → 위하고 탭(가짜)에서 함 → 답을 직접 돌려줌.
//  진짜 wehago-bg.js를 가짜 크롬(api)·가짜 fetch 위에서 돌린다. 가짜 fetch는 진짜 WehagoTool.js의 bkwt_conn_을 부른다. 바깥 호출 없음.
//  커넥터 폴더가 이 PC에 없으면(다른 PC·클라우드) 건너뛴다.
const fs = require('fs'), path = require('path'), vm = require('vm');
const EXT = process.env.NX_EXT_DIR || 'C:/NX-extension';
const G = path.join(__dirname, '..', 'gs-backend');
if (!fs.existsSync(path.join(EXT, 'wehago-bg.js'))) { console.log('커넥터 폴더 없음 — 건너뜀(' + EXT + ')'); process.exit(0); }
let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; } else { fail++; console.log('✗', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); } }

// ---- 서버 흉내(진짜 WehagoTool.js) ----
const cache = {}, props = {}, log = [];
const sctx = {
  Date, JSON, Math, String, Number, Object, Array, parseInt, console,
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  Utilities: { formatDate: (d, tz, fmt) => (fmt === 'H' ? '2' : '2026-12-08 23:00'), getUuid: () => require('crypto').randomUUID(), sleep: () => {}, DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => Array.from(require('crypto').createHash('sha256').update(String(t), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)) },
  BK_KEYS_: ['id', 'name', 'ceo', 'bno', 'wehagoPending'], bk_str_: (v, n) => String(v == null ? '' : v).trim().slice(0, n || 300), bk_safe_: v => v, bk_bno_: v => String(v || ''),
  bk_book_: () => ({ ss: {}, sh: { getRange: () => ({ setValue: () => {} }) } }), bk_rows_: () => [], bk_tab_: () => ({ appendRow: r => { log.push(r); } })
};
vm.createContext(sctx); vm.runInContext(fs.readFileSync(path.join(G, 'WehagoTool.js'), 'utf8'), sctx);

// ---- 크롬 흉내 ----
const store = { local: {}, session: {} }, alarms = {}, alarmListeners = [], fetched = [], execs = [], readArgs = [];
const area = (o) => ({ get: async k => (k in o ? { [k]: o[k] } : {}), set: async v => { Object.assign(o, JSON.parse(JSON.stringify(v))); }, remove: async k => { delete o[k]; } });
const tabs = {}; let tabSeq = 10;
const api = {
  storage: { local: area(store.local), session: area(store.session) },
  alarms: { create: (n, o) => { alarms[n] = o; }, get: async n => alarms[n] || undefined, clear: async n => { delete alarms[n]; }, onAlarm: { addListener: f => alarmListeners.push(f) } },
  runtime: { getManifest: () => JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8')) },
  tabs: { get: async id => { if (!tabs[id]) throw new Error('no tab'); return tabs[id]; }, create: async o => { const t = { id: ++tabSeq, url: o.url, status: 'complete', windowId: 1 }; tabs[t.id] = t; return t; }, update: async (id, o) => { if (o.url) tabs[id].url = o.url; return tabs[id]; } },
  windows: { update: async () => {} },
  scripting: { executeScript: async (o) => { // 위하고 쪽 화면 코드 대신 정해 둔 답
    if (o.files) return [{ result: null }];
    const name = o.args[0]; execs.push(name);
    if (name === 'clientsOrLogin') return [{ result: { rows: [{ name: '가나상사', bno: '123-45-67890', bank: '28', bill: '0', card: '3', cash: '0' }] } }];
    if (name === 'openClient') return [{ result: { url: 'https://smarta.wehago.com/#/smarta/account?wehagoT&cNum=1', name: o.args[1][0] } }];
    if (name === 'dashboard') return [{ result: { status: ['D-1[12.10]', '원천세 정기 신고', '완료수임처', '0/7'], todo: [{ title: '원천세 신고', tax: true, date: '2026.12.10' }] } }];
    if (name === 'read') readArgs.push(o.args[1]);
    if (name === 'read' && readArgs.length > 1) return [{ result: { title: '통장', url: tabs[o.target.tabId].url, text: '화면 글 ' + 'x'.repeat(100), tables: [], buttons: [], dialogs: [], grids: [{ cols: ['적요', '잔액'], total: 2, rows: [['이자', '1,000'], ['이체', '500']] }] } }];
    if (name === 'read') return [{ result: { title: '통장', url: tabs[o.target.tabId].url, text: '미처리 28건 ' + 'x'.repeat(100), tables: [], buttons: [], dialogs: [] } }];
    return [{ result: { error: '흉내에 없는 동작 ' + name } }];
  } }
};
const fetchFake = async (url, opt) => {
  const body = JSON.parse(opt.body); fetched.push({ url, action: body.action, op: body.op });
  const r = body.action === 'bkwt_conn' ? sctx.bkwt_conn_(body) : { error: '인증 실패' };
  return { text: async () => JSON.stringify(r) };
};
const cctx = { api, fetch: fetchFake, console, URL, Promise, JSON, Date, String, Object, Array, Math, setTimeout: (f, ms) => setTimeout(f, ms >= 60000 ? 4000 : Math.min(ms, 5)), clearTimeout };
vm.createContext(cctx);
vm.runInContext(fs.readFileSync(path.join(EXT, 'wehago-bg.js'), 'utf8') + '\n;globalThis.__t = { handleNxWh_, whPoll_, whDirectKey_ };', cctx, { filename: 'wehago-bg.js' });
const T = cctx.__t;
const viaPort = (msg) => new Promise(res => T.handleNxWh_(Object.assign({ requestId: 'p' + Math.random() }, msg), { postMessage: res }));
const tick = () => new Promise(r => setTimeout(r, 30));
const fireAlarm = async () => { alarmListeners.forEach(f => f({ name: 'nx-wh-poll' })); for (let i = 0; i < 40; i++) await tick(); };

(async () => {
  const man = api.runtime.getManifest();
  ok(man.permissions.includes('alarms') && man.host_permissions.includes('https://script.google.com/*') && man.host_permissions.includes('https://script.googleusercontent.com/*'), '커넥터 권한: 알람·넥스 서버 주소');
  ok(/^1\.(7|[89]|\d\d)\./.test(man.version), '커넥터 판 1.7.0 이상', man.version);
  // 열쇠 없을 때: 알람이 울려도 서버에 묻지 않음
  let p = await viaPort({ op: 'ping' }); ok(p.ok && p.direct === false, '열쇠 없으면 direct:false', p);
  await fireAlarm(); ok(fetched.length === 0, '열쇠 없으면 서버에 묻지 않음', fetched);
  // 넥스 화면이 한 번 심어 줌
  p = await viaPort({ op: 'setkey', key: '이상한열쇠' }); ok(p.ok === false, '모양이 다른 열쇠는 안 받음');
  const key = sctx.bkwt_key_({}).key;
  p = await viaPort({ op: 'setkey', key }); ok(p.ok && alarms['nx-wh-poll'] && alarms['nx-wh-poll'].periodInMinutes === 0.5, '열쇠를 받으면 30초 알람을 검', [p, alarms]);
  p = await viaPort({ op: 'ping' }); ok(p.direct === true, '열쇠 뒤 direct:true');
  // 일감 없음 → 한 번 묻고 끝
  await fireAlarm(); ok(fetched.length === 1 && fetched[0].op === 'poll' && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(fetched[0].url), '일감 없으면 한 번 묻고 끝(넥스 서버 주소로만)', fetched);
  // 넥스가 건 일감(수임처 읽기) → 커넥터가 직접 받아 하고 직접 돌려줌 — 넥스 화면 없음
  cache.bkwt_q = JSON.stringify({ id: 'whjob1', op: 'clients', max: 3000 }); fetched.length = 0;
  await fireAlarm();
  const res = cache.bkwt_r_whjob1 ? JSON.parse(cache.bkwt_r_whjob1) : null;
  ok(res && res.ok && res.rows && res.rows[0].name === '가나상사' && res.rows[0].bank === '28', '수임처 읽기 답이 서버에 돌아옴', res);
  ok(!cache.bkwt_q, '끝난 일감은 서버에서 걷힘');
  ok(fetched.filter(x => x.op === 'done').length === 1 && fetched.filter(x => x.op === 'poll').length >= 2, '받기 → 하기 → 돌려주기 → 이어지는 일감 더 묻기', fetched.map(x => x.op));
  ok(Object.values(tabs).every(t => /^https:\/\/(www\.)?wehago\.com\//.test(t.url)), '연 탭은 위하고 주소뿐', Object.values(tabs).map(t => t.url));
  // 서버가 읽기 아닌 동작을 내려도 커넥터는 하지 않음
  cache.bkwt_q = JSON.stringify({ id: 'whbad', op: 'setkey', key: 'whk_' + '0'.repeat(64) }); execs.length = 0;
  await fireAlarm();
  const bad = cache.bkwt_r_whbad ? JSON.parse(cache.bkwt_r_whbad) : null;
  ok(bad && bad.ok === false && /받지 않는 동작/.test(bad.error) && execs.length === 0 && (await T.whDirectKey_()) === key, '서버가 시켜도 읽기 다섯 말고는 안 함(열쇠 바꾸기 포함)', bad);
  // [1.8.0] 표 속 줄 — 서버가 정한 줄 수(rows)가 위하고 화면 코드까지 가고, 읽은 표(grids)가 서버로 돌아옴
  cache.bkwt_q = JSON.stringify({ id: 'whgrid', op: 'open', name: '가나상사', part: '회계', max: 2000, rows: 77 }); readArgs.length = 0; readArgs.push(null);
  await fireAlarm();
  const gr = cache.bkwt_r_whgrid ? JSON.parse(cache.bkwt_r_whgrid) : null;
  ok(readArgs[1] && readArgs[1][0] === 2000 && readArgs[1][1] === 77, '줄 수 77이 화면 코드까지 감', readArgs[1]);
  ok(gr && gr.ok && gr.read && gr.read.grids && gr.read.grids[0].rows.length === 2 && gr.read.grids[0].cols[0] === '적요', '읽은 표 줄이 서버로 돌아옴', gr);
  ok(Object.values(tabs).every(t => /^https:\/\/([a-z]+\.)?wehago\.com\//.test(t.url)), '연 탭은 여전히 위하고 주소뿐', Object.values(tabs).map(t => t.url));
  // [1.9.0] 탭·조건이 화면 코드까지 가고, 대시보드는 서버 「위하고 대시보드」로 돌아옴
  cache.bkwt_q = JSON.stringify({ id: 'whtab', op: 'read', max: 1500, rows: 30, tab: '부서별', conds: { 금액: '차변' } }); readArgs.length = 0; readArgs.push(null);
  await fireAlarm();
  ok(readArgs[1] && readArgs[1][2] && readArgs[1][2].tab === '부서별' && readArgs[1][2].conds.금액 === '차변' && (readArgs.length < 3 || !readArgs[2][2].tab), '탭·조건은 첫 읽기에만 감', readArgs.slice(1));
  cache.bkwt_q = JSON.stringify({ id: 'whdash1', op: 'dash' }); await fireAlarm();
  const ds = cache.bkwt_r_whdash1 ? JSON.parse(cache.bkwt_r_whdash1) : null;
  ok(ds && ds.ok && ds.dash && ds.dash.status.length === 4 && ds.dash.todo[0].title === '원천세 신고', '대시보드 읽기가 서버로 돌아옴', ds);
  // 열쇠가 서버에서 지워지면 커넥터도 스스로 지우고 알람을 끔
  sctx.bkwt_key_({ off: 1 }); await fireAlarm();
  ok((await T.whDirectKey_()) === '' && !alarms['nx-wh-poll'], '서버가 열쇠를 모르면 커넥터가 열쇠·알람을 스스로 걷음');
  console.log(fail ? '실패 ' + fail + ' / 통과 ' + pass : '커넥터 직통 맞물림 시험 ' + pass + ' 통과');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
