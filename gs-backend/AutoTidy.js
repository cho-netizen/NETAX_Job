// =========================================================
// [2026.11.28] 사건 폴더 서류 저절로 정리 — 세무사님 「고객으로 부터 카카오톡으로 파일을 받으면 파일내용과 무관한 파일명이 붙어있고 …
//  하나씩 클릭해 보기 전에는 무슨 파일인지 알 수가 없는데」 → 「저절로 바꾸면 좋겠다. 그리고 여러문서가 하나의 파일에 들어있는 pdf는 문서별로 분리할 수도 있나?」
//  → 「일부러 합치기도 하니까 제출자료 폴더에 있는 pdf파일만 분리해야 한다」 → 「카톡파일의 경우 그림파일이 많은데, 범위설정하여 pdf파일로 변환하는 것을
//  도저히 자동화할 수 없는 것인가?」 → 「권장대로 하자」(총괄관리자/_기록/서류_저절로_이름나누기_계획서_20261128.html 셋째 판, ㉠~㉧ 권장안).
//
//  1분 틱(cpPrereadTick)이 사건 폴더의 사진·PDF를 읽을 때 그 폴더를 줄에 적고(atNote_), 마지막 파일이 들어온 뒤 2분 조용하면 폴더마다 한 번:
//   ⓞ 사진 → 서류별 PDF (원본 사진은 「_원본사진」, 몇 장이 한 서류인지는 tcJoinCands_ — 자신 없으면 장마다 따로 + 「합칠지 모름」)
//   ① 뜻 없는 이름(카톡·스캔·IMG·숫자) → 「서류종류_사람_날짜」 (종류를 모르면 그대로, 옛 이름은 사건처리 기록·파일 설명 칸)
//   ② 「제출자료」 폴더의 서류 여럿 든 PDF → 서류 나누기 서버에 일 맡김(atSplitQueue_ — 서버가 쪽을 떼어 서류별 PDF, 원본은 「_나누기전」)
//  모두 GAS만(0원). 세무사님 화면: 서류 탭 맨 위 「저절로 정리」 한 줄(case_proc step 'autoTidyStatus')·줄마다 되돌리기('autoTidyUndo').
//  스위치: 스크립트 속성 AUTOTIDY_OFF {photo, rename, split} — 설정 › 정비도구 › 서류 글자인식·사건 정리 「저절로 정리」. 기본은 모두 켬.
//  넥스 깨우기: 이 정리가 만든 바뀜(이름만 바뀜·넥스가 이미 본 사진으로 만든 PDF)은 sv.tidyOwn에 적어 cpWatchCase_가 「서류 변동」으로 세지 않는다.
//
//  [2026.11.29 넷째 판] 세무사님 「서류탭을 내가 들어갈 일이 있나?」 / 「나는 채팅창이 뜨고 오른쪽에 창을 두고 보고 작업하는 것이 대부분이다」 → 넷째 판 「권장대로 하고 커푸배하라」:
//   · 사진 펴기·PDF 쪽 떼기는 서버(GAS)에 그 도구가 없다 — 서버는 「남은 화면 일」 줄(AUTOTIDY_SCREEN 사건 목록)만 세우고, 넥스 창(job 화면)이 열려 있는 동안
//     화면이 몇 분마다 'autoTidyJob'으로 한 건씩 받아 뒤에서 처리한다(한 건은 한 창에만 — AUTOTIDY_CLAIM, 10분 지나면 다시, 세 번 못 하면 「모름」으로 넘김).
//   · 나누기: 화면이 쪽 글을 모아 'autoTidySplitPlan'(자신 없으면 나누지 않고 「나눌지 모름」) → 쪽을 떼어 올린 뒤 'autoTidySplitDone'(원본은 「_나누기전」).
//   · 보이는 곳: 넥스 사건 대화의 GAS 줄(지난번 보신 뒤 새로 정리된 것 — sv.tidyChatAt)·오른쪽 사건 자료 칸 한 줄. 넥스는 doc_organize do=tidy_*로 같은 되돌리기·합치기.
// =========================================================
var AT_PENDING_PROP_ = 'AUTOTIDY_PENDING', AT_OFF_PROP_ = 'AUTOTIDY_OFF', AT_QUIET_MS_ = 120000, AT_SPLIT_DIR_ = '제출자료', AT_SPLIT_ORIG_DIR_ = '_나누기전';
var AT_SCREEN_PROP_ = 'AUTOTIDY_SCREEN', AT_CLAIM_PROP_ = 'AUTOTIDY_CLAIM', AT_CLAIM_MS_ = 10 * 60000;
function atProps_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '{}') || {}; } catch (e) { return {}; } }
function atPropsSet_(k, o) { PropertiesService.getScriptProperties().setProperty(k, JSON.stringify(o || {})); }
// 이 사건에 화면이 할 일(펴기·나누기)이 생겼다 — 넥스 창이 다음에 물을 때 이 사건부터 본다
function atScreenMark_(caseId) { try { const o = atProps_(AT_SCREEN_PROP_); if (!o[caseId]) { o[caseId] = Date.now(); atPropsSet_(AT_SCREEN_PROP_, o); } } catch (e) {} }

function atOn_(kind) {
  try { const o = JSON.parse(PropertiesService.getScriptProperties().getProperty(AT_OFF_PROP_) || '{}') || {}; return !o[kind]; } catch (e) { return true; }
}
function atSwitches_() { return { photo: atOn_('photo'), rename: atOn_('rename'), split: atOn_('split') }; }
function atSetSwitch_(body) {
  const props = PropertiesService.getScriptProperties(); let o = {}; try { o = JSON.parse(props.getProperty(AT_OFF_PROP_) || '{}') || {}; } catch (e) { o = {}; }
  ['photo', 'rename', 'split'].forEach(function (k) { if (body && body[k] !== undefined) { if (body[k]) delete o[k]; else o[k] = true; } });
  props.setProperty(AT_OFF_PROP_, JSON.stringify(o));
  return { ok: true, switches: atSwitches_() };
}

// 틱의 one(f)이 사건 폴더 안 사진·PDF를 볼 때마다 — 그 파일이 든 폴더를 줄에 적는다(마지막으로 본 시각)
function atNote_(file) {
  try {
    if (!atOn_('photo') && !atOn_('rename') && !atOn_('split')) return;
    const ps = file.getParents(); if (!ps.hasNext()) return;
    const fid = ps.next().getId(), props = PropertiesService.getScriptProperties();
    let q = {}; try { q = JSON.parse(props.getProperty(AT_PENDING_PROP_) || '{}') || {}; } catch (e) { q = {}; }
    q[fid] = Date.now();
    const ks = Object.keys(q); if (ks.length > 80) ks.sort(function (a, b) { return q[a] - q[b]; }).slice(0, ks.length - 80).forEach(function (k) { delete q[k]; });
    props.setProperty(AT_PENDING_PROP_, JSON.stringify(q));
  } catch (e) {}
}

