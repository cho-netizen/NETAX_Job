// =========================================================
// [2026.11.04 혼자 도는 기능 확대 1순위] 세무사님 "시스템이 꺼져 있어도 독자적으로 돌아가는 기능을 확대할 부분이 있는지 찾아보자" → "일단 1순위만 구현하자"
//  검토서: 총괄관리자\_기록\혼자도는기능_확대_검토_20261104.html (1순위 ①~⑦, 모두 토큰 0·되돌릴 수 있음)
//   ① 고객창구 업로드 → 올린 파일을 바로 미리 읽기 줄·한 바퀴 줄에(장부 「고객 받음」·작업일지·문자는 custUploadNote_에 이미 있었음)
//   ② 법령 개정(환경 감시) → 그 조문을 근거로 쓴 진행 사건 찾아 「답하실 것」(awLawImpact_)
//   ③ 판정·계산이 셈한 법정기한을 장부에 모아 달력·아침 문자에(awDeadlines…)
//   ④ 미수 30일 넘은 수금 → 「답하실 것」(awUnpaidCheck_)
//   ⑤ 오래 멈춘 진행 사건 → 「답하실 것」(awStaleCheck_)
//   ⑥ 완료 사건 공유 정리를 새벽 2시 묶음에서(awNightly_가 t6ShareCleanup_ 부름)
//   ⑦ 배포 때 엔진·판정 회귀 자동 — PC 쪽 tools/mark-deployed.js --start
//  「답하실 것」 = 대시보드 카드(Federation.js commStatus_ autoNotices) — 세무사님이 [확인]을 누르면 지워진다. 새로 생긴 알림은 아침 문자 "그 밖에" 줄에도 한 번.
//  모두 GAS만, AI 없음, 0원. 값·칸은 바꾸지 않는다(알리기·기록만). 사건별 넥스 미리 읽기 스위치와 무관.
// =========================================================
var AW_NOTICE_PROP_ = 'aw_notices', AW_DEADLINE_PROP_ = 'aw_deadlines', AW_NIGHT_PROP_ = 'aw_nightly_last';
function awToday_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
// [2026.11.12] 세무사님 "<9132일째 움직임이 없음> 시스템 오류 아닌가?" — 사건 행의 수정일은 서버 안에서는 날짜 객체라 String()하면 "Wed Nov 12 2026 …"이 되고,
//  앞 10자 "Wed Nov 12"는 연도가 없어 2001년으로 읽혀 모든 진행 사건이 9,132일째로 올라갔다. 날짜 객체·ISO 글자·요일 글자를 모두 yyyy-MM-dd로.
function awYmd_(v) {
  if (!v) return '';
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd');
  const t = String(v).trim(); if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const ms = Date.parse(t); return isNaN(ms) ? '' : Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yyyy-MM-dd');
}
function awDaysBetween_(a, b) { try { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); } catch (e) { return 0; } }
function awCases_() { try { const r = work_getCases({}); const o = r && r.getContent ? JSON.parse(r.getContent()) : r; return (o && o.cases) || []; } catch (e) { return []; } }
// [2026.11.12] 세무사님 "「답하실 것」에 뭐가 그리 많이 올라가 있는가?" → "권장대로" — 가상·모의·시험 사건은 알림(기한·멈춘 사건·미수)에서 뺀다.
//  예전 /시험용|가상사건/ 은 「가상양도12」·「가상증여9」·「가상상속자문(○○○)_상속_자문」·「모의…」 같은 실제 이름을 못 걸러 진행 사건 전부가 「멈춘 사건」 한 줄씩 올라갔다.
function awVirtual_(c) { const n = String(c && c.사건명 || ''), g = String(c && c.고객명 || ''), o = String(c && c.개요 || ''); return /시험용|가상사건|모의사건/.test(n + o) || /^(가상|모의|시험|테스트)/.test(n.trim()) || /^(가상|모의|시험|테스트)/.test(g.trim()); }
function awOpen_(c) { return c && !caseClosed_(c) && String(c.상태 || '') !== '보류' && !awVirtual_(c); }
// 밤 점검 첫머리: 사건이 달린 알림 중 그 사건이 이제 진행 사건이 아니면(완료·보류·가상·지워짐) 지운다 — 쌓인 것은 세무사님이 줄마다 [확인]을 누르지 않아도 정리되게
function awNoticePrune_(cases) {
  const open = {}; (cases || []).forEach(function (c) { if (c && c.id && awOpen_(c)) open[c.id] = 1; });
  let removed = 0;
  try {
    withLockStrict_(5000, function () {
      const p = PropertiesService.getScriptProperties();
      let q = []; try { q = JSON.parse(p.getProperty(AW_NOTICE_PROP_) || '[]'); } catch (e) { q = []; }
      const bad = function (x) { // [2026.11.12] 날짜 읽기 오류로 올라간 것: 멈춘 사건 열쇠의 마지막 날짜·미수 글의 마지막 고침이 yyyy-MM-dd 꼴이 아님
        if (!x) return true;
        if (x.kind === '멈춘 사건') { const m = /^stale:[^:]*:(.*)$/.exec(String(x.key || '')); return !!m && !/^\d{4}-\d{2}-\d{2}$/.test(m[1]) || /\s[1-9]\d{3,}일째/.test(String(x.text || '')); }
        if (x.kind === '미수') return /마지막 고침/.test(String(x.text || '')) && !/마지막 고침 \d{4}-\d{2}-\d{2}/.test(String(x.text || ''));
        return false;
      };
      const keep = q.filter(function (x) { return !bad(x) && (!(x && x.caseId) || open[x.caseId]); });
      removed = q.length - keep.length;
      if (removed) p.setProperty(AW_NOTICE_PROP_, JSON.stringify(keep));
    });
  } catch (e) {}
  return removed;
}

