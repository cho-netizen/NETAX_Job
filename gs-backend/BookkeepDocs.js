// ============================================================
// [2026.12.03] 기장 거래처 — 위하고에서 나온 서류 읽기·검토·전달(계획서 기장조정_위하고_계획서_20261203.html 6절 A 마)
// ------------------------------------------------------------
// 세무사님 12-03 「권장대로, 커푸배」 → 「계속」.
//  · 진행판 줄의 기간 폴더(정기-기장대행/거래처/「기간 … 자료」)에 신고서·접수증·납부서·세무조정계산서 PDF를 넣으면
//    1분 틱이 10분마다 그 폴더를 보고, 글자 기억(tc_docText_ — 구글 글자인식, 바깥 AI 아님, 0원)으로 종류·세액·납부기한을 읽는다.
//  · 접수증·신고서·세무조정계산서가 있으면 단계를 「신고」로(이미 그 뒤 단계면 그대로). 납부서는 이음챗으로 보낼 글을 만들어 두고,
//    보내기는 세무사님이 진행판 「납부서 보내기」에서 누르실 때만(고객에게 저절로 나가는 글 없음 — ㉥).
//  · 검토(0원): 같은 신고의 직전 기간·작년 같은 기간 세액과 견줘 크게 다르면, 납부서 기한이 진행판 기한과 다르면 「답하실 것」 한 줄.
//    깊은 검토는 넥스를 부르실 때만.
//  · 읽는 법은 실제 서류로 맞춤: 원천세 납부서(국세징수법 시행규칙 별지 제1호 영수증서)·원천세 신고서 접수증(홈택스) — 사무소 2026-09 판,
//    세무조정계산서(위하고 출력 목차) — 거래처 2025 귀속. 부가세·종소세 신고서 본문·접수증 상세 칸은 견본을 아직 못 봐 세액은 납부서에서만 읽는다 [확인 필요].
// ============================================================
var BKDOC_TAXW_ = /(부가가치세|근로소득세\(?[갑을]?\)?|사업소득세|이자소득세|배당소득세|기타소득세|퇴직소득세|종합소득세|법인세|양도소득세|원천세|원천징수|지방소득세|농어촌특별세)/;

