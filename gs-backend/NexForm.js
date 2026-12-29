// [2026-12-16] 넥스 서식 도구(office_form) — 관청 서식·의뢰인 서식(REPORT_SFORM_LABELS_ 전부)을 넥스가 원본 서식 그대로 채운다.
//  세무사님 원문(12-16, 12-16 실사건): 「넥스에게 증여세신고서와 연부연납신청서를 작성하라고 했더니 보고서형태로 작성을 하네? 왜 서식을 작성하지 못하나?」
//   → 「서식을 만들때 내가 장식용으로 만들었겠냐?」 → 「전수조사해서 고치고 커푸배하라. 그리고 이런 종류의 말도 안되는 문제의 재발방지대책을 강구하라」
//   / 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다고 대체 몇번을 말해야 알아듣냐?」
//  원인: 12-02 서식 142장을 화면 보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」 단추로만 내고 넥스 길을 안 만들었다 —
//   넥스는 양식이 있는 줄 몰라 「작성용 초안 — 공식 서식 아님」이라 적은 보고서 글을 지었다.
//  이 파일 = 그 단추와 같은 일: 같은 양식(드라이브 업무관리자/보고서템플릿의 서식 이름 .md, 없으면 저장소 판) → 같은 미리 채우기
//   (고객관리·세무대리인 정보 — EumSign.js eumAdmSignPrefill_, 화면 rwFillSform_과 같은 칸) → 넥스가 빈 칸·⚠ 칸만 채움 →
//   같은 저장 자리(사건 「보고서」 정식 이름 — reportSaveTarget_). 칸 이름·인쇄 문장은 원본 그대로여야 저장된다(GAS가 대조).
//  저장한 파일은 보고서 탭에서 원본 서식 모양(서식표)으로 보이고 인쇄·PDF·이음챗 서명 받기가 그대로 된다.
var NXF_TPL_URL_ = 'https://job.netax.kr/gs-backend/templates/' + encodeURIComponent('보고서') + '/';
var NXF_MARK_RE_ = /<!--\s*서식표\s*[:：]/;