// ---------- 「답하실 것」 알림 목록 ----------
function awNoticeList_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(AW_NOTICE_PROP_) || '[]'); } catch (e) { return []; } }
function awNoticeAdd_(kind, text, caseId, key, toDigest, caseIds) { // 같은 열쇠는 한 번만(이미 있으면 false) — 새로 생긴 것만 아침 문자 줄에
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!text) return false;
  let added = false;
  try {
    withLockStrict_(5000, function () {
      const p = PropertiesService.getScriptProperties();
      let q = []; try { q = JSON.parse(p.getProperty(AW_NOTICE_PROP_) || '[]'); } catch (e) { q = []; }
      const k = String(key || (kind + ':' + text)).slice(0, 120);
      if (q.some(function (x) { return x && x.key === k; })) return;
      q.push({ id: 'aw_' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), kind: String(kind || '').slice(0, 20), text: text, caseId: String(caseId || ''), key: k, at: caseProcNow_(), caseIds: caseIds && caseIds.length ? caseIds.slice(0, 30).map(String) : undefined });
      p.setProperty(AW_NOTICE_PROP_, JSON.stringify(q.slice(-60)));
      added = true;
    });
  } catch (e) {}
  if (added && toDigest !== false) { try { notifyOwner_('normal', kind + ' — ' + text, caseId); } catch (e) {} }
  return added;
}
function awNoticeSeen_(body) { // 화면 [확인]: id 하나 또는 all
  const id = String(body && body.id || ''), all = !!(body && body.all);
  try {
    withLockStrict_(5000, function () {
      const p = PropertiesService.getScriptProperties();
      let q = []; try { q = JSON.parse(p.getProperty(AW_NOTICE_PROP_) || '[]'); } catch (e) { q = []; }
      q = all ? [] : q.filter(function (x) { return x && x.id !== id; });
      p.setProperty(AW_NOTICE_PROP_, JSON.stringify(q));
    });
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  return { ok: true, left: awNoticeList_().length };
}

// ---------- ① 고객이 보낸 서류(이음챗) → 바로 읽기 줄 ----------
function awPortalUploaded_(wc, fileId) {
  if (!fileId) return;
  try { cpPrereadQueue_(fileId); } catch (e) {}
  if (wc && wc.id) { try { cpFlowQueueAdd_(wc.id, '고객이 보낸 서류', 'read'); } catch (e) {} }
}

// ---------- ② 법령 개정 → 영향 받는 진행 사건 ----------
// 장부의 판정 기록(L.judge)·자문 장부(L.adv)에 "§조"가 적혀 있는 진행 사건을 찾는다. 법령 이름이 그 앞 12자 안에 있으면 "맞음", 없으면 "잠정"(다른 법 같은 조 번호일 수 있음).
var AW_LAW_ALIAS_ = { '소득세법': ['소득세법', '소득령', '소득세법 시행령', '소득세법시행령', '소득세법 시행규칙'], '상속세 및 증여세법': ['상증법', '상증세법', '상증령', '상속세 및 증여세법', '상속세및증여세법', '상증규칙'],
  '조세특례제한법': ['조특법', '조특령', '조세특례제한법', '조특규칙'], '국세기본법': ['국세기본법', '국기법', '국기령', '국세기본법 시행령'], '국세징수법': ['국세징수법', '징수법', '징수령'], '국제조세조정에 관한 법률': ['국조법', '국조령', '국제조세조정'],
  // [2026-12-03] 기장·조정·법인 업무
  '부가가치세법': ['부가가치세법', '부가세법', '부가법', '부가령', '부가가치세법 시행령'], '법인세법': ['법인세법', '법법', '법인령', '법인세법 시행령'], '종합부동산세법': ['종합부동산세법', '종부세법', '종부령'] };
function awLawImpact_(lawName, articles, when) {
  const arts = (articles || []).map(function (a) { return String(a && (a.조 || a) || '').trim(); }).filter(Boolean).slice(0, 40);
  if (!arts.length) return { cases: 0 };
  const base = String(lawName || '').replace(/\s+/g, ''), aliases = AW_LAW_ALIAS_[String(lawName || '')] || AW_LAW_ALIAS_[base] || [String(lawName || '')];
  const esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  const aliasRe = new RegExp('(' + aliases.map(function (a) { return esc(a.replace(/\s+/g, '')); }).join('|') + ')');
  const res = []; const t0 = Date.now();
  awCases_().filter(awOpen_).slice(0, 80).forEach(function (c) {
    if (Date.now() - t0 > 120000) return;
    let L = null; try { L = ledgerLoad_(c.id, true); } catch (e) { L = null; }
    if (!L) return;
    let text = ''; try { text = JSON.stringify({ j: L.judge || {}, a: L.adv || {} }); } catch (e) { text = ''; }
    if (!text || text.indexOf('§') === -1) return;
    const hit = [], soft = [];
    arts.forEach(function (art) {
      const re = new RegExp('§\\s*' + esc(art) + '(?![0-9의])', 'g'); let m;
      while ((m = re.exec(text))) { const before = text.slice(Math.max(0, m.index - 14), m.index).replace(/\s+/g, ''); (aliasRe.test(before) ? hit : soft).push(art); if (hit.length + soft.length > 40) break; }
    });
    const u = function (arr) { return arr.filter(function (v, i, a) { return a.indexOf(v) === i; }); };
    if (hit.length || soft.length) res.push({ caseId: c.id, 사건명: String(c.사건명 || c.고객명 || ''), 맞음: u(hit), 잠정: u(soft).filter(function (a) { return hit.indexOf(a) === -1; }) });
  });
  res.forEach(function (r) {
    const line = '「' + lawName + '」 ' + (when || '개정') + ' — 바뀐 조문 ' + (r.맞음.length ? r.맞음.map(function (a) { return '§' + a; }).join('·') : '') + (r.잠정.length ? (r.맞음.length ? ' · 잠정 ' : '잠정 ') + r.잠정.map(function (a) { return '§' + a; }).join('·') : '')
      + '을(를) 근거로 쓴 사건 「' + r.사건명 + '」 — 판정·자문을 다시 볼 것';
    try { caseProcAlert_(r.caseId, '법령 개정', line); } catch (e) {}
    // [2026-12-30 헛일 줄이기] 사건마다 넥스를 깨워 한 줄 받던 것은 걷음 — 위 사건 알림과 아래 법 하나에 한 건짜리 알림으로 충분(12월 38번 중 31번이 「말 걸 일 없음」)
  });
  // [2026-12-23 넥스 봇 글 재검토 ⑦] 알림은 사건마다가 아니라 법 하나에 한 건 — 12-20에 같은 개정이 사건 수만큼 쌓였다. 사건별 기록(위 두 줄)은 그대로, 밤 검토서 갱신은 caseIds로 찾는다
  if (res.length) {
    const allArts = res.reduce(function (a, r) { return a.concat(r.맞음, r.잠정); }, []).filter(function (v, i, a) { return a.indexOf(v) === i; });
    awNoticeAdd_('법령 개정 영향', '「' + lawName + '」 ' + (when || '개정') + ' — 바뀐 조문 ' + allArts.slice(0, 6).map(function (a) { return '§' + a; }).join('·') + (allArts.length > 6 ? ' 외 ' + (allArts.length - 6) : '') + '을(를) 근거로 쓴 사건 ' + res.length + '건: ' + res.slice(0, 8).map(function (r) { return r.사건명; }).join(', ') + (res.length > 8 ? ' 외 ' + (res.length - 8) : '') + ' — 판정·자문을 다시 볼 것',
      res.length === 1 ? res[0].caseId : '', 'law:' + base + ':' + (when || '') + ':' + arts.slice(0, 6).join(','), undefined, res.map(function (r) { return r.caseId; }));
  }
  return { cases: res.length, list: res };
}

// ---------- ③ 법정기한 모으기 → 장부(사건 기록부) · 달력 · 아침 문자 ----------
// 판정 결과(r) 안에서 이름에 기한·마감·만료가 든 날짜(YYYY-MM-DD)를 4단계까지 훑어 모은다 — 값은 그대로, 이름은 열쇠 이름(한글)
function awDeadlinesFromResult_(r) {
  const out = [], seen = {};
  const push = function (name, v, flag) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return; const k = name + '@' + v; if (seen[k] || out.length >= 12) return; seen[k] = 1; out.push({ 이름: String(name).slice(0, 40), 날짜: String(v), 잠정: !!flag }); };
  const walk = function (o, depth, pname, flag, inArr) {
    if (!o || typeof o !== 'object' || depth > 4) return;
    if (Array.isArray(o)) { o.forEach(function (x) { if (x && typeof x === 'object') { if (x.마감 || x.기한) push(String(x.이름 || x.종류 || x.사유 || pname || '기한'), x.마감 || x.기한, flag || x.잠정); walk(x, depth + 1, pname, flag || x.잠정, true); } }); return; }
    Object.keys(o).forEach(function (k) { const v = o[k]; if (inArr && (k === '마감' || k === '기한')) return; /* 배열 줄은 위에서 이름 붙여 넣었음 */ if (/^(기한|마감|만료|신고기한|납부기한)$|기한$|마감$|만료일?$/.test(k) && typeof v === 'string') push(k, v, flag || o.잠정); else if (v && typeof v === 'object') walk(v, depth + 1, k, flag || o.잠정, false); });
  };
  walk(r, 0, '', !!(r && r.잠정), false);
  return out;
}
// 한 사건의 기한 = 판정 기록(L.judge[*].기한) + 사건 행 법정일. 사건 기록부 sv.autoDeadlines에 두고(바뀔 때만 씀), 바뀌면 달력을 뒤에서 다시 맞춘다
function awDeadlinesCollect_(c) {
  if (!c || !c.id) return [];
  let L = null; try { L = ledgerLoad_(c.id, true); } catch (e) { L = null; }
  const list = [], seen = {};
  const add = function (d, src) { if (!d || !d.날짜 || seen[d.이름 + '@' + d.날짜]) return; seen[d.이름 + '@' + d.날짜] = 1; list.push({ 이름: d.이름, 날짜: d.날짜, 잠정: !!d.잠정, 출처: src }); };
  if (L && L.judge) Object.keys(L.judge).forEach(function (k) { const j = L.judge[k]; (j && j.기한 || []).forEach(function (d) { add(d, '판정 ' + k.split('@')[0]); }); });
  list.sort(function (a, b) { return a.날짜 < b.날짜 ? -1 : 1; });
  try {
    const sv0 = caseProcLoad_(c.id) || {};
    if (JSON.stringify(sv0.autoDeadlines || []) !== JSON.stringify(list)) {
      caseProcPatch_(c.id, function (sv) { sv.autoDeadlines = list; });
      try { bgEnqueue_('case_calendar', { caseId: c.id }, 'cal_' + c.id, '법정기한 모음 바뀜'); } catch (e) {}
    }
  } catch (e) {}
  return list;
}
// 밤에 전체: 진행 사건의 기한을 한 표(스크립트 속성)로 — 아침 문자·대시보드는 드라이브를 안 열고 이 표만 읽는다. 30일 안 기한은 「답하실 것」에 한 번.
function awDeadlinesNightly_(cases) {
  const today = awToday_(), rows = [], t0 = Date.now();
  (cases || awCases_()).filter(awOpen_).forEach(function (c) {
    if (Date.now() - t0 > 150000) return;
    const ds = awDeadlinesCollect_(c).slice(); // 사본 — 사건 법정일을 기록부 목록에 섞지 않게(섞이면 밤마다 기록부를 다시 쓰게 됨)
    if (c.법정일 && /^\d{4}-\d{2}-\d{2}$/.test(String(c.법정일))) ds.push({ 이름: '법정기한(사건)', 날짜: String(c.법정일), 잠정: false, 출처: '사건' });
    ds.forEach(function (d) {
      if (d.날짜 < today) return;
      rows.push({ caseId: c.id, 사건명: String(c.사건명 || c.고객명 || '').slice(0, 30), 이름: d.이름, 날짜: d.날짜, 잠정: !!d.잠정 });
      const left = awDaysBetween_(today, d.날짜);
      if (left <= 30 && d.출처 !== '사건') awNoticeAdd_('기한', (left === 0 ? '오늘' : left + '일 뒤') + ' ' + d.날짜 + ' ' + d.이름 + (d.잠정 ? '(잠정)' : '') + ' — 「' + String(c.사건명 || c.고객명 || '') + '」', c.id, 'dl:' + c.id + ':' + d.이름 + '@' + d.날짜);
    });
  });
  rows.sort(function (a, b) { return a.날짜 < b.날짜 ? -1 : 1; });
  try { PropertiesService.getScriptProperties().setProperty(AW_DEADLINE_PROP_, JSON.stringify(rows.slice(0, 200))); } catch (e) {}
  return rows;
}
function awDeadlineLines_(days) { // 아침 문자용: 오늘~days일 안 기한(사건 법정일은 문자 본문이 따로 세므로 뺌)
  const today = awToday_(); let rows = []; try { rows = JSON.parse(PropertiesService.getScriptProperties().getProperty(AW_DEADLINE_PROP_) || '[]'); } catch (e) { rows = []; }
  return rows.filter(function (r) { return r.이름 !== '법정기한(사건)' && r.날짜 >= today && awDaysBetween_(today, r.날짜) <= (days || 7); })
    .map(function (r) { return '· ' + r.날짜.slice(5) + ' ' + r.이름 + (r.잠정 ? '(잠정)' : '') + ' ' + r.사건명; });
}

// ---------- ④ 미수 수금 ----------
// 청구 = 사건개요.청구액(처리개요 수금 카드) · 받음 = 상담 기록의 금액(화면 수금 셈과 같은 자료). 고객 단위로 세고, 청구 적은 사건 중 가장 늦게 고친 날부터 30일 넘으면 알림.
function awUnpaidCheck_(cases, days) {
  const lim = days || 30, today = awToday_();
  let logs = []; try { logs = (client_getConsultLogs({}) || {}).logs || []; } catch (e) { logs = []; }
  const paid = {}; logs.forEach(function (l) { const n = Number(l.금액) || 0; if (n > 0 && l.고객ID) paid[l.고객ID] = (paid[l.고객ID] || 0) + n; });
  const bill = {};
  (cases || awCases_()).forEach(function (c) {
    if (!c.고객ID || awVirtual_(c)) return; // [2026.11.12] 가상·모의 사건의 청구액은 미수가 아니다
    if (String(c.상태 || '').trim() === '취소') return; // [2026.12.04 취소 ㉣] 취소 사건의 청구액은 미수가 아니다(이미 받은 돈은 수금 기록 그대로)
    let ov = c.사건개요; if (typeof ov === 'string') { try { ov = JSON.parse(ov); } catch (e) { ov = {}; } }
    const amt = Number(String((ov || {}).청구액 || '').replace(/[^\d]/g, '')) || 0; if (!amt) return;
    const b = bill[c.고객ID] = bill[c.고객ID] || { 고객명: c.고객명, 청구: 0, 사건: [], 마지막: '' };
    b.청구 += amt; b.사건.push(String(c.사건명 || '')); const d = awYmd_(c.수정일) || awYmd_(c.의뢰일); if (d > b.마지막) b.마지막 = d;
  });
  const out = [];
  Object.keys(bill).forEach(function (cid) {
    const b = bill[cid], due = b.청구 - (paid[cid] || 0);
    if (due <= 0 || !b.마지막 || awDaysBetween_(b.마지막, today) < lim) return;
    out.push({ 고객ID: cid, 고객명: b.고객명, 미수: due });
    awNoticeAdd_('미수', '「' + b.고객명 + '」 미수 ' + due.toLocaleString('ko-KR') + '원(청구 ' + b.청구.toLocaleString('ko-KR') + ' − 받음 ' + (paid[cid] || 0).toLocaleString('ko-KR') + ') — ' + b.사건.slice(0, 2).join(', ') + ', 마지막 고침 ' + b.마지막, '', 'unpaid:' + cid + ':' + due);
  });
  return out;
}

