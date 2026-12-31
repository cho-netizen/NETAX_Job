// 조직 문서 연동 [2026-12-31] — 세무사님 「모든 것이 동시에 연동되어 하나를 고치면 자동으로 함께 고쳐지는 시스템을 갖추라」
//  업무분장표·조직도·팀 매뉴얼에 함께 적힌 것(AI·맡는 일·내놓는 것·넘길 곳)은 어디를 고치셔도 나머지가 따라 바뀐다. AI를 쓰지 않는다(0원).
//  · 기준 파일(_조직연동_기준.json)에 마지막으로 맞춘 값이 있다 — 그 값과 달라진 곳이 「고치신 곳」이다. 이 파일이 없으면 아무것도 하지 않는다(켜는 스위치)
//  · 두 곳을 서로 다르게 고치셨으면 어느 쪽도 바꾸지 않고 알린다. 표가 깨져 보이면 멈추고 알린다. 덮어쓰기 앞에 옛 판을 _이전판에 둔다
//  · 화면 이름이 바뀌면 OG_RENAME_(tools/org-names.js가 저절로 더함)을 매뉴얼의 「」 이름에 옮긴다
var OG_BASE_ = '_조직연동_기준.json', OG_TABLE_ = '넥스_업무분장표', OG_ORG_ = '넥스_조직도', OG_MAN_ = '넥스_팀매뉴얼_', OG_KEYS_ = ['ai', 'work', 'out', 'no'];
var OG_KO_ = { ai: 'AI', work: '맡는 일', out: '내놓는 것', no: '넘길 곳' }, OG_EVERY_MS_ = 5 * 60000;

function og_split_(s, sep) {
  var a = [], d = 0, cur = '';
  String(s || '').split('').forEach(function (ch) { if (ch === '(') d++; if (ch === ')') d = Math.max(0, d - 1); if (ch === sep && !d) { a.push(cur); cur = ''; } else cur += ch; });
  return a.concat(cur).map(function (x) { return x.trim(); }).filter(Boolean);
}
function og_norm_(k, s) { return k === 'ai' ? String(s || '').replace(/\s+/g, '') : og_split_(s, k === 'no' ? '/' : ',').join(k === 'no' ? ' / ' : ', ').replace(/\s+/g, ' '); }
function og_mark_(ai) { return ai ? '[GAS+' + ai + ']' : '[GAS]'; }
function og_aiIn_(s) { var m = /\[GAS(?:\+([^\]]+))?\]/.exec(String(s || '')); return m ? (m[1] || '').trim() : null; }

// ---------- 업무분장표 ----------
function og_rows_(md, fn) { // 자리 표의 줄마다 fn(이름, 칸들, 줄 번호, 부서)
  var dept = '';
  String(md).split('\n').forEach(function (line, i) {
    var h = /^##\s+(.+?)\s*(\[.*)?$/.exec(line.trim()); if (h) { dept = /부$|. 직속$/.test(h[1]) ? h[1] : ''; return; }
    if (!dept || line.charAt(0) !== '|') return;
    var c = line.trim().replace(/^\||\|$/g, '').split('|').map(function (x) { return x.trim(); });
    if (c.length !== 4 || c[0] === '자리' || /^:?-+:?$/.test(c[0])) return;
    fn(c[0].replace(/\*\*/g, '').replace(/\s*\[.*$/, '').trim(), c, i, dept);
  });
}
function og_seats_(md) {
  var out = {};
  og_rows_(md, function (nm, c, i, dept) { if (!out[nm]) out[nm] = { dept: dept, ai: og_aiIn_(c[0]), work: og_norm_('work', c[1]), out: og_norm_('out', c[2]), no: og_norm_('no', c[3]) }; });
  return out;
}
function og_setSeat_(md, name, v) {
  var l = String(md).split('\n');
  og_rows_(md, function (nm, c, i) { if (nm === name) l[i] = '| ' + nm + ' ' + og_mark_(v.ai) + ' | ' + v.work + ' | ' + v.out + ' | ' + v.no + ' |'; });
  return l.join('\n');
}

// ---------- 팀 매뉴얼 ----------
function og_sec_(md, n) { var m = new RegExp('(^|\\n)## ' + n + '\\. [^\\n]*\\n([\\s\\S]*?)(?=\\n## |$)').exec(md); return m ? { at: m.index + m[0].length - m[2].length, body: m[2] } : null; }
function og_bul_(body) { var a = []; String(body).split('\n').some(function (l) { if (/^- /.test(l)) { a.push(l.slice(2).trim()); return false; } return a.length > 0; }); return a; } // 첫 묶음만
function og_man_(md) {
  var s1 = og_sec_(md, 1), s6 = og_sec_(md, 6), o = /\n- 내놓는 것:[ \t]*([^\n]*)/.exec(md);
  return { ai: og_aiIn_(String(md).split('\n')[0]), work: s1 ? og_norm_('work', og_bul_(s1.body).join(', ')) : null, no: s6 ? og_norm_('no', og_bul_(s6.body).join(' / ')) : null, out: o ? og_norm_('out', o[1].replace(/\.\s*$/, '')) : null };
}
function og_setBul_(md, n, items) {
  var s = og_sec_(md, n), l, i, j; if (!s) return md;
  l = s.body.split('\n'); i = 0; while (i < l.length && !/^- /.test(l[i])) i++; j = i; while (j < l.length && /^- /.test(l[j])) j++;
  return md.slice(0, s.at) + l.slice(0, i === l.length ? 0 : i).concat(items.map(function (x) { return '- ' + x; }), l.slice(i === l.length ? 0 : j)).join('\n') + md.slice(s.at + s.body.length);
}
function og_setMan_(md, k, v) {
  if (k === 'ai') { var i = md.indexOf('\n'); return md.slice(0, i).replace(/\[GAS[^\]]*\]/, og_mark_(v)) + md.slice(i); }
  if (k === 'out') return md.replace(/(\n- 내놓는 것:[ \t]*)[^\n]*/, function (m, a) { return a + v; });
  return og_setBul_(md, k === 'work' ? 1 : 6, og_split_(v, k === 'no' ? '/' : ','));
}

