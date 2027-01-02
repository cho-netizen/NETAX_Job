// ═══════════════════════════════════════════════════════════════
// 때가 되면 팀이 스스로 시작하기 [2027-01-02] — 세무사님 「구멍을 메워라」
//  매뉴얼의 「시작하는 때」는 사람이 읽는 글이라 매달·매주 할 일이 아무도 시키지 않으면 시작되지 않았다.
//  매뉴얼에 아래 줄을 적으면 그날 아침 GAS가 그 팀 업무지시를 만든다(AI 0원 — 일은 장부의 길 그대로).
//    저절로 시작: 매달 1일 — 할 일      저절로 시작: 매주 월요일 — 할 일      저절로 시작: 9월 1일, 12월 1일 — 할 일
//    프로그램이 시작: 무엇을            (이미 따로 도는 것 — 지시를 만들지 않고, 빠진 것으로 보지도 않는다)
//  날마다 하는 일은 여기서 만들지 않는다(돈). 때가 적혔는데 두 줄이 다 없는 팀은 알림으로 알린다.
// ═══════════════════════════════════════════════════════════════
var OC_PROP_ = 'NEXORG_CLOCK_DAY', OC_LOG_ = '때가 되어 시작', OC_HOUR_ = 6, OC_BACK_ = 7, OC_MAX_ = 12;
var OC_PERIOD_ = /날마다|달마다|주마다|매일|매주|매달|매월|한 달에|한 주에|(?:^|[^\d])\d{1,2}(?:~\d{1,2})?월|[월화수목금토일]요일|새벽|아침|밤마다/;
function oc_isClock_(o) { return String((o && o.log) || '').split('\n')[0].indexOf(OC_LOG_) >= 0; }
// 매뉴얼 글 → { list: [{ when, text }], bad: [못 읽은 줄], gap: 때가 적혔는데 시작 줄이 없음 }
function oc_parse_(md) {
  var list = [], bad = [], prog = false, when = '';
  String(md || '').split(/\r?\n/).forEach(function (l) {
    l = l.replace(/^- /, '').trim();
    var w = /^시작하는 때:\s*(.+)$/.exec(l); if (w && !when) when = w[1];
    if (/^프로그램이 시작:\s*\S/.test(l)) prog = true;
    var m = /^저절로 시작:\s*(.*)$/.exec(l); if (!m) return;
    var p = /^(.+?)\s+[—–-]\s+(.{5,})$/.exec(m[1]), t = p && p[1].split(',').map(function (x) { return oc_when_(x.trim()); });
    if (!p || t.some(function (x) { return !x; })) bad.push(l.slice(0, 120)); else list.push({ when: t, said: p[1].trim(), text: p[2].trim() });
  });
  return { list: list, bad: bad, gap: !list.length && !bad.length && !prog && OC_PERIOD_.test(when) };
}
function oc_when_(s) {
  var m;
  if ((m = /^매주\s*([일월화수목금토])요일$/.exec(s))) return { w: '일월화수목금토'.indexOf(m[1]) };
  if ((m = /^매[달월]\s*(\d{1,2})일$/.exec(s)) && +m[1] >= 1 && +m[1] <= 28) return { d: +m[1] }; // 29~31일은 없는 달이 있어 받지 않는다
  if ((m = /^(\d{1,2})월\s*(\d{1,2})일$/.exec(s)) && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= new Date(Date.UTC(2027, +m[1], 0)).getUTCDate()) return { m: +m[1], d: +m[2] };
  return null;
}
function oc_isDue_(when, day) {
  var dt = new Date(day + 'T12:00:00Z');
  return when.some(function (w) { return w.w != null ? dt.getUTCDay() === w.w : dt.getUTCDate() === w.d && (!w.m || dt.getUTCMonth() + 1 === w.m); });
}
// 하루 한 번(아침 6시 뒤 첫 점검). 못 돈 날이 있으면 이레까지 거슬러 챙긴다. 다 적은 뒤에야 그날을 마친 것으로 적는다
function oc_tick_() {
  var p = or_props_(), today = or_day_(), last = p.getProperty(OC_PROP_) || '', c = CacheService.getScriptCache();
  if (last === today || +or_now_().slice(11, 13) < OC_HOUR_ || c.get('oc_try')) return null;
  c.put('oc_try', '1', 900); // 잘못되면 15분 뒤 다시
  var days = [], i; for (i = last ? OC_BACK_ - 1 : 0; i >= 0; i--) { var d = or_day_(-i); if (!last || d > last) days.push(d); }
  var due = [], bad = [], gap = [], lost = [];
  or_teams_().forEach(function (t) {
    if (!t.ready) return;
    var man = null; try { man = toolLoadBusinessManager(OR_MANUAL_ + t.name); } catch (e) { man = null; }
    if (!man || man.error || !man.content) { lost.push(t.name); return; }
    var x = oc_parse_(man.content);
    x.bad.forEach(function (l) { bad.push(t.name + ' 「' + l + '」'); }); if (x.gap) gap.push(t.name);
    x.list.forEach(function (k) { var hit = days.filter(function (d) { return oc_isDue_(k.when, d); }).pop(); if (hit) due.push({ team: t.name, day: hit, said: k.said, text: k.text }); });
  });
  if (lost.length) return { error: '매뉴얼을 읽지 못한 팀 ' + lost.length + ' — 15분 뒤 다시: ' + lost.slice(0, 5).join('·') }; // 일부만 시작하고 그날을 닫지 않는다
  var over = due.slice(OC_MAX_), made = [], skip = [];
  due = due.slice(0, OC_MAX_);
  var r = !due.length ? null : or_edit_(true, function (rows, b) {
    due.forEach(function (k) {
      var tag = OC_LOG_ + ' — ' + k.said + '(' + k.day + ')';
      if (rows.some(function (o) { return o.team === k.team && o.text === k.text && (or_isOpen_(o) || o.log.split('\n')[0].indexOf(tag) >= 0); })) { skip.push(k.team); return; }
      var o = { id: or_nextId_(rows), at: or_now_(), text: k.text, team: k.team, help: '', out: or_out_(k.text), due: or_due_(k.text, '보통'), pri: '보통', status: '받음', result: '', files: '', why: '', caseId: '', job: '', log: '', src: '', par: '', wait: '' };
      or_log_(o, tag); rows.push(o); or_put_(b.sh, o); made.push(k.team);
    });
    return { success: true };
  });
  if (r && r.error) return { error: r.error };
  p.setProperty(OC_PROP_, today); c.remove('oc_try'); if (made.length) or_kick_();
  var say = function (t, k) { try { awNoticeAdd_('때맞춰 시작', t, '', k + t, false); } catch (e) { console.error('때맞춰 시작 알림: ' + e.message); } };
  if (bad.length) say('매뉴얼의 「저절로 시작」 줄을 읽지 못했습니다 — ' + bad.slice(0, 5).join(' / '), 'oc_bad');
  if (gap.length) say('때가 적혀 있는데 저절로 시작되지 않는 팀: ' + gap.join(', '), 'oc_gap');
  if (over.length) say('하루에 시작할 수 있는 ' + OC_MAX_ + '건을 넘어 시작하지 않은 일: ' + over.map(function (k) { return k.team; }).join(', '), 'oc_over' + today);
  return { made: made, skip: skip, bad: bad, gap: gap };
}

