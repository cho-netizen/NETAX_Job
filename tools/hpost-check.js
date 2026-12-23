// [2026-12-23 차례 8] 홈페이지 글(HomePage.js·HomePost.js) — 가짜 드라이브·가짜 깃허브로 쓰기 → 검문 → 올리기 → 고치기 → 내리기. 실행: node tools/hpost-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = f => fs.readFileSync(path.join(__dirname, '..', 'gs-backend', f), 'utf8');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } };
const props = { ANTHROPIC_API_KEY: 'k' }; let clock = 1, seq = 0; const files = {}, folders = {};
const mkFile = (dir, name, text) => { const id = 'file' + String(++seq).padStart(8, '0'); const f = { id, name, text, at: ++clock * 1e4, dir }; files[id] = f; return wrap(f); };
const wrap = f => ({ getId: () => f.id, getName: () => f.name, setName: v => { f.name = v; }, setContent: v => { f.text = v; f.at = ++clock * 1e4; }, getBlob: () => ({ getDataAsString: () => f.text }), getUrl: () => 'u/' + f.id, getLastUpdated: () => new Date(f.at), getParents: () => iter([folders[f.dir]]) });
const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const mkDir = (id, parent) => folders[id] = folders[id] || { getId: () => id, getUrl: () => 'd/' + id, isTrashed: () => false, getParents: () => iter(parent ? [folders[parent]] : []), getFiles: () => iter(Object.values(files).filter(f => f.dir === id).map(wrap)), createFile: (nm, t) => mkFile(id, nm, t) };
mkDir('root'); mkDir('chief', 'root'); mkDir('other');
// 가짜 깃허브 — 커밋마다 트리 사본, main 밀기는 부모가 지금 끝일 때만
const gh = { head: 'c0', commits: { c0: { tree: { 'index.html': '<h1>', 'sitemap.xml': 'old' } } }, trees: {}, race: 0, calls: 0, up: true };
const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => typeof body === 'string' ? body : JSON.stringify(body) });
const fetch = (url, opt) => {
  if (url.startsWith('https://netax.kr/')) { const p = decodeURI(url.replace('https://netax.kr/', '').replace(/\?.*/, '')) + 'index.html', t = gh.commits[gh.head].tree[p]; return t ? res(200, t) : res(404, 'x'); }
  if (url.includes('anthropic')) { gh.ai = JSON.parse(opt.payload); return res(200, { content: [{ text: '상속세 신고 기한 안내\n\n본문입니다.' }] }); }
  gh.calls++; if (!gh.up) return res(401, { message: 'Bad credentials' });
  const p = url.replace('https://api.github.com/repos/cho-netizen/NETAX', ''), m = (opt.method || 'get'), b = opt.payload && JSON.parse(opt.payload);
  if (p === '') return res(200, { permissions: { push: /good/.test(opt.headers.Authorization) } });
  if (p === '/git/ref/heads/main') return res(200, { object: { sha: gh.head } });
  if (p.startsWith('/git/commits/')) return res(200, { tree: { sha: 't:' + p.slice(13) } });
  if (p.startsWith('/contents/')) { const [f, r] = decodeURI(p.slice(10)).split('?ref='), t = gh.commits[r].tree[f]; return t === undefined ? res(404, {}) : res(200, { content: Buffer.from(t).toString('base64').replace(/(.{60})/g, '$1\n') }); }
  if (p === '/git/trees') { const t = Object.assign({}, gh.commits[b.base_tree.slice(2)].tree); for (const x of b.tree) { if (x.sha === null) { if (!(x.path in t)) return res(422, { message: '없는 파일' }); delete t[x.path]; } else t[x.path] = x.content; } const id = 'tr' + (++seq); gh.trees[id] = t; return res(201, { sha: id }); }
  if (p === '/git/commits' && m === 'post') { const id = 'c' + (++seq); gh.commits[id] = { tree: gh.trees[b.tree], parent: b.parents[0], message: b.message }; if (gh.race) { gh.race--; const z = 'z' + (++seq); gh.commits[z] = { tree: Object.assign({}, gh.commits[gh.head].tree, { 'other.txt': 'o' }), parent: gh.head }; gh.head = z; } return res(201, { sha: id }); }
  if (p === '/git/refs/heads/main') { if (gh.commits[b.sha].parent !== gh.head || b.force) return res(422, { message: 'not fast forward' }); gh.head = b.sha; return res(200, {}); }
  return res(500, {});
};
let today = '2026-12-23';
const S = vm.createContext({ console, Buffer, Date, JSON, Math, encodeURI, LIGHT_MODEL: 'light', CLIENT_HEADERS: [],
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
  Utilities: { formatDate: (d, z, f) => /HH/.test(f) ? new Date(d).toISOString().slice(0, 16) : today, getUuid: () => 'abcd' + String(++seq).padStart(4, '0') + '-x', base64Decode: s => Buffer.from(s, 'base64'), newBlob: b => ({ getDataAsString: () => b.toString('utf8') }) },
  DriveApp: { getFileById: id => { if (!files[id]) throw new Error('없음'); return wrap(files[id]); }, getFolderById: id => folders[id] }, UrlFetchApp: { fetch },
  getChiefManagerFolder_: () => folders.chief, getOrCreateSubfolder_: (p, nm) => mkDir(p.getId() + '/' + nm, p.getId()),
  writeFileOverwrite_: (d, nm, t) => { const o = Object.values(files).find(f => f.dir === d.getId() && f.name === nm); o ? o.text = t : mkFile(d.getId(), nm, t); },
  client_getSheets_: () => ({ clients: { getDataRange: () => ({ getValues: () => [['성명'], ['가나다'], ['홍길동,나다라'], ['이슬'], ['조종호']] }) } }), client_colMap_: () => ({ 성명: 0 }),
  citeCheck_: (c, t) => ({ items: [].concat(/제89조/.test(t) ? [{ 근거: '소득세법 제89조', 표시: '✅', 결과: '' }] : [], /제9999조/.test(t) ? [{ 근거: '소득세법 제9999조', 표시: '❌', 결과: '없는 조문' }] : []) }), citeSummary_: () => '요약', cxMask_: s => s, ai_logDirect_: () => {} });