// ---------- 조직도 — 업무분장표에서 통째로 다시 그린다. AI 칸을 여기서 고치셔도 받는다 ----------
function og_orgAi_(md) {
  var out = {};
  String(md || '').split('\n').forEach(function (l) { if (l.charAt(0) !== '|') return; var c = l.trim().replace(/^\||\|$/g, '').split('|').map(function (x) { return x.trim(); }), a = og_aiIn_(c[c.length - 1]); if (a !== null && (c.length === 3 || c.length === 4)) out[c.length === 4 ? c[2] : c[0]] = a; });
  return out;
}
// AI 이름의 뜻 — 조직도 문서와 「주간」 화면이 함께 쓴다. 클로드 API는 지금 쓰는 모델 이름을 설정(Code.js·AiLeadLive.js)에서 읽어, 모델을 바꾸면 설명도 따라 바뀐다
function og_model_(id) { var m = /^claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(String(id || '')); return m ? { opus: '오퍼스', sonnet: '소넷', haiku: '하이쿠', fable: '페이블' }[m[1]] + ' ' + m[2] + (m[3] ? '.' + m[3] : '') : String(id || '모델 확인 안 됨'); }
function og_aiNote_() {
  var lo = og_model_(typeof CASEPROC_AI_LIGHT_MODEL_ === 'undefined' ? '' : CASEPROC_AI_LIGHT_MODEL_), mid = og_model_(typeof DEFAULT_MODEL === 'undefined' ? '' : DEFAULT_MODEL), hi = og_model_(typeof HIGH_MODEL === 'undefined' ? '' : HIGH_MODEL);
  return [['내, 외', '내는 넥스 안에서 바로 부르는 API, 외는 넥스 밖의 앱. 뒤의 저, 중, 고는 모델의 값'], ['GAS', '구글 서버에서 도는 프로그램. AI가 아니며 AI 비용이 없음'], ['클내저', '클로드 API ' + lo + '(넥스). 값싼 모델'], ['클내중', '클로드 API ' + mid + '(넥스). 기본 모델'], ['클내고', '클로드 API ' + hi + '(넥스). 셋 가운데 가장 비싼 모델'],
    ['클외저', '클로드 앱 저가 모델. PC 밤 작업을 저가 모델로 따로 돌릴 때 씀'], ['클외중', '클로드 앱 중가 모델. PC 밤 작업을 중가 모델로 따로 돌릴 때 씀'], ['클외고', '클로드 앱 고가 모델. PC 밤 작업이 함'],
    ['젬외', '구글 워크스페이스에 포함되어 따로 돈이 들지 않는 제미나이 앱. 일에 맞춰 헬륨(저, 일상용), 네온(중, 깊은 분석), 카본(고, 복잡한 작업)을 골라 씀. 붙여 넣을 글을 넥스가 마련하고 대표가 답을 올림'], ['젬웤', '구글 워크스페이스 자동 흐름의 제미나이'], ['젬내무', '제미나이 무료 API']];
}
var OG_AINOTE_ = '표시는 업무지시를 맡겼을 때 쓰는 AI입니다. [GAS]만 적힌 자리는 날마다 하는 일을 AI 없이 하고, 업무지시를 맡기시면 클내중과 같은 모델로 합니다. 제미나이 자리(젬외, 젬웤, 젬내무)도 사건이 딸렸거나 고객을 알아볼 말이 있으면 제미나이에 보내지 않고 클내중과 같은 모델로 합니다. 제미나이 표시 뒤에 클내저를 함께 적으시면(예: 젬내무+클내저) 그때는 클내저로 합니다.';
function og_orgMake_(seats) {
  var n = Object.keys(seats), top = n.filter(function (x) { return seats[x].dept === '대표 직속'; }), sub = n.filter(function (x) { return top.indexOf(x) < 0 && / 직속$/.test(seats[x].dept); }), team = n.filter(function (x) { return top.indexOf(x) < 0 && sub.indexOf(x) < 0; }), dp = [], sd = [];
  sub.forEach(function (x) { if (sd.indexOf(seats[x].dept) < 0) sd.push(seats[x].dept); }); // [2026-12-31] 세무사님 「이 두개의 팀은 총괄실장의 직속팀이다」 — 업무분장표의 「## ○○ 직속」을 그대로 따른다
  var tbl = function (l) { return '\n\n| 자리 | 맡는 일 | 조합 |\n|---|---|---|\n' + l.map(function (x) { return '| ' + x + ' | ' + og_split_(seats[x].work, ',').slice(0, 3).join(', ') + ' | ' + og_mark_(seats[x].ai) + ' |'; }).join('\n'); };
  team.forEach(function (x) { if (dp.indexOf(seats[x].dept) < 0) dp.push(seats[x].dept); });
  return '# 넥스 조직도 — 대표 아래 자리 ' + n.length + '개와 자리마다 붙인 [GAS+AI] 조합\n\n'
    + '> 업무분장표에서 저절로 그려집니다. 자리의 AI는 여기서 고치셔도 업무분장표와 매뉴얼이 함께 바뀝니다. 세액이나 사건 처리 지침은 아닙니다.\n\n관련 문서: 넥스_업무분장표.md, 넥스_위임전결규정.md\n\n'
    + '자리 ' + n.length + '개는 대표 직속 ' + top.length + (sd.length ? '개, ' : '개와 ') + sd.map(function (d) { return d + ' ' + sub.filter(function (x) { return seats[x].dept === d; }).length + '개, '; }).join('') + '부서 ' + dp.length + '개의 팀 ' + team.length + '개입니다. 부서 자리는 GAS만으로 진행을 챙기며, 이 수에 넣지 않았습니다.\n\n'
    + '## 말씀이 가는 길\n\n- 사건에 연결된 말씀: 그 사건 담당자가 바로 받습니다.\n- 사건 없는 말씀: ' + og_nm_('chief') + '이 받아 맞는 팀에 그대로 맡깁니다.\n- 큰일, 막힌 일, 엇갈린 일: ' + og_nm_('coord') + '이 정합니다.\n- 세법 쟁점이 갈릴 때: ' + og_nm_('judge') + '에 쪽지로 한 번 묻습니다.\n- 마지막 결정: 대표가 하십니다.\n\n'
    + '## 대표 직속' + tbl(top) + sd.map(function (d) { return '\n\n## ' + d + tbl(sub.filter(function (x) { return seats[x].dept === d; })); }).join('')
    + '\n\n## 부서\n\n| 부서 | 부서 조합 | 팀 | 팀 조합 |\n|---|---|---|---|\n' + team.map(function (x) { return '| ' + seats[x].dept + ' | [GAS] | ' + x + ' | ' + og_mark_(seats[x].ai) + ' |'; }).join('\n')
    + '\n\n## 조합에 쓰인 AI 이름\n\n| 이름 | 뜻 |\n|---|---|\n' + og_aiNote_().map(function (x) { return '| ' + x[0] + ' | ' + x[1] + ' |'; }).join('\n') + '\n\n' + OG_AINOTE_ + '\n';
}

