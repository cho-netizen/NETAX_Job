// ═══════════════════════════════════════════════════════════════
// 제미나이 전용창의 차례와 몫 [2027-01-01]
//  세무사님 「이 제미나이는 자문역 아닌가?」 「어라 사람이 누르나?」 「카본만 고집할 수는 없을 것 같다」
//   담당(클로드)이 일하다 묻는다 → 이름을 가려 차례에 세운다 → 커넥터가 전용창에서 일마다 정한 모델에 묻는다
//   → 답은 그 담당에게 돌아간다 → 담당이 맞는 것만 가려 끝낸 것을 세무사님이 보신다. 못 받으면 담당이 혼자 하고 그렇게 적는다.
//  차례 한 줄: kind ask(일하다 묻기)·review(검토서 반박)·order(통째로 맡긴 지시) / st wait·out·done·no
//  나가는 글은 여기 들어오기 전에 가림 검사를 마친 것뿐이다. 이름표는 커넥터로 보내지 않는다.
//  늘 쓰는 작은 것(열쇠 확인·세워 두기·접이 점검)은 GemList.js 끝에 있고, 이 파일은 물을 것이 있을 때만 받아 쓰는 묶음 ⑦에 든다.
// ═══════════════════════════════════════════════════════════════

function gd_id_() { return 'G' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
function gd_book_() {
  var f = sv_readJson_(GD_FILE_); if (f && (f.bad || !f.j)) throw new Error('제미나이 차례 파일을 읽지 못함');
  var b = (f && f.j) || {}; return { q: b.q || [], use: b.use || [], stop: b.stop || {} };
}
// 잠그고 읽어 고친다 — 안에서 장부나 이름표를 부르지 말 것(같은 잠금)
function gd_edit_(fn) {
  return withLock_(15000, function () {
    var b = gd_book_(), now = Date.now(), r = fn(b, now);
    b.use = b.use.filter(function (u) { return now - u.at < GD_SPAN_; }); b.q = b.q.filter(function (e) { return gd_open_(e) || now - e.at < 14 * 86400000; }).slice(-300);
    sv_writeJson_(GD_FILE_, b); PropertiesService.getScriptProperties().setProperty(GD_OPEN_, String(b.q.filter(gd_open_).length));
    return r;
  });
}
function gd_open_(e) { return e.st === 'wait' || e.st === 'out'; }
function gd_urgent_(o) { return !!(o && ((o.pri && o.pri !== '보통') || (o.due && o.due <= or_day_(1)))); }

// 세운다. 같은 글을 이미 물어 답이 있으면 { old }
function gd_put_(e) {
  e.h = cs_hash_(e.text + '|' + e.kind + (e.fileId || ''));
  var r = gd_edit_(function (b, now) {
    var old = b.q.filter(function (x) { return x.h === e.h && (x.caseId || '') === (e.caseId || '') && x.kind !== 'order' && e.kind !== 'order' && x.st !== 'no' && !gd_err_(x.ans); }).pop();
    if (old) return { old: old };
    e.id = gd_id_(); e.at = now; e.st = 'wait'; e.until = now + (e.mode === 'save' ? 15 : e.mode === 'up' ? (e.urgent ? 90 : 620) : e.urgent ? 30 : e.want === 'C' ? 310 : 120) * GD_MIN_; if (e.direct) e.until = now + GD_WAIT_ * GD_MIN_; b.q.push(e); return { id: e.id };
  });
  if (!r || r.error) throw new Error((r && r.error) || '차례에 세우지 못함'); return r;
}
function gd_left_(b, m, now) { return (b.stop[m] || 0) > now ? 0 : Math.max(0, gd_cap_(m) - b.use.filter(function (u) { return u.m === m && now - u.at < GD_SPAN_; }).length); }
// 지금 쓸 모델 — 무거운 일(카본)은 낮은 모델로 돌리지 않고 기다린다. 한 사건에 카본은 한 번(검토서를 고쳐 다시 반박받는 것은 따로)
function gd_model_(b, e, now) {
  var w = e.want; if (w === 'C' && e.caseId && e.kind !== 'review' && e.mode !== 'up' && b.q.some(function (x) { return x !== e && x.caseId === e.caseId && x.m === 'C' && x.sent; })) w = 'N';
  if (w === 'N' && !gd_left_(b, 'N', now)) w = 'H';
  if (w === 'C' && !e.urgent && !e.caseId && gd_left_(b, 'C', now) <= GD_KEEP_) return ''; // 급한 일과 사건의 몫을 남긴다
  return gd_left_(b, w, now) ? w : '';
}
// 답이 아니라 제미나이의 오류 안내문인가 — 짧은 글만 본다(긴 답 속의 「오류」는 답이다)
function gd_err_(s) { s = String(s || '').trim(); return s.length < 160 && /오류가 발생|문제가 발생|잠시 후 다시|나중에 다시 시도|something went wrong|encountered an error|try again later/i.test(s); }
// 거두신 지시의 물음은 바로 접는다 — 다음 물음이 기다리지 않게
function gd_drop_(orderId) {
  try { if (+PropertiesService.getScriptProperties().getProperty(GD_OPEN_) > 0) gd_edit_(function (b) { b.q.forEach(function (e) { if (e.orderId === orderId && gd_open_(e)) gd_no_(e, '지시를 거두심'); }); return true; }); }
  catch (x) { console.error('거두신 지시의 물음을 못 접음: ' + (x && x.message || x)); }
}
function gd_no_(e, why) { e.st = 'no'; e.why = String(why || '까닭 모름').slice(0, 200); e.text = ''; }
// 때가 지난 것을 접는다 — 접은 줄을 돌려준다
function gd_expire_(b, now) {
  var out = [], dead = gd_dead_();
  b.q.forEach(function (e) {
    if (e.st === 'out' && !e.sent && now - e.outAt > 20 * GD_MIN_) { e.st = 'wait'; e.tries = (e.tries || 0) + 1; }
    if (e.st === 'out' && now - e.outAt > 45 * GD_MIN_) gd_no_(e, '답이 끝나지 않음');
    else if (e.st === 'wait' && (e.tries || 0) >= 3) gd_no_(e, e.why || '세 번 해도 보내지 못함');
    else if (e.st === 'wait' && dead && !e.urgent && e.mode !== 'save' && e.until < e.at + GD_WAIT_ * GD_MIN_) { e.until = e.at + GD_WAIT_ * GD_MIN_; return; } // 급하지 않으면 데스크톱이 살아날 때까지 기다린다
    else if (e.st === 'wait' && now > e.until) gd_no_(e, dead ? GD_DEADWHY_ : gd_left_(b, e.want, now) ? '차례가 오지 않음' : GD_KO_[e.want] + ' 몫이 없음');
    else if (e.st === 'wait' && dead && e.urgent && !e.direct && now - e.at > 30 * GD_MIN_) gd_no_(e, GD_DEADWHY_);
    else return; out.push(e);
  });
  return out;
}
// 1분 점검(NexJob.js nxJob_tick_)이 부른다 — 기다리는 것이 있을 때 5분에 한 번
// 답이 왔거나 접힌 뒤 — 기다리던 쪽을 깨운다(잠금 밖)
function gd_end_(e) {
  try {
    if (e.nx) CacheService.getScriptCache().remove('gd_look_' + e.nx);
    if (e.kind === 'order') gd_orderBack_(e);
    if (e.direct) gd_tell_(e);
    if (e.kind === 'review' && e.then && e.st === 'done') {
      var r = or_add_({ caseId: e.caseId, team: cs_teamOf_(e.caseId), text: '「' + e.doc + '」에 대한 ' + GD_CAME_ + '(' + e.by + '). 「보고서」 폴더의 「' + e.file + '」 맨 위 것을 읽고, 조문과 서류의 원문으로 확인해 맞는 것만 검토서에 반영하라. 받아들인 것과 버린 것을 까닭과 함께 보고하고, 제미나이에 다시 묻지 않는다.' });
      if (!r || !r.success) console.error('제미나이 반박을 담당에게 못 넘김: ' + ((r && r.message) || ''));
    }
  } catch (x) { console.error('제미나이 답 돌려주기 실패 ' + e.id + ': ' + (x && x.message || x)); }
}
function gd_orderBack_(e) {
  var done = e.st === 'done';
  if (done && e.pic) { or_finish_(e.orderId, e.job, { result: '제미나이가 만들어 두었습니다. 여기서 보고 내려받으세요: ' + (e.url || 'https://gemini.google.com/app') + (e.ans ? '\n\n' + e.ans : '') }); return; }
  var r = or_set_(e.orderId, e.job, function (x) { if (x.status !== '하는 중') return false; gd_handOver_(x, done ? e.by : '', done ? gd_noSrc_(e) + e.ans : e.why); });
  if (r && r.success) or_kick_();
}
// 통째로 맡긴 일의 답을 담당에게 — 「받음」으로 돌려 담당이 차례대로 이어 한다
function gd_handOver_(x, by, text) {
  x.status = '받음'; x.job = ''; x.why = ''; x.files = '';
  x.result = by ? GD_HEAD_ + by + ']\n' + String(text || '').slice(0, 18000) + gm_howChk_(x) : GD_NONE_ + String(text || '').slice(0, 300);
  or_log_(x, by ? '제미나이 답(' + by + ')을 담당에게' : '제미나이를 거치지 못함 — ' + String(text || '').slice(0, 100));
}
function gd_by_(s) { s = String(s || ''); return s.indexOf(GD_HEAD_) === 0 ? s.slice(GD_HEAD_.length, s.indexOf(']')) + '의 답을 담당이 가려 씀' : s ? '거치지 못함 — ' + s.slice(GD_NONE_.length) : ''; }
function gd_say_(s) {
  return s.indexOf(GD_HEAD_) === 0 ? '\n\n■ 제미나이 자문(의견일 뿐이다)\n' + s + '\n\n위 글은 대표의 지시를 제미나이가 먼저 해 본 것이다. 네가 이 일의 담당이다. 맞는 것만 가려 쓰고, 조문과 사실은 원문으로 확인하고, 빠진 것을 채워 네 결과로 끝낸다. 무엇을 고치거나 버렸는지 한두 줄 적는다. 제미나이에 다시 묻지 않는다.'
    : '\n\n■ ' + s + '\n제미나이 자문 없이 네가 끝까지 한다.';
}

// ---------- 통째로 맡긴 지시(전용창) ----------
function gd_order_(o) {
  var w = gm_win_(o), x = gm_whole_(o); if (w.k !== 'go' && w.k !== 'pic') return; // 자료를 올려야 하는 일과 노트북은 세무사님이 여신다
  gd_put_({ kind: 'order', orderId: o.id, job: o.job, team: o.team, title: w.t || o.text.slice(0, 60), text: o.result, law: gm_isLaw_(x) ? 1 : 0, pic: w.k === 'pic' ? 1 : 0, mode: gm_mode_(o), want: gm_isLaw_(x) && gm_mode_(o) === 'up' ? 'C' : gm_modelOf_(x), rank: or_rank_(o), urgent: gd_urgent_(o) });
}
// 차례에 못 섰거나 줄이 사라진 지시 — 여섯 시간 넘으면 담당이 혼자
function gd_handTick_(o, age) { if (age > 360 * GD_MIN_ && /^(go|pic)$/.test(gm_win_(o).k)) gd_orderBack_({ orderId: o.id, job: o.job, st: 'no', why: '차례가 오지 않음' }); }

// ---------- 담당이 일하다 묻기(gemini_ask do=issue·rebut) ----------
function gd_ask_(what, q, order) {
  var b = or_book_(false), o = (b && or_find_(or_read_(b.sh), order.id)) || {}, cid = String(o.caseId || ''), x = gm_askItem_(what, order);
  if (!gd_live_() && gd_urgent_(o)) return { ok: false, why: '제미나이를 거치지 못함 — ' + GD_DEADWHY_, 할것: '급한 일이라 기다리지 않습니다. 다시 묻지 말고 네가 반대쪽에서 한 번 따져 본 뒤 끝내고, 결과에 「제미나이를 거치지 못함」이라고 적으세요.' };
  var made = geminiAsk_make_(what, q, cid ? function (t) { var m = gk_case_(cid, order.team, t, {}); return m.ok ? { ok: true, text: m.text } : { ok: false, out: { ok: false, 보냄: false, why: '보내지 않음 — ' + m.why, 할것: '그 말을 빼거나 「갑」처럼 바꾸지 말고, 사건에 적힌 이름 그대로 다시 적어 물으세요.' } }; } : null);
  if (made.out) return made.out;
  var law = gm_isLaw_(x, made.text); if (law) made.prompt = GM_LAW_TEXT_ + (cid ? '' : GM_LAW_DAY_) + made.prompt;
  if (!cid) { var g = aiFreeGate_(made.prompt, { mode: 'issue', law: made.law.text }); if (!g.ok) return { ok: false, 보냄: false, why: '보내지 않음 — ' + g.why }; }
  var r = gd_put_({ kind: 'ask', what: what, caseId: cid, orderId: order.id, nx: order.job, team: order.team, title: order.team + ' ' + (what === 'rebut' ? '반박' : '의견'), text: made.prompt, law: law ? 1 : 0, real: cid ? 1 : 0, mode: gm_mode_(order), want: law && gm_mode_(order) === 'up' ? 'C' : gm_modelOf_(x), rank: o.id ? or_rank_(o) : '9', urgent: gd_urgent_(o) });
  return r.old && r.old.st === 'done' ? gd_answer_(r.old) : { gd: r.id || r.old.id, 기다림: 1 };
}
// 법령 일인데 찾은 곳의 주소가 하나도 없으면 외워서 답한 것으로 본다
function gd_noSrc_(e) { return e.law && !/https?:\/\/|www\.|[a-z]\.(?:go|or)\.kr/i.test(String(e.ans || '')) ? '⚠ 이 답에는 찾은 곳의 주소가 없습니다. 검색하지 않고 외워서 답한 것일 수 있으니 근거로 쓰지 말고 확인할 거리로만 보세요. ' : ''; }
function gd_answer_(e) {
  return e.st === 'done' ? { ok: true, 누가: '제미나이 ' + e.by, 법령: e.law ? 1 : undefined, 답: e.ans, 알림: gd_noSrc_(e) + '의견일 뿐입니다. ' + (e.real ? '' : '금액·날짜는 바꿔 보냈으니 답 속 숫자를 쓰지 말고, ') + '조문은 lookup_statute_article로 원문을 확인한 뒤에만 근거로 쓰세요. 원문에서 근거를 찾은 것만으로 결론을 바꾸고, 받아들인 것과 버린 것을 까닭과 함께 적으세요.' }
    : { ok: false, why: '제미나이를 거치지 못함 — ' + (e.why || '줄이 사라짐'), 할것: '다시 묻지 말고, 네가 반대쪽에서 한 번 따져 본 뒤 끝내세요.' };
}

// ---------- 검토서 반박 — 심사팀이 본 뒤, 끝내기 직전(NexJob.js nxJob_applyRes_) ----------
function gd_reviewItem_() { return gm_items_().filter(function (x) { return x.id === 'review4' && x.on; })[0] || null; }
function gd_note_(job, s) { (job.gdl = job.gdl || []).push(s); return ''; }
function gd_review_(job) {
  if (!job || job.gdr || !job.csr || job.csr.skip || (typeof NX_CMP_ !== 'undefined' && NX_CMP_)) return '';
  var od = job.kind === 'order' && job.base && job.base.order, cid = nxJob_caseId_(job), it = cid && gd_reviewItem_(); if (!it || (od && String(od.text).indexOf(GD_CAME_) >= 0)) return '';
  job.gdr = 1;
  var c = akReadCase_(cid), f = c && cs_reviewFile_(job, c); if (!f) return '';
  var b = od && or_book_(false), o = (b && or_find_(or_read_(b.sh), od.id)) || {};
  if (!gd_live_() && (gd_urgent_(o) || gm_mode_(od) === 'save')) return gd_note_(job, '검토서 반박은 ' + GD_DEADWHY_ + '이라 거치지 못함');
  if (od && (job.round || 0) + 4 >= (job.maxRounds || 0)) return gd_note_(job, '검토서 반박은 고칠 단계가 모자라 거치지 못함');
  var r = gk_({ action: 'gk_ready', caseId: cid, fileId: f.id }); if (!r || !r.success || !r.ok) return gd_note_(job, '검토서 반박은 보내지 않음(' + String((r && (r.why || r.message)) || '까닭 모름').slice(0, 120) + ')');
  var p = gd_put_({ kind: 'review', caseId: cid, fileId: r.doc.id, doc: r.doc.name, nx: od ? job.id : '', then: od ? 0 : 1, orderId: od ? od.id : '', team: od ? od.team : '', title: '검토서 반박', text: r.send, law: 1, mode: gm_mode_(od), real: 1, want: gm_modelOf_(it), rank: o.id ? or_rank_(o) : '1', urgent: gd_urgent_(o) });
  if (p.old) return gd_note_(job, '검토서가 그대로라 다시 묻지 않음');
  return od ? '{"gd":"' + p.id + '"}' : gd_note_(job, '검토서 반박을 청함 — 오면 담당이 이어 봄');
}
function gd_reviewSay_(e) {
  return e.st === 'done' ? '[제미나이 ' + e.by + '의 검토서 반박 — GAS 자동, 넥스만 보는 줄] 이름을 가린 「' + e.doc + '」만 보고 낸 의견이다. ' + gd_noSrc_(e) + '\n' + String(e.ans).slice(0, 14000) + '\n\n네가 이 검토서의 담당이다. 하나씩 조문과 서류의 원문으로 확인해 맞는 것만 edit_drive_file로 그 자리에 반영하고(장부도 틀렸으면 함께), 아닌 것은 버린다. 그런 뒤 work_order do=report의 gem에 반박마다 받고 버린 것을 적어 결과 전체를 다시 보고하면서 받아들인 것과 버린 것을 까닭과 함께 적는다.'
    : '[GAS 자동] 제미나이의 검토서 반박을 받지 못했다(' + (e.why || '줄이 사라짐') + '). 네가 세무서 눈으로 결론의 가장 약한 곳을 한 번 따져 보고, 고칠 것이 있으면 고친 뒤 work_order do=report로 결과 전체를 다시 보고한다.';
}

// ---------- 세무사님이 직접 누르신 「제미나이로 반박」(GemMask.js gk_ask) — 답은 저장하고 알리기만 한다(클로드를 부르지 않는다) ----------
function gd_direct_(cid, c, doc, send) {
  var nm = String((c && (c.사건명 || c.고객명)) || '사건').slice(0, 40);
  var p = gd_put_({ kind: 'review', direct: 1, caseId: cid, caseName: nm, fileId: doc.id, doc: doc.name, title: '검토서 반박', text: send, law: 1, real: 1, want: 'C', rank: '0', urgent: true });
  if (p.old && p.old.st === 'done') return { success: true, done: 1, name: p.old.file || '', message: '같은 글의 답이 이미 있습니다. 「보고서」 폴더의 「' + p.old.file + '」를 보세요.' };
  if (p.old) gd_edit_(function (b) { var e = b.q.filter(function (x) { return x.id === p.old.id && gd_open_(x); })[0]; if (e) { e.direct = 1; e.caseName = nm; e.rank = '0'; e.urgent = true; e.until = Math.max(e.until, Date.now() + GD_WAIT_ * GD_MIN_); } return true; });
  var q = gd_book_().q.filter(gd_open_), n = q.filter(function (e) { return e.st === 'out'; }).length;
  return { success: true, id: p.id || p.old.id, live: gd_live_(), message: !gd_live_() ? '차례에 세웠습니다. 지금은 사무실 데스크톱이 쉬고 있어, 살아나면 바로 묻습니다(여섯 시간까지 기다림).' : (n && !p.old ? '앞 물음이 끝나는 대로' : '곧') + ' 데스크톱이 제미나이에 묻습니다. 답이 오면 사건에 저장하고 텔레그램으로 알려 드립니다. 이 화면은 꺼도 됩니다.' };
}
function gd_tell_(e) {
  var s = e.st === 'done' ? '제미나이 반박이 왔습니다 — ' + e.caseName + '\n「보고서」 폴더의 「' + e.file + '」(' + e.by + ')' : '제미나이 반박을 받지 못했습니다 — ' + e.caseName + '\n' + (e.why || '까닭 모름') + '. 사건 화면에서 다시 누르시면 됩니다.';
  var r = ownerAlert_(s, null, { buttons: [[tg_openBtn_(e.caseId)]] }); if (!r || !r.ok) console.error('제미나이 반박 알림을 못 보냄 ' + e.id);
}

// ---------- 기다리는 일감 — 돈 드는 단계를 돌리지 않고 세워 둔다(NexJob.js) ----------
function gd_fill_(job) {
  var q = gd_book_().q, by = {}; q.forEach(function (e) { by[e.id] = e; }); if (job.gd.some(function (id) { return by[id] && gd_open_(by[id]); })) return false;
  gd_each_(job, function (b, k, id) {
    var e = by[id] || { st: 'no' }; b[k] = k === 'text' ? gd_reviewSay_(e) : JSON.stringify(gd_answer_(e)).slice(0, 20000);
    gd_note_(job, (k === 'text' ? '검토서 반박' : e.what === 'rebut' ? '반박' : '의견') + (e.st === 'done' ? ' — ' + e.by + '의 답을 담당이 가려 씀' : '을 거치지 못함 — ' + (e.why || '줄이 사라짐')));
  });
  delete job.gd; gd_parkSet_(job.id, false); return true;
}

// ---------- 커넥터가 물으러 오는 입구(gemw_conn) — 로그인 없이 닿지만 커넥터 열쇠의 지문이 맞을 때만 ----------
//  take 하나 받기 · sent 보냈음(그 모델의 몫을 하나 센다) · give 답 · fail 못 한 까닭(rest = 그 모델의 몫이 없음)
function gd_connGo_(body) {
  var op = String(body.op || ''), id = String(body.id || '');
  try {
    if (op === 'take') {
      var t = gd_edit_(function (b, now) {
        var out = { end: gd_expire_(b, now), job: null }; if (b.q.some(function (e) { return e.st === 'out'; })) return out; // 한 번에 하나
        b.q.filter(function (e) { return e.st === 'wait' && !(e.rest > now); }).sort(function (x, y) { return (x.rank + x.at) < (y.rank + y.at) ? -1 : 1; }).some(function (e) {
          var m = gd_model_(b, e, now); if (!m) return false;
          e.st = 'out'; e.m = m; e.outAt = now; e.sent = 0; out.job = { id: e.id, title: e.title, text: e.text, mode: GD_NM_[m], pic: !!e.pic }; return true;
        });
        return out;
      });
      if (!t || t.error) return { ok: false, message: (t && t.error) || '바쁨' };
      t.end.forEach(gd_end_); return { ok: true, job: t.job };
    }
    if (op === 'sent' || op === 'fail') {
      var s = gd_edit_(function (b, now) {
        var e = b.q.filter(function (x) { return x.id === id && x.st === 'out'; })[0]; if (!e) return { gone: 1 };
        if (op === 'sent') { if (!e.sent) { e.sent = 1; b.use.push({ m: e.m, at: now }); } return { e: e }; }
        var why = aiNoKey_(String(body.why || '까닭 모름')).slice(0, 200); if (body.rest) b.stop[e.m] = now + 60 * GD_MIN_;
        if (e.sent) { gd_no_(e, why); return { end: e }; }
        e.st = 'wait'; e.why = why; if (!body.rest) { e.tries = (e.tries || 0) + 1; e.rest = now + 5 * GD_MIN_; } return { e: e };
      });
      if (!s || s.error || s.gone) return { ok: false, message: (s && s.error) || '이미 접은 일' };
      if (s.end) gd_end_(s.end);
      if (op === 'sent' && s.e.kind === 'order') or_set_(s.e.orderId, s.e.job, function (x) { if (x.status !== '하는 중') return false; or_log_(x, '제미나이 ' + GD_KO_[s.e.m] + '에 물음'); });
      return { ok: true };
    }
    if (op === 'give') {
      var e0 = gd_book_().q.filter(function (x) { return x.id === id && x.st === 'out'; })[0]; if (!e0) return { ok: false, message: '이미 접은 일이라 답을 받지 않음' };
      var mode = String(body.mode || ''), u = /carbon/i.test(mode) ? 'C' : /neon/i.test(mode) ? 'N' : /helium/i.test(mode) ? 'H' : '', by = u ? GD_KO_[u] : '모델을 알 수 없음', ans = String(body.answer || '').trim().slice(0, 40000), bad = '', file = '';
      if (e0.m === 'C' && u !== 'C') by += '(카본에 물었으나 바뀜)'; // 몫을 다 쓰면 제미나이가 말없이 다른 모델로 바꾼다
      var er = gd_err_(ans); if (er) bad = '제미나이가 오류로 답하지 못함';
      else if (ans.length < (e0.pic ? 0 : 20)) bad = '받은 답이 비어 있음';
      else if (e0.kind === 'review') { var g = gk_({ action: 'gk_save', caseId: e0.caseId, fileId: e0.fileId, answer: ans, mode: u ? GD_NM_[u] : '' }); if (g && g.success) { ans = g.text; file = g.name; } else bad = (g && g.message) || '사건에 저장하지 못함'; }
      else if (e0.caseId) { var k = gk_caseBack_(e0.caseId, ans); if (k.ok) ans = k.text; else bad = k.why; }
      var d = gd_edit_(function (b, now) {
        var e = b.q.filter(function (x) { return x.id === id && x.st === 'out'; })[0]; if (!e) return { gone: 1 };
        if (e.m === 'C' && u !== 'C') b.stop.C = now + 60 * GD_MIN_;
        if (er && !e.err) { e.err = 1; e.st = 'wait'; e.sent = 0; e.why = bad; e.rest = now + 2 * GD_MIN_; e.until = Math.max(e.until, now + 15 * GD_MIN_); return { again: 1 }; } // 오류는 한 번만 다시 묻는다
        if (bad) gd_no_(e, bad); else { e.st = 'done'; e.by = by; e.ans = ans.slice(0, 20000); e.file = file; e.url = /^https:\/\/gemini\.google\.com\/app\/[\w-]+$/.test(String(body.url || '')) ? body.url : ''; e.text = ''; }
        return { e: e };
      });
      if (!d || d.error || d.gone) return { ok: false, message: (d && d.error) || '이미 접은 일' };
      if (d.again) return { ok: false, done: true, message: '제미나이가 오류를 내어 조금 뒤 한 번 더 묻습니다.' };
      gd_end_(d.e); return bad ? { ok: false, done: true, message: bad } : { ok: true, message: d.e.pic ? '업무지시에 올렸습니다.' : '담당에게 돌려주었습니다.' };
    }
  } catch (x) { console.error('제미나이 전용창: ' + (x && x.stack || x)); return { ok: false, message: '서버에서 막힘: ' + String((x && x.message) || x).slice(0, 200) }; }
  return { ok: false, message: '모르는 동작' };
}
// 설정 카드에 보일 한 줄
function gd_useLine_() { var b = gd_book_(), now = Date.now(); return '지난 5시간에 넥스가 쓴 몫: ' + ['C', 'N', 'H'].map(function (m) { var n = b.use.filter(function (u) { return u.m === m && now - u.at < GD_SPAN_; }).length; return GD_KO_[m] + ' ' + n + '/' + gd_cap_(m) + ((b.stop[m] || 0) > now ? '(쉬는 중)' : ''); }).join(' · ') + (gd_live_() ? '' : ' · 지금은 PC의 크롬이 물으러 오지 않음'); }

// 모든 팀이 같은 지침(업무관리자/넥스_자문지침.md) 가운데 일할 때 쓰는 절만 — 세법 결론을 내거나 살피는 팀에만 싣는다. 파일이 없으면 싣지 않는다
function gm_guide_(o) {
  if (typeof jt_on_ !== 'function' || !jt_on_({ order: { team: o.team } })) return '';
  var c = CacheService.getScriptCache(), s = c.get('gm_guide');
  if (s === null) { s = ''; try { var d = toolLoadBusinessManager('넥스_자문지침'); s = String((d && d.content) || '').split(/\n(?=## )/).filter(function (x) { return /^## [2348]\./.test(x); }).join('\n').slice(0, 5000); } catch (e) { console.error('자문 지침을 못 읽음: ' + e.message); } c.put('gm_guide', s || '-', 600); }
  return s && s !== '-' ? '\n■ 제미나이 자문과 판단 쪽지 지침\n' + s + '\n' : '';
}
// 달마다 물은 수·받은 수·버린 수·판단팀에 간 수 — 끌 일을 가리고 창구로 몰리는지 본다
function gm_count_(x) {
  try { withLockStrict_(8000, function () { var P = PropertiesService.getScriptProperties(), ym = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM'), d = JSON.parse(P.getProperty('GM_COUNT') || '{}'); if (d.ym !== ym) d = { ym: ym, prev: d.ym ? { ym: d.ym, n: d.n, take: d.take, drop: d.drop, slip: d.slip } : undefined }; ['n', 'take', 'drop', 'slip'].forEach(function (k) { d[k] = (d[k] || 0) + (x[k] || 0); }); P.setProperty('GM_COUNT', JSON.stringify(d)); }); } catch (e) { console.error('자문 횟수를 못 적음: ' + e.message); }
}
// 남은 양으로 본 속도 — 이달 API에 쓴 돈과 요금제에 딸린 크레딧(예산실 기록). 모르는 값은 적지 않는다
function gm_pace_() {
  var out = [];
  try { var d = JSON.parse(PropertiesService.getScriptProperties().getProperty('GM_COUNT') || '{}'); if (d.n && d.ym === Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM')) out.push('이달 법령 자문 ' + d.n + '건: 반박 받음 ' + (d.take || 0) + ' · 버림 ' + (d.drop || 0) + ' · ' + og_nm_('judge') + '에 물은 일 ' + (d.slip || 0) + '건(' + Math.round((d.slip || 0) / d.n * 100) + '%' + (d.n >= 10 && d.slip / d.n > 0.2 ? ', 다섯에 하나를 넘음' : '') + ')'); } catch (e) {}
  try {
    var b = uwBudget_(), now = new Date(), day = Number(Utilities.formatDate(now, 'Asia/Seoul', 'd')), last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), cr = (UW_PLANS_[b.plan] || {}).credit, used = uwUsd_(b.used);
    if (cr && b.used != null) { var end = day >= 3 && used > 0 ? Math.floor(cr / (used / day)) : 0; out.push('이달 API에 쓴 돈 ' + used + '달러 / ' + b.plan + ' 크레딧 ' + cr + '달러' + (!end ? '' : end < last ? ' · ⚠ 이 속도면 ' + Math.max(end, day) + '일쯤 바닥남' : ' · 이 속도면 이달은 넘지 않음')); }
  } catch (e) { out.push('이달 쓴 돈을 읽지 못함'); }
  return out.join('\n');
}
