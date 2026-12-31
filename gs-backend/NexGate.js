// [2026-12-08 넥스 답 검문] 세무사님 「분명히 나와의 소통인데 gas와의 소통내용을 섞어서 말하던가 혼자말과 같은 말을 장황하게 … 검토서에 반영한 내용을 장황하게 보여주는 것은 자원낭비이고 시간낭비이다」
//  → 「계획서 만들라」 → 「권커푸배」(㉠~㉦ 권장안). 계획서: 총괄관리자/_기록/넥스_채팅말하기_검문_계획서_20261208.html
//  11-28에는 넥스에게 주는 지시문([채팅 답])만 고쳤다 — 12-08에 재 보니 답 52개 중 24개가 여섯 줄을 넘고 날마다 다시 길어졌다(지시는 부탁일 뿐 막는 것이 없었다).
//  여기는 답이 세무사님께 나가기 전에 GAS가 재고 거르는 곳이다(넥스 일감 끝 처리 nxJob_applyRes_가 부른다 — 화면·텔레그램·말하기가 같은 답을 받는다).
//   가. 넥스만 볼 글(근거 확인·세액 대조)과 세무사님께 갈 글을 가른다 — 그 결과는 답 아래 회색 「GAS」 줄로 따로 보인다
//   나. 차례마다 한도(검토서 저장·고침 3줄 / 장부·계산 3줄 / 사건 물음 6줄 / 일반 물음 12줄 / 말하기 3문장) + 단계마다 되새김 한 줄
//   다. 검문 — 걸리면 GAS가 먼저 덜고(앞서 여쭌 물음·GAS 이야기·꾸밈), 그래도 길면 가벼운 AI가 줄이고 GAS가 숫자를 원래 답과 대조, 안 맞으면 GAS가 자른다. 원래 답은 버리지 않는다
//   라. 걸린 수를 날마다 세어 아침 브리핑·셀프개선 장부로
var NXGATE_LIMIT_ = { talk: 2, save: 3, work: 3, 'case': 6, free: 12 };
var NXGATE_SAVE_TOOL_ = /^(save_file_to_folder|export_to_google_doc|apply_document_edit|apply_diagram_edit|poa_form|office_form)$/;
// [2026-12-25 업무지시] work_order 더함
var NXGATE_WORK_TOOL_ = /^(case_ledger|calculate_|calc_|biz_[a-z]+_calc|doc_organize|followup_note|work_order|bank_note|add_|job_propose_action|tax_gap_case|allocate_|screen_action)/;
var NXGATE_READ_DO_ = /^(get|read|view|list|show|status|open|find|search|check)/;
// 세무사님이 길게·표로 달라고 하신 차례는 검문하지 않는다
var NXGATE_EXEMPT_Q_ = /(자세히|자세하게|상세히|상세하게|풀어서|표로|표를|전부|전체|원문|목록|나열|보여 ?줘|보여 ?주|보여 ?달|설명해|설명하라|정리해 ?줘|브리핑|길게)/;
var NXGATE_ASK_HEAD_ = /^\s*(\d{1,2}[.)]|[①-⑳])\s*/;
var NXGATE_ASK_WORD_ = /(\?|까요|는지|인지|여부|주십시오|주세요|알려|정해|확인 ?부탁|맞습니까|있습니까|됩니까)/;
var NXGATE_ASK_LEAD_ = /(여쭙|여쭐|정하실|확인하실|질문|답해 ?주실|알려 ?주실)/;
// GAS와 주고받은 것 — 이 낱말이 든 문장은 채팅에서 빼고 회색 GAS 줄이 대신 보인다
var NXGATE_GAS_RE_ = /(근거 ?확인\s*(✅|❌|결과|[:：]|\d|은|도|이|을)|세액 ?대조|자문 ?장부\s*[(（]|자문 ?장부.{0,14}(맞춰|정리|반영|적어|넣)|장부.{0,8}(맞춰 ?(뒀|두|놓|둠)|정리만|정리해 ?(뒀|두|둠)))/;
var NXGATE_PICT_RE_ = /[\u{1F300}-\u{1FAFF}\u{2705}\u{2714}\u{2728}\u{2B50}]️?\s?/gu;
var NXGATE_TOOL_WORD_ = { apply_document_edit: '문서 고치기', save_file_to_folder: '파일 저장', read_drive_file: '파일 읽기', list_drive_folder: '폴더 보기', case_ledger: '장부', job_lookup: '조회', lookup_statute_article: '조문 찾기' };

function nxGateLines_(t) { return String(t || '').split(/\r?\n/).filter(function (l) { return l.trim(); }); }
function nxGateIsAsk_(l) { return NXGATE_ASK_HEAD_.test(l) && NXGATE_ASK_WORD_.test(l); }
function nxGateIsHead_(l) { var s = String(l).trim(); return /^#{1,4}\s/.test(s) || (/^\*\*[^*]{1,40}\*\*[:：]?$/.test(s)); }
function nxGateIsTable_(l) { return /^\s*\|.*\|\s*$/.test(l); }
function nxGateAskKey_(l) { return String(l || '').replace(NXGATE_ASK_HEAD_, '').replace(/[*`_\s.,?!~:：()\[\]「」'"·-]/g, '').slice(0, 14); }
function nxGateSentences_(t) { return String(t || '').replace(/\n+/g, ' ').split(/(?<=[.!?。]|다\.|요\.|까\?)\s+/).map(function (s) { return s.trim(); }).filter(Boolean); }
// 한도에 세는 줄 — 번호 물음 줄은 따로(「세 줄 + 정하실 것」). 말하기는 문장으로 센다
function nxGateBodyCount_(t, kind) {
  var ls = nxGateLines_(t).filter(function (l) { return !nxGateIsAsk_(l); });
  if (kind === 'talk') return nxGateTalkParts_(t).body.length; // 말하기는 물음 문장을 뺀 문장 수(두 문장 + 물음)
  return ls.length;
}
// [2026-12-08 말하기 — 오너와 비서의 대화] 세무사님 「토킹은 채팅보다 더 핵심위주여야 한다. 오너와 비서의 대화여야 한다」 → 「권커푸배」
//  계획서: 총괄관리자/_기록/넥스_말하기_오너비서_계획서_20261208.html — 말하기 답은 두 문장과 물음 하나. 물음이 여럿이면 화면이 하나씩 묻는다(gate.asks).
var NXGATE_TALK_ASK_ = /(\?|까요|습니까|는지요|인지요|을지요|ㄹ지요|할지요|둘지요|될지요)[.?!]*$/;
// 서두(문장 머리에서 떼는 말)·맺음(문장째 빼는 말) — 비서는 상투어를 쓰지 않는다
var NXGATE_TALK_HEAD_ = /^(네[,.]?\s+)?(결론부터 ?말씀드리면|말씀드리면|정리하면|정리해 ?드리면|요약하면|요약해 ?드리면|말씀하신 ?대로|확인해 ?보니|확인 ?결과|살펴보니|검토해 ?보니)[,，]?\s*/;
var NXGATE_TALK_TAIL_ = /(도움이 ?되(셨|었|시)|더 ?(필요|궁금)하신|추가로 ?(필요|궁금)하신|나머지는 ?(화면|파일|검토서)|자세한 ?(내용|것|사항)은 ?(화면|파일|검토서)|이상입니다|말씀해 ?주세요\.?$|말씀만 ?하세요)/;
var NXGATE_TALK_ONLY_ = /^(네[,.]?\s*)?(확인해 ?보겠습니다|살펴보겠습니다|찾아보겠습니다|알겠습니다|말씀드리겠습니다|보고드리겠습니다|정리해 ?드리겠습니다)[.!]*$/;
function nxGateTalkParts_(t) {
  var ls = nxGateLines_(t).filter(function (l) { return !nxGateIsHead_(l) && !nxGateIsTable_(l); })
    .map(function (l) { return l.replace(NXGATE_ASK_HEAD_, '').replace(/^\s*[-*•]\s+/, '').replace(/\*\*/g, '').replace(/^(정하실 것|여쭐 것|여쭙는 것|확인하실 것)\s*[:：]\s*/, ''); }).filter(function (l) { return l.trim(); });
  var body = [], asks = [];
  nxGateSentences_(ls.join('\n')).forEach(function (x) { (NXGATE_TALK_ASK_.test(x) ? asks : body).push(x); });
  return { body: body, asks: asks };
}
// 상투어 걷기(0원) — 서두는 떼고, 맺음·빈 다짐 문장은 뺀다. 다 빠지면 원래대로 둔다
function nxGateTalkTidy_(t) {
  var p = nxGateTalkParts_(t), n = 0;
  var body = p.body.map(function (x) { var y = x.replace(NXGATE_TALK_HEAD_, ''); if (y !== x) n++; return y; })
    .filter(function (x) { if (NXGATE_TALK_TAIL_.test(x) || NXGATE_TALK_ONLY_.test(x)) { n++; return false; } return !!x.trim(); });
  if (!body.length && !p.asks.length) return { text: t, n: 0 };
  return { text: nxGateTalkText_(body, p.asks), n: n };
}
function nxGateTalkText_(body, asks) { return (body.join(' ') + (asks.length ? '\n' + asks.join('\n') : '')).trim(); }
function nxGateNums_(t) {
  var o = {};
  (String(t || '').match(/\d[\d,]*(?:\.\d+)?/g) || []).forEach(function (n) { var k = n.replace(/,/g, ''); if (k.replace(/\D/g, '').length >= 2) o[k] = 1; });
  return o;
}
// 대화에서 넥스가 앞서 여쭌 번호 물음(이번 차례의 도구 단계는 빼고 — 글로 된 지난 답만)
function nxGatePriorAsks_(messages) {
  var o = {};
  (messages || []).forEach(function (m) {
    if (!m || m.role !== 'assistant' || typeof m.content !== 'string') return;
    nxGateLines_(m.content).forEach(function (l) { if (nxGateIsAsk_(l)) { var k = nxGateAskKey_(l); if (k.length >= 6) o[k] = 1; } });
  });
  return o;
}
// 이번 차례에 넥스가 한 일 → 한도 갈래
function nxGateKind_(job) {
  var ctx = (job && job.base && job.base.context) || {}, did = (job && job.did) || {};
  if (ctx.voiceTalk) return 'talk';
  if (did.save) return 'save';
  if (did.work) return 'work';
  return (job && job.caseId) ? 'case' : 'free';
}
// 단계마다(도구를 쓴 뒤) — 한 일을 적어 두고, 넥스가 다음에 볼 되새김 한 줄을 돌려준다
function nxGateStep_(job, res) {
  var did = job.did || (job.did = {});
  (Array.isArray(res && res.assistantContent) ? res.assistantContent : []).forEach(function (b) {
    if (!b || b.type !== 'tool_use') return;
    var n = String(b.name || ''), inp = b.input || {};
    if (NXGATE_SAVE_TOOL_.test(n) && !(n === 'poa_form' && NXGATE_READ_DO_.test(String(inp['do'] || 'status')))) did.save = 1;
    else if (NXGATE_WORK_TOOL_.test(n) && !(n === 'case_ledger' && NXGATE_READ_DO_.test(String(inp['do'] || '')))) did.work = 1;
  });
  var ctx = (job.base && job.base.context) || {};
  if (ctx.voiceTalk) return '[채팅 답 되새김 — 넥스만 보는 줄] 세무사님은 귀로 듣는다 — 오너에게 비서가 보고하듯. 일을 마치고 하는 말은 한 문장, 많아야 두 문장. 첫 문장이 답(했습니다·됩니다·안 됩니다·얼마입니다). 과정·서두·맺음말·근거 조문·근거 확인 결과·앞서 여쭌 물음은 말하지 않는다. 묻는 것은 하나만.';
  if (did.save) return '[채팅 답 되새김 — 넥스만 보는 줄] 이번 차례에 문서를 저장했다. 일을 마치고 쓰는 채팅 답은 세 줄 안: 무엇을 저장했나 한 줄, 결론이 바뀌었으면 바뀐 것만, 새로 정하실 것만. 문서에 넣은 내용·표·근거, 근거 확인·세액 대조 결과, 장부에 한 일, 앞서 여쭌 물음은 다시 적지 않는다(GAS가 화면에 따로 보인다).';
  return '[채팅 답 되새김 — 넥스만 보는 줄] 일을 마치고 쓰는 채팅 답은 첫 문장이 결론, ' + (did.work ? '세 줄' : '여섯 줄') + ' 안. 도구로 한 일의 과정·근거 확인 결과·장부에 한 일·앞서 여쭌 물음은 다시 적지 않는다.';
}
// 원래 답에서 걸린 갈래(성적에 남김)
function nxGateHits_(raw, kind, prior) {
  var ls = nxGateLines_(raw), hits = [];
  if (nxGateBodyCount_(raw, kind) > NXGATE_LIMIT_[kind]) hits.push('길이');
  if (ls.filter(nxGateIsHead_).length > (ls.some(function (l) { return /^\s*#{1,4}\s/.test(l); }) ? 0 : 2) || ls.some(function (l) { return /^\s*-{3,}\s*$/.test(l); })) hits.push('소제목');
  if (ls.filter(nxGateIsTable_).length > 5) hits.push('표');
  if (new RegExp(NXGATE_PICT_RE_.source, 'u').test(raw)) hits.push('그림 문자');
  if (NXGATE_GAS_RE_.test(raw) || (typeof NX_REPLY_LEAK_RE_ !== 'undefined' && new RegExp(NX_REPLY_LEAK_RE_.source).test(raw))) hits.push('GAS 이야기');
  if (ls.some(function (l) { return nxGateIsAsk_(l) && prior[nxGateAskKey_(l)]; })) hits.push('되풀이 물음');
  if (kind === 'talk' && nxGateTalkTidy_(raw).n) hits.push('상투어');
  return hits;
}
// GAS가 먼저 더는 것(0원) — 앞서 여쭌 물음·GAS와 주고받은 문장·꾸밈
function nxGateTidy_(raw, prior) {
  var rep = 0, lines = String(raw || '').split(/\r?\n/), out = [];
  lines.forEach(function (l) {
    if (nxGateIsAsk_(l) && prior[nxGateAskKey_(l)]) { rep++; return; }
    if (/^\s*-{3,}\s*$/.test(l)) return;
    var s = l.replace(/^(\s*)#{1,4}\s+/, '$1');
    if (NXGATE_GAS_RE_.test(s)) {
      var lead = (/^\s*([-*•]\s+|\d{1,2}[.)]\s+)/.exec(s) || [''])[0];
      var keep = nxGateSentences_(s.slice(lead.length)).filter(function (x) { return !NXGATE_GAS_RE_.test(x); });
      if (!keep.length) return;
      s = lead + keep.join(' ');
    }
    s = s.replace(NXGATE_PICT_RE_, '').replace(/\s*`?\btc_\d{6,}`?/g, '').replace(/`?updated:?\s*true`?/gi, '')
      .replace(/`?\b(apply_document_edit|save_file_to_folder|read_drive_file|list_drive_folder|case_ledger|job_lookup|lookup_statute_article)\b`?/g, function (m, w) { return NXGATE_TOOL_WORD_[w] || w; });
    if (l.trim() && !s.replace(/[*\s:：-]/g, '')) return; // 꾸밈만 남은 줄
    out.push(s);
  });
  // 물음이 다 빠졌으면 「여쭙는 것:」 같은 머리 줄도 뺀다 / 남았으면 번호를 다시 매긴다
  var left = out.filter(nxGateIsAsk_).length;
  if (rep && !left) out = out.filter(function (l) { var s = l.replace(/[*#\s]/g, ''); return !(NXGATE_ASK_LEAD_.test(s) && s.length <= 24); });
  if (rep && left) { var n = 0; out = out.map(function (l) { return nxGateIsAsk_(l) && /^\s*\d/.test(l) ? l.replace(/^(\s*)\d{1,2}([.)])/, function (m, a, b) { return a + (++n) + b; }) : l; }); }
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+([,.])/g, '$1').trim(), rep: rep };
}
// GAS가 자르기(0원) — 첫머리 한도 줄 + 새 물음. 소제목·표는 건너뛴다
function nxGateCut_(t, kind) {
  var lim = NXGATE_LIMIT_[kind], ls = nxGateLines_(t), asks = ls.filter(nxGateIsAsk_), body = [];
  if (kind === 'talk') { var tp = nxGateTalkParts_(t); return nxGateTalkText_(tp.body.slice(0, lim), tp.asks); } // 말하기: 앞 두 문장 + 물음(화면이 하나씩 묻는다)
  else for (var i = 0; i < ls.length && body.length < lim; i++) { var l = ls[i]; if (nxGateIsAsk_(l) || nxGateIsHead_(l) || nxGateIsTable_(l)) continue; if (asks.length && NXGATE_ASK_LEAD_.test(l) && l.replace(/[*\s]/g, '').length <= 24) continue; body.push(l); }
  var out = body.join(kind === 'talk' ? ' ' : '\n');
  if (asks.length) out += '\n\n정하실 것:\n' + asks.join('\n');
  return out.trim();
}
// 가벼운 AI가 줄인 글을 그대로 믿지 않는다 — 숫자가 원래 답에 다 있고, 한도 안이고, 실제로 줄었을 때만 쓴다
function nxGateAiOk_(short, base, kind) {
  var s = String(short || '').trim();
  if (!s || s.length >= base.length * 0.9) return false;
  if (nxGateBodyCount_(s, kind) > NXGATE_LIMIT_[kind] + 1) return false;
  if (nxGateLines_(s).some(function (l) { return /^\s*#{1,4}\s/.test(l) || nxGateIsTable_(l); })) return false;
  var have = nxGateNums_(base), got = nxGateNums_(s);
  for (var k in got) if (!have[k]) return false;
  var asksB = kind === 'talk' ? nxGateTalkParts_(base).asks.length : nxGateLines_(base).filter(nxGateIsAsk_).length, asksS = kind === 'talk' ? nxGateTalkParts_(s).asks.length : nxGateLines_(s).filter(nxGateIsAsk_).length;
  if (asksS > asksB) return false;
  if (asksS < asksB) return false; // [2026-12-22 2차 점검 ①] 줄이면서 세무사님께 여쭐 물음을 빠뜨리면 쓰지 않는다(GAS 자르기는 물음을 그대로 둔다)
  return true;
}
// 검문 본체(순수 함수 — 시험은 tools/nexgate-check.js). o = { kind, q, prior, aiFn }
function nxGateRun_(raw, o) {
  raw = String(raw || ''); o = o || {};
  var kind = NXGATE_LIMIT_[o.kind] ? o.kind : 'case', prior = o.prior || {};
  var res = { text: raw, hits: [], cut: '', rep: 0, kind: kind };
  if (!raw.trim() || /^\s*(\[⚡|⚠)/.test(raw)) return res;
  if (kind !== 'talk' && NXGATE_EXEMPT_Q_.test(String(o.q || ''))) { res.exempt = 1; return res; }
  res.hits = nxGateHits_(raw, kind, prior);
  if (!res.hits.length) return res;
  var td = nxGateTidy_(raw, prior), t = td.text; res.rep = td.rep;
  if (kind === 'talk') t = nxGateTalkTidy_(t).text; // 말하기: 상투어 걷고 「두 문장 + 물음」 모양으로
  var ls = nxGateLines_(t);
  var over = nxGateBodyCount_(t, kind) > NXGATE_LIMIT_[kind] || ls.filter(nxGateIsHead_).length > 2 || ls.filter(nxGateIsTable_).length > 5;
  if (over) {
    var ai = '';
    try { ai = typeof o.aiFn === 'function' ? String(o.aiFn(t, { kind: kind, limit: NXGATE_LIMIT_[kind], q: String(o.q || '') }) || '') : ''; } catch (e) { ai = ''; }
    if (ai && nxGateAiOk_(ai, t, kind)) { t = ai.trim(); res.cut = 'ai'; }
    else { t = nxGateCut_(t, kind); res.cut = 'gas'; }
  } else if (t !== raw) res.cut = 'tidy';
  if (!t.trim()) { t = raw; res.cut = ''; }
  if (res.cut === 'ai' || res.cut === 'gas') { var kc = nxGateKeepCaveats_(raw, t, kind); t = kc.text; res.caveats = kc.n; }
  res.text = t;
  return res;
}
// [2026-12-22 넥스↔GAS 2차 점검 ①] 세무사님 「권커푸배」 — 줄인 답 36개 중 27개에서 「확인 필요·추정·아직 못 했다」 단서가 빠져
//  추정이 확정처럼 보였다(예: 「…7.5만원은 초과입니다. 이 숫자는 전환율을 원문으로 확인하기 전의 개략 추정입니다」 → 뒷문장 삭제).
//  줄이는 것은 길이만 — 넥스가 붙인 단서 문장은 GAS·가벼운 AI가 지우지 못한다. 빠졌으면 원래 글자 그대로 되붙인다(최대 4문장)
var NXGATE_CAVEAT_RE_ = /(확인 ?필요|\[확인|추정|잠정|가정(하면|한|으로|입니다)|확인하지 ?못|확인 ?전|못했|하지 ?못했|아직 .{0,16}(못|않았|안 ?했|없습)|불확실|미확인|확인되지 ?않|판단 ?대기|단서)/;
function nxGateCaveatSents_(t) { return nxGateSentences_(t).filter(function (s) { return NXGATE_CAVEAT_RE_.test(s) && !nxGateIsAsk_(s) && !NXGATE_GAS_RE_.test(s); }); }
function nxGateKeepCaveats_(raw, t, kind) {
  var flat = function (s) { return String(s || '').replace(/[\s*_`]/g, ''); };
  var have = flat(t), add = [];
  nxGateCaveatSents_(raw).forEach(function (s) {
    var c = s.replace(/^\s*([-*•]\s+|\d{1,2}[.)]\s+)/, '').replace(/\*\*/g, '').trim();
    if (!c || have.indexOf(flat(c)) !== -1 || add.indexOf(c) !== -1) return;
    add.push(c);
  });
  if (!add.length) return { text: t, n: 0 };
  add = add.slice(0, 4);
  if (kind === 'talk') { var tp = nxGateTalkParts_(t); return { text: nxGateTalkText_(tp.body.concat(add.slice(0, 1)), tp.asks), n: 1 }; }
  var ls = String(t).split('\n'), at = ls.length;
  for (var i = 0; i < ls.length; i++) if (/^\s*정하실 것[:：]?\s*$/.test(ls[i]) || nxGateIsAsk_(ls[i])) { at = i; break; }
  while (at > 0 && !ls[at - 1].trim()) at--;
  var out = ls.slice(0, at).concat(add.map(function (c) { return '단서: ' + c; })).concat(at < ls.length ? [''].concat(ls.slice(at)) : []);
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), n: add.length };
}
// 가벼운 AI에게 줄여 달라고(약 4원) — 주민번호·전화·계좌 모양이 든 답은 보내지 않고 GAS가 자른다
function nxGateAi_(text, o) {
  if (typeof cxMask_ === 'function' && cxMask_(text) !== text) return '';
  var apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!apiKey) return '';
  var unit = o.kind === 'talk' ? '두 문장' : (o.limit + '줄');
  var sys = '너는 세무사에게 보낼 채팅 답을 줄이는 편집자다. 아래 [원래 답]을 ' + unit + ' 안으로 줄여라.\n'
    + '- 첫 문장은 결론(무엇을 했나·답이 무엇인가). 그다음은 바뀐 핵심만.\n'
    + '- 내용을 바꾸거나 새 사실을 더하지 않는다. 숫자·날짜·조문·사람 이름은 원래 글자 그대로 쓴다.\n'
    + '- 제목·굵은 글·표·구분선·그림 문자를 쓰지 않는다. 서류에서 확인한 내용의 나열, 근거 나열, 한 일의 과정은 뺀다(문서에 이미 있다).\n'
    + '- 세무사에게 묻는 번호 물음 줄은 한 글자도 바꾸지 말고 끝에 그대로 둔다(이 줄들은 ' + unit + '에 세지 않는다).\n'
    + (o.kind === 'talk' ? '- 오너에게 비서가 말로 보고하는 답이다. 첫 문장이 답(됩니다·안 됩니다·했습니다·얼마입니다). 서두·맺음말·과정 설명·근거 조문 없이, 번호·괄호 없이 말하듯이 쓴다. 묻는 문장은 글자 그대로 끝에 한 줄씩 둔다(두 문장에 세지 않는다).\n' : '')
    + '- 줄인 답만 출력한다. 머리말·설명을 붙이지 않는다.';
  var user = (o.q ? '[세무사의 말]\n' + String(o.q).slice(0, 400) + '\n\n' : '') + '[원래 답]\n' + String(text).slice(0, 6000);
  var resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: LIGHT_MODEL, max_tokens: 700, system: sys, messages: [{ role: 'user', content: user }] }) });
  var json = JSON.parse(resp.getContentText());
  try { ai_logDirect_(json, LIGHT_MODEL, '채팅 답 줄이기', String(o.q || '').slice(0, 80)); } catch (e) {}
  if (!json || json.error) return '';
  return (json.content || []).filter(function (b) { return b && b.type === 'text'; }).map(function (b) { return b.text; }).join('\n').trim();
}
// 회색 GAS 줄 — 넥스가 말로 옮기던 것을 GAS가 직접 보인다
function nxGateGasLine_(job, r) {
  var parts = [], bad = false;
  (job.actions || []).forEach(function (a) {
    if (!a || a.type !== 'gas_note') return;
    if (a.cite) { parts.push('근거 확인 맞음 ' + (a.cite.ok || 0) + (a.cite.bad ? ' · 없는 근거 ' + a.cite.bad : '') + (a.cite.warn ? ' · 살필 것 ' + a.cite.warn : '')); if (a.cite.bad) bad = true; }
    if (a.citeErr) parts.push('근거 확인 못 함');
    if (a.cut && a.cut.length) { parts.push('원문을 확인하지 못해 뺀 번호: ' + a.cut.slice(0, 5).join(', ') + (a.cut.length > 5 ? ' 외 ' + (a.cut.length - 5) : '')); bad = true; }
    if (a.unread && a.unread.length) parts.push('원문을 아직 안 읽은 번호(그대로 둠): ' + a.unread.slice(0, 5).join(', ') + (a.unread.length > 5 ? ' 외 ' + (a.unread.length - 5) : ''));
    if (a.tax) { parts.push(a.tax.bad ? '세액 숫자 ' + a.tax.bad + '개가 계산 저장본에 없음' : '세액 대조 맞음'); if (a.tax.bad) bad = true; }
  });
  if (parts.length > 3) parts = parts.slice(-3);
  var cs = typeof cs_line_ === 'function' ? cs_line_(job) : ''; if (cs) { parts.push(cs); if (job.csr.err || job.csr.left) bad = true; }
  if (r.rep) parts.push('앞서 여쭌 것 ' + r.rep + '건은 그대로 남아 있음');
  if (r.cut === 'ai' || r.cut === 'gas') parts.push('긴 답을 줄였습니다');
  return { text: parts.join(' · '), bad: bad };
}
// 일감이 끝날 때 — 답을 검문하고 job.reply·job.gate를 정한다. 여기서 무슨 일이 나도 넥스 답은 그대로 나간다
function nxGateApply_(job) {
  try {
    var raw = String(job.reply || '');
    var r = nxGateRun_(raw, { kind: nxGateKind_(job), q: job.q, prior: nxGatePriorAsks_(job.messages), aiFn: nxGateAi_ });
    var g = nxGateGasLine_(job, r);
    job.gate = { k: r.kind, hits: r.hits, cut: r.cut, rep: r.rep, gas: g.text, bad: g.bad ? 1 : 0 };
    if (r.kind === 'talk') { // 말하기: 화면이 「말할 것」과 「물음」을 따로 받는다 — 물음이 둘 이상이면 하나씩 묻는다(aichat.html nxAiTalkAskQ_)
      var tp = nxGateTalkParts_(r.text);
      job.gate.say = tp.body.join(' '); job.gate.sn = tp.body.length;
      if (tp.asks.length) job.gate.asks = tp.asks.slice(0, 6);
    }
    if (r.text !== raw) { job.gate.raw = raw; job.reply = r.text; }
    nxGateCount_(r);
  } catch (e) { job.gate = { err: String(e && e.message || e).slice(0, 120) }; }
  return job.gate;
}
// 대화에 남길 것(작게) — 화면 aichat.html nxAiGateRow_가 그린다
function nxGateForMsg_(g) {
  if (!g || g.err || (!g.gas && !g.raw && g.k !== 'talk')) return undefined;
  var o = { gas: g.gas || '' };
  if (g.k === 'talk') { o.talk = 1; o.say = g.say || ''; if (g.asks) o.asks = g.asks; }
  if (g.raw) o.raw = g.raw;
  if (g.bad) o.bad = 1;
  if (g.rep) o.rep = g.rep;
  return o;
}
function nxGateStat_(stat, g) { if (stat && g && !g.err) { stat.g = (g.hits || []).length; stat.z = g.cut === 'ai' ? 1 : g.cut === 'gas' ? 2 : g.cut === 'tidy' ? 3 : 0; if (g.k === 'talk') { stat.v = 1; stat.n = g.sn || 0; } } return stat; } // v·n: 말하기 답·말한 문장 수(물음 빼고)

