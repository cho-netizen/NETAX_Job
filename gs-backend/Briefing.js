// [2026-11-30] 아침 브리핑 — 세무사님 「매일아침 야간점검보고와 당일의 할일과 일정을 한꺼번에 브리핑받고 싶다」 → 「권장대로 만들로 커푸배하라」
//  계획서 총괄관리자/_기록/아침브리핑_계획서_20261130.html (㉠~㉦ 권장안).
//
//  예전 아침알림(마감만, 알릴 것이 없으면 안 옴)을 네 묶음 한 통으로 넓힌다:
//   🌙 밤 점검 — 밤에 저절로 도는 점검 가운데 이상 있는 것만 한 줄씩, 정상은 개수만(㉡). 밤사이 새로 생긴 알림·답하실 것 대기.
//   📌 오늘 할 일 — 구글 할 일(기한이 오늘·지난 것은 모두, 기한 없는 것은 5건까지 ㉢) + 사건 하위업무(마감 7일 안·지난 것).
//   📅 오늘 일정 — 구글 달력의 오늘 일정 + 오늘 확정 예약 + 승인 대기 예약 건수 + 내일 첫 일정 한 줄(㉣).
//   ⏰ 마감 — 3일 안 법정일·기한 지난 사건·판정이 셈한 7일 안 기한(예전 아침알림 그대로) + 그 밖에(알림 묶음).
//  지키는 것:
//   · 매일 아침 8시(㉠), 주말·공휴일에도(㉥), 알릴 것이 없어도 한 줄은 보낸다(㉤ — 안 온 날이 고장인지 가릴 수 있게).
//   · 넥스(AI)는 부르지 않는다(㉦) — 모으고 줄 세우는 일은 GAS만으로(0원).
//   · 묶음 하나를 읽다가 오류가 나도 나머지는 보낸다. 못 읽은 묶음은 빈칸으로 넘기지 않고 「읽지 못함」이라고 적는다.
//   · 봇으로 나가는 글은 봇 거르개(tg_filter_)를 거친다 — 전화·주민번호·계좌·금액은 지우고 이름은 그대로.
//   · 봇이 실패하면 지금처럼 문자로(길이 한도 때문에 묶음마다 머리 줄과 첫 줄만).
//  봇에 「브리핑」이라고 보내면 같은 글을 그때 기준으로 다시 받는다(알림 묶음은 꺼내지 않고 보기만).

var BRF_HOUR_ = 8;                      // ㉠ 아침 8시
var BRF_HOUR_PROP_ = 'NX_BRIEF_HOUR';   // 지금 걸려 있는 예약 실행의 시각(다르면 다시 건다)
var BRF_DAYS_ = ['일', '월', '화', '수', '목', '금', '토'];

