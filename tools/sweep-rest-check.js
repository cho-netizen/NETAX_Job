// 개선후보 남은 줄 시험 [2026.12.29] — 새 행정구역 이름·실거래 옛 코드·토지이음 까닭·여쭐 것 확정·고리 세기·양도코리아 창·신착 줄
//  이름·지번은 지어낸 것. 돌리기: node tools/sweep-rest-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('✗ ' + m); } else if (process.argv.includes('-v')) console.log('✓ ' + m); };
const R = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8').replace(/\r\n/g, '\n');
const cut = (s, name) => { const i = s.search(new RegExp('^function ' + name + '\\(', 'm')); if (i < 0) throw new Error(name + ' 없음'); const e = s.indexOf('\n}', i), l = s.indexOf('\n', i); return s.slice(i, /\}\s*$/.test(s.slice(i, l)) ? l : e + 2); };

// 1) 조정대상지역 — 새 이름 주소가 옛 이름 주소와 같은 답
{
  const box = { console }; vm.createContext(box); vm.runInContext(rd('gs-backend/AdjArea.js'), box);
  const at = (a, d) => box.caseProcAdjAreaAt_(a, d).판정;
  [['인천광역시 제물포구 신흥동3가 1', '인천광역시 중구 신흥동3가 1'], ['인천광역시 제물포구 송현동 1', '인천광역시 동구 송현동 1'], ['인천광역시 영종구 운서동 1', '인천광역시 중구 운서동 1'], ['인천 서해구 청라동 1', '인천 서구 청라동 1'], ['인천광역시 검단구 당하동 1', '인천광역시 서구 당하동 1'],
    ['전남광주통합특별시 동구 계림동 1', '광주광역시 동구 계림동 1'], ['전남광주통합특별시 광산구 수완동 1', '광주광역시 광산구 수완동 1'], ['전남광주통합특별시 순천시 조례동 1', '전라남도 순천시 조례동 1'], ['전남광주통합특별시 순천시 승주읍 1', '전라남도 순천시 승주읍 1'], ['전남광주통합특별시 화순군 화순읍 1', '전라남도 화순군 화순읍 1']]
    .forEach(([nw, old]) => ['2019-05-01', '2020-07-01', '2021-03-02', '2022-09-27', '2023-02-01', '2026-10-20'].forEach(d => ok(at(nw, d) === at(old, d), nw + ' ' + d + ' — 새 이름 ' + at(nw, d) + ' / 옛 이름 ' + at(old, d))));
  ok(at('인천광역시 서해구 청라동 1', '2021-03-02') === '조정', '2021년 인천 서해구(옛 서구)는 조정');
  ok(at('전남광주통합특별시 동구 계림동 1', '2021-03-02') === '조정', '2021년 광주 동구는 조정');
  ok(at('경기도 광주시 역동 1', '2021-03-02') === '조정' && at('서울특별시 중구 신당동 1', '2024-01-01') === '비조정' && at('서울특별시 강남구 대치동 1', '2024-01-01') === '조정', '다른 지역은 그대로');
}
// 1-2) 법령·서식 화면의 주소로 찾기도 서버와 같은 이름 바꾸기
{
  const a = { console }, b = {}; vm.createContext(a); vm.createContext(b); vm.runInContext(rd('gs-backend/AdjArea.js'), a);
  const h = rd('gs-backend/manage/lawsearch.html').split('\n').map(l => l.replace(/^  /, '')).join('\n'); vm.runInContext(cut(h, 'lsiAdjOldName_'), b);
  ['인천광역시 제물포구 신흥동3가 1', '인천 검단구 당하동 1', '인천광역시 영종구 운서동 1', '전남광주통합특별시 동구 계림동 1', '전남광주통합특별시 순천시 조례동 1', '경기도 광주시 역동 1', '서울특별시 중구 신당동 1', ''].forEach(x => ok(b.lsiAdjOldName_(x) === a.caseProcAdjOldName_(x), '화면·서버 이름 바꾸기 같음: ' + x));
  ok(/lsiAdjOldName_\(addr\)/.test(h), '화면 견주기가 이름을 바꿔 봄');
}
// 2) 실거래 옛 코드
{
  const s = rd('gs-backend/Code.js'), box = {}; vm.createContext(box);
  vm.runInContext((s.match(/^const RE_(ICN)_OLD_ = .*$/gm) || []).join('\n') + '\n' + cut(s, 'reOldLawd_'), box);
  const f = c => box.reOldLawd_(c).join(',');
  ok(f('28125') === '28110,28140,28260', '인천 새 코드 → 옛 세 구'); ok(f('28110') === '' && f('11680') === '' && f('29110') === '' && f('41173') === '', '있던 코드는 그대로'); ok(f('12110') === '29110,46110', '새 시도 앞자리 → 광주·전남'); ok(f('') === '' && f('1211') === '', '빈 값·짧은 값');
  const rb = { cpZone_: () => ({ zone: '', sure: true, note: '' }) }; vm.createContext(rb); vm.runInContext(cut(s, 'cpOldSido_') + '\n' + cut(s, 'cpRegion_'), rb);
  [['전남광주통합특별시 화순군 화순읍 삼천리 1', '전라남도 화순군 화순읍 삼천리 1', false], ['전남광주통합특별시 북구 용봉동 1', '광주광역시 북구 용봉동 1', true], ['전남광주통합특별시 순천시 조례동 1', '전라남도 순천시 조례동 1', true], ['경기도 광주시 역동 1', '경기도 광주시 역동 1', true]].forEach(([w, o, c]) => { const x = rb.cpRegion_(w); ok(JSON.stringify(x) === JSON.stringify(rb.cpRegion_(o)) && x.cityArea === c, '지역 구분 ' + w + ' → 시지역 ' + x.cityArea); });
  // 3) 토지이음
  const eum = body => { const put = []; const b2 = { CacheService: { getScriptCache: () => ({ get: () => null, put: (k, v, t) => put.push(t) }) }, UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => body }) }, cpSecuredNote_: () => {}, cpSecuredFileName_: x => x, cpSecuredShortLoc_: () => '' }; vm.createContext(b2); vm.runInContext(cut(s, 'cpEumLand_'), b2); return [b2.cpEumLand_({ pnu: '1'.repeat(19), jibun: 'ㄱ' }), put[0]]; };
  let r = eum('<title>토지이용계획</title>'); ok(/지번 자료가 없음/.test(r[0].error) && r[1] === 600, '지번 없음, 10분만 기억');
  r = eum('<html>점검</html>'); ok(/화면을 주지 않음/.test(r[0].error), '화면이 안 온 때');
  r = eum('토지이용계획<td id="present_mark1">도시지역</td><td id="present_mark2">-</td><td id="present_mark3"></td>'); ok(!r[0].error && r[0].zones1[0] === '도시지역' && r[1] === 21600, '정상은 6시간 기억');
}
// 4) 여쭐 것 확정
{
  const G = path.join(R, 'gs-fin'), box = { console }; vm.createContext(box); require('./fin-engine-files').forEach(f => vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), box, { filename: f }));
  let harvested = null;
  const run = body => { const S = { U: { base: {}, rel: [{ 이름: '가라마', 갈래: '' }], flags: {}, bundles: {}, rows: {}, sum: { 여쭐것목록: [{ 열쇠: 'ask:who:가라마', 지금답: '상속인', 누가: 'nex' }, { 열쇠: 'ask:b:묶음1', 지금답: '', 누가: '' }] } } };
    Object.assign(box, { DriveApp: { getFolderById: () => ({}) } }); vm.runInContext('finCase_=function(){return {폴더ID:"f"}};finStateLoad_=function(){return {}};', box);
    box.__S = S; vm.runInContext('finRvLoad_=function(){return __S};finRvSave_=function(){};finRvRun_=function(){finRvHarvest_({getSheetByName:function(){return null}},__S.U);return {ok:true}};', box);
    const r = box.finNexNote_(Object.assign({ caseId: 'c' }, body)); harvested = S.U; return r; };
  let r = run({ 확정: [{ 열쇠: 'ask:who:가라마' }], 말씀: true }); ok(r.적음.확정 === 1 && harvested.rel[0].갈래 === '상속인' && harvested.rel[0].상태 === '확정' && !harvested.askPend, '말씀으로 확정 → 세무사님 값, 맡긴 것 비움');
  r = run({ 확정: [{ 열쇠: 'ask:who:가라마' }] }); ok(r.적음.확정 === 0 && !harvested.rel[0].갈래 && r.적음.안씀.length === 1, '말씀 없으면 확정 안 함');
  r = run({ 확정: [{ 열쇠: 'ask:b:묶음1' }, { 열쇠: 'ask:없음', 값: 'x' }], 말씀: true }); ok(r.적음.확정 === 0 && r.적음.안씀.length === 2, '빈 답·없는 열쇠는 확정 안 함');
  r = run({ 확정: [{ 열쇠: 'ask:b:묶음1', 값: '정상 거래' }], 말씀: true }); ok(harvested.bundles['묶음1'].판단 === '정상 거래', '고쳐 말씀하신 답으로 확정');
}
// 5) 양도코리아 창·사전
{
  const s = rd('gs-backend/YdkJob.js'), box = { CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) }, UrlFetchApp: { fetch: () => ({ getResponseCode: () => 404, getContentText: () => '<html>' }) } }; vm.createContext(box);
  vm.runInContext("var YDK_DICT_URL_='x';" + ['ydk_winPick_', 'ydk_winNone_', 'ydk_dict_', 'ydk_find_'].map(x => cut(s, x)).join('\n'), box);
  const W = [{ title: '양도 코리아 - 가나다', hwnd: 1 }, { title: '계산 명세', hwnd: 2 }];
  ok(box.ydk_winPick_(W, '양도코리아').hwnd === 1 && box.ydk_winPick_(W, '계산').hwnd === 2, '띄어쓰기 달라도 찾음'); ok(box.ydk_winPick_(W, '라마바') === null && box.ydk_winPick_(W, '') === null, '비슷한 창을 대신 고르지 않음');
  ok(/계산 명세/.test(box.ydk_winNone_(W)) && /없습니다/.test(box.ydk_winNone_([])), '열린 창 이름 안내'); ok(/사전이 아직 없습니다/.test(box.ydk_find_('취득').error), '사전 없음 안내');
}
// 6) 신착 줄 지문·말씀 대장
{
  const s = rd('gs-backend/SelfImprove.js'); const box = {}; vm.createContext(box); vm.runInContext(cut(s, 'si_norm_') , box);
  const fp = h => box.si_norm_(h.replace(/^(📜[^—]*?) — .*$/, '$1'), 60);
  ok(s.indexOf("h.replace(/^(📜[^—]*?) — .*$/, '$1')") > 0 && fp('📜 예규·판례·고시 신착 4건(주간) — 조심2026서1 가') === fp('📜 예규·판례·고시 신착 2건(주간)'), '신착 줄은 제목이 바뀌어도 한 줄');
  ok(/isCompactSummary/.test(rd('tools/words-ledger.js')), '말씀 대장은 요약글을 세지 않음');
}
console.log(fail ? '✗ ' + fail + '/' + n + ' 어긋남' : '남은 줄 시험 ' + n + ' 통과'); process.exit(fail ? 1 : 0);
