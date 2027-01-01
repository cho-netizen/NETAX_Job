#!/usr/bin/env node
// [2027-01-01] 사건 검토서 가리기·이름표·되돌리기 시험(gs-backend/GemMask.js) — 글은 모두 지어낸 것, 바깥으로 보내는 것 없음
// 사용: node tools/gem-mask-check.js [--show]
const fs = require('fs'), path = require('path'), vm = require('vm'), GS = path.join(__dirname, '..', 'gs-backend'), rd = f => fs.readFileSync(path.join(GS, f), 'utf8'), SHOW = process.argv.includes('--show');
const code = rd('Code.js'), c = { console }; vm.createContext(c);
vm.runInContext(['CPF_SURNAME_', 'CPF_SURNAME2_'].map(n => new RegExp('^var ' + n + ' = .*$', 'm').exec(code)[0]).join('\n') + '\n' + rd('NameWords.js') + '\n' + rd('FreeGate.js') + '\n' + rd('GemMask.js'), c);
let ok = 0, bad = 0; const T = (n, x, m) => { if (x) ok++; else { bad++; if (bad < 40) console.log('✗ ' + n + (m ? ' — ' + String(m).slice(0, 400) : '')); } };
let seed = 11; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, pk = a => a[Math.floor(R() * a.length)], ri = (a, b) => a + Math.floor(R() * (b - a + 1)), dg = n => Array.from({ length: n }, () => ri(0, 9)).join('');
const SUR = '김이박최정강조윤장임한오서신권황안송류홍전문양손배백허유남노하곽성차주우구민진엄채원천방공현'.split(''), G1 = '민서지현수영재성준우진호경미은정하윤도태승동상철혜선연종기광병창희주소유나예'.split(''), G2 = '수준민영희현우진호철경미은정아연서윤빈훈석규태욱환식란숙자옥순길건혁찬별솔람'.split('');
const nm = () => pk(SUR) + pk(G1) + pk(G2), uniq = n => { const s = new Set(); while (s.size < n) s.add(nm()); return [...s]; };
const PL = [['서울', '마포구', '성산동'], ['서울 특별시'.replace(' ', ''), '강남구', '역삼동'], ['경기도', '안양시 동안구', '비산동'], ['경기', '용인시 수지구', '죽전동'], ['부산광역시', '해운대구', '우동'], ['충남', '서산시', '부석면 강당리'], ['전라남도', '해남군', '송지면 산정리'], ['인천', '연수구', '송도동']];
const APT = ['성산하늘', '역삼래미안', '비산삼성', '죽전자이', '마린힐스테이트', '한빛마을푸르지오'], SHOP = ['성산칼국수', '비산약국', '도담학원', '늘봄카페', '한울정밀', '참빛치과'];
const mk = known => {
  const [a, b, d, e] = known, x = nm(), p = pk(PL), q = pk(PL), ap = pk(APT), sh = pk(SHOP), co = pk(['대한', '새롬', '이룸', '가온']) + pk(['정밀', '테크', '산업', '물산']), jj = ri(10, 999) + '-' + ri(1, 99), san = '산 ' + ri(2, 99), rr = '6' + dg(1) + '0' + ri(1, 9) + ri(10, 28) + '-' + ri(1, 2) + dg(6), tel = '010-' + dg(4) + '-' + dg(4), ac = dg(6) + '-' + dg(2) + '-' + dg(6), won = ri(2, 30) + '억 ' + ri(1, 9) + ',' + dg(3) + '만원', d1 = ri(1985, 2015) + '. ' + ri(1, 12) + '. ' + ri(1, 28) + '.', d2 = '2026. ' + ri(1, 12) + '. ' + ri(1, 28) + '.';
  const gone = [a, b, d, e, rr, tel, ac, jj, p[2].split(' ').pop(), q[2].split(' ').pop(), p[1].split(' ').pop(), q[1].split(' ').pop(), ap, sh, co, '세무서 2026'], stay = [won, d1, d2, '84.97㎡', '2분의 1', '§89(1)3호', '대법원 2017두43173', '조심 2020서1234', '서면-2021-부동산-5678', '1세대 1주택'];
  const t = `종합검토서\n의뢰인: ${a}(${rr}), 연락처 ${tel}\n1. ${a}은(는) ${d1} ${p[0]} ${p[1]} ${p[2]} ${jj} ${ap}아파트 ${ri(101, 120)}동 ${ri(1, 20)}0${ri(1, 4)}호(전용 84.97㎡)를 취득하여 ${d2} ${won}에 ${x}에게 양도하였다.\n2. 배우자 ${b}는 지분 2분의 1을 가지고 ${p[2].split(' ').pop()}에서 계속 거주하였다.\n3. 자녀 ${d}은 (주)${co}의 대표이사이고, ${d.slice(1)}이는 세대를 분리하였다. ${co}는 비상장법인이다.\n4. 장남 ${e}이 ${sh}를 운영하며 국민은행 ${ac} 계좌로 2억원을 받았다.\n5. ${q[0]} ${q[1]} ${q[2]} ${san} 임야를 상속받았고, 등기 접수 제${dg(5)}호, 마포세무서 2026-양도-${dg(4)}호이다.\n6. 소득세법 §89①3호와 대법원 2017두43173, 조심 2020서1234, 서면-2021-부동산-5678에 비추어 1세대 1주택 비과세인지가 쟁점이다.`;
  return { t, gone, stay, x };
};
// ① 새는 것·지워지면 안 되는 것·되돌리기
let leak = {}, lost = {}, N = 400, un = 0;
for (let i = 0; i < N; i++) {
  const all = uniq(24), k = all.slice(0, 4), g = mk(k), t = c.gk_new_({}), r = c.gk_mask_(g.t, t, all, { team: '심사팀' });
  T('가림이 끝남', r.ok, r.why + '\n' + r.body); if (!r.ok) continue;
  const miss = g.gone.filter(w => r.text.includes(w)), los = g.stay.filter(w => !r.text.includes(w)); miss.forEach(w => leak[w] = 1); los.forEach(w => lost[w] = (lost[w] || 0) + 1);
  T('새지 않음', !miss.length, miss.join() + '\n' + r.text); T('남길 것이 남음', !los.length, los.join() + '\n' + r.body);
  if (r.text.includes(g.x)) un++; const kk = r.body.match(/[A-Z]\d{2}사람\d+/g) || []; T('사람마다 이름 하나', new Set(kk).size === new Set(k.concat(g.x)).size - (r.text.includes(g.x) ? 1 : 0), [...new Set(kk)].join() + '\n' + r.body);
  const b = c.gk_back_(r.body, t); T('되돌리면 이름이 돌아옴', b.ok && k.every(n => b.text.includes(n)) && !/[A-Z]\d{2}(사람|회사|물건|동네)/.test(b.text), b.why || b.text);
  if (i === 0 && SHOW) console.log(r.text + '\n----\n' + b.text);
}
T('목록에 없는 사람도 98% 넘게 가림', un / N < 0.02, un + '/' + N); console.log('목록에 없는 사람 놓침 ' + un + '/' + N);
// ①-2 다른 모양 — 표·여러 필지·처음 보는 아파트
{
  const t = c.gk_new_({}), ks = ['정만수', '오말순', '정해린', '정태오'], s = `| 오말순 | 배우자 | 대전 유성구 봉명동 534-12 |\n| 정해린 | 장녀 | 세종시 나성로 33, 1204호 |\n| 정태오 | 장남 | 경기 성남시 분당구 판교역로 166 |\n- 대전광역시 유성구 봉명동 534-12 단독주택(대지 231㎡): 4억 1,200만원\n- 충북 옥천군 이원면 강청리 77, 78-1, 산 12 농지 3필지: 1억 8,000만원\n- 주식회사 만수건설 비상장주식 12,000주, 차량 12가3456\n피상속인 정만수는 췌장암으로 충남대학교병원에서 치료받았다. 사위 한기범에게 2020. 1. 5. 5천만원, 며느리 윤세아 명의 아파트(도안동 한라비발디 105동 802호).\n정태오 씨는 만수건설의 가업을 승계할 예정임. 조심-2021-대-1234, 서울고법 2020누12345, §18의2①, §15③1호.`;
  const r = c.gk_mask_(s, t, ks, {}), b = c.gk_back_(r.body, t); T('다른 모양: 끝남', r.ok, r.why + '\n' + r.body);
  const miss = [...ks, '봉명동', '534-12', '나성로', '1204호', '판교', '강청리', '78-1', '산 12', '만수건설', '12가', '췌장', '충남대', '한기범', '윤세아', '도안동', '비발디', '802호'].filter(w => r.text.includes(w)); T('다른 모양: 새지 않음', !miss.length, miss.join() + '\n' + r.body);
  const los = ['231㎡', '4억 1,200만원', '3필지', '12,000주', '2020. 1. 5.', '조심-2021-대-1234', '2020누12345', '§18의2(1)', '§15(3)1호', '예정임'].filter(w => !r.text.includes(w)); T('다른 모양: 남길 것', !los.length, los.join() + '\n' + r.body);
  const L = r.body.split('\n'), g = x => (/물건\d+/.exec(x) || [])[0]; T('같은 땅은 적는 법이 달라도 같은 이름', g(L[0]) && g(L[0]) === g(L[3]), L[0] + ' / ' + L[3]); T('다른 모양: 되돌리기', b.ok && ks.every(n => b.text.includes(n)));
  if (SHOW) console.log(r.body);
}
// ② 교통정리
{
  const all = uniq(30), a = all[0], b = all[1], t1 = c.gk_new_({}), t2 = c.gk_new_({ [t1.code]: 1 }), q = (t, s) => c.gk_mask_(s, t, all, {});
  const r1 = q(t1, `양도인 ${a}이 배우자 ${b}에게 증여하였다.`), r2 = q(t1, `${b}는 ${a}의 배우자이다. 새로 ${all[2]}이 나온다.`), r3 = q(t2, `피상속인 ${a}의 상속인 ${b}이다.`);
  const of = (t, n) => t.code + Object.keys(t.map).find(k => t.map[k].w.includes(n));
  T('다른 팀이 순서를 바꿔 물어도 같은 이름', r2.body.startsWith(of(t1, b)) && r1.body.includes(of(t1, a)) && r2.body.includes(of(t1, a)), r1.body + '\n' + r2.body);
  T('다른 사건이면 같은 분도 다른 이름', of(t1, a) !== of(t2, a) && !r3.body.includes(t1.code));
  T('다른 사건 이름이 섞인 답은 막음', !c.gk_back_(r1.body + ' 그리고 ' + of(t2, a), t1).ok && /다른 사건/.test(c.gk_back_(r3.body, t1).why));
  T('없는 이름을 지어낸 답은 막음', !c.gk_back_(t1.code + '사람99는 과세된다', t1).ok); T('띄어 써도 알아봄', c.gk_back_(of(t1, a).replace('사람', ' 사람 ') + '은 과세된다', t1).text.startsWith(a));
  const s = new Set(); const used = {}; for (let i = 0; i < 1500; i++) { const k = c.gk_code_(used); used[k] = 1; s.add(k); } T('사건 표시가 겹치지 않음', s.size === 1500);
  const t3 = c.gk_new_({}), pp = uniq(14), m = c.gk_mask_(pp.map(n => '상속인 ' + n + '이 받았다.').join('\n'), t3, pp, {}), bk = c.gk_back_(m.body, t3); T('열 명이 넘어도 1과 11이 섞이지 않음', bk.ok && pp.every((n, i) => bk.text.split('\n')[i].includes(n)), bk.text);
}
// ③ 보내지 않는 사건
[['2023년 지역 방송에 소개된 바 있다.', 0], ['세무서가 고발하였다.', 0], ['범칙조사로 전환되었다.', 0], ['고발 대상이 아니다.', 1], ['전직 국회의원이다.', 0]].forEach(([s, y]) => { const r = c.gk_mask_(s, c.gk_new_({}), ['홍가나'], {}); T('멈춤: ' + s, !!r.ok === !!y, r.why); });
T('이름 목록이 비면 안 보냄', !c.gk_mask_('글', c.gk_new_({}), [], {}).ok);
// ④ 이름표 파일 — 두 번 불러도 같은 이름, 못 읽으면 막음
{
  let file = null; c.sv_readJson_ = () => file; c.sv_writeJson_ = (n, o) => { file = { j: JSON.parse(JSON.stringify(o)) }; }; c.withLock_ = (w, f) => f(); const all = uniq(20); c.freeGateNames_ = () => all;
  const a = c.gk_case_('A1', '심사팀', `양도인 ${all[0]}이 팔았다.`), b = c.gk_case_('A1', '자문팀', `${all[0]}은 거주자다.`), d = c.gk_case_('B2', '심사팀', `양도인 ${all[0]}이 팔았다.`);
  T('파일: 팀이 달라도 같은 이름', a.ok && b.ok && a.list[0].tag === b.list[0].tag && a.list[0].tag !== d.list[0].tag); T('파일: 되돌리기', c.gk_caseBack_('A1', a.body).text.includes(all[0]) && !c.gk_caseBack_('B2', a.body).ok);
  file.j.cases.C3 = { same: 'A1' }; T('함께 보는 사건은 같은 이름', c.gk_case_('C3', '', `${all[0]}은 상속받았다.`).list[0].tag === a.list[0].tag);
  file = { bad: true }; T('이름표를 못 읽으면 막음', !c.gk_case_('A1', '', '글').ok);
}
// ⑤ 조문 번호
T('§89①3호', c.freeGateJo_('§89①3호') === '§89(1)3호' && c.freeGateJo_('§5①②') === '§5(1)(2)' && c.freeGateJo_('제5조①1호의 것') === '제5조(1)1호의 것', c.freeGateJo_('§89①3호') + ' ' + c.freeGateJo_('제5조①1호의 것'));
console.log((bad ? '✗ 실패 ' + bad + ' / ' : '✓ ') + '통과 ' + ok, Object.keys(leak).length ? '샌 것 ' + Object.keys(leak).slice(0, 12).join() : '', Object.keys(lost).length ? '잃은 것 ' + JSON.stringify(lost) : ''); process.exit(bad ? 1 : 0);