function nxfForms_() { return (typeof REPORT_SFORM_LABELS_ !== 'undefined' ? REPORT_SFORM_LABELS_ : []).slice(); }
function nxfNorm_(s) { return String(s || '').replace(/[\s·ㆍ()（）_\-]/g, ''); }
// 서식 이름 찾기 — 정확히 같거나, 띄어쓰기·괄호를 빼고 같거나, 그 이름을 품은 것이 하나일 때만
function nxfResolve_(q) {
  var all = nxfForms_(), s = String(q || '').trim().replace(/\.md$/i, '');
  if (!s) return { error: '서식 이름이 없습니다 — do=list로 찾으세요.' };
  if (all.indexOf(s) >= 0) return { form: s };
  var n = nxfNorm_(s), eq = all.filter(function (f) { return nxfNorm_(f) === n; });
  if (eq.length === 1) return { form: eq[0] };
  // [2026-12-17] 국세 신고서 본체 부르는 말(「증여세신고서」·「증여세 과세표준신고 및 자진납부계산서」·「별지 제10호」 등)
  var tx = /^(증여세?|상속세?|양도소득세?|양도세?)(과세표준)?(신고서|신고|신고및자진납부계산서|신고및납부계산서)$/.exec(n.replace(/서식$/, ''));
  var bj = /별지제?(10|9|84)호(서식)?$/.exec(n);
  if (tx || bj) { var tk = tx ? tx[1].charAt(0) : { '10': '증', '9': '상', '84': '양' }[bj[1]]; var tf = { '증': '증여세과세표준신고서', '상': '상속세과세표준신고서', '양': '양도소득세과세표준신고서' }[tk]; if (all.indexOf(tf) >= 0) return { form: tf }; }
  var part = all.filter(function (f) { var fn = nxfNorm_(f); return fn.indexOf(n) >= 0 || n.indexOf(fn) >= 0; });
  if (part.length === 1) return { form: part[0] };
  // 앞 네 글자가 같은 서식이 하나뿐이면 그것(「연부연납신청서」 → 연부연납허가신청서)
  if (!part.length && n.length >= 4) { var pre = all.filter(function (f) { return nxfNorm_(f).indexOf(n.slice(0, 4)) === 0; }); if (pre.length === 1) return { form: pre[0] }; part = pre; }
  // [2026-12-17] 없으면 없다고 — 세무사님 원문 「md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」
  if (!part.length) return { none: true, error: NXF_NONE_(s) };
  return { error: '「' + s + '」 서식을 하나로 정하지 못했습니다 — 후보: ' + part.slice(0, 12).join(', ') + ' (이 가운데 하나로 do=get. 세무사님이 말씀하신 서식이 후보에 없으면 없다고 말씀드리고 멈춘다)' };
}
// 서식 목록에 없는 서식 — 「없다」고 말씀드리고 멈춘다. 보고서 글·PDF·비슷한 다른 서식으로 대신 만들지 않는다(12-17)
function NXF_NONE_(s) {
  return '「' + s + '」 md 서식은 넥스에 없습니다. 세무사님께 「' + s + ' md 서식이 아직 없습니다」라고 그대로 말씀드리고 이 서식 일은 멈춘다 — '
    + '보고서 글로 지어 쓰거나, 화면 PDF(print_pdf)로 대신하거나, 이름이 비슷한 다른 서식을 채우지 않는다(세무사님 원문 12-17 「md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」). '
    + '있는 서식 이름은 office_form do=list q로 본다.';
}
function nxfList_(q) {
  var all = nxfForms_(), w = String(q || '').trim();
  var hit = w ? all.filter(function (f) { return f.indexOf(w) >= 0 || nxfNorm_(f).indexOf(nxfNorm_(w)) >= 0; }) : all;
  return { 서식수: all.length, 찾은것: hit.length, 서식: hit.slice(0, 160), 안내: '서식 이름 그대로 do=get으로 양식을 받아 빈 칸만 채운 뒤 do=save로 저장한다.' };
}
// 양식 — 드라이브 보고서템플릿이 먼저(세무사님이 고치신 판), 없거나 서식표 표시가 없으면 저장소 판
function nxfTemplate_(form) {
  var md = '';
  try { var r = handleGetReportTemplate({ label: form }); if (r && r.found && r.content) md = String(r.content); } catch (e) { md = ''; }
  if (!NXF_MARK_RE_.test(md)) {
    md = '';
    try {
      var res = UrlFetchApp.fetch(NXF_TPL_URL_ + encodeURIComponent(form) + '.md', { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) md = res.getContentText('UTF-8');
    } catch (e) { md = ''; }
  }
  if (!NXF_MARK_RE_.test(md)) return { error: form + ' 양식을 찾지 못했습니다 — 드라이브 업무관리자/보고서템플릿에 ' + form + '.md가 있는지 확인이 필요합니다.' };
  return { md: md };
}
// 미리 채우기 — 화면 rwFillSform_과 같은 칸(고객관리·세무대리인 정보, 주민번호는 앞 6자리와 뒤 첫 자리까지)
// [2026-12-17] 칸 지도 자동채움(SformFill.js sfFill_) — 화면 「관청 서식 만들기」와 같은 한 함수. 못 받은 칸은 장부에 물어볼 것으로 청한다
function nxfPrefill_(md, c, ask) {
  if (typeof sfFill_ === 'function' && c && c.id) { try { return sfFill_(md, c, { ask: ask === true }).md; } catch (e) {} }
  return nxfPrefillOld_(md, c);
}
// 예전 채움(고객 칸 일곱) — 신고서 본체(NexTaxReturn.js)는 칸 지도가 mappers라 이것을 그대로 쓴다
function nxfPrefillOld_(md, c) {
  var out = String(md || ''), pf = null;
  try { pf = c && c.id ? eumAdmSignPrefill_({ caseId: c.id }) : null; } catch (e) { pf = null; }
  var cl = (pf && !pf.none && pf.success !== false) ? pf : {}, ag = (pf && pf.agent) || {};
  var map = { '고객 성명': cl.name || (c ? (c.고객명 || '') : ''), '고객 주소': cl.addr, '고객 연락처': cl.phone, '고객 생년월일': cl.birth, '고객 등록번호': cl.regNo, '세무사 전화': ag.phone, '세무사 생년월일': ag.birth };
  Object.keys(map).forEach(function (k) { if (map[k]) out = out.split('⚠[확인필요: ' + k + ']').join(String(map[k])); });
  return out;
}
// 서식의 뼈대 — 칸 이름(굵은 글)·제목 줄·서식표 표시. 저장할 글에 모두 같은 차례로 남아 있어야 한다(넥스는 값만 채운다)
function nxfSkeleton_(md) {
  var s = String(md || '').replace(/<!--[\s\S]*?-->/g, function (m) { return NXF_MARK_RE_.test(m) ? '⟦서식표⟧' : ''; });
  s = s.replace(/([0-9-])\*+/g, '$1#'); // 가린 번호(870811-1******)의 별표가 굵은 글 표시로 읽히지 않게
  var out = [];
  if (s.indexOf('⟦서식표⟧') >= 0) out.push('⟦서식표⟧');
  s.split(/\r?\n/).forEach(function (l) {
    var t = l.trim();
    if (/^#{1,6}\s/.test(t)) out.push(t.replace(/\s+/g, ' '));
    var re = /\*\*([^*]+)\*\*/g, m;
    while ((m = re.exec(l))) { var v = m[1].replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim(); if (v) out.push('**' + v + '**'); }
  });
  return out;
}
function nxfCheck_(tplMd, content) {
  var a = nxfSkeleton_(tplMd), b = nxfSkeleton_(content), j = 0, miss = [];
  for (var i = 0; i < a.length; i++) {
    var k = b.indexOf(a[i], j);
    if (k < 0) miss.push(a[i]); else j = k + 1;
  }
  return miss;
}
// 넥스에게 줄 때 숨은 작성 안내 주석을 떼고(글자 수 — 사건 도구 결과 한도), 저장할 때 원본 자리에 다시 붙인다
function nxfStripNotes_(md) {
  var notes = [];
  var out = String(md || '').replace(/<!--[\s\S]*?-->\n?/g, function (m) { if (NXF_MARK_RE_.test(m)) return m; notes.push(m.replace(/^<!--\s*|\s*-->\n?$/g, '')); return ''; });
  return { md: out, notes: notes.join('\n') };
}
function nxfRestore_(content, tplMd) {
  var cs = String(content || ''), lost = [];
  (String(tplMd || '').match(/<!--[\s\S]*?-->/g) || []).forEach(function (m) { if (!NXF_MARK_RE_.test(m) && cs.indexOf(m) < 0) lost.push(m); });
  if (!lost.length) return cs;
  var lines = cs.split('\n'), at = 0;
  for (var i = 0; i < lines.length; i++) if (NXF_MARK_RE_.test(lines[i])) { at = i + 1; break; }
  lines.splice(at, 0, lost.join('\n'));
  return lines.join('\n');
}
// 넥스에게 간 글은 전화·계좌가 가려져 있다(caseProcAiMask_) — 미리 채운 고객 값이 가려진 채 돌아오면 진짜 값으로
function nxfUnmask_(content, c) {
  var out = String(content || ''), pf = null;
  try { pf = c && c.id ? eumAdmSignPrefill_({ caseId: c.id }) : null; } catch (e) { pf = null; }
  var cl = (pf && !pf.none) ? pf : {}, ag = (pf && pf.agent) || {};
  [cl.phone, cl.addr, ag.phone].forEach(function (v) {
    if (!v || typeof caseProcAiMask_ !== 'function') return;
    var m = caseProcAiMask_(String(v));
    if (m !== String(v)) out = out.split(m).join(String(v));
  });
  return out;
}
function nxfLeft_(md) {
  var out = [], re = /⚠\[확인필요:\s*([^\]]+)\]/g, m;
  while ((m = re.exec(String(md || '')))) if (out.indexOf(m[1].trim()) < 0) out.push(m[1].trim());
  return out;
}
// 넥스 도구 — do: list | get | save
function nxfNexTool_(caseId, input) {
  input = input || {};
  var d = String(input.do || 'get');
  if (d === 'list') return nxfList_(input.q || input.form || '');
  var fr = nxfResolve_(input.form);
  if (fr.error) return { error: fr.error };
  var form = fr.form;
  var cid = String(input.caseId || caseId || '').trim();
  var c = null; if (cid) { try { c = akReadCase_(cid); } catch (e) { c = null; } }
  if (!c) return { error: '사건을 찾지 못했습니다 — 사건이 연결된 대화에서 쓰거나 caseId를 주세요(서식은 그 사건 「보고서」에 저장).' };
  // [2026-12-17] 국세 신고서 본체(증여·상속·양도) — 금액은 저장된 계산으로 GAS가 채운다(NexTaxReturn.js). 넥스는 인적사항 ⚠ 칸만.
  if (typeof txrIsForm_ === 'function' && txrIsForm_(form)) return txrNexTool_(c, form, d, input);
  var t = nxfTemplate_(form);
  if (t.error) return { error: t.error };
  if (d === 'get') {
    var sf = (typeof sfFill_ === 'function') ? sfFill_(t.md, c, { form: form, ask: true }) : null;
    var pre = nxfStripNotes_(sf ? sf.md : nxfPrefill_(t.md, c));
    return { 서식: form, 양식: pre.md, 남은칸: nxfLeft_(pre.md), 채움: sf ? { 요약: sf.요약, 셈해넣을칸: sf.left.derive.slice(0, 40), 쓸칸: sf.left.write.slice(0, 20), 장부에청한칸: sf.asked, 사람이적을칸: sf.left.person.slice(0, 20), 그밖칸: sf.left.other.slice(0, 40), 안내: '채운 칸은 사건 정보 값. 셈해넣을칸은 계산 도구·장부 값으로, 쓸칸은 사건을 보고 쓰고, 그밖칸은 서류·장부에서 찾아 넣는다(근거 없으면 ⚠ 그대로). 사건 정보에 없던 채움 칸은 장부에 물어볼 것으로 올라 있다 — 값을 알면 장부 sf.… 줄에 적으면 다음부터 저절로 채운다' } : null, 작성안내: pre.notes.slice(0, 2500),
      안내: '이 양식 글을 그대로 두고 값만 채운다 — 굵은 칸 이름·제목·인쇄 문장·「^」「<」 표시·{서명}은 바꾸지 않는다. ⚠[확인필요: …] 칸과 빈 값 칸에 사건 장부·저장된 계산 값을 넣고, 근거 없는 값은 ⚠ 그대로 둔다(지어내지 않음). 체크 칸은 [ ]를 [√]로. 맨 위 <!-- 서식표 --> 줄은 지우지 않는다(작성 안내 주석은 GAS가 저장할 때 다시 붙인다 — 작성안내 칸에 따로 줌). 다 채우면 do=save{form, content(전체), detail(같은 서식이 둘 이상이면 — 예: 신청인 이름)}.' };
  }
  if (d !== 'save') return { error: 'do는 list·get·save 가운데 하나입니다.' };
  var content = String(input.content || '');
  if (!NXF_MARK_RE_.test(content)) return { error: '서식표 표시(<!-- 서식표: … -->)가 없습니다 — do=get으로 받은 양식 글을 그대로 두고 값만 채워 주세요(새 글을 지어 쓰지 않음).' };
  return nxfSave_(c, form, nxfUnmask_(content, c), String(input.detail || ''), input.overwrite === true, t.md);
}
// 저장 — 원본 칸 이름 대조 → 사건 「보고서」 정식 이름(덮어쓰기는 overwrite일 때만, 옛 판은 _이전판). 넥스 office_form·화면 신고서 만들기가 같이 씀
function nxfSave_(c, form, content, detail, overwrite, tplMd) {
  content = nxfRestore_(String(content || ''), tplMd);
  var miss = nxfCheck_(tplMd, content);
  if (miss.length) return { error: '원본 서식의 칸 이름·제목이 바뀌었거나 빠졌습니다 — 저장하지 않았습니다. 빠진 것: ' + miss.slice(0, 12).join(' / ') + (miss.length > 12 ? ' 외 ' + (miss.length - 12) + '곳' : '') + ' (do=get 양식에서 값만 채우세요)' };
  var tgt = reportSaveTarget_(c, { kind: form, detail: String(detail || '') });
  if (!tgt || !tgt.ok) return { error: (tgt && tgt.error) || '저장 자리를 정하지 못했습니다.' };
  var ex = tgt.folder.getFilesByName(tgt.name), file;
  if (ex.hasNext()) {
    if (overwrite !== true) { var f0 = ex.next(); return { error: '「보고서」 폴더에 ' + tgt.name + '이(가) 이미 있습니다 — 덮어쓰지 않았습니다. 같은 서식을 또 만들면 detail(예: 신청인 이름)을, 세무사님이 그 서식을 고치라고 하셨으면 overwrite:true를 주세요.', fileId: f0.getId(), name: tgt.name }; }
    file = ex.next();
    try { var prev = file.getBlob().getDataAsString('UTF-8'); var keep = reportFolderOf_(tgt.caseFolder, true); var old = keep.getFoldersByName('_이전판'); var od = old.hasNext() ? old.next() : keep.createFolder('_이전판'); od.createFile(Utilities.newBlob(prev, 'text/markdown', tgt.name.replace(/\.md$/, '') + '_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd-HHmm') + '.md')); } catch (e) { console.error('서식 이전판 보관 실패: ' + ((e && e.message) || e)); }
    file.setContent(content);
  } else file = tgt.folder.createFile(Utilities.newBlob(content, 'text/markdown', tgt.name));
  try { if (typeof workAppendLog_ === 'function') workAppendLog_({ caseId: c.id, text: form + ' 서식을 채워 「보고서」에 저장: ' + tgt.name }); } catch (e) {}
  var left = nxfLeft_(content);
  return { ok: true, fileId: file.getId(), name: tgt.name, 남은칸: left,
    안내: tgt.name + '을(를) 사건 「보고서」에 저장 — 보고서 탭에서 원본 서식 모양으로 보이고 인쇄·PDF·이음챗 서명 받기가 된다' + (left.length ? '. 아직 채우지 못한 칸 ' + left.length + '곳(세무사님께 여쭐 것): ' + left.slice(0, 10).join(' / ') : '') + '. 세무서에 내는 것(서명·날인·제출)은 세무사님.' };
}

