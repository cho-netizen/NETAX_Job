// [2026-12-24 서버·속도 점검] 1분 틱 겹침 막기·「바로 돌리기」 예약 다시 걸기·밤엔 셀프혁신 안 부름·무료 몫 카드의 새 줄 시험
//  쓰는 법: node tools/tick-guard-check.js   (고치기 전 판으로: TICK_SRC_DIR=옛 저장소 폴더)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.TICK_SRC_DIR || path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, 'gs-backend', f), 'utf8').replace(/\r/g, '');
let fail = 0; const ok = (c, m, x) => { if (!c) fail++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); };
const pick = (src, name) => { const m = src.match(new RegExp('^function ' + name + '\\([^\\n]*\\}[ \\t]*(//[^\\n]*)?$', 'm')) || src.match(new RegExp('^function ' + name + '\\([\\s\\S]*?^\\}', 'm')); return m ? m[0] : ''; };

let NOW = new Date('2026-12-24T14:00:00+09:00').getTime(), cacheDown = false;
const store = {}, props = {}, runs = [], calls = []; let trigs = [], during = null;
const cache = {
  get: (k) => { if (cacheDown) throw new Error('캐시 못 씀'); const v = store[k]; if (!v) return null; if (v.until <= NOW) { delete store[k]; return null; } return v.v; },
  put: (k, v, ttl) => { if (cacheDown) throw new Error('캐시 못 씀'); store[k] = { v: String(v), until: NOW + (ttl || 600) * 1000 }; },
  remove: (k) => { delete store[k]; }
};
const mkTrig = (fn) => ({ fn, getHandlerFunction: () => fn });
const ctx = {
  console: { log() {}, error() {} }, JSON, Math, Object, Array, String, Number, RegExp, Error, parseInt,
  Date: class extends Date { constructor(...a) { if (!a.length) super(NOW); else super(...a); } static now() { return NOW; } },
  CacheService: { getScriptCache: () => cache },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
  ScriptApp: { getProjectTriggers: () => trigs.slice(), deleteTrigger: (t) => { trigs = trigs.filter((x) => x !== t); },
    newTrigger: (fn) => ({ timeBased: () => ({ after: () => ({ create: () => { trigs.push(mkTrig(fn)); } }) }) }) },
  Utilities: { formatDate: (d, z, f) => { const s = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'H' ? String(Number(s.slice(11, 13))) : s.slice(0, 16); } },
  uwAddRun_: (n) => runs.push(n), bgqDrain_: () => calls.push('앞일'), sv_tick_: () => calls.push('셀프혁신'),
  getDefaultFolder: () => { if (during) { const f = during; during = null; f(); } return null; }
};
vm.createContext(ctx);
const bq = read('BgQueue.js'), code = read('Code.js'), tg = read('Telegram.js');
vm.runInContext(["var CP_PREREAD_SINCE_ = 'cp_preread_since';", pick(bq, 'soonTrigger_'), pick(bq, 'runLease_'), pick(bq, 'bgqKick_'), pick(tg, 'tg_kickSoon_'), pick(code, 'cpPrereadTick')].join('\n'), ctx);
const R = (s) => vm.runInContext(s, ctx);
const tick = () => { calls.length = 0; runs.length = 0; R('cpPrereadTick()'); return { calls: calls.slice(), runs: runs.slice() }; };
const min = 60000;

