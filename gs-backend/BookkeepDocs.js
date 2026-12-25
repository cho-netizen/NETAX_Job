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
//    세무조정계산서(위하고 출력 목차) — 거래처 2025 귀속. 종소세는 세무조정계산서 속 신고서 칸(세액의 계산·조정후 총수입금액·부가세 과세표준)까지 읽는다(12-04 마).
//    부가세·법인세 신고서 본문·접수증 상세 칸은 글자 있는 견본을 아직 못 봐 세액은 납부서에서만 읽는다 [확인 필요].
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
    if (out.tax === '종합소득세') { var dt = bkdoc_incDetail_(t); if (dt) { out.detail = dt; if (dt.납부할총세액 != null) { out.amount = dt.납부할총세액; out.note = '세무조정계산서 속 종합소득세 신고서 「납부(환급)할 총세액」'; } } }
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
// [2026-12-04 마] 세무조정계산서(위하고 출력) 속 종합소득세 신고서 칸 — 띄어쓰기를 지운 글자에서 이름 뒤 첫 숫자. 실제 2025년 귀속 세무조정계산서 글자 모양으로 맞춤
//  「세액의 계산」 묶음(신고서 제1쪽)부터 2천 자 안에서만 찾아, 뒤쪽 계산명세서의 같은 이름(과세표준 등)과 섞이지 않게 함. △·−는 음수(환급)
function bkdoc_numAt_(s, re) { var m = re.exec(s); if (!m) return null; var v = m[1].replace(/,/g, ''); var neg = /^[△▲\-]/.test(v); v = v.replace(/^[△▲\-]/, ''); return /^\d+$/.test(v) ? (neg ? -Number(v) : Number(v)) : null; }
function bkdoc_incDetail_(text) {
  var c = String(text || '').replace(/\s+/g, ''), i = c.indexOf('세액의계산');
  var d = {}, seg = i === -1 ? '' : c.slice(i, i + 2000);
  if (seg) {
    d.종합소득금액 = bkdoc_numAt_(seg, /종합소득금액([△▲\-]?[\d,]+)/);
    d.과세표준 = bkdoc_numAt_(seg, /과세표준\(-\)([△▲\-]?[\d,]+)/);
    d.산출세액 = bkdoc_numAt_(seg, /산출세액([△▲\-]?[\d,]+)/);
    d.결정세액 = bkdoc_numAt_(seg, /결정세액.{0,60}?합계\(\+\)([△▲\-]?[\d,]+)/);
    d.기납부세액 = bkdoc_numAt_(seg, /기납부세액([△▲\-]?[\d,]+)/);
    d.납부할총세액 = bkdoc_numAt_(seg, /납부\(환급\)할총세액\(-\)([△▲\-]?[\d,]+)/);
    d.신고기한내납부할세액 = bkdoc_numAt_(seg, /신고기한내납부할세액\([^)]*\)([△▲\-]?[\d,]+)/);
  }
  d.조정후총수입금액 = bkdoc_numAt_(c, /조정후총수입금액\(⑫\+⑬-⑭=④\)([\d,]+)/);
  d.부가세과세표준 = bkdoc_numAt_(c, /⑩계\(⑧\+⑨\)([\d,]+)/);
  var any = Object.keys(d).some(function (k) { return d[k] != null; });
  return any ? d : null;
}
// [2026-12-04 마] 기준 근접 검토(GAS 0원) — 조정후 총수입금액으로 성실신고확인 대상(소득세법 §70의2① · 시행령 §133①: 1호 15억·2호 7억5천만·3호 5억),
//  간이과세 거래처는 부가세 과세표준(공급가액 — 공급대가 어림 ×1.1)으로 간이 기준(부가가치세법 §61① · 시행령 §109① 1억4백만원)에 견줌. 업종군은 대장에 없어 세 금액을 다 보임
var BKDOC_SINC_ = [[1500000000, '1호(농림어업·도소매 등) 15억원'], [750000000, '2호(제조·음식·건설 등) 7억5천만원'], [500000000, '3호(부동산임대·전문서비스 등) 5억원']];
function bkdoc_scaleFlags_(x, d, client) {
  var out = [], rev = d && d.조정후총수입금액;
  if (rev != null && rev > 0) {
    var over = BKDOC_SINC_.filter(function (s) { return rev >= s[0]; }), near = BKDOC_SINC_.filter(function (s) { return rev < s[0] && rev >= s[0] * 0.8; });
    if (over.length || near.length) out.push(x.name + ' ' + x.period + ' 조정후 총수입금액 ' + rev.toLocaleString('ko-KR') + '원 — 성실신고확인 대상 기준(시행령 §133①) ' + (over.length ? over.map(function (s) { return s[1]; }).join('·') + ' 이상' : '') + (over.length && near.length ? ', ' : '') + (near.length ? near.map(function (s) { return s[1]; }).join('·') + '의 80% 넘음(근접)' : '') + ' — 거래처 업종이 어느 호인지 보고 다음 과세기간 성실신고확인 여부를 정하십시오');
  }
  var vb = d && d.부가세과세표준;
  if (client && /간이/.test(String(client.vatType || '')) && vb != null) {
    var gross = Math.round(vb * 1.1);
    if (gross >= 104000000 * 0.8) out.push(x.name + ' 간이과세 거래처 — 부가세 과세표준 ' + vb.toLocaleString('ko-KR') + '원(공급대가 어림 ' + gross.toLocaleString('ko-KR') + '원)이 간이 기준 1억4백만원(부가가치세법 §61① · 시행령 §109①)' + (gross >= 104000000 ? ' 이상 — 다음 해 7월부터 일반과세로 바뀔 수 있음' : '의 80% 넘음(근접)'));
  }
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
  var adj = mine.filter(function (d) { return d.kind === '세무조정계산서' && d.amount != null; }); // [2026-12-04 마] 종소 세무조정계산서 속 신고서 「납부(환급)할 총세액」 — 납부서·접수증이 없을 때만
  var amt = pay.length ? pay.reduce(function (s, d) { return s + d.amount; }, 0) : (rec.length ? rec[0].amount : (adj.length ? adj[0].amount : null));
  if (amt != null) bkcal_amtIn_(x, amt); // 직접 적으신 세액은 그대로 — 「서류 세액」에 따로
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
  var withD = r.docs.filter(function (d) { return d.detail; }); // [2026-12-04 마] 성실신고·간이 기준 근접
  if (withD.length) { var cl = null; try { cl = bk_rows_(book).filter(function (o) { return o.id === x.bid; })[0] || null; } catch (e) {} withD.forEach(function (d) { bkdoc_scaleFlags_(x, d.detail, cl).forEach(function (f) { flags.push(f); }); }); }
  if (typeof bkvat_compare_ === 'function') { var vf = bkvat_compare_(x); if (vf) flags.push(vf); } // [2026-12-03 B 부가세 ④] 넥스 계산 세액과 맞대기(BizVatJob.js)
  x.check = bkcal_amtCheck_(flags.join(' / '), x);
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

// [2026-12-09 위하고 4단계] 납부서 파일 없이 위하고 신고서 세액으로 납부 안내 글 — 진행판 줄 「위하고 신고서」로 읽은 세액(x.amt)이 있을 때만
function bkdoc_whPayText_(o, x) {
  var RD = /위하고 (신고서|원천세 신고서|종합소득세신고서|법인세 세액조정계산서)/, CL = /위하고 (신고서|원천세 신고서|종합소득세신고서|법인세 세액조정계산서)\(마감\)/; // BizVatJob.js 읽음 줄 글
  if (!RD.test(String(x.read || ''))) return { ok: false, error: '위하고 신고서도 아직 읽지 않았습니다(진행판 줄 「위하고 신고서」를 먼저 누르세요)' };
  var amt = Number(String(x.amt || '').replace(/[^\d.-]/g, ''));
  if (!isFinite(amt) || String(x.amt || '') === '') return { ok: false, error: '위하고 신고서에서 낼 세액을 읽지 못했습니다' };
  if (amt <= 0) return { ok: false, error: '위하고 신고서의 낼 세액이 ' + amt.toLocaleString('ko-KR') + '원이라 납부 안내가 필요 없습니다(환급·0원)' };
  if (!CL.test(String(x.read || ''))) return { ok: false, error: '위하고 신고서가 아직 마감 전입니다 — 마감 뒤 다시 읽어 주세요' };
  var fmtD = function (d) { return d ? parseInt(d.slice(5, 7), 10) + '월 ' + parseInt(d.slice(8, 10), 10) + '일' : ''; };
  var tax = String(x.tax).replace(/\(.*?\)/g, '').trim(), local = /원천세|종합소득세|법인세/.test(tax);
  var text = '[이음세무컨설팅] ' + (o.ceo ? o.ceo + ' 대표님' : (o.name || x.name) + ' 담당자님') + ', ' + x.period + ' ' + tax + ' 신고를 마쳤습니다.\n'
    + '- ' + tax + ' ' + amt.toLocaleString('ko-KR') + '원' + (x.due ? ' (납부기한 ' + fmtD(x.due) + '까지)' : '') + '\n'
    + '홈택스나 은행 앱의 국세 납부에서 사업자등록번호로 조회해 내실 수 있습니다.' + (local ? ' 지방소득세는 위택스에서 따로 내셔야 합니다.' : '') + ' 납부서가 필요하시면 말씀해 주세요.';
  return { ok: true, text: text };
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
  var r = bkdoc_read_(book, x, true); if (r.none) r = { docs: [] }; // 기간 폴더가 없으면 납부서 파일도 없는 것 — 아래 위하고 신고서 세액 글로
  var pay = r.docs.filter(function (d) { return d.same && d.kind === '납부서' && d.amount != null; });
  var o = bk_rows_(book).filter(function (y) { return y.id === x.bid; })[0] || {}, hasRoom = false;
  if (o.clientId && typeof eumRows_ === 'function') { try { hasRoom = eumRows_(EUM_R_, EUM_RH_).rows.some(function (q) { return String(q.고객ID || '') === String(o.clientId); }); } catch (e) { hasRoom = false; } }
  if (!pay.length) { // [2026-12-09 위하고 4단계] 납부서 파일이 없으면 위하고 신고서에서 읽은 세액으로 안내 글만(납부서 인쇄는 위하고 인쇄 모듈이라 넥스가 파일로 못 꺼냄)
    var wt = bkdoc_whPayText_(o, x);
    if (!wt.ok) return { ok: false, error: '기간 폴더에서 국세 납부서를 찾지 못했고, ' + wt.error };
    return { ok: true, hasRoom: hasRoom, text: wt.text, files: [], fromWh: true, clientId: o.clientId || '', name: o.name || x.name };
  }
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
    try { if (typeof bktb_autoIfNew_ === 'function' && bktb_autoIfNew_(book, cand[i])) n++; } catch (e) {} // [2026-12-04 위하고 심층] 시산표가 새로 들어오면 결산 점검(BookkeepClose.js)
    var r = bkdoc_read_(book, cand[i], false); if (r.none || r.same) continue;
    if (!r.docs.length) { try { withLockStrict_(10000, function () { var sh = bkcal_tab_(book), y = bkcal_rows_(book).filter(function (z) { return z.key === cand[i].key; })[0]; if (!y) return; y.fid = r.folderId; y.scanned = String(r.newest || Date.now()); var at = y._row; delete y._row; bkcal_put_(sh, at, y); }); } catch (e) {} continue; }
    var s = bkdoc_save_(book, cand[i].key, r); n++; f += (s.flags || []).length;
  }
  return n ? '기장 서류 읽기 ' + n + '줄' + (f ? '·검토 알림 ' + f : '') : '';
}