// [2026.12.01] 정리 줄에 올리는 길 넓힘 — 세무사님 「한 사건의 제출자료 폴더를 봐라. 파일을 자동으로 정리하는 기능을 구현했다고 하지 않았나? 전혀 정리가 되어 있지 않다」
//  → 원인 보고 → 「일단 고치고 커푸배하라」.
//  까닭: 줄에 올리는 길이 1분 틱의 「수정 시각 검색」에 걸린 파일 하나뿐이었다. 스캐너·PC에서 넣은 파일은 수정 시각이 스캔한 때(옛 시각)라
//  검색에 걸리지 않았다(한 사건 「제출자료」 9개 — 16:22~17:03 스캔, 17:23 들어옴, 정리 기록 0). 서류 변동 감시(지문 대조)는 그 9개를 「새」로 알아챘지만 정리 줄에 넘기지 않았다.
//  이제 줄에 오르는 길: ① 1분 틱 수정 시각 검색(예전 그대로) ② 1분 틱 「만든 시각」 검색(cpPrereadTick) ③ 서류 변동 감시가 찾은 새·바뀜·옮겨 온 사진·PDF의 폴더(atWatchNote_)
//   ④ 감시가 처음 보는 사건의 뜻 없는 이름 사진·PDF·「제출자료」 PDF 폴더(atWatchNote_ first) ⑤ 진행 사건을 하나씩 돌아가며 감시(atSweepPick_ — 옮겨 넣어 두 시각 모두 옛 파일)
//   ⑥ 배포 뒤 한 번, 진행 사건에 이미 들어와 정리 안 된 폴더(atBackfillRun_).
// [2026-12-10] 나누기 잣대를 바꿔 진행 사건 「제출자료」 PDF를 한 번 더 훑는다(옛 판 키 AUTOTIDY_BACKFILL_20261201)
var AT_BACKFILL_PROP_ = 'AUTOTIDY_BACKFILL_20261210', AT_SWEEP_PROP_ = 'AUTOTIDY_SWEEP';
var AT_MEDIA_RE_ = /\.(pdf|jpe?g|png|heic|heif|webp|bmp|tiff?|gif)$/i;
function atNoteFolderIds_(ids, at) {
  if (!ids || !ids.length) return 0;
  if (!atOn_('photo') && !atOn_('rename') && !atOn_('split')) return 0;
  const props = PropertiesService.getScriptProperties();
  let q = {}; try { q = JSON.parse(props.getProperty(AT_PENDING_PROP_) || '{}') || {}; } catch (e) { q = {}; }
  let n = 0;
  ids.forEach(function (fid) { fid = String(fid || '').trim(); if (!fid) return; if (!q[fid]) n++; q[fid] = Math.max(Number(q[fid]) || 0, Number(at) || Date.now()); });
  const ks = Object.keys(q); if (ks.length > 80) ks.sort(function (a, b) { return q[a] - q[b]; }).slice(0, ks.length - 80).forEach(function (k) { delete q[k]; });
  props.setProperty(AT_PENDING_PROP_, JSON.stringify(q));
  return n;
}
function atFolderOfFile_(fileId) { try { const ps = DriveApp.getFileById(fileId).getParents(); return ps.hasNext() ? ps.next().getId() : ''; } catch (e) { return ''; } }
// 사건 폴더 안 경로(dir)와 파일 이름으로 — 정리 대상 후보인가(사진·PDF, 밑줄 폴더·파일 아님). 끝 판정은 atProcessFolder_가 한다
function atCandidate_(name, dir) {
  const n = String(name || ''), d = String(dir || '');
  if (!AT_MEDIA_RE_.test(n) || /^_|^~\$/.test(n)) return false;
  if (d.split('/').some(function (s) { return /^_/.test(String(s).trim()); })) return false;
  return true;
}
function atNeedsTidy_(name, dir) { // 처음 보는 폴더·이미 들어와 있던 파일 — 뜻 없는 이름이거나 「제출자료」 안 PDF(묶음일 수 있음)만
  if (!atCandidate_(name, dir)) return false;
  const segs = String(dir || '').split('/').map(function (s) { return String(s).trim(); });
  return (typeof tcBlandName_ === 'function' && tcBlandName_(name)) || (segs.indexOf(AT_SPLIT_DIR_) !== -1 && /\.pdf$/i.test(String(name)));
}
// 서류 변동 감시(cpWatchCase_)가 부른다 — changes는 이번 대조의 변동, first면 처음 대조(files 전부를 봄). 완료 사건은 손대지 않음
function atWatchNote_(c, files, changes, first) {
  try {
    if (!c || caseClosed_(c)) return 0;
    const byDir = {};
    if (first) (files || []).forEach(function (f) { if (f && f.id && atNeedsTidy_(f.name, f.dir) && !byDir[f.dir || '']) byDir[f.dir || ''] = f.id; });
    (changes || []).forEach(function (x) {
      if (!x || !x.id || x.by === 'GAS 정리' || !/^(새|바뀜|옮김)$/.test(String(x.kind))) return;
      if (!atCandidate_(x.name, x.dir) || byDir[x.dir || '']) return;
      byDir[x.dir || ''] = x.id;
    });
    const ids = Object.keys(byDir).map(function (d) { return atFolderOfFile_(byDir[d]); }).filter(String);
    return atNoteFolderIds_(ids);
  } catch (e) { return 0; }
}
function atActiveCases_() {
  return (typeof awCases_ === 'function' ? awCases_() : []).filter(function (c) { return String(c.상태 || '') === '진행' && !(typeof awVirtual_ === 'function' && awVirtual_(c)) && String(c.폴더ID || '').trim(); });
}
// 1분 틱 — 진행 사건 하나를 돌아가며 감시 대상(touched)에 넣는다. 옮겨 넣어 수정·만든 시각이 모두 옛 파일도 몇십 분 안에 지문 대조에 걸리게
// [2026.12.23 설정 탭 일소 ㉡ 나] 세무사님 「권커푸배」(1분 틱 계획서 12-17 ㉠ — 10분마다 한 사건, 한 바퀴 최소 1시간).
//  예전엔 매분 한 사건씩 파일 목록을 다시 읽어 사건처리 묶음까지 풀었다(14분에 29번). 바뀐 파일은 위 검색 셋이 매분 잡으므로 이 바퀴는 안전망.
//  간격 = 10분과 (60분 ÷ 진행 사건 수) 가운데 긴 쪽 — 사건이 적어도 한 사건을 시간에 몇 번씩 다시 보지 않게
function atSweepPick_() {
  try {
    const ch = CacheService.getScriptCache(); if (ch.get('at_sweep_gap')) return '';
    const props = PropertiesService.getScriptProperties(), cs = atActiveCases_(); if (!cs.length) { ch.put('at_sweep_gap', '1', 600); return ''; }
    ch.put('at_sweep_gap', '1', Math.max(600, Math.min(3600, Math.ceil(3600 / cs.length))) - 20);
    const last = String(props.getProperty(AT_SWEEP_PROP_) || '');
    const ids = cs.map(function (c) { return String(c.id); }), i = ids.indexOf(last), c = cs[(i + 1) % cs.length];
    props.setProperty(AT_SWEEP_PROP_, String(c.id));
    return String(c.폴더ID).trim();
  } catch (e) { return ''; }
}
// 배포 뒤 한 번 — 진행 사건마다 기록부 지문(fileFp)에 있는 뜻 없는 이름 사진·PDF·「제출자료」 PDF의 폴더를 줄에. 틱마다 조금씩(남은 사건은 속성에)
function atBackfillRun_(started, DEADLINE) {
  const props = PropertiesService.getScriptProperties();
  let st = {}; try { st = JSON.parse(props.getProperty(AT_BACKFILL_PROP_) || '{}') || {}; } catch (e) { st = {}; }
  if (st.done) return '';
  if (!atOn_('photo') && !atOn_('rename') && !atOn_('split')) return '';
  if (!Array.isArray(st.left)) st.left = atActiveCases_().map(function (c) { return String(c.id); });
  let q = {}; try { q = JSON.parse(props.getProperty(AT_PENDING_PROP_) || '{}') || {}; } catch (e) { q = {}; }
  const t0 = Date.now(), put = [];
  while (st.left.length && Date.now() - t0 < 20000 && Date.now() - started < DEADLINE - 120000 && Object.keys(q).length + put.length < 60) {
    const id = st.left.shift();
    try {
      const sv = caseProcLoad_(id) || {}, fp = sv.fileFp || {}, byDir = {};
      const tried = {}; (sv.renames || []).forEach(function (r) { tried[r.id] = 1; }); (sv.autoTidy || []).forEach(function (r) { (r.src || []).forEach(function (s) { tried[s.id] = 1; }); if (r.pdfId) tried[r.pdfId] = 1; if (r.id) tried[r.id] = 1; if (r.orig) tried[r.orig] = 1; });
      Object.keys(sv.scanSplits || {}).forEach(function (k) { tried[k] = 1; }); Object.keys(sv.autoSplitSkip || {}).forEach(function (k) { tried[k] = 1; }); Object.keys(sv.autoSplitQ || {}).forEach(function (k) { tried[k] = 1; });
      Object.keys(sv.autoSplitNo || {}).forEach(function (k) { const o = fp[k]; if (atSplitNoFresh_(sv.autoSplitNo[k], o ? { modified: o.m } : null)) tried[k] = 1; }); // 이번 잣대로 이미 본 것
      Object.keys(fp).forEach(function (fid) { const o = fp[fid] || {}; if (tried[fid] || byDir[o.d || ''] || !atNeedsTidy_(o.n, o.d)) return; byDir[o.d || ''] = fid; });
      Object.keys(byDir).forEach(function (d) { const fo = atFolderOfFile_(byDir[d]); if (fo && !q[fo]) put.push(fo); });
    } catch (e) {}
  }
  if (put.length) atNoteFolderIds_(put, Date.now() - AT_QUIET_MS_);
  if (!st.left.length) st = { done: true, at: new Date().toISOString() };
  props.setProperty(AT_BACKFILL_PROP_, JSON.stringify(st));
  return put.length ? '이미 들어와 있던 폴더 ' + put.length + '곳 줄에' : '';
}