console.log('— 1분 틱 겹침');
let a = tick(); ok(a.runs.includes('1분 틱') && a.calls.includes('앞일'), '아무도 안 돌면 처음부터 끝까지 돎', a);
ok(!cache.get('cp_preread_run'), '끝나면 제 표시를 지움');
// 앞 틱이 도는 동안 1분·6분 뒤 틱
let in1, in6, held;
during = () => { NOW += 1 * min; in1 = tick(); NOW += 5 * min; in6 = tick(); held = !!cache.get('cp_preread_run'); };
R('cpPrereadTick()');
ok(in1.runs.length === 0 && !in1.calls.length, '앞 틱이 1분째 도는 중이면 이 틱은 아무것도 안 함', in1);
ok(!in6.runs.includes('1분 틱'), '앞 틱이 6분째여도 둘째 틱이 본일을 겹쳐 돌리지 않음', in6);
ok(in6.calls.includes('앞일') && in6.runs.includes('1분 틱(앞일만)'), '그때 급한 앞일만 하고 끝냄', in6);
ok(held, '앞일만 한 틱이 앞 틱의 표시를 지우지 않음');
NOW += min; a = tick(); ok(a.runs.includes('1분 틱'), '앞 틱이 끝나면 다음 틱이 다시 끝까지 돎', a);
// 남의 표시로 바뀐 뒤 끝나면 그대로 둠
during = () => { cache.put('cp_preread_run', JSON.stringify({ t: '남', at: NOW }), 900); };
R('cpPrereadTick()'); ok(!!cache.get('cp_preread_run'), '끝날 때 남이 쥔 표시는 지우지 않음'); cache.remove('cp_preread_run');
// 옛 판이 남긴 숫자 표시 · 죽은 틱
cache.put('cp_preread_run', String(NOW), 300); a = tick(); ok(!a.runs.length, '올리는 순간 옛 판 표시도 알아봄', a);
NOW += 16 * min; a = tick(); ok(a.runs.includes('1분 틱'), '도중에 끊긴 틱의 표시는 저절로 풀림', a);
cacheDown = true; a = tick(); cacheDown = false; ok(a.runs.includes('1분 틱'), '캐시를 못 써도 틱은 돎', a);

console.log('— 겹침 표시 늘리기');
if (typeof ctx.runLease_ === 'function') {
  const L = ctx.runLease_('x', 100); NOW += 90000; L.renew(); NOW += 90000; ok(!!cache.get('x'), '도는 동안 늘어남'); const M = ctx.runLease_('x', 100); ok(!M.ok && M.ageMs === 180000, '남이 쥔 지 얼마인지 앎', M.ageMs); M.release(); ok(!!cache.get('x'), '못 쥔 쪽이 풀어도 그대로'); L.release(); ok(!cache.get('x'), '쥔 쪽이 풀면 풀림');
} else ok(false, '겹침 막기 함수 있음');

console.log('— 「바로 돌리기」 예약');
trigs = [mkTrig('bgqRunSoon'), mkTrig('tgJobKick'), mkTrig('cpPrereadTick')]; const old = trigs.slice(0, 2);
R('bgqKick_()'); R('tg_kickSoon_()');
ok(!trigs.includes(old[0]) && trigs.filter((t) => t.fn === 'bgqRunSoon').length === 1, '멈춘 뒷일 예약을 지우고 새로 겁니다');
ok(!trigs.includes(old[1]) && trigs.filter((t) => t.fn === 'tgJobKick').length === 1, '멈춘 텔레그램 일감 예약을 지우고 새로 겁니다');
ok(trigs.some((t) => t.fn === 'cpPrereadTick'), '다른 예약은 안 건드림');
const cur = trigs.find((t) => t.fn === 'bgqRunSoon'); NOW += 2 * min; R('bgqKick_()'); ok(trigs.includes(cur), '곧 돌 예약은 그대로 둠');
NOW += 10 * min; R('bgqKick_()'); ok(!trigs.includes(cur) && trigs.filter((t) => t.fn === 'bgqRunSoon').length === 1, '예정보다 오래 안 돈 예약은 다시 겁니다');

console.log('— 셀프혁신(밤 묶음)은 때가 될 때만');
const svLine = code.split('\n').find((l) => /sv_tick_\(\)/.test(l) && /try/.test(l)) || '';
const sv = (h, mark) => { NOW = new Date('2026-12-24T' + h + ':00:00+09:00').getTime(); delete store.sv_tick; if (mark) cache.put('sv_tick', '1', 600); calls.length = 0; vm.runInContext('(function () { const runCache = CacheService.getScriptCache(), started = Date.now(), DEADLINE = 270000; ' + svLine + '\n})()', ctx); return calls.length; };
ok(sv('14') === 1, '낮이고 때가 됐으면 부름'); ok(sv('14', true) === 0, '10분 안이면 안 부름(묶음도 안 풂)'); ok(sv('03') === 0, '밤엔 안 부름');

console.log(fail ? '\n✗ 실패 ' + fail : '\n모두 통과'); process.exit(fail ? 1 : 0);
