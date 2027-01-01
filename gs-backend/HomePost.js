// ============================================================
// [2026-12-23 차례 8] 홈페이지 글 — 넥스에서 써서 netax.kr에 올리기 (화면 「홈페이지 글」 manage/homepost.html)
//  세무사님 원문(12-23): 「넥스시스템에서 홈페이지안에 작성하는 것으로 계획서에 반영하자」 /
//   「외부에 올리는 글감의 종류와 특성을 모두 조사해서 그와 매치되는 글을 홈페이지에서 미리 만들어서 올리고 외부에 적재적소에」 → 「나머지는 권장대로」.
//  글 = 드라이브 0 NETAX/콘텐츠/홈페이지 글/<제목>.md 한 장. 바깥에 올릴 판은 그 아래 「바깥」 폴더.
//  올리기 = 검문(글귀·고객 이름·근거) 통과 → 글 쪽·목록·검색 지도를 홈페이지 저장소에 한 커밋으로 → 화면이 주소를 다시 열어 확인.
//  올리기·내리기는 늘 세무사님이 누르신다(넥스가 시키면 [실행] 카드 — NexScreen.js 'c'). 글 쓰기·저장·검문은 넥스도 같은 입구로 한다.
//  쪽 모양·글귀 검문은 HomePage.js 한 벌(화면 미리 보기와 같음). AI를 쓰는 곳은 「바깥 판 다시 쓰기」 하나(가벼운 모델).
// ============================================================
var HPOST_REPO_ = 'cho-netizen/NETAX';
var HPOST_KEY_ = 'GH_HOME_TOKEN';
var HPOST_LIST_ = '글/목록.json';

function hpost_today_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function hpost_folder_(sub) {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('HPOST_FOLDER_ID'), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) {
    var chief = getChiefManagerFolder_(), ps = chief && chief.getParents();
    if (!ps || !ps.hasNext()) throw new Error('0 NETAX 폴더를 찾지 못했습니다.');
    f = getOrCreateSubfolder_(getOrCreateSubfolder_(ps.next(), '콘텐츠'), '홈페이지 글');
    props.setProperty('HPOST_FOLDER_ID', f.getId());
  }
  return sub ? getOrCreateSubfolder_(f, sub) : f;
}
function hpost_file_(id) { // 이 폴더의 글만 연다(다른 드라이브 파일을 고치지 못하게)
  var f = DriveApp.getFileById(String(id || '')), ps = f.getParents(), home = hpost_folder_().getId();
  while (ps.hasNext()) if (ps.next().getId() === home) return f;
  throw new Error('홈페이지 글 폴더의 파일이 아닙니다.');
}
function hpost_text_(f) { return f.getBlob().getDataAsString('UTF-8'); }

