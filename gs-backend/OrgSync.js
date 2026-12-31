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
    var h = /^##\s+(.+?)\s*(\[.*)?$/.exec(line.trim()); if (h) { dept = /부$|^대표 직속$/.test(h[1]) ? h[1] : ''; return; }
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
function og_orgMake_(seats) {
  var n = Object.keys(seats), top = n.filter(function (x) { return seats[x].dept === '대표 직속'; }), team = n.filter(function (x) { return top.indexOf(x) < 0; }), dp = [];
  team.forEach(function (x) { if (dp.indexOf(seats[x].dept) < 0) dp.push(seats[x].dept); });
  return '# 넥스 조직도 — 대표 아래 자리 ' + n.length + '개와 자리마다 붙인 [GAS+AI] 조합\n\n'
    + '> 업무분장표에서 저절로 그려집니다. 자리의 AI는 여기서 고치셔도 업무분장표와 매뉴얼이 함께 바뀝니다. 세액이나 사건 처리 지침은 아닙니다.\n\n관련 문서: 넥스_업무분장표.md, 넥스_위임전결규정.md\n\n'
    + '자리 ' + n.length + '개는 대표 직속 ' + top.length + '개와 부서 ' + dp.length + '개의 팀 ' + team.length + '개입니다. 부서 자리는 GAS만으로 진행을 챙기며, 이 수에 넣지 않았습니다.\n\n'
    + '## 말씀이 가는 길\n\n- 사건에 연결된 말씀: 그 사건 담당자가 바로 받습니다.\n- 사건 없는 말씀: 총괄실장이 받아 맞는 팀에 그대로 맡깁니다.\n- 큰일, 막힌 일, 엇갈린 일: 조정팀이 정합니다.\n- 세법 쟁점이 갈릴 때: 판단팀에 쪽지로 한 번 묻습니다.\n- 마지막 결정: 대표가 하십니다.\n\n'
    + '## 대표 직속\n\n| 자리 | 맡는 일 | 조합 |\n|---|---|---|\n' + top.map(function (x) { return '| ' + x + ' | ' + og_split_(seats[x].work, ',').slice(0, 3).join(', ') + ' | ' + og_mark_(seats[x].ai) + ' |'; }).join('\n')
    + '\n\n## 부서\n\n| 부서 | 부서 조합 | 팀 | 팀 조합 |\n|---|---|---|---|\n' + team.map(function (x) { return '| ' + seats[x].dept + ' | [GAS] | ' + x + ' | ' + og_mark_(seats[x].ai) + ' |'; }).join('\n')
    + '\n\n## 조합에 쓰인 AI 이름\n\n| 이름 | 뜻 |\n|---|---|\n| 클AP저 | 클로드 API 하이쿠(넥스) |\n| 클AP | 클로드 API 소넷(넥스) |\n| 클AP고 | 클로드 API 오퍼스(넥스) |\n| 클저 | 클로드 앱 저가 모델 |\n| 클중 | 클로드 앱 중가 모델 |\n| 클고 | 클로드 앱 고가 모델 |\n| 젬앱 | 제미나이 앱 |\n| 젬웤 | 구글 워크스페이스 자동 흐름의 제미나이 |\n| 젬AP | 제미나이 무료 API |\n\n'
    + '[GAS]만 적힌 자리는 날마다 하는 일을 AI 없이 GAS로 합니다. 이 자리에 업무지시를 맡기시면 그 일은 넥스가 기본 AI로 합니다.\n';
}