// ---------- 맞추기 — 글만 받아 글만 돌려준다(드라이브에 닿지 않음) ----------
// f = { table, org, rule, man: { 팀: 글 } }, base = { seats, ren, mans, lines } → { f, base, notes, did, names: { 옛: 새 }, made: [팀] } 또는 { stop: 까닭 }
function og_plan_(f0, base0, renames, moves) {
  var nm0 = og_renameFind_(f0, base0), f = nm0.f, base = nm0.base, pre = { notes: nm0.notes, did: nm0.did };
  var now = og_seats_(f.table), old = base.seats, names = Object.keys(now), gone = Object.keys(old).filter(function (x) { return !now[x]; });
  if (!names.length || gone.length > 2) return { stop: '업무분장표에서 자리 ' + gone.length + '개(' + gone.slice(0, 5).join('·') + ')가 보이지 않습니다 — 표가 깨졌을 수 있어 아무것도 바꾸지 않았습니다' };
  var out = { table: f.table, org: f.org, rule: f.rule, man: Object.assign({}, f.man) }, nb = { seats: {}, ren: base.ren || 0 }, notes = pre.notes, did = pre.did, made = [], orgAi = og_orgAi_(f.org), clash = false;
  gone.forEach(function (x) { notes.push('「' + x + '」이 업무분장표에서 빠졌습니다' + (f.man[x] ? ' — 매뉴얼은 그대로 두었습니다' : '')); did.push(x + ' 빠짐'); });
  names.forEach(function (nm) {
    var s = now[nm], b = old[nm], v = Object.assign({}, s), m = f.man[nm] == null ? null : og_man_(f.man[nm]);
    if (!b) { did.push(nm + ' 새 자리'); if (!m) { var mk = og_manMake_(nm, s, f.man); if (mk) { out.man[nm] = f.man[nm] = mk; m = og_man_(mk); made.push(nm); notes.push('새 자리 「' + nm + '」의 매뉴얼 초안을 업무분장표로 만들어 두었습니다 — 이 팀만의 차례와 기준은 읽고 보태 주세요'); } else notes.push('새 자리 「' + nm + '」 — 매뉴얼을 두셔야 일을 받습니다'); } b = Object.assign({}, s); }
    var keep = { dept: s.dept };
    OG_KEYS_.forEach(function (k) {
      var src = [['업무분장표', s[k]]]; if (m) src.push([nm + ' 매뉴얼', m[k]]); if (k === 'ai' && orgAi[nm] !== undefined) src.push(['조직도', orgAi[nm]]);
      var bad = src.filter(function (x) { return x[1] === null || (k !== 'ai' && !x[1]); });
      if (bad.length) { notes.push(nm + '의 ' + OG_KO_[k] + '을(를) ' + bad.map(function (x) { return x[0]; }).join('·') + '에서 읽지 못해 맞추지 않았습니다'); keep[k] = b[k]; clash = true; return; }
      var ch = src.filter(function (x) { return x[1] !== b[k]; }), vals = ch.map(function (x) { return x[1]; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
      if (vals.length > 1) { notes.push(nm + '의 ' + OG_KO_[k] + '이(가) ' + ch.map(function (x) { return x[0]; }).join('와 ') + '에서 서로 다르게 고쳐졌습니다 — 하나로 정해 주세요'); keep[k] = b[k]; clash = true; return; }
      keep[k] = v[k] = vals.length ? vals[0] : b[k];
      if (ch.length && ch.length < src.length) did.push(nm + ' ' + OG_KO_[k] + '(' + ch[0][0] + '에서)');
      if (m && m[k] !== v[k]) out.man[nm] = og_setMan_(out.man[nm], k, v[k]);
    });
    nb.seats[nm] = keep;
    if (OG_KEYS_.some(function (k) { return v[k] !== s[k]; })) out.table = og_setSeat_(out.table, nm, v);
  });
  (renames || []).slice(nb.ren).forEach(function (r) { Object.keys(out.man).forEach(function (t) { var x = out.man[t].split('「' + r[0] + '」').join('「' + r[1] + '」'); if (x !== out.man[t]) { out.man[t] = x; did.push(t + ' 화면 이름 「' + r[1] + '」'); } }); });
  nb.ren = (renames || []).length;
  (moves || []).slice(base.mov || 0).forEach(function (r) { Object.keys(out.man).forEach(function (t) { var x = og_moveTo_(out.man[t], r[0], r[1], r[2]); if (x !== out.man[t]) { out.man[t] = x; did.push(t + ' 「' + r[0] + '」 자리'); } }); });
  nb.mov = (moves || []).length;
  og_same_(out, base.lines, notes, did);
  if (!clash) out.org = Object.keys(nm0.names).reduce(function (x, a) { return og_swap_(x, a, nm0.names[a]); }, og_orgMake_(og_seats_(out.table))); // 엇갈린 것이 있으면 조직도에 적으신 값을 지우지 않게 그대로 둔다
  nb.mans = Object.keys(out.man); nb.lines = og_lines_(out);
  return { f: out, base: nb, notes: notes, did: did, names: nm0.names, made: made };
}

// ---------- 자리 이름 바꾸기 — 업무분장표·조직도·매뉴얼 파일 이름(또는 첫 줄) 어디서 바꾸셔도 모두 옮긴다 ----------
function og_jong_(w) { var c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return c < 0 || c > 11171 ? -1 : c % 28; }
// 글 속 이름을 바꾼다. 받침이 달라지면 바로 뒤 토씨도 맞춘다(팀이 → 부서가)
function og_swap_(s, a, b) {
  var ja = og_jong_(a), jb = og_jong_(b), pair = [['이', '가'], ['은', '는'], ['을', '를'], ['과', '와']];
  return String(s).split(b).map(function (p) {
    var l = p.split(a); if (l.length === 1) return p;
    return l.map(function (x, i) {
      if (!i || ja < 0 || jb < 0 || !ja === !jb) return x;
      for (var k = 0; k < 4; k++) if (x.charAt(0) === pair[k][ja ? 0 : 1] && !/[가-힣]/.test(x.charAt(1))) return pair[k][jb ? 0 : 1] + x.slice(1);
      return ja && !jb && /^으로(?![가-힣])/.test(x) ? x.slice(1) : !ja && jb && jb !== 8 && /^로(?![가-힣])/.test(x) ? '으' + x : x;
    }).join(b);
  }).join(b);
}
function og_orgNames_(md) { return String(md || '').split('\n').map(function (l) { if (l.charAt(0) !== '|') return ''; var c = l.trim().replace(/^\||\|$/g, '').split('|').map(function (x) { return x.trim(); }); return og_aiIn_(c[c.length - 1]) !== null && (c.length === 3 || c.length === 4) ? c[c.length === 4 ? 2 : 0] : ''; }).filter(Boolean); }
function og_renameFind_(f, base) {
  var now = og_seats_(f.table), old = Object.keys(base.seats), cur = Object.keys(now), gone = old.filter(function (x) { return !now[x]; }), fresh = cur.filter(function (x) { return !base.seats[x]; });
  var to = {}, bad = {}, notes = [], did = [], add = function (a, b) { if (to[a] && to[a] !== b) bad[a] = to[a] + '·' + b; else to[a] = b; };
  var ok = function (n) { return /^[^\s|「」\[\](){}]{2,20}$/.test(n || ''); }, sig = function (s) { return OG_KEYS_.map(function (k) { return s[k]; }).join('|'); };
  gone.forEach(function (g) {
    var c = fresh.filter(function (n) { return now[n].dept === base.seats[g].dept && sig(now[n]) === sig(base.seats[g]); });
    if (!c.length) c = fresh.filter(function (n) { return now[n].dept === base.seats[g].dept && cur.indexOf(n) === old.indexOf(g) && cur.length === old.length && now[n].work === base.seats[g].work; });
    if (c.length === 1) add(g, c[0]);
  });
  var on = og_orgNames_(f.org); // 조직도는 줄 순서가 업무분장표와 같다
  if (on.length === old.length) old.forEach(function (g, i) { if (on[i] !== g && old.indexOf(on[i]) < 0 && !now[on[i]]) add(g, on[i]); });
  var had = base.mans || old, lost = had.filter(function (x) { return !(x in f.man); });
  Object.keys(f.man).forEach(function (k) {
    var h = /^# (\S+) 매뉴얼/.exec(f.man[k]), t = h ? h[1] : '';
    if (base.seats[k] && t && t !== k && !base.seats[t]) add(k, t); // 첫 줄을 고치심
    if (!base.seats[k] && !now[k] && base.seats[t] && lost.indexOf(t) >= 0) add(t, k); // 파일 이름을 고치심
  });
  Object.keys(to).forEach(function (a) { if (bad[a]) { notes.push('「' + a + '」의 새 이름이 ' + bad[a] + '로 서로 다릅니다 — 하나로 정해 주세요'); delete to[a]; } else if (!ok(to[a])) { notes.push('「' + to[a] + '」은 자리 이름으로 쓸 수 없습니다(빈칸·기호 없이 2~20자)'); delete to[a]; } });
  var n = Object.keys(to); if (!n.length) return { f: Object.assign({}, f, { man: Object.assign({}, f.man) }), base: base, names: {}, notes: notes, did: did };
  var sw = function (s) { return s == null ? s : n.reduce(function (x, a) { return og_swap_(x, a, to[a]); }, s); }, nf = { table: sw(f.table), org: sw(f.org), rule: sw(f.rule), man: {} };
  Object.keys(f.man).forEach(function (k) { nf.man[to[k] || k] = sw(f.man[k]); });
  var nb = JSON.parse(sw(JSON.stringify(base)));
  n.forEach(function (a) { did.push('자리 이름 ' + a + ' → ' + to[a]); });
  return { f: nf, base: nb, names: to, notes: notes, did: did };
}

// ---------- 새 자리의 매뉴얼 초안 — 업무분장표의 글과 모든 자리가 함께 쓰는 글로 ----------
function og_manMake_(nm, s, man) {
  var k = Object.keys(man)[0], c = k ? og_sec_(man[k], 8) : null; if (!c || !s.work || !s.out || !s.no) return '';
  var bl = function (v, sep) { return og_split_(v, sep).map(function (x) { return '- ' + x; }).join('\n'); };
  return '# ' + nm + ' 매뉴얼 ' + og_mark_(s.ai) + '\n\n넥스가 ' + nm + ' 일을 받을 때마다 이 글과 받은 업무지시를 함께 읽고 일합니다. 여기서 고치시면 다음 일부터 그대로 따릅니다. 지시가 이 매뉴얼과 다르면 지시를 따릅니다.\n\n'
    + '## 1. 맡는 일\n' + bl(s.work, ',') + '\n\n시작하는 때: 업무지시나 다른 팀의 부탁을 받았을 때.\n\n'
    + '## 2. 일하는 차례\n1. 지시와 사건 장부를 읽고, 무엇을 언제까지 어떤 모양으로 내놓을지 정한다.\n2. 서류와 자료를 찾아 읽는다. 없으면 「값 없음」으로 적는다.\n3. 맡는 일을 하고, 맡지 않는 일은 6절의 자리에 부탁한다.\n4. 결과와 근거, 못 한 것을 보고에 적는다.\n\n[확인 필요] 업무분장표로 만든 초안이다. 이 팀만의 차례는 아직 없다.\n\n'
    + '## 3. 지킬 기준\n- 업무분장표에 적힌 맡는 일 안에서만 한다.\n- 이 팀만의 기준이 필요하면 스스로 정하지 않고 대표께 여쭐 것으로 적는다.\n\n## 4. 하면 안 되는 것\n- 다른 팀이 맡은 일을 대신 하기\n- 확인되지 않은 것을 확인된 것처럼 적기\n\n## 5. 대표께 여쭐 때\n이 매뉴얼과 지시로 정할 수 없는 것이 있을 때.\n\n'
    + '## 6. 넘기는 곳\n' + bl(s.no, '/') + '\n\n## 7. 내놓는 것과 끝난 것으로 보는 때\n- 내놓는 것: ' + s.out + '\n- 끝난 것: 지시마다 결과와 근거를 보고에 적었을 때\n\n## 8. ' + man[k].slice(0, c.at).split('\n## 8. ').pop() + c.body.replace(/\s*$/, '\n');
}

// ---------- 화면이 다른 메뉴로 옮겨 감 — 「설정 › 점검·쓰임 「가」·「나」」에서 옮겨 간 이름만 새 자리로 ----------
function og_moveTo_(md, name, from, to) {
  var q = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), it = '「' + name + '」';
  return String(md).replace(new RegExp(q + '(의)?( ?)((?:「[^」]+」(?:\\([^)]*\\))?(?:·|와 |과 |, )?)+)', 'g'), function (m, a, sp, list) {
    if (list.indexOf(it) < 0) return m;
    var tail = (/(·|와 |과 |, )$/.exec(list) || [''])[0], l = list.match(/「[^」]+」(?:\([^)]*\))?/g), mv = l.filter(function (x) { return x.indexOf(it) === 0; }), st = l.filter(function (x) { return x.indexOf(it) !== 0; });
    return (st.length ? from + (a || '') + sp + st.join('·') + ', ' : '') + to + ' ' + mv.join('·') + tail;
  });
}

