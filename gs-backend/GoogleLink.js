// ============================================================
// [2026-12-24] 구글 할 일·달력·메일 ↔ 사건 — 계획서 총괄관리자/_기록/구글_할일달력메일_잇기_계획서_20261224.html
//  세무사님 「먼저할 것 1,2,4는 하자」 → 「화상상담도 이번에 만들자. 나머지는 모두 권장대로」
//   할 일  사건 하위업무 ↔ 구글 할 일 목록 「넥스 사건」(기본 목록은 안 건드림). 휴대폰에서 완료·날짜·이름을 고치면 사건도 따라간다.
//          지우신 것은 하위업무를 지우지 않고 텔레그램으로 여쭌다. 목록에 새로 적으신 것은 고객 이름이 있으면 어느 사건인지 여쭌다.
//   달력   지우고 새로 만들던 것 → 바뀐 것만 고친다(덧붙이신 메모·알림이 남음). 「다음할일」은 옮기시면 사건 날짜도 따라가고,
//          법정기한·셈한 기한은 제자리로 돌리고 알린다(지우시면 다시 올리고 알림). 직접 넣으신 일정·예약 달력은 안 건드린다.
//   메일   진행 사건 고객 이름이 있는 새 메일 첨부 → 텔레그램 단추를 누르셔야 「제출자료」로. 본문을 AI에 보내지 않는다(0원).
//  스위치는 셋 따로(스크립트 속성 GL_ON = task,cal,mail 가운데 켠 것). 처음엔 모두 꺼짐 — 꺼진 것은 예전 방식 그대로.
//  짝 기록은 드라이브 _AI대화기록/_구글잇기_<할일|달력|메일>.json — 마지막으로 맞춘 값을 적어 두고, 그 값에서 달라진 쪽만 옮긴다.
//  양쪽이 다 바뀌었으면 나중 것을 따르고 앞 값은 작업일지에 남긴다.
// ============================================================
var GL_LIST_ = '넥스 사건', GL_KINDS_ = ['task', 'cal', 'mail'], GL_NAMES_ = { task: '할 일', cal: '달력', mail: '메일 첨부' };
var GL_FILES_ = { task: '_구글잇기_할일.json', cal: '_구글잇기_달력.json', mail: '_구글잇기_메일.json' };
var GL_CAL_FRESH_MS_ = 10 * 60000; // 방금 올린 일정은 찾기에 늦게 잡힌다 — 그동안은 「지우셨다」로 보지 않음

function glOnList_() { return String(PropertiesService.getScriptProperties().getProperty('GL_ON') || '').split(',').map(function (s) { return s.trim(); }).filter(function (k) { return GL_KINDS_.indexOf(k) !== -1; }); }
function glOn_(kind) { try { return glOnList_().indexOf(kind) !== -1; } catch (e) { return false; } }

// ---------- 짝 기록 ----------
function glFile_(kind) {
  var folder = ai_convFolder_(), it = folder.getFilesByName(GL_FILES_[kind]);
  return it.hasNext() ? it.next() : folder.createFile(GL_FILES_[kind], '{}', 'application/json');
}
// 읽지 못하면 던진다 — 빈 기록으로 알고 할 일·일정을 한 벌 더 만드는 일이 없게
function glLoad_(kind) {
  var t = glFile_(kind).getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, ''), d;
  try { d = t.trim() ? JSON.parse(t) : {}; } catch (e) { throw new Error('구글 잇기 기록(' + GL_NAMES_[kind] + ')을 읽지 못했습니다: ' + e.message); }
  d.map = d.map || {}; d.offers = d.offers || {};
  return d;
}
function glSave_(kind, d) {
  var cut = Date.now() - 30 * 86400000;
  Object.keys(d.offers || {}).forEach(function (k) { if (Number(d.offers[k].at) < cut) delete d.offers[k]; }); // 한 달 지난 물음은 지움
  glFile_(kind).setContent(JSON.stringify(d));
}
// 같은 갈래를 둘이 함께 고치지 않게. 못 쥐면 null
function glLease_(kind, waitMs) {
  var until = Date.now() + (waitMs || 0), l;
  for (;;) { l = runLease_('gl_run_' + kind, 300); if (l.ok) return l; if (Date.now() >= until) return null; Utilities.sleep(700); }
}

