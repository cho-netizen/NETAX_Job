// [2026.10.20] 확인조치사항(대시보드 「답하실 것」 카드) — 세무사님 "9번 시스템이 띄워줘야지 내가 일일이 어떻게 파일을 찾아서 확인수정을 하겠나? … 대시보드에 할일에 포함하든
// 새로운 항목을 만들든 어쨌든 띄워라". 원본은 드라이브 '0 NETAX/_확인조치사항.md' 하나뿐이다(Claude 세션들이 미결 과제를 "- [ ]" 줄로 적어 옴).
// 화면(dashboard.html 「답하실 것」 카드)은 이 파일을 읽고 쓰기만 한다 — 구글 할일 등으로 복사하지 않는다(출처가 둘이 되면 어긋남).
//  - 파일은 ID로 찾는다(스크립트 속성 FOLLOWUP_MD_FILE_ID). 없거나 휴지통이면 '0 NETAX'에서 이름으로 찾아 ID를 다시 기억한다 —
//    폴더 정리로 이름 앞 "_"를 떼거나 다른 폴더로 옮겨도 ID가 그대로라 깨지지 않는다.
//  - 다른 세션이 PC(드라이브 동기화)에서 같은 파일에 줄을 덧붙일 수 있다. 그래서 저장은 매번 최신 내용을 다시 읽어,
//    화면이 본 그 줄(글자가 똑같은 줄)만 바꾸거나 한 줄을 끼워 넣고 저장한다 — 화면이 가진 옛 내용으로 통째로 덮어쓰지 않는다.
//    그 줄이 그 사이 바뀌었으면 저장하지 않고 "다시 불러오기"를 알린다.
//  - 구문: "## 제목"/"### 제목" = 절, 맨 앞 "- [ ] " / "- [x] " 줄 = 항목, 그 아래 빈 줄 전까지의 줄(들여쓴 "  - …" 등) = 그 항목의 자세한 내용.
var FOLLOWUP_FILE_ID_PROP_ = 'FOLLOWUP_MD_FILE_ID';
var FOLLOWUP_FILE_NAMES_ = ['_확인조치사항.md', '확인조치사항.md'];
var FOLLOWUP_ITEM_RE_ = /^- \[( |x|X)\] ?(.*)$/;
var FOLLOWUP_HEAD_RE_ = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
var FOLLOWUP_DONE_TAIL_RE_ = /\s*\(\d{4}-\d{2}-\d{2} 완료\)$/;
// [2026.11.12] 세무사님 "체크박스에 체크만 하도록 일방통행이네, 내가 의견개진할 방법이 없는데?" / "내가 소통을 강조하는데, 이런 꽉 막힌 소통방식을 구현한다는 것이 말이되지 않는다"
//  항목마다 주고받는 대화 줄 — 자세한 내용 안에 "  - 💬 세무사님(날짜): …" / "  - 💬 Claude(날짜): …" / "  - 💬 넥스(날짜): …"가 차례로 쌓인다.
//  마지막 말이 세무사님이면 Claude 차례(waiting='claude') — PC Claude 세션 시작 훅(claude-rules-hook.js)이 그 항목을 자동으로 붙여 Claude가 답·반영한다.
var FOLLOWUP_TALK_RE_ = /^\s*- 💬 (세무사님|Claude|넥스)\((\d{4}-\d{2}-\d{2})\): (.*)$/;
// [2026.12.31] 세무사님 "답하실 것이 왕창 떠 있다. 이것이 진짜 내가 답해야 할 것인지 확인해 봐라 … 원인을 제거하라" — 넥스가 followup_note로 적는 사건 기한·받을 서류가
//  모두 「답하실 것」으로 세어졌고(42건 중 26건), 끝나도 닫는 길이 없어 쌓이기만 했다. 「[넥스]」 줄은 사건 메모로 따로 묶고, 세무사님이 정하실 것만 「[넥스] [여쭘]」으로 답하실 것에 올린다.
var FOLLOWUP_MEMO_RE_ = /^\[넥스\](?!\s*\[여쭘\])/;
function followupTalk_(detail) {
  var talk = [];
  String(detail || '').split(/\r?\n/).forEach(function (ln) { var m = FOLLOWUP_TALK_RE_.exec(ln); if (m) talk.push({ who: m[1], date: m[2], text: m[3] }); });
  var last = talk.length ? talk[talk.length - 1].who : '';
  return { talk: talk, waiting: last === '세무사님' ? 'claude' : (last ? 'tax' : '') };
}