// ---------- 여러 문서에 똑같이 적힌 글 — 한 곳을 고치면 똑같은 글은 함께 바꾸고, 비슷한 글은 고칠 곳으로 알린다 ----------
function og_lineList_(s) { return String(s || '').split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 12 && !/^[|#>]/.test(x) && !/^- 내놓는 것:/.test(x); }); }
function og_docs_(f) { var d = { '업무분장표': f.table, '위임전결규정': f.rule || '' }; Object.keys(f.man).forEach(function (t) { d[t] = f.man[t]; }); return d; }
function og_lines_(f) { var o = {}, d = og_docs_(f); Object.keys(d).forEach(function (k) { o[k] = og_lineList_(d[k]); }); return o; }
function og_like_(a, b) { var g = function (s) { var o = {}, n = 0; s = s.replace(/\s+/g, ''); for (var i = 0; i < s.length - 1; i++) { o[s.substr(i, 2)] = 1; } n = Object.keys(o).length; return [o, n]; }, x = g(a), y = g(b), c = Object.keys(x[0]).filter(function (k) { return y[0][k]; }).length; return x[1] + y[1] ? 2 * c / (x[1] + y[1]) : 0; }
function og_same_(out, old, notes, did) {
  if (!old) return;
  var now = og_lines_(out), ch = {}, docs = Object.keys(now);
  docs.forEach(function (d) {
    if (!old[d]) return; var gone = old[d].filter(function (x) { return now[d].indexOf(x) < 0; }), add = now[d].filter(function (x) { return old[d].indexOf(x) < 0; });
    gone.forEach(function (g) { var b = add.map(function (a) { return [og_like_(g, a), a]; }).sort(function (x, y) { return y[0] - x[0]; })[0]; if (b && b[0] >= 0.5) { add.splice(add.indexOf(b[1]), 1); (ch[g] = ch[g] || []).push([d, b[1]]); } });
  });
  Object.keys(ch).forEach(function (g) {
    var to = ch[g].map(function (x) { return x[1]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }), at = ch[g].map(function (x) { return x[0]; });
    var same = docs.filter(function (d) { return at.indexOf(d) < 0 && now[d].indexOf(g) >= 0; });
    if (to.length > 1) { notes.push('여러 문서에 똑같이 적힌 「' + g.slice(0, 40) + '」을(를) ' + at.join('와 ') + '에서 서로 다르게 고치셨습니다 — 하나로 정해 주세요'); return; }
    same.forEach(function (d) {
      var f = function (s) { return s.split('\n').map(function (l) { return l.trim() === g ? l.replace(g, function () { return to[0]; }) : l; }).join('\n'); };
      if (d === '업무분장표') out.table = f(out.table); else if (d === '위임전결규정') out.rule = f(out.rule); else out.man[d] = f(out.man[d]);
    });
    if (same.length) did.push('똑같은 글 ' + same.length + '곳(' + at[0] + '에서)');
    var law = String(g).match(/§\s?\d+(?:의\d+)?|제\d+조(?:의\d+)?/g) || [];
    var near = docs.filter(function (d) { return at.indexOf(d) < 0 && same.indexOf(d) < 0 && now[d].some(function (l) { var k = og_like_(g, l); return k >= 0.7 || (k >= 0.4 && law.some(function (x) { return l.indexOf(x) >= 0; })); }); });
    if (near.length) notes.push(at[0] + '에서 고치신 「' + to[0].slice(0, 40) + '」과 비슷한 글이 ' + near.slice(0, 5).join('·') + '에도 있습니다 — 함께 고칠지 보아 주세요');
  });
}

// ---------- 드라이브 ----------
function og_kick_() { try { CacheService.getScriptCache().put('og_kick', '1', 3600); } catch (e) {} }
// 1분 점검에 얹음 — 앱에서 고치시면 다음 점검에, 드라이브에서 바로 고치시면 5분 안에. 바뀐 파일이 없으면 조회 한 번으로 끝난다
function og_tick_() {
  var c = CacheService.getScriptCache(), p = PropertiesService.getScriptProperties(), last = +p.getProperty('NEXORG_AT') || 0, now = Date.now(), kick = c.get('og_kick');
  if (!kick && now - last < OG_EVERY_MS_) return null;
  var folder = getBusinessManagerFolder_(); if (!folder) return null;
  var ren = p.getProperty('NEXORG_REN') !== og_renames_().length + '.' + og_moves_().length;
  if (!kick && !ren) {
    var it = folder.searchFiles('title contains "넥스_" and modifiedDate > "' + new Date(last - 120000).toISOString().slice(0, 19) + '"');
    if (!it.hasNext()) { p.setProperty('NEXORG_AT', String(now)); return null; }
  }
  c.remove('og_kick');
  var r = withLock_(10000, function () { return og_run_(folder); });
  if (r && !r.error) { p.setProperty('NEXORG_AT', String(now)); if (!r.stop && !r.off) p.setProperty('NEXORG_REN', og_renames_().length + '.' + og_moves_().length); } else if (kick) og_kick_();
  return r;
}
function og_moves_() { return typeof OG_MOVE_ === 'undefined' ? [] : OG_MOVE_; }
// 이름표와 옛 이름 기록을 새 이름으로 — 장부에 남은 옛 이름은 og_now_가 지금 이름으로 읽는다
function og_idsMove_(folder, names) {
  var m = og_ids_(), ids = Object.assign({}, m.ids), was = Object.assign({}, m.was);
  Object.keys(names).forEach(function (a) {
    var b = names[a], id = Object.keys(ids).filter(function (k) { return ids[k] === a; })[0];
    if (id) ids[id] = b;
    Object.keys(was).forEach(function (n) { if (was[n] === a) was[n] = b; }); was[a] = id || b; delete was[b];
  });
  var v = { ids: ids, was: was }, t = JSON.stringify(v), it = folder.getFilesByName(OG_IDFILE_);
  if (it.hasNext()) it.next().setContent(t); else folder.createFile(Utilities.newBlob(t, 'application/json', OG_IDFILE_));
  PropertiesService.getScriptProperties().setProperty(OG_IDPROP_, t); OG_IDS_MEMO_ = v;
}
function og_renames_() { return typeof OG_RENAME_ === 'undefined' ? [] : OG_RENAME_; }
function og_run_(folder) {
  var fs = {}, dup = [], it = folder.getFilesByName(OG_BASE_); if (!it.hasNext()) return { off: true };
  var bf = it.next(), base = JSON.parse(bf.getBlob().getDataAsString('UTF-8')), read = function (f) { return f.getBlob().getDataAsString('UTF-8').replace(/\r\n/g, '\n'); };
  it = folder.searchFiles('title contains "넥스_" and trashed = false');
  while (it.hasNext()) { var f = it.next(), n = f.getName().normalize('NFC').replace(/\.md$/, ''); if (n !== OG_TABLE_ && n !== OG_ORG_ && n !== OG_RULE_ && n.indexOf(OG_MAN_) !== 0) continue; if (fs[n]) dup.push(n); fs[n] = { f: f, t: read(f) }; }
  var say = function (t) { if (base.said !== t) { base.said = t; bf.setContent(JSON.stringify(base)); if (t) awNoticeAdd_('조직 문서 연동', t, '', '', false); } };
  if (dup.length || !fs[OG_TABLE_] || !fs[OG_ORG_]) { say(dup.length ? '같은 이름의 파일이 둘입니다: ' + dup.join(', ') : '업무분장표나 조직도 파일을 찾지 못했습니다'); return { stop: true }; }
  var man = {}; Object.keys(fs).forEach(function (n) { if (n.indexOf(OG_MAN_) === 0) man[n.slice(OG_MAN_.length)] = fs[n].t; });
  var r = og_plan_({ table: fs[OG_TABLE_].t, org: fs[OG_ORG_].t, rule: fs[OG_RULE_] ? fs[OG_RULE_].t : null, man: man }, base, og_renames_(), og_moves_());
  if (r.stop) { say(r.stop); return { stop: true }; }
  var back = {}; Object.keys(r.names).forEach(function (a) { back[r.names[a]] = a; });
  // [이름, 새 글, 지금 파일 이름(이름이 바뀐 매뉴얼은 옛 이름)] — 새로 만들 매뉴얼은 셋째가 없다
  var w = [[OG_TABLE_, r.f.table, OG_TABLE_], [OG_ORG_, r.f.org, OG_ORG_], [OG_RULE_, r.f.rule, OG_RULE_]].concat(Object.keys(r.f.man).map(function (t) { var n = OG_MAN_ + t; return [n, r.f.man[t], fs[n] ? n : back[t] && fs[OG_MAN_ + back[t]] ? OG_MAN_ + back[t] : '']; })).filter(function (x) { return x[1] != null && (!x[2] || x[2] !== x[0] || x[1] !== fs[x[2]].t); });
  if (w.length || Object.keys(r.names).length) {
    var bi = folder.getFoldersByName('_이전판'), bk = bi.hasNext() ? bi.next() : folder.createFolder('_이전판'), st = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd_HHmmss');
    w.filter(function (x) { return x[2]; }).forEach(function (x) { bk.createFile(Utilities.newBlob(fs[x[2]].t, 'text/markdown', x[2] + '_' + st + '_연동전.md')); }); // 모두 떠 둔 뒤에 쓴다
    w.forEach(function (x) { if (!x[2]) { folder.createFile(Utilities.newBlob(x[1], 'text/markdown', x[0] + '.md')); return; } if (x[1] !== fs[x[2]].t) fs[x[2]].f.setContent(x[1]); if (x[2] !== x[0]) fs[x[2]].f.setName(x[0] + '.md'); });
    if (Object.keys(r.names).length) og_idsMove_(folder, r.names);
    CacheService.getScriptCache().removeAll(['or_teams3', 'og_rule'].concat(Object.keys(man).map(function (t) { return 'cs_page_' + t; })));
  }
  r.base.said = base.said || ''; base = r.base; bf.setContent(JSON.stringify(base)); say(r.notes.join(' / '));
  return { fixed: w.length, did: r.did, notes: r.notes };
}

// ---------- 위임전결규정 4절의 「기록 이름」 칸 → 스스로 정할 수 있는 일. 못 읽으면 프로그램에 적힌 것(OR_DELE_CAN_)으로 ----------
// 늘 대표만 하시는 일은 규정에 잘못 적혀도 풀리지 않는다
var OG_RULE_ = '넥스_위임전결규정', OG_NEVER_ = /제출|신고|보내|발송|돈|결제|환불|발급|지우|삭제|완료|취소|운영|반영|배포/;
function og_ruleCan_(md) {
  var s = og_sec_(String(md || '').replace(/\r/g, ''), 4), col = -1, out = {}; if (!s) return null;
  s.body.split('\n').forEach(function (l) {
    if (l.charAt(0) !== '|') return; var c = l.trim().replace(/^\||\|$/g, '').split('|').map(function (x) { return x.trim(); });
    if (c[0] === '자리') { col = c.indexOf('기록 이름'); return; }
    if (col < 0 || /^:?-+/.test(c[0]) || !c[col]) return;
    og_split_(c[col], ',').forEach(function (k) { if (!OG_NEVER_.test(k)) { out[c[0]] = out[c[0]] || []; if (out[c[0]].indexOf(k) < 0) out[c[0]].push(k); } });
  });
  return col >= 0 && Object.keys(out).length ? out : null;
}
function or_deleRule_() {
  var c = CacheService.getScriptCache(), hit = c.get('og_rule'); if (hit) return JSON.parse(hit);
  var r = null; try { var d = toolLoadBusinessManager(OG_RULE_); r = d && d.content ? og_ruleCan_(d.content) : null; } catch (e) { console.error('위임전결규정을 읽지 못함: ' + e.message); }
  c.put('og_rule', JSON.stringify(r), 300); return r;
}
function or_deleCan_(team) { var r = or_deleRule_(); return r ? (r[team] || []).join('|') : String(OR_DELE_CAN_[og_idOf_(team)] || ''); }
function or_deleHas_(team, kind, dflt) { var r = or_deleRule_(); return r ? (r[team] || []).indexOf(kind) >= 0 : dflt; } // dflt = 규정을 못 읽을 때(예전 그대로)