// ---------- 사건 쪽 도우미 ----------
function glYmd_(s) { s = String(s || '').trim().slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
function glDateOf_(d) { return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd'); }
function glMd_(ymd) { return ymd ? Number(ymd.slice(5, 7)) + '월 ' + Number(ymd.slice(8, 10)) + '일' : '날짜 없음'; }
function glCaseLabel_(c) { return String(c.사건명 || c.고객명 || '').split('_').slice(0, 2).filter(Boolean).join(' ').slice(0, 40); }
function glTime_(v) { var n = v instanceof Date ? v.getTime() : Date.parse(String(v || '')); return isNaN(n) ? 0 : n; }
// 주민번호·금액은 구글 할 일 글에 싣지 않는다
function glSafe_(s) {
  return String(s || '').replace(/\d{6}\s*-\s*\d{7}/g, '(번호)').replace(/\d[\d,]*(?:\.\d+)?\s*(?:억|천만|백만|만)(?:\s*\d[\d,]*\s*(?:천만|백만|만|천)?)*\s*원?/g, '(금액)').replace(/\d[\d,]{3,}\s*원/g, '(금액)').replace(/\s+/g, ' ').trim().slice(0, 200);
}
function glLive_(c) { return !!(c && c.id) && !caseClosed_(c) && !(typeof awVirtual_ === 'function' && awVirtual_(c)); }
function glNodes_(c) { var out = []; (function walk(ns) { (ns || []).forEach(function (n) { if (n && n.id) out.push(n); walk(n && n.children); }); })(c.하위업무); return out; }
function glCases_() { var r = work_getCases({}); if (!r || !Array.isArray(r.cases) || !r.cases.length) throw new Error('사건 목록을 읽지 못했습니다'); return r.cases; }

// 사건 한 줄에 한꺼번에 적는다 — nodes [{id,set}] · dues [{id,dueDate}](작업일지 「다음할일」 날짜) · logs [글]. 못 적으면 던짐(다음 차례에 다시)
function glApply_(caseId, p) {
  var r = withLock_(8000, function () {
    var sheet = work_getSheet_(), col = work_colMap_(sheet.getDataRange().getValues()[0]), found = work_findCaseRow_(sheet, col, caseId);
    if (!found) return { success: true, gone: true };
    var before; try { before = work_calSig_(work_readRow_(col, found.row.slice())); } catch (e) { before = undefined; }
    var tree = work_loadTree_(found.row, col), log = work_cellRead_(caseId, '작업일지', found.row[col.작업일지], true);
    (p.nodes || []).forEach(function (x) { work_walkTree_(tree, x.id, function (ns, i) { Object.keys(x.set).forEach(function (k) { ns[i][k] = x.set[k]; }); return true; }); });
    (p.dues || []).forEach(function (x) { log.forEach(function (e) { if (glLogKey_(e) === x.id) e.dueDate = x.dueDate; }); });
    (p.logs || []).forEach(function (t, i) { log.push({ id: 'log_' + (Date.now() + i), date: caseProcToday_(), text: t, dueDate: '' }); });
    var st = work_cellStore_(caseId, '작업일지', log, found.row[col.작업일지]); if (st.error) return { success: false, message: st.error };
    sheet.getRange(found.rowIndex, col.작업일지 + 1).setValue(st.text);
    work_calLater_(work_readRow_(col, work_saveTree_(sheet, found.rowIndex, col, tree)), before);
    return { success: true };
  });
  if (!r || !r.success) throw new Error((r && (r.message || r.error)) || '사건에 적지 못했습니다');
  return r;
}
function glSay_(text, buttons) {
  if (typeof tg_ready_ !== 'function' || !tg_ready_()) return false;
  var r = tg_send_(text, { buttons: buttons || [], silent: tg_quiet_() });
  return !!(r && r.ok);
}
function glKey_() { return Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 5); }

// ============================================================
// 할 일
// ============================================================
function glTaskTitle_(c, n) { return glSafe_(glCaseLabel_(c) + ' — ' + String(n.title || '')); }
// 휴대폰에서 읽은 제목 → 하위업무 이름(앞의 「○○ 양도 — 」는 뗌)
function glTaskName_(title, label) { var s = String(title || '').trim(), head = glSafe_(label) + ' — '; return s.indexOf(head) === 0 ? s.slice(head.length).trim() : s; }
function glTaskList_(d, create) {
  var page = '', hit = '', same = false; // 목록 이름을 바꾸셨어도 같은 목록이면 그대로 쓴다
  do { var o = { maxResults: 100 }; if (page) o.pageToken = page; var r = Tasks.Tasklists.list(o); (r.items || []).forEach(function (x) { if (x.id === d.list) same = true; if (!hit && x.title === GL_LIST_) hit = x.id; }); page = r.nextPageToken || ''; } while (page && !same);
  if (same) return d.list;
  if (!hit && create) hit = Tasks.Tasklists.insert({ title: GL_LIST_ }).id;
  if (hit && hit !== d.list) { d.list = hit; d.map = {}; d.since = 0; } // 새 목록이면 처음부터 잇는다
  return hit;
}
function glTaskChanged_(listId, since) {
  var out = {}, page = '', n = 0;
  do {
    var o = { maxResults: 100, showCompleted: true, showHidden: true, showDeleted: true };
    if (since) o.updatedMin = new Date(since - 120000).toISOString();
    if (page) o.pageToken = page;
    var r = Tasks.Tasks.list(listId, o);
    (r.items || []).forEach(function (t) { out[t.id] = t; });
    page = r.nextPageToken || '';
  } while (page && ++n < 30);
  if (page) throw new Error('할 일이 너무 많아 끝까지 읽지 못했습니다'); // 덜 읽고 맞추면 지운 것으로 잘못 본다
  return out;
}
function glTaskSync_(d, cases, deadline) {
  var began = Date.now(), listId = glTaskList_(d, false);
  if (!listId) { glSetOn_('task', false); glSay_('구글 할 일 목록 「' + GL_LIST_ + '」이 없어져 할 일 잇기를 껐습니다. 사건의 하위업무는 그대로입니다. 설정에서 다시 켜실 수 있습니다.'); return { off: true }; }
  var remote = glTaskChanged_(listId, d.since), res = { up: 0, down: 0, gone: 0, asked: 0, left: 0 }, seen = {}, known = {}, goneAsk = [];
  Object.keys(d.map).forEach(function (id) { known[d.map[id].t] = id; });
  Object.keys(d.offers).forEach(function (k) { known[d.offers[k].t] = known[d.offers[k].t] || '?'; });
  (d.kept || []).forEach(function (t) { known[t] = known[t] || '?'; });

  cases.forEach(function (c) {
    if (!glLive_(c)) return;
    var label = glCaseLabel_(c), ap = { nodes: [], logs: [] }, after = [];
    glNodes_(c).forEach(function (n) {
      seen[n.id] = true;
      var L = d.map[n.id], now = { title: glTaskTitle_(c, n), due: glYmd_(n.dueDate), done: n.status === '완료' };
      if (!L) {
        if (now.done || !String(n.title || '').trim()) return;
        if (Date.now() > deadline) { res.left++; return; } // 많으면 다음 차례에 이어서
        var body = { title: now.title }; if (now.due) body.due = gtaskDue_(now.due);
        d.map[n.id] = { c: c.id, t: Tasks.Tasks.insert(body, listId).id, title: now.title, due: now.due, done: false }; res.up++;
        return;
      }
      if (L.gone) return; // 할 일에서 지우셨고 하위업무는 두기로 한 것
      var t = remote[L.t];
      if (t && t.deleted) { L.gone = Date.now(); if (!now.done) goneAsk.push({ c: c, n: n }); return; }
      var far = t ? { title: String(t.title || '').trim() || L.title, due: glYmd_(t.due), done: t.status === 'completed' } : { title: L.title, due: L.due, done: !!L.done };
      var farLater = !!t && glTime_(t.updated) >= glTime_(c.수정일), set = {}, patch = {}, next = { title: L.title, due: L.due, done: !!L.done };
      ['title', 'due', 'done'].forEach(function (k) {
        var fc = far[k] !== next[k], nc = now[k] !== next[k];
        if (!fc && !nc) return;
        if (far[k] === now[k]) { next[k] = now[k]; return; }
        if (fc && (!nc || farLater)) {
          next[k] = far[k];
          if (k === 'title') { set.title = glTaskName_(far.title, label) || n.title; patch.title = glSafe_(label + ' — ' + set.title); next.title = patch.title; if (patch.title === far.title) delete patch.title; }
          if (k === 'due') set.dueDate = far.due;
          if (k === 'done') set.status = far.done ? '완료' : '대기';
          var was = k === 'title' ? '이름(전: ' + n.title + ')' : k === 'due' ? '마감 ' + glMd_(far.due) + '(전: ' + glMd_(now.due) + ')' : '';
          ap.logs.push('[구글 할 일] ' + String(k === 'title' ? set.title : n.title).slice(0, 60) + ' — ' + (k === 'done' ? (far.done ? '휴대폰에서 완료' : '휴대폰에서 완료를 풂') : '휴대폰에서 고침: ' + was));
        } else {
          next[k] = now[k];
          if (k === 'title') patch.title = now.title;
          if (k === 'due') patch.due = now.due ? gtaskDue_(now.due) : null;
          if (k === 'done') { patch.status = now.done ? 'completed' : 'needsAction'; if (!now.done) patch.completed = null; }
          if (fc) ap.logs.push('[구글 할 일] ' + String(n.title).slice(0, 60) + ' — 넥스에서 나중에 고친 것을 따름(휴대폰 값: ' + (k === 'due' ? glMd_(far.due) : k === 'done' ? (far.done ? '완료' : '미완료') : far.title) + ')');
        }
      });
      if (Object.keys(set).length) { ap.nodes.push({ id: n.id, set: set }); res.down++; }
      after.push(function () {
        if (Object.keys(patch).length) { Tasks.Tasks.patch(patch, listId, L.t); res.up++; }
        L.title = next.title; L.due = next.due; L.done = next.done;
      });
    });
    if (ap.nodes.length || ap.logs.length) glApply_(c.id, ap);
    after.forEach(function (f) { f(); });
  });

  // 하위업무가 없어졌거나 사건이 끝난 것 — 남은 할 일만 뺀다(끝낸 할 일은 구글에 그대로)
  Object.keys(d.map).forEach(function (id) {
    if (seen[id]) return;
    var L = d.map[id], t = remote[L.t];
    if (!L.gone && !L.done && !(t && (t.deleted || t.status === 'completed'))) { try { Tasks.Tasks.remove(listId, L.t); } catch (e) { if (!/not found|404/i.test(String(e && e.message))) throw e; } res.gone++; }
    delete d.map[id];
  });

  // 지우신 것 — 한꺼번에 많으면 하나씩 묻지 않고 한 줄로
  if (goneAsk.length > 5) glSay_('구글 할 일에서 ' + goneAsk.length + '개를 지우셨습니다. 사건의 하위업무는 그대로 두었습니다.');
  else goneAsk.forEach(function (g) {
    var k = glKey_(); d.offers[k] = { kind: 'gone', at: Date.now(), c: [g.c.id], node: g.n.id, title: String(g.n.title || '') };
    if (glSay_('구글 할 일에서 지우셨습니다: ' + glTaskTitle_(g.c, g.n) + '\n사건의 하위업무는 남아 있습니다.', [[{ text: '하위업무도 지우기', data: 'gl:g:' + k + ':0' }, { text: '그대로 두기', data: 'gl:g:' + k + ':x' }]])) res.asked++;
  });
  // 목록에 새로 적으신 것 — 진행 사건 고객 이름이 들어 있을 때만 여쭌다
  Object.keys(remote).forEach(function (tid) {
    var t = remote[tid];
    if (known[tid] || t.deleted || t.status === 'completed' || Object.keys(d.map).some(function (id) { return d.map[id].t === tid; })) return;
    var hit = glCasesNamed_(cases, t.title); if (!hit.length) return;
    var k = glKey_(); d.offers[k] = { kind: 'new', at: Date.now(), t: tid, title: String(t.title || ''), due: glYmd_(t.due), c: hit.map(function (c) { return c.id; }) };
    if (glSay_('구글 할 일에 새로 적으신 것: ' + glSafe_(t.title) + (t.due ? ' (' + glMd_(glYmd_(t.due)) + ')' : '') + '\n넣을 사건을 고르세요.', hit.map(function (c, i) { return [{ text: glCaseLabel_(c) + '에 넣기', data: 'gl:n:' + k + ':' + i }]; }).concat([[{ text: '그대로 두기', data: 'gl:n:' + k + ':x' }]]))) res.asked++;
    else delete d.offers[k];
  });
  d.since = began;
  return res;
}
// 글에 고객·납세자 이름이 든 진행 사건(넷까지). 두 글자 이름은 다른 낱말에 섞여 있기 쉬워 앞뒤가 떨어져 있을 때만
function glCasesNamed_(cases, text) {
  var s = ' ' + String(text || '') + ' ', bare = s.replace(/\s+/g, '');
  return cases.filter(function (c) {
    return glLive_(c) && [c.고객명, c.납세자].some(function (nm) {
      nm = String(nm || '').replace(/\s+/g, ''); if (nm.length < 2) return false;
      if (nm.length > 2) return bare.indexOf(nm) !== -1;
      var i = s.indexOf(nm); return i > 0 && !/[가-힣]/.test(s.charAt(i - 1)) && (!/[가-힣]/.test(s.charAt(i + 2)) || s.charAt(i + 2) === '님');
    });
  }).slice(0, 4);
}

// ============================================================
// 달력
// ============================================================
function glLogKey_(e) { return String((e && (e.id || (String(e.date || '') + String(e.text || '').slice(0, 30)))) || ''); }
// 이 사건이 달력에 올릴 것 — fixed 는 옮기실 수 없는 것(법정기한·셈한 기한)
function glCalWant_(c) {
  if (String(c.상태 || '').trim() === '취소' || (typeof awVirtual_ === 'function' && awVirtual_(c))) return [];
  var head = '[NX] ' + (c.상태 === '보류' ? '[보류] ' : '') + (c.사건명 || c.고객명 || '') + ' — ', out = [], has = {};
  var add = function (key, title, date, fixed) { date = glYmd_(date); if (!date || has[key]) return; has[key] = 1; out.push({ key: key, title: head + title, date: date, fixed: !!fixed }); };
  add('law', '법정기한', c.법정일, true);
  if (!glOn_('task')) glNodes_(c).forEach(function (n) { add('sub:' + n.id, String(n.title || '').slice(0, 60), n.dueDate); }); // 할 일 잇기가 켜지면 하위업무는 구글 할 일로만
  (c.작업일지 || []).forEach(function (e) { if (e) add('log:' + glLogKey_(e), '다음할일: ' + String(e.text || '').slice(0, 50), e.dueDate); });
  if (!caseClosed_(c)) ((caseProcLoad_(c.id) || {}).autoDeadlines || []).forEach(function (a) { if (a && a.날짜 && a.날짜 !== c.법정일) add('auto:' + String(a.이름 || '기한').slice(0, 40), String(a.이름 || '기한').slice(0, 40) + (a.잠정 ? '(잠정)' : ''), a.날짜, true); });
  return out;
}
function glCalEvents_(cal) {
  var a = new Date(), b = new Date(); a.setFullYear(a.getFullYear() - 1); b.setFullYear(b.getFullYear() + WORK_CALENDAR_SEARCH_HORIZON_YEARS_);
  return cal.getEvents(a, b, { search: 'NX' }).map(function (ev) {
    var m = /\[NX:work:([^\]]+)\]/.exec(String(ev.getDescription() || ''));
    return { ev: ev, id: ev.getId(), c: m ? m[1] : '', title: ev.getTitle(), date: glEvDate_(ev) };
  });
}
function glEvDate_(ev) { return glDateOf_(ev.isAllDayEvent() ? ev.getAllDayStartDate() : ev.getStartTime()); }
// 찾기에 안 잡힌 일정이 정말 없는지 — 글을 고치셔서 안 잡혔을 뿐이면 그 날짜 칸에 있다
function glCalFind_(cal, L) {
  try {
    var hit = cal.getEventsForDay(new Date(L.d + 'T00:00:00')).filter(function (e) { return e.getId() === L.e; })[0];
    if (!hit && Date.now() - Number(L.at || 0) < GL_CAL_FRESH_MS_) hit = cal.getEventById(L.e);
    return hit ? { ev: hit, id: L.e, title: hit.getTitle(), date: glEvDate_(hit) } : null;
  } catch (e) { throw new Error('달력을 읽지 못했습니다: ' + (e && e.message || e)); }
}
function glCalOne_(d, c, cal, events, notes) {
  var old = d.map[c.id] || {}, neu = {}, want = glCalWant_(c), tag = '[NX:work:' + c.id + ']', label = glCaseLabel_(c);
  var mine = events.filter(function (x) { return x.c === c.id || Object.keys(old).some(function (k) { return old[k].e === x.id; }); }), used = {}, ap = { nodes: [], dues: [], logs: [] };
  var floor = new Date(); floor.setMonth(floor.getMonth() - 11); floor = glDateOf_(floor); // 1년 넘게 지난 날짜는 찾기 밖 — 「지우셨다」로 보지 않음
  var setDate = function (w, date, why) {
    if (w.key.indexOf('sub:') === 0) ap.nodes.push({ id: w.key.slice(4), set: { dueDate: date } }); else ap.dues.push({ id: w.key.slice(4), dueDate: date });
    ap.logs.push('[달력] ' + w.title.split(' — ').slice(1).join(' — ') + ' — ' + why);
  };
  var make = function (w) { var ev = cal.createAllDayEvent(w.title, new Date(w.date + 'T00:00:00'), { description: tag }); try { ev.addPopupReminder(900); } catch (e) {} neu[w.key] = { e: ev.getId(), d: w.date, t: w.title, at: Date.now() }; };
  want.forEach(function (w) {
    var L = old[w.key], x = L ? mine.filter(function (m) { return m.id === L.e; })[0] || glCalFind_(cal, L)
      : mine.filter(function (m) { return !used[m.id] && m.title === w.title && m.date === w.date && !Object.keys(old).some(function (k) { return old[k].e === m.id; }); })[0]; // 예전에 만든 일정은 새로 만들지 않고 이어 씀
    if (!x) {
      if (L && L.d === w.date && w.date >= floor) {
        if (!w.fixed) { setDate(w, '', '달력에서 지우셔서 날짜만 비움(전: ' + glMd_(w.date) + ')'); return; }
        notes.push(label + ' ' + w.title.split(' — ').slice(1).join(' — ') + ' ' + glMd_(w.date) + ' — 지우셔서 다시 올렸습니다');
      }
      make(w); return;
    }
    used[x.id] = 1;
    var base = L || { e: x.id, d: x.date, t: x.title }, date = w.date, moved = x.date !== base.d;
    if (moved && w.fixed) { if (w.date === base.d) notes.push(label + ' ' + w.title.split(' — ').slice(1).join(' — ') + ' — ' + glMd_(x.date) + '로 옮기신 것을 ' + glMd_(w.date) + '로 돌렸습니다'); }
    else if (moved && x.date !== w.date && (w.date === base.d || x.ev.getLastUpdated().getTime() >= glTime_(c.수정일))) { date = x.date; setDate(w, date, '달력에서 ' + glMd_(date) + '로 옮기심(전: ' + glMd_(w.date) + ')'); }
    if (x.date !== date) x.ev.setAllDayDate(new Date(date + 'T00:00:00'));
    if (w.title !== base.t && x.title !== w.title) x.ev.setTitle(w.title);
    neu[w.key] = { e: x.id, d: date, t: w.title, at: L ? L.at : Date.now() };
  });
  if (ap.nodes.length || ap.dues.length) glApply_(c.id, ap);
  mine.forEach(function (m) { if (!used[m.id] && !Object.keys(neu).some(function (k) { return neu[k].e === m.id; })) { try { m.ev.deleteEvent(); } catch (e) {} } }); // 넥스가 올렸으나 사건에서 없어진 것
  if (Object.keys(neu).length) d.map[c.id] = neu; else delete d.map[c.id];
}
function glCalNotes_(notes) { if (notes.length) glSay_('달력 기한\n' + notes.slice(0, 8).map(function (n) { return '· ' + n; }).join('\n') + (notes.length > 8 ? '\n외 ' + (notes.length - 8) + '건' : '') + '\n법정기한은 사건 화면에서 고치시면 달력도 따라갑니다.'); }
// work_syncCaseCalendar_ 가 켜졌을 때 이리로 온다(사건을 저장한 뒤 뒤일 줄에서)
function glCalCase_(c) {
  var lease = glLease_('cal', 15000); if (!lease) return false;
  try {
    var d = glLoad_('cal'), cal = CalendarApp.getDefaultCalendar(), notes = [];
    glCalOne_(d, c, cal, glCalEvents_(cal), notes); glSave_('cal', d); glCalNotes_(notes);
    return true;
  } catch (e) { console.log('[구글 잇기 달력] ' + c.id + ': ' + (e && e.message || e)); return false; } finally { lease.release(); }
}
// 달력에서 바뀐 것 — 적어 둔 날짜와 다른 일정이 있는 사건만 맞춘다
function glCalSync_(d, cases, deadline) {
  var cal = CalendarApp.getDefaultCalendar(), events = glCalEvents_(cal), at = {}, notes = [], res = { fixed: 0, left: 0 };
  events.forEach(function (x) { at[x.id] = x.date; });
  var first = d.first || [], hit = Object.keys(d.map).filter(function (cid) { return Object.keys(d.map[cid]).some(function (k) { var L = d.map[cid][k]; return at[L.e] !== L.d && Date.now() - Number(L.at || 0) > GL_CAL_FRESH_MS_; }); });
  hit.concat(first.filter(function (id) { return hit.indexOf(id) === -1; })).forEach(function (cid) {
    if (Date.now() > deadline) { res.left++; return; }
    var c = cases.filter(function (k) { return k.id === cid; })[0];
    if (c && !caseClosed_(c)) { glCalOne_(d, c, cal, events, notes); res.fixed++; } else delete d.map[cid]; // 끝난 사건 일정은 옮기시든 지우시든 그대로 둔다
    d.first = (d.first || []).filter(function (id) { return id !== cid; });
  });
  glCalNotes_(notes);
  return res;
}
// 달력이 바뀌면 구글이 부르는 자리 — 표시만 하고 끝낸다(맞추기는 1분 틱이)
function googleCalChanged() { try { CacheService.getScriptCache().put('gl_cal_dirty', '1', 3600); } catch (e) {} }
function glCalTrigger_(on) {
  var have = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'googleCalChanged'; });
  if (on && !have.length) ScriptApp.newTrigger('googleCalChanged').forUserCalendar(Session.getEffectiveUser().getEmail()).onEventUpdated().create();
  if (!on) have.forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

