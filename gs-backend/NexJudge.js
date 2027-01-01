// ═══════════════════════════════════════════════════════════════
// 판단팀 [2026-12-30 비용] — 세무사님 「반드시 비싼 AI를 써야 하는 업무만 비싼 AI가 맡도록」 → 「판단팀 만들어 시험」
//  싼 AI가 서류·조회·계산·글을 하고, 갈린 판단만 쪽지 한 장(judge_slip)으로 판단팀에 넘긴다. 판단팀은 도구 없이 쪽지만 읽고 한 번 답한다.
//  [2026-12-31] 실제 일에도 — 업무지시(세금 팀·조정팀)와 사건 담당자가 일하는 자리에서 바로 쓴다(jt_on_). 끄려면 스크립트 속성 NX_JUDGE = 끄기. 「두 답 견주기」(SelfImprove.js) 시험은 그대로
//   ① 쪽지의 사실은 이 일에서 도구가 준 원문에 그대로 있는 것만 받는다(금액·날짜까지 GAS가 대조) ② 쪽지는 한 일에 셋까지
//   ③ 보고에 판단팀의 결론 글이 그대로 있어야 하고, 도구 결과에 없는 금액이 있으면 한 번 돌려보낸다
// ═══════════════════════════════════════════════════════════════
var JT_TEAMS_ = ['transfer']; // 자리 번호(OrgSync.js og_nm_)
var JT_OPEN_ = ' review stock value book bank '; // [2027-01-01 자문·판단 지침 10절] 세목 도구는 없지만 쪽지는 쓰는 자리
var JT_MAX_ = 3, JT_CHARS_ = 14000, JT_OUT_ = 6000;
// 비싼 AI만 할 일 열 가지(계획서 「팀장 업무 분석」)
var JT_KIND_ = {
  '1': { n: '서류로 풀리지 않는 요건 판정' }, '2': { n: '대안과 권하는 안' }, '3': { n: '평가 방법이 갈릴 때의 의견' }, '4': { n: '큰돈의 성격' }, '5': { n: '쟁점과 다툴 길' },
  '6': { n: '주장과 반박' }, '7': { n: '선례와 우리 사실 맞대기' }, '8': { n: '과세관청 눈으로 반박' }, '9': { n: '검토서 판단 문단' }, '10': { n: '팀끼리 엇갈린 결론' }
};
// [2026-12-31] 쓰는 AI는 업무분장표에 적힌 판단 자리의 AI다 — 표를 고치시면 따라간다(예전에는 세 가지만 표대로였다). 표를 못 읽으면 기본 모델
function jt_model_() { var ai = ''; try { ai = (or_teamByName_(og_nm_('judge')) || {}).ai || ''; } catch (e) {} return or_markOf_(ai) === 'high' ? HIGH_MODEL : DEFAULT_MODEL; }
function jt_tool_() {
  return { name: 'judge_slip', description: og_nm_('judge') + '에 판단 하나를 맡긴다(한 일에 ' + JT_MAX_ + '번까지). 서류에 답이 있거나 계산기·판정 도구로 풀리는 것은 맡기지 않는다. ' + og_nm_('judge') + '은 이 쪽지만 본다 — 필요한 사실과 조문·선례를 빠짐없이 넣는다. '
    + 'facts의 quote는 이 일에서 도구가 돌려준 글을 글자 그대로 옮긴다(다르면 받지 않는다). 금액은 「억·만」 없이 숫자로 적는다.',
    input_schema: { type: 'object', properties: {
      kind: { type: 'string', enum: Object.keys(JT_KIND_), description: Object.keys(JT_KIND_).map(function (k) { return k + ' ' + JT_KIND_[k].n; }).join(' / ') },
      question: { type: 'string', description: '정할 것 하나' },
      facts: { type: 'array', items: { type: 'object', properties: { fact: { type: 'string' }, source: { type: 'string', description: '서류 이름·쪽 또는 도구 이름' }, quote: { type: 'string', description: '원문 그대로(12자 이상)' } }, required: ['fact', 'source', 'quote'] } },
      laws: { type: 'array', items: { type: 'object', properties: { name: { type: 'string', description: '조문·예규·판례 번호' }, quote: { type: 'string', description: '도구가 준 글 그대로' } }, required: ['name', 'quote'] } },
      unknown: { type: 'array', items: { type: 'string' }, description: '확인하지 못한 것' },
      options: { type: 'array', items: { type: 'string' }, description: '갈리는 답들' },
      gemini: { type: 'array', items: { type: 'string' }, description: '제미나이 의견' }
    }, required: ['kind', 'question', 'facts'] } };
}
// 이 자리에 쪽지 도구를 주나 — 총괄실장 접수·견주기 시험에는 주지 않는다
function jt_on_(body) {
  if (!body || body.desk || body.forceWrapUp || (typeof NX_CMP_ !== 'undefined' && NX_CMP_)) return false;
  try { if (String(PropertiesService.getScriptProperties().getProperty('NX_JUDGE') || '') === '끄기') return false; } catch (e) {}
  if (body.order) { var t = or_teamTools_(body.order.team); return body.order.team === og_nm_('coord') || !!(t && t.own) || JT_OPEN_.indexOf(' ' + og_idOf_(body.order.team) + ' ') >= 0; }
  var c = body.context || {}; return !!(c.aiPanel && c.linkedCase && c.linkedCase.id);
}
function jt_line2_(body) {
  return jt_on_(body) ? '- 사실과 조문을 다 모으고도 세법 판단이 갈리면 스스로 정하지 말고 judge_slip으로 ' + og_nm_('judge') + '에 한 번 묻는다. 어느 쪽인지에 따라 결론이나 세액이 달라질 때만이다. 매뉴얼에 대표께 여쭐 것으로 적힌 것은 그 의견을 붙여 대표께 여쭌다. 서류나 계산 도구로 풀리는 것은 묻지 않는다. 받은 결론은 글자 그대로 옮기고 반대로 볼 점과 더 확인할 것도 함께 알린다. 마지막 결정은 대표가 하신다.\n' : '';
}
function jt_run_(input, body) {
  var c = (body.context && body.context.linkedCase) || {};
  return jt_ask_(input, body.messages, body.jslip || (body.jslip = {}), { kind: '판단 쪽지', team: og_nm_('judge'), caseId: String(c.id || ''), caseName: String(c.name || ''), q: String(input.question || '').slice(0, 80) });
}
var JT_PREP_ = '\n\n■ 이번 일에서 일하는 법(위 매뉴얼보다 먼저)\n'
  + '- 당신은 준비를 맡는다: 서류 읽기, 조회, 계산기, 표와 글 정리. 서류·판정 도구·계산기로 풀리는 것은 스스로 끝낸다.\n'
  + '- 사실과 조문을 다 모으고도 답이 갈리는 것만 judge_slip으로 {{judge}}에 맡긴다. 갈리는 것이 없으면 맡기지 않는다. 스스로 정하지 않는다.\n'
  + '- {{judge}}이 준 「결론」 글은 보고의 그 자리에 글자 그대로 옮기고, 까닭·반대로 볼 점·더 확인할 것도 줄이거나 바꾸지 않는다. {{judge}}에 맡겼다는 말은 보고에 쓰지 않는다.\n'
  + '- 세액은 calculate_ 도구로 낸다. 금액은 도구가 준 숫자 그대로 옮긴다(암산하지 않는다).';