// 폴더 → {caseFolder, names(사건 폴더 아래 경로 이름들), c(사건 행)} | {skip: 까닭}
function atFolderInfo_(folder, rootId) {
  const names = []; let cur = folder, caseFolder = null;
  for (let d = 0; d < 8 && cur; d++) {
    const ps = cur.getParents(); if (!ps.hasNext()) break;
    const p = ps.next();
    if (p.getId() === rootId) { caseFolder = cur; break; }
    names.unshift(cur.getName()); cur = p;
  }
  if (!caseFolder) return { skip: '고객사건 폴더 밖' };
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    if (/^_/.test(String(n).trim())) return { skip: '밑줄 폴더(' + n + ')' };
    const fr = caseProcFolderRule_(n, null, {});
    if (fr.kind === 'skip' || fr.kind === 'ref' || fr.kind === 'orig' || fr.kind === 'submit') return { skip: fr.why || n };
    if (caseIsFiledReturnFolder_(n)) return { skip: '이미 낸 신고서 보관' };
    if (/^\s*보고서\s*$/.test(n)) return { skip: '보고서 폴더' };
    if (/^\s*신고\s*제출/.test(n)) return { skip: '신고제출 묶음 폴더' };
  }
  const c = cpWatchCaseOf_(caseFolder.getId());
  if (!c) return { skip: '사건 목록에 없는 폴더' };
  return { caseFolder: caseFolder, names: names, c: c, inSubmit: names.some(function (n) { return String(n).trim() === AT_SPLIT_DIR_; }) };
}

// 틱 끝머리 — 조용해진 폴더부터 정리. 남은 시간이 모자라면 다음 틱으로 넘긴다
function atRun_(started, DEADLINE) {
  const props = PropertiesService.getScriptProperties(), lines = [];
  try { const bf = atBackfillRun_(started, DEADLINE); if (bf) lines.push(bf); } catch (e) {} // [2026.12.01] 배포 뒤 한 번 — 이미 들어와 정리 안 된 폴더
  let q = {}; try { q = JSON.parse(props.getProperty(AT_PENDING_PROP_) || '{}') || {}; } catch (e) { q = {}; }
  const ready = Object.keys(q).filter(function (k) { return Date.now() - q[k] >= AT_QUIET_MS_; }).sort(function (a, b) { return q[a] - q[b]; });
  if (!ready.length) return lines;
  let root = null; try { root = getDefaultFolder(); } catch (e) {} if (!root) return lines;
  const rootId = root.getId(), until = started + DEADLINE - 90000; // 서류 변동 대조·넥스 깨우기가 쓸 시간을 남김
  for (let i = 0; i < ready.length; i++) {
    if (Date.now() > until) break;
    const fid = ready[i];
    let r = null; try { r = atProcessFolder_(fid, rootId, until); } catch (e) { r = { error: String(e && e.message || e).slice(0, 120) }; }
    if (r && r.later) continue; // 아직 읽는 중·시간 모자람 — 줄에 남김
    try { const cur = JSON.parse(props.getProperty(AT_PENDING_PROP_) || '{}') || {}; if (cur[fid] === q[fid]) { delete cur[fid]; props.setProperty(AT_PENDING_PROP_, JSON.stringify(cur)); } } catch (e) {}
    if (r && (r.photo || r.rename || r.split || r.error)) lines.push((r.caseName || fid) + ': ' + [r.photo ? 'PDF ' + r.photo : '', r.rename ? '이름 ' + r.rename : '', r.split ? '나누기 맡김 ' + r.split : '', r.error ? '오류 ' + r.error : ''].filter(String).join(' · '));
  }
  return lines;
}

