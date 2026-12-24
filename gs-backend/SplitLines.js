// =========================================================
// [2026-12-24 GAS 도구 고쳐 쓰기] 묶음 PDF 분리선 — 원본을 띄워 지금 나뉜 선을 보고 더하기·지우기·옮기기 → 원본에서 다시 나눔.
//  세무사님: 「원시파일을 띄우고 현재 나누어진 분리선을 보여주는 거지. 맞으면 통과 아니면 내가 분리선을 추가,삭제,이동시키면 그대로 다시 분리작업이 되도록」
//  쪽 떼기는 화면(PDFLib)이 하고 여기는 기록: sv.bundleSplits[원본ID] = {at, name, n, heads, parts:[{id,name,pages,size}], skip:[{pages,label}], auto, ok, okAt, okBy, edited, prev}
//  ㉠ 저절로 나눈 것은 확인(ok) 전까지 사건처리가 원본을 읽는다(caseProcScanPairs_ → slNeeds_) ㉡ 처음엔 모두 확인받음
//  새 조각이 모두 올라간 뒤에만 옛 조각을 휴지통으로 — 도중에 끊기면 옛 조각이 남는다. 쪽 구성이 같은 조각은 건드리지 않는다. 원본은 늘 남는다
// =========================================================
function slKey_(pages) { return [].concat(pages || []).map(Number).join(','); }
// 저절로 나눈 묶음인가(예전 기록엔 표시가 없어 「저절로 정리」 기록으로 안다)
function slAuto_(sv, orig) { const r = (sv.bundleSplits || {})[orig]; if (!r) return false; if (r.auto !== undefined) return !!r.auto; return (sv.autoTidy || []).some(function (x) { return x && x.kind === 'split' && x.orig === orig && !x.undone; }); }
function slNeeds_(sv, orig) { const r = (sv.bundleSplits || {})[orig]; return !!(r && !r.ok && slAuto_(sv, orig)); }
// 쪽 덮임 검사 — 1..n이 정확히 한 번씩(나눈 서류 또는 떼지 않음). 순수 함수, 문제면 글
function slCheck_(n, parts, skip) {
  const seen = {}, bad = []; let total = 0;
  parts.concat(skip || []).forEach(function (p) { const ps = [].concat(p.pages || []).map(Number); if (!ps.length) bad.push('쪽이 없는 서류'); ps.forEach(function (k) { total++; if (!(k >= 1 && k <= n) || k % 1) bad.push(k + '쪽은 원본에 없음'); else if (seen[k]) bad.push(k + '쪽이 두 번'); seen[k] = 1; }); });
  for (let k = 1; k <= n; k++) if (!seen[k]) bad.push(k + '쪽이 빠짐');
  return bad.length ? bad.slice(0, 5).join(' · ') : '';
}
// 조각에 손댄 흔적 — 내용을 고쳤거나 설명·댓글을 적어 두셨으면 휴지통으로 보내지 않는다
function slTouched_(p) {
  let f; try { f = DriveApp.getFileById(p.id); if (f.isTrashed()) return { gone: true }; } catch (e) { return { gone: true }; }
  const d = String(f.getDescription() || '').trim();
  if (d && !/에서 나눔\(원본 묶음은 그대로\)/.test(d) && !/^원래 이름:/.test(d)) return { name: f.getName(), why: '설명 칸에 적어 두신 글' };
  if (p.size && f.getSize() !== p.size) return { name: f.getName(), why: '내용을 고치심' };
  try { const r = Drive.Revisions.list(p.id, { fields: 'revisions(id)', pageSize: 5 }); if (((r && r.revisions) || []).length > 1 && !p.size) return { name: f.getName(), why: '내용을 고치심' }; } catch (e) {}
  try { const m = Drive.Comments.list(p.id, { fields: 'comments(id)', pageSize: 1 }); if (((m && m.comments) || []).length) return { name: f.getName(), why: '댓글이 있음' }; } catch (e) {}
  return { name: f.getName() };
}
// 조각을 둘 폴더 — 처음 나눈 자리 → 남은 조각이 있는 폴더 → 원본 폴더(「_나누기전」이면 그 위)
function slFolder_(sv, orig) {
  const r = (sv.bundleSplits || {})[orig], log = (sv.autoTidy || []).filter(function (x) { return x && x.kind === 'split' && x.orig === orig && x.from; }).slice(-1)[0];
  if (log) return log.from;
  if (r) for (let i = 0; i < r.parts.length; i++) { try { const f = DriveApp.getFileById(r.parts[i].id); if (!f.isTrashed()) return f.getParents().next().getId(); } catch (e) {} }
  const p = DriveApp.getFileById(orig).getParents().next();
  return p.getName() === AT_SPLIT_ORIG_DIR_ ? p.getParents().next().getId() : p.getId();
}
// 보기 — 지금 선·조각. 기록이 없으면 옆에 있는 PDF를 함께(어느 조각인지 정하시기 전엔 아무것도 안 치움)
function slView_(c, body) {
  const orig = String(body.fileId || body.orig || ''); if (!orig) return { error: 'fileId 필요' };
  const sv = caseProcLoad_(c.id) || {}, r = (sv.bundleSplits || {})[orig], q = (sv.splitWant || {})[orig], lw = (sv.splitWantDone || {})[orig];
  let f; try { f = DriveApp.getFileById(orig); if (f.isTrashed()) return { error: '원본 묶음이 휴지통에 있음' }; } catch (e) { return { error: '원본 묶음을 찾지 못함' }; }
  const out = { ok: true, orig: orig, name: f.getName(), size: f.getSize(), folderId: slFolder_(sv, orig), at: r ? r.at : '', n: r ? r.n || 0 : 0, state: r ? (r.ok ? '확인함' : slAuto_(sv, orig) ? '확인 전' : '직접 나누심') : (sv.scanSplits || {})[orig] ? '나눈 기록만' : '안 나눔', okBy: r ? r.okBy || '' : '', canBack: !!(r && (r.prev || (r.nearGone || []).length)), skip: r ? r.skip || [] : [], parts: [], near: [], want: q ? { by: q.by, at: q.at, sections: q.parts } : null, lastWant: lw || null };
  if (r) out.parts = r.parts.map(function (p) { const t = slTouched_(p); return { id: p.id, name: t.name || p.name, pages: p.pages, there: !t.gone, touched: t.why || '' }; });
  else {
    const rec = (sv.scanSplits || {})[orig];
    if (rec) out.near = rec.map(function (id) { try { const x = DriveApp.getFileById(id); return x.isTrashed() ? null : { id: id, name: x.getName() }; } catch (e) { return null; } }).filter(Boolean);
    else if (f.getParents().next().getName() === AT_SPLIT_ORIG_DIR_) { const it = DriveApp.getFolderById(out.folderId).getFilesByType('application/pdf'); while (it.hasNext() && out.near.length < 40) { const x = it.next(); out.near.push({ id: x.getId(), name: x.getName() }); } }
  }
  return out;
}
// 목록 — 확인할 묶음. deep이면 「_나누기전」에 원본은 있는데 나눈 기록이 없는 것까지(폴더를 훑음 — 표를 여실 때만)
function slList_(c, body, sv0) {
  const sv = sv0 || caseProcLoad_(c.id) || {}, bs = sv.bundleSplits || {}, want = sv.splitWant || {}, items = [];
  Object.keys(bs).forEach(function (o) { const r = bs[o], a = slAuto_(sv, o); items.push({ orig: o, name: r.name || '', docs: r.parts.length, at: r.at, state: r.ok ? '확인함' : a ? '확인 전' : '직접 나누심', need: !r.ok && a, clean: !!r.ok && !r.edited, want: !!want[o] }); });
  (sv.autoTidy || []).forEach(function (x) { if (x && x.kind === 'split-unsure' && !x.unsureDone && !x.undone && !bs[x.orig] && !items.some(function (y) { return y.orig === x.orig; })) items.push({ orig: x.orig, name: x.name || '', docs: 0, at: x.at, state: '나눌지 모름', need: true, why: (x.why || []).join(' · ') }); });
  if (body && body.deep) { try { caseProcFiles_(c, { raw: true }).forEach(function (f) { if (/pdf/.test(String(f.mimeType || '')) && String(f.dir || '').indexOf(AT_SPLIT_ORIG_DIR_) >= 0 && !bs[f.id] && !(sv.slSeen || {})[f.id]) items.push({ orig: f.id, name: f.name, docs: ((sv.scanSplits || {})[f.id] || []).length, at: '', state: '나눈 기록 없음', need: true }); }); } catch (e) {} }
  const auto = items.filter(function (x) { return x.state === '확인함'; });
  items.sort(function (a, b) { return (b.need ? 1 : 0) - (a.need ? 1 : 0) || String(b.at).localeCompare(String(a.at)); });
  return { ok: true, items: items.slice(0, 80), need: items.filter(function (x) { return x.need; }).length, checked: auto.length, clean: auto.filter(function (x) { return x.clean; }).length };
}
// 다시 나눈 결과 기록 — body: {orig, n, baseAt, heads, parts:[{id,name,pages,keep}], skip:[{pages,label}], by, pass}. 새 조각은 화면이 이미 올려 둠
function slRedo_(c, body) {
  const orig = String(body.orig || ''), n = Number(body.n) || 0, nex = String(body.by || '') === '넥스', parts = [].concat(body.parts || []).filter(function (x) { return x && x.id; }).map(function (x) { return { id: String(x.id), name: String(x.name || ''), pages: [].concat(x.pages || []).map(Number) }; }), skip = [].concat(body.skip || []).map(function (x) { return { pages: [].concat(x.pages || []).map(Number), label: String(x.label || '').slice(0, 60) }; });
  if (!orig || !n || !parts.length) return { error: 'orig·n·parts 필요' };
  const bad = slCheck_(n, parts, skip); if (bad) return { error: '쪽이 맞지 않아 바꾸지 않았습니다 — ' + bad };
  const sv = caseProcLoad_(c.id) || {}, old = (sv.bundleSplits || {})[orig] || null;
  if (old && String(body.baseAt || '') !== String(old.at || '')) return { error: '그사이 다른 창에서 이 묶음을 고쳤습니다 — 다시 열어 주세요', stale: true };
  if (nex && old && old.okBy === '세무사님' && !body.told) return { error: '세무사님이 확인하신 묶음이라 넥스가 다시 나누지 않습니다' };
  let miss = ''; parts.forEach(function (p) { try { const f = DriveApp.getFileById(p.id); if (f.isTrashed()) throw 0; if (p.name && f.getName() !== p.name) f.setName(p.name); else p.name = f.getName(); p.size = f.getSize(); } catch (e) { miss = p.name || p.id; } });
  if (miss) return { error: '새 조각 「' + miss + '」이 저장되지 않아 바꾸지 않았습니다(옛 조각 그대로)' };
  const have = {}; parts.forEach(function (p) { have[p.id] = 1; });
  const at = new Date().toISOString(), trashed = [], left = [];
  let oname = old ? old.name : ''; try { oname = DriveApp.getFileById(orig).getName(); } catch (e) {}
  parts.forEach(function (p) { if (old && old.parts.some(function (q) { return q.id === p.id; })) return; try { DriveApp.getFileById(p.id).setDescription('묶음 「' + oname + '」 ' + tcPagesLabel_(p.pages) + '에서 나눔(원본 묶음은 그대로) — job 사건처리'); } catch (e) {} });
  if (!old) { const r0 = atSplitDone_(c, { orig: orig, parts: parts }); if (r0 && r0.error) return r0; }
  // 직전 모양(되돌리기) — 옛 조각 목록 그대로. 처음 나눈 것이면 없음
  caseProcPatch_(c.id, function (s) {
    s.scanSplits = s.scanSplits || {}; s.bundleSplits = s.bundleSplits || {};
    const auto = old ? slAuto_(s, orig) : nex;
    s.scanSplits[orig] = parts.map(function (p) { return p.id; });
    s.bundleSplits[orig] = { at: at, name: oname, n: n, heads: [].concat(body.heads || (old && old.heads) || []).map(function (h) { return String(h || '').slice(0, 60); }).slice(0, 200), parts: parts, skip: skip, auto: auto, edited: old ? true : undefined, ok: nex ? undefined : true, okAt: nex ? undefined : at, okBy: nex ? undefined : '세무사님', by: nex ? '넥스' : '세무사님',
      prev: old ? { at: old.at, n: old.n || n, parts: old.parts, skip: old.skip || [], ok: old.ok, okBy: old.okBy, by: old.by } : undefined };
    (s.autoTidy || []).forEach(function (x) { if (x && x.orig === orig && x.kind === 'split-unsure') x.unsureDone = 'lines'; if (x && x.orig === orig && x.kind === 'split' && !x.undone) x.parts = parts.map(function (p) { return { id: p.id, name: p.name, pages: p.pages }; }); });
    if (s.autoSplitNo) delete s.autoSplitNo[orig]; if (s.autoSplitQ) delete s.autoSplitQ[orig];
    if (s.splitWant && s.splitWant[orig]) { (s.splitWantDone = s.splitWantDone || {})[orig] = { at: at, ok: true, docs: parts.length, note: '넥스가 정한 선대로 다시 나눔' }; delete s.splitWant[orig]; }
  });
  // 기록이 바뀐 뒤에 옛 조각을 치운다 — 손댄 흔적이 있으면 두고 알림
  if (old) old.parts.forEach(function (p) { if (have[p.id]) return; const t = slTouched_(p); if (t.gone) return; if (t.why) { left.push({ id: p.id, name: t.name, why: t.why }); return; } try { DriveApp.getFileById(p.id).setTrashed(true); trashed.push(t.name || p.name); } catch (e) { left.push({ id: p.id, name: p.name, why: '휴지통으로 보내지 못함' }); } });
  // 나눈 기록이 없던 묶음 — 세무사님이 고르신 옛 조각만(넥스는 못 고름)
  const nearGone = [];
  if (!old && !nex) [].concat(body.near || []).map(String).forEach(function (id) { if (!id || id === orig || have[id]) return; const t = slTouched_({ id: id }); if (t.gone) return; if (t.why) { left.push({ id: id, name: t.name, why: t.why }); return; } try { DriveApp.getFileById(id).setTrashed(true); nearGone.push(id); trashed.push(t.name); } catch (e) { left.push({ id: id, name: t.name, why: '휴지통으로 보내지 못함' }); } });
  if (left.length || nearGone.length) caseProcPatch_(c.id, function (s) { if (s.bundleSplits[orig]) { if (left.length) s.bundleSplits[orig].left = left; if (nearGone.length) s.bundleSplits[orig].nearGone = nearGone; } });
  try { caseProcLog_(c.id, { by: nex ? '넥스' : '세무사님', what: '묶음 PDF 분리선', detail: '「' + oname + '」 서류 ' + parts.length + '개로' + (old ? ' 다시' : '') + ' 나눔' + (left.length ? ' · 손댄 옛 조각 ' + left.length + '개는 그대로 둠' : '') }); } catch (e) {}
  return { ok: true, at: at, docs: parts.length, trashed: trashed, left: left, needPass: nex };
}
// 맞음(통과) — 세무사님만
function slPass_(c, body) {
  const orig = String(body.orig || ''); if (String(body.by || '') === '넥스') return { error: '분리선 확인은 세무사님만 하십니다 — 넥스는 선을 고쳐 두고 확인을 부탁드린다' };
  let hit = false; const at = new Date().toISOString();
  caseProcPatch_(c.id, function (s) { const r = (s.bundleSplits || {})[orig]; if (!r) return; if (body.baseAt && String(body.baseAt) !== String(r.at)) return; hit = true; r.ok = true; r.okAt = at; r.okBy = '세무사님'; if (r.auto === undefined) r.auto = slAuto_(s, orig); if (body.heads) r.heads = [].concat(body.heads).map(function (h) { return String(h || '').slice(0, 60); }).slice(0, 200); if (body.n) r.n = Number(body.n); });
  return hit ? { ok: true, at: at } : { error: '그사이 다른 창에서 고쳤거나 나눈 기록이 없음 — 다시 열어 주세요', stale: true };
}
// 직전 모양으로 — 휴지통에 간 옛 조각을 꺼내고 지금 조각 가운데 옛것에 없는 것을 휴지통으로. 다시 누르면 고친 모양으로 돌아온다
function slBack_(c, body) {
  const orig = String(body.orig || ''), sv = caseProcLoad_(c.id) || {}, r = (sv.bundleSplits || {})[orig];
  if (r && !r.prev && (r.nearGone || []).length) { // 기록이 없던 묶음 — 고르신 옛 조각을 꺼내고 새 조각은 휴지통으로, 기록도 처음처럼
    const no = r.nearGone.filter(function (id) { try { DriveApp.getFileById(id).setTrashed(false); return false; } catch (e) { return true; } });
    if (no.length) return { error: '옛 조각 ' + no.length + '개를 휴지통에서 꺼내지 못해 되돌리지 않았습니다' };
    const kept = []; r.parts.forEach(function (p) { const t = slTouched_(p); if (t.gone) return; if (t.why) { kept.push({ id: p.id, name: t.name, why: t.why }); return; } try { DriveApp.getFileById(p.id).setTrashed(true); } catch (e) {} });
    caseProcPatch_(c.id, function (s) { delete s.bundleSplits[orig]; if (s.scanSplits) delete s.scanSplits[orig]; });
    return { ok: true, docs: r.nearGone.length, left: kept };
  }
  if (!r || !r.prev) return { error: '되돌릴 직전 모양이 없음' };
  const pv = r.prev, bad = []; pv.parts.forEach(function (p) { try { const f = DriveApp.getFileById(p.id); if (f.isTrashed()) f.setTrashed(false); if (p.name && f.getName() !== p.name) f.setName(p.name); } catch (e) { bad.push(p.name); } });
  if (bad.length) return { error: '옛 조각 「' + bad[0] + '」을 휴지통에서 꺼내지 못해 되돌리지 않았습니다' };
  const have = {}; pv.parts.forEach(function (p) { have[p.id] = 1; }); const left = [];
  caseProcPatch_(c.id, function (s) { const x = s.bundleSplits[orig]; s.scanSplits[orig] = pv.parts.map(function (p) { return p.id; }); s.bundleSplits[orig] = Object.assign({}, x, { at: new Date().toISOString(), parts: pv.parts, skip: pv.skip || [], ok: pv.ok, okBy: pv.okBy, by: pv.by, left: undefined, prev: { at: x.at, n: x.n, parts: x.parts, skip: x.skip, ok: x.ok, okBy: x.okBy, by: x.by } }); (s.autoTidy || []).forEach(function (y) { if (y && y.orig === orig && y.kind === 'split' && !y.undone) y.parts = pv.parts.map(function (p) { return { id: p.id, name: p.name, pages: p.pages }; }); }); });
  r.parts.forEach(function (p) { if (have[p.id]) return; const t = slTouched_(p); if (t.gone) return; if (t.why) { left.push({ id: p.id, name: t.name, why: t.why }); return; } try { DriveApp.getFileById(p.id).setTrashed(true); } catch (e) {} });
  return { ok: true, docs: pv.parts.length, left: left };
}
// 다시 나누다 멈춤 — 방금 화면이 올린 조각만 휴지통으로(다른 파일은 거절: 10분 안에 만든 것·기록에 없는 것)
function slDrop_(c, body) {
  const sv = caseProcLoad_(c.id) || {}, used = {}, orig = String(body.orig || ''); Object.keys(sv.bundleSplits || {}).forEach(function (o) { used[o] = 1; sv.bundleSplits[o].parts.forEach(function (p) { used[p.id] = 1; }); });
  let dir = ''; try { dir = slFolder_(sv, orig); } catch (e) { return { error: '원본을 찾지 못함' }; }
  let n = 0; [].concat(body.ids || []).map(String).slice(0, 60).forEach(function (id) { if (!id || id === orig || used[id]) return; try { const f = DriveApp.getFileById(id); if (Date.now() - f.getDateCreated().getTime() > 600000 || f.getParents().next().getId() !== dir) return; f.setTrashed(true); n++; } catch (e) {} });
  return { ok: true, dropped: n };
}
// 기록 없는 묶음을 그대로 두기로 — 목록에서만 뺌
function slSkip_(c, body) { const o = String(body.orig || ''); caseProcPatch_(c.id, function (s) { (s.slSeen = s.slSeen || {})[o] = new Date().toISOString(); (s.autoTidy || []).forEach(function (x) { if (x && x.orig === o && x.kind === 'split-unsure') x.unsureDone = 'keep'; }); }); return { ok: true }; }
// 넥스가 정한 선 — 줄에 세우면 넥스 창이 뒤에서 원본을 다시 나눈다(서버는 쪽을 떼지 못함). 확인은 세무사님
function slWant_(c, body) {
  const orig = String(body.orig || ''), sec = [].concat(body.sections || []).map(function (x) { return { pages: [].concat(x.pages || []).map(Number), name: String(x.name || '').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 90) }; }), skip = [].concat(body.skip || []).map(function (x) { return (typeof x === 'number' || typeof x === 'string') ? { pages: [Number(x)], label: '' } : { pages: [].concat(x.pages || []).map(Number), label: String(x.label || '') }; });
  const v = slView_(c, { orig: orig }); if (v.error) return v;
  if (v.okBy === '세무사님') return { error: '세무사님이 확인하신 묶음이라 넥스가 다시 나누지 않습니다 — 고칠 곳이 있으면 세무사님께 말씀드린다' };
  if (!sec.length || sec.some(function (x) { return !x.name; })) return { error: 'sections([{pages:[1,2], name:"서류 이름"}])가 비었거나 이름이 없음' };
  const n = v.n || Math.max.apply(null, [].concat.apply([], sec.concat(skip).map(function (x) { return x.pages; }))), bad = slCheck_(n, sec, skip); if (bad) return { error: '쪽이 맞지 않음 — ' + bad };
  caseProcPatch_(c.id, function (s) { (s.splitWant = s.splitWant || {})[orig] = { by: '넥스', at: new Date().toISOString(), n: n, name: v.name, parts: sec, skip: skip, why: String(body.why || '').slice(0, 200) }; if (s.splitWantDone) delete s.splitWantDone[orig]; });
  atScreenMark_(c.id);
  return { ok: true, queued: true, n: n, 안내: '넥스 창이 열려 있는 동안 뒤에서 원본을 이 선대로 다시 나눈다. 끝났는지는 do=split_view의 lastWant로 본다. 마지막 확인(통과)은 세무사님이 「묶음 PDF 분리선」 화면에서 하신다.' };
}
function slWantFail_(c, orig, why) { caseProcPatch_(c.id, function (s) { if (s.splitWant) delete s.splitWant[orig]; (s.splitWantDone = s.splitWantDone || {})[orig] = { at: new Date().toISOString(), ok: false, note: String(why || '다시 나누지 못함').slice(0, 160) }; }); }
