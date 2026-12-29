// [2026-12-02 파이어베이스 무료 몫 지킴이] job 서버 쪽 흉내 시험 — node tools/eumfs-check.js
//  NexTalk.js를 그대로 싣고 속성·바깥 호출·텔레그램을 흉내 낸다: 10분마다만 · 숫자 받아 적기 · 닫힌 날 한 번 알림 · 못 잴 때 ·
//  출입증 서버 쓴 시간이 Cloud Run 지킴이 칸에 더해짐 · 무료 몫 카드 줄
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const SRC = fs.readFileSync(path.join(root, 'gs-backend/NexTalk.js'), 'utf8');

function env(opt) {
  const props = {}, tg = [], calls = [];
  let reply = opt.reply, minute = opt.minute;
  const ctx = {
    JSON, Math, Number, String, Object, Array, RegExp, Date, console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    Utilities: { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600e3), p = n => String(n).padStart(2, '0');
      if (f === 'm') return String(minute); if (f === 'yyyyMM') return k.getUTCFullYear() + p(k.getUTCMonth() + 1); if (f === 'H') return '10';
      return p(k.getUTCMonth() + 1) + '-' + p(k.getUTCDate()) + ' ' + p(k.getUTCHours()) + ':' + p(k.getUTCMinutes()); } },
    UrlFetchApp: { fetch: (url) => { calls.push(url); if (reply instanceof Error) throw reply; return { getResponseCode: () => 200, getContentText: () => JSON.stringify(reply) }; } },
    withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), tg_sys_: t => tg.push(t)
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  return { ctx, props, tg, calls, set: r => { reply = r; }, min: m => { minute = m; } };
}
const good = (o) => Object.assign({ ok: true, day: '2026-12-02', reads: 4900, writes: 300, deletes: 20, pct: 9.8, off: false, changed: false, use: { sec: 1.5, n: 7 } }, o || {});

// 1. 10분마다만 — 3분엔 안 부름, 10분엔 부름
let e = env({ minute: 3, reply: good() });
ok(e.ctx.eumFs_tick_().skip && e.calls.length === 0, '10분이 아니면 안 부름');
e.min(20); let r = e.ctx.eumFs_tick_();
ok(e.calls.length === 1 && /netax-eum-token.*\/fsuse$/.test(e.calls[0]), '출입증 서버 /fsuse 부름 ' + e.calls[0]);
ok(r.reads === 4900 && r.pct === 9.8 && r.off === false && r.at > 0, '숫자 받아 적음 ' + JSON.stringify(r));
ok(JSON.parse(e.props.EUMFS_USE).reads === 4900, '속성에 남김');
// 2. 출입증 서버 쓴 시간 → Cloud Run 지킴이 칸(eum)
const u = e.ctx.nxTalk_useGet_();
ok(u.eum && u.eum.sec === 1.5 && u.eum.n === 7, '출입증 쓴 시간 더함 ' + JSON.stringify(u.eum));
const s = e.ctx.nxTalk_spend_();
ok(s.eumSec === 2 && s.cpuUsd > 0 && Math.abs(s.cpuUsd - 1.5 * 1 * 0.0000336) < 1e-9, '돈으로 셈(1 vCPU) ' + s.cpuUsd);
ok(Math.abs(s.memUsd - 1.5 * 0.25 * 0.0000035) < 1e-12, '메모리 256MiB로 셈 ' + s.memUsd);
ok(/이음챗 출입증 0분/.test(e.ctx.nxTalk_uwItem_().note) || /이음챗 출입증 \d+분/.test(e.ctx.nxTalk_uwItem_().note), 'Cloud Run 카드 줄에 출입증');
// 3. 카드 줄 — 잰 값
let it = e.ctx.eumFs_uwItem_();
ok(it.id === 'firestore' && it.used === 9.8 && it.quota === 100 && it.level === null, '카드 줄 ' + JSON.stringify(it));
ok(/읽기 4,900\/50,000/.test(it.note) && /쓰기 300\/20,000/.test(it.note), '카드 글 ' + it.note);
ok(/40,100번 더/.test(it.more(1)), '더 쓸 수 있는 양 ' + it.more(1));
// 4. 닫힘 — 그날 한 번만 텔레그램, 카드 경고
e.set(good({ reads: 45500, pct: 91, off: true, changed: true }));
e.ctx.eumFs_tick_(true); e.ctx.eumFs_tick_(true);
ok(e.tg.length === 1 && /닫았습니다/.test(e.tg[0]) && /91%/.test(e.tg[0]), '닫힌 날 한 번 알림 ' + e.tg.length);
it = e.ctx.eumFs_uwItem_(); ok(it.level === '경고' && /지금 닫힘/.test(it.note), '카드 경고');
e.set(good({ day: '2026-12-03', reads: 46000, pct: 92, off: true })); e.ctx.eumFs_tick_(true);
ok(e.tg.length === 2, '다음 날 또 닫히면 또 한 번');
// 5. 못 잼(권한 없음) — 앞 숫자 남기고 까닭 붙임
e.set({ ok: false, error: '사용량 기록을 볼 권한 없음(모니터링 보기)', code: 403, use: { sec: 0.2, n: 1 } });
r = e.ctx.eumFs_tick_(true);
ok(r.reads === 46000 && /권한 없음/.test(r.error) && r.errAt >= r.at, '못 재도 앞 숫자 남김 ' + JSON.stringify(r));
it = e.ctx.eumFs_uwItem_(); ok(/마지막으로 못 잼/.test(it.note) && /권한 없음/.test(it.note), '카드에 못 잰 까닭');
// 6. 처음부터 못 잼 — 카드는 「아직 못 잼」
let e2 = env({ minute: 0, reply: { ok: false, error: '사용량 기록을 볼 권한 없음(모니터링 보기)' } });
e2.ctx.eumFs_tick_(); it = e2.ctx.eumFs_uwItem_();
ok(it.used === null && it.level === '모름' && /아직 못 잼/.test(it.note) && /권한 없음/.test(it.note), '처음부터 못 잼 ' + JSON.stringify(it));
// 7. 서버에 닿지 못함(예외)
let e3 = env({ minute: 0, reply: new Error('Address unavailable') });
r = e3.ctx.eumFs_tick_(); ok(/Address unavailable/.test(r.error), '닿지 못함 ' + JSON.stringify(r));
// 8. 받아 적은 값이 없으면 null(옛 고정 줄)
ok(env({ minute: 0, reply: good() }).ctx.eumFs_uwItem_() === null, '값 없으면 옛 줄');
// 9. 1분 틱·이음매 점검 자리
const code = fs.readFileSync(path.join(root, 'gs-backend/Code.js'), 'utf8'), fed = fs.readFileSync(path.join(root, 'gs-backend/Federation.js'), 'utf8') + fs.readFileSync(path.join(root, 'gs-backend/CommSeams.js'), 'utf8') /* 12-17 이음매 점검표는 CommSeams.js로 */, uw = fs.readFileSync(path.join(root, 'gs-backend/UsageWatch.js'), 'utf8');
ok(/eumFs_tick_\(\)/.test(code), '1분 틱이 부름');
ok(/eumFs_tick_\(true\)/.test(fed), '배포 직후 점검 줄');
ok(/eumFs_uwItem_\(\)/.test(uw), '무료 몫 카드가 씀');
console.log(fail ? '실패 ' + fail + ' · 통과 ' + pass : '모두 통과 ' + pass);
process.exit(fail ? 1 : 0);