// ── 라. 날마다 세기(스크립트 속성 하나, 닷새 치) → 아침 브리핑 한 줄·셀프개선 장부 후보
function nxGateDays_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NXGATE_DAYS') || '{}') || {}; } catch (e) { return {}; } }
function nxGateCount_(r) {
  if (!r || r.exempt) return;
  var d = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), all = nxGateDays_(), x = all[d] || (all[d] = { n: 0, g: 0, c: 0, h: {} });
  x.n++; if (r.hits.length) { x.g++; r.hits.forEach(function (h) { x.h[h] = (x.h[h] || 0) + 1; }); } if (r.cut === 'ai' || r.cut === 'gas') x.c++;
  var keys = Object.keys(all).sort(); while (keys.length > 5) delete all[keys.shift()];
  PropertiesService.getScriptProperties().setProperty('NXGATE_DAYS', JSON.stringify(all));
}
function nxGateDayBad_(x) { return !!(x && x.n >= 5 && x.g / x.n > 0.3); }
function nxGate_briefLine_() {
  var y = Utilities.formatDate(new Date(Date.now() - 86400000), 'Asia/Seoul', 'yyyy-MM-dd'), x = nxGateDays_()[y];
  if (!nxGateDayBad_(x)) return '';
  var top = Object.keys(x.h || {}).sort(function (a, b) { return x.h[b] - x.h[a]; }).slice(0, 2).map(function (k) { return k + ' ' + x.h[k]; }).join('·');
  return '넥스 답 검문 — 어제 답 ' + x.n + '개 중 ' + x.g + '개가 걸림(' + top + ' · 줄인 것 ' + x.c + '개)';
}
// 사흘 내리 30%를 넘으면 셀프개선 장부에 한 줄(SelfImprove.js si_cands_가 부른다)
function nxGate_siCand_() {
  var all = nxGateDays_(), days = [1, 2, 3].map(function (i) { return all[Utilities.formatDate(new Date(Date.now() - i * 86400000), 'Asia/Seoul', 'yyyy-MM-dd')]; });
  if (!days.every(nxGateDayBad_)) return null;
  var n = 0, g = 0; days.forEach(function (x) { n += x.n; g += x.g; });
  return { src: '넥스 답 검문', fp: 'nxgate:over30', text: '넥스 채팅 답이 사흘 내리 검문에 30% 넘게 걸림(답 ' + n + '개 중 ' + g + '개) — 지시문·차례별 한도·되새김을 다시 볼 것', who: 'Claude', pri: 2, effect: '하루 걸린 답 30% 아래' };
}
