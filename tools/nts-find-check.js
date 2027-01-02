// [2026.12.25 택스캔버스 기능 흡수] 예규·판례 찾기(NtsFind.js)·지워진 예규 시험
//   node tools/nts-find-check.js <지워진예규.json>          — 누리집을 부르지 않는 시험(가짜 답)
//   node tools/nts-find-check.js <지워진예규.json> --live   — 실제 국세법령정보시스템으로 쟁점 찾기까지(1초 간격)
const fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process');
const G = path.join(__dirname, '..', 'gs-backend'), live = process.argv.includes('--live');
const file = process.argv.slice(2).filter(a => !a.startsWith('--'))[0];
const table = file ? fs.readFileSync(file, 'utf8') : JSON.stringify({ at: '2026-12-25', rows: [{ d: '20200101', s: '양도', g: '정비', t: '시험 제목', r: '상급심 판결', k: '서면-2019-부동산-9999', x: '서면-2015-부동산-0001, 재산세과-766' }] });
const fake = !file;
const props = {}, cache = {}; let calls = 0, saved = '', fakeRows = null;
const wrapFile = () => ({ getId: () => 'F1', getBlob: () => ({ getDataAsString: () => saved || table }), setContent: s => { saved = s; } });
const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const box = {
  console, JSON, Date, Math, Object, String, Number, Array, RegExp, Error,
  Utilities: { newBlob: s => ({ getBytes: () => Buffer.from(String(s)) }), sleep: ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, live ? ms : 0), formatDate: (d, z, f) => { const k = new Date(d.getTime() + 9 * 3600e3).toISOString(); return f === 'yyyyMMdd' ? k.slice(0, 10).replace(/-/g, '') : f === 'yyyy-MM-dd' ? k.slice(0, 10) : k; },
    base64Encode: b => Buffer.from(b).toString('base64'), computeDigest: (a, s) => require('crypto').createHash('md5').update(s).digest(), DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 } },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { if (v.length > 100000) throw new Error('cache too big'); cache[k] = v; }, remove: k => delete cache[k] }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => delete props[k] }) },
  DriveApp: { getFileById: () => wrapFile(), searchFiles: () => iter([{ getName: () => '개별검토서_시험.md', getParents: () => iter([{ getName: () => '보고서' }]) }, { getName: () => '_지워진예규.md', getParents: () => iter([]) }]) },
  getNetaxRootFolder_: () => ({ getFoldersByName: () => iter([{ getFilesByName: () => iter([wrapFile()]) }]) }),
  UrlFetchApp: { fetch: (url, o) => {
    calls++;
    if (!live) { const a = o.payload.actionId; const d = {}; d[a] = fakeRows ? fakeRows(a, JSON.parse(o.payload.paramData)) : { body: [], totalCount: 0 }; return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ status: 'SUCCESS', data: d }) }; }
    const args = ['-s', '-m', '40', '-w', '\n%{http_code}', '-A', 'Mozilla/5.0', '--data', '@-', url], form = Object.keys(o.payload).map(k => k + '=' + encodeURIComponent(o.payload[k])).join('&');
    const s = cp.execFileSync('curl', args, { input: form, maxBuffer: 3e7 }).toString('utf8'), i = s.lastIndexOf('\n');
    return { getResponseCode: () => Number(s.slice(i + 1)), getContentText: () => s.slice(0, i) };
  } }
};
vm.createContext(box);
for (const f of ['CiteCheck.js', 'NtsFind.js', 'NtsSets.js']) vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), box, { filename: f });
let ok = 0, bad = 0;

