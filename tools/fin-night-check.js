// [2026-12-24] 금융거래 「밤 한 번 + 급할 때 즉시」 시험 — 세무사님 「금융거래를 밤작업 한번으로 하되, 급할때 즉시 돌릴 수 있는 장치를 마련해 두라」
//  진짜 서버 코드(FinProxy.js)를 가짜 시계·가짜 금융거래 서버로 하루 돌려 본다.
//  쓰는 법: node tools/fin-night-check.js   (고치기 전 판으로: FIN_SRC=옛 FinProxy.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(process.env.FIN_SRC || path.join(__dirname, '..', 'gs-backend', 'FinProxy.js'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? '✓ ' : '✗ ') + m); };

let NOW, props, calls, server, cases, logs;
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const at = s => new Date('2026-12-' + s + ':00+09:00').getTime();
const CASES = [
  { id: 'c1', 상태: '진행', 폴더ID: 'f1', 세목: 'inheritance', 사건명: '가상갑_상속_신고' },
  { id: 'c2', 상태: '진행', 폴더ID: 'f2', 세목: '', 사건명: '가상을_상속_조사' },
  { id: 'c3', 상태: '진행', 폴더ID: 'f3', 세목: 'transfer', 사건명: '가상병_양도_신고' },
  { id: 'c4', 상태: '완료', 폴더ID: 'f4', 세목: 'inheritance', 사건명: '가상정_상속_신고' }
];
function fresh() {
  props = {}; calls = []; logs = []; cases = CASES;
  server = () => ({ 시트: { name: '금융거래_통합', url: 'https://sheet/x' }, 계좌수: 1, 거래줄: 10, 검토: { changed: true, 요약: { 짚을곳: { A: 1 }, 여쭐것목록: [{ 누가: 'gas' }, {}] } } });
  const box = { console, Date: FakeDate, JSON, Math, String, Number, Array, Object, isNaN, RegExp,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k in props ? props[k] : null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    Utilities: { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd H' ? k.slice(0, 10) + ' ' + Number(k.slice(11, 13)) : k.slice(0, 16).replace('T', ' '); } },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
    manageApp_issueSessionToken_: () => 't',
    UrlFetchApp: { fetch: (u, o) => { const a = JSON.parse(o.payload).__manageBatch[0].args; calls.push(a[0] + ':' + a[1].caseId); NOW += 20000; const r = server(a[0], a[1].caseId); if (r instanceof Error) throw r; return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ __results: [r.error ? { error: r.error } : { __result: r }] }) }; } },
    work_getCases: () => cases === null ? { error: '못 읽음' } : { cases }, akReadCase_: id => CASES.find(c => c.id === id) || null,
    caseProcPatch_: (id, fn) => { fn({}); logs.push(id); }, caseProcLogTo_: () => {} };
  vm.createContext(box); vm.runInContext(SRC, box); return box;
}
// 1분 틱 흉내 — 시작 시각부터 끝 시각까지 1분마다(앞 틱이 길면 건너뜀)
function ticks(b, from, to) { NOW = at(from); const end = at(to); while (NOW < end) { const s = NOW; if (b.finNowRun_) b.finNowRun_(s, 280000); b.finAutoRun_(s, 280000); NOW = Math.max(s + 60000, NOW); } }
const n = id => calls.filter(c => c === 'fin_merge_auto:' + id).length;

let b = fresh();
ticks(b, '24T07:00', '24T23:59'); ok(calls.length === 0, '낮 17시간 — 저절로 부른 횟수 ' + calls.length + '(0이어야)');
if (!b.finNow_) { console.log('  (고치기 전 판 — 즉시 장치 없음)'); process.exit(1); }
ticks(b, '25T00:00', '25T06:30'); ok(n('c1') === 1 && n('c2') === 1, '밤 — 진행 상속 사건마다 한 번(' + n('c1') + '·' + n('c2') + ')');
ok(n('c3') === 0 && n('c4') === 0, '의뢰 안 된 양도 사건·완료 사건은 안 돌림');
const ask = JSON.parse(props.fin_ask_c1 || '{}'); ok(ask.n === 2 && ask.url === 'https://sheet/x', '개요 「지금 할 일」 정하실 것 수·시트 주소');
ticks(b, '25T06:30', '26T00:00'); ok(n('c1') === 1, '그날 낮엔 더 안 돌림'); ticks(b, '26T00:00', '26T02:00'); ok(n('c1') === 2, '다음 밤 다시 한 번');