// ---------- 맞추기 — 글만 받아 글만 돌려준다(드라이브에 닿지 않음) ----------
// f = { table, org, man: { 팀: 글 } }, base = { seats, ren } → { f, base, notes, did } 또는 { stop: 까닭 }
function og_plan_(f, base, renames) {
  var now = og_seats_(f.table), old = base.seats, names = Object.keys(now), gone = Object.keys(old).filter(function (x) { return !now[x]; });
  if (!names.length || gone.length > 2) return { stop: '업무분장표에서 자리 ' + gone.length + '개(' + gone.slice(0, 5).join('·') + ')가 보이지 않습니다 — 표가 깨졌을 수 있어 아무것도 바꾸지 않았습니다' };
  var out = { table: f.table, org: f.org, man: Object.assign({}, f.man) }, nb = { seats: {}, ren: base.ren || 0 }, notes = [], did = [], orgAi = og_orgAi_(f.org), clash = false;
  gone.forEach(function (x) { notes.push('「' + x + '」이 업무분장표에서 빠졌습니다' + (f.man[x] ? ' — 매뉴얼은 그대로 두었습니다' : '')); did.push(x + ' 빠짐'); });
  names.forEach(function (nm) {
    var s = now[nm], b = old[nm], v = Object.assign({}, s), m = f.man[nm] == null ? null : og_man_(f.man[nm]);
    if (!b) { did.push(nm + ' 새 자리'); if (!m) notes.push('새 자리 「' + nm + '」 — 매뉴얼을 두셔야 일을 받습니다'); b = Object.assign({}, s); }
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
  if (!clash) out.org = og_orgMake_(og_seats_(out.table)); // 엇갈린 것이 있으면 조직도에 적으신 값을 지우지 않게 그대로 둔다
  return { f: out, base: nb, notes: notes, did: did };
}

// ---------- 드라이브 ----------
function og_kick_() { try { CacheService.getScriptCache().put('og_kick', '1', 3600); } catch (e) {} }
// 1분 점검에 얹음 — 앱에서 고치시면 다음 점검에, 드라이브에서 바로 고치시면 5분 안에. 바뀐 파일이 없으면 조회 한 번으로 끝난다
function og_tick_() {
  var c = CacheService.getScriptCache(), p = PropertiesService.getScriptProperties(), last = +p.getProperty('NEXORG_AT') || 0, now = Date.now(), kick = c.get('og_kick');
  if (!kick && now - last < OG_EVERY_MS_) return null;
  var folder = getBusinessManagerFolder_(); if (!folder) return null;
  var ren = p.getProperty('NEXORG_REN') !== String(og_renames_().length);
  if (!kick && !ren) {
    var it = folder.searchFiles('title contains "넥스_" and modifiedDate > "' + new Date(last - 120000).toISOString().slice(0, 19) + '"');
    if (!it.hasNext()) { p.setProperty('NEXORG_AT', String(now)); return null; }
  }
  c.remove('og_kick');
  var r = withLock_(10000, function () { return og_run_(folder); });
  if (r && !r.error) { p.setProperty('NEXORG_AT', String(now)); if (!r.stop && !r.off) p.setProperty('NEXORG_REN', String(og_renames_().length)); } else if (kick) og_kick_();
  return r;
}
function og_renames_() { return typeof OG_RENAME_ === 'undefined' ? [] : OG_RENAME_; }
function og_run_(folder) {
  var fs = {}, dup = [], it = folder.getFilesByName(OG_BASE_); if (!it.hasNext()) return { off: true };
  var bf = it.next(), base = JSON.parse(bf.getBlob().getDataAsString('UTF-8')), read = function (f) { return f.getBlob().getDataAsString('UTF-8').replace(/\r\n/g, '\n'); };
  it = folder.searchFiles('title contains "넥스_" and trashed = false');
  while (it.hasNext()) { var f = it.next(), n = f.getName().normalize('NFC').replace(/\.md$/, ''); if (n !== OG_TABLE_ && n !== OG_ORG_ && n.indexOf(OG_MAN_) !== 0) continue; if (fs[n]) dup.push(n); fs[n] = { f: f, t: read(f) }; }
  var say = function (t) { if (base.said !== t) { base.said = t; bf.setContent(JSON.stringify(base)); if (t) awNoticeAdd_('조직 문서 연동', t, '', '', false); } };
  if (dup.length || !fs[OG_TABLE_] || !fs[OG_ORG_]) { say(dup.length ? '같은 이름의 파일이 둘입니다: ' + dup.join(', ') : '업무분장표나 조직도 파일을 찾지 못했습니다'); return { stop: true }; }
  var man = {}; Object.keys(fs).forEach(function (n) { if (n.indexOf(OG_MAN_) === 0) man[n.slice(OG_MAN_.length)] = fs[n].t; });
  var r = og_plan_({ table: fs[OG_TABLE_].t, org: fs[OG_ORG_].t, man: man }, base, og_renames_());
  if (r.stop) { say(r.stop); return { stop: true }; }
  var w = [[OG_TABLE_, r.f.table], [OG_ORG_, r.f.org]].concat(Object.keys(r.f.man).map(function (t) { return [OG_MAN_ + t, r.f.man[t]]; })).filter(function (x) { return x[1] !== fs[x[0]].t; });
  if (w.length) {
    var bi = folder.getFoldersByName('_이전판'), bk = bi.hasNext() ? bi.next() : folder.createFolder('_이전판'), st = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd_HHmmss');
    w.forEach(function (x) { bk.createFile(Utilities.newBlob(fs[x[0]].t, 'text/markdown', x[0] + '_' + st + '_연동전.md')); }); // 모두 떠 둔 뒤에 쓴다
    w.forEach(function (x) { fs[x[0]].f.setContent(x[1]); });
    CacheService.getScriptCache().removeAll(['or_teams3'].concat(Object.keys(man).map(function (t) { return 'cs_page_' + t; })));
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
function or_deleCan_(team) { var r = or_deleRule_(); return r ? (r[team] || []).join('|') : String(OR_DELE_CAN_[team] || ''); }
function or_deleHas_(team, kind, dflt) { var r = or_deleRule_(); return r ? (r[team] || []).indexOf(kind) >= 0 : dflt; } // dflt = 규정을 못 읽을 때(예전 그대로)
