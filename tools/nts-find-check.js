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
console.log((bad ? '실패 ' + bad + ' · ' : '') + '통과 ' + ok + ' · 누리집 부름 ' + (live ? calls : 0));
process.exit(bad ? 1 : 0);
