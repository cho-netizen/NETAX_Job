// ============================================================
// [2026-12-02] 넥스 이어 하기 — 뒤에서 도는 넥스가 사건 형편을 알게, 검토서 작성 중 새 서류가 오면 넥스가 스스로 검토를 이어 텔레그램으로 보고
//  세무사님 12-02 「신규주택의 취득계약서가 필요하다고 해서 이음챗으로 받았고 받은 파일을 반영하여 검토하라고 했는데 뭘 이렇게 헤메고 있나?」
//  → 「이런 문제가 생기지 않도록 철저히 분석하여 조치하라 … 작성중인 검토서에 관련된 파일이 들어오면 자동으로 넥스가 검토를 이어서 하고 결과를 텔레그람으로 보고하도록 해달라」
//  실사건(12-02 20:30~23:20)에서 본 것:
//   ① 기다리던 계약서가 왔는데 뒤 일(물음 풀기·중요한 순간)이 「납세자가 당사자가 아니라 무관」으로 세 번 적음 — 뒤 일은 물음 목록·파일만 받고
//      장부 물건(배우자 소유 신규주택)·받기로 한 증빙·이음챗 요청·세무사님 말씀을 받지 못했다 → nfBgContext_(사건 형편)를 세 갈래 모두에 붙인다
//   ② 대화 넥스가 일하는 18분 동안 뒤 일 글이 답보다 먼저 끼어듦 → nfChatBusy_(그 사건 일감이 도는 중이면 뒤 일을 미룸)
//   ③ 넥스가 검토서를 갱신하자 「_이전판」 사본을 새 서류로 읽어 옛 결론을 다시 보고 → nfKeepDir_(보관 폴더 파일은 넥스를 깨우지 않음, Code.js cpWatchCase_)
//   ④ 세무사님이 「들어왔다, 검토하라」고 시키실 때까지 아무도 검토를 잇지 않음 → nfNote_·nfRun_(저절로 이어 하기)
//  저절로 이어 하기 길: 서류 변동 감시(cpWatchCase_)가 새·바뀐 서류를 찾으면, 그 사건 「보고서」 폴더에 검토서(.md)가 있을 때 줄에 적는다(nfNote_).
//   1분 틱(cpWatchTick_ → nfRun_)이 4분 조용해지길 기다려(저절로 정리의 사진→PDF·이름 바꾸기가 끝나게) 넥스 일감을 만든다(텔레그램 봇이 맡기는 길과 같은 nxJob_create_).
//   넥스는 새 서류를 읽고 관련 없으면 한 줄로 끝내고, 관련 있으면 장부·물음·검토서를 그 서류로 달라지는 만큼만 고친다. 끝나면 tg_jobDone_이 텔레그램으로 보고하고 대화에도 남는다.
//   하루 사건당 NF_DAY_MAX_번까지(비용 울타리). 끄기: 스크립트 속성 NF_FOLLOW_OFF = 1, 사건별로는 「넥스 미리 읽기 끔」.
// ============================================================
var NF_PROP_ = 'NF_FOLLOW', NF_OFF_PROP_ = 'NF_FOLLOW_OFF';
var NF_SETTLE_MS_ = 4 * 60000;      // 마지막 변동 뒤 이만큼 조용해야 시작(저절로 정리 2분 + 변환)
var NF_WAIT_MAX_MS_ = 20 * 60000;   // 사진이 PDF로 바뀌기를 기다리는 한도
var NF_KEEP_MS_ = 6 * 3600000;      // 줄에 이만큼 묵으면 버림
var NF_DAY_MAX_ = 4;                // 사건당 하루 저절로 이어 하기 횟수
var NF_KEEP_DIR_RE_ = /^(_이전판|_보관|이전버전|_원본사진|_나누기전|_글자인식기억|_사건처리점검)$/;
var NF_DOC_EXT_RE_ = /\.(pdf|jpe?g|png|heic|heif|webp|bmp|tiff?|gif|hwpx?|docx?|xlsx?|csv)$/i;
var NF_IMG_EXT_RE_ = /\.(jpe?g|png|heic|heif|webp|bmp|tiff?|gif)$/i;