// ---------- 인사실에 주는 장부 숫자 — 인사실은 클로드 앱이라 장부를 직접 못 읽는다. GAS가 세어 지시에 붙인다(AI 0원) ----------
function oc_facts_(rows) {
  var from = or_day_(-35), by = {}, today = or_day_();
  rows.forEach(function (o) {
    if (String(o.at).slice(0, 10) < from || /시험\]/.test(o.text.slice(0, 40))) return;
    var t = by[o.team] = by[o.team] || { n: 0, clock: 0, aud: 0, done: 0, stuck: 0, late: 0, again: 0, last: '' };
    t.n++; if (oc_isClock_(o)) t.clock++; if (or_isAudit_(o)) t.aud++;
    if (o.status === '끝' || o.status === '확인 기다림') t.done++; if (o.status === '막힘') t.stuck++;
    if (or_isOpen_(o) && o.status !== '확인 기다림' && o.due && o.due < today) t.late++;
    t.again += (o.log.match(/다시 시키심|지시를 고치셔서 다시/g) || []).length;
    if (String(o.at) > t.last) t.last = String(o.at).slice(0, 10);
  });
  var out = '■ GAS가 센 업무지시 장부(' + from + '부터, 시험 지시 뺌)\n| 팀 | 받음 | 때맞춰 시작 | 점검 | 끝냄 | 막힘 | 기한 넘김 | 다시 시키심 | 마지막 |\n|---|---|---|---|---|---|---|---|---|\n'
    + or_teams_().map(function (t) { var x = by[t.name]; return '| ' + t.name + ' | ' + (x ? [x.n, x.clock, x.aud, x.done, x.stuck, x.late, x.again, x.last].join(' | ') : '0 | 0 | 0 | 0 | 0 | 0 | 0 | 기록 없음') + ' |'; }).join('\n')
    + '\n사건 담당으로 한 일과 프로그램이 저절로 도는 일은 이 표에 없다. 받음이 0이라고 일을 안 했다고 적지 않는다.';
  var rep = rows.filter(function (o) { return or_isAudit_(o) && String(o.at).slice(0, 10) >= from && o.result; }).slice(-12);
  if (rep.length) out += '\n\n■ 점검 지시에 온 보고\n' + rep.map(function (o) { return '[' + o.id + ' ' + o.team + ' ' + o.status + '] ' + o.result.slice(0, 700); }).join('\n\n');
  var c = CacheService.getScriptCache(), st = c.get('oc_reply');
  if (!st) { try { var a = ai_replyStats_(), s = a.now; st = '■ 지난 이레 대화 성적(' + a.from + '부터, 답 ' + a.n + '개 — 저절로 이어 하기 알림이 섞여 있음)\n6줄 넘음 ' + s.over6 + '% · 거르기에 걸림 ' + s.gate + '% · 줄인 답 ' + s.cut + '% · 내부 글자 ' + s.leak + '% · 말하기 답 ' + s.talkN + '개(두 문장 넘게 말함 ' + s.talkOver + '%)'; c.put('oc_reply', st, 21600); } catch (e) { st = '■ 대화 성적: 값 없음(' + String(e && e.message || e).slice(0, 80) + ')'; } }
  return out + '\n\n' + st;
}