// ---------- ⑤ 오래 멈춘 사건 ----------
// 마지막 움직임 = 사건 행 수정일 · 작업일지 마지막 날 · 사건 기록부(workLog·fileChanges) 마지막 시각 중 가장 늦은 것. 기본 14일(스크립트 속성 AW_STALE_DAYS로 바꿈).
function awStaleCheck_(cases) {
  let lim = 14; try { lim = Number(PropertiesService.getScriptProperties().getProperty('AW_STALE_DAYS')) || 14; } catch (e) {}
  const today = awToday_(), out = [], t0 = Date.now();
  (cases || awCases_()).filter(awOpen_).forEach(function (c) {
    if (Date.now() - t0 > 100000) return;
    let last = awYmd_(c.수정일) || awYmd_(c.의뢰일);
    (Array.isArray(c.작업일지) ? c.작업일지 : []).forEach(function (e) { const d = awYmd_(e && e.date); if (d > last) last = d; });
    try { const sv = caseProcLoad_(c.id) || {}; [].concat(sv.workLog || [], sv.fileChanges || [], sv.alerts || []).forEach(function (e) { const d = awYmd_(e && e.at); if (d > last) last = d; }); } catch (e) {}
    if (!last || last < '2020-01-01' || awDaysBetween_(last, today) < lim) return; // 2020년 전 날짜는 읽기 오류로 보고 올리지 않는다
    let wait = 0; try { const L = ledgerLoad_(c.id, true); Object.keys((L && L.ev) || {}).forEach(function (p) { if (L.ev[p] && L.ev[p].state === '증빙받을것') wait++; }); } catch (e) {}
    out.push({ caseId: c.id, 사건명: c.사건명, 마지막: last, 받을서류: wait });
    awNoticeAdd_('멈춘 사건', '「' + String(c.사건명 || c.고객명 || '') + '」 ' + awDaysBetween_(last, today) + '일째 움직임 없음(마지막 ' + last + ')' + (wait ? ' — 받을 서류 ' + wait + '개 남음' : ''), c.id, 'stale:' + c.id + ':' + last);
  });
  return out;
}

// [2026.11.13 5차 검문 — 세무사님 "제발 제대로 사용할 수 있게 해 달라"] 실사건 장부 건강표 — 5차 점검의 일곱 가지는 모두 "실사건에서 조용히 비어 있는 것"이라
//  세무사님이 넥스를 불러 보시기 전엔 아무도 몰랐다. 밤마다(GAS만, 0원) 진행 중 실사건마다 센다: 폴더 서류 수 · 장부 서류 줄 · 계산 칸 · 「기타」나 이름과 어긋난 종류 · 폴더에 없는 파일 줄.
//  고칠 수 있는 것은 그 자리에서 고친다(없는 파일 줄 걷기·계산 칸 0이면 첫 바퀴 다시 줄 세우기). 이틀 밤 잇달아 계산 칸이 0이면 아침 「답하실 것」에 한 줄(무엇이 막혔는지).
var AW_HEALTH_PROP_ = 'aw_ledger_health';
// [2026.11.13 5차 재점검 C] 밤 점검 묶음 전체(awNightly_)가 구글 실행 한도 6분 안에 끝나게 — 묶음이 시작한 때(startedAt)부터 5분이 지나면 남은 사건은 다음 밤으로
// [2026.11.13 5차 재점검 G] 서류 수는 서류·사진만 센다(검토서 같은 산출물·의뢰서·시스템 파일 빼고). 양도·증여·상속은 계산 칸, 그 밖(불복·조사·자문 등)은 서류 줄로 잰다
function awLedgerHealth_(cases, startedAt) {
  const t0 = Date.now(), rows = [];
  // 새벽 2시 큰 묶음(runNightlyChiefManager)이 시작한 때가 있으면 그것, 없으면(「혼자 도는 점검 지금」 단추로 지금 돌림) 이 묶음 시작 — 그때부터 5분 20초가 지나면 멈춤(6분 한도 전)
  const T0 = (typeof NX_NIGHT_T0_ === 'number' && NX_NIGHT_T0_) ? NX_NIGHT_T0_ : (Number(startedAt) || t0);
  if (Date.now() - T0 > 290000) return { 사건: 0, 빨강: 0, 걷음: 0, 어긋남: 0, 건너뜀: '밤 묶음 시간이 모자라 다음 밤에' };
  let prev = {}; try { prev = JSON.parse(PropertiesService.getScriptProperties().getProperty(AW_HEALTH_PROP_) || '{}').byId || {}; } catch (e) { prev = {}; }
  const byId = Object.assign({}, prev); // 이번 밤에 못 본 사건은 지난 결과를 그대로 둔다
  // 지난번에 본 지 오래된 사건부터(못 본 사건이 먼저) — 시간이 모자라 멈춰도 밤마다 돌아가며 모두 본다
  const order = (cases || []).slice().sort(function (a, b) { return String((prev[a.id] && prev[a.id].at) || '').localeCompare(String((prev[b.id] && prev[b.id].at) || '')); });
  order.forEach(function (c) {
    if (Date.now() - T0 > 320000) return;
    if (String(c.상태 || '') !== '진행' || awVirtual_(c) || !String(c.폴더ID || '').trim()) return;
    const h = { 사건: String(c.사건명 || '').slice(0, 30), 서류: 0, 서류줄: 0, 칸: 0, 어긋남: 0, 걷음: 0, 고침: [] };
    try {
      const files = typeof cpWatchFiles_ === 'function' ? cpWatchFiles_(c) : []; // 잘림 표시(truncated)를 그대로 넘긴다 — 거르면 표시가 사라진다(A)
      h.서류 = files.filter(function (f) { return f && (f.kind === 'doc' || f.kind === 'image'); }).length;
      if (files.truncated) h.고침.push('폴더 파일이 많아 목록이 잘림 — 없는 파일 줄은 걷지 않음');
      if (files.length && typeof ledgerDocGone_ === 'function') { const g = ledgerDocGone_(c.id, files, []); h.걷음 = (g && g.n) || 0; if (h.걷음) { h.고침.push('없는 파일 줄 ' + h.걷음 + '개 걷음'); cpFlowQueueAdd_(c.id, '밤 점검 — 없는 파일 줄 정리 뒤 다시 읽기', 'read'); } }
      const L = ledgerLoad_(c.id, true) || {};
      Object.keys(L.rows || {}).forEach(function (p) {
        const r = L.rows[p];
        if (/^doc:.+\.role$/.test(p)) {
          h.서류줄++;
          const nm = p.slice(4, -5), nk = typeof ledgerDocNamed_ === 'function' ? ledgerDocNamed_(nm, '') : null;
          if (r && r.state === '확정' && nk && (String(r.v) === '기타' || (!nk.ok.test(String(r.v)) && String(r.v).indexOf(nk.kind) === -1))) h.어긋남++;
        } else if (!/^(doc:|q:|기준일$)/.test(p) && r && r.v !== '' && r.v != null) h.칸++;
      });
      const taxCase = /^(transfer|gift|inheritance)$/.test(String(c.세목 || '')); // 계산 칸이 있는 세목만 계산 칸으로 잰다(G)
      h.잣대 = taxCase ? '계산 칸' : '서류 줄';
      if (h.서류 && (taxCase ? !h.칸 : !h.서류줄)) {
        caseProcPatch_(c.id, function (sv) { if (sv.firstPass) delete sv.firstPass.queued; });
        cpFlowQueueAdd_(c.id, '첫 바퀴 — 밤 점검: 서류 ' + h.서류 + '개인데 계산 칸 0', 'read');
        h.고침.push('첫 바퀴 다시 줄 세움');
        const was = prev[c.id];
        if (was && was.빨강) awNoticeAdd_('장부 비어 있음', '「' + h.사건 + '」 폴더 서류 ' + h.서류 + '개인데 이틀 밤째 장부 ' + h.잣대 + '이 0 — 서류 읽기가 막혔을 수 있음(설정 › 운영·개발 탭 「오류 기록」 카드·사건 장부 기록에서 까닭 확인)', c.id, 'health0_' + c.id + '_' + caseProcNow_().slice(0, 10), true);
        h.빨강 = true;
      }
      if (h.어긋남) h.고침.push('종류 어긋남 ' + h.어긋남 + '개(다음 서류 읽기에서 묻기로)');
    } catch (e) { h.오류 = String(e && e.message || e).slice(0, 80); }
    byId[c.id] = { 서류: h.서류, 칸: h.칸, 빨강: !!h.빨강, at: caseProcNow_() };
    rows.push(h);
  });
  const out = { at: caseProcNow_(), ms: Date.now() - t0, 사건: rows.length, 빨강: rows.filter(function (h) { return !!h.빨강; }).length, rows: rows, byId: byId };
  // 글자를 중간에서 자르면 다음 밤에 못 읽는다(이틀째 알림이 영영 안 뜸) — 길면 사건별 줄(rows)부터 덜어 낸다
  try { let s = JSON.stringify(out); if (s.length > 8500) { out.rows = rows.map(function (h) { return { 사건: h.사건, 서류: h.서류, 칸: h.칸, 빨강: !!h.빨강 }; }); s = JSON.stringify(out); } if (s.length > 8500) { delete out.rows; s = JSON.stringify(out); } if (s.length <= 9000) PropertiesService.getScriptProperties().setProperty(AW_HEALTH_PROP_, s); } catch (e) {}
  return { 사건: out.사건, 빨강: out.빨강, 걷음: rows.reduce(function (t, h) { return t + h.걷음; }, 0), 어긋남: rows.reduce(function (t, h) { return t + h.어긋남; }, 0) };
}
// ---------- 새벽 2시 묶음에서 부르는 것(③④⑤⑥) ----------
function awNightly_() {
  const t0 = Date.now(), r = {};
  const cases = awCases_();
  try { r.밤검토서예약 = nrEnsureTrigger_(); } catch (e) {} // [2026.11.14] 밤 내부검토서 갱신 틱(30분마다, 01~05시만 일함)
  try { r.정리 = awNoticePrune_(cases); } catch (e) { r.정리오류 = String(e && e.message || e).slice(0, 120); } // [2026.11.12] 진행 사건이 아닌 사건의 묵은 알림부터 지움
  try { r.기한 = awDeadlinesNightly_(cases).length; } catch (e) { r.기한오류 = String(e && e.message || e).slice(0, 120); }
  try { r.미수 = awUnpaidCheck_(cases).length; } catch (e) { r.미수오류 = String(e && e.message || e).slice(0, 120); }
  try { r.멈춤 = awStaleCheck_(cases).length; } catch (e) { r.멈춤오류 = String(e && e.message || e).slice(0, 120); }
  try { r.질문정리 = awQuestionsNightly_(cases); } catch (e) { r.질문정리오류 = String(e && e.message || e).slice(0, 120); } // [2026.11.12 넥스 질문 정리 ②⑤]
  try { const s = t6ShareCleanup_(); r.공유거둠 = s && s.done ? s.done.filter(function (d) { return d.unshared; }).length : 0; if (r.공유거둠) awNoticeAdd_('공유 정리', '완료 사건 폴더의 로봇 공유 ' + r.공유거둠 + '개를 거뒀습니다(밤 자동)', '', 'share:' + awToday_(), false); } catch (e) { r.공유오류 = String(e && e.message || e).slice(0, 120); }
  // [2026.11.13 5차 재점검 C] 장부 건강표는 맨 뒤, 그 앞까지의 기록을 먼저 남긴다 — 건강표가 길어져 6분 한도에 걸려도 앞 단계 기록·공유 정리는 빠지지 않게
  r.at = caseProcNow_(); r.ms = Date.now() - t0;
  try { PropertiesService.getScriptProperties().setProperty(AW_NIGHT_PROP_, JSON.stringify(r)); } catch (e) {}
  try { r.장부건강 = awLedgerHealth_(cases, t0); } catch (e) { r.장부건강오류 = String(e && e.message || e).slice(0, 120); } // [2026.11.13 5차 검문]
  r.ms = Date.now() - t0;
  try { PropertiesService.getScriptProperties().setProperty(AW_NIGHT_PROP_, JSON.stringify(r)); } catch (e) {}
  return r;
}
// [2026.11.12 넥스 질문 정리 계획서 ②·⑤ — 세무사님 "넥스선처리를 미리읽기 틱에 얹는 것은 맞는데, 진행중인 사건만을 대상으로" / 결정 다·라 권장대로]
//  밤마다 GAS만(0원): ① 진행 중 실사건에 넥스 차례 물음이 남아 있으면 낮 틱이 넥스를 깨우게 줄을 세운다 ② 완료 사건에 남은 열린 질문은 닫는다 ③ 사건 목록에 없는 장부 파일(가상·모의·지운 사건)은 드라이브 휴지통으로
function awQuestionsNightly_(cases) {
  const out = { 줄세움: 0, 완료닫음: 0, 휴지통: 0 };
  (cases || []).forEach(function (c) {
    try {
      if (caseClosed_(c)) { if (typeof ledgerNexTurnCount_ === 'function' && typeof ledgerCloseAllOpen_ === 'function') { const q = ledgerQRead_(c.id); if (q.remaining.some(function (it) { return !(q.decisions[it.id] && q.decisions[it.id].d); })) { const r = ledgerCloseAllOpen_(c.id, '사건 완료(밤 점검)', 'GAS'); if (r && r.closed) { out.완료닫음 += r.closed; or_deleAdd_({ step: '자동', seat: 'GAS', kind: '완료 사건 질문 닫기', n: r.closed, why: '밤 점검', caseId: c.id }); } } } return; }
      if (String(c.상태 || '') !== '진행' || awVirtual_(c)) return;
      if (typeof ledgerNexTurnCount_ === 'function' && ledgerNexTurnCount_(c.id) > 0 && typeof cpNexQEnqueue_ === 'function') { cpNexQEnqueue_(c.id); out.줄세움++; }
    } catch (e) {}
  });
  try { if (typeof ledgerOrphanTrash_ === 'function' && (cases || []).length) { const r = ledgerOrphanTrash_((cases || []).map(function (c) { return c.id; })); out.휴지통 = (r && r.trashed) || 0; if (out.휴지통) awNoticeAdd_('장부 정리', '사건 목록에 없는 장부 파일 ' + out.휴지통 + '개를 드라이브 휴지통으로 보냈습니다(가상·모의·지운 사건 — 되살릴 수 있음).', '', 'ledger_orphan_' + caseProcToday_(), true); } } catch (e) { out.휴지통오류 = String(e && e.message || e).slice(0, 80); }
  return out;
}
function awNightlyLast_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(AW_NIGHT_PROP_) || 'null'); } catch (e) { return null; } }