// 서식 흉내 막기 — 넥스가 save_file_to_folder·export_to_google_doc로 「○○신고서·○○신청서」 같은 서식 이름의 글을 지어 저장하려 하면 거절하고 길을 알린다.
//  (12-16 실사건: 「증여세신고서.md」·「연부연납신청서.md」를 "작성용 초안 — 공식 서식 아님"이라 적은 보고서 글로 저장했던 일)
function nxfGate_(name, content) {
  var base = String(name || '').trim().replace(/\.(md|txt|html?|gdoc|docx)$/i, '');
  if (!base) return null;
  var head = base.split('_')[0];
  if (NXF_MARK_RE_.test(String(content || ''))) return '서식표 양식을 채운 글은 office_form do=save{form, content, detail}로 저장한다 — 원본 칸 이름 대조·정식 이름·「보고서」 자리를 GAS가 맞춘다.';
  var rk = typeof reportKindOf_ === 'function' ? reportKindOf_(head) : null;
  if (rk && rk.code !== 'sform') return null; // 보고서 종류(경정청구서·불복청구서·수임계약서 등 — 이유서·계약 글)는 그대로
  var fr = nxfResolve_(head);
  var isForm = !fr.error || /(과세표준|신고서|신청서|청구서|위임장|신고서식)$/.test(nxfNorm_(head));
  if (!isForm) return null;
  // [2026-12-17] 서식 목록에 없으면 「없다」고만 — 예전엔 국세 신고서를 print_pdf로 돌려 넥스가 PDF를 제안하고 멈췄다
  if (fr.none) return '「' + base + '」은(는) 서식인데 ' + NXF_NONE_(base);
  if (fr.error) return '「' + base + '」은(는) 서식입니다 — 보고서 글로 지어 저장하지 않는다. ' + fr.error;
  var tax = typeof txrIsForm_ === 'function' && txrIsForm_(fr.form);
  return '「' + base + '」은(는) 서식입니다 — 보고서 글로 지어 저장하지 않는다. '
    + (tax ? '국세 신고서 「' + fr.form + '」은 office_form do=make{form, calcId}로 GAS가 저장된 계산으로 채워 바로 저장한다(금액은 GAS — 넥스가 숫자를 짓지 않음, 계산 저장본이 여럿이면 calcId로 고름).'
      : '관청·의뢰인 서식 「' + fr.form + '」은 office_form do=get으로 원본 양식을 받아 값만 채운 뒤 office_form do=save로 저장한다(원본 서식 모양·인쇄·서명 받기가 된다).');
}
