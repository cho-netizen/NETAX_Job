// [2026-12-30 다-2] 지난 상담 찾기 흉내 시험 — node tools/recall-check.js   (가짜 상담만, 바깥으로 나가지 않음, 0원)
//  진짜 서버 코드(Code.js callClaude·job_lookup_·NexTalk.js·FreeGate.js)와 진짜 Cloud Run 코드(cloudrun-recall/index.js·server.js)를 이어 돌린다.
//  가짜인 것: 드라이브·시트·구글 표 확인·bge-m3(낱말 묶음). 그래서 「얼마나 잘 찾나」는 여기서 재지 못한다.
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), GS = path.join(ROOT, 'gs-backend'), CR = path.join(ROOT, 'cloudrun-recall'), G = (f) => fs.readFileSync(path.join(GS, f), 'utf8');
let pass = 0; const bad = []; const ok = (c, m, x) => { if (c) pass++; else bad.push(m + (x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); };

// ── 가짜 드라이브 ──
let seq = 0, clock = Date.parse('2026-12-30T00:00:00Z'), searchFail = false;
const F = {};
const mk = (name, parent, text) => { const id = 'id' + (++seq); F[id] = { id, name, parent, text, at: ++clock, dir: text === undefined }; return id; };
const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const wrap = (x) => ({ getId: () => x.id, getName: () => x.name, getLastUpdated: () => new Date(x.at), getParents: () => iter(F[x.parent] ? [wrap(F[x.parent])] : []), getBlob: () => ({ getDataAsString: () => x.text }), setContent: (t) => { x.text = t; x.at = ++clock; },
  getFiles: () => iter(kids(x.id, false)), getFolders: () => iter(kids(x.id, true)), getFoldersByName: (n) => iter(kids(x.id, true).filter((k) => k.getName() === n)), getFilesByName: (n) => iter(kids(x.id, false).filter((k) => k.getName() === n)), createFile: (n, t) => wrap(F[mk(n, x.id, t)]) });
const kids = (id, dir) => Object.values(F).filter((x) => x.parent === id && x.dir === dir).map(wrap);
const root = mk('고객사건', ''), netax = mk('0 NETAX', ''), sys = mk('_AI대화기록', root), memo = mk('일반메모', netax), inbox = mk('_상담녹음보관함', root);
let CASES = [], LOGS = [];
const addCase = (id, name, cust, sem, o) => { const f = mk(name, root); CASES.push(Object.assign({ id, 사건명: name, 고객명: cust, 고객ID: 'K' + id, 납세자: cust, 세목: sem, 업무유형: '자문', 의뢰일: '2026-05-01', 개요: '', 폴더ID: f }, o || {})); return f; };
const fA = addCase('A', '가나다(가나다)_증여', '가나다', '증여'), fB = addCase('B', '라마바(라마바)_사업', '라마바', '사업'), fC = addCase('C', '사아자(사아자)_증여', '사아자', '증여');
addCase('D', '차카타(차카타)_상담', '차카타', '상속', { 개요: '아버님이 돌아가신 뒤 형제끼리 재산을 어떻게 나눌지 물으심', 폴더ID: '' });
const talkA = mk('상담내용_20260501_1000.md', fA, '# 상담내용 — 가나다\n\n- 상담 일시: 2026-05-01 10:00\n- 원본 음성: 상담녹음/x\n\n## 핵심 요약\n부모가 임대보증금 732,500,000원을 자녀가 떠안는 조건으로 아파트를 넘기려 함. 잔금일은 2026-07-15.\n연락처 010-1234-5678, 주민번호 900101-' + '1234567, 입금 계좌 국민 123456-01-123456.\n입금 2026-08-01 예정\n\n---\n\n## 녹취록 전문\n\n[고객] (00:10) 전세 낀 집을 아들에게 물려주고 싶어요.\n');
mk('의뢰서_사업.md', fB, '# 의뢰서\n## 상담 메모\n- 그만둔 직원 퇴직금을 언제 신고하는지 물으심. 퇴사일은 3월 말\n## 거래\n비밀답변서글자\n');
mk('의뢰서_증여.md', fC, '## 상담기록 (2026-06-01 · 녹음)\n\n녹음요약겹침글자입니다\n\n---\n\n## 상담기록 (2026-06-02 · 메모)\n\n### 요점\n시골 논과 밭을 팔 때 세금이 얼마인지 물으심\n\n---\n\n# 의뢰서\n## 상담 메모\n- 성명:\n- 요청:\n');
mk('종합검토서.md', fA, '검토서글자 부담부증여 결론'); mk('의뢰서_양식.md', netax, '## 상담 메모\n양식 폴더에 있는 글이라 넣지 않는다\n');
mk('상담내용_20260601_0900.md', inbox, '# 상담내용 — 사건 미지정\n## 핵심 요약\n세무조사 통지를 받았는데 조사관이 언제 오는지 걱정하심\n');
mk('사무실.md', memo, '직원 회의는 매달 첫 월요일 아침에 한다');
LOGS = [{ id: 'l1', 고객명: '파하거', 유형: '전화', 내용: '상속세 분납을 할 수 있는지 전화로 물으심', 날짜: '2026-04-01', 사건ID: '', 금액: '' }, { id: 'l2', 고객명: '파하거', 유형: '수금', 내용: '수금글자 자문료를 받았습니다 확인', 금액: 550000, 사건ID: '' }, { id: 'l3', 고객명: '너더러', 유형: '메모', 내용: '지운사건글자 예전 상담 내용 [삭제된 사건: 너더러]', 사건ID: '', 금액: '' }];

// ── 서버 ──
const props = {}, cache = {}, calls = { save: 0, embed: 0 }; let dead = false, URLV = '';
const ctx = { console: { log() {}, error() {} }, Buffer,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  DriveApp: { getFileById: (i) => wrap(F[i]), getFolderById: (i) => wrap(F[i]) },
  Drive: { Files: { list: (a) => { if (searchFail) throw new Error('드라이브 막힘'); if (!/ and trashed = false$/.test(a.q)) throw new Error('휴지통'); const p = /^name contains '([^']+)'/.exec(a.q), d = /^'([^']+)' in parents/.exec(a.q); if (!p && !d) throw new Error('물음 ' + a.q);
    const all = Object.values(F).filter((x) => p ? x.name.startsWith(p[1]) : x.parent === d[1]), at = Number(a.pageToken || 0); // 두 개씩 나눠 준다(이어 받기 시험)
    return { files: all.slice(at, at + 2).map((x) => ({ id: x.id, name: x.name, mimeType: x.dir ? 'application/vnd.google-apps.folder' : 'text/markdown', modifiedTime: new Date(x.at).toISOString(), parents: x.parent ? [x.parent] : undefined })), nextPageToken: at + 2 < all.length ? String(at + 2) : undefined }; } } },
  ScriptApp: { getIdentityToken: () => 'OFFICE' },
  Utilities: { formatDate: (d) => new Date(d).toISOString().slice(0, 10), sleep() {}, Charset: { UTF_8: 1 }, DigestAlgorithm: { SHA_256: 1, MD5: 2 }, computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(String(s)).digest()), base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64url'), base64Encode: (b) => Buffer.from(b).toString('base64'), base64Decode: (s) => Array.from(new Int8Array(Buffer.from(s, 'base64'))) } };
vm.createContext(ctx);
['Code.js', 'NexGate.js', 'NexJob.js', 'CrossCheck.js', 'NexTalk.js', 'FreeGate.js', 'NameWords.js'].forEach((f) => vm.runInContext(G(f), ctx));
Object.assign(ctx, { __cases: () => CASES, __logs: () => LOGS, __conv: wrap(F[sys]), __root: wrap(F[root]), __netax: wrap(F[netax]), __calls: calls });
vm.runInContext("work_getCases = () => ({ cases: __cases() }); job_findCase_ = (i) => __cases().find((c) => c.id === i) || null; client_getConsultLogs = () => ({ logs: __logs() }); ai_convFolder_ = () => __conv; getDefaultFolder = () => __root; getNetaxRootFolder_ = () => __netax; nxTalk_verify_ = (t, sa, aud) => t === 'JOB' && sa === RCL_SA_ && aud === RCL_AUD_; runLease_ = () => ({ ok: true, release() {} }); withLockStrict_ = (n, f) => f(); withLock_ = (n, f) => f();"
  + "DRIVE_TOOLS = []; ai_recordUsage_ = aiCostLog_ = ai_logToolErrors_ = function () {}; getClientActionTools_ = () => []; ntxToolGate_ = () => null; toolSaveFileToFolder = function () { __calls.save++; return { ok: true, id: 's' }; };", ctx);
const ev = (s) => vm.runInContext(s, ctx), idx = () => { const f = Object.values(F).find((x) => x.name === '_지난상담색인.json'); return f ? JSON.parse(f.text) : { docs: {} }; }, all = () => JSON.stringify(idx());

(async () => {
  const sent = [];
  const gasSrv = http.createServer((q, r) => { let s = ''; q.on('data', (d) => { s += d; }); q.on('end', () => { const b = JSON.parse(s); const o = ev('rclServe_')(b); sent.push({ b, o: JSON.parse(JSON.stringify(o)) }); r.end(JSON.stringify(o)); }); });
  await new Promise((r) => gasSrv.listen(0, r));
  fs.writeFileSync(path.join(require('os').tmpdir(), 'rcl-verify.js'), "module.exports={verifyIdToken:async({idToken,audience})=>({getPayload:()=>({iss:'https://accounts.google.com',email_verified:true,email:idToken==='OFFICE'&&audience==='AUD'?'office@example.test':'other@example.test'})})}");
  Object.assign(process.env, { GAS_URL: 'http://127.0.0.1:' + gasSrv.address().port + '/', FAKE_ID_TOKEN: 'JOB', FAKE_EMBED: path.join(CR, 'fake-embed.js'), FAKE_VERIFY: path.join(require('os').tmpdir(), 'rcl-verify.js'), ALLOWED_EMAILS: 'office@example.test', ID_AUDIENCE: 'AUD', WAIT_MS: '1' });
  const { run } = require(path.join(CR, 'index.js')), { server } = require(path.join(CR, 'server.js'));
  const L = console.log, logs = []; const night = async () => { sent.length = 0; console.log = (x) => logs.push(String(x)); const o = await run(); console.log = L; return o; };
  ok(new RegExp("RCL_MODEL_ = '" + require(path.join(CR, 'embed.js')).MODEL_TAG + "'").test(G('NexTalk.js')), '서버와 Cloud Run의 모델 이름이 다름');

  // ① 더하기
  let o = await night(), a = all();
  ok(!o.fail && o.docs === 7, '첫 밤에 일곱 건이 들어가야 함', o);
  ok(!/010-1234|5678|900101|1234567|123456-01/.test(a) && /\[가림\]/.test(a), '번호가 가려지지 않음');
  ok(/732,500,000원/.test(a) && /2026-07-15/.test(a) && /2026-08-01/.test(a), '금액·날짜까지 가림', a.match(/핵심|입금.{0,30}/g));
  ok(!/검토서글자|비밀답변서글자|수금글자|지운사건글자|양식 폴더|녹음요약겹침/.test(a), '넣지 않을 글이 들어감');
  ok(!/010-1234|900101/.test(JSON.stringify(sent)) && !sent.some((s) => /가나다\(|사건명/.test(JSON.stringify(s.o))), 'Cloud Run에 번호나 사건 이름이 넘어감');
  ok(!/임대보증금|퇴직금/.test(logs.join()), '작업 기록에 상담 글이 남음');
  o = await night(); ok(o.chunks === 0 && o.docs === 0, '바뀐 것이 없는데 다시 계산함', o); ok(all() === a, '바뀐 것이 없는데 색인을 다시 씀');

  // ② 찾기 — 진짜 server.js를 거쳐
  await new Promise((r) => server.listen(0, r)); const base = 'http://127.0.0.1:' + server.address().port;
  const ask = async (h) => { const r = await fetch(base + '/embed', { method: 'POST', headers: h, body: JSON.stringify({ q: '전세 낀 집' }) }); return r.status; };
  ok(await ask({}) === 401 && await ask({ Authorization: 'Bearer X' }) === 401 && await ask({ Authorization: 'Bearer OFFICE' }) === 200, '서비스가 사무소 표만 받아야 함');
  props.RECALL_URL = base; const vecs = {}, asked = [];
  ctx.UrlFetchApp = { fetch: (u, p) => { if (dead) throw new Error('끊김'); const q = JSON.parse(p.payload).q; asked.push(q); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(vecs[q]) }; } };
  const find = async (q, c) => { const m = ev('rclMask_')(q); vecs[m] = await (await fetch(base + '/embed', { method: 'POST', headers: { Authorization: 'Bearer OFFICE' }, body: JSON.stringify({ q: m }) })).json(); return JSON.parse(JSON.stringify(ev('job_lookup_')({ kind: 'past_talk', search: q }, c || {}))); };
  let r = await find('보증금 있는 집을 부담부증여로 하려던 분 010-9999-8888');
  ok(r.찾은것[0] && r.찾은것[0].caseId === 'A' && /떠안|전세 낀/.test(r.찾은것[0].대목) && /가나다/.test(r.찾은것[0].사건) && r.방법 === '뜻으로 찾음', '낱말이 다른 상담을 못 찾음', r);
  ok(!/9999/.test(asked.join()), '물음의 전화번호가 가려지지 않음');
  ok(r.찾은것.length <= 5 && new Set(r.찾은것.map((x) => x.caseId || x.사건)).size === r.찾은것.length, '같은 사건이 두 번 나옴');
  ok((await find('퇴사한 사람 정산 상담')).찾은것[0].caseId === 'B' && (await find('사망 뒤 재산 나누기')).찾은것.slice(0, 2).some((x) => x.caseId === 'D'), '의뢰서 메모·폴더 없는 사건의 개요를 못 찾음');
  ok(!(await find('임대보증금 떠안는 증여', { caseId: 'A' })).찾은것.some((x) => x.caseId === 'A'), '지금 사건 자신이 나옴');
  ok((JSON.parse(props['NXTALK_USE_' + ev('nxTalk_ym_')()] || '{}').recall || {}).n > 0, '찾기가 쓴 몫을 적지 않음');
  dead = true; r = await find('임대보증금 상담'); ok(/낱말로만/.test(r.방법) && r.찾은것[0].caseId === 'A', '서버가 끊기면 낱말로 찾아야 함', r); dead = false;

  // ③ 바꾸기
  wrap(F[talkA]).setContent('# 상담내용 — 가나다\n## 핵심 요약\n논을 파는 상담으로 고쳐 적음. 새글자표시입니다\n'); o = await night(); a = all();
  ok(o.docs === 1 && /새글자표시/.test(a) && !/732,500,000/.test(a), '바뀐 글만 바뀌어야 함', o);
  wrap(F[talkA]).setContent(F[talkA].text); o = await night(); ok(o.chunks === 0, '글이 같은데 시각만 바뀌어도 다시 계산함', o);

  // ④ 지우기
  const keep = CASES; CASES = CASES.filter((c) => c.id !== 'B'); r = await find('퇴사한 직원 퇴직금'); ok(!r.찾은것.some((x) => x.caseId === 'B' || /퇴직금/.test(x.대목)), '지운 사건이 바로 다음 물음에 나옴', r);
  ok(ev('rclDropCase_')('B') === 1 && !/퇴직금/.test(all()), '사건을 지울 때 색인에서 빼지 않음');
  ok(/rclDropCase_\(a\.caseId\)/.test(G('BgQueue.js')), '사건 지우기 뒷일이 색인을 부르지 않음');
  CASES = keep.filter((c) => c.id !== 'C' && c.id !== 'B'); o = await night(); ok(o.dropped === 1 && !/시골 논/.test(all()), '밤 작업이 지운 사건을 빼지 않음', o);
  a = all(); CASES = []; o = await night(); ok(o.fail && all() === a, '사건 목록을 못 읽었는데 색인을 비움'); CASES = keep.filter((c) => c.id !== 'B');
  searchFail = true; o = await night(); ok(o.fail && all() === a, '드라이브가 막혔는데 색인을 비움'); searchFail = false;
  process.env.FAKE_ID_TOKEN = 'BAD'; o = await night(); ok(o.fail && /인증/.test(o.why) && all() === a, '표가 틀려도 색인을 고침', o); process.env.FAKE_ID_TOKEN = 'JOB';
  props.RECALL_ON = '끄기'; o = await night(); ok(/꺼짐/.test(o.why) && ev('job_lookup_')({ kind: 'past_talk', search: '임대보증금 상담' }, {}).error, '끄기가 안 됨'); delete props.RECALL_ON;
  ok(/rclServe_\(body\)/.test(G('Code.js')), 'doPost 입구가 없음');

  // ⑤ 다른 고객 글 막기 — 진짜 callClaude의 도구 실행까지
  wrap(F[talkA]).setContent('# 상담내용\n부모가 임대보증금 732,500,000원을 자녀가 떠안는 조건으로 강남 아파트를 넘기려 한다고 말씀하심\n'); await night();
  const M = ev('MODEL_CONFIG'), MID = ev('DEFAULT_MODEL'), eff = Object.assign({ key: 'medium' }, ev('EFFORT_MAP').medium);
  const did = [{ role: 'user', content: '비슷한 상담 찾아라' }, { role: 'assistant', content: [{ type: 'tool_use', id: 't0', name: 'job_lookup', input: { kind: 'past_talk', search: 'x' } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't0', content: '{}' }] }];
  const act = (name, input, ms, c) => { calls.save = 0; const x = ev('callClaude')({ messages: ms || did, context: { aiPanel: 'tab', linkedCase: c === null ? null : { id: c || 'C' } }, costMeta: { convId: 'conv9' }, __remoteResult: { status: 200, json: { content: [{ type: 'tool_use', id: 't1', name, input }], usage: {} } } }, MID, M[MID], eff, 8000, { static: '', dynamic: '' }, 'k'); return (x.toolResults || [])[0] || x; };
  const no = (t) => t.is_error && /섞여 있다/.test(String(t.content));
  const save = (t, ms, c) => act('save_file_to_folder', { name: '검토.md', content: t }, ms, c);
  let t = save('비슷한 예로 임대보증금 732,500,000원을 자녀가 떠안는 조건으로 강남 아파트를 넘기려 한다고 했습니다'); ok(no(t) && calls.save === 0, '다른 고객 상담 글이 저장됨', t);
  ok(no(save('앞선 사례의 보증금은 732,500,000원이었습니다')), '다른 고객 금액이 지나감'); ok(no(save('가나다 님의 경우와 같습니다')), '다른 고객 이름이 지나감');
  ok(!no(save('부담부증여는 채무 인수분에 양도소득세가 과세됩니다. 공제 1,200,000,000원')), '보통 글까지 막음'); ok(!no(save('임대보증금 732,500,000원을 자녀가 떠안는 조건으로 강남 아파트를 넘기려 한다', did, 'A')), '그 고객 자신의 글까지 막음');
  ok(!no(save('가나다 님의 경우', [{ role: 'user', content: '보고서 써라' }])), '찾기를 쓰지 않은 대화까지 막음');
  ok(no(act('job_propose_action', { action: 'eum_draft', params: { caseId: 'C', text: '가나다 님도 그렇게 하셨습니다' } })) && no(act('send_email', { to: 'a', subject: '안내', body: '보증금 732,500,000원 사례' })) && no(act('job_propose_action', { action: 'blog_naver', params: { content: '가나다 님 사례' } }, did, null)), '문자·메일·블로그 길이 열려 있음');
  await find('임대보증금', { convId: 'conv10', caseId: 'C' }); ok(ev('rclGate_')({ name: 'save_file_to_folder', input: { content: '가나다 님 사례' } }, { convId: 'conv10', caseId: 'C' }, []) !== '', '지난 물음에서 찾은 것이 다음 물음 글에 섞이면 못 막음');
  const st = Object.values(F).find((x) => x.name === '_지난상담색인.json'), s0 = st.text; st.text = '{깨짐'; ok(no(save('아무 글')), '맞대지 못하면 막아야 함'); o = await night(); ok(o.fail && st.text === '{깨짐', '깨진 색인을 빈 것으로 덮음'); st.text = s0;

  gasSrv.close(); server.close();
  if (bad.length) console.log('✗ ' + bad.join('\n✗ ')); console.log((bad.length ? '실패 ' + bad.length + ' · ' : '') + '통과 ' + pass); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
