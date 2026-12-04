// [2026-12-05] 위하고 도우미 시험 — node tools/wehago-kb-check.js
//  ① app/wehago-kb.json 모양 ② 서버 wkbSearch_(WehagoKb.js)와 화면 wkbSearchC_(manage/bookkeep.html)가 같은 답을 내는지
//  ③ 실제 위하고 오류 문구·메뉴 이름으로 맞는 글이 맨 위에 오는지 ④ 넥스 조회 모양 ⑤ 밤 감시가 새 공지만 고르는지
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.join(__dirname, '..');
let ok = 0, bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } };
const kb = JSON.parse(fs.readFileSync(path.join(R, 'app/wehago-kb.json'), 'utf8'));
eq('① 글 수 1,000개 넘음', kb.글.length > 1000, true);
eq('① 칸', ['i', 'h', 'g', 't', 'a', 'd'].every(k => k in kb.글[0]), true);
eq('① 그룹웨어 글 없음', kb.글.some(a => /메신저|팩스|화상회의/.test(a.g)), false);
eq('① 고객 자료 없음(주민번호 꼴)', kb.글.some(a => /\d{6}-[1-4]\d{6}/.test(a.a)), false);
// 서버
const ctx = { console, Utilities: { formatDate: d => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10) } }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(R, 'gs-backend/WehagoKb.js'), 'utf8'), ctx);
// 화면 — bookkeep.html의 wkbNormC_·wkbBigC_·wkbSearchC_를 꺼내 돌림
const html = fs.readFileSync(path.join(R, 'gs-backend/manage/bookkeep.html'), 'utf8');
const pick = name => { const i = html.indexOf('function ' + name + '('); if (i < 0) throw new Error(name + ' 없음'); let d = 0, j = html.indexOf('{', i); for (; j < html.length; j++) { if (html[j] === '{') d++; else if (html[j] === '}') { d--; if (!d) break; } } return html.slice(i, j + 1); };
const cctx = {}; vm.createContext(cctx); vm.runInContext(['wkbNormC_', 'wkbBigC_', 'wkbSearchC_'].map(pick).join('\n'), cctx);
const Q = [
  ['신용카드매출전표등 수령명세서(갑) - 라인(*) 전체길이(전체길이)항목 레코드길이 오류입니다', /신용카드.*수령/],
  ['급여자료입력 엑셀업로드', /급여자료입력/],
  ['간이과세자 예정신고', /간이과세/],
  ['지방소득세특별징수납부서 개인/법인구분의 데이터가 비어있습니다', /지방소득세특별징수납부서/],
  ['사업장현황신고서 공동사업자', /사업장현황신고서/],
  ['주식등변동상황명세서 제출자_상호 항목 반드시 입력', /주식등변동/],
  ['통장 엑셀 업로드', /통장/],
  ['거래처등록 엑셀', /거래처등록/],
  ['업무용승용차관련비용명세서', /업무용승용차/],
  ['연말정산 간소화 PDF 업로드', /간소화/],
];
const fresh = () => JSON.parse(JSON.stringify(kb)); // _nt 같은 기억 칸이 섞이지 않게 둘 다 새로
Q.forEach(([q, re], k) => {
  const s = ctx.wkbSearch_(fresh(), q, { n: 5 }), c = cctx.wkbSearchC_(fresh(), q, { n: 5 });
  eq('② 같은 답 ' + k, s.map(a => a.i), c.map(a => a.i));
  eq('③ 맨 위 ' + q.slice(0, 20), !!(s[0] && re.test(s[0].t)), true);
});
eq('③ 빈 말', ctx.wkbSearch_(kb, '', {}).length, 0);
eq('③ 갈래 거름', ctx.wkbSearch_(fresh(), '엑셀업로드', { group: '급여관리', n: 20 }).every(a => /급여관리/.test(a.g)), true);
// 넥스 조회 — 바깥 호출 흉내
ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(kb) }) };
const L = ctx.wkbNexLookup_({ search: '부가가치세 전자신고 레코드길이 오류' });
eq('④ 답 있음', L.ok && L.답.length > 0, true); eq('④ 원문 주소', /^https:\/\/wehago(t)?help\.zendesk\.com\/hc\/ko\/articles\/\d+$/.test(L.답[0].원문), true);
eq('④ 빈 말 안내', !!ctx.wkbNexLookup_({}).error, true);
// 밤 감시 — 새 공지만(FAQ·그룹웨어 글은 빼고), 처음엔 사흘 안
const now = Date.now(), iso = d => new Date(now - d * 86400000).toISOString();
ctx.UrlFetchApp = { fetch: u => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ articles: /wehagothelp/.test(u) ? [
  { id: 1, title: '2026년 귀속 연말정산 서식 개정 업데이트 안내', created_at: iso(1), html_url: 'u1' },
  { id: 2, title: '[사용방법] [급여자료입력] 새 FAQ', created_at: iso(1) },
  { id: 3, title: 'WE드라이브 새 기능', created_at: iso(1) },
  { id: 4, title: '부가세 전자신고 서식 개정 안내', created_at: iso(10) }] : [] }) }) };
const st = {}, w = ctx.envWatchWehago_(st);
eq('⑤ 새 공지 하나', w.items.map(x => x.제목), ['2026년 귀속 연말정산 서식 개정 업데이트 안내']); eq('⑤ 새 FAQ 셈', w.faqNew, 1); eq('⑤ 본 때 적음', !!st.wehagoAt, true);
const w2 = ctx.envWatchWehago_(st); eq('⑤ 두 번째엔 없음', w2.items.length, 0);
console.log(bad ? '실패 ' + bad + ' / 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