function brfYmd_(d) { return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd'); }
function brfErr_(e) { return String(e && e.message || e).replace(/\s+/g, ' ').slice(0, 100); }
// 점검 이름 줄이기 — 앞의 그림 글자와 뒤의 괄호 설명을 뗀다
function brfLabel_(s) { return String(s || '').replace(/\s*\(.*$/, '').replace(/^[^0-9A-Za-z가-힣]+/, '').trim(); }
function brfCases_() {
  var r = work_getCases({}); var o = r && r.getContent ? JSON.parse(r.getContent()) : r;
  return (o && o.cases) || [];
}

// ---------- 🌙 밤 점검 ----------
function brfNight_(today, yest) {
  var bad = [], okN = 0, extra = [];
  // ① 밤 점검 상태(오늘 화면 「어젯밤 야간작업」과 같은 기록). 「템플릿 점검」은 밤에 돌지 않는 것이라 세지 않는다.
  var st = handleGetNightlyStatus({});
  ((st && st.items) || []).forEach(function (it) {
    if (/^템플릿 점검/.test(String(it.label || ''))) return;
    if (it.ok) { okN++; return; }
    // 무엇이 이상인지 알 수 있게 — 이름: 판정(확인 1건 등) — 내용 첫 줄
    var first = String(it.message || '').split('\n')[0].trim(), fl = String(it.failLabel || '').trim();
    bad.push('· ⚠ ' + brfLabel_(it.label) + ': ' + ((fl || first || '이상') + (fl && first && first.indexOf(fl) === -1 ? ' — ' + first : '')).slice(0, 110));
  });
  // ② 혼자 도는 점검(기한·미수·멈춘 사건·질문 정리·공유 정리·장부 건강)
  var aw = typeof awNightlyLast_ === 'function' ? awNightlyLast_() : null;
  if (!aw || !aw.at || String(aw.at).slice(0, 10) < yest) bad.push('· ⚠ 혼자 도는 점검: 어젯밤 돌지 않음(마지막 ' + (aw && aw.at ? String(aw.at).slice(0, 16) : '기록 없음') + ')');
  else {
    var errs = Object.keys(aw).filter(function (k) { return /오류$/.test(k); });
    if (errs.length) errs.forEach(function (k) { bad.push('· ⚠ 혼자 도는 점검(' + k.replace(/오류$/, '') + '): ' + String(aw[k]).slice(0, 80)); });
    else okN++;
  }
  // ②-2 [2026-12-01 📊 무료 몫] 70% 넘은 몫·몫 오류만 한 줄씩(㉠), 모두 괜찮으면 「점검 n가지 정상」에 한 가지로 — 매달 1일엔 「이번 달 여유」(㉨)
  try {
    if (typeof uwBrief_ === 'function') { var uw = uwBrief_(today, yest); bad = bad.concat(uw.bad); if (!uw.bad.length) okN++; extra = extra.concat(uw.extra); }
  } catch (e) { bad.push('· ⚠ 📊 무료 몫: ' + brfErr_(e)); }
  // ③ 밤사이(어제 저녁 6시 뒤) 새로 생긴 알림 — 종류별 건수, 밤 검토서 갱신은 두 줄까지 풀어서
  var notices = typeof awNoticeList_ === 'function' ? awNoticeList_() : [];
  var fresh = notices.filter(function (x) { return x && String(x.at || '') >= yest + ' 18:00'; });
  if (fresh.length) {
    var by = {}, order = [];
    fresh.forEach(function (x) { var k = String(x.kind || '알림'); if (!by[k]) { by[k] = []; order.push(k); } by[k].push(String(x.text || '')); });
    extra.push('· 밤사이 새 알림 ' + fresh.length + '건: ' + order.map(function (k) { return k + ' ' + by[k].length; }).join(' · '));
    (by['밤 검토서 갱신'] || []).slice(0, 2).forEach(function (t) { extra.push('   - ' + t.slice(0, 90)); });
  }
  // ④ 답하실 것(확인조치사항에서 세무사님 차례인 것)·확인 안 하신 알림
  var wait = [];
  try { var fu = followupGet_(); if (fu && !fu.error) { var mine = (fu.open || 0) - (fu.waitingClaude || 0); if (mine > 0) wait.push('답하실 것 ' + mine + '건'); } } catch (e) {}
  if (notices.length) wait.push('확인 안 하신 알림 ' + notices.length + '건');
  // [2026-12-03 셀프개선 장부] 밤사이 새로 생긴 급함 1이 있는 날만 한 줄
  try { var si = typeof si_briefLine_ === 'function' ? si_briefLine_() : ''; if (si) extra.push(si); } catch (e) {}
  try { var sv = typeof sv_briefLine_ === 'function' ? sv_briefLine_() : ''; if (sv) extra.push(sv); } catch (e) {} // [셀프혁신] 성적표 한 줄
  try { var ng = typeof nxGate_briefLine_ === 'function' ? nxGate_briefLine_() : ''; if (ng) extra.push('· ' + ng); } catch (e) {} // [2026-12-08 넥스 답 검문] 어제 답의 30% 넘게 걸린 날만 한 줄
  if (wait.length) extra.push('· ' + wait.join(' · ') + ' 대기');
  var lines = bad.slice(0, 8);
  if (okN) lines.push('· ' + (bad.length ? '그 밖 ' : '') + '점검 ' + okN + '가지 정상');
  return { head: '🌙 밤 점검 — ' + (bad.length ? '이상 ' + bad.length + '건' : '정상'), lines: lines.concat(extra), n: bad.length, quiet: !bad.length && !extra.length };
}

// ---------- 📌 오늘 할 일 ----------
function brfTodo_(today, cases) {
  var lines = [], n = 0, md = function (d) { return String(d).slice(5, 10); };
  var tk = toolLookupGoogleTasks(false);
  if (!tk || tk.error) lines.push('· 구글 할 일을 읽지 못함: ' + String(tk && tk.error || '').slice(0, 60));
  else {
    var open = (tk.할일 || []).filter(function (t) { return t.상태 !== 'completed' && String(t.제목 || '').trim(); });
    var over = open.filter(function (t) { return t.마감일 && t.마감일 < today; }).sort(function (a, b) { return String(a.마감일).localeCompare(String(b.마감일)); });
    var due = open.filter(function (t) { return t.마감일 === today; });
    var none = open.filter(function (t) { return !t.마감일; });
    over.slice(0, 8).forEach(function (t) { lines.push('· ⚠ 기한 지남: ' + String(t.제목).slice(0, 50) + ' (' + md(t.마감일) + ')'); });
    if (over.length > 8) lines.push('· … 기한 지난 것 그 밖 ' + (over.length - 8) + '건');
    due.slice(0, 10).forEach(function (t) { lines.push('· ' + String(t.제목).slice(0, 50) + ' (기한 오늘)'); });
    none.slice(0, 5).forEach(function (t) { lines.push('· ' + String(t.제목).slice(0, 50)); }); // ㉢ 기한 없는 것은 5건까지
    if (none.length > 5) lines.push('· … 기한 없는 것 그 밖 ' + (none.length - 5) + '건');
    n += over.length + due.length + none.length;
  }
  // 사건 하위업무 — 오늘 화면 「사건 하위업무」 줄과 같은 잣대(완료 전·마감 7일 안이거나 지난 것)
  var lim = brfYmd_(new Date(Date.now() + 7 * 86400000)), subs = [];
  (cases || []).forEach(function (c) {
    if (caseClosed_(c)) return;
    (function walk(nodes) {
      (nodes || []).forEach(function (nd) {
        if (nd && nd.status !== '완료' && nd.dueDate && String(nd.dueDate).slice(0, 10) <= lim) subs.push({ c: c, n: nd, d: String(nd.dueDate).slice(0, 10) });
        if (nd) walk(nd.children);
      });
    })(c.하위업무);
  });
  subs.sort(function (a, b) { return a.d.localeCompare(b.d); });
  subs.slice(0, 8).forEach(function (s) {
    var days = Math.round((new Date(s.d + 'T00:00:00+09:00') - new Date(today + 'T00:00:00+09:00')) / 86400000);
    lines.push('· ' + (days < 0 ? '⚠ ' : '') + '[사건] ' + String(s.c.사건명 || s.c.고객명 || '').slice(0, 24) + ' — ' + String(s.n.title || '').slice(0, 36) + ' (' + (days < 0 ? '지남 ' + md(s.d) : days === 0 ? '오늘' : 'D-' + days) + ')');
  });
  if (subs.length > 8) lines.push('· … 사건 하위업무 그 밖 ' + (subs.length - 8) + '건');
  n += subs.length;
  // [2026-12-01 이음챗 다3] 고객 글에 답을 기다리는 방(밤에 온 글은 여기에만 — 텔레그램 다시 알림은 낮에 온 글만, EumWork.js)
  try { var ew = typeof eumBriefLine_ === 'function' ? eumBriefLine_() : null; if (ew) { lines.push(ew.text); n += ew.n; } } catch (e) { lines.push('· 이음챗 답 기다림을 읽지 못함: ' + brfErr_(e)); }
  return { head: '📌 오늘 할 일' + (n ? ' ' + n + '건' : ' — 없음'), lines: lines, n: n, quiet: !n && !lines.length };
}

// ---------- 📅 오늘 일정 ----------
function brfSchedule_(today, tomorrow) {
  var lines = [], n = 0, hm = function (s) { return String(s).slice(11, 16); };
  var ev = toolLookupCalendarEvents(today, tomorrow), todays = [], next = null;
  if (!ev || ev.error) lines.push('· 달력을 읽지 못함: ' + String(ev && ev.error || '').slice(0, 60));
  else {
    (ev.일정 || []).forEach(function (x) {
      var s = String(x.시작 || ''), e = String(x.종료 || '');
      // 오늘 걸친 일정(종일 일정은 끝이 다음 날 0시로 적혀 있다 — 오늘 0시에 끝난 것은 어제 일정)
      if (s.slice(0, 10) <= today && e > today + ' 00:00') todays.push(x);
      else if (s.slice(0, 10) === tomorrow && (!next || (next.종일일정 && !x.종일일정) || (next.종일일정 === x.종일일정 && s < String(next.시작)))) next = x;
    });
  }
  // 달력 일정과 오늘 확정 예약을 한 줄로 세워 시각 순으로(종일 일정이 맨 앞). 예약이 달력에 같은 시각·이름으로 이미 있으면 겹쳐 적지 않는다.
  var rows = todays.map(function (x) {
    var sameDay = String(x.시작).slice(0, 10) === String(x.종료).slice(0, 10), carried = String(x.시작).slice(0, 10) < today;
    return { k: x.종일일정 || carried ? '00:00' : hm(x.시작), o: x.종일일정 ? 0 : carried ? 1 : 2,
      t: '· ' + (x.종일일정 ? '종일' : (carried ? '(이어짐)' : hm(x.시작)) + (sameDay && hm(x.종료) !== hm(x.시작) ? '~' + hm(x.종료) : '')) + ' ' + String(x.제목 || '(제목 없음)').slice(0, 50) };
  });
  var bks = [], bkErr = ''; try { var r = booking_getBookings(); var o = r && r.getContent ? JSON.parse(r.getContent()) : r; bks = (o && o.bookings) || []; } catch (e) { bkErr = brfErr_(e); }
  bks.filter(function (b) { return b.status === '확정' && b.reservedDate === today; }).forEach(function (b) {
    var nm = String(b.name || ''), tm = String(b.reservedTime || '').slice(0, 5);
    if (nm && todays.some(function (x) { return String(x.제목 || '').indexOf(nm) !== -1 && (!tm || hm(x.시작) === tm); })) return;
    rows.push({ k: tm || '99:99', o: 2, t: '· ' + tm + ' 상담 예약 — ' + nm + (b.type ? ' (' + String(b.type).slice(0, 12) + ')' : '') });
  });
  rows.sort(function (a, b) { return a.o - b.o || a.k.localeCompare(b.k); });
  rows.slice(0, 14).forEach(function (x) { lines.push(x.t); });
  if (rows.length > 14) lines.push('· … 그 밖 ' + (rows.length - 14) + '건');
  n += rows.length;
  if (bkErr) lines.push('· 예약을 읽지 못함: ' + bkErr);
  var waiting = bks.filter(function (b) { return b.status !== '확정' && b.status !== '거절' && b.status !== '취소'; }).length;
  if (waiting) lines.push('· 예약 승인 대기 ' + waiting + '건');
  if (next) lines.push('· 내일 첫 일정: ' + (next.종일일정 ? '종일' : hm(next.시작)) + ' ' + String(next.제목 || '').slice(0, 40)); // ㉣
  return { head: '📅 오늘 일정' + (n ? ' ' + n + '건' : ' — 없음'), lines: lines, n: n, quiet: !n && !lines.length };
}

// ---------- ⏰ 마감(예전 아침알림 그대로) ----------
function brfDeadline_(today, cases) {
  var in3 = brfYmd_(new Date(Date.now() + 3 * 86400000)), lines = [], md = function (d) { return String(d).slice(5, 10); };
  var open = (cases || []).filter(function (c) { return !caseClosed_(c) && c.상태 !== '보류' && c.법정일; });
  var overdue = open.filter(function (c) { return c.법정일 < today; }).sort(function (a, b) { return String(a.법정일).localeCompare(String(b.법정일)); });
  var soon = open.filter(function (c) { return c.법정일 >= today && c.법정일 <= in3; }).sort(function (a, b) { return String(a.법정일).localeCompare(String(b.법정일)); });
  var dls = []; try { dls = typeof awDeadlineLines_ === 'function' ? awDeadlineLines_(7) : []; } catch (e) { dls = []; }
  var nm = function (c) { return md(c.법정일) + ' ' + String(c.사건명 || c.고객명 || '').slice(0, 30); };
  if (soon.length) soon.slice(0, 5).forEach(function (c) { lines.push('· 3일 안: ' + nm(c)); });
  if (soon.length > 5) lines.push('· … 3일 안 그 밖 ' + (soon.length - 5) + '건');
  if (overdue.length) overdue.slice(0, 5).forEach(function (c) { lines.push('· ⚠ 기한 지남: ' + nm(c)); });
  if (overdue.length > 5) lines.push('· … 기한 지난 것 그 밖 ' + (overdue.length - 5) + '건');
  if (dls.length) { lines.push('· 7일 안 기한(판정) ' + dls.length + '건'); dls.slice(0, 6).forEach(function (t) { lines.push('   ' + String(t).slice(0, 90)); }); }
  var n = soon.length + overdue.length + dls.length;
  return { head: '⏰ 마감' + (n ? ' ' + n + '건' : ' — 3일 안 마감·기한 지난 것 없음'), lines: lines, n: n, quiet: !n };
}

// 묶음 하나를 안전하게 — 오류가 나면 「읽지 못함」으로 적는다(빈칸으로 넘기지 않음)
function brfPart_(name, fn) {
  try { return fn(); } catch (e) { return { head: name + ' — 읽지 못함', lines: ['· ' + brfErr_(e)], n: 0, failed: true }; }
}

// 브리핑 글 만들기 — opt.take: 알림 묶음(그 밖에)을 꺼내 비운다(아침 보내기만. 봇 「브리핑」 명령은 보기만)
function brfBuild_(opt) {
  opt = opt || {};
  var now = new Date(), today = brfYmd_(now), yest = brfYmd_(new Date(now.getTime() - 86400000)), tomorrow = brfYmd_(new Date(now.getTime() + 86400000));
  var cases = [], casesErr = '';
  try { cases = brfCases_(); } catch (e) { casesErr = brfErr_(e); }
  var parts = [
    brfPart_('🌙 밤 점검', function () { return brfNight_(today, yest); }),
    brfPart_('📌 오늘 할 일', function () { var p = brfTodo_(today, cases); if (casesErr) p.lines.push('· 사건 목록을 읽지 못해 사건 하위업무는 빠짐: ' + casesErr); return p; }),
    brfPart_('📅 오늘 일정', function () { return brfSchedule_(today, tomorrow); }),
    brfPart_('⏰ 마감', function () { if (casesErr) throw new Error('사건 목록을 읽지 못함: ' + casesErr); return brfDeadline_(today, cases); }),
    brfPart_('📒 기장', function () { return typeof bkcal_brief_ === 'function' ? bkcal_brief_(today) : { head: '📒 기장', lines: [], n: 0, quiet: true }; }) // [2026-12-03] 기장 진행판 — 이번 주 기한·자료 안 온 곳(BookkeepCal.js)
    , brfPart_('🖥 위하고 미처리', function () { return typeof bkwt_brief_ === 'function' ? bkwt_brief_() : { head: '🖥 위하고 미처리', lines: [], n: 0, quiet: true }; }) // [2026-12-08] 위하고 도구가 저절로 읽어 둔 미처리 건수(WehagoTool.js)
  ];
  var queued = [];
  try {
    if (opt.take) queued = notifyDigestTake_();
    else { try { queued = JSON.parse(PropertiesService.getScriptProperties().getProperty(NOTIFY_DIGEST_PROP_) || '[]') || []; } catch (e2) { queued = []; } }
  } catch (e) { queued = []; }
  var title = '☀ 아침 브리핑 ' + today.slice(5) + '(' + BRF_DAYS_[new Date(today + 'T12:00:00+09:00').getUTCDay()] + ')'; // 한국 날짜의 요일(낮 12시는 세계 표준시로도 같은 날)
  var allQuiet = parts.every(function (p) { return p.quiet && !p.failed; }) && !queued.length;
  var text, sms;
  if (allQuiet) { // ㉤ 알릴 것이 없어도 한 줄은 보낸다
    text = title + '\n밤 점검 정상 · 할 일 없음 · 일정 없음 · 3일 안 마감 없음';
    sms = text;
  } else {
    text = title + '\n\n' + parts.map(function (p) { return p.head + (p.lines.length ? '\n' + p.lines.join('\n') : ''); }).join('\n\n');
    if (queued.length) text += '\n\n📨 그 밖에 ' + queued.length + '건\n' + queued.slice(-8).map(function (t) { return '· ' + String(t).slice(0, 80); }).join('\n');
    // 문자로 갈 때 — 묶음마다 머리 줄과 첫 줄만
    sms = '[NX 아침 브리핑 ' + today.slice(5) + ']\n' + parts.map(function (p) { return p.head + (p.lines.length ? '\n' + p.lines[0] : ''); }).join('\n') + (queued.length ? '\n그 밖에 ' + queued.length + '건' : '');
  }
  return { text: text, sms: sms, queued: queued, parts: parts, allQuiet: allQuiet };
}

// 매일 아침 — 예약 실행(sendDailyDeadlineDigest)이 부른다. 봇 먼저, 실패하면 문자, 둘 다 안 되면 알림 묶음을 되돌려 두고 오류 기록.
function brfSendMorning_() {
  var props = PropertiesService.getScriptProperties();
  var apiKey = props.getProperty('SOLAPI_API_KEY'), apiSecret = props.getProperty('SOLAPI_API_SECRET'), senderPhone = props.getProperty('SOLAPI_SENDER_PHONE');
  var targetPhone = props.getProperty('NX_REMINDER_PHONE') || BOOKING_OWNER_PHONE;
  var smsReady = !!(apiKey && apiSecret && senderPhone && targetPhone);
  var tgOn = typeof tg_ready_ === 'function' && tg_ready_();
  if (!tgOn && !smsReady) { smsFailLog_('아침 브리핑', '봇도 문자 서비스 설정도 없어 아침 브리핑을 못 보냄'); return { sent: '' }; }
  var b = brfBuild_({ take: true });
  if (tgOn) {
    var tr = tg_send_(b.text, { topic: 'work', buttons: [[tg_openBtn_('')]] });
    if (tr.ok) return { sent: 'telegram', allQuiet: b.allQuiet };
  }
  if (!smsReady) { // 봇도 문자도 안 됨 — 꺼낸 묶음을 되돌려 놓아 다음 아침에 다시
    try { withLock_(5000, function () { var q = []; try { q = JSON.parse(props.getProperty(NOTIFY_DIGEST_PROP_) || '[]'); } catch (e) { q = []; } props.setProperty(NOTIFY_DIGEST_PROP_, JSON.stringify(b.queued.concat(q).slice(-30))); }); } catch (e) {}
    smsFailLog_('아침 브리핑', '봇 보내기가 실패했고 문자 서비스 설정도 없어 아침 브리핑을 못 보냄'); return { sent: '' };
  }
  try { sendSolapiSms_(apiKey, apiSecret, senderPhone, targetPhone, b.sms.slice(0, 1900)); return { sent: 'sms', allQuiet: b.allQuiet }; }
  catch (err) { console.error('아침 브리핑 문자 발송 실패: ' + err.message); smsFailLog_('아침 브리핑 문자(세무사님께)', err.message); return { sent: '' }; }
}

// 아침 예약 실행을 정한 시각(BRF_HOUR_)으로 — 없거나 시각이 다르면 다시 건다(밤 점검이 매일 확인)
function brfEnsureTrigger_() {
  var p = PropertiesService.getScriptProperties();
  var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sendDailyDeadlineDigest'; });
  if (has && p.getProperty(BRF_HOUR_PROP_) === String(BRF_HOUR_)) return false;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sendDailyDeadlineDigest') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDailyDeadlineDigest').timeBased().everyDays(1).atHour(BRF_HOUR_).create();
  p.setProperty(BRF_HOUR_PROP_, String(BRF_HOUR_));
  return true;
}
