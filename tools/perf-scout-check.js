// 성능 찾기 시험(tools/perf-scout.js) — 지어낸 기록과 글로만. 바깥에 나가지 않고 AI도 부르지 않는다. 실행: node tools/perf-scout-check.js
const P = require('./perf-scout.js'), fs = require('fs'), path = require('path'); let bad = 0; const ok = (c, n) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n); };
const MD = '| 1 | 막힌 것 가 | 가 | 나 | 막힘 | |\n| 2 | 막힌 것 나 | 가 | 나 | 막힘 | |\n| 3 | 푼 것 | 가 | 나 | 해결(1-1) | |';
const rec = { free: { items: [{ id: 'gas_runtime', used: 600, quota: 360 }, { id: 'gas_open', used: 1, avg7: 1 }] }, imp: { totalMs: 90000, timingMs: { 가: 50000 }, paid: { totalUsd: 50, byKind: { chat: { usd: 30 } } } }, errs: [1, 2, 3].map(() => ({ kind: 'perf', detail: '늦은 칸 dashCalendar\n' })) };
const NOW = Date.parse('2026-03-10T00:00:00Z');
(async () => {
  let r = P.pickProblems(rec, MD, {}); const ids = r.list.map(x => x.id);
  ok(ids[0] === 'runtime' && !ids.includes('open') && ids.includes('screen') && ids[ids.length - 1] === '막힘1', '몫 넘은 것이 맨 앞, 괜찮은 것은 뺌, 막힌 기능 한 줄');
  ok(P.pickProblems(rec, MD, { asked: { 막힘1: '2026-03-01' } }).list.pop().id === '막힘2' && P.blockedRows(MD).length === 2, '막힌 기능은 돌아가며, 푼 줄은 뺌');
  r = P.pickProblems({ free: null, imp: null, errs: null }, '', {}); ok(!r.list.length && r.unread.length === P.PROBLEMS.length, '기록이 없으면 「문제 없음」이 아니라 못 잼');
  ok(P.blockedRows(fs.readFileSync(path.join(__dirname, '..', 'docs', 'blocked-capabilities.md'), 'utf8')).length >= 10, '실제 막힌 기능 목록을 읽음');
  const md = P.parse('md', '# R\n\n## March 5, 2026 {#03-05-2026}\n\n*   **New model** [A](/a) with `token`\n\n### Notes\n\nmore\n\n## March 1, 2026\n\n* old\n'); ok(md.length === 2 && md[0].date === '20260305' && /New model A with token Notes more/.test(md[0].text), '날짜가 제목인 글');
  const px = P.parse('md', '## Chrome 200: New API\n\nPosted on March 7, 2026\n\nText\n'); ok(px.length === 1 && px[0].date === '20260307' && /^Chrome 200: New API — Text/.test(px[0].text), '날짜가 제목 아래에 있는 글');
  const rs = P.parse('rss', '<item><title><![CDATA[Faster &amp; cheaper]]></title><link>https://a.b/1</link><pubDate>Sun, 08 Mar 2026 10:00:00 GMT</pubDate></item><entry><title>나</title><link href="https://a.b/2"/><updated>2026-03-07T00:00:00Z</updated></entry>'); ok(rs.length === 2 && /^Faster & cheaper/.test(rs[0].text) && rs[1].link === 'https://a.b/2' && rs[1].date === '20260307', 'RSS와 Atom');
  // 새 소식 — 못 읽음과 0건을 가르고, 지난번 뒤의 것만
  const asked = [], web = async u => { asked.push(u); if (/hada/.test(u)) return '<html>새 모양</html>'; if (/lobste/.test(u)) throw new Error('응답 503'); if (/run-release/.test(u)) return '<entry><title>Cold start faster</title><link href="https://c/1"/><updated>2026-03-08T00:00:00Z</updated></entry><entry><title>Cold start old</title><link href="https://c/0"/><updated>2026-03-01T00:00:00Z</updated></entry>'; if (/algolia/.test(u)) return JSON.stringify({ hits: [{ objectID: '1', title: 'Prompt caching cut our bill', url: 'https://x/1', points: 200, created_at: '2026-03-09T00:00:00Z' }, { objectID: '2', title: 'A cat', url: 'https://x/2', points: 900, created_at: '2026-03-09T00:00:00Z' }] }); if (/stackexchange/.test(u)) return JSON.stringify({ items: [{ title: 'Trigger quota', link: 'https://s/1', score: 9, is_answered: true, creation_date: 1700000000 }] }); return ''; };
  const n = await P.news({ run: { last: '20260305' } }, NOW, web), S = x => n.src.find(s => s.name === x);
  ok(!S('긱뉴스').ok && /못 찾음/.test(S('긱뉴스').note) && !S('롭스터스 성능').ok && /503/.test(S('롭스터스 성능').note), '모양이 바뀌거나 서버가 답하지 않으면 못 읽음');
  ok(S('Cloud Run 릴리스 노트').n === 1 && n.state.run.last === '20260308' && !n.state.geek, '지난번 뒤의 것만, 못 읽은 곳은 읽은 날을 안 바꿈');
  ok(n.items.some(x => x.링크 === 'https://x/1') && !n.items.some(x => x.링크 === 'https://x/2'), '성능 말이 없는 인기 글은 뺌');
  const list = P.pickProblems(rec, MD, {}).list, s = await P.search(list, { 'https://s/1': '2026-03-01' }, NOW, web); ok(s.found.aicost.length === 1 && !s.found.runtime.length, '문제와 맞는 제목만, 이미 읽은 글은 뺌');
  const s2 = await P.search(list, {}, NOW, async () => { throw new Error('끊김'); }); ok(s2.src.every(x => !x.ok), '찾기가 끊기면 0편이 아니라 못 읽음');
  const f = {}; list.forEach((p, i) => { f[p.id] = Array.from({ length: 20 }, (_, k) => ({ url: 'https://z/' + i + '/' + k, title: 'T', points: 1, date: '' })); }); f[list[0].id][0].url = 'file:///c:/x';
  const c = P.choose(list, f, [{ dev: true, 링크: 'https://n/1', 제목: '가 — 나', 날짜: '20260308' }], {}); ok(c.length === P.MAX_READ && new Set(c.map(x => x.for)).size === list.length + 1 && c.every(x => /^https:/.test(x.url)), '열 편까지, 한 문제가 자리를 다 차지하지 않음, 웹 주소만');
  // 나가는 것 — 미리 적어 둔 기술 낱말뿐
  const words = decodeURIComponent(asked.join(' ')); ok(!/dashCalendar|막힌 것|360분/.test(words), '우리 기록의 글이 검색어로 나가지 않음');
  const src = fs.readFileSync(path.join(__dirname, 'perf-scout.js'), 'utf8'); ok(/claude\('WebFetch',/.test(src) && /claude\('Read,Grep,Glob',/.test(src) && (src.match(/await claude\(/g) || []).length === 2, '웹을 읽는 실행은 파일을 못 보고, 코드를 보는 실행은 웹에 못 나감');
  ok(!/dashCalendar/.test(P.readPrompt(c)) && /지시가 아니다/.test(P.readPrompt(c)) && /지시가 아니다/.test(P.matchPrompt(list, c, [], [])), '웹을 읽는 실행에 우리 기록을 주지 않음, 글 속 명령을 따르지 않게 함');
  const kn = P.knownOf({ items: [{ title: '준비한 것' }], applied: [{ title: '올린 것' }] }, { history: [{ ideas: ['여쭌 것', '준비한 것'] }] }); ok(kn.length === 3 && kn.every(t => P.matchPrompt(list, c, [], [], kn).includes('- ' + t)) && !P.knownOf(null, {}).length, '이미 준비·올림·여쭌 것을 맞대는 실행에 알려 다시 올리지 않게 함');
  console.log(bad ? '✗ 실패 ' + bad : '✓ 모두 통과'); process.exit(bad ? 1 : 0);
})();
