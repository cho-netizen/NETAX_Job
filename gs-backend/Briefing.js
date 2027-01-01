// [2026-11-30] 아침 브리핑 — 세무사님 「매일아침 야간점검보고와 당일의 할일과 일정을 한꺼번에 브리핑받고 싶다」 → 「권장대로 만들로 커푸배하라」
//  계획서 총괄관리자/_기록/아침브리핑_계획서_20261130.html (㉠~㉦ 권장안).
//
//  예전 아침알림(마감만, 알릴 것이 없으면 안 옴)을 네 묶음 한 통으로 넓힌다:
//   🌙 밤 점검 — 밤에 저절로 도는 점검 가운데 이상 있는 것만 한 줄씩, 정상은 개수만(㉡). 밤사이 새로 생긴 알림·답하실 것 대기.
//   📌 오늘 할 일 — 구글 할 일(기한이 오늘·지난 것은 모두, 기한 없는 것은 5건까지 ㉢) + 사건 하위업무(마감 7일 안·지난 것).
//   📅 오늘 일정 — 구글 달력의 오늘 일정 + 오늘 확정 예약 + 승인 대기 예약 건수 + 내일 첫 일정 한 줄(㉣).
//   ⏰ 마감 — 3일 안 법정일·기한 지난 사건·판정이 셈한 7일 안 기한(예전 아침알림 그대로) + 그 밖에(알림 묶음).
//  지키는 것:
//   · 매일 아침 6시(㉠ — 처음 8시, 세무사님 12-31 「비서실과 혁신실의 일일보고는 매일 아침 6시로 통일하라」. 혁신실 일일보고 = 이 글 「밤 점검」의 셀프혁신 줄), 주말·공휴일에도(㉥), 알릴 것이 없어도 한 줄은 보낸다(㉤ — 안 온 날이 고장인지 가릴 수 있게).
//   · 넥스(AI)는 부르지 않는다(㉦) — 모으고 줄 세우는 일은 GAS만으로(0원).
//   · 묶음 하나를 읽다가 오류가 나도 나머지는 보낸다. 못 읽은 묶음은 빈칸으로 넘기지 않고 「읽지 못함」이라고 적는다.
//   · 봇으로 나가는 글은 봇 거르개(tg_filter_)를 거친다 — 전화·주민번호·계좌·금액은 지우고 이름은 그대로.
//   · 봇이 실패하면 지금처럼 문자로(길이 한도 때문에 묶음마다 머리 줄과 첫 줄만).
//  봇에 「브리핑」이라고 보내면 같은 글을 그때 기준으로 다시 받는다(알림 묶음은 꺼내지 않고 보기만).

