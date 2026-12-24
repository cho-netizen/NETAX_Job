// =========================================================
// [2026-12-24 GAS 도구 고쳐 쓰기] 서류 규칙표 — 서류 제목 낱말·제목 아님 낱말·서류 종류 낱말을 세무사님·넥스가 배포 없이 고친다.
//  자료: 드라이브 「0 NETAX/업무관리자/_서류규칙표.json」 {v, items:[{id, kind, word, to, scope, caseName, by, at, off}], prev:[지난 판 20]}
//   kind: title(이 글로 시작하는 줄은 새 서류 제목) · notTitle(이 글이 든 줄은 제목 아님) · doctype(파일 이름·첫머리에 이 글이 있으면 종류 = to)
//   scope: 'all'(모든 사건) · 사건ID(이 사건만). 표가 깨져 있으면 코드에 든 원래 규칙으로만 돈다(문제 글을 화면에 보임)
//  세액 산식·세율은 여기에 없다. 은행·지점 등 금융거래 낱말도 여기 것이 아니다(금융거래 창 쪽)
// =========================================================
var DOCRULES_FILE_ = '_서류규칙표.json', DOCRULES_KEEP_ = '_서류규칙표_보관.json', /* 저장할 때마다 같은 글을 둔다 — 표가 깨지면 「직전 판으로」가 여기서 되살린다 */ DOCRULES_MEMO_ = null;
var DOCRULES_KIND_ = { title: '서류 제목 낱말', notTitle: '제목 아님 낱말', doctype: '서류 종류 낱말' };
function docRulesFile_(create) {
  const it = getNetaxRootFolder_().getFoldersByName('업무관리자'); if (!it.hasNext()) return null;
  const dir = it.next(), fs = dir.getFilesByName(DOCRULES_FILE_); if (fs.hasNext()) return fs.next();
  return create ? dir.createFile(DOCRULES_FILE_, JSON.stringify({ v: 1, items: [], prev: [] }), 'application/json') : null;
}
function docRulesKeep_(txt) { // txt가 없으면 보관한 글을 읽는다
  const it = getNetaxRootFolder_().getFoldersByName('업무관리자'); if (!it.hasNext()) return '';
  const dir = it.next(), fs = dir.getFilesByName(DOCRULES_KEEP_), f = fs.hasNext() ? fs.next() : null;
  if (txt === undefined) return f ? f.getBlob().getDataAsString('UTF-8') : '';
  if (f) f.setContent(txt); else dir.createFile(DOCRULES_KEEP_, txt, 'application/json');
  return txt;
}
function docRulesParse_(txt) {
  const o = JSON.parse(String(txt || '{}'));
  if (!o || !Array.isArray(o.items)) throw new Error('모양이 다름');
  o.items = o.items.filter(function (x) { return x && DOCRULES_KIND_[x.kind] && String(x.word || '').replace(/\s/g, '').length >= 2 && (x.kind !== 'doctype' || String(x.to || '').trim()); });
  return o;
}
function docRulesLoad_(fresh) {
  if (DOCRULES_MEMO_ && !fresh) return DOCRULES_MEMO_;
  const cache = CacheService.getScriptCache(); let txt = fresh ? null : cache.get('docrules_v1'), out = null;
  try {
    if (txt === null) { const f = docRulesFile_(false); txt = f ? f.getBlob().getDataAsString('UTF-8') : '{"items":[]}'; if (txt.length < 90000) cache.put('docrules_v1', txt, 600); }
    out = docRulesParse_(txt);
  } catch (e) { out = { items: [], prev: [], broken: '규칙표를 읽지 못해 원래 규칙으로 돕니다: ' + String(e && e.message || e).slice(0, 80) }; }
  DOCRULES_MEMO_ = out; return out;
}
function docRulesFor_(caseId) {
  const r = { title: [], notTitle: [], doctype: [] };
  try { docRulesLoad_().items.forEach(function (x) { if (x.off || (x.scope !== 'all' && String(x.scope) !== String(caseId || ''))) return; r[x.kind].push(x.kind === 'doctype' ? { word: x.word, to: x.to, scope: x.scope } : x.word); }); } catch (e) {}
  r.doctype.sort(function (a, b) { return (a.scope === 'all' ? 1 : 0) - (b.scope === 'all' ? 1 : 0); }); // 이 사건만이 먼저
  return r;
}
// 종류 맞춤 — 순수 함수. {kind, word, from}|null
function docRulesGuess_(rules, name, head) {
  const nm = String(name || '').replace(/\s+/g, ''), hd = String(head || '').replace(/\s+/g, '').slice(0, 300), L = (rules && rules.doctype) || [];
  for (let i = 0; i < L.length; i++) { const w = String(L[i].word).replace(/\s+/g, ''); if (nm.indexOf(w) >= 0) return { kind: L[i].to, word: L[i].word, from: '규칙표·파일 이름' }; if (hd.indexOf(w) >= 0) return { kind: L[i].to, word: L[i].word, from: '규칙표·첫머리 글자' }; }
  return null;
}
function docRulesClean_(b, c) {
  const kind = String(b.kind || ''), word = String(b.word || '').replace(/\s+/g, ' ').trim().slice(0, 40), to = String(b.to || '').trim().slice(0, 40);
  if (!DOCRULES_KIND_[kind]) return { error: '갈래는 title·notTitle·doctype 중 하나' };
  if (word.replace(/\s/g, '').length < 2) return { error: '낱말은 두 글자 이상' };
  if (/\d{6}\s*-?\s*[1-8]\d{6}/.test(word)) return { error: '주민등록번호는 규칙에 넣지 않습니다' };
  if (kind === 'doctype' && !to) return { error: '어떤 종류로 볼지 적어 주세요' };
  return { kind: kind, word: word, to: kind === 'doctype' ? to : '', scope: b.scope === 'all' ? 'all' : String(c.id), caseName: b.scope === 'all' ? '' : String(c.사건명 || c.고객명 || '').slice(0, 60) };
}
// 적용 전 — 이 사건에서 무엇이 바뀌는지. 종류 낱말은 장부 서류 줄, 제목 낱말은 나눈 묶음의 쪽 첫머리로
function docRulesPreview_(c, r) {
  const hit = [], w = r.word.replace(/\s+/g, '');
  if (r.kind === 'doctype') {
    const rows = (ledgerLoad_(c.id) || {}).rows || {};
    Object.keys(rows).forEach(function (p) { if (!/^doc:.*\.role$/.test(p)) return; const x = rows[p] || {}, s = x.src || {}, all = (p + ' ' + (s.file || '') + ' ' + (s.quote || '')).replace(/\s+/g, ''); if (all.indexOf(w) < 0) return; const human = s.by && !/^GAS/.test(String(s.by)); hit.push({ file: p.slice(4, -5), from: String(x.v || ''), to: human ? String(x.v || '') : r.to, keep: !!human }); });
  } else {
    const bs = (caseProcLoad_(c.id) || {}).bundleSplits || {};
    Object.keys(bs).forEach(function (o) { (bs[o].heads || []).forEach(function (h, i) { if (String(h).replace(/\s+/g, '').indexOf(w) >= 0) hit.push({ file: bs[o].name, page: i + 1, to: r.kind === 'title' ? '새 서류 시작' : '제목으로 안 봄' }); }); });
  }
  return { n: hit.filter(function (x) { return !x.keep; }).length, kept: hit.filter(function (x) { return x.keep; }).length, hits: hit.slice(0, 30) };
}
// 입구 — body.do: list · preview · save · off(지우기) · back(직전 판으로). 넥스도 같은 입구
function docRulesStep_(c, body) {
  const d = String(body.do || 'list'), who = String(body.by || '') === '넥스' ? '넥스' : '세무사님';
  if (d === 'list') { const o = docRulesLoad_(true); return { ok: true, items: o.items.filter(function (x) { return !x.off; }), broken: o.broken || '', canBack: !!(o.prev && o.prev.length), kinds: DOCRULES_KIND_, roles: typeof LEDGER_DOC_ROLES_ !== 'undefined' ? LEDGER_DOC_ROLES_ : [] }; }
  if (d === 'preview') { const r = docRulesClean_(body, c); return r.error ? r : Object.assign({ ok: true, rule: r }, docRulesPreview_(c, r)); }
  const lk = LockService.getScriptLock(); if (!lk.tryLock(10000)) return { error: '다른 저장이 끝나지 않음 — 잠시 뒤 다시' };
  try {
    const f = docRulesFile_(true); if (!f) return { error: '업무관리자 폴더를 찾지 못함' };
    let o, fixed = ''; try { o = docRulesParse_(f.getBlob().getDataAsString('UTF-8')); } catch (e) { if (d !== 'back') return { error: '규칙표 파일이 깨져 있어 고치지 않았습니다 — 「직전 판으로」를 누르시거나 업무관리자/' + DOCRULES_FILE_ + '를 확인해 주세요' }; try { fixed = docRulesKeep_(); o = docRulesParse_(fixed || '깨짐'); } catch (e2) { return { error: '깨진 표를 되살릴 저장본이 없습니다 — 업무관리자/' + DOCRULES_FILE_ + '를 확인해 주세요' }; } }
    if (fixed) { f.setContent(fixed); CacheService.getScriptCache().remove('docrules_v1'); DOCRULES_MEMO_ = null; return { ok: true, what: '깨진 표를 마지막 저장본으로 되살림', items: o.items, 안내: '마지막으로 저장한 규칙표로 되살렸습니다.' }; }
    const before = JSON.parse(JSON.stringify(o.items)); let what = '', prevw = null;
    if (d === 'save') {
      const r = docRulesClean_(body, c); if (r.error) return r;
      const same = o.items.filter(function (x) { return !x.off && x.kind === r.kind && x.scope === r.scope && x.word.replace(/\s/g, '') === r.word.replace(/\s/g, ''); })[0];
      if (same && same.by === '세무사님' && who === '넥스' && same.to !== r.to) return { error: '세무사님이 정하신 규칙이라 넥스가 바꾸지 않습니다', rule: same };
      prevw = docRulesPreview_(c, r);
      if (same) { same.to = r.to; same.by = who; same.at = new Date().toISOString(); } else o.items.push(Object.assign(r, { id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), by: who, at: new Date().toISOString() }));
      what = DOCRULES_KIND_[r.kind] + ' 「' + r.word + '」' + (r.to ? ' → ' + r.to : '');
    } else if (d === 'off') {
      const x = o.items.filter(function (y) { return y.id === String(body.id || ''); })[0]; if (!x) return { error: '그 규칙이 없음' };
      if (x.by === '세무사님' && who === '넥스') return { error: '세무사님이 정하신 규칙이라 넥스가 지우지 않습니다' };
      o.items = o.items.filter(function (y) { return y !== x; }); what = '지움 「' + x.word + '」';
    } else if (d === 'back') {
      if (who === '넥스') return { error: '직전 판으로 되돌리기는 세무사님만' };
      if (!o.prev || !o.prev.length) return { error: '되돌릴 직전 판이 없음' };
      o.items = o.prev.shift().items; what = '직전 판으로';
    } else return { error: 'do는 list·preview·save·off·back' };
    if (d !== 'back') o.prev = [{ at: new Date().toISOString(), what: what, items: before }].concat(o.prev || []).slice(0, 20);
    o.v = 1; const txt = JSON.stringify(o); docRulesParse_(txt); f.setContent(txt); try { docRulesKeep_(txt); } catch (e) {}
    CacheService.getScriptCache().remove('docrules_v1'); DOCRULES_MEMO_ = null;
    try { caseProcLog_(c.id, { by: who, what: '서류 규칙표', detail: what }); } catch (e) {}
    return { ok: true, what: what, n: prevw ? prevw.n : undefined, hits: prevw ? prevw.hits : undefined, items: o.items, 안내: '다음 서류 읽기부터 이 규칙으로 봅니다. 세무사님·넥스가 이미 정한 종류는 그대로 둡니다.' };
  } finally { lk.releaseLock(); }
}