// [2026.11.14 밤 내부검토서 갱신] 진행 실사건 「보고서」의 내부 검토서를 컴퓨터가 꺼진 밤(01~05시)에 바뀐 것이 있을 때만 넥스가 고친다
//  (세무사님 원문·규칙: docs/_기록/밤_내부검토서_갱신_계획서_20261114.html)
var NR_STATE_PROP_ = 'nr_state', NR_USE_PROP_ = 'nx_last_use';
var NR_IDLE_MIN_ = 30, NR_START_H_ = 1, NR_END_H_ = 5, NR_REPORT_END_H_ = 8;
var NR_REVIEW_RE_ = /^(종합검토서|개별검토서_.+)\.(md|txt)$/;
var NR_READ_TOOLS_ = /^(ledger_read|case_files|file_read|fact_map|doc_find|law_lookup|law_search|case_ledger|bank_merge)$/; // [2026-12-30] case_status는 뺌 — 만드는 데 오래 걸려 밤 시간을 다 썼다. 필요한 것은 nrPrepare_가 먼저 싣는다
// [2026.11.24] bank_merge — 금융거래 2단계 검토를 개별검토서_금융거래에 다시 인용
function nrHour_() { return Number(Utilities.formatDate(new Date(), 'Asia/Seoul', 'H')); }
// job 화면이 서버를 부를 때마다(manageApp_call) — 5분에 한 번만 속성에 적는다(속성 쓰기 한도)
// [2026.12.23 설정 탭 일소 ㉢] 세무사님 「권커푸배」(계획서 ㉢ — 화면이 켜져 있어도 30분 동안 누르거나 적은 것이 없으면 「쉬심」).
//  새 화면은 마지막 입력 시각(lastInputAt)을 싣는다 → 그 시각만 적는다(뒤 일·10분 흔적은 시각이 그대로라 「쓰는 중」을 늘리지 않음).
//  그 값이 없는 옛 화면(앱에 남은 지난 판)은 예전처럼 부른 때를 적는다. 쓰기 한도 때문에 5분 넘게 앞설 때만 속성에 적는다.
function nrMarkUse_(lastInputAt) {
  try {
    const now = Date.now(), ua = Number(lastInputAt);
    const t = (lastInputAt === undefined || lastInputAt === null) ? now : (ua > 0 ? Math.min(now, ua) : 0);
    if (!t) return;
    const ch = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties();
    let last = Number(ch.get('nr_use_at') || 0);
    if (!last) { last = Number(props.getProperty(NR_USE_PROP_) || 0); if (last) ch.put('nr_use_at', String(last), 21600); }
    if (t - last < 300000) return;
    ch.put('nr_use_at', String(t), 21600); props.setProperty(NR_USE_PROP_, String(t));
  } catch (e) {}
}
// [2026.11.14] 기록 시각은 분까지라 저장과 같은 분 기록도 바뀐 것으로(넥스 기록은 다음 분부터)
function nrAfter_(at, since) { const t = nrTs_(at); return t > 0 && t + 60000 > since; }
function nrTs_(s) { // 'yyyy-MM-dd HH:mm'(한국 시각) → ms
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
  return m ? (Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00+09:00') || 0) : 0;
}
// ── 넥스가 쓴 판(사본) — 「_이전판/_넥스판_이름.json」 {text, prot:[세무사님 문단]} — "_"로 시작해 미리 읽기·감시에서 빠진다
function nrParas_(t) { return String(t || '').replace(/\r/g, '').split(/\n\s*\n/).map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean); }
function nrSnapFolder_(file) { const p = file.getParents(); return p.hasNext() ? my_getOrCreateSubfolder_(p.next(), '_이전판') : null; }
function nrSnapRead_(file) {
  try { const f = nrSnapFolder_(file); if (!f) return null; const it = f.getFilesByName('_넥스판_' + file.getName() + '.json'); if (!it.hasNext()) return null; const o = JSON.parse(it.next().getBlob().getDataAsString('UTF-8')); return o && typeof o.text === 'string' ? { text: o.text, prot: Array.isArray(o.prot) ? o.prot : [] } : null; } catch (e) { return null; }
}
function nrSnapWrite_(file, text, prot) {
  try {
    const f = nrSnapFolder_(file); if (!f) return false;
    const n = '_넥스판_' + file.getName() + '.json', s = JSON.stringify({ v: 1, at: caseProcNow_(), text: String(text || ''), prot: prot || [] });
    const it = f.getFilesByName(n); if (it.hasNext()) it.next().setContent(s); else f.createFile(Utilities.newBlob(s, 'application/json', n));
    return true;
  } catch (e) { return false; }
}
// 세무사님(사람) 문단 = 지금 글 중 넥스가 쓴 판에 없는 문단 + 전에 세무사님 문단으로 잡힌 것(아직 남아 있는 것). 사본이 없으면 넥스가 쓴 글로 본다(검토서는 세무사님 지시로 넥스가 만든다 — 11-14)
function nrProtected_(cur, snap) {
  const now = nrParas_(cur);
  if (!snap) return [];
  const nx = {}; nrParas_(snap.text).forEach(function (p) { nx[p] = 1; });
  const keep = {}; (snap.prot || []).forEach(function (p) { keep[p] = 1; });
  return now.filter(function (p) { return !nx[p] || keep[p]; });
}
// ── [2026.12.25] 문단 잠금 — 세무사님이 보고서 탭 「문단 잠금」으로 잠근 문단은 넥스가 저장·수정·밤 갱신을 해도 그대로 둔다(세무사님이 직접 고치시는 것은 막지 않음)
//  적는 곳: 같은 폴더 「_이전판/_문단잠금_파일ID.json」 {lock:[문단 원문]} — 파일 이름이 바뀌어도 따라간다. 바뀐 글은 막지 않고 잠근 문단만 되돌려 넣은 뒤 넥스에게 알린다
function nrBlocks_(t) { return String(t || '').replace(/\r/g, '').split(/\n[ \t]*\n+/).map(function (s) { return s.replace(/^\n+|\s+$/g, ''); }).filter(function (s) { return s.trim(); }); }
function nrNorm_(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function nrSim_(a, b) { // 글자쌍이 겹치는 비율(0~1)
  const x = nrNorm_(a), y = nrNorm_(b); if (!x || !y) return 0; if (x === y) return 1;
  const m = {}; let n = 0, hit = 0, i;
  for (i = 0; i < x.length - 1; i++) { const k = x.substr(i, 2); m[k] = (m[k] || 0) + 1; n++; }
  for (i = 0; i < y.length - 1; i++) { const k = y.substr(i, 2); n++; if (m[k] > 0) { m[k]--; hit++; } }
  return n ? 2 * hit / n : 0;
}
function nrLockFile_(file) {
  const p = file.getParents(); if (!p.hasNext()) return null;
  const f = p.next().getFoldersByName('_이전판'); if (!f.hasNext()) return null;
  const it = f.next().getFilesByName('_문단잠금_' + file.getId() + '.json'); return it.hasNext() ? it.next() : null;
}
function nrLockRead_(file) {
  const f = nrLockFile_(file); if (!f) return [];
  const o = JSON.parse(f.getBlob().getDataAsString('UTF-8')); return (o && Array.isArray(o.lock)) ? o.lock.map(String) : [];
}
function nrLockWrite_(file, lock) {
  const s = JSON.stringify({ v: 1, at: caseProcNow_(), name: file.getName(), lock: lock }), f = nrLockFile_(file);
  if (f) { f.setContent(s); return; }
  if (!lock.length) return;
  const d = nrSnapFolder_(file); if (!d) throw new Error('잠금을 적을 폴더를 찾지 못했습니다');
  d.createFile(Utilities.newBlob(s, 'application/json', '_문단잠금_' + file.getId() + '.json'));
}
// 잠근 문단을 지금 글에 맞춘다 — 세무사님이 직접 고치신 문단은 고친 글로 따라가고, 지우신 문단은 풀린다
function nrLockSync_(cur, lock) {
  const bl = nrBlocks_(cur), used = {}, out = [];
  lock.forEach(function (p) { const n = nrNorm_(p); for (let i = 0; i < bl.length; i++) if (!used[i] && nrNorm_(bl[i]) === n) { used[i] = 1; out.push(bl[i]); return; } out.push(null); });
  lock.forEach(function (p, k) {
    if (out[k] !== null) return;
    let best = -1, bs = 0.5; bl.forEach(function (b, i) { if (used[i]) return; const s = nrSim_(p, b); if (s > bs) { bs = s; best = i; } });
    if (best >= 0) { used[best] = 1; out[k] = bl[best]; }
  });
  return out.filter(function (x) { return x !== null; });
}
// 새 글에서 바뀌거나 빠진 잠근 문단을 되돌려 넣는다 → { text, back:[되돌린 문단] } — 바뀐 것이 없으면 새 글을 한 글자도 건드리지 않는다
function nrLockKeep_(old, next, lock) {
  const L = nrLockSync_(old, lock || []); if (!L.length) return { text: String(next), back: [], lock: L };
  const ob = nrBlocks_(old), nb = nrBlocks_(next), on = ob.map(nrNorm_), back = [];
  const nn = function () { return nb.map(nrNorm_); };
  const ln = L.map(nrNorm_);
  ln.forEach(function (n, k) {
    let cur = nn(); if (cur.indexOf(n) !== -1) return;
    const oi = on.indexOf(n); let lo = -1, hi = nb.length, i;
    for (i = oi - 1; i >= 0; i--) { const j = cur.indexOf(on[i]); if (j !== -1) { lo = j; break; } }
    for (i = oi + 1; i < on.length; i++) { const j = cur.indexOf(on[i], lo + 1); if (j !== -1) { hi = j; break; } }
    let best = -1, bs = 0.3;
    for (i = lo + 1; i < hi; i++) { if (ln.indexOf(cur[i]) !== -1) continue; const s = nrSim_(L[k], nb[i]); if (s > bs) { bs = s; best = i; } }
    if (best >= 0) nb[best] = L[k]; else nb.splice(lo >= 0 ? lo + 1 : hi, 0, L[k]);
    back.push(L[k]);
  });
  return { text: back.length ? nb.join('\n\n') + '\n' : String(next), back: back, lock: L };
}
// 넥스가 파일을 고쳐 쓰기 직전에 부른다. 잠금 기록을 못 읽으면 저장을 멈춘다(말없이 잠근 문단이 바뀌지 않게)
function nrLockGuard_(file, next) {
  const lock = nrLockRead_(file); if (!lock.length) return { text: String(next), back: [] };
  const r = nrLockKeep_(file.getBlob().getDataAsString('UTF-8'), next, lock);
  if (JSON.stringify(r.lock) !== JSON.stringify(lock)) nrLockWrite_(file, r.lock);
  return r;
}
function nrLockNote_(back) {
  if (!back || !back.length) return '';
  return ' ⚠ 세무사님이 잠근 문단 ' + back.length + '개는 바꾸지 않고 원래 글로 두었다(' + back.map(function (p) { return '「' + nrNorm_(p).slice(0, 30) + '…」'; }).join(', ') + '). 그 문단을 고쳐야 하면 까닭과 고칠 글을 세무사님께 말씀드려라 — 잠금은 세무사님만 푸신다.';
}
// 화면 입구 doc_para_lock { fileId, op:'list'|'on'|'off'|'keep', para, content } — list 잠근 문단 · on/off 세무사님 단추 · keep 넥스 수정안을 넣기 전에 잠근 문단을 되돌린 글
function docParaLock_(b) {
  let f; try { f = DriveApp.getFileById(String(b.fileId || '')); } catch (e) { return { error: '문서를 찾지 못했습니다.' }; }
  if (!/\.(md|txt)$/i.test(f.getName())) return b.op === 'keep' ? { text: String(b.content || ''), back: [] } : { error: '글 문서(.md)에서만 문단을 잠글 수 있습니다.' };
  const op = String(b.op || 'list'), lock = nrLockRead_(f);
  if (op === 'list') return { lock: lock };
  const cur = f.getBlob().getDataAsString('UTF-8');
  if (op === 'keep') { const r = nrLockKeep_(typeof b.old === 'string' ? b.old : cur, String(b.content || ''), lock); return { text: r.text, back: r.back }; }
  const n = nrNorm_(b.para); if (!n) return { error: '잠글 문단에 커서를 두고 눌러 주세요.' };
  if (op === 'off') { const left = lock.filter(function (p) { return nrNorm_(p) !== n; }); nrLockWrite_(f, left); return { lock: left }; }
  if (op !== 'on') return { error: '모르는 요청입니다.' };
  const hit = nrBlocks_(cur).filter(function (p) { return nrNorm_(p) === n; })[0];
  if (!hit) return { error: '이 문단이 드라이브에 저장된 글과 다릅니다. 먼저 저장한 뒤 잠가 주세요.' };
  const next = nrLockSync_(cur, lock); if (!next.some(function (p) { return nrNorm_(p) === n; })) next.push(hit);
  nrLockWrite_(f, next); return { lock: next };
}
// 넥스가 검토서를 저장한 직후(cpNexWroteMark_) — 내부 검토서면 넥스가 쓴 판 사본을 새로 쓴다(그 사이 세무사님이 고치신 문단은 지킬 문단으로 넘김)
function nrNexWroteHook_(fileId) {
  try {
    const file = DriveApp.getFileById(fileId); if (!NR_REVIEW_RE_.test(file.getName())) return;
    const now = file.getBlob().getDataAsString('UTF-8');
    const old = nrSnapRead_(file);
    let pre = null; try { const bk = nrSnapFolder_(file).getFilesByName(file.getName()); if (bk.hasNext()) pre = bk.next().getBlob().getDataAsString('UTF-8'); } catch (e) { pre = null; }
    const human = pre != null ? nrProtected_(pre, old) : (old ? old.prot : []);
    const nowSet = {}; nrParas_(now).forEach(function (p) { nowSet[p] = 1; });
    nrSnapWrite_(file, now, human.filter(function (p) { return nowSet[p]; }));
  } catch (e) {}
}
// [2026.11.14] 대상 = 진행 실사건(보류·완료·가상 제외) 「보고서」의 내부 검토서 전부 — 따로 목록 없음(세무사님 "원칙대로 하라")
function nrCaseReviews_(c) {
  const out = []; if (!c || !String(c.폴더ID || '').trim()) return out;
  let root; try { root = DriveApp.getFolderById(String(c.폴더ID).trim()); } catch (e) { return out; }
  const it0 = root.getFoldersByName(typeof REPORT_FOLDER_NAME_ !== 'undefined' ? REPORT_FOLDER_NAME_ : '보고서'); if (!it0.hasNext()) return out;
  const it = it0.next().getFiles();
  while (it.hasNext()) { const f = it.next(); if (NR_REVIEW_RE_.test(f.getName())) out.push({ caseId: c.id, case: String(c.사건명 || c.고객명 || ''), 상태: String(c.상태 || ''), fileId: f.getId(), name: f.getName(), at: Utilities.formatDate(f.getLastUpdated(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') }); }
  return out;
}
function nrTargets_(cases) {
  const out = [];
  (cases || awCases_()).forEach(function (c) { if (c && String(c.상태 || '') === '진행' && !awVirtual_(c)) nrCaseReviews_(c).forEach(function (x) { out.push(x); }); });
  return out;
}
// ── 바뀐 것 찾기(GAS, 0원) — 검토서를 마지막으로 고친 뒤로
//  [2026-12-30 헛일 줄이기] 세무사님 「밤검토서가 쓰레기가 아닌지 제대로 분석해 봐라」 → 「꼭 필요한 것만 남기고 나머지는 과감하게 없애거나 줄여라」
//   12월 125번·약 38달러 중 71번이 시간이 모자라 아무것도 못 남겼고, 고친 것도 절반은 「결론 그대로」라는 메모였다. 검토서의 결론을 바꿀 만한 셋만 센다:
//   ① 고객이 새로 보낸 서류(낮에 이어 하기가 이미 본 것은 뺌) ② 세무사님이 장부에 정하신 값 ③ 아직 넥스가 안 본 사실이 적힌 고객 글.
//   넥스 자신이 적은 기록·계산 저장본·기한 지남·법령 알림(따로 알림이 감)·서버가 떼어 온 서류는 세지 않는다
function nrChanges_(c, fileIds, since) {
  const out = [], seen = {};
  const add = function (s) { s = String(s).slice(0, 140); if (!seen[s]) { seen[s] = 1; out.push(s); } };
  const sv = caseProcLoad_(c.id) || {}, ran = {};
  ((sv.nexFollow && sv.nexFollow.runs) || []).forEach(function (r) { (r.ids || []).forEach(function (k) { ran[k] = 1; }); });
  (Array.isArray(sv.fileChanges) ? sv.fileChanges : []).forEach(function (x) {
    if (!x || fileIds.indexOf(x.id) !== -1 || !/^(새|바뀜)$/.test(String(x.kind || '')) || !nfIncoming_(x) || ran[x.id + '@' + (Number(x.m) || 0)]) return;
    if (nrAfter_(x.at, since)) add('서류 ' + x.kind + ': ' + (x.dir ? x.dir + '/' : '') + x.name);
  });
  let L = null; try { L = ledgerLoad_(c.id, true); } catch (e) { L = null; }
  const nrNoise = function (e) { return e.by !== '세무사님' || !/^(값 정함|답 반영)$/.test(String(e.what || '')) || /^(doc|q|chk):/.test(String(e.path || '')); }; // 서류 종류·물음·넥스 기록은 빼고 세무사님이 정하신 값만
  ((L && L.log) || []).forEach(function (e) { if (e && !nrNoise(e) && nrAfter_(e.at, since)) add('사건 장부(세무사님): ' + e.what + (e.path ? ' — ' + e.path : '') + (e.detail ? ' — ' + String(e.detail).slice(0, 60) : '')); });
  (Array.isArray(sv.eumIn) ? sv.eumIn : []).forEach(function (x) { if (x && !x.seen && Number(x.at) > since && nfTextFact_(x.t)) add('이음챗 고객 글(' + Utilities.formatDate(new Date(Number(x.at)), 'Asia/Seoul', 'MM-dd HH:mm') + '): 「' + String(x.t || '').slice(0, 100) + '」'); });
  return out.slice(0, 40);
}
// 신고를 이미 낸 사건 — 사건 폴더 첫 자리나 「_신고제출」에 납부서·접수증이 있음(파일 지문으로, 0원). 결론을 바꿀 일이 아니라 밤에 보지 않는다
function nrFiled_(sv) {
  const fp = (sv && sv.fileFp) || {};
  return Object.keys(fp).some(function (k) { const x = fp[k] || {}; return /^(_신고제출.*)?$/.test(String(x.d || '')) && /(납부서|접수증)/.test(String(x.n || '')); });
}
// ── 고치기 — 찾아 바꾸기(한 곳만) → 세무사님 문단이 그대로인지 → 새로 넣은 세액 숫자가 계산 저장본에 있는지
function nrApplyEdits_(text, edits, prot) {
  let t = String(text || '');
  for (let i = 0; i < (edits || []).length; i++) {
    const e = edits[i] || {}, f = String(e.find || '');
    if (!f) return { error: (i + 1) + '번째 고침: 찾을 글이 비었음' };
    const at = t.indexOf(f);
    if (at < 0) return { error: (i + 1) + '번째 고침: 검토서에서 못 찾음 — 「' + f.slice(0, 60) + '」(지금 글을 그대로 옮겨 적어라)' };
    if (t.indexOf(f, at + 1) !== -1) return { error: (i + 1) + '번째 고침: 같은 글이 두 곳 이상 — 앞뒤를 더 붙여 한 곳만 가리켜라' };
    t = t.slice(0, at) + String(e.replace == null ? '' : e.replace) + t.slice(at + f.length);
  }
  const have = {}; nrParas_(t).forEach(function (p) { have[p] = 1; });
  const lost = (prot || []).filter(function (p) { return !have[p]; });
  if (lost.length) return { error: '세무사님이 쓰신 문단은 한 글자도 바꾸거나 지우지 않는다 — 바뀐 문단 ' + lost.length + '개: 「' + lost[0].slice(0, 80) + '」 … 그 문단은 그대로 두고, 달라 보이는 점은 summary에 적어라', lost: lost };
  const trace = function (x) { return (String(x).match(/밤 갱신|\d{4}-\d{2}-\d{2}\s*(갱신|반영)\s*[:：]|전\s[^\n]{1,80}→\s*지금/g) || []).length; }; // [2026-12-30] 세무사님 「검토서를 중간과정 없이 최종본으로」
  if (trace(t) > trace(text)) return { error: '검토서에는 최종 내용만 둔다 — 「(날짜) 밤 갱신」·「전 ○○ → 지금 △△」 같은 고친 흔적을 빼고 다시 저장하라(무엇이 바뀌었는지는 summary에)' };
  return { text: t };
}
function nrNewTaxNums_(c, before, after) {
  if (typeof citeTaxFigures_ !== 'function') return [];
  let a = [], b = []; try { a = citeTaxFigures_(c, before).없음 || []; b = citeTaxFigures_(c, after).없음 || []; } catch (e) { return []; }
  const had = {}; a.forEach(function (s) { had[String(s).replace(/,/g, '')] = 1; });
  return b.filter(function (s) { return !had[String(s).replace(/,/g, '')]; });
}
// ── [2026-12-30 헛일 줄이기] 이어 하기 기록 — 예전에는 5분 한도에 걸리면 읽은 것을 버리고 다음 밤에 처음부터 다시 했다(한 사건은 32번 돌아 한 번만 끝남).
//  이제 단계마다 「_이전판/_밤이어하기_사건.json」에 적어 두고 30분 뒤 틱이 그 자리에서 잇는다. 세 번 나눠서도 못 끝내면 그만두고 알린다
var NR_TRIES_ = 3;
function nrStateFile_(caseId, file) { const f = nrSnapFolder_(file); if (!f) return null; const n = '_밤이어하기_' + caseId + '.json', it = f.getFilesByName(n); return { folder: f, name: n, file: it.hasNext() ? it.next() : null }; }
function nrStateRead_(caseId, file) { try { const s = nrStateFile_(caseId, file); return s && s.file ? JSON.parse(s.file.getBlob().getDataAsString('UTF-8')) : null; } catch (e) { return null; } }
function nrStateWrite_(caseId, file, st) {
  try { const s = nrStateFile_(caseId, file); if (!s) return false; if (!st) { if (s.file) s.file.setTrashed(true); return true; } const t = JSON.stringify(st); if (s.file) s.file.setContent(t); else s.folder.createFile(Utilities.newBlob(t, 'application/json', s.name)); return true; } catch (e) { return false; }
}
// AI를 부르기 전에 GAS가 현황과 새 서류를 먼저 읽어 첫 글에 싣는다(0원) — 비싼 AI가 찾아보라고 시키고 기다리다 끝나던 왕복을 없앤다
function nrPrepare_(c, ch, ctx, until) {
  const out = [], ex = function (name, inp, label, n) { if (Date.now() > until) return; let r = null; try { r = caseProcAiLiveExec_(c.id, name, inp, ctx); } catch (e) { r = null; } const t = String((r && r.text) || ''); if (t) out.push('--- ' + label + ' ---\n' + t.slice(0, n)); };
  const ps = ch.map(function (s) { const m = /^서류 (?:새|바뀜): (.+)$/.exec(s); return m && m[1]; }).filter(Boolean);
  if (ps.length) ex('file_read', { files: ps }, '새 서류 — 사실조사팀이 읽은 사실', 13000);
  try { out.push('--- 사건 장부 요약 ---\n' + JSON.stringify(ledgerNexBrief_(c, 6000)).slice(0, 7000)); } catch (e) {}
  return out.length ? '[GAS가 미리 읽어 둔 것 — 같은 것을 도구로 다시 읽지 않는다]\n' + out.join('\n\n') : '';
}
// ── 한 사건 — 넥스가 한 번 파악하고 그 사건의 밤 갱신 검토서를 이어서 본다
function nrReviewCase_(c, fileIds, deadlineAt) {
  const t0 = Date.now(), files = [];
  fileIds.forEach(function (id) {
    let f = null; try { f = DriveApp.getFileById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; }
    if (!f) return;
    const sv = caseProcLoad_(c.id) || {}, last = (sv.nightReview && sv.nightReview[id]) || {};
    const since = Math.max(f.getLastUpdated().getTime(), Number(last.ms) || nrTs_(last.at));
    const text = f.getBlob().getDataAsString('UTF-8');
    files.push({ id: id, file: f, name: f.getName(), since: since, text: text, prot: nrProtected_(text, nrSnapRead_(f)).concat(nrLockRead_(f).map(nrNorm_)).filter(function (p, i, a) { return a.indexOf(p) === i; }) });
  });
  if (!files.length) return { skipped: '검토서 파일이 없음(지워졌거나 휴지통)' };
  const since = Math.min.apply(null, files.map(function (x) { return x.since; })), f0 = files[0].file;
  const mt = function (x) { return x.file.getLastUpdated().getTime(); };
  // 앞 틱에서 하던 것 — 하루 안이고 그사이 검토서가 바뀌지 않았으면 그대로 잇는다
  let st = nrStateRead_(c.id, f0);
  if (st && (Date.now() - (st.at || 0) > 26 * 3600000 || !Array.isArray(st.ch) || files.some(function (x) { return !(st.result || {})[x.id] && Number((st.m || {})[x.id]) !== mt(x); }))) { nrStateWrite_(c.id, f0, null); st = null; }
  if (!st && nrFiled_(caseProcLoad_(c.id))) return { skipped: '신고를 이미 낸 사건' };
  const ch = st ? st.ch : nrChanges_(c, fileIds, since);
  if (!ch.length) return { skipped: '바뀐 것 없음', files: files.map(function (x) { return x.name; }) };
  try { if (String(PropertiesService.getScriptProperties().getProperty('AI_LEAD') || '') === '끄기') return { skipped: 'AI 지휘 꺼짐(스크립트 속성 AI_LEAD = 끄기)' }; } catch (e) {}
  const ctx = { lastItems: null, lookups: [], decisions: [], asks: [], opinions: [], gaps: [], attaches: [], subWon: 0 };
  const tools = caseProcAiLiveTools_().filter(function (t) { return NR_READ_TOOLS_.test(t.name); }).map(function (t) { const x = Object.assign({}, t); delete x.cache_control; return x; });
  tools.push({ name: 'review_edit', description: '검토서 고치기(저장까지) — fileId의 검토서에서 find(지금 글 그대로, 한 곳만 가리킬 만큼)를 replace로 바꾼다. 여러 곳이면 edits에 차례로. summary=바뀐 결론·사실 한 줄(쉬운 말). 세무사님 문단을 건드리거나 계산 저장본에 없는 세액 숫자를 새로 넣으면 저장하지 않고 이유를 돌려준다.',
    input_schema: { type: 'object', properties: { fileId: { type: 'string' }, edits: { type: 'array', items: { type: 'object', properties: { find: { type: 'string' }, replace: { type: 'string' } }, required: ['find', 'replace'] } }, summary: { type: 'string' } }, required: ['fileId', 'edits', 'summary'] } });
  tools.push({ name: 'review_keep', description: '고칠 것 없음 — fileId 검토서는 바뀐 것을 보고도 고칠 곳이 없다(reason 한 줄). 신고·청구를 이미 냈거나 처리방향이 정해져 결론을 바꾸지 않는 경우도 여기에(reason에 그 사정).',
    input_schema: { type: 'object', properties: { fileId: { type: 'string' }, reason: { type: 'string' } }, required: ['fileId', 'reason'] } });
  const system = caseProcAiNexBase_({ doc: true }) + '\n\n[밤 내부검토서 갱신 — 세무사님이 만들라고 하신 내부 검토서를 밤에 살핀다(세무사님이 부르신 대화가 아님)]\n'
    + '- 할 일: 아래 [바뀐 것]이 검토서의 결론·사실관계·쟁점 검토·확인 필요 사항을 바꾸는지 본다. 필요하면 읽기 도구로 서류·장부·조문을 확인한다. 바뀌는 곳만 review_edit로 고치고, 고칠 곳이 없으면 review_keep. 검토서마다 둘 중 하나로 반드시 끝낸다.\n'
    + '- 고치는 법: 새로 갈아엎지 않고 바뀌는 문장만 최종 내용으로 고쳐 쓴다. 검토서에는 고친 흔적(「밤 갱신」·날짜·「전 ○○ → 지금 △△」)을 남기지 않는다 — 무엇이 왜 바뀌었는지는 summary에만 적는다(세무사님 「중간과정 없이 최종본으로」).\n'
    + '- 결론·사실관계·세액·확인할 일이 달라지지 않으면 고치지 않는다. 「확인했으나 결론은 그대로」라는 말을 검토서에 덧붙이지 말고 review_keep으로 끝낸다.\n'
    + '- [세무사님 문단]은 세무사님이 직접 쓰신 글이다 — 한 글자도 바꾸거나 지우지 않는다. 달라 보이는 점은 summary에 적어 알린다.\n'
    + '- 세액은 이 사건 계산 저장본에 있는 숫자만 옮긴다. 계산을 새로 해야 할 일이면 숫자를 쓰지 말고 「확인 필요 — 세액 다시 계산」으로 적는다(밤에는 계산 저장본을 만들지 않는다). 암산 금지.\n'
    + '- 사건 장부·계산기 칸은 바꾸지 않는다. 세무사님 판단이 필요한 것은 case_ledger do=ask(group 붙여)로만 넘긴다(do=set 등 다른 쓰기는 안 됨).\n'
    + '- 작업관리 처리방향이 정해져 있으면(아래 표시) 결론 문장은 바꾸지 말고 「결정과 달라질 수 있음」을 summary나 reason으로만 알린다. 신고·청구를 이미 낸 사건이면 고치지 말고 review_keep(reason에 "신고 뒤 — 수정신고·경정청구 검토 필요 여부")로 끝낸다.\n'
    + '- 모든 글은 한국어. 개인정보(주민번호 뒷자리·계좌)는 적지 않는다. 지어내지 않는다(근거 없으면 [확인 필요]).';
  const first = '사건: ' + String(c.사건명 || c.고객명 || '') + ' (' + (CASEPROC_TAX_LABEL_[c.세목] || c.세목 || '') + ' · ' + (c.업무유형 || '') + ' · 상태 ' + (c.상태 || '') + ')\n'
    + '처리방향: ' + (String(c.처리방향 || '').trim() || '(정해지지 않음)') + '\n'
    + '[바뀐 것 — 검토서를 마지막으로 고친 뒤, GAS가 찾음]\n' + ch.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n') + '\n\n'
    + files.map(function (x) { return '===== 검토서 「' + x.name + '」 (fileId: ' + x.id + ') =====\n' + x.text.slice(0, 40000) + (x.text.length > 40000 ? '\n…(뒤 생략)' : '') + '\n\n[세무사님 문단 ' + x.prot.length + '개 — 바꾸지 말 것]\n' + x.prot.slice(0, 60).map(function (p) { return '· ' + p.slice(0, 200); }).join('\n'); }).join('\n\n');
  const orig = files.map(function (x) { return { id: x.id, name: x.name, text: x.text, prot: x.prot }; }); // [2026-12-30 나-2] 고치기 전 글(두 답 견주기)
  let messages = st ? st.messages || [] : [], won = st ? st.won || 0 : 0, rounds = st ? st.rounds || 0 : 0, calls = [], err = '', more = false;
  const result = st ? st.result || {} : {}; // fileId → {saved, summary, keep}
  const tries = (st ? st.tries || 0 : 0) + 1, m = {}; files.forEach(function (x) { m[x.id] = mt(x); });
  const keepState = function () { nrStateWrite_(c.id, f0, { at: st ? st.at : t0, tries: tries, ch: ch, messages: messages, result: result, won: won, rounds: rounds, m: m }); };
  const pending = function () { return files.filter(function (x) { return !result[x.id]; }).length; };
  const doLog = function (text) { caseProcPatch_(c.id, function (sv) { caseProcLogTo_(sv, { by: '넥스', what: '밤 검토서 갱신', detail: text }); }); };
  if (tries > NR_TRIES_) { // 세 번 나눠서도 못 끝냄 — 같은 일을 다시 사지 않게 닫고 알린다
    nrStateWrite_(c.id, f0, null);
    caseProcPatch_(c.id, function (sv) { sv.nightReview = sv.nightReview || {}; files.forEach(function (x) { if (!result[x.id]) sv.nightReview[x.id] = { at: caseProcNow_(), ms: Date.now(), name: x.name, saved: false, summary: '세 번 나눠 봐도 끝나지 않아 그만둠', won: won }; }); });
    doLog('그만둠 · 바뀐 것 ' + ch.length + '개 · ' + won + '원 · 세 번 나눠 봐도 끝나지 않음');
    return { saved: 0, line: '', changes: ch.length, won: won, error: '세 번 나눠 봐도 끝나지 않아 그만둠 — 넥스 대화에서 「검토서를 갱신하라」고 시켜 주세요' };
  }
  keepState(); // 도는 중에 서버가 끊어도 번수는 센다
  if (!messages.length) {
    const pre = nrPrepare_(c, ch, ctx, Math.min(deadlineAt - 120000, t0 + 90000));
    messages = [{ role: 'user', content: caseProcAiMask_(first + (pre ? '\n\n' + pre : '')) }]; keepState();
  }
  while (pending()) {
    let last = messages[messages.length - 1];
    if (last.role === 'user') {
      if (rounds >= 14) { err = '14단계를 넘어 멈춤'; break; }
      if (Date.now() > deadlineAt - 60000) { more = true; break; }
      const r = caseProcAiCall_(HIGH_MODEL, system, tools, caseProcAiCacheMark_(messages), 6000, 'medium', { kind: '넥스 밤 검토서 갱신', caseId: c.id, caseName: c.사건명 || '', step: rounds + 1, q: '바뀐 것 ' + ch.length + '개' });
      if (r.error) { more = true; break; } // AI 회사 쪽 오류 — 하던 것을 버리지 않고 다음 틱에
      won += r.won || 0; rounds++;
      last = { role: 'assistant', content: r.json.content || [] };
      messages = messages.concat([last]); keepState(); // 산 답은 바로 적어 둔다
    }
    const uses = last.content.filter(function (b) { return b.type === 'tool_use'; });
    if (!uses.length) { err = '넥스가 고치기·그대로 두기 중 하나로 끝내지 않음'; break; }
    if (Date.now() > deadlineAt - 45000) { more = true; break; } // 도구는 다음 틱에 — 답은 이미 적혀 있다
    const results = [];
    uses.forEach(function (u) {
      calls.push(u.name);
      const inp = u.input || {};
      let out = '';
      if (u.name === 'review_edit' || u.name === 'review_keep') {
        const x = files.filter(function (y) { return y.id === String(inp.fileId || ''); })[0];
        if (!x) out = JSON.stringify({ 오류: '그 fileId의 검토서가 이번 목록에 없음' });
        else if (u.name === 'review_keep') { result[x.id] = { keep: String(inp.reason || '').slice(0, 200) }; out = '{"ok":true}'; }
        else {
          const ap = nrApplyEdits_(x.text, inp.edits || [], x.prot);
          const bad = ap.error ? [] : nrNewTaxNums_(c, x.text, ap.text);
          if (ap.error) out = JSON.stringify({ 저장안함: ap.error });
          else if (bad.length) out = JSON.stringify({ 저장안함: '계산 저장본에 없는 세액 숫자를 새로 넣었다: ' + bad.slice(0, 5).join(', ') + ' — 숫자를 빼고 「확인 필요 — 세액 다시 계산」으로' });
          else {
            try {
              const parent = x.file.getParents().next();
              aiSaveBackupPrev_(parent, x.file);
              x.file.setContent(ap.text);
              const keep = {}; nrParas_(ap.text).forEach(function (p) { keep[p] = 1; });
              nrSnapWrite_(x.file, ap.text, x.prot.filter(function (p) { return keep[p]; }));
              try { cpNexWroteMark_(c.id, x.id); } catch (e) {}
              x.text = ap.text;
              result[x.id] = { saved: true, summary: String(inp.summary || '').slice(0, 200) };
              out = JSON.stringify({ ok: true, 저장: x.name, 안내: '같은 파일을 갱신했고 직전 판은 「_이전판」에 있다' });
            } catch (e) { out = JSON.stringify({ 오류: '저장 실패: ' + String(e && e.message || e).slice(0, 120) }); }
          }
        }
      } else if (u.name === 'case_ledger' && String(inp.do || '') !== 'ask') {
        out = JSON.stringify({ 오류: '밤 갱신에서는 장부에 적지 않는다 — 세무사님께 넘길 것만 do=ask로' });
      } else {
        let ex; try { ex = caseProcAiLiveExec_(c.id, u.name, inp, ctx); } catch (e) { ex = { text: JSON.stringify({ 오류: String(e && e.message || e) }) }; }
        out = String((ex && ex.text) || '');
      }
      results.push({ type: 'tool_result', tool_use_id: u.id, content: out.slice(0, 9000) });
    });
    files.forEach(function (x) { if (result[x.id] && result[x.id].saved) m[x.id] = mt(x); });
    messages = messages.concat([{ role: 'user', content: results }]); keepState();
  }
  won = Math.round((won + (ctx.subWon || 0)) * 10) / 10;
  if (more) return { more: true, saved: 0, won: won, rounds: rounds, calls: calls, changes: ch.length, ms: Date.now() - t0 }; // 30분 뒤 틱이 잇는다
  nrStateWrite_(c.id, f0, null);
  if (typeof nxCmpKeepIf_ === 'function') nxCmpKeepIf_('night', function () { return { c: c, ask: '검토서를 마지막으로 고친 뒤 바뀐 것:\n' + ch.join('\n'), system: system, tools: tools, messages: messages, files: orig, model: HIGH_MODEL, won: won, ms: Date.now() - t0, err: err }; }); // [2026-12-30 나-2]
  const now = caseProcNow_();
  const saved = files.filter(function (x) { return result[x.id] && result[x.id].saved; });
  caseProcPatch_(c.id, function (sv) {
    sv.nightReview = sv.nightReview || {};
    // 끝맺지 못한 검토서도 「본 것」으로 — 같은 바뀐 것으로 밤마다 다시 부르지 않는다
    files.forEach(function (x) { if (!result[x.id] && !/^14단계|^넥스가/.test(err)) return; if (!result[x.id]) result[x.id] = { keep: '' }; sv.nightReview[x.id] = { at: now, ms: Date.now(), name: x.name, saved: !!result[x.id].saved, summary: result[x.id].summary || result[x.id].keep || '', won: won }; });
    caseProcLogTo_(sv, { by: '넥스', what: '밤 검토서 갱신', detail: (saved.length ? '고침 ' + saved.map(function (x) { return x.name + '(' + result[x.id].summary + ')'; }).join(' · ') : '고칠 것 없음') + ' · 바뀐 것 ' + ch.length + '개 · ' + won + '원' + (err ? ' · ' + err : '') });
  });
  const line = saved.map(function (x) { return x.name + ' — ' + result[x.id].summary; }).join(' / ');
  if (saved.length) { try { cpNexChatNote_(c, '밤에 내부 검토서를 고쳤습니다: ' + line + ' (직전 판은 「_이전판」)', '밤 검토서 갱신'); } catch (e) {} }
  return { saved: saved.length, line: line, keep: files.filter(function (x) { return result[x.id] && result[x.id].keep; }).map(function (x) { return x.name + ' — ' + result[x.id].keep; }), changes: ch.length, won: won, rounds: rounds, calls: calls, error: err || undefined, ms: Date.now() - t0 };
}
// ── 밤 틱(30분마다) — 01~05시 일하고, 05~08시 사이 첫 틱에 아침 보고
function nrNightTickBody_() { // 시간 트리거가 부르는 이름(끝에 _ 없음)
  const h = nrHour_(); if (h < NR_START_H_ || h >= NR_REPORT_END_H_) return;
  const ch = CacheService.getScriptCache(); try { if (ch.get('nr_run')) return; ch.put('nr_run', '1', 330); } catch (e) {}
  try { nrTick_(h, {}); } finally { try { ch.remove('nr_run'); } catch (e) {} }
}
function nrTick_(h, opt) {
  opt = opt || {};
  const started = Date.now(), DEADLINE = 300000, props = PropertiesService.getScriptProperties(), today = awToday_();
  let st = {}; try { st = JSON.parse(props.getProperty(NR_STATE_PROP_) || '{}') || {}; } catch (e) { st = {}; }
  if (st.date !== today) st = { date: today, queue: null, done: [], waits: 0, reported: false };
  const save = function () { try { props.setProperty(NR_STATE_PROP_, JSON.stringify(st).slice(0, 8500)); } catch (e) {} };
  if (h >= NR_END_H_ && !opt.force) { if (!st.reported) { nrReport_(st); st.reported = true; save(); } return st; }
  if (st.reported && !opt.force) return st;
  const lastUse = Number(props.getProperty(NR_USE_PROP_) || 0);
  if (!opt.force && lastUse && Date.now() - lastUse < NR_IDLE_MIN_ * 60000) { st.waits = (st.waits || 0) + 1; st.lastWait = caseProcNow_(); save(); return st; }
  if (!st.queue) {
    const by = {}; nrTargets_().forEach(function (x) { (by[x.caseId] = by[x.caseId] || []).push(x.fileId); });
    st.queue = Object.keys(by).map(function (k) { return { caseId: k, fileIds: by[k] }; });
    save();
  }
  while (st.queue.length && Date.now() - started < DEADLINE - 200000) {
    const it = st.queue.shift(); save();
    const c = akReadCase_(it.caseId);
    let r; try { r = c ? nrReviewCase_(c, it.fileIds, started + DEADLINE - 15000) : { skipped: '사건 없음' }; } catch (e) { r = { error: String(e && e.message || e).slice(0, 160) }; }
    if (r.more) { st.queue.push(it); save(); break; } // 하던 자리에서 30분 뒤에
    st.done.push({ caseId: it.caseId, name: c ? String(c.사건명 || c.고객명 || '') : '', saved: r.saved || 0, line: String(r.line || '').slice(0, 300), keep: (r.keep || []).slice(0, 3), skipped: r.skipped || '', error: r.error || '', won: r.won || 0 });
    save();
  }
  if (!st.queue.length && !st.reported && !opt.force) { nrReport_(st); st.reported = true; save(); }
  return st;
}
function nrReport_(st) {
  const done = st.done || [], saved = done.filter(function (d) { return d.saved; });
  const won = Math.round(done.reduce(function (s, d) { return s + (Number(d.won) || 0); }, 0));
  if (!st.queue && st.waits) { awNoticeAdd_('밤 검토서 갱신', '밤새 job 화면이 켜져 있어 내부 검토서 갱신을 건너뛰었습니다(01~05시 내내 30분 안에 쓰신 흔적).', '', 'nr:' + st.date, false); return; }
  saved.forEach(function (d) { awNoticeAdd_('밤 검토서 갱신', d.name + ' — ' + d.line + (d.won ? ' (' + d.won + '원)' : ''), d.caseId, 'nr:' + st.date + ':' + d.caseId, false); });
  const left = (st.queue || []).length, errs = done.filter(function (d) { return d.error; });
  if (saved.length || errs.length || left) awNoticeAdd_('밤 검토서 갱신', '고친 사건 ' + saved.length + '건' + (errs.length ? ' · 멈춤 ' + errs.length + '건(' + errs.map(function (d) { return d.name; }).join(', ').slice(0, 80) + ')' : '') + (left ? ' · 못 본 사건 ' + left + '건(05시 넘음)' : '') + ' · 넥스 비용 ' + won + '원', '', 'nr:' + st.date, false);
}
function nrEnsureTrigger_() {
  try { PropertiesService.getScriptProperties().deleteProperty('nr_review_list'); } catch (e) {} // [2026.11.14] 걷어 낸 목록 장부 흔적
  try { const has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'nrNightTick'; }); if (!has) ScriptApp.newTrigger('nrNightTick').timeBased().everyMinutes(30).create(); return true; } catch (e) { return false; }
}
// 설정 › 조직·지침 탭 「밤 검토서 갱신」 카드 — 밤 갱신 대상(진행 실사건의 내부 검토서)·지난 밤 결과
function nrStatus_() {
  const list = nrTargets_().map(function (x) { const sv = caseProcLoad_(x.caseId) || {}; x.last = (sv.nightReview && sv.nightReview[x.fileId]) || null; return x; });
  let st = null; try { st = JSON.parse(PropertiesService.getScriptProperties().getProperty(NR_STATE_PROP_) || 'null'); } catch (e) { st = null; }
  const lastUse = Number(PropertiesService.getScriptProperties().getProperty(NR_USE_PROP_) || 0);
  let trig = false; try { trig = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'nrNightTick'; }); } catch (e) { trig = false; }
  return { ok: true, list: list, state: st, lastUse: lastUse ? Utilities.formatDate(new Date(lastUse), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') : '', trigger: trig };
}