function hpost_list_() {
  var root = hpost_folder_(), it = root.getFiles(), out = [];
  while (it.hasNext()) {
    var f = it.next(); if (!/\.md$/i.test(f.getName())) continue;
    var p = hpParse_(hpost_text_(f));
    out.push({ id: f.getId(), title: p.title || f.getName().replace(/\.md$/, ''), field: p.field, kind: p.kind, state: p.state, posted: p.posted, edited: p.edited, slug: p.slug, outs: p.outs.map(function (o) { return o.where; }), at: Utilities.formatDate(f.getLastUpdated(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') });
  }
  out.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  return { success: true, items: out, folderUrl: root.getUrl(), hasKey: !!PropertiesService.getScriptProperties().getProperty(HPOST_KEY_), 쓰는법: hpost_guide_() };
}
// 넥스가 글을 쓸 때 볼 규칙(목록을 읽으면 함께 받는다 — 지시문을 늘리지 않음)
function hpost_guide_() {
  return '글감은 먼저 topic_list(글감 창고)에서 「우수」·좋은 후보를 본다. 홈페이지 글 쓰는 법: hpost_save에 title·field(' + HP_FIELDS_.join('|') + ')·kind(칼럼=1,500~3,000자 해설 | 문답=질문 하나에 답 하나, 제목이 질문 | 소식=법 개정·기한 짧게)·summary(두 문장, 150자 안)·body(md: ## 소제목, 표, 목록). '
    + '첫 문단에 결론. 세법 숫자마다 근거 조문(「소득세법 제89조」처럼 법 이름과 조)을 같은 절에. 고객 이름·사건 내용은 넣지 않고 일반 설명으로. '
    + '양도 전 비과세 자문을 해 드린다는 말, 결과 보장·최고·1위·할인·무료·세무공무원 연고·다른 세무사 비교는 쓰지 않는다(올릴 때 막힘). 저장한 뒤 hpost_check로 검문을 보고 고친다. 올리기는 세무사님이 하신다.';
}
function hpost_get_(b) {
  var f = hpost_file_(b.id), p = hpParse_(hpost_text_(f)), vs = {};
  try { var it = hpost_folder_('바깥').getFiles(), pre = f.getId().slice(-8) + '_'; while (it.hasNext()) { var g = it.next(), n = g.getName(); if (n.indexOf(pre) === 0) vs[n.slice(pre.length).replace(/\.md$/, '')] = hpost_text_(g); } } catch (e) {}
  return { success: true, id: f.getId(), post: p, outsText: vs, url: p.slug ? hpUrl_(p.slug) : '', fileUrl: f.getUrl(), at: f.getLastUpdated().getTime() };
}
// 저장 — 새 글(id 없음)·고침. 올린 글은 주소·올린 날을 못 바꾸고, 고치면 「고침 · 올리기 전」으로 보인다.
function hpost_save_(b, by) {
  b = b.post ? Object.assign({ id: b.id, at: b.at }, b.post) : b;
  var root = hpost_folder_(), f = b.id ? hpost_file_(b.id) : null, old = f ? hpParse_(hpost_text_(f)) : hpParse_('');
  if (f && b.at && f.getLastUpdated().getTime() - Number(b.at) > 1500) return { success: false, stale: true, error: '그사이 다른 창(또는 넥스)이 이 글을 고쳤습니다. 다시 열어 주세요.' };
  var p = Object.assign({}, old);
  ['title', 'field', 'kind', 'summary', 'body', 'notNames'].forEach(function (k) { if (b[k] !== undefined && b[k] !== null) p[k] = String(b[k]).trim(); });
  if (!p.title) return { success: false, error: '제목을 적어 주세요.' };
  p.body = p.body.replace(/^#\s+.+\n+/, function (h) { return h.replace(/^#\s+/, '').trim() === p.title ? '' : h; }); // 본문 첫 줄에 제목을 또 적은 것
  var up = old.state === '올림' || old.state === '고침';
  if (!up) p.slug = hpSlug_(b.slug || (b.title && b.title !== old.title && old.slug === hpSlug_(old.title) ? p.title : old.slug) || p.title);
  if (!p.slug) return { success: false, error: '주소로 쓸 글자가 제목에 없습니다.' };
  if (!up) { var it = root.getFiles(); while (it.hasNext()) { var g = it.next(); if ((!f || g.getId() !== f.getId()) && /\.md$/i.test(g.getName()) && hpParse_(hpost_text_(g)).slug === p.slug) return { success: false, error: '같은 주소의 글이 이미 있습니다(' + p.slug + '). 제목이나 주소를 바꿔 주세요.' }; } }
  if (up && ['title', 'field', 'kind', 'summary', 'body'].some(function (k) { return p[k] !== old[k]; })) p.state = '고침';
  var name = p.title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) + '.md', text = hpBuild_(p);
  if (f) { f.setContent(text); if (f.getName() !== name) f.setName(name); }
  else f = root.createFile(name, text, 'text/markdown');
  return { success: true, id: f.getId(), post: p, by: by || '세무사님', at: DriveApp.getFileById(f.getId()).getLastUpdated().getTime(), url: hpUrl_(p.slug) };
}

// ---------- 검문 ----------
function hpost_names_(p) { // 고객관리에 있는 이름이 글에 나오나(세 글자부터, 두 글자는 「님·씨」가 붙을 때만)
  var txt = [p.title, p.summary, p.body].join('\n'), skip = { '조종호': 1 }, hit = {};
  String(p.notNames || '').split(/[,\s]+/).forEach(function (n) { if (n) skip[n] = 1; });
  var cs = client_getSheets_().clients, d = cs.getDataRange().getValues(), col = client_colMap_(d[0], CLIENT_HEADERS);
  for (var i = 1; i < d.length; i++) String(d[i][col.성명] || '').split(/[,\/·()\s]+/).forEach(function (n) {
    if (!/^[가-힣]{2,5}$/.test(n) || skip[n] || hit[n] || txt.indexOf(n) < 0) return;
    var re = n.length === 2 ? '(^|[^가-힣])' + n + '\\s?(님|씨)' : '(^|[^가-힣])' + n + '(?=$|[^가-힣]|님|씨|은|는|이|가|의|을|를|과|와|도|에게|께)';
    if (new RegExp(re).test(txt)) hit[n] = 1;
  });
  return Object.keys(hit);
}
function hpost_checkPost_(p) {
  var out = hpWords_(p), cite = null;
  hpost_names_(p).forEach(function (n) { out.push({ lv: '막음', why: '고객관리에 있는 이름', law: '', hit: n, name: n }); });
  try {
    cite = citeCheck_({}, [p.title, p.summary, p.body].join('\n'));
    cite.items.forEach(function (x) { if (x.표시 !== '✅') out.push({ lv: x.표시 === '❌' || x.표시 === '⛔' ? '막음' : '봄', why: x.표시 === '⛔' ? '국세청이 지운 예규' : x.표시 === '❌' ? '없는 근거' : '근거를 확인하지 못함', law: '', hit: x.근거 + (x.결과 ? ' — ' + x.결과 : '') }); });
  } catch (e) { out.push({ lv: '봄', why: '근거 확인이 돌지 않음', law: '', hit: String(e.message || e) }); }
  out.sort(function (a, b) { return a.lv === b.lv ? 0 : a.lv === '막음' ? -1 : 1; });
  return { ok: !out.some(function (x) { return x.lv === '막음'; }), items: out, 근거: cite ? citeSummary_(cite) : '' };
}
function hpost_check_(b) {
  var p = b.id ? hpParse_(hpost_text_(hpost_file_(b.id))) : hpParse_(String(b.md || ''));
  return Object.assign({ success: true }, hpost_checkPost_(p));
}

// ---------- 홈페이지 저장소 ----------
function hpost_gh_(method, path, payload) {
  var tok = PropertiesService.getScriptProperties().getProperty(HPOST_KEY_);
  if (!tok) { var e0 = new Error('홈페이지 저장소 열쇠가 없습니다 — 「열쇠」 단추로 넣어 주세요.'); e0.needKey = true; throw e0; }
  var opt = { method: method, muteHttpExceptions: true, headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'netax-job', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + tok } };
  if (payload) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(payload); }
  var r = UrlFetchApp.fetch('https://api.github.com/repos/' + HPOST_REPO_ + path, opt), code = r.getResponseCode(), d = null;
  try { d = JSON.parse(r.getContentText() || 'null'); } catch (e) {}
  if (code >= 300 && code !== 404 && code !== 409 && code !== 422) throw new Error(code === 401 ? '홈페이지 저장소 열쇠가 틀렸거나 기한이 지났습니다 — 「열쇠」 단추로 다시 넣어 주세요.' : code === 403 ? '홈페이지 저장소에 쓸 권한이 없는 열쇠입니다(Contents 읽기·쓰기 필요).' : '깃허브 응답 ' + code + (d && d.message ? ': ' + d.message : ''));
  return { code: code, data: d };
}
// 파일 묶음을 한 커밋으로(files: {경로: 글 또는 null(지움)} 을 만드는 함수) — 그사이 다른 커밋이 들어왔으면 새로 읽어 한 번 더
function hpost_commit_(make, msg) {
  for (var t = 0; t < 3; t++) {
    var ref = hpost_gh_('get', '/git/ref/heads/main'); if (ref.code !== 200) throw new Error('홈페이지 저장소를 읽지 못했습니다(' + ref.code + ').');
    var head = ref.data.object.sha, base = hpost_gh_('get', '/git/commits/' + head).data.tree.sha;
    var cur = hpost_gh_('get', '/contents/' + encodeURI(HPOST_LIST_) + '?ref=' + head), items = [];
    if (cur.code === 200) items = JSON.parse(Utilities.newBlob(Utilities.base64Decode(String(cur.data.content || '').replace(/\s/g, ''))).getDataAsString('UTF-8')).글 || [];
    else if (cur.code !== 404) throw new Error('홈페이지 글 목록을 읽지 못했습니다(' + cur.code + ').');
    var files = make(items);
    if (!files) return { sha: head, same: true };
    var tree = hpost_gh_('post', '/git/trees', { base_tree: base, tree: Object.keys(files).map(function (k) { return files[k] === null ? { path: k, mode: '100644', type: 'blob', sha: null } : { path: k, mode: '100644', type: 'blob', content: files[k] }; }) });
    if (tree.code !== 201) throw new Error('홈페이지 파일을 만들지 못했습니다(' + tree.code + ' ' + (tree.data && tree.data.message || '') + ').');
    var com = hpost_gh_('post', '/git/commits', { message: msg, tree: tree.data.sha, parents: [head] }); if (com.code !== 201) throw new Error('홈페이지 커밋을 만들지 못했습니다(' + com.code + ').');
    var up = hpost_gh_('patch', '/git/refs/heads/main', { sha: com.data.sha, force: false });
    if (up.code === 200) return { sha: com.data.sha };
  }
  throw new Error('홈페이지 저장소가 바쁩니다. 잠시 뒤 다시 눌러 주세요.');
}
function hpost_site_(items, extra) { // 목록이 바뀌면 함께 바뀌는 세 파일
  items.sort(function (a, b) { return a.posted === b.posted ? (a.title < b.title ? -1 : 1) : a.posted < b.posted ? 1 : -1; });
  var o = {}; o[HPOST_LIST_] = JSON.stringify({ 글: items }, null, 1) + '\n'; o['글/index.html'] = hpIndex_(items); o['sitemap.xml'] = hpSitemap_(items, hpost_today_());
  return Object.assign(o, extra);
}
// 올리기 — 검문에 막히면 올리지 않는다(화면이 이미 봤더라도 서버가 다시 본다)
function hpost_publish_(b) {
  var f = hpost_file_(b.id), p = hpParse_(hpost_text_(f)), ck = hpost_checkPost_(p);
  if (!ck.ok) return { success: false, blocked: true, items: ck.items, error: '검문에 걸려 올리지 않았습니다.' };
  var today = hpost_today_(), first = !p.posted || p.state === '내림', stamp = Utilities.getUuid().slice(0, 8);
  if (first) { p.posted = today; p.edited = ''; } else p.edited = today === p.posted ? '' : today;
  if (!p.slug) p.slug = hpSlug_(p.title);
  try {
    hpost_commit_(function (items) {
      items = items.filter(function (x) { return x.slug !== p.slug; });
      items.push({ slug: p.slug, title: p.title, field: p.field, kind: p.kind, summary: (p.summary || hpPlain_(p.body).replace(/\s+/g, ' ').slice(0, 120)), posted: p.posted, edited: p.edited });
      var ex = {}; ex['글/' + p.slug + '/index.html'] = hpPage_(p, { stamp: stamp }); return hpost_site_(items, ex);
    }, '글 ' + (first ? '올림' : '고침') + ' — ' + p.title);
  } catch (e) { return { success: false, needKey: !!e.needKey, error: e.message }; }
  p.state = '올림'; f.setContent(hpBuild_(p));
  return { success: true, url: hpUrl_(p.slug), stamp: stamp, post: p, at: DriveApp.getFileById(f.getId()).getLastUpdated().getTime(), 봄: ck.items.length };
}
function hpost_unpublish_(b) {
  var f = hpost_file_(b.id), p = hpParse_(hpost_text_(f));
  if (!p.posted || p.state === '내림') return { success: false, error: '올린 글이 아닙니다.' };
  try {
    hpost_commit_(function (items) {
      var left = items.filter(function (x) { return x.slug !== p.slug; }); if (left.length === items.length) return null; // 이미 없음
      var ex = {}; ex['글/' + p.slug + '/index.html'] = null; return hpost_site_(left, ex);
    }, '글 내림 — ' + p.title);
  } catch (e) { return { success: false, needKey: !!e.needKey, error: e.message }; }
  p.state = '내림'; f.setContent(hpBuild_(p));
  return { success: true, url: hpUrl_(p.slug), post: p, at: DriveApp.getFileById(f.getId()).getLastUpdated().getTime() };
}
// 올린 뒤 주소를 다시 읽어 이번 판인지 본다(깃허브 페이지가 1분 안팎 걸림 — 화면이 몇 번 되풀이해 부른다)
function hpost_live_(b) {
  var p = hpParse_(hpost_text_(hpost_file_(b.id))), r = UrlFetchApp.fetch(hpUrl_(p.slug) + '?t=' + Date.now(), { muteHttpExceptions: true, followRedirects: true }), code = r.getResponseCode();
  if (b.gone) return { success: true, live: code === 404, code: code };
  return { success: true, code: code, live: code === 200 && (!b.stamp || r.getContentText('UTF-8').indexOf('name="nx-post" content="' + String(b.stamp).replace(/[^\w]/g, '') + '"') > 0) };
}

// ---------- 바깥에 올릴 판 ----------
function hpost_outSave_(b) {
  if (!HP_OUTS_[b.where]) return { success: false, error: '어디에 올릴 판인지 고르지 않았습니다.' };
  var f = hpost_file_(b.id); writeFileOverwrite_(hpost_folder_('바깥'), f.getId().slice(-8) + '_' + b.where + '.md', String(b.text || ''), 'text/markdown');
  return { success: true };
}
// 가벼운 AI가 그곳에 맞게 다시 씀(10-09 세무사님 결정 — 글감은 저가 모델). 끝 두 줄(원문 주소·자문 의뢰)은 GAS가 붙인다
function hpost_outWrite_(b) {
  var o = HP_OUTS_[b.where]; if (!o) return { success: false, error: '어디에 올릴 판인지 고르지 않았습니다.' };
  var f = hpost_file_(b.id), p = hpParse_(hpost_text_(f)), key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) return { success: false, error: 'AI 열쇠가 없습니다.' };
  var ask = '세무사 사무소 홈페이지에 올린 아래 글을 ' + o.name + '에 올릴 글로 다시 써라. ' + o.how + '\n규칙: 원문에 없는 숫자·조문·사례를 더하지 않는다. 결과 보장·최고·1위·무료·할인·다른 세무사 비교 말을 쓰지 않는다. '
    + '마크다운 기호(#, **, |) 없이 글자만. 주소·전화·「문의 주세요」 같은 끝말은 쓰지 않는다(따로 붙인다). 글만 내놓는다.\n\n=== 원문 ===\n' + cxMask_('제목: ' + p.title + '\n요약: ' + p.summary + '\n\n' + p.body).slice(0, 12000);
  var r = JSON.parse(UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, payload: JSON.stringify({ model: LIGHT_MODEL, max_tokens: 3000, messages: [{ role: 'user', content: ask }] }) }).getContentText());
  ai_logDirect_(r, LIGHT_MODEL, 'blog', '홈페이지 글 바깥 판 — ' + o.name);
  var t = r.content && r.content[0] && r.content[0].text; if (!t) return { success: false, error: (r.error && r.error.message) || 'AI가 빈 답을 돌려주었습니다.' };
  t = t.trim() + hpTail_(p.slug); hpost_outSave_({ id: b.id, where: b.where, text: t });
  return { success: true, text: t, items: hpost_outCheck_(p, t) };
}
function hpost_outCheck_(p, t) { return hpWords_(Object.assign({}, p, { title: p.title || '글', body: t })).filter(function (x) { return !/본문이 너무|근거 조문이 없음|요약이 없음/.test(x.why); }); }
// 바깥에 올린 곳 적기(누른 날·주소)·지우기
function hpost_outMark_(b) {
  var f = hpost_file_(b.id), p = hpParse_(hpost_text_(f)), nm = (HP_OUTS_[b.where] || {}).name; if (!nm) return { success: false, error: '어디인지 모릅니다.' };
  if (b.url && !/^https?:\/\/\S+$/.test(b.url)) return { success: false, error: '주소는 http로 시작해야 합니다.' };
  p.outs = p.outs.filter(function (o) { return o.where !== nm; }); if (!b.off) p.outs.push({ where: nm, date: hpost_today_(), url: String(b.url || '') });
  f.setContent(hpBuild_(p));
  return { success: true, post: p, at: DriveApp.getFileById(f.getId()).getLastUpdated().getTime() };
}
// 열쇠 — 홈페이지 저장소에 실제로 쓸 수 있는지 본 뒤에만 넣는다(빈 값이면 지움)
function hpost_key_(b) {
  var ps = PropertiesService.getScriptProperties(), t = String(b.token || '').trim();
  if (!t) { ps.deleteProperty(HPOST_KEY_); return { success: true, cleared: true }; }
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) return { success: false, error: '깃허브 열쇠 모양이 아닙니다(github_pat_… 로 시작).' };
  var r = UrlFetchApp.fetch('https://api.github.com/repos/' + HPOST_REPO_, { muteHttpExceptions: true, headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'netax-job', Authorization: 'Bearer ' + t } }), d = null;
  try { d = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200) return { success: false, error: '이 열쇠로 홈페이지 저장소(NETAX)를 열지 못했습니다(' + r.getResponseCode() + ').' };
  if (d && d.permissions && d.permissions.push === false) return { success: false, error: '읽기만 되는 열쇠입니다 — Contents를 읽기·쓰기로 만들어 주세요.' };
  ps.setProperty(HPOST_KEY_, t); return { success: true };
}
function hpost_(body) {
  var fn = { hpost_list: hpost_list_, hpost_get: hpost_get_, hpost_save: hpost_save_, hpost_check: hpost_check_, hpost_publish: hpost_publish_, hpost_unpublish: hpost_unpublish_, hpost_live: hpost_live_, hpost_out_save: hpost_outSave_, hpost_out_write: hpost_outWrite_, hpost_out_mark: hpost_outMark_, hpost_key: hpost_key_ }[body.action];
  try { return fn ? fn(body) : { success: false, error: '모르는 일' }; } catch (e) { return { success: false, needKey: !!e.needKey, error: String(e && e.message || e) }; }
}