// 묶음 찾기·전문 읽기·저장 앞 문(NtsSets.js) — 가짜 답
function setsCheck(t) {
  const seenPd = [];
  const mk = (id, no, ttl, gist) => ({ dcm: { DOC_ID: id, NTST_DCM_DSCM_CNTN: no, TTL: ttl, GIST_CNTN: gist, FILE_CN: gist } });
  for (const k of Object.keys(cache)) delete cache[k];
  fakeRows = (a, pd) => { seenPd.push([a, pd]);
    if (a === 'ASIQTB002PR01') { const long = pd.dcmDVO.ntstDcmId === '20'; return { dcmDVO: { ntstDcmDscmCntn: '서면-2022-부동산-' + (1000 + Number(pd.dcmDVO.ntstDcmId)), ntstDcmTtl: '일시적 2주택', ntstDcmRgtDt: '20220301', ntstDcmGistCntn: '요지', ntstDcmCntn: '가'.repeat(long ? 50000 : 3000) } }; }
    return { body: [], totalCount: 0 }; };
  const r = box.ntsFind_({ sets: [{ name: '묶음', groups: [['증여받은 주택'], ['일시적']], law: '소득세법 시행령 제155조' }, { name: '예규만', groups: [['수증'], ['대체취득']], kind: '예규' }] });
  t('벌 찾기가 돎', r.ok, JSON.stringify(r).slice(0, 200));
  const pds = seenPd.map(x => JSON.stringify(x[1]));
  t('조문 번호로 거름', pds.some(x => x.includes('100000000000003956_0155005_')), pds[0]);
  t('첫 벌은 정확도·날짜 둘 다', pds.some(x => x.includes('SCORE/DESC')) && pds.some(x => x.includes('DCM_RGT_DTM/DESC')));
  t('부른 수 = 예규2+판례2+예규1', seenPd.length === 5, seenPd.length);
  const d = box.ntsFind_({ ids: ['11', '12'] });
  t('전문 여럿', d.ok && d.글.length === 2 && d.글[0].전문.length === 3000 && !d.이어읽기, JSON.stringify(d).slice(0, 150));
  t('끝까지 읽은 번호만 읽음', box.ntxUnread_('서면-2022-부동산-1011 과 서면-2022-부동산-7777', '', '').막을것.length === 1);
  const L1 = box.ntsFind_({ ids: '20' });
  t('긴 글은 이어읽기', L1.이어읽기 && L1.끝까지읽음 === 0, JSON.stringify(L1.이어읽기));
  t('덜 읽은 번호는 안 읽음', box.ntxUnread_('서면-2022-부동산-1020', '', '').막을것.length === 1);
  let n = L1.이어읽기, turns = 1; while (n && turns < 6) { n = box.ntsFind_({ ids: n }).이어읽기; turns++; }
  t('이어 읽으면 읽음', !n && box.ntxUnread_('서면-2022-부동산-1020', '', '').막을것.length === 0, turns);
  const B = txt => ({ id: 'b', name: 'save_file_to_folder', input: { name: '개별검토서_시험.md', content: txt } }), U = s => [{ role: 'user', content: s }];
  let b = B('근거: 서면-2022-부동산-7777 참조'), g = box.ntxToolGate_(b, 'C1', U('검토서 써라'));
  t('처음엔 돌려보냄', g && g.back && g.back.is_error && /7777/.test(g.back.content));
  b = B('근거: 서면-2022-부동산-7777 과 서면-2022-부동산-8888'); g = box.ntxToolGate_(b, 'C1', U('검토서 써라'));
  t('새 번호가 더 들면 다시 돌려보냄', g && g.back && !/7777/.test(g.back.content) && /8888/.test(g.back.content));
  b = B('근거: 서면-2022-부동산-7777 참조'); g = box.ntxToolGate_(b, 'C1', U('검토서 써라'));
  t('두 번째는 빼고 저장', g && g.cut.length === 1 && !/7777/.test(b.input.content) && /원문 확인 못 한 번호 뺌/.test(b.input.content), b.input.content);
  const M = U('이 답 봐라: 서면-2022-부동산-5555'); b = B('서면-2022-부동산-5555'); const g1 = box.ntxToolGate_(b, 'C2', M), g2 = box.ntxToolGate_(b, 'C2', M);
  t('세무사님 말씀의 번호: 한 번 묻고 그대로 둠', g1.back && !g2.back && g2.cut.length === 0 && g2.unread.length === 1 && /5555/.test(b.input.content));
  b = { id: 'e', name: 'edit_drive_file', input: { fileId: 'x', old_text: '서면-2022-부동산-6666 갑', new_text: '서면-2022-부동산-6666 을' } }; g = box.ntxToolGate_(b, 'C3', U('고쳐'));
  t('이미 있던 번호는 막지 않고 알림', g && !g.back && g.unread.length === 1);
  t('읽은 번호만이면 그냥 지나감', box.ntxToolGate_(B('서면-2022-부동산-1011, 소득세법 제89조'), 'C4', U('써')) === null);
  t('긴 번호의 앞부분만 지우지 않음', box.ntxStrip_('서면-2022-부동산-77771', ['서면-2022-부동산-7777']).includes('77771'));
  // 본문 칸엔 결론만, 전문은 붙임 html에 — 별지 관련 법령은 빼고, 번호로도 읽힘
  const base = fakeRows, b64 = s => Buffer.from(s).toString('base64');
  fakeRows = (a, pd) => {
    if (a === 'ASIQTB002PR01') return pd.dcmDVO.ntstDcmId !== '30' ? base(a, pd) : { dcmDVO: { ntstDcmId: '30', ntstDcmDscmCntn: '조심-2025-서-0099', ntstDcmTtl: '제목', ntstDcmRgtDt: '20250301', ntstDcmGistCntn: '요지', ntstDcmCntn: '심판청구를 기각한다.' },
      dcmHwpEditorDVOList: [{ dcmFleTy: 'html', dcmFleByte: '<p>1. 처분개요</p><p>' + '나'.repeat(1700) + '</p><p>심판청구를 기각한다.</p><p>&lt;별지&gt; 관련 법령</p><p>' + '법'.repeat(900) + '</p>' }] };
    return { body: a === 'ASIPDI002PR01' && JSON.stringify(pd).includes('2025-서') ? [mk('30', '조심-2025-서-0099', '제목', '요지')] : [], totalCount: 0 }; };
  const hz = box.ntsFind_({ ids: ['30'] }), hb = hz.글 && hz.글[0] && hz.글[0].전문 || '';
  t('붙임 html의 전문을 읽음', /처분개요/.test(hb) && hb.includes('나'.repeat(1700)), hb.slice(0, 80));
  t('별지 관련 법령은 뺌', !hb.includes('법'.repeat(50)) && /별지/.test(hb), hb.slice(-60));
  const hn = box.ntsFind_({ ids: ['조심-2025-서-0099'] });
  t('번호로도 전문을 읽음', hn.글 && hn.글.length === 1, JSON.stringify(hn).slice(0, 200));
  box.ntxReadFromTool_('lookup_nts_ruling', { ok: true, 있음: true, 같은번호: [{ 번호: '서면-2022-부동산-4444', 요지: '요지' }] });
  t('번호 찾기만 한 것은 읽음 아님', box.ntxUnread_('서면-2022-부동산-4444', '', '').막을것.length === 1);
  fakeRows = null; for (const k of Object.keys(cache)) delete cache[k]; for (const k of Object.keys(props)) if (/^NTX_/.test(k)) delete props[k];
}
// [2026-12-30 나-3] 값싼 AI 거르기 · 막힐 때 법제처(NtsFind.js) — 가짜 AI·가짜 법제처, 진짜 부르는 함수(caseProcAiCall_·cxMask_·toolSearchTaxPrecedent)는 원본 글 그대로
function siftCheck(t) {
  const cut = (f, n) => { const s = fs.readFileSync(path.join(G, f), 'utf8').replace(/\r\n/g, '\n'), i = s.search(new RegExp('^(?:function|const|var) ' + n.replace('$', '\\$') + '\\b', 'm')); if (i < 0) throw new Error(n + ' 없음'); const e = /^(?:\}|\};|.*;)$/m, one = /^(?:const|var) .*;[^\n]*$/m.exec(s.slice(i)); if (one && one.index === 0) return one[0]; const m = /\n\};?\n/.exec(s.slice(i)); return s.slice(i, i + m.index + 3); };
  vm.runInContext([['FileSafe.js', 'docGuard_'], ['CrossCheck.js', 'cxMask_'], ['AiLeadLive.js', 'CASEPROC_AI_LIGHT_MODEL_'], ['AiLeadLive.js', 'CASEPROC_AI_KRW_'], ['AiLeadLive.js', 'CASEPROC_AI_DRY_'], ['AiLeadLive.js', 'caseProcAiMaskMsgs_'], ['AiLeadLive.js', 'caseProcAiCall_'], ['AiLeadLive.js', 'caseProcAiText_'], ['Code.js', 'MODEL_CONFIG'], ['Code.js', 'TAX_PRECEDENT_CATEGORY_'], ['Code.js', 'lawQueryCap_'], ['Code.js', 'toolSearchTaxPrecedent']].map(x => cut(x[0], x[1])).join('\n'), box);
  props.ANTHROPIC_API_KEY = 'test'; props.LAW_OC = 'LAWKEY9'; delete props.NTF_SIFT;
  const logs = [], sent = []; let answer = null, blocked = false, lawXml = null; const lawUrls = [];
  box.buildClaudeUsageInfo_ = (j, cfg, model, x, meta) => { logs.push({ model, meta }); return { costUsd: 0.002 }; }; box.ai_logPaid_ = () => {};
  const oldFetch = box.UrlFetchApp.fetch;
  box.UrlFetchApp.fetch = (url, o) => {
    if (/anthropic/.test(url)) { const p = JSON.parse(o.payload); sent.push(p); const n = Number(/\[목록 (\d+)건\]/.exec(p.messages[0].content)[1]); const r = answer(n, p); return { getResponseCode: () => r.code || 200, getContentText: () => JSON.stringify(r.body || { stop_reason: r.stop || 'end_turn', content: [{ type: 'text', text: r.text }], usage: {} }) }; }
    if (/law\.go\.kr/.test(url)) { lawUrls.push(url); return { getResponseCode: () => 200, getContentText: () => lawXml }; }
    if (blocked) return { getResponseCode: () => 403, getContentText: () => 'blocked' };
    return oldFetch(url, o);
  };
  // 아주 작은 XML 읽개(법제처 답 꼴만)
  const node = x => { const m = /^\s*(?:<\?[^>]*>)?\s*<([^\s>]+)[^>]*>([\s\S]*)<\/\1>\s*$/.exec(x), kids = []; let r = m[2], k; const re = /<([^\s>\/]+)[^>]*>([\s\S]*?)<\/\1>/g; while ((k = re.exec(r))) kids.push(k[0]); const el = { getName: () => m[1], getText: () => m[2].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&'), getChildren: n => kids.map(node).filter(c => !n || c.getName() === n), getChild: n => kids.map(node).filter(c => c.getName() === n)[0] || null, getChildText: n => { const c = el.getChild(n); return c && c.getText(); } }; return el; };
  box.XmlService = { parse: x => ({ getRootElement: () => node(x) }) };
  const mk = (i, k) => ({ dcm: { DOC_ID: k + i, NTST_DCM_DSCM_CNTN: (k === '9' ? '조심-2024-서-' : '서면-2024-부동산-') + (3000 + i), TTL: '일시적 2주택 증여 ' + i, GIST_CNTN: '수증 주택 요지 ' + i, NTST_DCM_DCS_CL_NM: k === '9' ? (i > 37 ? '취소' : '기각') : '', DCM_RGT_DTM_S: '20240101' } });
  let nR = 40, nC = 40;
  const nts = (a, pd) => ({ body: a !== 'ASIPDI002PR01' ? [] : /precedent/.test(pd.collectionName) ? Array.from({ length: nC }, (_, i) => mk(i, '9')) : Array.from({ length: nR }, (_, i) => mk(i, '1')) });
  const clear = () => { for (const k of Object.keys(cache)) delete cache[k]; };
  const run = (arg, o) => { clear(); logs.length = sent.length = lawUrls.length = 0; fakeRows = nts; return box.ntsFind_(Object.assign({ sets: [{ groups: [['증여받은 주택'], ['일시적']], law: '소득세법 시행령 제155조' }] }, arg)); };
  const all = g => (n, p) => ({ text: JSON.stringify(Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, g(i + 1, n)]))) });
  const nos = r => [].concat((r.예규 || {}).목록 || [], (r.판례 || {}).목록 || []).map(x => x.번호), offs = r => [].concat((r.예규 || {}).뺀것 || [], (r.판례 || {}).뺀것 || []);
  props.NTF_SIFT = '끄기'; answer = all(() => '가+'); const base = run({}), N = nos(base).length;
  t('끄면 AI를 안 부르고 그대로', sent.length === 0 && !base.거름 && N === 60, N); delete props.NTF_SIFT;
  answer = all(i => i % 3 === 0 ? '가+' : '다-'); const r1 = run({}), k1 = nos(r1), o1 = offs(r1);
  t('거르면 서른 건쯤', k1.length >= 30 && k1.length < 45, k1.length);
  t('남긴 것 + 뺀 것 = 찾은 것', k1.length + o1.length === N && nos(base).every(n => k1.includes(n) || o1.some(x => x.indexOf(n + ' ') === 0)), [k1.length, o1.length]);
  t('같은 쟁점이라 한 것은 하나도 안 빠짐', nos(base).filter((n, i) => (i + 1) % 3 === 0).every(n => k1.includes(n)));
  t('차례 그대로·점수 앞줄 여덟은 늘 남음', JSON.stringify(k1.filter(n => /^서면/.test(n)).slice(0, 8)) === JSON.stringify(nos(base).slice(0, 8)), k1.slice(0, 9));
  t('뒤에 따로 붙인 이긴 결정은 그대로', JSON.stringify(r1.판례.더본이긴결정) === JSON.stringify(base.판례.더본이긴결정));
  t('모델·비용 기록', sent.length === 1 && sent[0].model === 'claude-haiku-5-5' && logs.length === 1 && logs[0].meta.kind === '예규 거르기', logs);
  const again = (fakeRows = nts, box.ntsFind_({ sets: [{ groups: [['증여받은 주택'], ['일시적']], law: '소득세법 시행령 제155조' }] })); t('다시 찾으면 AI를 또 부르지 않고 같은 답', sent.length === 1 && JSON.stringify(nos(again)) === JSON.stringify(k1));
  answer = all(i => i > 20 && i <= 25 ? '가-' : '나?'); const rm = run({}); t('모두 애매하다 해도 서른 건·제목은 다 보임', nos(rm).length === 30 && offs(rm).every(x => /일시적 2주택 증여 \d+ — 수증 주택 요지 \d+… \(애매/.test(x)), offs(rm)[0]);
  t('제목에 갈래 말이 둘 들면 남김', box.ntfTitleHit_({ sets: [{ groups: [['수증'], ['일시적']] }] }, '수증 주택의 일시적 2주택') && !box.ntfTitleHit_({ sets: [{ groups: [['수증'], ['일시적']] }] }, '일시적 2주택') && box.ntfTitleHit_({ words: ['일시적 증여'] }, '증여받은 집과 일시적 2주택'));
  // 양쪽 결론 — 불리한 예규·이긴 결정을 모두 「다」라 해도 남긴다
  answer = all((i, n) => i > 25 && i <= 30 ? '다-' : i > 30 ? '다?' : '가+'); const r2 = run({}); const lose = nos(base).slice(25, 30).filter(n => nos(r2).includes(n)).length; t('불리한 예규도 셋은 남음', lose >= 3, lose);
  // 이상한 답은 모두 그대로
  const same = (n, r) => t(n, JSON.stringify(nos(r)) === JSON.stringify(nos(base)) && offs(r).length === 0 && /거르지 못해/.test(r.거름 || ''), [nos(r).length, r.거름]);
  answer = () => ({ text: '죄송합니다' }); same('글로 답하면 그대로', run({}));
  answer = all(() => '다?'); same('모두 다르다면 그대로', run({}));
  answer = n => ({ text: '{"1":"가+","2":"다?"}' }); same('순번이 빠지면 그대로', run({}));
  answer = n => Object.assign(all(() => '가+')(n), { stop: 'max_tokens' }); same('잘린 답은 그대로', run({}));
  answer = () => ({ code: 400, body: { error: { message: 'bad' } } }); same('AI 오류면 그대로', run({}));
  const mask = box.cxMask_; box.cxMask_ = () => { throw new Error('가림 못 받음'); }; answer = all(() => '가+'); same('가림을 못 하면 보내지 않고 그대로', run({})); t('가림 실패 때 부름 0', sent.length === 0); box.cxMask_ = mask;
  // 가림 — 검색어의 번호가 나가지 않는다
  run({ sets: [{ groups: [['증여 010-' + '1234-5678', '80010' + '1-1234567'], ['일시적']] }] }); t('검색어 번호를 가리고 보냄', sent.length === 1 && !/5678|1234567/.test(JSON.stringify(sent[0])), sent[0] && sent[0].messages[0].content.slice(0, 120));
  run({ action: 'nts_find' }); t('화면 탭은 거르지 않음(0원)', sent.length === 0);
  nR = nC = 10; run({}); t('짧은 목록은 거르지 않음', sent.length === 0); nR = nC = 40;
  const w = (answer = all(i => i % 2 ? '가+' : '다?'), run({ sets: undefined, words: ['일시적 이월과세'], limit: 40 })); t('낱말 찾기도 거름', sent.length === 1 && offs(w).length > 0 && nos(w).length >= 30, [nos(w).length, offs(w).length]);
  // 막힐 때 법제처
  blocked = true; lawXml = '<?xml version="1.0"?><CgmExpc><target>ntsCgmExpc</target><totalCnt>1</totalCnt><cgmExpc id="1"><법령해석일련번호>77</법령해석일련번호><안건명><![CDATA[증여받은 주택 일시적 2주택]]></안건명><안건번호>서면-2024-부동산-3001</안건번호><해석일자>2024.01.01</해석일자><법령해석상세링크>/DRF/lawService.do?OC=LAWKEY9&amp;target=ntsCgmExpc&amp;ID=77</법령해석상세링크></cgmExpc></CgmExpc>';
  const L = run({}), lx = L.예규 && L.예규.목록[0]; t('막히면 법제처에서 찾음', L.ok && L.막힘 && lx && lx.번호 === '서면-2024-부동산-3001' && lx.날짜 === '2024-01-01', L);
  t('법제처 열쇠가 답에 안 실림', !/LAWKEY9/.test(JSON.stringify(L)) && /ID=77/.test(lx.원문), lx && lx.원문); t('법제처 조건', lawUrls.every(u => (u.match(/display=/g) || []).length === 1 && /target=ntsCgmExpc/.test(u)) && lawUrls.some(u => /search=2/.test(u)) && lawUrls.length <= 8, lawUrls.length);
  lawXml = '<Response><result>사용자 정보 검증에 실패하였습니다.</result></Response>'; const L2 = run({}); t('법제처도 거절하면 까닭을 말함', !L2.ok && /국세법령정보시스템 응답 403/.test(L2.error) && /검증에 실패/.test(L2.error) && lawUrls.length === 1, L2.error);
  t('판례만 찾을 땐 법제처로 안 감', !run({ kind: '판례' }).ok && lawUrls.length === 0); t('검색어가 없을 땐 안 감', (() => { lawUrls.length = 0; return !box.ntsFind_({ words: [] }).ok && lawUrls.length === 0; })());
  blocked = false; box.UrlFetchApp.fetch = oldFetch; fakeRows = null; clear();
}
const t = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗ ' + n + (x !== undefined ? ' — ' + String(JSON.stringify(x)).slice(0, 260) : '')); } };
const T = JSON.parse(table), uniq = [], dup = [];
T.rows.filter(r => !r.g || r.g === '정비').forEach(r => box.ntmSplit_(r.x).forEach(n => { const k = box.ntmKey_(n); if (!/\d$/.test(k)) return; (box.ntmUnique_(k) ? uniq : dup).push(n); }));
const pick = (a, n) => a.filter((x, i) => i % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n);
// 1) 지워진 예규 스무 개 → ⛔, 누리집을 부르지 않는다
pick(uniq, 20).forEach(n => { const c0 = calls, r = box.citeCheckRuling_({ 근거: n }, { left: 5 }); t('지워진 ' + n, r.표시 === '⛔' && calls === c0, r); });
// 2) 해마다 되풀이되는 번호는 잘라 말하지 않는다
pick(dup, 8).forEach(n => { const h = box.ntsMntcHit_(n); t('되풀이 번호 ' + n, h && h.같은번호가능, h); });
// 3) 산 예규는 지워졌다고 하지 않는다
const alive = fake ? ['서면-2021-부동산-2222'] : ['서면-2026-부동산-3829', '서면-2021-부동산-2222', '재삼46014-1691', '서면-2016-상속증여-4779'];
alive.forEach(n => { const h = box.ntsMntcHit_(n); t('산 예규 ' + n, !h || h.같은번호가능, h); });
// 4) 표를 못 읽어도 예전 길로
t('빈 번호', box.ntsMntcHit_('') === null);
// 5) 찾는 말에서 사람 번호가 빠진다
const s5 = box.ntfSafe_('이월과세 010-' + '1234-5678 8001' + '01-1234567'); t('번호 가림', !/1234/.test(s5) && /이월과세/.test(s5), s5);
t('빈 말', box.ntsFind_({ words: [] }).ok === false);
if (!live) {
  // 6) 새 정비분만 더하고 쓰인 곳을 찾는다 · 깨진 표는 안 고친다
  if (T.rows.length >= 500) {
    fakeRows = (a) => a === 'ASIQTF001MR01' ? { itlMntcDVOList: [{ frsRgtDtm: '20261224', ntstTlawClNm: '양도', ntstItrpMntcSchuNm: '정비', ntstItrpMntcTtl: '새로 지운 시험 글', ntstItrpMntcCntn: '법령개정', mntnCase: '서면-2026-부동산-3829', dltCase: '서면-2024-부동산-7777', cntsPrtsNo: '서면-2024-부동산-7777' }] } : { body: [] };
    const r = box.ntsMntcRefresh_(0);
    t('새 정비분 한 건', r.새정비 && r.새정비.length === 1 && JSON.parse(saved).rows.length === T.rows.length + 1, r);
    const h = box.ntsMntcHit_('서면-2024-부동산-7777'); t('새 정비분이 곧바로 ⛔', !!h && !h.같은번호가능, h);
    t('쓰인 곳 — 밑줄 파일은 뺌', r.쓰인곳 && r.쓰인곳.length === 1 && /개별검토서/.test(r.쓰인곳[0].파일) && /7777/.test(props.NTM_USED || ''), r.쓰인곳);
    const r2 = box.ntsMntcRefresh_(0); t('다시 돌리면 0건', r2.새정비 && r2.새정비.length === 0, r2.새정비);
    saved = '{"rows":[]}'; t('깨진 표는 안 고침', !!box.ntsMntcRefresh_(0).error && saved === '{"rows":[]}');
  }
} else {
  // 7) 실제 찾기 — 쟁점마다 앞 열 건에 그 쟁점 글이 들었나
  const Q = [
    ['배우자 증여 주식 이익소각', ['배우자 증여 주식 소각', '의제배당 자기주식 배우자', '부당행위계산 주식 소각 증여'], /소각|자기주식/],
    ['일시적 2주택 증여로 받은 집', ['일시적 2주택 증여', '1세대1주택 일시적 증여받은 주택'], /일시적|2주택|1세대/],
    ['세대생략 할증 분모', ['세대생략 할증과세', '세대를 건너뛴 상속 할증'], /세대/],
    ['동거주택 상속공제', ['동거주택 상속공제', '동거주택 무주택 상속인'], /동거주택/],
    ['자경농지 감면 재촌', ['자경농지 감면 재촌', '8년 자경 직접 경작'], /자경|경작|농지/],
    ['저가양수 이익 증여', ['저가양수 이익 증여 특수관계', '저가 양도 증여의제 시가'], /저가|고가|시가/],
    ['비사업용토지 부득이한 사유', ['비사업용토지 부득이한 사유', '비사업용 토지 사용 제한 법령'], /비사업용/],
    ['가업상속공제 사후관리', ['가업상속공제 사후관리', '가업상속 고용 유지 추징'], /가업/],
    ['추정상속재산 용도 불분명', ['추정상속재산 용도 객관적', '상속개시전 처분재산 사용처'], /추정상속|처분재산|사용처|인출|용도/],
    ['차명주식 명의신탁 증여의제', ['명의신탁 증여의제 주식', '차명주식 조세회피목적'], /명의신탁|차명/]];
  const only = process.argv.filter(a => a.startsWith('--q='))[0], [from, to] = only ? only.slice(4).split('-').map(Number) : [0, 10];
  for (const [name, words, re] of Q.slice(from, to)) {
    const r = box.ntsFind_({ words, limit: 10 }), hit = g => g ? g.목록.filter(x => re.test(x.제목 + x.요지)).length : -1;
    console.log(name, '| 판례', r.판례 && r.판례.모은글, hit(r.판례) + '/10', JSON.stringify(r.판례 && r.판례.결과별 && [r.판례.결과별.납세자쪽, r.판례.결과별.과세관청쪽]), '| 예규', r.예규 && r.예규.모은글, hit(r.예규) + '/10', '⛔' + (r.예규 ? r.예규.목록.filter(x => x.지워짐).length : 0), r.ok ? '' : r.error);
    t(name, r.ok && hit(r.판례) >= 8 && hit(r.예규) >= 7);
    if (name.startsWith('저가')) { const w = box.ntsFind_({ words, kind: '판례', result: '납세자', limit: 10 }); t('납세자 쪽만', w.판례.목록.length > 0 && w.판례.목록.every(x => box.ntfSide_(x.결과.replace(/\(.*/, '')) === '납세자'), w.판례.목록.map(x => x.결과)); }
  }
}
// [2026-12-25] 줄여 쓴 번호 「서면4팀-1447」 = 창고 이름 「서면인터넷방문상담4팀-1447」 — 있는 예규를 없는 번호라 하던 것
t('서면4팀 줄임 번호', box.ntsKey_('서면4팀-1447') === box.ntsKey_('서면인터넷방문상담4팀-1447') && box.ntsKey_('서면 4팀-1447') === box.ntsKey_('서면4팀-1447') && box.ntsKey_('서면1팀-1447') !== box.ntsKey_('서면4팀-1447') && box.ntsKey_('서면-2016-상속증여-4779') === '서면-2016-상속증여-4779');
if (!live) setsCheck(t);
if (!live) siftCheck(t);
console.log((bad ? '실패 ' + bad + ' · ' : '') + '통과 ' + ok + ' · 누리집 부름 ' + (live ? calls : 0));
process.exit(bad ? 1 : 0);