b = fresh(); let left = 4; server = (a, id) => id === 'c1' && left-- > 0 ? { more: true, 읽음: 5 - left, 전체: 9 } : { nochange: true, 검토: { nochange: true, 요약: { 여쭐것목록: [{}] } } };
props.fin_ask_c1 = JSON.stringify({ n: 5, url: 'https://sheet/old' });
ticks(b, '25T00:00', '25T03:00'); ok(n('c1') === 5 && n('c2') === 1, '큰 폴더 — 그 밤 안에 끝까지 이어서(' + n('c1') + '번)');
{ const a = JSON.parse(props.fin_ask_c1); ok(a.n === 1 && a.url === 'https://sheet/old', '바뀐 것 없을 때 시트 주소가 지워지지 않음'); }

b = fresh(); server = () => ({ error: '잠깐 실패' }); ticks(b, '25T00:00', '25T05:00'); ok(n('c1') === 3, '계속 실패하면 세 번에서 멈춤(' + n('c1') + ')');
b = fresh(); server = () => new Error('Timeout: 60초'); ticks(b, '25T00:00', '25T00:05'); ok(JSON.parse(props.fin_auto_queue).length === 2, '60초에 끊긴 사건은 줄에 남아 이어짐');
b = fresh(); cases = null; ticks(b, '25T00:00', '25T00:03'); cases = CASES; ticks(b, '25T00:03', '25T01:00'); ok(n('c1') === 1, '사건 목록을 못 읽은 밤도 다음 틱에 돌림');

b = fresh(); NOW = at('24T14:00'); let r = b.finNow_({ caseId: 'c1' }); ok(r.ok && calls.length === 0, '창 단추 — 급한 줄에만 올림');
left = 2; const base = server; server = (a, id) => left-- > 0 ? { more: true, 읽음: 1, 전체: 9 } : base();
ticks(b, '24T14:00', '24T14:20'); ok(n('c1') === 3 && n('c2') === 0 && JSON.parse(props.fin_now_queue).length === 0, '낮에 그 사건만 끝까지(' + n('c1') + '번) 뒤 줄 비움');
b = fresh(); NOW = at('24T14:00'); r = b.finNow_({ caseId: 'c1', run: true }); ok(r.ok && r.끝 && r.시트.url && n('c1') === 1, '넥스 창 /금융지금 — 그 자리에서: ' + r.안내);
server = () => ({ more: true, 읽음: 2, 전체: 9 }); r = b.finNow_({ caseId: 'c1', run: true }); ok(r.ok && !r.끝 && JSON.parse(props.fin_now_queue).length === 1, '다 못 끝내면 줄에: ' + r.안내);
ok(b.finNow_({}).ok === false && b.finNow_({ caseId: 'zz' }).ok === false, '사건 없음·모르는 사건은 거절');
b = fresh(); server = base; NOW = at('24T14:00'); r = b.finNow_({ caseId: 'c3', run: true }); ok(r.ok && r.끝 && n('c3') === 1, '양도 사건도 의뢰하면 돌림: ' + (r.안내 || r.error)); ticks(b, '25T00:00', '25T03:00'); ok(n('c3') === 2 && n('c4') === 0 && n('c1') === 1, '의뢰된 사건은 다음 밤부터 저절로(' + n('c3') + ')');
b = fresh(); NOW = at('24T14:00'); server = a => a === 'fin_merge_list' ? { 파일: [], 최신: true, 지난결과: { name: 's', url: 'u', 계좌: [], 확인: [] } } : base();
r = b.finProxyNex_('c1', { now: true }); ok(n('c1') === 1 && !!r.지금돌림, '넥스 도구 now=true — 돌린 뒤 결과'); b.finProxyNex_('c1', {}); ok(n('c1') === 1, '넥스 도구 그냥 부르면 읽기만');
console.log(fail ? '실패 ' + fail : '모두 통과'); process.exit(fail ? 1 : 0);