// 보관 폴더(직전 판·변환 전 원본·나누기 전 묶음) 안의 파일인가 — 사본이라 넥스를 깨우지 않는다
function nfKeepDir_(dir) { return String(dir || '').split('/').some(function (s) { return NF_KEEP_DIR_RE_.test(s); }); }
// 밖에서 들어온 서류인가 — 보관 폴더·보고서·도구·시스템 폴더가 아니고, 서류 꼴 파일이고, 넥스가 저장한 것이 아님
function nfIncoming_(x) {
  if (!x || x.by === '넥스') return false;
  const dir = String(x.dir || ''), top = dir.split('/')[0], name = String(x.name || '');
  if (nfKeepDir_(dir) || /^_/.test(top) || /^(보고서|보고서_내부|보고서_외부|도구)$/.test(top)) return false;
  return !/^_|^~\$/.test(name) && NF_DOC_EXT_RE_.test(name);
}
// 작성 중인 검토서 — 「보고서」 폴더들의 이름에 「검토서」가 든 글 파일(보관 폴더 것은 뺌), 최근 고친 것부터
function nfReviews_(files) {
  return (files || []).filter(function (f) {
    const dir = String(f && f.dir || '');
    return f && /검토서/.test(String(f.name || '')) && /\.(md|txt)$/i.test(String(f.name || '')) && /^보고서/.test(dir.split('/')[0]) && !nfKeepDir_(dir) && !/^_/.test(String(f.name || ''));
  }).sort(function (a, b) { return (Number(b.modified) || 0) - (Number(a.modified) || 0); });
}
function nfOff_() { try { return String(PropertiesService.getScriptProperties().getProperty(NF_OFF_PROP_) || '') === '1'; } catch (e) { return false; } }
function nfGet_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(NF_PROP_) || '{}') || {}; } catch (e) { return {}; } }
function nfSet_(o) { const p = PropertiesService.getScriptProperties(); if (Object.keys(o).length) p.setProperty(NF_PROP_, JSON.stringify(o)); else p.deleteProperty(NF_PROP_); }
function nfDrop_(caseId) { try { withLock_(8000, function () { const o = nfGet_(); if (o[caseId]) { delete o[caseId]; nfSet_(o); } }); } catch (e) {} }
function nfHolds_(caseId) { try { return !!nfGet_()[String(caseId || '')]; } catch (e) { return false; } }

// 감시가 변동을 찾은 자리에서(Code.js cpWatchCase_) — 검토서가 있는 진행 사건에 새·바뀐 서류가 오면 줄에 적는다(0원)
function nfNote_(c, files, changes) {
  if (!c || !c.id || nfOff_() || String(c.상태 || '') !== '진행') return false;
  const inc = (changes || []).filter(function (x) { return x && (x.kind === '새' || x.kind === '바뀜') && nfIncoming_(x); });
  if (!inc.length || !nfReviews_(files).length) return false;
  if (typeof awVirtual_ === 'function' && awVirtual_(c)) return false;
  const now = Date.now();
  withLock_(8000, function () {
    const o = nfGet_(), e = o[c.id] || { at: now, ids: [] };
    inc.forEach(function (x) { if (e.ids.indexOf(x.id) === -1) e.ids.push(x.id); });
    e.ids = e.ids.slice(-30); e.last = now; o[c.id] = e;
    const ks = Object.keys(o); if (ks.length > 30) ks.sort(function (a, b) { return (o[a].last || 0) - (o[b].last || 0); }).slice(0, ks.length - 30).forEach(function (k) { delete o[k]; });
    nfSet_(o);
  });
  return true;
}

// 그 사건의 넥스 일감(대화·텔레그램·저절로 이어 하기)이 지금 도는 중인가 — 도는 동안 뒤 일(물음 풀기·미리 읽기·중요한 순간)은 미룬다
function nfChatBusy_(caseId) {
  const id = String(caseId || ''); if (!id) return false;
  let ids = []; try { ids = nxJob_openList_(); } catch (e) { return false; }
  const cache = CacheService.getScriptCache();
  for (let i = ids.length - 1; i >= 0; i--) {
    let s = null; try { s = JSON.parse(cache.get('nxjob_st_' + ids[i]) || 'null'); } catch (e) { s = null; }
    if (!s || s.caseId === undefined) { let j = null; try { j = nxJob_load_(ids[i]); } catch (e) { j = null; } if (!j) continue; s = { status: j.status, caseId: j.caseId || '', c0: j.createdMs || 0 }; }
    if (s.status === 'run' && String(s.caseId || '') === id && Date.now() - (Number(s.c0) || 0) < 2 * 3600000) return true;
  }
  return false;
}