var JT_SYS_ = '너는 세무사 사무실의 {{judge}}이다. 쪽지 한 장만 보고 물음 하나에 답한다. 도구는 없다.\n'
  + '- 쪽지에 적힌 사실만 쓴다. 없는 사실은 지어내지 않고 「더 확인할 것」에 적는다.\n'
  + '- 조문·예규·판례 번호는 쪽지에 있는 것만 적는다. 쪽지에 없는 근거가 필요하면 무엇을 찾아야 하는지만 적는다.\n'
  + '- 세액을 셈하지 않는다. 쪽지에 없는 금액을 적지 않는다.\n'
  + '- 확실하지 않으면 잠정이라고 하고, 무엇이 밝혀지면 결론이 바뀌는지 적는다.\n'
  + '아래 네 줄 머리를 그대로 쓰고 다른 글은 붙이지 않는다.\n결론: (한두 문장)\n까닭: (쪽지의 사실과 근거를 짚어서)\n반대로 볼 점: (가장 센 반박과 그에 대한 답)\n더 확인할 것: (없으면 「없음」)';

// ---------- 대조 ----------
function jt_flat_(s) { return String(s == null ? '' : s).replace(/\\+[nrt]/g, '').replace(/[\s\\]+/g, ''); }
var JT_GEM_ = /■ 제미나이 자문\(의견일 뿐이다\)[\s\S]*?\n\n위 글은 대표의 지시를/; // 제미나이의 말은 사실의 근거가 아니다
// 이 일에서 도구가 돌려준 글(판단팀·제미나이 답은 빼고)과 지시 글
function jt_corpus_(msgs) {
  const names = {}, out = [];
  (msgs || []).forEach(function (m, i) {
    if (typeof m.content === 'string') { if (i === 0) out.push(m.content.replace(JT_GEM_, '')); return; }
    (m.content || []).forEach(function (b) {
      if (!b) return;
      if (b.type === 'tool_use') names[b.id] = b.name;
      if (i === 0 && b.type === 'text') out.push(String(b.text || '').replace(JT_GEM_, ''));
      if (b.type === 'tool_result' && !/^(judge_slip|work_order|gemini_ask)$/.test(names[b.tool_use_id] || '')) out.push(typeof b.content === 'string' ? b.content : (b.content || []).map(function (x) { return x.text || ''; }).join('\n'));
    });
  });
  const raw = out.join('\n');
  return { text: jt_flat_(raw) + '\n' + jt_flat_(caseProcAiMask_(raw)), nums: jt_nums_(raw, true) }; // AI는 가린 글을 보고 옮긴다
}
// 금액으로 볼 숫자(다섯 자리 이상, 또는 쉼표가 든 것) — 날짜·번호(하이픈으로 이어진 것)는 뺀다
function jt_nums_(s, map) {
  const l = (String(s || '').match(/[\d*●-]*\d[\d,]*[\d*●-]*/g) || []).map(function (x) { return x.replace(/,+$/, ''); })
    .filter(function (x) { return !/[*●-]/.test(x) && (/\d,\d{3}/.test(x) || /^\d{5,}$/.test(x)); }).map(function (x) { return x.replace(/,/g, '').replace(/^0+(?=\d)/, ''); });
  if (!map) return l.filter(function (x, i) { return l.indexOf(x) === i; });
  const o = {}; l.forEach(function (x) { o[x] = 1; }); return o;
}
function jt_loose_(text, corpus) { return jt_nums_(text).filter(function (n) { return !corpus.nums[n]; }); } // 도구 결과에 없는 금액
function jt_dates_(s) { return (String(s || '').match(/\d{4}\s*[-.년\/]\s*\d{1,2}\s*[-.월\/]\s*\d{1,2}/g) || []).map(function (x) { return x.split(/\D+/).filter(Boolean).map(Number).join('-'); }); }
function jt_bad_(i, corpus) { // 쪽지가 틀린 까닭들. 없으면 []
  const bad = [], kind = String(i.kind || '');
  if (!JT_KIND_[kind]) bad.push('kind는 1~10');
  if (String(i.question || '').trim().length < 5) bad.push('question이 비었다');
  if (!Array.isArray(i.facts) || !i.facts.length) bad.push('facts가 비었다');
  const at = function (q) { q = jt_flat_(q); return q.length >= 8 && corpus.text.indexOf(q) !== -1; };
  (Array.isArray(i.facts) ? i.facts : []).forEach(function (f, n) {
    f = f || {}; const who = '사실 ' + (n + 1) + ': ', q = String(f.quote || '');
    if (!at(q)) { bad.push(who + 'quote가 도구가 준 글에 그대로 있지 않다'); return; }
    if (/\d\s*(억|천만|백만|만)\s*원?/.test(String(f.fact || ''))) bad.push(who + '금액을 숫자로 적는다');
    const inQ = jt_nums_(q, true), dq = jt_dates_(q);
    const no = jt_nums_(f.fact).filter(function (x) { return !inQ[x]; }).concat(jt_dates_(f.fact).filter(function (d) { return dq.indexOf(d) === -1; }));
    if (no.length) bad.push(who + 'quote에 없는 금액·날짜 ' + no.join(', '));
  });
  (Array.isArray(i.laws) ? i.laws : []).forEach(function (f, n) { if (!f || !at(f.quote)) bad.push('근거 ' + (n + 1) + ': quote가 도구가 준 글에 그대로 있지 않다'); });
  const lo = jt_loose_([i.question].concat(i.unknown || [], i.options || []).join('\n'), corpus); if (lo.length) bad.push('물음·갈리는 답에 도구 결과에 없는 금액 ' + lo.join(', '));
  return bad;
}
function jt_slip_(i) {
  const l = function (h, a, f) { return Array.isArray(a) && a.length ? '\n\n■ ' + h + '\n' + a.map(function (x, n) { return (n + 1) + '. ' + f(x); }).join('\n') : ''; };
  return '■ 물음(' + JT_KIND_[String(i.kind)].n + ')\n' + i.question + l('사실', i.facts, function (f) { return f.fact + '\n   원문(' + f.source + '): ' + f.quote; }) + l('근거', i.laws, function (f) { return f.name + ': ' + f.quote; })
    + l('갈리는 답', i.options, String) + l('확인하지 못한 것', i.unknown, String) + l('제미나이의 의견(사실이나 근거가 아니다. 서는지 따져 볼 것)', i.gemini, String);
}
function jt_line_(text) { return ((/(?:^|\n)\s*결론\s*[:：]\s*([\s\S]*?)(?=\n\s*까닭\s*[:：]|$)/.exec(text) || [])[1] || '').trim(); }