// ============================================================
// 메일 첨부
// ============================================================
function glMailSync_(d, cases) {
  var began = Date.now(), since = Number(d.since) || began, me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(), res = { seen: 0, asked: 0 }, failed = false;
  d.done = d.done || [];
  GmailApp.search('has:attachment newer_than:3d -in:sent -in:drafts -category:promotions', 0, 40).forEach(function (th) {
    if (th.getLastMessageDate().getTime() < since - 600000) return;
    th.getMessages().forEach(function (m) {
      var id = m.getId(), from = String(m.getFrom() || '');
      if (m.getDate().getTime() < since - 600000 || d.done.indexOf(id) !== -1 || (me && from.toLowerCase().indexOf(me) !== -1)) return;
      res.seen++;
      var hit = glCasesNamed_(cases, from + ' ' + m.getSubject());
      var atts = hit.length ? m.getAttachments({ includeInlineImages: false, includeAttachments: true }) : [];
      if (atts.length) {
        var k = glKey_(); d.offers[k] = { kind: 'mail', at: Date.now(), m: id, c: hit.map(function (c) { return c.id; }) };
        var names = atts.slice(0, 5).map(function (a) { return '· ' + a.getName(); }).join('\n') + (atts.length > 5 ? '\n외 ' + (atts.length - 5) + '개' : '');
        if (!glSay_('메일 첨부 ' + atts.length + '개 — ' + from.replace(/<[^>]*>/, '').replace(/"/g, '').trim() + '\n' + String(m.getSubject() || '(제목 없음)').slice(0, 80) + '\n' + names,
          hit.map(function (c, i) { return [{ text: glCaseLabel_(c) + '에 넣기', data: 'gl:m:' + k + ':' + i }]; }).concat([[{ text: '넣지 않음', data: 'gl:m:' + k + ':x' }]]))) { delete d.offers[k]; failed = true; return; }
        res.asked++;
      }
      d.done.push(id);
    });
  });
  d.done = d.done.slice(-300);
  if (!failed) d.since = began; // 봇으로 못 보냈으면 다음 차례에 다시
  return res;
}

// ============================================================
// 텔레그램 단추 — gl:<g 지운 것|n 새로 적은 것|m 메일>:<물음>:<고른 사건 차례|x>
// ============================================================
function gl_tgButton_(parts) {
  var kind = parts[1] === 'm' ? 'mail' : 'task', lease = glLease_(kind, 8000);
  if (!lease) return { ok: false, text: '맞추는 중입니다. 잠시 뒤 다시 눌러 주세요.' };
  try {
    var d = glLoad_(kind), o = d.offers[parts[2]];
    if (!o) return { ok: true, text: '이미 답하셨습니다' };
    var drop = function (text) { delete d.offers[parts[2]]; glSave_(kind, d); return { ok: true, text: text }; };
    if (parts[3] === 'x') { if (o.kind === 'new') d.kept = (d.kept || []).concat([o.t]).slice(-300); return drop(o.kind === 'mail' ? '넣지 않음' : '그대로 둠'); }
    var cid = o.c[Number(parts[3])], c = glCases_().filter(function (k) { return k.id === cid; })[0];
    if (!c) return { ok: false, text: '그 사건이 없습니다' };
    if (o.kind === 'gone') {
      var r0 = work_deleteSubtask({ id: cid, nodeId: o.node }); if (!r0 || !r0.success) return { ok: false, text: (r0 && (r0.message || r0.error)) || '지우지 못했습니다' };
      delete d.map[o.node]; return drop('하위업무도 지움');
    }
    if (o.kind === 'new') {
      var name = glTaskName_(o.title, glCaseLabel_(c)), node = Utilities.getUuid(), r1 = work_addSubtask({ id: cid, title: name, dueDate: o.due, nodeId: node });
      if (!r1 || !r1.success) return { ok: false, text: (r1 && (r1.message || r1.error)) || '넣지 못했습니다' };
      d.map[node] = { c: cid, t: o.t, title: o.title, due: o.due, done: false }; // 앞에 사건 이름 붙이기는 다음 차례에
      return drop(glCaseLabel_(c) + '에 넣음');
    }
    var r2 = sfMailSave_({ messageId: o.m, caseId: cid });
    if (!r2 || r2.error) return { ok: false, text: (r2 && r2.error) || '넣지 못했습니다' };
    return drop(glCaseLabel_(c) + ' 제출자료에 ' + r2.saved.length + '개 넣음' + (r2.skipped.length ? '(이미 있는 ' + r2.skipped.length + '개 뺌)' : '') + (r2.blocked.length ? ' · ⚠ 위험해서 안 넣음: ' + r2.blocked.join(', ') : '') + (r2.caution.length ? ' · ⚠ 주의: ' + r2.caution.join(', ') : ''));
  } catch (e) { return { ok: false, text: '못 했습니다: ' + String(e && e.message || e).slice(0, 120) }; } finally { lease.release(); }
}

// ============================================================
// 1분 틱(cpPrereadTick 앞일) — 켜진 것만, 할 일 10분·달력 바뀐 때(또는 30분)·메일 30분
// ============================================================
function googleLinkTick_(budgetMs) {
  var on = glOnList_(); if (!on.length) return;
  var cache = CacheService.getScriptCache(), end = Date.now() + (budgetMs || 40000), cases = null;
  var due = on.filter(function (k) { return (k === 'cal' && cache.get('gl_cal_dirty')) || !cache.get('gl_gap_' + k); });
  due.forEach(function (k) {
    if (Date.now() > end) return;
    var lease = glLease_(k, 0); if (!lease) return;
    try {
      cache.put('gl_gap_' + k, '1', k === 'task' ? 590 : 1790);
      if (k === 'cal') cache.remove('gl_cal_dirty');
      cases = cases || glCases_();
      var d = glLoad_(k), r;
      try { r = k === 'task' ? glTaskSync_(d, cases, end) : k === 'cal' ? glCalSync_(d, cases, end) : glMailSync_(d, cases); }
      catch (e) { d.last = { at: new Date().toISOString(), error: String(e && e.message || e).slice(0, 200) }; glSave_(k, d); throw e; } // 이미 올린 짝은 잃지 않게 적어 두고
      d.last = { at: new Date().toISOString(), r: r }; glSave_(k, d);
      if (r && r.left) cache.remove('gl_gap_' + k); // 남은 것은 다음 틱에 이어서
    } catch (e) { console.log('[구글 잇기 ' + k + '] ' + (e && e.message || e)); } finally { lease.release(); }
  });
}

// ============================================================
// 설정 › 연결·열쇠 › 구글 잇기(화면·넥스 같은 입구) — gl_status · gl_preview {kind} · gl_set {kind,on}
// ============================================================
function gl_(body) {
  var a = String((body && body.action) || ''), kind = String((body && body.kind) || '');
  try {
    if (a === 'gl_status') return { success: true, kinds: GL_KINDS_.map(function (k) { var on = glOn_(k), d = on ? glLoad_(k) : {}; return { kind: k, name: GL_NAMES_[k], on: on, last: d.last || null, waiting: Object.keys(d.offers || {}).length }; }), tg: typeof tg_ready_ === 'function' && tg_ready_() };
    if (GL_KINDS_.indexOf(kind) === -1) return { success: false, message: '갈래가 없습니다(할 일·달력·메일).' };
    if (a === 'gl_preview') return { success: true, kind: kind, rows: glPreview_(kind) };
    if (a === 'gl_set') return glTurn_(kind, body.on === true || body.on === 'true');
  } catch (e) { return { success: false, message: String(e && e.message || e) }; }
  return { success: false, message: '구글 잇기에 없는 일입니다: ' + a };
}
function glPreview_(kind) {
  if (kind === 'mail') return [];
  var rows = [], map = kind === 'task' ? glLoad_('task').map : {};
  glCases_().filter(glLive_).forEach(function (c) {
    if (kind === 'task') glNodes_(c).forEach(function (n) { if (n.status !== '완료' && String(n.title || '').trim() && !map[n.id]) rows.push({ title: glTaskTitle_(c, n), date: glYmd_(n.dueDate) }); });
    else glCalWant_(c).forEach(function (w) { rows.push({ title: w.title.replace('[NX] ', ''), date: w.date, fixed: w.fixed }); });
  });
  return rows.sort(function (x, y) { return (x.date || '9') < (y.date || '9') ? -1 : 1; });
}
function glSetOn_(kind, on) {
  var l = glOnList_().filter(function (k) { return k !== kind; }); if (on) l.push(kind);
  PropertiesService.getScriptProperties().setProperty('GL_ON', l.join(','));
}
function glTurn_(kind, on) {
  if (on && kind !== 'cal' && !(typeof tg_ready_ === 'function' && tg_ready_())) return { success: false, message: '텔레그램 봇이 이어져 있어야 켤 수 있습니다(여쭐 것을 봇으로 보냅니다).' };
  var lease = glLease_(kind, 15000); if (!lease) return { success: false, message: '맞추는 중입니다. 잠시 뒤 다시 눌러 주세요.' };
  try {
    var d = glLoad_(kind), cache = CacheService.getScriptCache();
    if (on && kind === 'task') glTaskList_(d, true);
    if (on && kind === 'mail') { d.since = Date.now(); } // 켠 뒤에 온 메일부터
    if (on && kind === 'cal') d.first = glCases_().filter(glLive_).map(function (c) { return c.id; });
    if (kind === 'cal') glCalTrigger_(on);
    glSave_(kind, d); glSetOn_(kind, on); cache.remove('gl_gap_' + kind);
    // 하위업무 마감은 할 일 잇기가 켜지면 달력에서 빠지고, 끄면 달력으로 돌아온다
    if (kind === 'task') glCases_().filter(glLive_).forEach(function (c) { if (glNodes_(c).some(function (n) { return glYmd_(n.dueDate); })) bgEnqueue_('case_calendar', { caseId: String(c.id) }, 'case_cal_' + c.id, '사건 ' + String(c.사건명 || c.id).slice(0, 40) + ' 달력'); });
    return { success: true, message: GL_NAMES_[kind] + ' 잇기를 ' + (on ? '켰습니다. 1~2분 안에 맞추기 시작합니다.' : '껐습니다. 예전 방식으로 돌아갑니다.') };
  } finally { lease.release(); }
}