// ----- 글자만 다루는 부분(드라이브 없이 시험 가능 — tools 시험에서 그대로 불러 씀) -----
function followupParse_(text) {
  var lines = String(text || '').split(/\r?\n/);
  var sections = [], cur = null, items = [], title = '';
  function ensureSec(name) {
    cur = { title: name, items: [] };
    sections.push(cur);
  }
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i];
    var h = FOLLOWUP_HEAD_RE_.exec(ln);
    if (h) {
      if (h[1].length === 1) { if (!title) title = h[2]; continue; } // 문서 제목(#)은 절이 아님
      ensureSec(h[2]);
      continue;
    }
    var m = FOLLOWUP_ITEM_RE_.exec(ln);
    if (!m) continue;
    if (!cur) ensureSec('(제목 없는 절)');
    var detail = [];
    for (var j = i + 1; j < lines.length; j++) {
      var nx = lines[j];
      if (!nx.trim() || FOLLOWUP_HEAD_RE_.test(nx) || FOLLOWUP_ITEM_RE_.test(nx)) break;
      detail.push(nx);
    }
    var tk = followupTalk_(detail.join('\n'));
    var it = { line: i, raw: ln, done: m[1] !== ' ', text: m[2], detail: detail.join('\n'), sec: cur.title, talk: tk.talk, waiting: tk.waiting, memo: FOLLOWUP_MEMO_RE_.test(m[2]) && !tk.waiting };
    cur.items.push(it);
    items.push(it);
  }
  return { title: title, sections: sections.filter(function (s) { return s.items.length; }), headings: sections.map(function (s) { return s.title; }), items: items };
}

// 화면이 본 줄(raw)을 최신 내용에서 다시 찾는다 — 같은 글자 줄이 여럿이면 화면이 본 줄 번호(hint)에 가장 가까운 것.
function followupFindLine_(lines, raw, hint) {
  var want = String(raw || '').replace(/\s+$/, '');
  if (!want || !FOLLOWUP_ITEM_RE_.test(want)) return -1;
  var best = -1;
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].replace(/\s+$/, '') !== want) continue;
    if (best < 0 || Math.abs(i - hint) < Math.abs(best - hint)) best = i;
  }
  return best;
}

function followupOneLine_(s) { return String(s || '').replace(/\r?\n+/g, ' ').replace(/\s+$/, '').replace(/^\s+/, '').slice(0, 2000); }

// 열린 넥스 줄 견줌용 — 띄어쓰기와 끝의 "(날짜 추가)"를 뗀 글
function followupNorm_(s) { return String(s || '').replace(/\s*\(\d{4}-\d{2}-\d{2} 추가\)\s*$/, '').replace(/\s+/g, ''); }