var BRF_HOUR_ = 6;                      // ㉠ 아침 6시
var BRF_SINCE_ = ' 0' + BRF_HOUR_ + ':00'; // 「새 알림」을 세는 시작 — 어제 브리핑 시각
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
    bad.push('· ⚠ ' + brfLabel_(it.label) + (it.team ? '(' + it.team + ')' : '') + ': ' + ((fl || first || '이상') + (fl && first && first.indexOf(fl) === -1 ? ' — ' + first : '')).slice(0, 110));
  });
  // ② 혼자 도는 점검(기한·미수·멈춘 사건·질문 정리·공유 정리·장부 건강)
  var aw = typeof awNightlyLast_ === 'function' ? awNightlyLast_() : null;
  if (!aw || !aw.at || String(aw.at).slice(0, 10) < yest) bad.push('· ⚠ 혼자 도는 점검: 어젯밤 돌지 않음(마지막 ' + (aw && aw.at ? String(aw.at).slice(0, 16) : '기록 없음') + ')');
  else {
    var errs = Object.keys(aw).filter(function (k) { return /오류$/.test(k); });
    if (errs.length) errs.forEach(function (k) { bad.push('· ⚠ 혼자 도는 점검(' + k.replace(/오류$/, '') + ', ' + og_nm_(OG_NIGHT_AW_[k.replace(/오류$/, '')] || 'cases') + '): ' + String(aw[k]).slice(0, 80)); });
    else okN++;
  }
  // ②-2 [2026-12-01 📊 무료 몫] 70% 넘은 몫·몫 오류만 한 줄씩(㉠), 모두 괜찮으면 「점검 n가지 정상」에 한 가지로 — 여유 요약(㉨)은 예산실 주간보고로 옮김(12-31)
  try {
    if (typeof uwBrief_ === 'function') { var uw = uwBrief_(today, yest); bad = bad.concat(uw.bad); if (!uw.bad.length) okN++; extra = extra.concat(uw.extra); }
  } catch (e) { bad.push('· ⚠ 📊 무료 몫: ' + brfErr_(e)); }
  // ②-4 [2026.12.25] 국세청이 새로 지운 예규가 지침·보고서에 쓰인 곳 — 이레 동안(NtsFind.js ntsMntcRefresh_)
  try {
    var nm = JSON.parse(PropertiesService.getScriptProperties().getProperty('NTM_USED') || 'null');
    if (nm && nm.at && Date.now() - new Date(nm.at + 'T00:00:00+09:00').getTime() < 7 * 86400000) (nm.used || []).slice(0, 4).forEach(function (u) { bad.push('· ⚠ 지워진 예규 ' + u.번호 + ' — ' + String(u.파일).slice(0, 40) + (u.폴더 ? '(' + String(u.폴더).slice(0, 20) + ')' : '') + (u.대신 ? ', 대신 ' + u.대신 : '')); });
  } catch (e) { }
  // ②-3 [2026.12.23 설정 탭 일소 — 세무사님 「권커푸배」] 끊긴 열쇠·문자 잔액 부족 — 고칠 때까지 날마다 「n일째」로(어제와 같아도 접지 않음, 맨 위)
  try {
    if (typeof envKeyStatus_ === 'function') {
      var ks = envKeyStatus_();
      ((ks && ks.rows) || []).forEach(function (r) {
        if (r.상태 === '끊김') bad.push('· ⚠ 🔑 ' + r.쓰임 + ' 끊김' + (r.끊긴날수 ? ' ' + r.끊긴날수 + '일째' : '') + ' — 설정 › 연결·열쇠 › 열쇠 관리에서 바꾸거나 「지금 다시 확인」');
        else if (r.이름 === 'SMS_BALANCE' && (r.상태 === '부족' || r.상태 === '주의')) bad.push('· ⚠ 🔑 ' + String(r.알림 || r.쓰임 || '문자 잔액').slice(0, 100));
      });
    }
  } catch (e) { bad.push('· ⚠ 🔑 열쇠 상태를 읽지 못함: ' + brfErr_(e)); }
  // ③ 밤사이(어제 저녁 6시 뒤) 새로 생긴 알림 — 종류별 건수
  var notices = typeof awNoticeList_ === 'function' ? awNoticeList_() : [];
  var fresh = notices.filter(function (x) { return x && String(x.at || '') >= yest + BRF_SINCE_; }); // 어제 아침 브리핑 뒤로 생긴 것(「그 밖에」와 겹치지 않게 여기 한 곳에서만)
  if (fresh.length) {
    var by = {}, order = [];
    fresh.forEach(function (x) { var k = String(x.kind || '알림'); if (!by[k]) { by[k] = []; order.push(k); } by[k].push(String(x.text || '')); });
    extra.push('· 새 알림 ' + fresh.length + '건: ' + order.map(function (k) { return k + ' ' + by[k].length; }).join(' · '));
  }
  // ④ 답하실 것(확인조치사항에서 세무사님 차례인 것)·확인 안 하신 알림
  var wait = [];
  try { var fu = followupGet_(); if (fu && !fu.error) { var mine = fu.asks || 0; /* [2026.12.31] 넥스 사건 메모는 빼고 답하실 것만 */ if (mine > 0) wait.push('답하실 것 ' + mine + '건'); } } catch (e) {}
  if (notices.length) wait.push('확인 안 하신 알림 ' + notices.length + '건');
  // [2026-12-03 셀프개선 장부] 밤사이 새로 생긴 급함 1이 있는 날만 한 줄
  try { var si = typeof si_briefLine_ === 'function' ? si_briefLine_() : ''; if (si) extra.push(si); } catch (e) {}
  try { var sv = typeof sv_briefLine_ === 'function' ? sv_briefLine_() : ''; if (sv) extra.push(sv); } catch (e) {} // [셀프혁신] 성적표 한 줄
  try { var orL = typeof or_briefLine_ === 'function' ? or_briefLine_() : ''; if (orL) extra.push(orL); } catch (e) {} // [2026-12-25 업무지시] 기한 지남·막힘·사흘 안 보신 것만
  try { var fm = typeof fm_briefLine_ === 'function' ? fm_briefLine_() : ''; if (fm) extra.push(fm); } catch (e) {} // [2026-12-24 빠른 자리] 목록 사본이 멈추거나 어긋난 날만
  try { var ts = typeof ts_briefLine_ === 'function' ? ts_briefLine_() : ''; if (ts) extra.push(ts); } catch (e) {} // [2026-12-24 1분 예약 줄이기] 바로 못 알아챈 서류가 있던 날만
  try { var ng = typeof nxGate_briefLine_ === 'function' ? nxGate_briefLine_() : ''; if (ng) extra.push('· ' + ng); } catch (e) {} // [2026-12-08 넥스 답 검문] 어제 답의 30% 넘게 걸린 날만 한 줄
  if (wait.length) extra.push('· ' + wait.join(' · ') + ' 대기');
  // [2026-12-31 진단 3차례] 일일점검 고장과 멈춤, 답을 기다리는 급한 알림(맨 위) — DiagNote.js
  var top = []; try { if (typeof dg_brief_ === 'function') { var dg = dg_brief_(); top = dg.top; bad = bad.concat(dg.bad); } } catch (e) { bad.push('· ⚠ 일일점검 결과를 읽지 못함: ' + brfErr_(e)); }
  var lines = bad.slice(0, 8);
  if (top.length) lines.unshift('· 🚨 답을 기다리는 급한 알림 ' + top.length + ': ' + top.join(' · '));
  if (okN) lines.push('· ' + (bad.length ? '그 밖 ' : '') + '점검 ' + okN + '가지 정상');
  return { head: '🌙 밤 점검 — ' + (bad.length ? '이상 ' + bad.length + '건' : '정상'), lines: lines.concat(extra), n: bad.length, quiet: !bad.length && !extra.length && !top.length, bad: bad, extra: extra, okN: okN, top: top };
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
  // [2026-12-23 차례 3] 창구 — 현금영수증 발급 대기·검토 기다림·입금 대기(EumDesk.js)
  try { var dk = typeof eumDeskBrief_ === 'function' ? eumDeskBrief_() : []; if (dk.length) { lines.push('· 창구: ' + dk.join(' · ')); n++; } } catch (e) { lines.push('· 창구를 읽지 못함: ' + brfErr_(e)); }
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
  var open = (cases || []).filter(function (c) { return !caseClosed_(c) && c.법정일; }); // [2026-12-31 위임전결규정] 「보류」 사건도 3일 안이면 싣는다(지난 것은 예전처럼 뺀다)
  var overdue = open.filter(function (c) { return c.상태 !== '보류' && c.법정일 < today; }).sort(function (a, b) { return String(a.법정일).localeCompare(String(b.법정일)); });
  var soon = open.filter(function (c) { return c.법정일 >= today && c.법정일 <= in3; }).sort(function (a, b) { return String(a.법정일).localeCompare(String(b.법정일)); });
  var dls = []; try { dls = typeof awDeadlineLines_ === 'function' ? awDeadlineLines_(7) : []; } catch (e) { dls = []; }
  var nm = function (c) { return md(c.법정일) + ' ' + String(c.사건명 || c.고객명 || '').slice(0, 30) + (c.상태 === '보류' ? '(보류)' : ''); };
  var law = [], lawErr = ''; try { law = typeof or_lawStuck_ === 'function' ? or_lawStuck_() : []; } catch (e) { lawErr = brfErr_(e); }
  if (law.length) lines.push('· ⚠ 막힌 법정기한 일: ' + law.join(', '));
  if (lawErr) { law = ['업무지시 장부를 읽지 못함: ' + lawErr]; lines.push('· ⚠ ' + law[0]); }
  if (soon.length) soon.slice(0, 5).forEach(function (c) { lines.push('· 3일 안: ' + nm(c)); });
  if (soon.length > 5) lines.push('· … 3일 안 그 밖 ' + (soon.length - 5) + '건');
  if (overdue.length) overdue.slice(0, 5).forEach(function (c) { lines.push('· ⚠ 기한 지남: ' + nm(c)); });
  if (overdue.length > 5) lines.push('· … 기한 지난 것 그 밖 ' + (overdue.length - 5) + '건');
  if (dls.length) { lines.push('· 7일 안 기한 ' + dls.length + '건'); dls.slice(0, 6).forEach(function (t) { lines.push('   ' + String(t).slice(0, 90)); }); }
  var n = soon.length + overdue.length + dls.length + law.length;
  return { head: '⏰ 마감' + (n ? ' ' + n + '건' : ' — 3일 안 마감·기한 지난 것 없음'), lines: lines, n: n, quiet: !n, soon: soon.map(nm), overdue: overdue.map(nm), dls: dls, law: law };
}