// ---------- 한 번 묻기 ----------
//  s = { n: 물은 수, list: [{kind, model, c: 결론, won}], back: 보고를 돌려보낸 수 } — 부르는 쪽이 저장한다. 값(원)은 s.won에 더한다
function jt_ask_(input, msgs, s, meta) {
  if ((s.n || 0) >= JT_MAX_) return JSON.stringify({ ok: false, error: '판단은 한 일에 ' + JT_MAX_ + '번까지다. 남은 것은 「더 확인할 것」으로 보고한다' });
  const cor = jt_corpus_(msgs), bad = jt_bad_(input, cor);
  if (bad.length) { s.no = (s.no || 0) + 1; return JSON.stringify({ ok: false, error: '쪽지를 받지 않았다', 고칠것: bad.slice(0, 10) }); }
  const slip = jt_slip_(input);
  if (slip.length > JT_CHARS_) return JSON.stringify({ ok: false, error: '쪽지가 너무 길다(' + slip.length + '자). ' + JT_CHARS_ + '자 안으로 — 물음에 필요한 사실만' });
  const model = jt_model_(String(input.kind));
  s.n = (s.n || 0) + 1;
  const r = caseProcAiCall_(model, og_tx_(JT_SYS_), null, [{ role: 'user', content: slip }], JT_OUT_, 'medium', meta);
  if (r.error) return JSON.stringify({ ok: false, error: og_nm_('judge') + '이 답하지 못했다: ' + String(r.error).slice(0, 200) });
  s.won = (s.won || 0) + (r.won || 0);
  const t = caseProcAiText_(r.json), c = jt_line_(t);
  if (!c || (r.json.stop_reason && r.json.stop_reason !== 'end_turn')) return JSON.stringify({ ok: false, error: og_nm_('judge') + '의 답이 끝까지 오지 않았다. 이 판단은 「더 확인할 것」으로 보고한다' });
  (s.list || (s.list = [])).push({ kind: String(input.kind), model: model, c: c, won: r.won || 0 });
  const lo = jt_nums_(t).filter(function (n) { return !jt_nums_(slip, true)[n]; });
  return JSON.stringify({ ok: true, 판단: t, 안내: '결론은 글자 그대로 보고에 옮긴다' + (lo.length ? '. 쪽지에 없던 숫자가 있다(쓰지 않는다): ' + lo.join(', ') : '') });
}
// 보고를 받기 전에 — 돌려보낼 까닭. 한 번만 돌려보낸다(두 번째는 받고, 남은 것은 결과표의 수로 보인다)
function jt_report_(input, msgs, s) {
  if (s.back) return '';
  const res = String(input.result || ''), f = jt_flat_(res), miss = (s.list || []).filter(function (x) { return f.indexOf(jt_flat_(x.c)) === -1; }), lo = jt_loose_(res, jt_corpus_(msgs));
  if (!miss.length && !lo.length) return '';
  s.back = 1;
  return JSON.stringify({ ok: false, error: (miss.length ? og_nm_('judge') + '의 결론이 글자 그대로 들어 있지 않다: 「' + miss.map(function (x) { return x.c; }).join('」 「') + '」. ' : '') + (lo.length ? '도구 결과에 없는 금액이 있다: ' + lo.slice(0, 10).join(', ') + ' — 도구가 준 숫자로 고치거나 뺀다. ' : '') + '고쳐서 결과 전체를 다시 보고한다' });
}