vm.runInContext(G('HomePage.js') + '\n' + G('HomePost.js'), S);
const H = (action, b) => JSON.parse(JSON.stringify(S.hpost_(Object.assign({ action }, b)))), tree = () => gh.commits[gh.head].tree;
const body = '상속세는 상속개시일이 속하는 달의 말일부터 6개월 이내에 신고합니다(상속세및증여세법 제67조).\n\n## 기한을 넘기면\n\n- 첫째 <b>\n- 둘째 [서식](https://www.nts.go.kr/)\n\n| 구분 | 기한 |\n|---|---|\n| 국내 | 6개월 |\n| 국외 | 9개월 |\n\n' + '신고 기한을 놓치지 않으려면 먼저 재산 목록을 만들고 평가 방법을 정해야 합니다. '.repeat(5);
// 1 쓰기
let r = H('hpost_save', { title: '상속세 신고, 언제까지?', field: '상속', kind: '칼럼', summary: '신고 기한을 정리했습니다.', body: '# 상속세 신고, 언제까지?\n\n' + body }); const id = r.id;
ok(r.success && r.post.slug === '상속세-신고-언제까지' && r.post.state === '초안', '새 글 저장·주소'); ok(!/^#\s/.test(r.post.body), '본문 첫 줄 겹친 제목 걷음');
ok(H('hpost_get', { id }).post.body === r.post.body && H('hpost_list').items.length === 1 && /쓰는 법/.test(H('hpost_list').쓰는법), '다시 읽기·목록·쓰는 법');
ok(!H('hpost_save', { title: '상속세 신고 언제까지', body: 'x' }).success, '같은 주소 막음'); ok(!H('hpost_save', { title: '', body: 'x' }).success, '제목 없음 막음');
ok(H('hpost_save', { id, at: 1000, body: 'x' }).stale, '다른 창이 고친 글 덮어쓰지 않음');
const o = mkFile('other', '남의.md', '# 남'); ok(!H('hpost_save', { id: o.getId(), title: '바꿈' }).success && files[o.getId()].text === '# 남', '다른 폴더 파일은 못 고침');
// 2 검문
const chk = (b, x) => H('hpost_check', { md: S.hpBuild_(Object.assign({ title: '제목', field: '상속', kind: '칼럼', summary: 's', body: body + '\n\n' + b }, x)) }), stops = (b, why) => { const c = chk(b); ok(!c.ok && c.items.some(x => x.lv === '막음' && x.why.includes(why)), '막음: ' + b); };
ok(H('hpost_check', { id }).ok, '깨끗한 글은 통과');
[['저희는 업계 1위 사무소입니다', '우월'], ['절세율 80%를 자랑합니다', '숫자로'], ['무조건 환급 받게 해 드립니다', '기대'], ['수수료를 할인해 드립니다', '금전'], ['세무서 인맥으로 풀어 드립니다', '연고'], ['다른 세무사보다 정확합니다', '견주'], ['양도 전에 비과세 여부를 확인해 드립니다', '비과세'], ['비과세를 보장합니다', '비과세'], ['가나다 님의 사례입니다', '이름'], ['이슬 씨가 물었습니다', '이름'], ['주민 700315' + '-1234567', '주민'], ['연락처 010-1234-5678', '전화'], ['소득세법 제9999조에 따라', '없는 근거'], ['여기는 [확인 필요]', '정하지 않은']].forEach(a => stops(a[0], a[1]));
['아침 이슬처럼 맑은 하루', '사무소 031-342-9354로 연락 주세요', '양도 전에 비과세 요건을 스스로 살펴보세요', '국세청 고시 제3조를 봅니다', '1세대 1주택 비과세는 소득세법 제89조에 있습니다', '무상으로 받은 재산'].forEach(b => { const c = chk(b); ok(c.ok, '막지 않음: ' + b + ' → ' + JSON.stringify(c.items.filter(x => x.lv === '막음'))); });
ok(chk('가나다 님', { notNames: '가나다' }).ok, '「고객 이름 아님」으로 적은 낱말'); ok(chk('## 다른 절\n\n공제는 5억원입니다').items.some(x => /근거 조문이 없음/.test(x.why)), '근거 없는 숫자 보임'); ok(!chk('', { field: '' }).ok, '갈래 없으면 막음');
// 3 올리기
r = H('hpost_publish', { id }); ok(!r.success && r.needKey && gh.calls === 0, '열쇠 없으면 안 올리고 알림');
ok(!H('hpost_key', { token: 'abc' }).success && !H('hpost_key', { token: 'github_pat_' + 'r'.repeat(30) }).success && !props.GH_HOME_TOKEN, '틀린 열쇠·읽기만 되는 열쇠 거절'); ok(H('hpost_key', { token: 'github_pat_good' + 'x'.repeat(30) }).success, '맞는 열쇠');
const before = gh.head; const f = files[id], keep = f.text; f.text = keep.replace('6개월 이내', '6개월 이내, 업계 최고'); r = H('hpost_publish', { id }); ok(r.blocked && gh.head === before, '검문에 걸리면 서버도 안 올림'); f.text = keep;
gh.race = 1; r = H('hpost_publish', { id }); const P = '글/상속세-신고-언제까지/index.html';
ok(r.success && r.post.state === '올림' && r.post.posted === '2026-12-23', '올림'); ok(tree()['other.txt'] === 'o' && tree()['index.html'] === '<h1>' && tree()[P], '그사이 다른 커밋을 덮지 않고 한 커밋으로');
const pg = tree()[P]; ok(/<h1>상속세 신고, 언제까지\?<\/h1>/.test(pg) && /조종호 세무사/.test(pg) && /href="\/#ask"/.test(pg) && /&lt;b&gt;/.test(pg) && /<td class="n">6개월<\/td>/.test(pg) && /application\/ld\+json/.test(pg) && !/AI/.test(pg), '글 쪽 모양');
ok(JSON.parse(tree()['글/목록.json']).글[0].slug === '상속세-신고-언제까지' && /글 모두 보기/.test(tree()['글/index.html']) && tree()['sitemap.xml'].includes(encodeURI('/글/상속세-신고-언제까지/')) && !/chat|card/.test(tree()['sitemap.xml']), '목록·검색 지도');
ok(H('hpost_live', { id, stamp: r.stamp }).live && !H('hpost_live', { id, stamp: 'nope' }).live, '이번 판이 보이는지 확인');
// 4 고치기·내리기
today = '2026-12-25'; r = H('hpost_save', { id, title: '상속세 신고 기한', summary: '고친 요약입니다.' }); ok(r.post.state === '고침' && r.post.slug === '상속세-신고-언제까지' && files[id].name === '상속세 신고 기한.md', '올린 글은 주소 그대로·고침 표시');
r = H('hpost_publish', { id }); ok(r.success && r.post.edited === '2026-12-25' && /고침 2026-12-25/.test(tree()[P]) && JSON.parse(tree()['글/목록.json']).글.length === 1, '고친 것 올리기');
r = H('hpost_save', { title: '증여세 신고는 누가 하나요?', field: '증여', kind: '문답', summary: '받은 사람이 합니다.', body: body.replace(/상속/g, '증여') }); H('hpost_publish', { id: r.id });
ok(JSON.parse(tree()['글/목록.json']).글[0].kind === '문답' && /자주 묻는 질문/.test(tree()['글/index.html']) && /FAQPage/.test(tree()['글/증여세-신고는-누가-하나요/index.html']), '문답·자주 묻는 질문');
gh.up = false; ok(/틀렸거나 기한/.test(H('hpost_unpublish', { id }).error) && H('hpost_get', { id }).post.state === '올림', '깃허브 거절이면 상태 그대로'); gh.up = true;
r = H('hpost_unpublish', { id }); ok(r.success && r.post.state === '내림' && !(P in tree()) && !tree()['sitemap.xml'].includes(encodeURI('상속세')) && H('hpost_live', { id, gone: 1 }).live, '내리기'); ok(!H('hpost_unpublish', { id }).success, '두 번 내리기 막음');
today = '2026-12-30'; r = H('hpost_publish', { id }); ok(r.success && r.post.posted === '2026-12-30' && tree()[P], '다시 올리기');
// 5 바깥 판
r = H('hpost_out_write', { id, where: 'naver' }); ok(r.success && r.text.endsWith('원문: https://netax.kr/글/상속세-신고-언제까지/\n자문 의뢰: https://netax.kr') && H('hpost_get', { id }).outsText.naver === r.text && gh.ai.model === 'light', '바깥 판 다시 쓰기·저장');
r = H('hpost_out_mark', { id, where: 'naver', url: 'https://blog.naver.com/x/1' }); ok(r.post.outs[0].where === '네이버 블로그' && r.post.outs[0].url && H('hpost_get', { id }).post.state === '올림', '올린 곳 적기'); ok(H('hpost_out_mark', { id, where: 'naver', off: 1 }).post.outs.length === 0, '올린 곳 지우기'); ok(!H('hpost_out_mark', { id, where: 'naver', url: 'javascript:1' }).success, '이상한 주소 거절');
// 6 화면이 부르는 입구를 배포 직후 점검기가 모두 세는가(@1640 헛경고)
{ const a = G('SysAudit.js'), cut = f => a.slice(a.indexOf('function ' + f + '('), a.indexOf('\n}', a.indexOf('function ' + f + '(')) + 2), C = {}; vm.createContext(C);
  vm.runInContext(['sysAuditPrefixRoutes_', 'sysAuditScreenActions_', 'sysAuditServerActions_'].map(cut).join('\n'), C);
  const scr = C.sysAuditScreenActions_(G('manage/homepost.html')), srv = C.sysAuditServerActions_(G('Code.js'), {}, []), miss = scr.filter(x => srv.indexOf(x) < 0);
  ok(scr.length >= 10 && !miss.length, '점검기가 못 세는 입구: ' + miss.join(', ')); }
console.log((bad ? '실패 ' + bad : '모두 통과') + ' / ' + n); process.exit(bad ? 1 : 0);
