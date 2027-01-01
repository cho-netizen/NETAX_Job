// 아침 브리핑·법령 개정 알림·신고 승인·기장 초안 — 휴대폰 글 시험(2026-12-23 넥스 봇 글 재검토). 이름은 모두 가상.
//  node tools/brief-check.js   (망·드라이브를 쓰지 않음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = path.join(__dirname, '..', 'gs-backend'), src = f => fs.readFileSync(path.join(G, f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; if (process.argv[2] === '-v') console.log('✓ ' + m); } else { fail++; console.log('✗ ' + m); } };
const pick = (t, n) => { const m = t.match(new RegExp('\\n(?:async )?function ' + n + '\\([\\s\\S]*?\\n}')); if (!m) throw new Error('없음 ' + n); return m[0]; };
const Real = Date; let NOW = Real.parse('2026-12-22T06:00:00+09:00');
class FD extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const props = {}, cache = {}; let SENT = [];
const fmt = (d, tz, f) => { const k = new Real(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'yyyy-MM-dd HH:mm' ? k.slice(0, 16).replace('T', ' ') : f === 'MM-dd HH:mm' ? k.slice(5, 16).replace('T', ' ') : f === 'HH:mm' ? k.slice(11, 16) : k.slice(0, 19).replace('T', ' '); };
const ctx = vm.createContext({ console, JSON, Math, Object, Array, String, Number, RegExp, Date: FD, parseInt, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  Utilities: { formatDate: fmt, getUuid: () => 'aaaa-bbbb-cccc-dddd' }, Session: { getScriptTimeZone: () => 'Asia/Seoul' }, NOTIFY_DIGEST_PROP_: 'NX_DIGEST_QUEUE', withLockStrict_: (m, f) => f(), withLock_: (m, f) => f() });
vm.runInContext(src('Telegram.js'), ctx); vm.runInContext(src('Briefing.js'), ctx);
let NIGHT, TODO, SCH, DL, BK, WH, NOTICE = [], QUEUE = [];
ctx.brfCases_ = () => []; ctx.brfTodo_ = () => TODO; ctx.brfSchedule_ = () => SCH; ctx.brfDeadline_ = () => DL; ctx.bkcal_brief_ = () => BK; ctx.bkwt_brief_ = () => WH; ctx.awNoticeList_ = () => NOTICE; ctx.notifyDigestTake_ = () => QUEUE;
const realNight = ctx.brfNight_; ctx.brfNight_ = () => NIGHT;
const quiet = h => ({ head: h, lines: [], n: 0, quiet: true });
const night = (bad, extra, okN) => ({ head: '🌙 밤 점검 — 이상', lines: bad.concat(extra), n: bad.length, quiet: !bad.length && !extra.length, bad, extra, okN });
// 1. 붐비는 날 — 15줄 안, 차례, 어제와 같음
{
  TODO = { head: '📌 오늘 할 일 9건', n: 9, lines: ['· ⚠ 기한 지남: 가상갑 서류 확인 (12-20)', '· 가상을 전화 (기한 오늘)', '· 가상병 자료', '· 가상정 자료', '· 가상무 자료', '· 💬 이음챗 답 기다리는 방 4: 가상갑(13일), 가상을(2일), 가상병(1일), 가상정(3시간)'] };
  SCH = { head: '📅 오늘 일정 4건', n: 4, lines: ['· 10:00 가상갑 상담', '· 11:00 회의', '· 14:00 세무서', '· 16:00 가상을 상담', '· 내일 첫 일정: 종일 세미나'] };
  DL = { head: '⏰ 마감 5건', n: 5, lines: ['x'], soon: ['12-23 가상갑_양도_신고', '12-24 가상을_증여_신고'], overdue: ['12-10 가상병_상속', '12-11 가상정_양도'], dls: ['12-28 납부기한 가상무'] };
  BK = { head: '📒 기장 3건', n: 3, lines: ['· 이번 주 기한 3건', '   12-26 가나상사 — 원천세', '· 자료 안 온 곳 2곳: 가나상사, 다라식당'] };
  WH = { head: '🖥 위하고 미처리(읽은 때 12-22 07:30)', n: 2, lines: ['가나상사 — 통장 82', '다라식당 — 카드 3'] };
  const B = ['· ⚠ 규칙·AI 점검: 확인 1건 — [확인 필요] 6곳 R2612012345', '· ⚠ 📊 job 서버 예약 실행 시간 1944/360분(540%) — 넘으면: 멈춤', '· ⚠ 📊 문자 잔액 약 11일'];
  const E = ['· 새 알림 3건: 법령 개정 영향 1 · 미수 2', '   - 풀어 적은 줄', '· 🌱 셀프혁신: ⛔ 고리 멈춤 — PC 밤 작업 137시간 안 돎', '· 확인 안 하신 알림 44건 대기'];
  NIGHT = night(B, E, 12); QUEUE = ['12-22 02:10 미수 — 가상갑 미수금 있음', '12-21 15:00 다른 알림'];
  NOTICE = [{ kind: '미수', text: '가상갑 미수금 있음', at: '2026-12-22 02:10' }];
  let b = ctx.brfBuild_({ take: true }), L = b.text.split('\n');
  if (process.argv[2] === '-v') console.log(b.text + '\n(' + b.text.length + '자, ' + L.length + '줄)\n');
  ok(L.length <= 15, '15줄 안 — ' + L.length); ok(b.text.length < 900, '글자 수 — ' + b.text.length);
  const at = s => L.findIndex(l => l.startsWith(s)); ok(at('📌') < at('⏰') && at('⏰') < at('📅') && at('📅') < at('⚠ 경고') && at('⚠ 경고') < at('🧰'), '차례: 할 일 → 마감 → 일정 → 경고 → 시스템');
  ok(/이음챗 답 기다리는 방 4/.test(b.text) && /3일 안 마감 2/.test(b.text) && /기한 지남 2/.test(b.text), '고객·마감이 빠지지 않음');
  ok(!/R26120|확인 필요|풀어 적은/.test(b.text), '번호·표시 수를 뺌'); ok(/540%/.test(b.text) && /약 11일/.test(b.text), '무료 몫 경고는 보임');
  ok(/그 밖에 1/.test(b.text) && !/미수금 있음/.test(b.text), '새 알림에 센 것은 「그 밖에」에서 뺌');
  // 다음 날 — 시간만 바뀐 줄은 같은 일
  NOW += 86400000; NIGHT = night(['· ⚠ 규칙·AI 점검: 확인 1건 — [확인 필요] 6곳 R2612012345', B[1], '· ⚠ 새 고장: 처음 보는 일'], ['· 🌱 셀프혁신: ⛔ 고리 멈춤 — PC 밤 작업 161시간 안 돎', '· 확인 안 하신 알림 44건 대기'], 12); QUEUE = [];
  b = ctx.brfBuild_({ take: true }); ok(/어제와 같음 3/.test(b.text) && /처음 보는 일/.test(b.text) && !/161시간/.test(b.text) && /540%/.test(b.text), '어제와 같은 줄은 접고 새 줄만 — ' + b.text.split('\n').slice(-2).join(' / '));
  const again = ctx.brfBuild_({}); ok(/어제와 같음 3/.test(again.text) && /처음 보는 일/.test(again.text), '낮에 「브리핑」을 물으셔도 같은 견줌');
}
// 2. 조용한 날·못 읽은 날
{
  NOW += 86400000; TODO = quiet('📌 오늘 할 일 — 없음'); SCH = quiet('📅 오늘 일정 — 없음'); DL = quiet('⏰ 마감'); BK = quiet('📒 기장'); WH = quiet('🖥 위하고'); NIGHT = night([], [], 12); QUEUE = []; NOTICE = [];
  ok(ctx.brfBuild_({}).text.split('\n').length === 2, '알릴 것이 없으면 두 줄');
  ctx.brfSchedule_ = () => { throw new Error('달력 꺼짐'); }; const t = ctx.brfBuild_({}).text; ok(/📅 오늘 일정 — 읽지 못함: 달력 꺼짐/.test(t), '못 읽은 묶음은 보임 — ' + t.replace(/\n/g, ' / ')); ctx.brfSchedule_ = () => SCH;
  ctx.brfNight_ = () => { throw new Error('기록 없음'); }; ok(/밤 점검 — 읽지 못함/.test(ctx.brfBuild_({}).text), '밤 점검을 못 읽어도 보임'); ctx.brfNight_ = () => NIGHT;
  props.TG_NIGHT_DONE = JSON.stringify([{ at: fmt(new FD(NOW - 5 * 3600000), '', 'yyyy-MM-dd HH:mm'), k: '바뀜' }, { at: '2026-12-01 03:00', k: '바뀜' }]); TODO = { head: '📌 오늘 할 일 1건', n: 1, lines: ['· 하나'], quiet: false };
  ok(/밤사이 넥스가 한 일 1건\(바뀜 1\)/.test(ctx.brfBuild_({}).text), '밤사이 넥스가 한 일 한 줄');
  const nd = d => fmt(new FD(NOW - 86400000), '', 'yyyy-MM-dd') + d; props.TG_NIGHT_DONE = JSON.stringify([{ at: nd(' 07:10'), k: '바뀜' }, { at: nd(' 05:50'), k: '바뀜' }]); ok(/밤사이 넥스가 한 일 1건/.test(ctx.brfBuild_({}).text), '어제 브리핑 뒤 6~8시에 한 일도 빠지지 않고, 그 앞 것은 다시 안 셈');
  { const T = []; const b = { timeBased: () => b, everyDays: () => b, atHour: h => { T.push(h); return b; }, nearMinute: m => { T.push(m); return b; }, create: () => {} }; ctx.ScriptApp = { getProjectTriggers: () => [{ getHandlerFunction: () => 'sendDailyDeadlineDigest' }], deleteTrigger: () => T.push('지움'), newTrigger: () => b }; props.NX_BRIEF_HOUR = '8'; ok(ctx.brfEnsureTrigger_() && T.join() === '지움,6,15' && !ctx.brfEnsureTrigger_(), '8시 예약을 지우고 6시로 한 번만 — ' + T.join()); }
}
// 3. 법령 개정 — 법 하나에 알림 한 건, 사건별 기록은 그대로
{
  const aw = src('AutoWatch.js'), N = []; let al = 0, mo = 0;
  Object.assign(ctx, { AW_LAW_ALIAS_: {}, awOpen_: () => true, awCases_: () => [1, 2, 3].map(i => ({ id: 'c' + i, 사건명: '가상' + i })), ledgerLoad_: () => ({ judge: { a: '소득세법 §89 적용' } }), awNoticeAdd_: (...a) => { N.push(a); }, caseProcAlert_: () => { al++; }, cpNexMomentAdd_: () => { mo++; } });
  vm.runInContext('var AW_IMPACT_TEXTS_ = null;' + pick(aw, 'awImpactTexts_') + pick(aw, 'awLawImpact_'), ctx); const r = ctx.awLawImpact_('소득세법', ['89'], '2027-01-01 시행');
  ok(r.cases === 3 && N.length === 1 && /사건 3건: 가상1, 가상2, 가상3/.test(N[0][1]) && N[0][5].join() === 'c1,c2,c3' && al === 3 && mo === 0, '법 하나에 한 건(사건마다 넥스를 깨우지 않음) — ' + JSON.stringify(N[0]));
}
// 4. 기장 초안 전문·[전체 보기] / 신고 승인 [자세히]
{
  const be = src('BookkeepEum.js'), wf = src('WehagoFile.js'); let rec = null; ctx.tg_send_ = (t, o) => { SENT.push({ t, o }); return { ok: true }; };
  Object.assign(ctx, { BKE_LOG_KEYS_: ['gid'], BKE_KIND_NAME_: { prep: '준비사항' }, bke_gid_: () => 'g1', bk_safe_: x => x, bk_str_: x => String(x || ''), bke_json_: (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } }, bke_book_: () => ({}), bke_logs_: () => [rec] });
  vm.runInContext(pick(be, 'bke_logAdd_') + pick(be, 'bke_make_') + pick(be, 'bke_tgButton_'), ctx);
  const book = { log: { getLastRow: () => 1, getRange: () => ({ setNumberFormat() { return this; }, setValues() { return this; } }) } }, to = [{ name: '가상대표', title: '대표' }];
  const mk = text => { SENT = []; ctx.bke_make_(book, { id: 'B1', name: '가나상사' }, 'prep', null, text, [], to); return SENT[0]; };
  const s = mk('{이름}님 ' + '가'.repeat(400)); ok(s.t.includes('가'.repeat(400)) && s.o.buttons.length === 1, '600자까지는 전문'); ok(!s.o.alert, '초안은 다듬기를 거치지 않음');
  const longT = '첫 줄\n둘째 줄\n셋째 줄\n' + '나'.repeat(700), l = mk(longT); ok(/첫 줄\n둘째 줄\n셋째 줄\n…/.test(l.t) && l.t.length < 200 && l.o.buttons[1][0].data === 'bk|vw|g1', '넘치면 앞 세 줄과 [전체 보기]');
  rec = { gid: 'g1', to: JSON.stringify(to), text: longT }; SENT = []; const v = ctx.bke_tgButton_(['bk', 'vw', 'g1']); ok(v.ok && v.keep && SENT[0].t === longT, '[전체 보기]면 전문, 단추는 남음');
  Object.assign(ctx, { bkfile_check_: () => ({ ok: true, ready: true, name: '가나상사', period: '2026-11', tax: '원천세', screen: '전자신고', checks: [{ ok: 1, t: '마감됨' }, { ok: 0, t: '넥스 계산 없음' }] }), bkcal_rows_: () => [{ key: 'k', amt: '1000' }], bk_book_: () => ({}) });
  vm.runInContext(pick(wf, 'bkfile_card_') + pick(wf, 'bkfile_tgButton_'), ctx); SENT = []; ctx.bkfile_card_({ key: 'k' });
  ok(/△ 넥스 계산 없음/.test(SENT[0].t) && !/✓|비밀번호/.test(SENT[0].t) && SENT[0].o.buttons[1][0].text === '자세히', '신고 승인은 △·✗만 — ' + SENT[0].t);
  const sid = SENT[0].o.buttons[1][0].data.split('|')[2]; SENT = []; const d = ctx.bkfile_tgButton_(['fl', 'dt', sid]); ok(d.keep && /✓ 마감됨/.test(SENT[0].t) && /비밀번호/.test(SENT[0].t) && cache['bkfc_' + sid], '[자세히]면 모든 항목과 손 순서, 승인은 그대로 살아 있음');
}
console.log((fail ? '✗' : '✓') + ' 브리핑·알림 글 시험 ' + pass + ' 통과, ' + fail + ' 실패'); process.exit(fail ? 1 : 0);