// ---------- [2027-01-01] 제미나이의 법령 답을 받은 일 — 반박마다 받았는지 버렸는지를 적어야 보고가 끝난다 ----------
//  지침 3·4절: 원문에 없으면 팀이 버린다. 원문은 있는데 결론이 바뀔 반박을 버리려면 해석이 걸린 것이니 판단팀에 묻는다
function jt_gemLaw_(msgs) {
  return (msgs || []).some(function (m, i) {
    var a = typeof (m && m.content) === 'string' ? [m.content] : ((m && m.content) || []).map(function (b) { return b && m.role === 'user' ? (b.type === 'text' ? b.text : typeof b.content === 'string' ? b.content : '') : ''; });
    return m && m.role === 'user' && a.some(function (t) { t = String(t || ''); return /^\{"ok":true[^\n]*"법령":1/.test(t) || /검토서 반박 — GAS 자동/.test(t) || (i === 0 && JT_GEM_.test(t) && t.indexOf(GM_SRC_) >= 0); });
  });
}
// { err } 돌려보낼 까닭 · { text } 결과 끝에 붙일 것. 두 번 돌려보낸 뒤에는 받고, 못 지킨 것을 결과에 적는다
function jt_gem_(input, body) {
  if (!jt_gemLaw_(body.messages)) return {};
  var s = body.jslip || (body.jslip = {}), up = gm_mode_(body.order) === 'up', open = jt_on_(body), bad = [], slip = (s.list || []).length > 0;
  var g = (Array.isArray(input.gem) ? input.gem : []).filter(function (x) { return x && String(x.point || '').trim(); }).slice(0, 20);
  if (!g.length) bad.push('제미나이의 법령 답을 받았는데 gem이 비었다. 반박마다 point, source, changes, take, why를 적는다. 반박이 없었으면 point에 「반박 없음」을 적는다');
  g.forEach(function (x, n) {
    if (/^반박\s?없음/.test(x.point)) return; var w = '반박 ' + (n + 1) + ': ';
    if (String(x.why || '').trim().length < 5) bad.push(w + 'why(까닭)가 없다');
    if (['있음', '없음', '다름', '확인 못 함'].indexOf(x.source) < 0) bad.push(w + 'source는 있음·없음·다름·확인 못 함 가운데 하나');
    else if (x.take && x.source !== '있음') bad.push(w + '원문에서 확인하지 못한 것은 받아들이지 못한다. 원문을 열거나 [확인 필요]로 남긴다');
    else if (open && !slip && x.changes && x.source === '있음' && (!x.take || up)) bad.push(w + (up ? '능력 우선이라 결론이 바뀔 반박은 모두 ' : '원문은 있는데 결론이 바뀔 반박을 버리려면 ') + 'judge_slip으로 ' + og_nm_('judge') + '에 먼저 묻는다(gemini 칸에 그 반박을 적는다)');
  });
  if (bad.length && (s.gback || 0) < 2) { s.gback = (s.gback || 0) + 1; return { err: bad.slice(0, 8).join(' / ') + '. 고쳐서 결과 전체를 다시 보고한다' }; }
  var n = function (f) { return g.filter(f).length; }, real = g.filter(function (x) { return !/^반박\s?없음/.test(x.point); });
  if (!s.gcnt) { s.gcnt = 1; gm_count_({ n: 1, take: real.filter(function (x) { return x.take; }).length, drop: real.filter(function (x) { return !x.take; }).length, slip: slip ? 1 : 0 }); }
  return { text: '\n\n[제미나이 반박을 다룬 것]\n' + (real.length ? real.map(function (x) { return '- ' + (x.take ? '받음' : '버림') + ' · 원문 ' + (x.source || '모름') + (x.changes ? ' · 결론이 바뀜' : '') + ' — ' + String(x.point).replace(/\s+/g, ' ').slice(0, 160) + ' (' + String(x.why || '까닭을 적지 않음').replace(/\s+/g, ' ').slice(0, 200) + ')'; }).join('\n') : g.length ? '- 반박 없음' : '- 적지 않음') + (bad.length ? '\n⚠ 지침대로 마치지 못한 것: ' + bad.slice(0, 5).join(' / ') : '') };
}