function bkdoc_num_(s) { var v = String(s == null ? '' : s).replace(/[\s,원]/g, ''); return /^-?\d+$/.test(v) ? Number(v) : null; }
function bkdoc_ymd_(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
// 서류 한 장의 글자 → { kind, tax, amount, due, period, recNo, at, base, note }
function bkdoc_parse_(text, name) {
  var t = String(text || '').replace(/\r/g, ''), flat = t.replace(/\s+/g, ' '), out = { kind: '', tax: '', amount: null, due: '', period: '', recNo: '', at: '', note: '' };
  var nm = String(name || '');
  var m;
  if (/신고서\s*접수증/.test(flat)) {
    out.kind = '접수증';
    m = /([가-힣]+세)\s*신고서\s*접수증/.exec(flat); if (m) out.tax = m[1];
    m = /(\d{3}-\d{4}-\d-\d{9,15})/.exec(flat); if (m) out.recNo = m[1];
    m = /접수일시\s*(\d{4})-(\d{2})-(\d{2})/.exec(flat); if (m) out.at = m[1] + '-' + m[2] + '-' + m[3];
    // 원천세 접수증 상세 줄: 「매월/반기 총지급액 귀속연월 납부세액 지급연월 …」 순서로 글자가 섞여 나온다(2026-09 사무소 판) — 둘째 숫자가 소득세 등 납부세액
    if (/원천/.test(out.tax + flat.slice(0, 60))) {
      var ln = t.split('\n').filter(function (l) { return /귀속연월/.test(l) && /\d{1,3}(,\d{3})+|\b\d+\b/.test(l); })[0];
      if (ln) { var ns = (ln.match(/\d{1,3}(?:,\d{3})+|\b\d+\b/g) || []).map(bkdoc_num_).filter(function (x) { return x !== null; }); if (ns.length >= 2) { out.amount = ns[1]; out.base = ns[0]; out.note = '접수증 상세 줄 둘째 숫자(소득세 등 납부세액)'; } }
      var ym = flat.match(/(\d{4})년\s*(\d{2})월/g) || []; if (ym.length) out.period = ym[0].replace(/\s/g, ''); // 첫째가 귀속연월
    }
    return out;
  }
  if (/영수증서\s*\(\s*납세자용\s*\)|납부서\s*\(\s*수납기관용\s*\)|국세징수법\s*시행규칙\s*\[?\s*별지\s*제\s*1\s*호/.test(flat)) {
    out.kind = '납부서';
    var after = t.split(/세목명/)[1] || t;
    m = BKDOC_TAXW_.exec(after); if (m) out.tax = m[1].replace(/\s/g, '');
    m = /(?:^|\n)\s*계\s*\n?\s*([\d][\d,\s]*\d|\d)\s*(?:\n|$)/.exec(after); if (m) out.amount = bkdoc_num_(m[1]);
    m = /납부기한\s*(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(flat); if (m) out.due = bkdoc_ymd_(m[1], m[2], m[3]);
    m = /연도\s*\/\s*기분\s*(\d{4})\s*년\s*(\d{1,2})\s*(월|기)/.exec(flat); if (m) out.period = m[1] + '년' + ('0' + m[2]).slice(-2) + m[3];
    m = /전자납부번호\s*:?\s*([\d-]{15,})/.exec(flat); if (m) out.recNo = m[1];
    return out;
  }
  if (/지방소득세/.test(flat) && /납부서|납입서|고지서/.test(flat + nm)) {
    out.kind = '지방세 납부서'; out.tax = '지방소득세';
    m = /납부기한\s*(\d{4})[.\-년\s]*(\d{1,2})[.\-월\s]*(\d{1,2})/.exec(flat); if (m) out.due = bkdoc_ymd_(m[1], m[2], m[3]);
    out.note = '지방세 납부서 금액 칸은 견본을 아직 못 봐 읽지 않음 [확인 필요]';
    return out;
  }
  if (/세무조정계산서/.test(flat)) {
    out.kind = '세무조정계산서';
    out.tax = /종소세신고서|종합소득세/.test(flat) ? '종합소득세' : /법인세/.test(flat) ? '법인세' : '';
    m = /自\s*(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日[\s\S]{0,40}?至\s*(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(flat);
    if (m) out.period = bkdoc_ymd_(m[1], m[2], m[3]) + '~' + bkdoc_ymd_(m[4], m[5], m[6]);
    return out;
  }
  m = /부가가치세\s*(?:\[?\s*(?:일반|간이)\s*과세자\s*\]?)?\s*(?:예정|확정|기한\s*후|영세율\s*등\s*조기환급)?\s*신고서/.exec(flat);
  if (m || /(종합소득세|법인세)\s*과세표준\s*(확정)?\s*신고/.test(flat) || /원천징수\s*이행상황\s*신고서/.test(flat)) {
    out.kind = '신고서'; out.tax = m ? '부가가치세' : (/원천징수/.test(flat) ? '원천세' : (/법인세/.test(flat) ? '법인세' : '종합소득세'));
    return out;
  }
  if (/표준재무상태표|표준손익계산서|재무상태표|손익계산서|대차대조표/.test(flat + nm)) { out.kind = '재무제표'; return out; }
  return out;
}
// 서류 세목 낱말이 진행판 줄의 신고와 같은 갈래인가
function bkdoc_sameTax_(docTax, rowTax) {
  var d = String(docTax || ''), r = String(rowTax || '');
  if (!d) return true;
  var g = function (s) { return /부가/.test(s) ? 'vat' : /근로소득|사업소득세|이자소득|배당소득|기타소득|퇴직소득|원천/.test(s) ? 'wht' : /종합소득/.test(s) ? 'pit' : /법인/.test(s) ? 'cit' : /지방소득/.test(s) ? 'local' : /양도/.test(s) ? 'cgt' : s; };
  var gd = g(d), gr = /지급명세서/.test(r) ? 'wht' : g(r);
  if (gd === 'local') return /지방소득세|종합소득세|법인세/.test(r);
  return gd === gr;
}

// ---- 한 줄 읽기 ----
var BKDOC_FILE_RE_ = /\.(pdf|jpe?g|png|heic|tiff?)$/i;
function bkdoc_rowFolder_(book, x) {
  if (x.fid) { try { return DriveApp.getFolderById(x.fid); } catch (e) {} }
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0]; if (!o || !o.folderId) return null; // 거래처 폴더가 아직 없으면 읽을 것도 없음
  var cf; try { cf = DriveApp.getFolderById(o.folderId); } catch (e) { return null; }
  var it = cf.getFoldersByName(bkcal_periodFolderName_(x)); return it.hasNext() ? it.next() : null;
}
function bkdoc_read_(book, x, force) {
  var folder = bkdoc_rowFolder_(book, x); if (!folder) return { ok: true, none: true, docs: [] };
  var it = folder.getFiles(), docs = [], newest = 0;
  while (it.hasNext()) {
    var f = it.next(), name = f.getName(); if (!BKDOC_FILE_RE_.test(name) || /^위하고_|^_/.test(name)) continue;
    var mod = f.getLastUpdated().getTime(); newest = Math.max(newest, mod);
    docs.push({ f: f, name: name, mod: mod });
  }
  if (!force && x.scanned && newest && newest <= Number(x.scanned)) return { ok: true, same: true, folderId: folder.getId(), docs: [] };
  var read = [];
  docs.forEach(function (d) {
    var text = '';
    try { text = tc_docText_({ id: d.f.getId(), name: d.name, mimeType: d.f.getMimeType(), modified: d.mod }) || ''; } catch (e) { text = ''; }
    var p = bkdoc_parse_(text, d.name); if (!p.kind) return;
    p.name = d.name; p.id = d.f.getId(); p.url = d.f.getUrl(); p.same = bkdoc_sameTax_(p.tax, x.tax);
    read.push(p);
  });
  return { ok: true, folderId: folder.getId(), docs: read, newest: newest };
}
// 읽은 것을 줄에 적고 검토 — 진행판 줄 x(바뀐 값이 들어감)·알림 목록
function bkdoc_apply_(book, x, r) {
  var flags = [], mine = r.docs.filter(function (d) { return d.same; }), other = r.docs.filter(function (d) { return !d.same; });
  if (r.folderId) x.fid = r.folderId;
  x.scanned = String(r.newest || Date.now());
  x.read = r.docs.map(function (d) { return d.kind + (d.tax ? '(' + d.tax + ')' : '') + (d.amount != null ? ' ' + d.amount.toLocaleString('ko-KR') + '원' : '') + (d.due ? ' 기한 ' + d.due.slice(5) : '') + ' — ' + d.name; }).join(' / ').slice(0, 1000);
  var pay = mine.filter(function (d) { return d.kind === '납부서' && d.amount != null; });
  var rec = mine.filter(function (d) { return d.kind === '접수증' && d.amount != null; });
  var amt = pay.length ? pay.reduce(function (s, d) { return s + d.amount; }, 0) : (rec.length ? rec[0].amount : null);
  if (amt != null) x.amt = String(amt);
  var filed = mine.some(function (d) { return d.kind === '접수증' || d.kind === '신고서' || d.kind === '세무조정계산서'; }) || pay.length;
  var si = BKCAL_STAGES_.indexOf(x.stage), sf = BKCAL_STAGES_.indexOf('신고');
  if (filed && si < sf && BKCAL_DONE_.indexOf(x.stage) === -1) x.stage = '신고';
  // 검토(0원)
  if (other.length) flags.push(x.name + ' ' + x.period + ' ' + x.tax + ' 폴더에 다른 신고 서류가 있음: ' + other.map(function (d) { return d.kind + '(' + d.tax + ') ' + d.name; }).join(', '));
  pay.forEach(function (d) { if (d.due && x.due && d.due !== x.due) flags.push(x.name + ' ' + x.tax + ' 납부서 기한 ' + d.due + ' ≠ 진행판 기한 ' + x.due); });
  if (amt != null) {
    var all = bkcal_rows_(book).filter(function (y) { return y.bid === x.bid && y.tax === x.tax && y.key !== x.key && y.amt !== '' && y.amt != null && y.due < x.due; })
      .sort(function (a, b) { return String(b.due).localeCompare(String(a.due)); });
    var cmp = function (y, what) {
      var p = Number(y.amt); if (!isFinite(p)) return;
      var diff = amt - p, rate = p ? diff / Math.abs(p) : (amt ? 1 : 0);
      if (Math.abs(diff) >= 300000 && Math.abs(rate) >= 0.5) flags.push(x.name + ' ' + x.period + ' ' + x.tax + ' 세액 ' + amt.toLocaleString('ko-KR') + '원 — ' + what + '(' + y.period + ' ' + p.toLocaleString('ko-KR') + '원)보다 ' + (diff > 0 ? '+' : '') + Math.round(rate * 100) + '%');
    };
    if (all[0]) cmp(all[0], '직전');
    var ly = String(x.period).replace(/^(\d{4})/, function (s) { return String(+s - 1); });
    var last = all.filter(function (y) { return y.period === ly; })[0]; if (last && last !== all[0]) cmp(last, '작년 같은 기간');
  }
  if (typeof bkvat_compare_ === 'function') { var vf = bkvat_compare_(x); if (vf) flags.push(vf); } // [2026-12-03 B 부가세 ④] 넥스 계산 세액과 맞대기(BizVatJob.js)
  x.check = flags.join(' / ').slice(0, 1000);
  return { flags: flags, pay: pay, docs: r.docs };
}
// 납부서 보낼 글(초안 — 보내기는 세무사님)
function bkdoc_payText_(book, x, pay) {
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
  var fmtD = function (d) { return d ? parseInt(d.slice(5, 7), 10) + '월 ' + parseInt(d.slice(8, 10), 10) + '일' : ''; };
  var lines = pay.map(function (d) { return '- ' + (d.tax || x.tax) + ' ' + Number(d.amount).toLocaleString('ko-KR') + '원' + (d.due ? ' (납부기한 ' + fmtD(d.due) + '까지)' : ''); });
  return '[이음세무컨설팅] ' + (o.ceo ? o.ceo + ' 대표님' : (o.name || x.name) + ' 담당자님') + ', ' + x.period + ' ' + String(x.tax).replace(/\(.*?\)/g, '') + ' 신고를 마쳤습니다. 납부서를 보내 드립니다.\n'
    + lines.join('\n') + '\n납부서의 가상계좌로 이체하시거나 홈택스·은행 앱에서 전자납부번호로 내실 수 있습니다.';
}

// ---- 입구 ----
// 화면 「서류 읽기」(한 줄 바로) — force로 다시 읽음
function bkdoc_scan_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var r = bkdoc_read_(book, x, true);
  if (r.none) return { ok: true, none: true, msg: '기간 폴더가 아직 없습니다 — 「폴더」로 만들고 서류를 넣어 주세요' };
  return bkdoc_save_(book, key, r);
}
function bkdoc_save_(book, key, r) {
  return withLock_(20000, function () {
    var sh = bkcal_tab_(book), x = bkcal_rows_(book).filter(function (y) { return y.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    var ap = bkdoc_apply_(book, x, r), at = x._row; delete x._row;
    x.updated = bk_today_(); x.by = 'GAS 서류 읽기';
    bkcal_put_(sh, at, x);
    ap.flags.forEach(function (f) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', f, '', 'bk|' + key + '|' + f.slice(0, 60)); } catch (e) {} });
    return { ok: true, row: x, docs: ap.docs, flags: ap.flags, payText: ap.pay.length ? bkdoc_payText_(book, x, ap.pay) : '', payFiles: ap.pay.map(function (d) { return { id: d.id, name: d.name }; }) };
  });
}
// 납부서 보내기 — 세무사님이 누르실 때만. 이음챗 방에 글+납부서 파일, 단계 「납부서 전달」
function bkdoc_payPrep_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var r = bkdoc_read_(book, x, true); if (r.none) return { ok: false, error: '기간 폴더가 아직 없습니다' };
  var pay = r.docs.filter(function (d) { return d.same && d.kind === '납부서' && d.amount != null; });
  if (!pay.length) return { ok: false, error: '기간 폴더에서 국세 납부서를 찾지 못했습니다(지방세 납부서는 아직 금액을 읽지 않음)' };
  var o = bk_rows_(book).filter(function (y) { return y.id === x.bid; })[0] || {}, hasRoom = false;
  if (o.clientId && typeof eumRows_ === 'function') { try { hasRoom = eumRows_(EUM_R_, EUM_RH_).rows.some(function (q) { return String(q.고객ID || '') === String(o.clientId); }); } catch (e) { hasRoom = false; } }
  return { ok: true, hasRoom: hasRoom, text: bkdoc_payText_(book, x, pay), files: pay.map(function (d) { return { id: d.id, name: d.name, url: d.url }; }).concat(r.docs.filter(function (d) { return d.same && d.kind === '지방세 납부서'; }).map(function (d) { return { id: d.id, name: d.name, url: d.url }; })), clientId: o.clientId || '', name: o.name || x.name };
}

// ---- 1분 틱 — 10분마다, 진행 중이고 기한 45일 전~60일 뒤인 줄의 기간 폴더에 새 서류가 들었나 ----
function bkdoc_tick_(started, DEADLINE) {
  var P = PropertiesService.getScriptProperties(), last = Number(P.getProperty('bkdoc_tick_at') || 0);
  if (Date.now() - last < 10 * 60000) return '';
  if (!P.getProperty('BK_SHEET_ID')) return '';
  P.setProperty('bkdoc_tick_at', String(Date.now()));
  var book = bk_book_(), today = bk_today_(), p = today.split('-'), from = bkcal_ymd_(+p[0], +p[1], +p[2] - 45), to = bkcal_ymd_(+p[0], +p[1], +p[2] + 60); // 기한보다 일찍 신고한 서류도(원천세·부가세는 기한 몇 주 전에 끝내기도 함)
  var cand = bkcal_rows_(book).filter(function (x) { return BKCAL_DONE_.indexOf(x.stage) === -1 && x.due >= from && x.due <= to && (x.fid || x.stage) && !BKX_EVENT_RE_.test(x.tax); }) // [2026-12-03 A 자·차·카] 민원증명·자료요구·창업·휴폐업 줄의 폴더엔 신고서가 없음
    .sort(function (a, b) { return Number(a.scanned || 0) - Number(b.scanned || 0); }).slice(0, 8);
  var n = 0, f = 0;
  for (var i = 0; i < cand.length; i++) {
    if (Date.now() - started > (DEADLINE || 240000) - 30000) break;
    var r = bkdoc_read_(book, cand[i], false); if (r.none || r.same) continue;
    if (!r.docs.length) { try { withLock_(10000, function () { var sh = bkcal_tab_(book), y = bkcal_rows_(book).filter(function (z) { return z.key === cand[i].key; })[0]; if (!y) return; y.fid = r.folderId; y.scanned = String(r.newest || Date.now()); var at = y._row; delete y._row; bkcal_put_(sh, at, y); }); } catch (e) {} continue; }
    var s = bkdoc_save_(book, cand[i].key, r); n++; f += (s.flags || []).length;
  }
  return n ? '기장 서류 읽기 ' + n + '줄' + (f ? '·검토 알림 ' + f : '') : '';
}