function atIsImage_(n, mt) { return /^image\//.test(String(mt || '')) || /\.(jpe?g|png|heic|heif|webp|bmp|tiff?|gif)$/i.test(String(n || '')); }
function atFileObj_(f) { return { id: f.getId(), name: f.getName(), mimeType: f.getMimeType(), modified: f.getLastUpdated().getTime(), size: f.getSize(), dir: '' }; }

// 폴더 하나 정리 — {photo, rename, split, later, caseName}
function atProcessFolder_(folderId, rootId, until) {
  let folder = null; try { folder = DriveApp.getFolderById(folderId); } catch (e) { return { error: '폴더 없음' }; }
  const info = atFolderInfo_(folder, rootId);
  if (info.skip) return { skipped: info.skip };
  const c = info.c, cache = CacheService.getScriptCache(), out = { caseName: String(c.사건명 || c.고객명 || c.id), photo: 0, rename: 0, split: 0 };
  // 폴더의 파일 — 최근 2분 안에 들어온 것이 있으면 아직 올리는 중일 수 있으니 다음에
  const files = []; { const it = folder.getFiles(); while (it.hasNext() && files.length < 400) { const f = it.next(); if (/^_|^~\$/.test(f.getName())) continue; files.push(f); } }
  if (files.some(function (f) { return Date.now() - f.getLastUpdated().getTime() < AT_QUIET_MS_ && !atOwnRecent_(c, f); })) return { later: true };
  const fo = files.map(atFileObj_);
  // 글자 — 아직 못 읽은 사진·PDF는 여기서 읽는다(틱 시간 안에서만, 못 다 읽으면 다음에)
  for (let i = 0; i < fo.length; i++) {
    const f = fo[i]; if (!atIsImage_(f.name, f.mimeType) && !/pdf/.test(f.mimeType)) continue;
    if (Date.now() > until) return { later: true };
    try { f.p = caseProcParsed_(f, cache, true); } catch (e) { f.p = null; }
  }
  // ⓞ 사진 → 서류별 PDF
  if (atOn_('photo')) {
    const imgs = fo.filter(function (f) { return atIsImage_(f.name, f.mimeType); });
    if (imgs.length) { const r = atPhotos_(c, imgs, until); out.photo = r.n; if (r.later) return Object.assign(out, { later: true }); }
  }
  // 사진을 바꿨으면 폴더를 다시 본다(새 PDF 포함)
  const fo2 = out.photo ? (function () { const a = []; const it = folder.getFiles(); while (it.hasNext() && a.length < 400) { const f = it.next(); if (!/^_|^~\$/.test(f.getName())) a.push(atFileObj_(f)); } return a; })() : fo;
  const sv = caseProcLoad_(c.id) || {};
  // ① 뜻 없는 이름
  if (atOn_('rename')) {
    const tried = atRestored_(sv); (sv.renames || []).forEach(function (r) { tried[r.id] = 1; }); (sv.autoTidy || []).forEach(function (r) { if (r.kind === 'rename-skip') tried[r.id] = 1; });
    const prev = TC_NO_NEW_OCR_; TC_NO_NEW_OCR_ = true;
    try {
      fo2.forEach(function (f) {
        if (Date.now() > until || tried[f.id] || !(atIsImage_(f.name, f.mimeType) || /pdf/.test(f.mimeType)) || !tcBlandName_(f.name)) return;
        let t = ''; try { t = String(tc_docText_(f) || ''); } catch (e) {}
        const s = tcRenameSuggest_(c, f, t);
        if (!s || !s.name || s.name === f.name) return; // 종류를 모르면 그대로(㉣) — 다음에 글이 더 읽히면 다시 봄
        if (atRenameOne_(c, f, s.name)) out.rename++;
      });
    } finally { TC_NO_NEW_OCR_ = prev; }
  }
  // ② 「제출자료」 폴더의 서류 여럿 든 PDF → 나누기 맡김
  // [2026-12-10] 세무사님 (실사건 상속 사건 「제출자료」 묶음 PDF가 안 나뉨) → 「원인 찾아서 고쳐라. gas가 자동으로 처리하는 조건을 상세하게 검토하라」.
  //  까닭: 줄에 세우는 잣대로 사건처리 「읽기」용 구간(caseProcParsed_의 sg = docBundleSplit_)을 그대로 썼다. 읽기 규칙은 사망 서류·장례 묶음·원천징수영수증이
  //  든 파일을 「통째로 읽으려고」 일부러 구간을 비운다 — 그래서 가족관계증명서+사망진단서+초본 두 통이 든 실사건 상속 제출서류 PDF(9쪽)가 한 번도 줄에 서지 못했다.
  //  또 글자 기억(캐시, 6시간)에 없으면 말없이 건너뛰었고, 「안 나눔」을 어디에도 적지 않아 원인을 거꾸로 짚을 수 없었다.
  //  이제: 나눌 후보는 읽기 규칙의 예외 없이 글자 전체로 본다(atSplitCand_ — 서류 종류가 둘 이상이거나 문서 번호가 둘 이상) · 안 나누면 까닭을 sv.autoSplitNo에 ·
  //  나눌 자리를 쪽마다 정하는 일(자신 있을 때만)은 예전대로 넥스 창이 뒤에서(atSplitPlan_).
  if (atOn_('split') && info.inSubmit) {
    const done = sv.scanSplits || {}, q = sv.autoSplitQ || {}, skipS = sv.autoSplitSkip || {}, no = sv.autoSplitNo || {}; // 나눈 것·줄에 선 것·나누지 않기로 한 것(되돌리심·모름·안 갈림)은 다시 안 세움
    const prevOcr = TC_NO_NEW_OCR_; TC_NO_NEW_OCR_ = true; // 글자는 위에서 읽었다 — 여기서 새로 읽지 않음
    try {
      fo2.forEach(function (f) {
        if (!/pdf/.test(f.mimeType) || done[f.id] || q[f.id] || skipS[f.id]) return;
        if (atSplitNoFresh_(no[f.id], f)) return; // 같은 판·같은 잣대로 이미 본 것
        let t = ''; try { t = String(tc_docText_(f) || ''); } catch (e) {}
        const cand = atSplitCand_(t);
        if (cand.ok) { atSplitQueue_(c, f, { sg: cand.titles.map(function (x) { return [null, x]; }) }); out.split++; }
        else { atSplitNo_(c, f.id, f.name, cand.why, f.modified); out.splitNo = (out.splitNo || 0) + 1; }
      });
    } finally { TC_NO_NEW_OCR_ = prevOcr; }
  }
  return out;
}
// [2026-12-10] 나누기 후보 잣대 — 「제출자료」 PDF를 쪽으로 나눌 만한가(물리적으로 나누는 일이라 사건처리 읽기 규칙의 예외(사망·장례·원천징수 통째 읽기)를 쓰지 않음).
//  {ok, titles} | {ok:false, why}. 서류 종류가 둘 이상으로 갈리거나(docBundleCuts_) 문서확인번호·발급확인번호가 둘 이상(같은 종류 서류 여러 통 — 초본 두 사람 등)이면 후보.
//  어디서 자를지·자신 있는지는 넥스 창이 쪽마다 글을 모아 다시 정한다(tcBundleSplitPlan_·atSplitPlan_) — 여기는 줄에 세울지만.
var AT_SPLIT_RULE_V_ = '20261224';
var AT_DOCNO_RE_ = /(?:문\s*서\s*확\s*인\s*번\s*호|발\s*급\s*확\s*인\s*번\s*호|발\s*급\s*번\s*호)\s*[:：]?\s*([0-9]{4}(?:\s*-\s*[0-9]{4,5}){2,4})/g;
function atSplitCand_(text) {
  const t = String(text || '');
  if (t.replace(/\s/g, '').length < 40) return { ok: false, why: '글자를 읽지 못함(그림만·흐린 스캔) — 쪽마다 다시 읽지 않음' };
  let cuts = []; try { cuts = docBundleCuts_(t) || []; } catch (e) { cuts = []; }
  const nos = {}; let m; AT_DOCNO_RE_.lastIndex = 0; while ((m = AT_DOCNO_RE_.exec(t))) nos[m[1].replace(/\s+/g, '')] = 1;
  const nn = Object.keys(nos).length;
  if (cuts.length >= 2) return { ok: true, titles: cuts.map(function (x) { return String(x[1] || '서류'); }).slice(0, 20).concat(nn >= 2 && cuts.length < nn ? ['(문서 번호 ' + nn + '개)'] : []) };
  if (nn >= 2) return { ok: true, titles: ['문서 번호 ' + nn + '개'] };
  return { ok: false, why: '서류 하나로 읽힘' + (cuts.length === 1 ? '(' + String(cuts[0][1] || '') + ')' : '') + ' — 종류가 하나이고 문서 번호도 하나 이하' };
}
// 안 나누기로 본 까닭 — sv.autoSplitNo {파일ID: {name, why, at, v(잣대 판), m(그때 수정 시각)}}. 파일이 바뀌거나 잣대 판이 바뀌면 다시 본다
function atSplitNo_(c, fid, name, why, mod) {
  caseProcPatch_(c.id, function (sv) {
    const o = sv.autoSplitNo = sv.autoSplitNo || {};
    o[fid] = { name: String(name || '').slice(0, 120), why: String(why || '').slice(0, 160), at: new Date().toISOString(), v: AT_SPLIT_RULE_V_, m: Number(mod) || 0 };
    const ks = Object.keys(o); if (ks.length > 300) ks.sort(function (a, b) { return String(o[a].at).localeCompare(String(o[b].at)); }).slice(0, ks.length - 300).forEach(function (k) { delete o[k]; });
  });
}
function atSplitNoFresh_(rec, f) { return !!(rec && rec.v === AT_SPLIT_RULE_V_ && (!rec.m || !f || Number(rec.m) === Number(f.modified))); }
// 되돌려 제자리로 돌아온 사진 — 다시 PDF로도, 이름 바꾸기로도 손대지 않음
function atRestored_(sv) {
  const back = {};
  (sv.pdfConv || []).forEach(function (r) { if (r && r.undone && !r.mergedInto) (r.src || []).forEach(function (s) { back[s.id] = 1; }); });
  (sv.autoTidy || []).forEach(function (r) { if (r && r.kind === 'photo' && r.mergedInto) (r.src || []).forEach(function (s) { delete back[s.id]; }); });
  return back;
}
// 이 정리가 방금 만든·바꾼 파일은 「들어오는 중」으로 보지 않음
function atOwnRecent_(c, f) { try { const sv = caseProcLoad_(c.id) || {}, o = sv.tidyOwn || {}; return Number(o[f.getId()]) === f.getLastUpdated().getTime(); } catch (e) { return false; } }
function atMarkOwn_(c, id, mod) { caseProcPatch_(c.id, function (sv) { const o = sv.tidyOwn = sv.tidyOwn || {}; o[id] = mod; const ks = Object.keys(o); if (ks.length > 400) ks.slice(0, ks.length - 400).forEach(function (k) { delete o[k]; }); }); }
function atLog_(c, rec) { rec.at = new Date().toISOString(); caseProcPatch_(c.id, function (sv) { (sv.autoTidy = sv.autoTidy || []).push(rec); if (sv.autoTidy.length > 300) sv.autoTidy = sv.autoTidy.slice(-300); }); }

// 이름 하나 바꾸기 — 설명 칸에 옛 이름, 사건처리 기록(sv.renames, by 'GAS 자동')·글자 기억 옮김(caseProcRenameApply_)
function atRenameOne_(c, f, newName) {
  try {
    const df = DriveApp.getFileById(f.id), m0 = df.getLastUpdated().getTime();
    try { const d0 = String(df.getDescription() || ''); if (!/원래 이름:/.test(d0)) df.setDescription(('원래 이름: ' + f.name + (d0 ? ' · ' + d0 : '')).slice(0, 900)); } catch (e) {}
    const m1 = DriveApp.getFileById(f.id).getLastUpdated().getTime(); if (m1 !== m0) tcMemCarry_(f.id, m0, m1);
    const r = caseProcRenameApply_(c, { items: [{ id: f.id, newName: newName }], by: 'GAS 자동' });
    const d = r && r.done && r.done[0]; if (!d || d.same) return false;
    const m2 = DriveApp.getFileById(f.id).getLastUpdated().getTime();
    atMarkOwn_(c, f.id, m2);
    atLog_(c, { kind: 'rename', id: f.id, old: f.name, name: d.name });
    return true;
  } catch (e) { return false; }
}

// 사진 → 서류별 PDF. 몇 장이 한 서류인지는 tcJoinCands_(쪽 번호·발급번호·끝 표시·카톡 「제목 있는 앞 장 + 제목 없는 뒷 장」).
//  '약함'은 묶지 않고 장마다 따로 PDF + 「합칠지 모름」 기록(원본 사진이 남아 있어 서류 탭에서 다시 묶음)
function atPhotos_(c, imgs, until) {
  const cfg = tcPdfConvCfg_(), used = {}, sv0 = caseProcLoad_(c.id) || {}, seen = sv0.fileFp || {};
  // 세무사님이 되돌려 제자리로 돌려 놓으신 사진은 다시 바꾸지 않는다(서류 탭 「되돌리기」·사진→PDF 정리의 되돌리기 모두) — 합치기로 다시 만든 것은 빼고
  const back = atRestored_(sv0);
  imgs = imgs.filter(function (f) { return !back[f.id]; });
  imgs = atDropDupImgs_(c, imgs); // [2026-12-02] 같은 사진이 두 번 온 것은 한 장만 PDF로
  if (!imgs.length) return { n: 0 };
  const withText = imgs.map(function (f) {
    let text = ''; try { text = String(tcOcrStoreGet_('ocrtxt_' + f.id + '_' + f.modified) || ''); } catch (e) {}
    return Object.assign({}, f, { text: text, type: (f.p && (f.p.l || f.p.t)) || '' });
  });
  const byId = {}; withText.forEach(function (f) { byId[f.id] = f; });
  const groups = [], unsure = [];
  tcJoinCands_(withText).forEach(function (g) {
    if (g.merged || g.ids.some(function (id) { return used[id] || !byId[id]; })) return;
    if (g.conf === '약함') { unsure.push(g); return; }
    g.ids.forEach(function (id) { used[id] = 1; }); groups.push(g);
  });
  withText.forEach(function (f) { if (!used[f.id]) groups.push({ ids: [f.id], conf: '한 장', why: [] }); });
  let n = 0;
  for (let i = 0; i < groups.length; i++) {
    if (Date.now() > until) return { n: n, later: true };
    const g = groups[i], fs = g.ids.map(function (id) { return byId[id]; }), f0 = fs[0];
    const nm = tcPdfConvName_(c, f0, fs.map(function (f) { return f.text; }), f0.p ? { t: f0.p.t, l: f0.p.l } : null) + (fs.length > 1 ? '(' + fs.length + '쪽)' : '') + '.pdf';
    let r = null; try { r = tcPdfConvApplyOne_(c, g.ids, nm, cfg, null, true); } catch (e) { r = null; }
    if (!r) continue;
    n++;
    atScreenMark_(c.id); // 카메라 사진이면 펴기(flatPending)가 남는다 — 넥스 창이 뒤에서 편다
    // 넥스가 이미 본 사진들로 만든 PDF면 넥스는 내용을 안다 — 「새 서류」로 다시 깨우지 않게
    if (g.ids.every(function (id) { return !!seen[id]; })) { try { atMarkOwn_(c, r.pdfId, DriveApp.getFileById(r.pdfId).getLastUpdated().getTime()); } catch (e) {} }
    const un = unsure.filter(function (u) { return u.ids.some(function (id) { return g.ids.indexOf(id) !== -1; }); })[0];
    atLog_(c, { kind: 'photo', pdfId: r.pdfId, name: r.name, pages: r.pages, src: fs.map(function (f) { return { id: f.id, name: f.name }; }), why: (g.why || []).slice(0, 4), unsure: un ? { ids: un.ids, names: un.names, why: (un.why || []).slice(0, 4) } : undefined });
  }
  return { n: n };
}

// [2026-12-02] 같은 사진이 두 번 들어온 것(고객이 같은 파일을 두 번 보냄 — 크기와 내용 지문이 같음)은 먼저 온 한 장만 남기고 나머지는 원본 사진 폴더로 옮긴다.
//  실사건 12-02: 같은 계약서 사진이 두 번 와 「…pdf」「…(2).pdf」 두 개가 생겼고, 넥스가 서류 사실을 찾을 때 두 이름이 엇갈렸다. 지우지 않고 옮기기만(기록 kind 'dup').
function atDropDupImgs_(c, imgs) {
  try {
    const bySize = {}; imgs.forEach(function (f) { const k = String(Number(f.size) || 0); (bySize[k] = bySize[k] || []).push(f); });
    const drop = {};
    Object.keys(bySize).forEach(function (k) {
      const g = bySize[k]; if (g.length < 2 || k === '0') return;
      const seen = {};
      g.slice().sort(function (a, b) { return (Number(a.modified) || 0) - (Number(b.modified) || 0); }).forEach(function (f) {
        let md = ''; try { md = String((Drive.Files.get(f.id, { fields: 'md5Checksum' }) || {}).md5Checksum || ''); } catch (e) { md = ''; }
        if (!md) return;
        if (seen[md]) drop[f.id] = seen[md]; else seen[md] = f;
      });
    });
    const ids = Object.keys(drop); if (!ids.length) return imgs;
    ids.forEach(function (id) {
      try {
        const df = DriveApp.getFileById(id), parent = df.getParents().next(), keep = drop[id];
        df.moveTo(tcOrigFolderOf_(parent));
        atLog_(c, { kind: 'dup', id: id, name: df.getName(), same: keep.name, sameId: keep.id, from: parent.getId() });
      } catch (e) { delete drop[id]; }
    });
    return imgs.filter(function (f) { return !drop[f.id]; });
  } catch (e) { return imgs; }
}

// 나누기 줄에 세우기 — 사건 기록 sv.autoSplitQ {파일ID: {name, at, titles, force?}}. 쪽 떼기는 넥스 창이 뒤에서(atScreenJob_)
function atSplitQueue_(c, f, p, force) {
  caseProcPatch_(c.id, function (sv) { (sv.autoSplitQ = sv.autoSplitQ || {})[f.id] = { name: f.name, at: new Date().toISOString(), titles: ((p && p.sg) || []).map(function (g) { return String(g[1] || '서류'); }).slice(0, 20), force: force ? true : undefined }; if (sv.autoSplitSkip) delete sv.autoSplitSkip[f.id]; });
  atScreenMark_(c.id);
}
// 줄에서 빼고 다시 세우지 않음(나누지 않기로 함) — rec가 있으면 기록에 한 줄(「나눌지 모름」 등)
//  [2026-12-10] rec 없이 그냥 빼는 경우(쪽으로 보니 안 갈림·낱장이 따로 있음·파일이 없어짐)도 까닭을 sv.autoSplitNo에 — 화면 「저절로 정리」 표에 「안 나눔」으로 보임
function atSplitDrop_(c, fid, rec, noWhy) {
  let nm = '';
  caseProcPatch_(c.id, function (sv) { nm = ((sv.autoSplitQ || {})[fid] || {}).name || ''; if (sv.autoSplitQ) delete sv.autoSplitQ[fid]; (sv.autoSplitSkip = sv.autoSplitSkip || {})[fid] = new Date().toISOString(); });
  if (rec) atLog_(c, rec);
  else if (noWhy) atSplitNo_(c, fid, nm, noWhy, 0);
}

// ---------- 넥스 창이 뒤에서 하는 일(펴기·나누기) ----------
// 다음 일 하나 — body: {who(창 이름)}. {ok, job:{kind:'flat'|'split', key, caseId, …}|null}. 한 건은 한 창에만(10분), 세 번 못 하면 넘김
function atScreenJob_(body) {
  const who = String(body && body.who || '화면').slice(0, 40);
  const lk = LockService.getScriptLock(); if (!lk.tryLock(8000)) return { ok: true, job: null, busy: true };
  try {
    const scr = atProps_(AT_SCREEN_PROP_), cl = atProps_(AT_CLAIM_PROP_), now = Date.now();
    let pick = null, left = 0;
    const ids = Object.keys(scr).sort(function (a, b) { return scr[a] - scr[b]; }).slice(0, 15);
    for (let i = 0; i < ids.length && !pick; i++) {
      const caseId = ids[i], sv = caseProcLoad_(caseId) || {}, jobs = [];
      if (atOn_('photo')) (sv.pdfConv || []).forEach(function (r) { if (r && r.flatPending && !r.undone && !r.flatGiveUp) jobs.push({ kind: 'flat', key: 'f:' + r.pdfId, caseId: caseId, pdfId: r.pdfId, pdfName: r.pdfName, src: (r.src || []).map(function (s) { return { id: s.id, name: s.name }; }) }); });
      if (atOn_('split')) Object.keys(sv.autoSplitQ || {}).forEach(function (fid) { const q = sv.autoSplitQ[fid] || {}; jobs.push({ kind: 'split', key: 's:' + fid, caseId: caseId, fileId: fid, name: q.name || '', force: !!q.force }); });
      Object.keys(sv.splitWant || {}).forEach(function (fid) { const q = sv.splitWant[fid] || {}; jobs.push({ kind: 'resplit', key: 'r:' + fid, caseId: caseId, fileId: fid, name: q.name || '', n: q.n, parts: q.parts || [], skip: q.skip || [] }); }); // 넥스가 정한 분리선(SplitLines.js slWant_)
      if (!jobs.length) { delete scr[caseId]; continue; }
      let live = 0;
      for (let j = 0; j < jobs.length; j++) {
        const jb = jobs[j], c0 = cl[jb.key];
        if (c0 && now - (Number(c0.at) || 0) < AT_CLAIM_MS_) { live++; continue; } // 다른 창이 하는 중
        const tries = c0 ? Number(c0.tries) || 0 : 0;
        if (tries >= 3) { atGiveUp_(jb, (c0 && c0.why) || ''); delete cl[jb.key]; continue; }
        live++;
        if (!pick) { cl[jb.key] = { who: who, at: now, tries: tries + 1 }; pick = jb; }
      }
      left += live;
      if (!live) delete scr[caseId]; // 남은 일이 모두 넘겨짐
    }
    Object.keys(cl).forEach(function (k) { if (now - (Number(cl[k].at) || 0) > 7 * 864e5) delete cl[k]; });
    atPropsSet_(AT_SCREEN_PROP_, scr); atPropsSet_(AT_CLAIM_PROP_, cl);
    if (pick && pick.kind === 'resplit') { // 넥스가 정한 선 — 조각을 둘 폴더와 지금 기록 시각을 함께 준다
      try { const v = slView_({ id: pick.caseId }, { orig: pick.fileId }); if (!v || !v.ok) throw new Error((v && v.error) || '못 읽음'); pick.view = v; }
      catch (e) { slWantFail_({ id: pick.caseId }, pick.fileId, String(e && e.message || e)); delete cl[pick.key]; atPropsSet_(AT_CLAIM_PROP_, cl); return { ok: true, job: null, again: true }; }
    }
    if (pick && pick.kind === 'split') {
      try { const df = DriveApp.getFileById(pick.fileId); if (df.isTrashed()) throw new Error('휴지통'); pick.folderId = df.getParents().next().getId(); pick.name = df.getName(); }
      catch (e) { atSplitDrop_({ id: pick.caseId }, pick.fileId, null, '파일이 휴지통에 있거나 없어짐'); delete cl[pick.key]; atPropsSet_(AT_CLAIM_PROP_, cl); return { ok: true, job: null, again: true }; }
    }
    return { ok: true, job: pick, left: left };
  } finally { try { lk.releaseLock(); } catch (e) {} }
}
// 화면이 끝냈다(또는 못 했다) — body: {key, ok, why}. 못 했으면 1분 뒤 다른 창·다음 차례에 다시(세 번까지)
function atScreenJobDone_(body) {
  const key = String(body && body.key || ''); if (!key) return { error: 'key 필요' };
  const lk = LockService.getScriptLock(); if (!lk.tryLock(8000)) return { ok: true, busy: true };
  try {
    const cl = atProps_(AT_CLAIM_PROP_);
    if (body.ok) delete cl[key];
    else if (cl[key]) { cl[key].at = Date.now() - AT_CLAIM_MS_ + 60000; cl[key].why = String(body.why || '').slice(0, 120); }
    atPropsSet_(AT_CLAIM_PROP_, cl);
    return { ok: true };
  } finally { try { lk.releaseLock(); } catch (e) {} }
}
// 세 번 못 함 — 나누기는 「나눌지 모름」으로, 펴기는 편 것 없이 그대로(펴지 않은 PDF도 서류로는 그대로 쓸 수 있음)
function atGiveUp_(jb, why) {
  const c = { id: jb.caseId };
  if (jb.kind === 'resplit') slWantFail_(c, jb.fileId, '넥스 창이 세 번 다시 나누지 못함' + (why ? '(' + why + ')' : ''));
  else if (jb.kind === 'split') atSplitDrop_(c, jb.fileId, { kind: 'split-unsure', orig: jb.fileId, name: jb.name, why: ['넥스 창이 세 번 나누지 못함' + (why ? '(' + why + ')' : '')] });
  else caseProcPatch_(c.id, function (sv) { (sv.pdfConv || []).forEach(function (r) { if (r.pdfId === jb.pdfId) r.flatGiveUp = new Date().toISOString(); }); });
}
// 나눌 자리 — body: {fileId, texts}. 묶음 PDF 나누기 미리 보기(caseProcBundlePlan_)와 같은 짐작에, 저절로 나눌 만큼 자신 있는지(㉤)를 더한다
function atSplitPlan_(c, body) {
  const fid = String(body.fileId || ''), sv = caseProcLoad_(c.id) || {}, q = (sv.autoSplitQ || {})[fid];
  if (!q) return { ok: true, gone: true };
  const r = caseProcBundlePlan_(c, body); if (!r || r.error) return r || { error: '응답 없음' };
  const secs = r.sections || [];
  if (secs.length < 2) { atSplitDrop_(c, fid, null, r.why || '쪽 글로 다시 보니 서류가 둘 이상으로 갈리지 않음'); return { ok: true, none: true, why: r.why || '서류가 둘 이상으로 갈리지 않음' }; }
  // 자신 있는 자리 = 둘째 서류부터 모두 「문서 번호가 바뀜」·「제목」·「영수증 한 장」으로 시작하고 서류마다 제목이 읽힘. 사건처리 구간만 보고 정한 자리는 자신 없음
  const weak = secs.filter(function (s, i) { return i > 0 && !/문서 번호|제목|영수증|쪽 번호가 1부터/.test(String(s.why || '')); });
  const noTitle = secs.filter(function (s) { return !String(s.title || '').trim(); });
  if ((weak.length || noTitle.length) && !q.force) {
    atSplitDrop_(c, fid, { kind: 'split-unsure', orig: fid, name: r.name, n: r.n, secs: secs.map(function (s) { return { pages: s.pagesLabel, label: s.label }; }).slice(0, 20),
      why: [weak.length ? '나눌 자리 ' + weak.length + '곳이 제목·문서 번호 없이 짐작' : '', noTitle.length ? '제목을 못 읽은 서류 ' + noTitle.length + '개' : ''].filter(String) });
    return { ok: true, unsure: true };
  }
  const skip = secs.filter(function (s) { return s.copyOf; }).map(function (s) { return { pages: s.pages, label: s.label + ' — 따로 낱장 「' + s.copyOf + '」' }; });
  const make = secs.filter(function (s) { return !s.copyOf; }); // 따로 낱장이 있는 서류는 떼지 않음(같은 서류를 두 번 읽지 않게)
  if (!make.length) { atSplitDrop_(c, fid, null, '나눌 서류가 모두 사건 폴더에 따로 낱장으로 있음'); return { ok: true, none: true, why: '모든 서류가 따로 낱장으로 있음' }; }
  let folderId = ''; try { folderId = DriveApp.getFileById(fid).getParents().next().getId(); } catch (e) {}
  return { ok: true, sure: true, n: r.n, name: r.name, folderId: folderId, sections: make, skip: skip };
}
// 나눈 뒤 — body: {orig, parts:[{id,name,pages}]}. 묶음 PDF 나누기와 같은 기록(caseProcBundleSaved_) + 원본 묶음은 「_나누기전」으로
function atSplitDone_(c, body) {
  const orig = String(body.orig || ''), parts = [].concat(body.parts || []).filter(function (x) { return x && x.id; });
  if (!orig || !parts.length) return { error: 'orig·parts 필요' };
  const r = caseProcBundleSaved_(c, { orig: orig, parts: parts }); if (r && r.error) return r;
  let from = '', moved = false, oname = '';
  try {
    const f = DriveApp.getFileById(orig), p = f.getParents().next(); oname = f.getName(); from = p.getId();
    if (p.getName() === AT_SPLIT_ORIG_DIR_) { from = p.getParents().next().getId(); moved = true; } // 원본이 이미 「_나누기전」이면 옮기지 않고, 조각 자리는 그 윗폴더
    else { const it = p.getFoldersByName(AT_SPLIT_ORIG_DIR_), dst = it.hasNext() ? it.next() : p.createFolder(AT_SPLIT_ORIG_DIR_); f.moveTo(dst); moved = true; }
  } catch (e) { console.error('나누기 원본 옮기기 실패: ' + ((e && e.message) || e)); }
  const sv = caseProcLoad_(c.id) || {};
  if ((sv.fileFp || {})[orig]) parts.forEach(function (x) { try { atMarkOwn_(c, x.id, DriveApp.getFileById(x.id).getLastUpdated().getTime()); } catch (e) {} }); // 넥스가 이미 본 묶음에서 뗀 것 — 다시 깨우지 않음
  caseProcPatch_(c.id, function (s) { if (s.autoSplitQ) delete s.autoSplitQ[orig]; const b = (s.bundleSplits || {})[orig]; if (b) { b.auto = true; if (body.n) b.n = Number(body.n); b.skip = [].concat(body.skip || []); b.heads = [].concat(body.heads || []).map(function (h) { return String(h || '').slice(0, 60); }).slice(0, 200); } });
  atLog_(c, { kind: 'split', orig: orig, name: oname, from: from, moved: moved, parts: parts.map(function (x) { return { id: x.id, name: x.name, pages: x.pages }; }) });
  return { ok: true, moved: moved };
}
// 나눈 것 되돌리기 — 원본 묶음을 제자리로, 나눈 PDF는 휴지통(caseProcBundleUndo_), 다시 나누지 않음
function atSplitUndo_(c, origId) {
  const sv = caseProcLoad_(c.id) || {}, rec = (sv.autoTidy || []).filter(function (x) { return x && x.kind === 'split' && x.orig === origId && !x.undone; }).slice(-1)[0];
  if (!rec) return { error: '나눈 기록이 없음' };
  if (rec.moved && rec.from) { try { DriveApp.getFileById(origId).moveTo(DriveApp.getFolderById(rec.from)); } catch (e) { return { error: '원본 묶음을 제자리로 옮기지 못함: ' + String(e && e.message || e).slice(0, 80) }; } }
  const u = caseProcBundleUndo_(c, { orig: origId }); if (u && u.error) return u;
  caseProcPatch_(c.id, function (s) { (s.autoSplitSkip = s.autoSplitSkip || {})[origId] = new Date().toISOString(); });
  return { ok: true, trashed: (u && u.trashed) || [] };
}
// 채팅 GAS 줄을 띄웠다 — 다음엔 이 시각 뒤에 정리된 것만
function atChatSeen_(c, body) { const at = String(body && body.at || new Date().toISOString()); caseProcPatch_(c.id, function (sv) { sv.tidyChatAt = at; }); return { ok: true, at: at }; }

// 화면 — 서류 탭 「저절로 정리」 한 줄·표. 최근 60일
function atStatus_(c) {
  const sv = caseProcLoad_(c.id) || {}, since = Date.now() - 60 * 864e5;
  const recs = (sv.autoTidy || []).filter(function (r) { return r && r.kind !== 'rename-skip' && r.kind !== 'dup' && Date.parse(r.at || '') >= since; });
  const sum = { photo: 0, photoPages: 0, rename: 0, split: 0, splitDocs: 0, unsure: 0, splitUnsure: 0, waiting: Object.keys(sv.autoSplitQ || {}).length };
  const unsureSeen = {}; // 「합칠지 모름」은 함께 받은 사진 묶음 하나에 하나(그 묶음으로 만든 PDF가 여럿이어도)
  recs.forEach(function (r) {
    if (r.undone) return;
    if (r.kind === 'photo') { sum.photo++; sum.photoPages += r.pages || 1; if (r.unsure && !r.unsureDone) { const k = (r.unsure.ids || []).join(','); if (!unsureSeen[k]) { unsureSeen[k] = 1; sum.unsure++; } } }
    else if (r.kind === 'rename') sum.rename++;
    else if (r.kind === 'split') { sum.split++; sum.splitDocs += (r.parts || []).length; }
    else if (r.kind === 'split-unsure' && !r.unsureDone) sum.splitUnsure++;
  });
  // 펴지 않은 사진 PDF — 넥스 창이 열려 있는 동안 뒤에서 펴서 같은 PDF에 다시 씀(㉧ 넷째 판). 서류 탭 화면도 연 사건 것은 같은 펴기를 함
  const flatPending = (sv.pdfConv || []).filter(function (r) { return r && r.flatPending && !r.undone && !r.flatAt && !r.flatGiveUp; }).slice(-20).map(function (r) { return { pdfId: r.pdfId, pdfName: r.pdfName, src: (r.src || []).map(function (s) { return { id: s.id, name: s.name }; }) }; });
  sum.flatWait = flatPending.length;
  // 채팅 GAS 줄 — 지난번 띄운 뒤(sv.tidyChatAt) 새로 정리된 것만 모아 한 줄(㉪)
  const seenAt = Date.parse(sv.tidyChatAt || '') || 0, fresh = { photo: 0, photoPages: 0, rename: 0, split: 0, splitDocs: 0, unsure: 0, splitUnsure: 0, last: '' }, fu = {};
  recs.forEach(function (r) {
    if (r.undone || r.byUser || (Date.parse(r.at || '') || 0) <= seenAt) return;
    if (r.at > fresh.last) fresh.last = r.at;
    if (r.kind === 'photo') { fresh.photo++; fresh.photoPages += r.pages || 1; if (r.unsure && !r.unsureDone) { const k = (r.unsure.ids || []).join(','); if (!fu[k]) { fu[k] = 1; fresh.unsure++; } } }
    else if (r.kind === 'rename') fresh.rename++;
    else if (r.kind === 'split') { fresh.split++; fresh.splitDocs += (r.parts || []).length; }
    else if (r.kind === 'split-unsure' && !r.unsureDone) fresh.splitUnsure++;
  });
  // 오른쪽 칸 파일 목록의 🧹 — 저절로 이름을 바꿨거나 만든 파일 → 원래 이름
  const marks = {};
  recs.forEach(function (r) {
    if (r.undone) return;
    if (r.kind === 'rename') marks[r.id] = '원래 이름: ' + (r.old || '');
    else if (r.kind === 'photo') marks[r.pdfId] = '사진 ' + ((r.src || []).length || 1) + '장으로 만듦: ' + (r.src || []).map(function (s) { return s.name || ''; }).filter(String).slice(0, 4).join(', ');
    else if (r.kind === 'split') (r.parts || []).forEach(function (p) { marks[p.id] = '「' + (r.name || '') + '」 ' + tcPagesLabel_([].concat(p.pages || [])) + '에서 나눔'; });
  });
  // [2026-12-10] 「제출자료」 PDF 중 안 나누기로 본 것과 그 까닭(최근 60일, 나눈 것·줄에 선 것 빼고) — 표 맨 아래 「안 나눔」 줄
  const no = sv.autoSplitNo || {}, done = sv.scanSplits || {}, wq = sv.autoSplitQ || {};
  const splitNo = Object.keys(no).filter(function (k) { return !done[k] && !wq[k] && Date.parse(no[k].at || '') >= since; }).map(function (k) { return { id: k, name: no[k].name || '', why: no[k].why || '', at: no[k].at }; })
    .sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }).slice(0, 40);
  return { ok: true, switches: atSwitches_(), sum: sum, items: recs.slice(-80).reverse(), flatPending: flatPending, fresh: fresh, tidyChatAt: sv.tidyChatAt || '', lines: typeof slList_ === 'function' ? slList_(c, {}, sv) : null, marks: marks, splitNo: splitNo };
}

