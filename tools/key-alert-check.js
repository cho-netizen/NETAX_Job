// [2026.12.23 설정 탭 일소 — 세무사님 「권커푸배」] 열쇠·문자 잔액 경보 시험 — 망·드라이브 없이 흉내로
//  ① 잔액 부족은 솔라피 열쇠를 「끊김」으로 만들지 않음 ② 「지금 다시 확인」 통과하면 그 밤 글을 안 셈 ③ 잔액은 남은 날로 30/14일
//  ④ 끊긴 열쇠는 [확인]으로 지워도 사흘 뒤 다시 「답하실 것」 ⑤ 같은 바깥 장애가 사흘 이어지면 경고 「고장(n일째)」 ⑥ 아침 브리핑 맨 위 🔑 줄은 접지 않음
//  돌리기: node tools/key-alert-check.js [-v]
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = path.join(__dirname, '..', 'gs-backend'), src = f => fs.readFileSync(path.join(G, f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; if (process.argv[2] === '-v') console.log('✓ ' + m); } else { fail++; console.log('✗ ' + m); } };
const Real = Date; let NOW = Real.parse('2026-12-20T04:00:00+09:00');
class FD extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const props = {}; let NOTICE = [], SENT = [], BAL = 50000, BALCODE = 200, WATCH = null;
const fmt = (d, tz, f) => { const k = new Real(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'yyyyMMdd' ? k.slice(0, 10).replace(/-/g, '') : k.slice(0, 16).replace('T', ' '); };
const ctx = vm.createContext({ console, JSON, Math, Object, Array, String, Number, RegExp, Date: FD, parseInt, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
  Utilities: { formatDate: fmt, getUuid: () => 'u', computeHmacSha256Signature: () => [1, 2, 3] },
  UrlFetchApp: { fetch: () => ({ getResponseCode: () => BALCODE, getContentText: () => JSON.stringify({ balance: BAL, point: 0 }) }) } });
vm.runInContext(src('EnvWatch.js'), ctx);
ctx.envWatchLast_ = () => WATCH; ctx.awNoticeList_ = () => NOTICE;
ctx.awNoticeAdd_ = (kind, text, c, key) => { if (NOTICE.some(x => x.key === key)) return false; NOTICE.push({ id: 'n' + NOTICE.length, kind, text, key, at: fmt(new FD(), '', 'x') }); return true; };
ctx.awNoticeSeen_ = b => { NOTICE = NOTICE.filter(x => x.id !== b.id); };
ctx.tg_send_ = t => { SENT.push(t); return { ok: true }; };
Object.assign(props, { SOLAPI_API_KEY: 'k'.repeat(20), SOLAPI_API_SECRET: 's'.repeat(20), SOLAPI_SENDER_PHONE: '0' });
const day = () => { NOW += 86400000; };
// ① 잔액이 줄어 「주의」가 돼도 열쇠는 정상
for (let i = 0; i < 6; i++) { ctx.envSolapiBalance_(props && ctx.PropertiesService.getScriptProperties()); BAL -= 1500; day(); }
let v = ctx.envSmsBalanceView_();
ok(v.남은날 != null && v.수준 === '주의' && /약 2\d일분/.test(v.글), '잔액을 남은 날로(30일 안 주의) — ' + v.글);
WATCH = { at: new FD(NOW - 3600000).toISOString(), tech: { items: [{ 수준: v.수준, 항목: v.글 }] } };
ctx.envKeyNightly_(ctx.PropertiesService.getScriptProperties(), WATCH.tech.items.slice()); // 밤 감시가 잔액 글만 있을 때 열쇠를 정상으로 적는지
let st = ctx.envKeyStatus_(), sk = st.rows.find(r => r.이름 === 'SOLAPI_API_KEY'), sb = st.rows.find(r => r.이름 === 'SMS_BALANCE');
ok(sk && sk.상태 === '정상', '잔액 부족 글이 솔라피 열쇠를 끊김으로 안 만듦 — ' + (sk && sk.상태));
ok(sb && sb.상태 === '주의' && sb.다시확인, '표 아래 「문자 잔액」 줄 — ' + (sb && sb.상태));
// 경고(14일 안)가 되면 텔레그램 한 번만
BAL = 12000; ctx.envSolapiBalance_(ctx.PropertiesService.getScriptProperties()); v = ctx.envSmsBalanceView_();
ctx.envSmsBalanceTell_(ctx.PropertiesService.getScriptProperties(), v); ctx.envSmsBalanceTell_(ctx.PropertiesService.getScriptProperties(), v);
ok(v.수준 === '경고' && SENT.length === 1 && /충전/.test(SENT[0]), '14일 안이면 경고·텔레그램 한 번 — ' + v.글 + ' / 보냄 ' + SENT.length);
// ② 열쇠가 진짜 끊긴 밤 → 끊김, 「지금 다시 확인」 통과 → 정상
WATCH = { at: new FD(NOW - 3600000).toISOString(), tech: { items: [{ 수준: '경고', 항목: '문자 서비스(SOLAPI) 잔액 조회 응답 이상(401) — 열쇠가 바뀌었거나 막혔을 수 있음' }] } };
const out = WATCH.tech.items.slice(); ctx.envKeyNightly_(ctx.PropertiesService.getScriptProperties(), out);
sk = ctx.envKeyStatus_().rows.find(r => r.이름 === 'SOLAPI_API_KEY');
ok(sk.상태 === '끊김' && sk.끊긴날수 === 1, '응답 이상이면 끊김 1일째 — ' + sk.상태 + ' ' + sk.끊긴날수);
ok(NOTICE.filter(x => /^열쇠:SOLAPI_API_KEY:끊김/.test(x.key)).length === 1, '「답하실 것」에 끊김 한 줄');
// ④ [확인]으로 지워도 — 하루 뒤엔 안 올리고, 사흘 뒤엔 다시
NOTICE = [];
day(); ctx.envKeyNightly_(ctx.PropertiesService.getScriptProperties(), out.slice());
ok(!NOTICE.some(x => /SOLAPI_API_KEY:끊김/.test(x.key)), '확인한 다음 날엔 다시 안 올림');
day(); day(); ctx.envKeyNightly_(ctx.PropertiesService.getScriptProperties(), out.slice());
const n4 = NOTICE.find(x => /SOLAPI_API_KEY:끊김/.test(x.key));
ok(n4 && /4일째/.test(n4.text), '사흘 뒤 다시 「답하실 것」(4일째) — ' + (n4 && n4.text));
// 다시 확인 통과 → 정상·알림 거둠·끊긴 날 지움
BALCODE = 200; BAL = 90000; const rc = ctx.envKeyRecheck_({ name: 'SOLAPI_API_KEY' });
sk = ctx.envKeyStatus_().rows.find(r => r.이름 === 'SOLAPI_API_KEY');
ok(rc.success && sk.상태 === '정상' && !NOTICE.some(x => /SOLAPI_API_KEY:끊김/.test(x.key)) && !JSON.parse(props.KEY_BAD_SINCE || '{}').SOLAPI_API_KEY, '「지금 다시 확인」 통과 → 정상·알림 거둠 — ' + JSON.stringify(rc));
BALCODE = 401; const rc2 = ctx.envKeyRecheck_({ name: 'SOLAPI_API_KEY' });
ok(!rc2.success && /401/.test(rc2.error), '다시 확인이 실패하면 그대로 알림 — ' + rc2.error); BALCODE = 200;
ok(!ctx.envKeyRecheck_({ name: 'ADMIN_CODE' }).success, '시스템 전용 열쇠는 다시 확인 못 함');
// ⑤ 같은 바깥 장애 사흘 → 고장
const o5 = () => [{ 수준: '경고', 항목: '브이월드 토지대장(ladfrlList) 응답 이상 — 브이월드 ladfrlList 응답 502: <html>bad</html>' }];
let x1 = o5(); ctx.envOutageMark_(ctx.PropertiesService.getScriptProperties(), x1); day();
let x2 = o5(); ctx.envOutageMark_(ctx.PropertiesService.getScriptProperties(), x2); day();
let x3 = o5(); ctx.envOutageMark_(ctx.PropertiesService.getScriptProperties(), x3);
ok(!/고장/.test(x1[0].항목) && !/고장/.test(x2[0].항목) && /^고장\(3일째\)/.test(x3[0].항목), '사흘째 「고장(3일째)」 — ' + x3[0].항목.slice(0, 40));
day(); ctx.envOutageMark_(ctx.PropertiesService.getScriptProperties(), []); day();
let x4 = o5(); ctx.envOutageMark_(ctx.PropertiesService.getScriptProperties(), x4);
ok(!/고장/.test(x4[0].항목), '풀렸다 다시 나면 처음부터 셈');
// 셈: 고장 줄은 세고 하루짜리 5xx는 안 셈
const re = /^🔧 /, nw = h => re.test(h) && /응답 (5\d\d|없음)|Bad Gateway|Service Unavailable|timed? ?out|시간 초과/i.test(h) && !/고장\(\d+일째\)/.test(h);
ok(nw('🔧 ' + x1[0].항목) && !nw('🔧 ' + x3[0].항목), '보고서 셈 — 하루짜리는 안 세고 고장은 셈(같은 규칙 글)');
ok(/!\/고장\\\(\\d\+일째\\\)\/\.test\(h\)/.test(src('EnvWatch.js')), 'envWatchForReport_ 셈 줄에 고장 예외');
// ⑥ 아침 브리핑 — 🔑 줄은 맨 위·접지 않음
const bsrc = src('Briefing.js');
ok(/②-3/.test(bsrc) && /var keyWarn = bad\.filter/.test(bsrc) && /🔑 고칠 때까지 날마다/.test(bsrc), '브리핑 🔑 줄 코드');
const bctx = vm.createContext({ console, JSON, Math, Object, Array, String, Number, RegExp, Date: FD, parseInt, isNaN,
  PropertiesService: ctx.PropertiesService, Utilities: { formatDate: fmt } });
vm.runInContext(bsrc, bctx);
const night = { head: '🌙', lines: [], n: 2, bad: ['· ⚠ 🔑 문자 보내기(솔라피) 열쇠 끊김 3일째 — 설정 › 시스템 관리 › 열쇠 관리에서 바꾸거나 「지금 다시 확인」', '· ⚠ 규칙 점검: 확인 1건'], extra: [], okN: 3 };
const q = { head: 'x', lines: [], n: 0, quiet: true };
const P = [night, q, { head: '📅', lines: [], n: 0 }, q, q, q];
bctx.tg_nightBrief_ = () => '';
const t1 = bctx.brfCompose_('🌅 브리핑', P, [], '2026-12-25', '2026-12-24', true);
const t2 = bctx.brfCompose_('🌅 브리핑', P, [], '2026-12-26', '2026-12-25', true);
const L2 = t2.split('\n');
ok(/^🔑 고칠 때까지 날마다 1: 문자 보내기\(솔라피\) 열쇠 끊김 3일째/.test(L2[1]) && /어제와 같음 1/.test(t2), '다음 날에도 🔑 줄은 맨 위(규칙 점검만 접힘) — ' + L2[1]);
if (process.argv[2] === '-v') console.log(t2);
console.log((fail ? '✗' : '✓') + ' 열쇠·문자 잔액 경보 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
