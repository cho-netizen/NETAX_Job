// =========================================================
// [2026-12-24 1분 예약 줄이기 — 계획서 총괄관리자/_기록/1분예약_줄이기_계획서_20261224.html, 세무사님 「권커푸배」]
//  1분 예약(cpPrereadTick)이 하루 몫(360분)을 넘기던 까닭 넷을 던다. 하는 일은 그대로, 헛걸음만 줄인다.
//   chg   드라이브 찾기 셋(수정 시각·만든 시각·바뀐 것 목록)을 「바뀐 것 목록」 하나로 — 목록이 안 되면 그 틱은 예전 두 검색
//   quiet 잇달아 들어온 서류는 마지막 것 뒤 2분 조용하면(길어도 10분) 한 번에, 바뀐 파일만 기록과 맞춤
//   night 진행 사건 전체 훑기는 새 사건·다시 진행 때와 밤 한 번, 이음챗 글 훑기는 새 글이 온 때(와 한 시간에 한 번)
//   slow  그래도 평일 하루 300분을 넘으면 밤 11시~아침 7시에 서류 확인만 3분에 한 번(이음챗·텔레그램 등 앞일은 1분 그대로)
//  끄기: 스크립트 속성 TS_OFF = chg,quiet,night,slow 가운데 쉼표로(all = 모두) — 끄면 예전 길 그대로
//  안전망: 돌아가며 보기(atSweepPick_)가 사건 폴더 전체를 맞춰 보고, 거기서야 드러난 서류 수를 아침 브리핑에 적는다
// =========================================================
const TS_QUIET_PROP_ = 'TS_QUIET', TS_LATE_PROP_ = 'TS_LATE', TS_ERR_PROP_ = 'TS_CHG_ERR', TS_QUIET_MS_ = 120000, TS_QUIET_MAX_ = 600000;
var TS_RUN_ = { folders: {}, cases: null, casesAt: 0 }; // 한 실행 안에서만
function tsOn_(name) {
  try { const off = ',' + String(PropertiesService.getScriptProperties().getProperty('TS_OFF') || '').replace(/\s/g, '') + ','; return off.indexOf(',all,') === -1 && off.indexOf(',' + name + ',') === -1; } catch (e) { return true; }
}
// ── ③ 바뀐 것 목록 하나로 ──
// 폴더 { p 윗폴더, n 이름 } — 실행 안 기억 → 캐시 6시간 → 드라이브. 못 읽으면 null(모름)
function tsFolder_(id) {
  if (!id) return null;
  if (TS_RUN_.folders[id]) return TS_RUN_.folders[id];
  let v = null;
  try { const s = CacheService.getScriptCache().get('tsf_' + id); if (s) v = JSON.parse(s); } catch (e) { v = null; }
  if (!v) { try { const g = Drive.Files.get(id, { fields: 'id,name,parents' }); if (g) { v = { p: String((g.parents || [])[0] || ''), n: String(g.name || '') }; tsFolderPut_(id, v); } } catch (e) { v = null; } }
  if (v) TS_RUN_.folders[id] = v;
  return v;
}
function tsFolderPut_(id, v) { TS_RUN_.folders[id] = v; try { CacheService.getScriptCache().put('tsf_' + id, JSON.stringify(v), 21600); } catch (e) {} }
// 윗폴더에서 고객사건 루트까지 → { in 루트 아래인지, fid 사건 폴더, dir 사건 폴더 아래 자리 } · 중간을 못 읽으면 null
function tsWhere_(parentId, rootId) {
  const names = []; let id = String(parentId || '');
  for (let i = 0; i < 15; i++) {
    if (!id) return { in: false };
    if (id === rootId) return { in: true, fid: '', dir: '' };
    const f = tsFolder_(id); if (!f) return null;
    if (f.p === rootId) return { in: true, fid: id, dir: names.join('/'), depth: names.length };
    names.unshift(f.n); id = f.p;
  }
  return { in: false };
}
// hits { 사건폴더: { full 폴더째 맞출 것, files { 파일ID: 자리 } } }
function tsHit_(hits, fid, fileId, dir) {
  if (!fid) return; const h = hits[fid] || (hits[fid] = { full: 0, files: {} });
  if (fileId) h.files[fileId] = String(dir || ''); else h.full = 1;
}
// 바뀐 것 목록 한 바퀴. ctx { props, started, DEADLINE, rootId, renew(), one(file, 사건표시안함) } → { ok, hits, got } · ok:false면 부른 쪽이 예전 두 검색을 돈다
function tsFind_(ctx) {
  const props = ctx.props, res = { ok: false, hits: {}, got: 0, seen: 0 };
  if (!tsOn_('chg')) { tsMarkAll_(); return res; }
  try {
    if (typeof Drive === 'undefined' || !Drive.Changes) { tsMarkAll_(); return res; }
    const tok0 = props.getProperty(CP_DRIVE_CHG_TOKEN_); if (!tok0) { tsMarkAll_(); return res; } // 자리 표가 없으면 이번 틱은 예전 길(그 길이 자리 표를 받아 둔다)
    let pt = tok0, nextTok = '', pages = 0;
    while (pt && pages < 3 && Date.now() - ctx.started < ctx.DEADLINE) {
      const ch = Drive.Changes.list(pt, { pageSize: 200, includeRemoved: false, fields: 'nextPageToken,newStartPageToken,changes(fileId,file(id,name,mimeType,trashed,parents))' });
      pages++; try { ctx.renew(); } catch (e) {}
      const items = (ch && ch.changes) || []; let stop = false;
      tsPreload_(items);
      for (let k = 0; k < items.length; k++) {
        const it = items[k]; if (!it) continue;
        if (Date.now() - ctx.started > ctx.DEADLINE) { stop = true; break; }
        res.seen++;
        try { if (typeof fmSeen_ === 'function') fmSeen_(it.fileId); } catch (e) {}
        tsSheetSeen_(it.fileId);
        const fx = it.file; if (!fx) continue;
        const par = String((fx.parents || [])[0] || '');
        if (fx.mimeType === 'application/vnd.google-apps.folder') { tsFolderChanged_(res.hits, fx, par, ctx.rootId); continue; }
        if (/^_/.test(String(fx.name || ''))) continue; // GAS가 쓰는 기록 파일 — 윗폴더도 묻지 않는다
        const w = tsWhere_(par, ctx.rootId);
        if (w && !w.in) continue; // 사건 폴더 밖 — 파일을 열지 않는다
        if (w && w.fid) tsHit_(res.hits, w.fid, fx.id, w.dir);
        if (fx.trashed) continue;
        if (w && !/pdf|^image\//.test(String(fx.mimeType || ''))) continue; // 글자 읽기는 PDF·사진만
        res.got++; let r1 = true;
        try { r1 = ctx.one(DriveApp.getFileById(fx.id), !!w); } catch (e) {} // 자리를 못 읽었으면(w 없음) 예전처럼 파일에서 사건 폴더를 찾는다
        if (r1 === false) { stop = true; break; }
      }
      if (stop) { nextTok = pt; break; }
      if (ch && ch.newStartPageToken) nextTok = String(ch.newStartPageToken);
      pt = ch && ch.nextPageToken ? String(ch.nextPageToken) : '';
      if (pt) nextTok = pt;
    }
    if (tsOn_('quiet')) { tsQuietAdd_(res.hits); res.queued = true; } // 자리 표를 넘기기 전에 줄부터 — 사이에 끊겨도 잃지 않게
    if (nextTok && nextTok !== tok0) props.setProperty(CP_DRIVE_CHG_TOKEN_, nextTok);
    if (props.getProperty(TS_ERR_PROP_)) props.deleteProperty(TS_ERR_PROP_);
    res.ok = true;
  } catch (e) {
    try { console.log('[1분 예약] 바뀐 것 목록 실패 — 이번엔 예전 두 검색으로: ' + (e && e.message || e)); } catch (e2) {}
    try { const n = (Number(props.getProperty(TS_ERR_PROP_)) || 0) + 1; if (n >= 10) { props.deleteProperty(CP_DRIVE_CHG_TOKEN_); props.deleteProperty(TS_ERR_PROP_); } else props.setProperty(TS_ERR_PROP_, String(n)); } catch (e2) {} // 열 번 잇달아 안 되면 자리 표를 새로 받는다
    try { if (tsOn_('quiet')) { tsQuietAdd_(res.hits); res.queued = true; } } catch (e2) {}
    tsMarkAll_();
  }
  return res;
}
function tsPreload_(items) { // 한 쪽의 윗폴더 기억을 한 번에
  try {
    const want = {}; items.forEach(function (it) { const p = it && it.file && (it.file.parents || [])[0]; if (p && !TS_RUN_.folders[p]) want['tsf_' + p] = 1; });
    const ks = Object.keys(want); if (!ks.length) return;
    const got = CacheService.getScriptCache().getAll(ks) || {};
    Object.keys(got).forEach(function (k) { try { TS_RUN_.folders[k.slice(4)] = JSON.parse(got[k]); } catch (e) {} });
  } catch (e) {}
}
// 폴더 자체가 바뀐 줄 — 옮기거나 이름을 바꾸면 그 안 파일에는 줄이 안 오니 사건 폴더째 맞춘다. 자리·이름이 그대로면(안에 파일이 들어온 것뿐) 아무것도 안 함
function tsFolderChanged_(hits, fx, par, rootId) {
  let old = TS_RUN_.folders[fx.id] || null;
  if (!old) { try { const s = CacheService.getScriptCache().get('tsf_' + fx.id); if (s) old = JSON.parse(s); } catch (e) { old = null; } }
  const now = { p: par, n: String(fx.name || '') };
  if (old && old.p === now.p && old.n === now.n && !fx.trashed) return;
  if (old) { const w0 = old.p === rootId ? { in: true, fid: fx.id } : tsWhere_(old.p, rootId); if (w0 && w0.in && w0.fid && !(old.p === rootId && now.p === rootId)) tsHit_(hits, w0.fid); } // 있던 사건
  tsFolderPut_(fx.id, now);
  if (fx.trashed) return;
  const w1 = par === rootId ? { in: true, fid: fx.id } : tsWhere_(par, rootId);
  if (w1 && w1.in && w1.fid && !(old && old.p === rootId && par === rootId)) tsHit_(hits, w1.fid); // 지금 사건(사건 폴더 이름만 바뀐 것은 빼고)
}
// ── ④ 2분 조용하면 한 번에 ── 줄: 속성 TS_QUIET { 사건폴더: { f 처음, l 마지막, full, files, t 실패 번 } }
function tsQuietLoad_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(TS_QUIET_PROP_) || '{}') || {}; } catch (e) { return {}; } }
function tsQuietSave_(q) {
  const props = PropertiesService.getScriptProperties(), ks = Object.keys(q);
  if (!ks.length) { if (props.getProperty(TS_QUIET_PROP_)) props.deleteProperty(TS_QUIET_PROP_); return; }
  let s = JSON.stringify(q);
  if (s.length * 3 > 8500) { ks.forEach(function (k) { q[k].full = 1; q[k].files = {}; }); s = JSON.stringify(q); } // 속성 한 칸 9KB — 길면 파일 이름표를 버리고 폴더째
  props.setProperty(TS_QUIET_PROP_, s);
}
function tsQuietAdd_(hits, at) {
  const ids = Object.keys(hits || {}); if (!ids.length) return;
  const q = tsQuietLoad_(), now = at || Date.now();
  ids.forEach(function (fid) {
    const h = hits[fid], x = q[fid] || (q[fid] = { f: now, l: now, full: 0, files: {} });
    x.l = now; if (h.full) x.full = 1;
    if (!x.full) { Object.assign(x.files, h.files || {}); if (Object.keys(x.files).length > 25) x.full = 1; }
    if (x.full) x.files = {};
  });
  tsQuietSave_(q);
}
// 이번 틱에 맞출 사건 — touched(예전 길·화면 줄이 적은 것: 폴더째) + find(tsFind_ 결과) → { 사건폴더: true | { only { 파일: 자리 } } }
function tsDue_(touched, find) {
  const out = {};
  if (!tsOn_('quiet')) {
    const hs = (find && find.hits) || {}; Object.keys(hs).forEach(function (k) { out[k] = hs[k].full ? true : { only: hs[k].files }; });
    Object.keys(touched).forEach(function (k) { out[k] = touched[k]; }); return out;
  }
  const add = {}; Object.keys(touched).forEach(function (k) { add[k] = { full: 1 }; });
  if (find && !find.queued) Object.keys(find.hits || {}).forEach(function (k) { if (!add[k]) add[k] = find.hits[k]; });
  tsQuietAdd_(add);
  const q = tsQuietLoad_(), now = Date.now();
  Object.keys(q).forEach(function (k) { const x = q[k]; if (now - x.l >= TS_QUIET_MS_ || now - x.f >= TS_QUIET_MAX_) out[k] = x.full ? true : { only: x.files }; });
  return out;
}
// 돌아가며 보기 차례 — 이미 줄에 서 있으면 폴더째 맞추게만 하고, 이번에 따로 돌지 않는다
function tsSweepAdd_(due, fid) {
  if (due[fid]) { due[fid] = true; return; }
  if (tsOn_('quiet')) { const q = tsQuietLoad_(); if (q[fid]) { q[fid].full = 1; q[fid].files = {}; tsQuietSave_(q); return; } }
  due[fid] = 'sweep';
}
function tsAllFull_(due) { Object.keys(due).forEach(function (k) { if (due[k] && due[k].only) due[k] = true; }); } // 이번 틱에 저절로 정리가 폴더를 바꿨으면
// 한 사건을 맞춘 뒤 — ok면 줄에서 빼고, 못 했으면 다음 틱에 다시(다섯 번이면 뺌 — 돌아가며 보기가 잡는다)
function tsDone_(fid, ok) {
  try { const q = tsQuietLoad_(); if (!q[fid]) return; if (ok || (q[fid].t = (q[fid].t || 0) + 1) >= 5) delete q[fid]; tsQuietSave_(q); } catch (e) {}
}
// 바뀐 파일만 지금 값으로 바꾼 사건 파일 목록 — 폴더 전체를 걷지 않는다. 지문이 없거나 목록이 잘린 사건·못 연 파일이 있으면 null(폴더째)
function tsFilesOnly_(c, sv, only) {
  const fp = sv && sv.fileFp; if (!fp || !only || !Object.keys(only).length || Object.keys(fp).length >= 390) return null;
  const now = {}, ids = Object.keys(only);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], dir = only[id];
    try {
      const f = DriveApp.getFileById(id); if (f.isTrashed()) { now[id] = null; continue; }
      if (dir && dir.split('/').length > 6) { now[id] = null; continue; } // 전체 목록도 6단계까지만 본다
      const row = { id: id, name: f.getName(), mimeType: f.getMimeType(), modified: f.getLastUpdated().getTime(), dir: dir }; try { row.size = f.getSize(); } catch (e) { row.size = 0; }
      row.dirKind = caseProcDirKind_(c, dir); row.kind = caseProcFileRule_(row, c, row.dirKind).kind;
      now[id] = row.kind === 'system' || /^_/.test(row.name) ? null : row;
    } catch (e) { return null; }
  }
  const out = []; Object.keys(fp).forEach(function (id) { if (!(id in now)) out.push({ id: id, name: fp[id].n, dir: fp[id].d || '', size: fp[id].s, modified: fp[id].m }); });
  ids.forEach(function (id) { if (now[id]) out.push(now[id]); });
  return out;
}
function tsCases_() { // 사건 목록 — 한 실행에서 60초 동안 한 번만 읽는다
  if (TS_RUN_.cases && Date.now() - TS_RUN_.casesAt < 60000) return TS_RUN_.cases;
  let cs = []; try { cs = (work_getCases({}) || {}).cases || []; } catch (e) { cs = []; }
  if (cs.length) { TS_RUN_.cases = cs; TS_RUN_.casesAt = Date.now(); }
  return cs;
}
// ── ⑤ 볼 것이 생긴 때만 ── 바뀐 것 목록에 그 시트가 뜨면 표시
function tsFlag_(k) { try { CacheService.getScriptCache().put(k, '1', 21600); } catch (e) {} }
function tsMarkAll_() { tsFlag_('ts_eum'); tsFlag_('ts_work'); } // 목록을 못 보면 바뀐 것으로 친다
function tsSheetSeen_(fileId) { try { if (fileId === MY_SHEET_ID) tsFlag_('ts_eum'); else if (fileId === WORK_SHEET_ID) tsFlag_('ts_work'); } catch (e) {} }
function tsEumDue_() {
  if (!tsOn_('night')) return true;
  try { const c = CacheService.getScriptCache(); return !!c.get('ts_eum') || !c.get('ts_eum_net'); } catch (e) { return true; }
}
function tsEumDone_() { try { const c = CacheService.getScriptCache(); c.remove('ts_eum'); c.put('ts_eum_net', '1', 3600); } catch (e) {} }
// 첫 바퀴 찾기를 이번 틱에 돌까 → null 예전 길(한 시간에 한 번) · false 안 돎 · { all } 밤 한 번 · { ids } 새로 진행이 된 사건만
function tsFirstPassPlan_() {
  if (!tsOn_('night')) return null;
  const props = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  const left = props.getProperty('TS_FP_LEFT'); if (left) { props.deleteProperty('TS_FP_LEFT'); return { ids: left.split(',') }; } // 앞 틱에서 시간이 모자라 남은 사건
  const h = Number(Utilities.formatDate(new Date(), 'Asia/Seoul', 'H')), d = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd');
  if (h < 7 && props.getProperty('TS_FP_NIGHT') !== d) { props.setProperty('TS_FP_NIGHT', d); return { all: true }; }
  if (!cache.get('ts_work')) return false;
  const act = tsCases_().filter(function (c) { return String(c.상태 || '') === '진행' && String(c.폴더ID || '').trim(); }).map(function (c) { return String(c.id); });
  if (!act.length) return false;
  cache.remove('ts_work');
  const s = act.map(function (id) { return id.slice(-8); }), old = props.getProperty('TS_FP_IDS'), oldL = String(old || '').split(',');
  if (old === s.join(',')) return false;
  props.setProperty('TS_FP_IDS', s.join(',').slice(0, 8900));
  if (old == null) return false; // 처음 — 지금 진행 사건은 밤 한 번이 본다
  const ids = act.filter(function (id) { return oldL.indexOf(id.slice(-8)) === -1; });
  return ids.length ? { ids: ids } : false;
}
function tsFirstPassLeft_(ids) { try { PropertiesService.getScriptProperties().setProperty('TS_FP_LEFT', ids.join(',').slice(0, 8900)); } catch (e) {} }
// ── 돌아가며 보기에서야 드러난 서류 세기 ── GAS·넥스가 쓴 것, 없어짐, 10분 안에 바뀐 것(곧 줄에서 나올 것)은 빼고
function tsLate_(c, changes) {
  try {
    const now = Date.now(), n = (changes || []).filter(function (x) { return x.kind !== '없어짐' && !x.by && !(now - Number(x.m || 0) < 600000); }).length; if (!n) return;
    const p = PropertiesService.getScriptProperties(), d = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd');
    let o = {}; try { o = JSON.parse(p.getProperty(TS_LATE_PROP_) || '{}') || {}; } catch (e) { o = {}; }
    const x = o[d] || (o[d] = { n: 0, c: [] }); x.n += n; const nm = String(c.사건명 || c.id).slice(0, 20); if (x.c.indexOf(nm) === -1 && x.c.length < 5) x.c.push(nm);
    Object.keys(o).sort().slice(0, -8).forEach(function (k) { delete o[k]; });
    p.setProperty(TS_LATE_PROP_, JSON.stringify(o));
  } catch (e) {}
}
function ts_briefLine_() { // 어제 0시부터 지금까지 — 0이면 줄 없음
  let o = {}; try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty(TS_LATE_PROP_) || '{}') || {}; } catch (e) { return ''; }
  let n = 0; const cs = []; [0, 1].forEach(function (b) { const x = o[Utilities.formatDate(new Date(Date.now() - b * 86400000), 'Asia/Seoul', 'yyyyMMdd')]; if (x) { n += x.n; x.c.forEach(function (y) { if (cs.indexOf(y) === -1) cs.push(y); }); } });
  return n ? '바로 못 알아채고 돌아가며 보기에서 잡은 서류 ' + n + '건(' + cs.join(', ') + ')' : '';
}
// ── ㉢ 평일 하루 300분을 넘으면 밤 11시~아침 7시 서류 확인을 3분에 한 번 ──
function tsSlowSkip_() {
  try {
    if (!tsOn_('slow')) return false;
    const now = new Date(), h = Number(Utilities.formatDate(now, 'Asia/Seoul', 'H')); if (h >= 7 && h < 23) return false;
    const p = PropertiesService.getScriptProperties(); if (h < 7) tsSlowJudge_(p, now);
    return p.getProperty('TS_SLOW') === '1' && Math.floor(now.getTime() / 60000) % 3 !== 0;
  } catch (e) { return false; }
}
function tsSlowJudge_(p, now) { // 하루 한 번, 어제가 평일이고 이 고침이 온종일 돈 날일 때만
  const f = function (d, s) { return Utilities.formatDate(d, 'Asia/Seoul', s); }, today = f(now, 'yyyyMMdd');
  const born = p.getProperty('TS_BORN'); if (!born) { p.setProperty('TS_BORN', today); return; }
  if (p.getProperty('TS_SLOW') === '1' || p.getProperty('TS_SLOW_DAY') === today) return;
  p.setProperty('TS_SLOW_DAY', today);
  const y = new Date(now.getTime() - 86400000), ymd = f(y, 'yyyyMMdd'), dow = Number(f(y, 'u')); if (dow > 5 || ymd <= born) return;
  const o = uwReadDay_(p.getProperties(), 'UW_RT_', ymd); let ms = 0; Object.keys(o).forEach(function (k) { ms += Number((o[k] || [])[1]) || 0; });
  if (ms > 300 * 60000) { p.setProperty('TS_SLOW', '1'); try { console.log('[1분 예약] 어제 ' + Math.round(ms / 60000) + '분 — 밤 서류 확인을 3분에 한 번으로'); } catch (e) {} }
}