// 사건 형편 — 뒤에서 도는 넥스(물음 풀기·미리 읽기·중요한 순간)와 저절로 이어 하기의 첫 글에 붙인다(GAS만, 0원). 부르는 쪽이 가린다(caseProcAiMask_)
function nfBgContext_(c, opt) {
  opt = opt || {};
  const cut = function (s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
  const out = [];
  try {
    const objs = ((ledgerObjList_(c) || {}).물건 || []).slice(0, 8);
    if (objs.length) out.push('· 세대·물건(장부): ' + objs.map(function (o, i) { return (i + 1) + ') ' + [cut(o.소유자, 24), cut(o.종류, 10), cut(o.소재지, 44), o.취득일 ? '취득 ' + cut(o.취득일, 44) : ''].filter(String).join(' · '); }).join(' / '));
  } catch (e) {}
  const sv = opt.sv || (function () { try { return caseProcLoad_(c.id) || {}; } catch (e) { return {}; } })();
  try {
    const dec = sv.decisions || {};
    const open = (sv.remaining || []).filter(function (it) { return it && !(dec[it.id] && dec[it.id].d); });
    const need = open.filter(function (it) { return /증빙|서류|계약서|영수증|신고서|확인서|받/.test(String(it.text || '') + String(it.id || '')); });
    const pick = need.concat(open.filter(function (it) { return need.indexOf(it) === -1; })).slice(0, 6);
    if (pick.length) out.push('· 받기로 한 증빙·열린 물음(' + open.length + '개 중):\n' + pick.map(function (it) { return '  - ' + cut(it.text || it.id, 170); }).join('\n'));
  } catch (e) {}
  try {
    const files = opt.files || caseProcNexAllFiles_(c) || [];
    const rv = nfReviews_(files).slice(0, 3);
    if (rv.length) out.push('· 작성 중인 검토서: ' + rv.map(function (f) { return (f.dir ? f.dir + '/' : '') + f.name; }).join(', '));
  } catch (e) {}
  try {
    if (typeof eumCaseRooms_ === 'function') {
      const all = eumCases_(), rooms = eumCaseRooms_(c.id, all);
      if (rooms.length) {
        const M = eumRows_(EUM_M_, EUM_MH_); let msgs = [];
        rooms.forEach(function (r) { const ownN = eumCasesOf_(r.고객ID, all).own.length; M.rows.forEach(function (m) { if (m.pid === r.pid && eumMsgOfCase_(m, c.id, ownN)) msgs.push(m); }); });
        msgs = msgs.sort(function (a, b) { return Number(a.때) - Number(b.때); }).slice(-5);
        if (msgs.length) out.push('· 이음챗 최근(고객 대화방):\n' + msgs.map(function (m) { const fs = eumJson_(m.파일, []).map(function (f) { return String(f.nm || f.name || ''); }).filter(String); return '  - ' + eumHm_(m.때) + ' ' + (m.누가 === 'c' ? '고객' : '세무사님') + ': ' + (cut(m.글, 130) || '(글 없음)') + (fs.length ? ' [파일 ' + fs.slice(0, 4).join(', ') + ']' : ''); }).join('\n'));
      }
    }
  } catch (e) {}
  try {
    const said = nfOwnerSaid_(c.id, 2);
    if (said.length) out.push('· 세무사님이 넥스 창에서 최근 하신 말씀: ' + said.map(function (s) { return '「' + cut(s, 160) + '」'; }).join(' / '));
  } catch (e) {}
  if (!out.length) return '';
  return ('[사건 형편 — 서버가 붙임(지금 장부·대화 그대로)]\n' + out.join('\n')
    + '\n· 읽는 법: 서류의 당사자가 납세자 본인이 아니어도 위 세대원·물건·받기로 한 증빙·이음챗 요청과 맞으면 이 사건 서류다. 「무관」「기타」로 정하거나 「무슨 서류인지 알려 달라」고 넘기기 전에 위와 맞대어 보고, 맞으면 어느 물음을 푸는 서류인지 적는다. 이미 세무사님이 말씀하신 것을 되묻지 않는다.').slice(0, 3200);
}
// 그 사건 넥스 대화에서 세무사님이 최근 하신 말(뒤에서부터 n개, 오래된 순)
function nfOwnerSaid_(caseId, n) {
  const e = nfConvEntry_(caseId); if (!e || !e.fileId) return [];
  let conv = null; try { conv = JSON.parse(DriveApp.getFileById(e.fileId).getBlob().getDataAsString('UTF-8')) || null; } catch (err) { conv = null; }
  return ((conv && conv.messages) || []).filter(function (m) { return m && m.role === 'user' && typeof m.content === 'string' && m.content.trim() && !m.nfAuto; }).slice(-(n || 2)).map(function (m) { return m.content; });
}
function nfConvEntry_(caseId) {
  const list = ai_convReadIndex_(ai_convFolder_()).list.filter(function (e) { return e && String(e.caseId || '') === String(caseId || '') && !e.archived; });
  list.sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
  return list[0] || null;
}

// 1분 틱(cpWatchTick_)에서 — 조용해진 사건의 저절로 이어 하기를 시작한다
function nfRun_(started, DEADLINE) {
  const lines = []; if (nfOff_()) return lines;
  const o = nfGet_(), now = Date.now();
  Object.keys(o).forEach(function (caseId) {
    if (Date.now() - started > DEADLINE - 60000) return;
    const e = o[caseId] || {};
    if (now - (e.at || 0) > NF_KEEP_MS_) { nfDrop_(caseId); return; }
    if (now - (e.last || 0) < NF_SETTLE_MS_) return;
    if (nfChatBusy_(caseId)) return; // 세무사님이 이미 시키셨거나 앞 이어 하기가 도는 중 — 끝난 뒤 넥스가 읽지 않은 서류만 다시 본다
    let r = null; try { r = nfStart_(caseId, e); } catch (err) { r = { why: '오류: ' + String(err && err.message || err).slice(0, 100) }; }
    if (r && r.wait) return;
    nfDrop_(caseId);
    lines.push(String((r && r.name) || caseId).slice(0, 30) + ': ' + (r && r.job ? '시작(' + r.files + '개 서류)' : '안 함 — ' + String((r && r.why) || '')));
  });
  return lines;
}
function nfStart_(caseId, e) {
  const c = akReadCase_(caseId); if (!c) return { why: '사건 없음' };
  const name = String(c.사건명 || c.고객명 || '');
  if (String(c.상태 || '') !== '진행') return { name: name, why: '진행 중 사건이 아님' };
  if (typeof awVirtual_ === 'function' && awVirtual_(c)) return { name: name, why: '가상·모의 사건' };
  const sv = caseProcLoad_(c.id) || {};
  if (sv.nexPreread && sv.nexPreread.off) return { name: name, why: '이 사건은 넥스 미리 읽기 끔' };
  try { if (String(PropertiesService.getScriptProperties().getProperty('AI_LEAD') || '') === '끄기') return { name: name, why: 'AI 지휘 꺼짐' }; } catch (err) {}
  const files = caseProcNexAllFiles_(c) || [], byId = {}; files.forEach(function (f) { byId[f.id] = f; });
  const reviews = nfReviews_(files); if (!reviews.length) return { name: name, why: '작성 중인 검토서 없음' };
  let cur = (e.ids || []).map(function (id) { return byId[id]; }).filter(function (f) { return f && nfIncoming_({ name: f.name, dir: f.dir }); });
  // 사진은 저절로 정리가 PDF로 바꾼 뒤에 읽는다 — 바뀌길 기다렸다가(한도까지), 끝내 사진이면 뺀다
  const imgs = cur.filter(function (f) { return NF_IMG_EXT_RE_.test(String(f.name || '')); });
  if (imgs.length && typeof atOn_ === 'function' && atOn_('photo') && Date.now() - (e.last || 0) < NF_WAIT_MAX_MS_) return { wait: true };
  cur = cur.filter(function (f) { return imgs.indexOf(f) === -1; });
  // 넥스가 그사이 읽은 서류(세무사님이 먼저 시키신 일에서)는 뺀다
  const rd = sv.nexRead || {};
  cur = cur.filter(function (f) { const r = rd[f.id]; return !(r && !r.unread && Number(r.m) === (Number(f.modified) || 0)); });
  if (!cur.length) return { name: name, why: '넥스가 이미 읽었거나 읽을 서류가 남지 않음' };
  const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const runsToday = ((sv.nexFollow && sv.nexFollow.runs) || []).filter(function (r) { return String(r.at || '').slice(0, 10) === today; }).length;
  const fileLines = cur.slice(0, 12).map(function (f) { return (f.dir ? f.dir + '/' : '') + f.name; });
  if (runsToday >= NF_DAY_MAX_) {
    try { cpNexChatNote_(c, '새 서류(' + fileLines.slice(0, 3).join(', ') + ')가 들어왔습니다. 오늘 저절로 이어 하기를 ' + NF_DAY_MAX_ + '번 했으므로 이번 서류는 시키실 때 검토하겠습니다.', '넥스 이어 하기'); } catch (err) {}
    return { name: name, why: '오늘 ' + NF_DAY_MAX_ + '번을 넘음' };
  }
  const review = reviews[0], reviewPath = (review.dir ? review.dir + '/' : '') + review.name;
  let ctxText = ''; try { ctxText = nfBgContext_(c, { sv: sv, files: files }); } catch (err) { ctxText = ''; }
  const prompt = '[저절로 이어 하기 — 세무사님이 지금 시키신 것이 아니라, 검토서를 쓰는 중인 사건에 새 서류가 들어와 서버가 너를 깨웠다]\n'
    + '새로 들어온 서류(' + cur.length + '개):\n' + fileLines.map(function (s) { return '- ' + s; }).join('\n') + (cur.length > 12 ? '\n… 외 ' + (cur.length - 12) + '개' : '') + '\n'
    + '작성 중인 검토서: ' + reviewPath + '\n\n' + (ctxText ? ctxText + '\n\n' : '')
    + '할 일:\n'
    + '① 새 서류를 file_read로 읽는다(글자가 읽히면 원본 통째 읽기 read_drive_file raw는 쓰지 않는다 — 비용이 크다). 검토서를 file_read로 읽어 「확인 필요 사항」·남은 위험과, 위 받기로 한 증빙·열린 물음·이음챗 요청에 맞대어 관련 서류인지 정한다.\n'
    + '② 관련이 없으면 아무것도 고치지 말고 「관련 없음 — 까닭 한 줄」로 끝낸다.\n'
    + '③ 관련이 있으면 그 서류로 확인된 사실만큼만 검토를 잇는다: 서류 역할이 틀렸으면 바로잡고 → 장부(case_ledger)에 근거 문구와 함께 적고 → 풀린 물음을 닫고 → 판정이 달라지면 판정 도구로 다시 보고 → 검토서를 같은 이름으로 갱신한다(save_file_to_folder, 결론·바뀐 점·남은 확인 사항). 이번 서류와 상관없는 새 쟁점을 넓게 찾아 나서지 않는다. 서류에 없는 것은 추측으로 채우지 않는다.\n'
    + '④ 서류를 읽지 못했으면(글자 없음) 고치지 말고 읽지 못했다고 알린다.\n'
    + '⑤ 답은 텔레그램으로 간다: 첫 줄에 검토서 결론이 어떻게 됐는지(바뀌었으면 무엇에서 무엇으로), 이어 근거 한두 줄, 남은 확인 사항. [텔레그램 창구] 규칙대로 짧게(자세한 것은 검토서에).';
  let convId = ''; try { convId = tg_convIdFor_(c.id, name); } catch (err) { convId = ''; }
  const id = 'nf' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const q = '[저절로 이어 하기] 새 서류 ' + fileLines.slice(0, 3).join(', ') + (cur.length > 3 ? ' 외 ' + (cur.length - 3) + '개' : '');
  const head = '📎 ' + name + ' — 새 서류가 들어와 검토를 이었습니다(' + fileLines.slice(0, 2).map(function (s) { return s.split('/').pop(); }).join(', ') + (cur.length > 2 ? ' 외 ' + (cur.length - 2) + '개' : '') + ' → ' + review.name + ')';
  const made = nxJob_create_({ jobId: id, convId: convId, q: q, kind: 'follow', maxRounds: 16, messages: [{ role: 'user', content: caseProcAiMask_(prompt) }],
    context: { telegram: true, aiPanel: 'telegram', currentView: '저절로 이어 하기', linkedCase: { id: String(c.id), name: name } },
    tg: { thread: '', auto: true, head: head } });
  if (made && made.error) return { name: name, why: '일감을 만들지 못함: ' + made.error };
  const ids = cur.map(function (f) { return f.id; }), now = caseProcNow_();
  caseProcPatch_(c.id, function (sv2) {
    (Array.isArray(sv2.fileChanges) ? sv2.fileChanges : []).forEach(function (x) { if (ids.indexOf(x.id) !== -1) x.nexSeen = true; }); // 미리 읽기가 같은 서류로 또 깨어나지 않게
    sv2.nexFollow = sv2.nexFollow || {}; sv2.nexFollow.runs = (sv2.nexFollow.runs || []).concat([{ at: now, job: id, files: fileLines.slice(0, 8), review: reviewPath }]).slice(-30);
    caseProcLogTo_(sv2, { by: '넥스', what: '저절로 이어 하기', detail: ('새 서류 ' + fileLines.slice(0, 3).join(', ') + ' → ' + review.name + ' (일감 ' + id + ')').slice(0, 240) });
  });
  try { if (typeof tg_jobsAdd_ === 'function') { tg_jobsAdd_(id); tg_kickSoon_(); } } catch (err) {} // 곧바로 돌림 — 못 걸면 1분 틱(nxJob_tick_)이 이어 간다
  return { name: name, job: id, files: cur.length };
}
