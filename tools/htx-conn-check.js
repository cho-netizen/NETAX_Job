// [2026-12-11] NX 커넥터 1.10.0 hometax-bg.js 흉내 시험 — 크롬 확장 API·세무관청 서버를 가짜로.
// 실행: node tools/htx-conn-check.js [커넥터 폴더, 기본 C:/NX-extension]
const fs = require('fs'), path = require('path'), vm = require('vm');
const DIR = process.argv[2] || 'C:/NX-extension';
if (!require('fs').existsSync(require('path').join(DIR, 'hometax-bg.js'))) { console.log('건너뜀 — ' + DIR + '에 홈택스 손이 든 커넥터(1.10.0 이상)가 없음'); process.exit(0); }
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const src = fs.readFileSync(path.join(DIR, 'hometax-bg.js'), 'utf8').replace("const HT_GOV = '';", "const HT_GOV = 'https://gov/exec';");

function mk(tabs, pageImpl, server) {
  const calls = { exec: [], post: [] };
  const api = {
    runtime: { getManifest: () => ({ version: '1.10.0' }) },
    tabs: { query: async () => tabs },
    scripting: { executeScript: async (o) => { calls.exec.push(o); if (o.files || (o.func && o.args && o.args.length === 1 && typeof o.args[0] === 'string' && /^1\./.test(o.args[0]))) return [{}]; const [name, a] = o.args; return [{ result: await pageImpl(o.target.tabId, name, a) }]; } },
    alarms: null, storage: { local: { get: async () => ({}) } }
  };
  const ctx = { api, console, setTimeout, clearTimeout, Promise, JSON, Date, Math, String, Number, Array, Object, RegExp, Error,
    fetch: async (u, o) => { const b = JSON.parse(o.body); calls.post.push(b); return { text: async () => JSON.stringify(server(b)) }; },
    whDirectKey_: async () => 'whk_' + 'a'.repeat(64) };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, calls };
}
const run = (env, msg) => new Promise((res) => env.ctx.handleNxHt_(msg, res));

