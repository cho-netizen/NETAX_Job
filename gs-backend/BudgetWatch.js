// ---------- [2027-01-01] 예산실 「지켜보기」 — 세무사님 「구독한도의 주간단위, 월간단위 같은 정보를 잘 알아야 선제적으로 전환엽에 대한 판단을 할 수가 있겠구나. 그리고 대부분의 업무가 월말마감이라 월말부하를 반영해야」 「현재 울트라요금제이니 먼저 만들고 지켜봐도 될 것 같다」 ----------
//  계획서: 관점2 구독을 넥스로 돌리기(2027-01-01) 추진 차례 1번. 비용 기록 시트와 사건 목록만 읽는다(AI 0원, 새 예약 없음 — 밤 4시 재기에 얹음).
//  지켜보기는 「지금이면 구독으로 보냈을지」를 적기만 한다. 업무지시의 길과 요금제는 바꾸지 않는다.
var UW_SINCE_MIN_ = '2027-01-01'; // 세무사님 「12월 분석은 의미없다」 — 2026년 기록은 기준으로 쓰지 않는다
var UW_RESET_ = { dow: 2, hm: '13:00' }; // 구독 주간 한도가 새로 차는 때(기본 화요일 13시)
var UW_DOW_ = ['일', '월', '화', '수', '목', '금', '토'];
var UW_WATCH_NAME_ = '_구독지켜보기기록.json', UW_WATCH_KEEP_ = 120; // 하루 한 줄, 120줄까지
var UW_STAGE_PROP_ = 'UW_STAGE'; // {n: 마지막 단계, plan, told: {알린 까닭: 날}}
var UW_MIN_DAYS_ = 7, UW_MIN_CASES_ = 3; // 온전한 이레·끝난 사건 세 건이 모이기 전에는 「재는 중」
var UW_STAGES_ = [null, { name: '프로 + 내 돈 API', plan: '프로' }, { name: '맥스 크레딧', plan: '맥스' }, { name: '맥스 크레딧 + 넘는 몫 구독', plan: '맥스' }, { name: '울트라 크레딧', plan: '울트라' }, { name: '울트라 크레딧 + 넘는 몫 구독', plan: '울트라' }];
function uwAddD_(ymd, n) { return new Date(Date.parse(ymd + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
function uwGapD_(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
// 오늘이 든 한 주기 [from, to) — to가 다음 결제일. 그 달에 없는 날이면 말일, 결제일이 없으면 달력의 달
function uwCycle_(today, payDay) {
  var y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)), at = function (k) {
    var t = new Date(Date.UTC(y, m - 1 + k, 1)), last = new Date(Date.UTC(y, m + k, 0)).getUTCDate();
    return t.toISOString().slice(0, 8) + ('0' + Math.min(payDay || 1, last)).slice(-2);
  }, k = today >= at(0) ? 0 : -1;
  return { from: at(k), to: at(k + 1), byPay: !!payDay };
}
// 구독 주간 한도가 마지막으로 찬 때와 다음에 찰 때(한국 시각)
function uwReset_(nowMs, r) {
  var hm = r.hm.split(':'), k = new Date(nowMs + 9 * 3600000), t = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - (k.getUTCDay() - r.dow + 7) % 7, Number(hm[0]), Number(hm[1]));
  if (t > k.getTime()) t -= 7 * 86400000;
  var s = function (x) { return new Date(x).toISOString().slice(0, 16).replace('T', ' '); };
  return { last: s(t), next: s(t + 7 * 86400000) };
}
// 구독 남은 % — 한도가 새로 차기 전에 적은 값은 쓰지 않는다
function uwSubLeft_(sub, last) {
  if (!sub || sub.pct == null) return { left: null, why: '구독 사용량이 적혀 있지 않음' };
  if (sub.at + ' ' + (sub.hm || '00:00') < last) return { left: null, why: sub.at + '에 적은 값이라 한도가 새로 찬 뒤의 것이 아님' };
  return { left: Math.max(0, Math.round((100 - sub.pct) * 10) / 10), why: sub.at + '에 봄' };
}
// 다섯 단계 — usd: 한 주기 넥스 값 전망(달러, 모르면 null), cover: 구독이 덮을 수 있는 값(달러, 모르면 null). 0 = 재는 중
function uwStage_(usd, cover) {
  if (usd == null || isNaN(usd)) return 0;
  if (usd < 80) return 1;
  if (usd <= 100) return 2;
  if (usd - 100 - (cover || 0) <= 100) return 3; // 맥스 크레딧을 넘는 몫에서 구독이 덮고도 추가로 나갈 돈이 100달러 안
  return usd > 200 && cover !== 0 ? 5 : 4;
}
// 지금 쓰는 요금제에서의 단계 — 세무사님 순서 「맥스제공 api > 구독토큰사용 > 울트라제공 api」: 울트라가 아니면 구독이 바닥났다고 확인된 때만 울트라로 넘어간다(남았거나 모르면 맥스 구독이 먼저)
function uwStageNow_(usd, subLeft, plan) {
  if (usd > 200 && plan !== '울트라' && subLeft !== 0) return 3;
  return uwStage_(usd, subLeft === 0 ? 0 : null);
}
// 지금 요금제에서 넘는 몫을 구독으로 보냈을지 — 기록용 판단일 뿐 아무것도 바꾸지 않는다
function uwSend_(usd, plan, subLeft) {
  var th = Math.max(100, (UW_PLANS_[plan] || {}).credit || 0);
  if (usd == null) return { send: '모름', why: '재는 중' };
  if (usd <= th) return { send: '아니오', why: '전망 ' + usd + '달러가 ' + th + '달러 안' };
  if (subLeft == null) return { send: '모름', why: '전망 ' + usd + '달러가 ' + th + '달러를 넘지만 구독 남은 몫을 모름' };
  return subLeft > 0 ? { send: '예', why: '전망 ' + usd + '달러가 ' + th + '달러를 넘고 구독이 ' + subLeft + '% 남음' } : { send: '아니오', why: '구독 한도가 남지 않음' };
}
// 끝난 사건의 유형별 한 건 값(원) — 재기 시작한 날 뒤에 맡아 끝낸 사건만(앞서 맡은 사건은 쓴 값의 앞부분이 빠져 있다)
function uwUnits_(cases, spent, since) {
  var g = {}, out = {};
  cases.forEach(function (c) { if (!c.done || !since || !c.got || c.got < since || !(spent[c.id] > 0)) return; g[c.key] = g[c.key] || []; g[c.key].push(spent[c.id]); });
  Object.keys(g).forEach(function (k) { out[k] = { n: g[k].length, won: g[k].length >= UW_MIN_CASES_ ? Math.round(g[k].reduce(function (s, v) { return s + v; }, 0) / g[k].length) : null }; });
  return out;
}
// 앞으로 마감될 사건 — 구독 주간 한도와 같은 요일에 시작하는 주마다. won은 그 주 유형이 모두 재졌을 때만(하나라도 모자라면 null = 재는 중)
function uwCaseWeeks_(cases, today, dow, units, spent, weeks) {
  var w0 = uwAddD_(today, -((new Date(today + 'T00:00:00Z').getUTCDay() - dow + 7) % 7)), out = [];
  for (var i = 0; i < (weeks || 6); i++) out.push({ from: i ? uwAddD_(w0, i * 7) : today, to: uwAddD_(w0, i * 7 + 6), cases: [] });
  cases.forEach(function (c) { if (!c.open || !c.due || c.due < today) return; var w = out[Math.floor(uwGapD_(w0, c.due) / 7)]; if (w) w.cases.push(c); });
  return out.map(function (w) { return Object.assign({ from: w.from, to: w.to }, uwCaseSum_(w.cases, units, spent)); });
}
function uwCaseSum_(list, units, spent) {
  var k = {}, won = 0; list.forEach(function (c) { k[c.key] = (k[c.key] || 0) + 1; var u = units[c.key]; if (won != null) won = u && u.won != null ? won + Math.max(0, u.won - (spent[c.id] || 0)) : null; });
  return { n: list.length, won: won == null ? null : Math.round(won), types: Object.keys(k).map(function (t) { return { name: t, n: k[t], ready: !!(units[t] && units[t].won != null) }; }).sort(function (a, b) { return b.n - a.n; }) };
}
// 사건 목록 — 읽지 못하면 오류를 그대로(0건으로 속이지 않게). 가상·보류 사건은 세지 않고, 임시 기한은 기한 모름으로 센다. 토·일·공휴일 미루기는 work_dueEffective_
function uwCases_() {
  var r = work_getCases({}), o = r && r.getContent ? JSON.parse(r.getContent()) : r;
  if (!o || !Array.isArray(o.cases)) throw new Error('사건 목록을 읽지 못함');
  return o.cases.filter(function (c) { return c && c.id && !awVirtual_(c); }).map(function (c) {
    var open = awOpen_(c), p = open ? work_casePartsOf_(c) : null, due = open && !(p && p.temp) ? String(work_dueEffective_(c) || '') : '';
    return { id: String(c.id), key: String(WORK_SEMOK_LABELS_[c.세목] || c.세목 || '세목 모름') + '_' + String(c.업무유형 || '유형 모름'), open: open, done: caseClosed_(c) && String(c.상태).trim() !== '취소', got: awYmd_(c.의뢰일), due: /^\d{4}-\d\d-\d\d$/.test(due) ? due : '' };
  });
}
function uwWhen_(s) { return uwMd_(s) + '(' + UW_DOW_[new Date(s.slice(0, 10) + 'T00:00:00Z').getUTCDay()] + ') ' + s.slice(11); }
// 바꿀 때 드리는 안내 네 칸 — 세무사님 「전환이 필요한 경우 왜 필요한지 데이타와 함께 자동은 바로 처리하고 내가 할 것만 하라고 안내하는 거지?」
//  x: {stage, prev, usd, solid, plan, used, credit, creditSeen, cycle, subLeft, subWhy, resetNext, due, out, closed:[지난 주기 값, 그 앞 주기 값], send, sendWhy}. 모르는 숫자는 「모름」
//  올리기는 바로, 내리기는 지난 두 주기도 이어서 낮은 요금제로 됐을 때만. 재는 중이면 needs는 늘 false
function uwGuide_(x) {
  var R = Object.keys(UW_PLANS_), rk = function (p) { return R.indexOf(p); }, v = function (n) { return n == null ? '모름' : n + '달러'; }, now = rk(x.plan), to = x.stage ? rk(UW_STAGES_[x.stage].plan) : now, cl = x.closed || [], move = '';
  if (x.stage && x.solid) {
    if (to > now) move = '올리기';
    else if (to < now && cl.length >= 2 && cl[0] != null && cl[1] != null) { to = Math.max(to, rk(UW_STAGES_[uwStage_(cl[0], null)].plan), rk(UW_STAGES_[uwStage_(cl[1], null)].plan)); if (to < now) move = '내리기'; }
  }
  var st = function (n) { return n ? n + '. ' + UW_STAGES_[n].name : '재는 중'; }, target = move ? R[to] : x.plan, tot = function (p) { return x.usd == null ? null : uwPlansOf_(x.usd, p).filter(function (q) { return q.now; })[0].total; };
  var end = x.cycle.byPay ? '결제일(' + uwMd_(x.cycle.to) + ')' : '월말', why = ['이번 주기(' + uwMd_(x.cycle.from) + '부터) 쓴 값 ' + v(x.used), end + '까지 전망 ' + v(x.usd)];
  why.push('딸린 크레딧 ' + x.credit + '달러 가운데 남은 것 ' + (x.used == null ? '모름' : Math.round(Math.max(0, x.credit - x.used) * 10) / 10 + '달러(비용 기록으로 어림)') + (x.creditSeen ? ', ' + uwMd_(x.creditSeen.at) + '에 적으신 잔액 ' + x.creditSeen.usd + '달러' : ''));
  why.push('구독 남은 것 ' + (x.subLeft == null ? '모름' : x.subLeft + '%') + '(' + x.subWhy + '), 새로 차는 때 ' + uwWhen_(x.resetNext), end + '까지 마감될 사건 ' + (x.due == null ? '모름' : x.due + '건'));
  if (move) { var a = tot(x.plan), b = tot(target), d = Math.round((b - a) * 10) / 10; why.push('총액은 지금 ' + x.plan + ' ' + a + '달러, ' + target + '로 바꾸면 ' + b + '달러(' + (d ? Math.abs(d) + '달러 ' + (d > 0 ? '더' : '덜') + ' 나감' : '같음') + ')'); }
  if (move === '내리기') why.push('지난 두 주기 값 ' + cl[0] + '달러, ' + cl[1] + '달러');
  // 지켜보기에서는 한 일이 없다 — 「처리함」으로 적지 않는다
  var auto = (x.send === '예' ? '자동이었다면 넘는 몫을 구독으로 보냈을 것' : x.send === '아니오' ? '자동이었다면 지금처럼 API로 했을 것' : '자동이었어도 무엇을 했을지 모름') + '(실제로는 안 바꿈) — ' + x.sendWhy;
  var todo = [], by = move === '올리기' && x.credit && x.used >= x.credit ? '되도록 바로(크레딧을 이미 다 씀)' : move === '올리기' && x.out && x.out < x.cycle.to ? uwMd_(x.out) + '까지(크레딧이 바닥날 것으로 보는 날)' : x.cycle.byPay ? uwMd_(uwAddD_(x.cycle.to, -1)) + '까지(결제일 전날)' : '언제까지인지는 결제일을 적으셔야 나옵니다';
  if (move) todo = ['claude.ai 설정의 결제 화면에서 요금제를 「' + target + '」로 바꾸기 — ' + by, '바꾸신 뒤 이 카드의 「지금 요금제」를 고쳐 적기'];
  return { needs: !!move, move: move, target: target, key: move ? move + ':' + x.plan + '>' + target + ':' + x.stage : '', changed: !!(x.stage && x.prev && x.prev !== x.stage),
    what: (x.stage && x.prev && x.prev !== x.stage ? '단계 ' + st(x.prev) + ' → ' + st(x.stage) : '단계 ' + st(x.stage)) + (move ? ' · 요금제 ' + x.plan + ' → ' + target + '(넥스 값만 보면. 개발 사용량은 여기서 모름)' : ' · 요금제는 그대로'), why: why, auto: auto, todo: todo };
}
function uwGuideLine_(g) { return '요금제 안내 — ' + g.what + ' / 하실 것: ' + g.todo[0] + ' / 까닭: ' + [g.why[1], g.why[5]].filter(Boolean).join(', ') + ' / 자세히는 설정 「예산 보고」'; }
// 지금 상태를 한 번에 셈한다(읽기만) — memo: 이번 실행에서 이미 읽은 달
function uwWatch_(memo) {
  var now = new Date(), set = uwSet_(), P = PropertiesService.getScriptProperties(), F = function (f) { return Utilities.formatDate(now, 'Asia/Seoul', f); }, today = F('yyyy-MM-dd'), notes = [];
  var rs = set.reset || UW_RESET_, since = set.since || '', plan = uwPlanOf_(set, today.slice(0, 7)), credit = UW_PLANS_[plan].credit, cy = uwCycle_(today, set.payDay), rt = uwReset_(now.getTime(), rs), sub = uwSubLeft_(set.sub, rt.last);
  var c1 = uwCycle_(uwAddD_(cy.from, -1), set.payDay), c2 = uwCycle_(uwAddD_(c1.from, -1), set.payDay), floor = uwAddD_(today, -150); // 기준 셈은 길어야 다섯 달치
  if (since > floor) floor = since;
  var start = [cy.from, since ? floor : cy.from].sort()[0], rows = null;
  try {
    if (P.getProperty('AI_COST_SHEET_ID')) { rows = []; for (var ym = today.slice(0, 7); ym >= start.slice(0, 7); ym = uwYmPrev_(ym)) rows = rows.concat(uwCostRows_(ym, memo) || []); }
    else notes.push('비용 기록 시트가 아직 없음');
  } catch (e) { rows = null; notes.push('비용 기록 시트를 읽지 못함: ' + String(e && e.message || e).slice(0, 80)); }
  var sum = function (a, b, f) { return (rows || []).reduce(function (s, x) { return s + (x.d >= a && x.d < b && (!f || f(x)) ? x.won : 0); }, 0); }, used = rows && sum(cy.from, uwAddD_(today, 1)), remain = uwGapD_(today, cy.to) - (Number(F('HH')) || 0) / 24;
  // 크레딧 소진 — 지난 이레 하루 평균(2026년은 빼고)이 이어진다면
  var pf = [uwAddD_(today, -7), since, UW_SINCE_MIN_].sort().pop(), pn = uwGapD_(pf, today), pace = rows && rows.length && pn >= 3 ? sum(pf, today) / pn : null;
  var fc = pace == null ? null : used + pace * remain, out = !credit || used == null ? '' : used >= credit * UW_KRW_ ? today : pace > 0 ? uwAddD_(today, Math.floor((credit * UW_KRW_ - used) / pace)) : '';
  // 사건 기한
  var cases = null, spent = {}, units = {}, weeks = null, due = null, sinceRows = since ? (rows || []).filter(function (x) { return x.d >= floor; }) : [];
  sinceRows.forEach(function (x) { if (x.caseId) spent[x.caseId] = (spent[x.caseId] || 0) + x.won; });
  try { cases = uwCases_(); units = uwUnits_(cases, spent, since && floor); weeks = uwCaseWeeks_(cases, today, rs.dow, units, spent); due = uwCaseSum_(cases.filter(function (c) { return c.open && c.due >= today && c.due < cy.to; }), units, spent); } catch (e) { notes.push('사건 기한을 셈하지 못함: ' + String(e && e.message || e).slice(0, 80)); }
  // 단계에 쓰는 전망 — 재기 시작한 날 뒤의 기록만. 주기 안에서 재기 전 날은 잰 날의 하루 평균으로 채운다
  var days = since ? uwGapD_(floor, today) : 0, usd = null, how = '', solid = false, measuring = !since ? '재기 시작한 날을 적어 주세요' : !rows ? '비용 기록을 읽지 못함' : days < UW_MIN_DAYS_ ? '온전한 이레가 모여야 함(지금 ' + Math.max(0, days) + '일)' : !sinceRows.length ? '재기 시작한 뒤의 비용 기록이 없음' : '';
  if (!measuring) {
    var s0 = [uwAddD_(today, -30), floor].sort().pop(), sn = uwGapD_(s0, today), all = sum(s0, today) / sn, loose = sum(s0, today, function (x) { return !x.caseId; }) / sn, before = Math.max(0, uwGapD_(cy.from, floor));
    var base = sum([cy.from, floor].sort().pop(), uwAddD_(today, 1)) + all * before;
    solid = !!(due && due.won != null);
    usd = uwUsd_(base + (solid ? due.won + loose * remain : all * remain));
    how = (solid ? '쓴 값 + 마감될 사건의 남은 몫 + 사건 밖의 일 하루 평균 × 남은 날' : '쓴 값 + 하루 평균 × 남은 날. 사건 유형별 값이 모자라 잠정') + (before ? '. 재기 전 ' + before + '일은 잰 날의 평균으로 채움' : '');
  }
  var stage = uwStageNow_(usd, sub.left, plan), sd = uwSend_(usd, plan, sub.left), st = {}; try { st = JSON.parse(P.getProperty(UW_STAGE_PROP_) || '{}') || {}; } catch (e) { st = {}; }
  var closed = [c1, c2].map(function (c) { return since && rows && c.from >= floor ? uwUsd_(sum(c.from, c.to)) : null; }), usedUsd = used == null ? null : uwUsd_(used);
  var guide = uwGuide_({ stage: stage, prev: st.n, usd: usd, solid: solid, plan: plan, used: usedUsd, credit: credit, creditSeen: set.credit && set.credit.at >= cy.from ? set.credit : null, cycle: cy, subLeft: sub.left, subWhy: sub.why, resetNext: rt.next, due: due && due.n, out: out, closed: closed, send: sd.send, sendWhy: sd.why });
  var open = (cases || []).filter(function (c) { return c.open; }), log = [], logErr = ''; try { log = envReadJson_(UW_WATCH_NAME_, []) || []; } catch (e) { logErr = '지켜보기 기록을 읽지 못함'; notes.push(logErr); }
  return { at: F('yyyy-MM-dd HH:mm'), d: today, mode: set.subWork === '끔' ? '끔' : '지켜보기', plan: plan, payDay: set.payDay || null, since: since, reset: { dow: rs.dow, hm: rs.hm, name: UW_DOW_[rs.dow], def: !set.reset, next: rt.next, nextText: uwWhen_(rt.next) },
    cycle: { from: cy.from, to: cy.to, byPay: cy.byPay, used: usedUsd, forecast: fc == null ? null : uwUsd_(fc), pace: pace == null ? null : uwUsd_(pace), paceDays: pn, credit: credit, out: out && out < cy.to ? out : '' },
    sub: sub, usd: usd, how: how, solid: solid, measuring: measuring, stage: stage, stageName: stage ? UW_STAGES_[stage].name : '재는 중', send: sd.send, sendWhy: sd.why, weeks: weeks && weeks.map(function (w) { return { from: w.from, to: w.to, n: w.n, usd: w.won == null ? null : uwUsd_(w.won), types: w.types }; }), due: due && due.n,
    noDue: cases && open.filter(function (c) { return !c.due; }).length, late: cases && open.filter(function (c) { return c.due && c.due < today; }).length, units: Object.keys(units).map(function (k) { return { name: k, n: units[k].n, usd: units[k].won == null ? null : uwUsd_(units[k].won) }; }), guide: guide, log: log.slice(-7).reverse(), logErr: logErr, state: st, notes: notes };
}
// 밤 재기 뒤 하루 한 번 — 기록 한 줄. 세무사님이 하실 것이 있을 때만, 같은 까닭은 한 번만 알린다
function uwWatchNightly_() {
  if (uwSet_().subWork === '끔') return null;
  var w = uwWatch_(), g = w.guide, P = PropertiesService.getScriptProperties(), st = w.state;
  if (w.logErr) throw new Error(w.logErr); // 못 읽은 채 덮어쓰면 지난 줄이 사라진다
  var log = envReadJson_(UW_WATCH_NAME_, []) || [], line = { d: w.d, stage: w.stage, name: w.stageName, usd: w.usd, solid: w.solid, send: w.send, why: w.measuring || w.sendWhy, due: w.due };
  if (g.changed) line.from = st.n;
  if (g.needs) line.guide = g.move + ' ' + w.plan + ' → ' + g.target;
  log = log.filter(function (x) { return x && x.d !== w.d; }); log.push(line); envWriteJson_(UW_WATCH_NAME_, log.slice(-UW_WATCH_KEEP_));
  if (w.stage) st.n = w.stage;
  if (st.plan !== w.plan) { st.plan = w.plan; st.told = {}; } // 요금제를 바꾸시면 알린 기록을 새로 센다
  st.told = st.told || {};
  if (g.needs && !st.told[g.key] && awNoticeAdd_('예산', uwGuideLine_(g), '', 'uwplan:' + w.d + ':' + g.key, false)) st.told[g.key] = w.d;
  P.setProperty(UW_STAGE_PROP_, JSON.stringify(st));
  return line;
}