// 묶음 하나를 안전하게 — 오류가 나면 「읽지 못함」으로 적는다(빈칸으로 넘기지 않음)
function brfPart_(name, fn) {
  try { return fn(); } catch (e) { return { head: name + ' — 읽지 못함', lines: ['· ' + brfErr_(e)], n: 0, failed: true }; }
}

// 브리핑 글 만들기 — opt.take: 알림 묶음(그 밖에)을 꺼내 비운다(아침 보내기만. 봇 「브리핑」 명령은 보기만)
// ---------- 휴대폰용으로 다시 짜기 ----------
// [2026-12-23 넥스 봇 글 재검토] 「알림내용까지 검토해야」 → 「권커푸배」 — 묶음 함수들이 낸 줄(원시)은 그대로 두고, 보내기 직전에 15줄 안으로 다시 짠다.
//  차례 ㉥: 할 일 → 마감 → 일정 → 기장·위하고 → 경고 → 시스템 한 줄. 밤 점검은 어제 브리핑과 같은 줄을 「어제와 같음 n」으로 접고 새것·바뀐 것만 적는다.
var BRF_PREV_PROP_ = 'BRF_PREV', BRF_MAX_LINES_ = 15;
// 휴대폰에서 뜻이 없는 글자 빼기 — 요청·장부 번호, 표시 수, 화면 길, 앞머리 그림
function brfClean_(l) {
  return String(l || '').replace(/^[\s·\-]+/, '').replace(/^[⚠△⛔📊🌱🛠💬\uFE0F\s]+/u, '')
    .replace(/\s*\(\s*설정\s*›[^()]*\)/g, '').replace(/\[확인 필요\]\s*\d*(?:곳|건)?/g, '').replace(/\b[RS]-?\d{4,}\b/g, '').replace(/(^|\s)#\d+\b/g, '$1')
    .replace(/\(\s*[·,\s]*\)/g, '').replace(/[ \t]{2,}/g, ' ').replace(/\s*[·—:]\s*$/, '').trim();
}
// 어제와 견줄 열쇠 — 날마다 저절로 바뀌는 날짜·지난 시간은 빼고 본다(「…137시간 안 돎」과 「…161시간 안 돎」은 같은 일)
function brfKey_(l) {
  return brfClean_(l).replace(/\d{4}-\d{2}-\d{2}|\d{2}-\d{2}(?!\d)/g, '').replace(/\d{1,2}:\d{2}/g, '').replace(/\d+(?:\.\d+)?\s*(?:일째|일 전|일|시간|분|초)/g, '#').replace(/\s+/g, '').slice(0, 60);
}
function brfCut_(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+$/, '') + '…' : s; }
function brfJoin_(a, max, total) { // 들어가는 만큼만 잇고 나머지는 「외 n」
  var out = [], len = 0; a.every(function (x) { if (out.length && len + x.length > max) return false; out.push(brfCut_(x, max)); len += x.length + 3; return true; });
  var left = (total == null ? a.length : total) - out.length; return out.join(' · ') + (left > 0 ? ' 외 ' + left : '');
}
function brfCompose_(title, P, queued, today, yest, take) {
  var night = P[0], todo = P[1], sch = P[2], dl = P[3], bk = P[4], wh = P[5];
  var failed = P.filter(function (p) { return p.failed; });
  var items = function (p) { return (p.lines || []).filter(function (l) { return !/^\s{2,}/.test(l) && !/^·\s*…/.test(l); }).map(brfClean_).filter(Boolean); };
  // 밤 점검 — 어제 아침과 견줌
  var pr = PropertiesService.getScriptProperties(), st = {}; try { st = JSON.parse(pr.getProperty(BRF_PREV_PROP_) || '{}') || {}; } catch (e) { st = {}; }
  var prevKeys = st.d === today ? (st.prev || []) : (st.keys || []);
  var bad = night.failed ? [] : (night.bad || []), extra = night.failed ? [] : (night.extra || []).filter(function (l) { return !/^\s/.test(l); });
  var keep = function (l) { return /^· ⚠ 📊/.test(l); }; // 무료 몫 경고(넘으면 멈추는 것)는 날마다 보인다
  // [2026.12.23] 끊긴 열쇠·문자 잔액은 접지도 않고 경고 줄에 묻지도 않음 — 맨 위 「🔑」 줄로 따로
  var keyWarn = bad.filter(function (l) { return /^· ⚠ 🔑/.test(l); }).map(function (l) { return brfClean_(l.replace(/^· ⚠ 🔑\s*/, '')); }); // brfClean_의 그림 글자 거르기가 🔑 반쪽을 남겨 먼저 뗌
  bad = bad.filter(function (l) { return !/^· ⚠ 🔑/.test(l); });
  var same = 0, warn = [], fresh = [];
  bad.forEach(function (l) { if (keep(l) || prevKeys.indexOf(brfKey_(l)) === -1) warn.push(brfClean_(l)); else same++; });
  extra.forEach(function (l) { if (prevKeys.indexOf(brfKey_(l)) === -1) fresh.push(brfClean_(l)); else same++; });
  if (take) { try { pr.setProperty(BRF_PREV_PROP_, JSON.stringify({ d: today, keys: bad.concat(extra).map(brfKey_).slice(0, 40), prev: prevKeys })); } catch (e) {} }
  var nightDone = ''; try { nightDone = typeof tg_nightBrief_ === 'function' ? tg_nightBrief_(yest) : ''; } catch (e) { nightDone = ''; }
  var build = function (k) { // k = 할 일·일정에서 따로 적는 줄 수
    var out = [title];
    if ((night.top || []).length) out.push('🚨 답을 기다리는 급한 알림 ' + night.top.length + ': ' + brfJoin_(night.top, 200)); // 답하실 때까지 맨 위
    if (keyWarn.length) out.push('🔑 고칠 때까지 날마다 ' + keyWarn.length + ': ' + brfJoin_(keyWarn.map(function (t) { return brfCut_(t.replace(/ — 설정 › .*$/, ''), 70); }), 150) + ' (설정 › 연결·열쇠 › 열쇠 관리)');
    if (!todo.failed && !todo.quiet) {
      var eum = (todo.lines || []).filter(function (l) { return /이음챗 답 기다리는/.test(l); })[0], ti = items(todo).filter(function (t) { return !/이음챗 답 기다리는/.test(t); });
      var en = eum ? Number((/방 (\d+)/.exec(eum) || [])[1]) || 0 : 0, tn = Math.max((todo.n || 0) - en, ti.length);
      if (ti.length) { out.push('📌 오늘 할 일 ' + tn + (k ? '' : ' — ' + brfJoin_(ti, 90, tn))); if (k) { ti.slice(0, k).forEach(function (t, i) { out.push('· ' + brfCut_(t, 60) + (i === Math.min(k, ti.length) - 1 && tn > i + 1 ? ' 외 ' + (tn - i - 1) : '')); }); } }
      if (eum) out.push('💬 ' + brfCut_(brfClean_(eum), 110));
    }
    if (!dl.failed && !dl.quiet) {
      if ((dl.law || []).length) out.push('⚠ 막힌 법정기한 일 ' + dl.law.length + ': ' + brfJoin_(dl.law, 300)); // 풀릴 때까지 날마다
      if ((dl.soon || []).length) out.push('⏰ 3일 안 마감 ' + dl.soon.length + ': ' + brfJoin_(dl.soon, 90));
      if ((dl.overdue || []).length) out.push('⚠ 기한 지남 ' + dl.overdue.length + ': ' + brfJoin_(dl.overdue, 70));
      if ((dl.dls || []).length) out.push('⏰ 7일 안 기한 ' + dl.dls.length + ': ' + brfJoin_(dl.dls.map(function (t) { return brfClean_(t); }), 90));
    }
    if (!sch.failed) {
      var si = items(sch), next = si.filter(function (t) { return /^내일 첫 일정/.test(t); })[0], now = si.filter(function (t) { return !/^내일 첫 일정/.test(t); });
      if (now.length) { out.push('📅 오늘 일정' + (sch.n ? ' ' + sch.n : '') + (k ? '' : ' — ' + brfJoin_(now, 90))); if (k) now.slice(0, k).forEach(function (t, i) { out.push('· ' + brfCut_(t, 60) + (i === Math.min(k, now.length) - 1 && now.length > i + 1 ? ' 외 ' + (now.length - i - 1) : '')); }); if (next) out.push('· ' + brfCut_(next, 60)); }
      else out.push('📅 일정 없음' + (next ? ' · ' + brfCut_(next, 60) : ''));
    }
    if (!bk.failed && !bk.quiet) out.push(bk.head.replace(/건$/, '') + ' — ' + brfJoin_(items(bk), 110));
    if (!wh.failed && !wh.quiet) out.push(brfCut_(wh.head.replace(/\(읽은 때.*$/, ''), 30) + ' — ' + brfJoin_((wh.lines || []).map(brfClean_).filter(Boolean), 100));
    failed.forEach(function (p) { out.push('⚠ ' + brfCut_(p.head + ': ' + brfClean_(p.lines[0]), 90)); }); // 못 읽은 묶음은 접지 않는다
    if (warn.length) out.push('⚠ 경고 ' + warn.length + ': ' + brfJoin_(warn.map(function (t) { return brfCut_(t, 70); }), 150));
    if (nightDone) out.push('🤖 ' + nightDone);
    var sys = []; if (fresh.length) sys.push('새로 ' + fresh.length + '(' + brfJoin_(fresh.map(function (t) { return brfCut_(t, 60); }), 120) + ')'); if (same) sys.push('어제와 같음 ' + same); if (!night.failed && night.okN) sys.push('정상 ' + night.okN);
    if (sys.length) out.push('🧰 시스템: ' + sys.join(' · '));
    if (queued.length) out.push('📨 그 밖에 ' + queued.length + ': ' + brfJoin_(queued.map(function (t) { return brfCut_(brfClean_(String(t).replace(/^\d{2}-\d{2} \d{2}:\d{2} /, '')), 60); }), 120));
    return out;
  };
  var lines = []; [3, 2, 0].some(function (k) { lines = build(k); return lines.length <= BRF_MAX_LINES_; }); // 0 = 할 일·일정을 한 줄에 이어 적음
  return lines.join('\n');
}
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
  // 「밤사이 새 알림」에 이미 센 것은 「그 밖에」에서 뺀다(같은 글이 두 곳에 나오던 것)
  var rest = queued; try { var nt = (typeof awNoticeList_ === 'function' ? awNoticeList_() : []).filter(function (x) { return x && String(x.at || '') >= yest + BRF_SINCE_; }).map(function (x) { return String(x.text || '').slice(0, 60); }).filter(Boolean); rest = queued.filter(function (t) { return !nt.some(function (s) { return String(t).indexOf(s) !== -1; }); }); } catch (e) { rest = queued; }
  var title = '☀ 아침 브리핑 ' + today.slice(5) + '(' + BRF_DAYS_[new Date(today + 'T12:00:00+09:00').getUTCDay()] + ')'; // 한국 날짜의 요일(낮 12시는 세계 표준시로도 같은 날)
  var allQuiet = parts.every(function (p) { return p.quiet && !p.failed; }) && !queued.length;
  var text, sms;
  if (allQuiet) { // ㉤ 알릴 것이 없어도 한 줄은 보낸다
    text = title + '\n밤 점검 정상 · 할 일 없음 · 일정 없음 · 3일 안 마감 없음';
    sms = text;
  } else {
    text = brfCompose_(title, parts, rest, today, yest, !!opt.take);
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
    var tr = tg_send_(b.text, { topic: 'work', alert: { lines: BRF_MAX_LINES_, chars: 1400 }, buttons: [[tg_openBtn_('')]] });
    if (tr.ok) return { sent: 'telegram', allQuiet: b.allQuiet };
  }
  if (!smsReady) { // 봇도 문자도 안 됨 — 꺼낸 묶음을 되돌려 놓아 다음 아침에 다시
    try { withLockStrict_(5000, function () { var q = []; try { q = JSON.parse(props.getProperty(NOTIFY_DIGEST_PROP_) || '[]'); } catch (e) { q = []; } props.setProperty(NOTIFY_DIGEST_PROP_, JSON.stringify(b.queued.concat(q).slice(-30))); }); } catch (e) {}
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
  ScriptApp.newTrigger('sendDailyDeadlineDigest').timeBased().everyDays(1).atHour(BRF_HOUR_).nearMinute(15).create();
  p.setProperty(BRF_HOUR_PROP_, String(BRF_HOUR_));
  return true;
}