// op = { kind: 'toggle'|'edit'|'add'|'answer'|'nexdone', raw, line, done, text, section, who } → { text } 또는 { error }
//  nexdone: 넥스가 제가 적은 줄(「[넥스]」)만 끝냄 — text = 그 줄에 든 글(하나로 좁혀져야 함), why = 끝난 까닭. 세무사님·Claude 줄은 건드리지 않는다.
//  answer: 그 항목의 자세한 내용 맨 끝에 "  - 💬 <who>(오늘): 글" 한 줄을 덧붙인다(세무사님 화면 [답 적기]·넥스 답·Claude 반영 모두 같은 길).
function followupApply_(text, op, today) {
  var src = String(text || '');
  var eol = /\r\n/.test(src) ? '\r\n' : '\n';
  var lines = src.split(/\r?\n/);
  op = op || {};
  if (op.kind === 'toggle' || op.kind === 'edit') {
    var idx = followupFindLine_(lines, op.raw, Number(op.line) || 0);
    if (idx < 0) return { error: '그 항목이 그 사이 파일에서 바뀌었거나 지워졌습니다 — 목록을 다시 불러왔으니 확인 후 다시 해 주세요.', stale: true };
    var m = FOLLOWUP_ITEM_RE_.exec(lines[idx].replace(/\s+$/, ''));
    var body = m[2];
    var done = m[1] !== ' ';
    if (op.kind === 'toggle') {
      done = !!op.done;
      body = body.replace(FOLLOWUP_DONE_TAIL_RE_, '');
      if (done) body += ' (' + today + ' 완료)';
    } else {
      body = followupOneLine_(op.text);
      if (!body) return { error: '고칠 글을 입력해 주세요.' };
    }
    lines[idx] = '- [' + (done ? 'x' : ' ') + '] ' + body;
    return { text: lines.join(eol) };
  }
  if (op.kind === 'nexdone') {
    var want = followupNorm_(op.text), why = followupOneLine_(op.why).slice(0, 200), hit = [];
    if (want.length < 6) return { error: '끝낼 줄의 글을 여섯 자 넘게 적어야 합니다.' };
    if (!why) return { error: '끝난 까닭(why)을 적어야 합니다.' };
    lines.forEach(function (ln, n) { var mm = FOLLOWUP_ITEM_RE_.exec(ln.replace(/\s+$/, '')); if (mm && mm[1] === ' ' && /^\[넥스\]/.test(mm[2]) && followupNorm_(mm[2]).indexOf(want) !== -1) hit.push(n); });
    if (hit.length !== 1) return { error: hit.length ? '맞는 줄이 ' + hit.length + '개입니다 — 글을 더 길게 적어 하나로 좁혀 주세요.' : '넥스가 적은 열린 줄 가운데 맞는 것이 없습니다.' };
    lines[hit[0]] = lines[hit[0]].replace(/\s+$/, '').replace(/^- \[ \]/, '- [x]') + ' → 끝남: ' + why + ' (' + today + ' 완료)';
    return { text: lines.join(eol) };
  }
  if (op.kind === 'answer') {
    var ai = followupFindLine_(lines, op.raw, Number(op.line) || 0);
    if (ai < 0) return { error: '그 항목이 그 사이 파일에서 바뀌었거나 지워졌습니다 — 목록을 다시 불러왔으니 확인 후 다시 해 주세요.', stale: true };
    var at2 = followupOneLine_(op.text);
    if (!at2) return { error: '답을 입력해 주세요.' };
    var who = String(op.who || '세무사님');
    if (['세무사님', 'Claude', '넥스'].indexOf(who) < 0) who = '세무사님';
    var e2 = ai + 1;
    while (e2 < lines.length && lines[e2].trim() && !FOLLOWUP_HEAD_RE_.test(lines[e2]) && !FOLLOWUP_ITEM_RE_.test(lines[e2])) e2++;
    lines.splice(e2, 0, '  - 💬 ' + who + '(' + today + '): ' + at2);
    return { text: lines.join(eol) };
  }
  if (op.kind === 'add') {
    var t = followupOneLine_(op.text);
    if (!t) return { error: '추가할 글을 입력해 주세요.' };
    if (/^\[넥스\]/.test(t)) { // 넥스가 같은 글을 두 번 적지 않게
      var same = followupNorm_(t);
      if (lines.some(function (ln) { var ma = FOLLOWUP_ITEM_RE_.exec(ln.replace(/\s+$/, '')); return ma && ma[1] === ' ' && followupNorm_(ma[2]) === same; })) return { error: '같은 줄이 이미 있습니다.', dup: true };
    }
    var newLine = '- [ ] ' + t + ' (' + today + ' 추가)';
    var sec = String(op.section || '기타').trim() || '기타';
    var head = -1;
    for (var i = 0; i < lines.length; i++) {
      var h = FOLLOWUP_HEAD_RE_.exec(lines[i]);
      if (h && h[1].length > 1 && h[2] === sec) { head = i; break; }
    }
    if (head < 0) {
      // 그 절이 없으면 맨 끝에 새 절로 — 끝의 빈 줄은 정리하고 한 줄 띄운다
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      lines.push('', '## ' + sec, newLine, '');
      return { text: lines.join(eol) };
    }
    var end = lines.length;
    for (var k = head + 1; k < lines.length; k++) { if (FOLLOWUP_HEAD_RE_.test(lines[k])) { end = k; break; } }
    var at = head + 1;
    for (var q = end - 1; q > head; q--) { if (lines[q].trim()) { at = q + 1; break; } }
    lines.splice(at, 0, newLine);
    return { text: lines.join(eol) };
  }
  return { error: '알 수 없는 작업입니다.' };
}

// ----- 드라이브 -----
function followupFile_() {
  var props = PropertiesService.getScriptProperties();
  var id = sanitizeDriveId_(props.getProperty(FOLLOWUP_FILE_ID_PROP_));
  if (id) {
    try { var f = DriveApp.getFileById(id); if (!f.isTrashed()) return f; } catch (err) { }
  }
  var found = null;
  var root = getNetaxRootFolder_();
  if (root) {
    for (var i = 0; i < FOLLOWUP_FILE_NAMES_.length && !found; i++) {
      var it = root.getFilesByName(FOLLOWUP_FILE_NAMES_[i]);
      while (it.hasNext()) { var c = it.next(); if (!c.isTrashed()) { found = c; break; } }
    }
  }
  if (!found) return null;
  props.setProperty(FOLLOWUP_FILE_ID_PROP_, found.getId());
  return found;
}

function followupReadText_(file) {
  return file.getBlob().getDataAsString('UTF-8').replace(/^﻿/, '');
}