(async () => {
  // 1) 홈택스 탭 없음
  let e = mk([], async () => null, () => ({}));
  let r = await run(e, { op: 'status' }); ok(r.need === 'login' && /탭이 없/.test(r.error), '탭 없으면 로그인 필요');
  // 2) 로그인 풀린 탭
  e = mk([{ id: 1, url: 'https://hometax.go.kr/websquare/x', lastAccessed: 1 }], async (id, name) => (name === 'status' ? { login: false } : null), () => ({}));
  r = await run(e, { op: 'open', menu: '0612040000' }); ok(r.need === 'login', '로그인 풀리면 누르지 않고 알림');
  // 3) 로그인된 탭이 둘 — 로그인된 쪽을 씀
  const seen = [];
  e = mk([{ id: 1, url: 'https://hometax.go.kr/a', lastAccessed: 9 }, { id: 2, url: 'https://hometax.go.kr/b', lastAccessed: 5 }],
    async (id, name, a) => { seen.push(id + ':' + name); if (name === 'status') return { login: id === 2 }; if (name === 'open') return { title: '조회', grids: [], alerts: [], login: false, args: a }; if (name === 'press') return { pressed: a[0] }; if (name === 'fill') return { note: ['x: 넣음'], login: false }; return {}; }, () => ({}));
  r = await run(e, { op: 'open', menu: 'm0612040000x', cond: { 조회구분: '수임' }, rows: 999 });
  ok(r.ok && seen.indexOf('2:open') >= 0 && seen.indexOf('1:open') < 0, '로그인된 탭(2)에서 열기');
  ok(r.read.args[0] === '0612040000' && r.read.args[3] === 300, '메뉴 번호 숫자만·줄 300까지');
  r = await run(e, { op: 'open' }); ok(!r.ok && /menu/.test(r.error), '메뉴 번호 없으면 거절');
  r = await run(e, { op: 'delete' }); ok(!r.ok && /받지 않는/.test(r.error), '모르는 동작 거절');
  r = await run(e, { op: 'press', menu: '0104010100', button: '발급하기' }); ok(!r.ok && /승인 표/.test(r.error), '승인 표 없이 누르기 거절');
  // 1.12.0 파일 올리기 — C:\ERSDATA·드라이브 고객사건 폴더만, 파일 URL 허용이 꺼져 있으면 알림, 켜져 있으면 디버거로 파일 칸에
  e.ctx.api.extension = { isAllowedFileSchemeAccess: async () => false };
  r = await run(e, { op: 'upload', fields: { files: ['C:\\ERSDATA\\a.enc'] } }); ok(!r.ok && r.need === 'fileaccess', '파일 URL 허용 꺼져 있으면 알림');
  r = await run(e, { op: 'upload', fields: { files: ['C:\\Windows\\x.dll'] } }); ok(!r.ok && /올릴 파일이 없/.test(r.error), '정한 자리 밖 파일은 안 올림');
  const dbg = [];
  e.ctx.api.extension = { isAllowedFileSchemeAccess: async () => true };
  e.ctx.api.debugger = { attach: async () => dbg.push('attach'), detach: async () => dbg.push('detach'), sendCommand: async (t0, m, q) => { dbg.push(m + (q && q.files ? ':' + q.files.join(',') : '')); if (m === 'Runtime.evaluate') return { result: { objectId: 'o1' } }; return {}; } };
  r = await run(e, { op: 'upload', fields: { files: ['C:\\ERSDATA\\a.enc'], near: '변환파일' } });
  ok(r.ok && r.read && r.read.uploaded && r.read.uploaded[0] === 'a.enc' && dbg.indexOf('DOM.setFileInputFiles:C:\\ERSDATA\\a.enc') >= 0 && dbg[dbg.length - 1] === 'detach', '파일 칸에 넣고 디버거 뗌');
  r = await run(e, { op: 'press', menu: '0104010100', button: '발급하기', apOk: { ok: true, ap: { menu: '0104010100', button: '임시저장' } } }); ok(!r.ok, '표와 단추가 다르면 거절');
  r = await run(e, { op: 'press', menu: '0104010100', button: '발급하기', apOk: { ok: true, ap: { menu: '0104010100', button: '발급하기' } } }); ok(r.ok && r.read.pressed === '발급하기', '표와 같으면 한 번 누름');
  r = await run(e, { op: 'fill', menu: '0104010100', fields: { 공급가액: '1000' } }); ok(r.ok && r.read.note[0] === 'x: 넣음', '칸 채우기');
  // 4) 직통 — 일감 받기·답 돌려주기·누르기 전에 표 다시 확인
  let q = [{ id: 'h1', op: 'open', menu: '0612040000' }, { id: 'h2', op: 'press', menu: '0104010100', button: '발급하기', ticket: 'apT' }];
  const done = [];
  e = mk([{ id: 3, url: 'https://hometax.go.kr/c', lastAccessed: 1 }], async (id, name, a) => (name === 'status' ? { login: true } : name === 'press' ? { pressed: a[0] } : { title: 't', login: false }),
    (b) => { if (b.op === 'poll') return { ok: true, job: q.shift() || null }; if (b.op === 'done') { done.push(b); return { ok: true }; } if (b.op === 'apv') return b.ticket === 'apT' ? { ok: true, ap: { menu: '0104010100', button: '발급하기' } } : { ok: false }; return { ok: false }; });
  await e.ctx.htPoll_();
  ok(done.length === 2 && done[0].id === 'h1' && done[0].result.ok, '직통 일감 1 돌려줌');
  ok(done[1].id === 'h2' && done[1].result.ok && done[1].result.read.pressed === '발급하기', '직통 누르기는 표 확인 뒤');
  ok(e.calls.post.some((b) => b.op === 'apv' && b.ticket === 'apT'), '누르기 전에 apv 물음');
  ok(e.calls.post.every((b) => b.ckey === 'whk_' + 'a'.repeat(64) && b.action === 'htx_conn'), '모든 직통 요청에 열쇠·입구');
  // 5) 표가 죽었으면 안 누름
  q = [{ id: 'h3', op: 'press', menu: '0104010100', button: '발급하기', ticket: 'dead' }]; done.length = 0;
  await e.ctx.htPoll_(); ok(done[0] && done[0].result.ok === false, '표가 없으면 누르지 않음');
  // 6) 결제·납부 단추는 page 쪽도 거절(글자 확인)
  const page = fs.readFileSync(path.join(DIR, 'hometax-page.js'), 'utf8');
  ok(/결제\|카드\|계좌이체\|납부하기/.test(page) && /BAD_FIELD = \/주민/.test(page), '읽개 결제 단추·주민번호 칸 막음');
  const man = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
  ok(/^1\.1[0-9]\.\d+$/.test(man.version) && man.host_permissions.indexOf('https://hometax.go.kr/*') >= 0, '판 1.10.0·홈택스 권한');
  ok(/importScripts\('hometax-bg\.js'\)/.test(fs.readFileSync(path.join(DIR, 'background.js'), 'utf8')), 'background가 홈택스 손을 실음');
  console.log('커넥터 홈택스 손 흉내 시험 — 통과 ' + pass + ' · 실패 ' + fail);
  process.exit(fail ? 1 : 0);
})();