// 되돌리기 — body: {kind, id}. 이름: 옛 이름으로 / 사진 PDF: 원본 사진 제자리·PDF 휴지통 / 나누기: 원본 묶음 제자리·나눈 PDF 휴지통
function atUndo_(c, body) {
  const kind = String(body.kind || ''), id = String(body.id || ''); if (!id) return { error: 'id 필요' };
  let r = null;
  if (kind === 'rename') r = caseProcRenameUndo_(c, { ids: [id] });
  else if (kind === 'photo') r = caseProcPdfUndo_(c, { pdfId: id });
  else if (kind === 'split') r = atSplitUndo_(c, id);
  else return { error: 'kind는 rename·photo·split' };
  if (r && !r.error) caseProcPatch_(c.id, function (sv) { (sv.autoTidy || []).forEach(function (x) { if (x.kind === kind && (x.id === id || x.pdfId === id || x.orig === id)) x.undone = new Date().toISOString(); }); });
  return r;
}
// 「합칠지 모름」 답 — body: {pdfIds:[…]} 장마다 따로 만든 PDF들을 한 PDF로(원본 사진으로 다시 만듦) / {keep:true} 따로 두기
function atUnsureAnswer_(c, body) {
  const recId = String(body.recPdfId || '');
  // 「나눌지 모름」에 「나누기」 — 짐작한 자리대로 나누라고 하심: 다시 줄에 세우되 자신 없어도 나눔(force), 넥스 창이 뒤에서
  if (body.split) {
    const orig = String(body.orig || recId); if (!orig) return { error: 'orig 필요' };
    let f = null; try { const df = DriveApp.getFileById(orig); f = { id: orig, name: df.getName() }; } catch (e) { return { error: '그 PDF를 찾지 못함' }; }
    caseProcPatch_(c.id, function (sv) { (sv.autoTidy || []).forEach(function (x) { if (x.kind === 'split-unsure' && x.orig === orig) x.unsureDone = 'split'; }); });
    atSplitQueue_(c, f, null, true);
    return { ok: true, queued: true, message: '넥스 창이 열려 있으면 몇 분 안에 나눕니다.' };
  }
  if (body.keep) { caseProcPatch_(c.id, function (sv) { (sv.autoTidy || []).forEach(function (x) { if (x.pdfId === recId || x.orig === recId) x.unsureDone = 'keep'; }); }); return { ok: true }; }
  const pdfIds = [].concat(body.pdfIds || []).map(String); if (pdfIds.length < 2) return { error: '합칠 PDF가 둘 이상 필요' };
  const sv = caseProcLoad_(c.id) || {}, recs = (sv.autoTidy || []).filter(function (x) { return x.kind === 'photo' && !x.undone && pdfIds.indexOf(x.pdfId) !== -1; });
  if (recs.length !== pdfIds.length) return { error: '저절로 만든 사진 PDF만 합칠 수 있음' };
  recs.sort(function (a, b) { return pdfIds.indexOf(a.pdfId) - pdfIds.indexOf(b.pdfId); });
  const srcIds = []; recs.forEach(function (x) { (x.src || []).forEach(function (s) { srcIds.push(s.id); }); });
  // 원본 사진을 제자리로 되돌린 뒤(PDF 휴지통) 한 묶음으로 다시 만든다
  recs.forEach(function (x) { try { caseProcPdfUndo_(c, { pdfId: x.pdfId }); } catch (e) {} });
  const cfg = tcPdfConvCfg_(), cache = CacheService.getScriptCache();
  const f0 = (function () { try { return atFileObj_(DriveApp.getFileById(srcIds[0])); } catch (e) { return null; } })(); if (!f0) return { error: '원본 사진을 찾지 못함' };
  // 제자리로 돌아온 사진은 수정시각이 바뀌어 기억 열쇠가 안 맞을 수 있다 — 읽어서라도 종류를 정해 이름에 씀(글자인식 0원)
  let p0 = null; try { p0 = caseProcParsed_(f0, cache, true); } catch (e) {}
  const texts = srcIds.map(function (id) { try { const df = DriveApp.getFileById(id); return String(tcOcrStoreGet_('ocrtxt_' + id + '_' + df.getLastUpdated().getTime()) || ''); } catch (e) { return ''; } });
  const nm = tcPdfConvName_(c, f0, texts, p0 ? { t: p0.t, l: p0.l } : null) + '(' + srcIds.length + '쪽).pdf';
  const r = tcPdfConvApplyOne_(c, srcIds, nm, cfg, null, true);
  atScreenMark_(c.id);
  caseProcPatch_(c.id, function (s2) { (s2.autoTidy || []).forEach(function (x) { if (pdfIds.indexOf(x.pdfId) !== -1) { x.undone = new Date().toISOString(); x.mergedInto = r.pdfId; } }); });
  atLog_(c, { kind: 'photo', pdfId: r.pdfId, name: r.name, pages: r.pages, src: srcIds.map(function (id) { return { id: id }; }), why: ['세무사님이 한 서류로 합치라고 하심'], byUser: true }); // 세무사님(또는 넥스가 말씀대로) 한 것 — 채팅 GAS 줄에 다시 알리지 않음
  return { ok: true, pdfId: r.pdfId, name: r.name };
}