// [2026.12.31] 세무사님 "고객N26사건은 보류사건이잖아?" → "보류 사건 메모도 빼고" — 넥스 줄이 가리키는 사건이 보류·완료·취소면 rest(화면·건수에서 뺌). 파일의 줄은 그대로라 다시 진행으로 바꾸면 도로 나온다.
//  사건 찾기: 절 제목이 사건명과 같으면 그 사건, 아니면 절 제목·글에 고객 이름(괄호 앞, 세 글자부터)이 든 사건들 — 하나라도 진행 중이거나 사건을 못 찾으면 빼지 않는다.
function followupRest_(items) {
  var nex = items.filter(function (x) { return !x.done && /^\[넥스\]/.test(x.text) && x.waiting !== 'claude'; });
  if (!nex.length || typeof awCases_ !== 'function') return;
  var cases = awCases_(); if (!cases.length) return;
  var resting = function (c) { return /^(보류|완료|취소)$/.test(String(c.상태 || '').trim()); };
  var nameOf = function (s) { return String(s || '').split(/[_(（]/)[0].trim(); };
  nex.forEach(function (x) {
    var hit = cases.filter(function (c) { return String(c.사건명 || '').trim() === String(x.sec || '').trim(); });
    if (!hit.length) hit = cases.filter(function (c) { var t = x.sec + ' ' + x.text; return [nameOf(c.사건명), nameOf(c.고객명)].some(function (n) { return n.length >= 3 && t.indexOf(n) !== -1; }); });
    if (hit.length && hit.every(resting)) x.rest = true;
  });
}

function followupResult_(file, text, extra) {
  var p = followupParse_(text);
  try { followupRest_(p.items); } catch (e) { console.error('사건 상태 견줌 실패(메모를 그대로 보임): ' + e.message); }
  var out = {
    success: true,
    file: { id: file.getId(), name: file.getName(), url: 'https://drive.google.com/file/d/' + file.getId() + '/view', modified: Utilities.formatDate(file.getLastUpdated(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') },
    title: p.title,
    headings: p.headings,
    sections: p.sections.map(function (s) {
      return { title: s.title, items: s.items.map(function (x) { return { line: x.line, raw: x.raw, done: x.done, text: x.text, detail: x.detail, talk: x.talk, waiting: x.waiting, memo: x.memo, rest: x.rest }; }) };
    }),
    waitingClaude: p.items.filter(function (x) { return !x.done && x.waiting === 'claude'; }).length, // 세무사님이 답하셨는데 Claude가 아직 반영·답 안 한 것
    asks: p.items.filter(function (x) { return !x.done && !x.memo && !x.rest && x.waiting !== 'claude'; }).length, // 세무사님이 답하실 것만(화면·아침 브리핑이 세는 수)
    memos: p.items.filter(function (x) { return !x.done && x.memo && !x.rest; }).length,
    rests: p.items.filter(function (x) { return !x.done && x.rest; }).length, // 보류·완료·취소 사건이라 뺀 넥스 줄 // 넥스가 적어 둔 사건 기한·받을 서류
    open: p.items.filter(function (x) { return !x.done; }).length,
    closed: p.items.filter(function (x) { return x.done; }).length
  };
  return extra ? Object.assign(out, extra) : out;
}

function followupNotFound_() {
  return { error: "'0 NETAX' 폴더에서 확인조치사항 파일(_확인조치사항.md)을 찾지 못했습니다. 파일을 지웠거나 다른 폴더로 옮겼다면 '0 NETAX'에 다시 두어 주세요(한 번 찾으면 그 뒤로는 옮기거나 이름을 바꿔도 따라갑니다)." };
}

function followupGet_() {
  var f = followupFile_();
  if (!f) return followupNotFound_();
  return followupResult_(f, followupReadText_(f));
}

function followupChange_(body, kind) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { error: '다른 저장이 진행 중입니다 — 잠시 후 다시 해 주세요.' };
  try {
    var f = followupFile_();
    if (!f) return followupNotFound_();
    var latest = followupReadText_(f); // 저장 직전 최신 내용 — 다른 세션이 덧붙인 줄을 살린다
    var today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    var r = followupApply_(latest, { kind: kind, raw: body.raw, line: body.line, done: body.done, text: body.text, section: body.section, who: body.who, why: body.why }, today);
    if (r.error) return followupResult_(f, latest, { success: false, error: r.error, stale: !!r.stale, dup: !!r.dup });
    f.setContent(r.text);
    return followupResult_(f, r.text);
  } finally {
    lock.releaseLock();
  }
}
