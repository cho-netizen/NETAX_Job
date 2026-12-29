// 금융거래 「고치기」 시험 — 세무사님 말씀이 금액에 닿고, 남고, 되돌아가는지 [2026.12.25]
//  계획서 셋째 판 2절: 말씀 넷 × 보는 것 다섯. 하나라도 어긋나면 올리기 전 검문이 막는다(tools/change-check.js).
//  이름·계좌는 모두 지어낸 것이다. 돌리기: node tools/fin-fix-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) fail++; if (!c || process.argv.includes('-v')) console.log((c ? '✓ ' : '✗ ') + m); };
const G = path.join(__dirname, '..', 'gs-fin'), box = { console };
vm.createContext(box);
require('./fin-engine-files').forEach(f => vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), box, { filename: f }));

// ── 가짜 사건: 피상속인 가나다, 아들 가라마, 며느리 바사아, 지점 「수풀동종합금」
const mk = (acct, d, i, o, who, memo, t) => ({ acct, d, t: t || '10:00', in: i, out: o, 상대: who || '', 내용: memo || '', 메모: '', 구분: '', 상대은행: '', 상대계좌: '', 검산: '✅', holder: '가나다', org: '어느은행', dg: acct.replace(/\D/g, ''), cur: 'KRW' });
const base1 = [
  mk('111-11', '2025-01-05', 900000000, 0, '', '이월'), mk('111-11', '2025-02-03', 0, 100000000, '바사아', '이체'), mk('111-11', '2025-03-04', 0, 200000000, '바사아', ''),
  mk('111-11', '2025-04-05', 0, 50000000, '가라마', ''), mk('111-11', '2025-05-06', 0, 30000000, '수풀동종합금', ''), mk('111-11', '2025-05-20', 0, 20000000, '수풀동', '창구'),
  mk('111-11', '2025-06-07', 0, 40000000, '가나다', '창구지급'), mk('111-11', '2025-07-08', 0, 70000000, '', '현금'), mk('111-11', '2025-08-09', 0, 60000000, '자차카', ''),
  mk('111-11', '2025-08-19', 0, 11000000, '자차카', ''), mk('111-11', '2025-09-10', 5000000, 0, '바사아', '')];
const more = [mk('222-22', '2025-03-15', 150000000, 0, '', '이월'), mk('222-22', '2025-03-16', 0, 25000000, '바사아', ''), mk('222-22', '2025-04-17', 0, 15000000, '수풀동종합금', ''), mk('222-22', '2025-05-18', 0, 12000000, '타파하', '')];
const rows = L => { const bal = {}, seen = {}; return L.map((r, i) => { bal[r.acct] = (bal[r.acct] || 0) + r.in - r.out; const x = Object.assign({}, r, { bal: bal[r.acct], i }); let k = [r.acct, r.d, r.t, r.in, r.out, x.bal].join('|'); seen[k] = (seen[k] || 0) + 1; x.k = seen[k] > 1 ? k + '#' + seen[k] : k; return x; }); };
const D = (L, U) => ({ R: rows(L), U: Object.assign({ base: { 상속개시일: '2025-12-01', 피상속인: '가나다' }, rel: [{ 이름: '가라마', 갈래: '상속인', 관계: '아들', 별칭: [], 계좌: [] }, { 이름: '수풀동', 갈래: '', 짐작: '그 밖 거래처', 별칭: ['수풀동종합금'], 계좌: [], 출처: '자주 오간 상대(GAS)' }], rows: {} }, U || {}), taxpayer: '가나다', notTx: [], learn: null });
const S = o => JSON.stringify(o), run = (d, fix) => box.finFixRun_(d, fix || []);
const f = (종류, o) => Object.assign({ id: 'f' + Math.random(), at: '', by: '세무사님', 종류 }, o);
const by = (X, t, nm) => X[t].find(x => x.이름 === nm) || { 나감: 0, 들어옴: 0, 줄: 0 };
const who = (X, g) => X.rows.filter(r => r.누구 === g).length;
const s15 = X => X.s15.map(s => s.미소명);

const d1 = D(base1), d2 = D(base1.concat(more)), dd = S(d1);
const X0 = run(d1), X2 = run(d2);
ok(X0.rows.length === base1.length, '거래 줄이 모두 보인다');
ok(who(X0, '수풀동') === 2, '고치기 전: 지점이 사람처럼 서 있다(이 결함을 고칠 수 있어야 한다)');

/** 모든 표가 서로 맞는가 */
const tie = (X, m) => {
  const own = X.rows.filter(r => r.own && !r.안 && r.krw), sum = (L, k) => L.reduce((s, r) => s + r[k], 0);
  ok(sum(own, 'out') === X.사람.reduce((s, x) => s + x.나감, 0) && sum(own, 'in') === X.사람.reduce((s, x) => s + x.들어옴, 0), m + ' — 거래장과 사람별 합계가 같다');
  X.일가.forEach(h => { const L = own.filter(r => r.일가 === h.이름); ok(sum(L, 'out') === h.나감 && sum(L, 'in') === h.들어옴, m + ' — 「' + h.이름 + ' 일가」 합계가 거래 줄과 같다'); });
  X.s13.forEach(p => { const q = by(X, '사람', (p.x || {}).이름 || p.이름); if (p.나감 != null) ok(p.나감 <= q.나감, m + ' — 사전증여 표가 사람별 합계를 넘지 않는다'); });
  X.s15.forEach(s => ok(s.미소명 === Math.max(0, s.순 - s.소명), m + ' — 추정상속 셈이 맞는다'));
};
/** 한 말씀을 다섯 가지로 */
const five = (nm, fix, rowTest, amount) => {
  const F = Array.isArray(fix) ? fix : [fix], Y = run(d1, F), df = box.finFixDiff_(X0, Y), a = {}; X0.rows.forEach(r => a[r.k] = r);
  const want = X0.rows.filter(rowTest).map(r => r.k).sort();
  ok(S(df.keys.slice().sort()) === S(want), nm + ' ① 맞는 줄만 바뀐다 (' + df.줄 + '/' + want.length + ')');
  ok(amount(X0, Y) && df.금액.length > 0 && /바뀌었습니다/.test(df.말), nm + ' ② 금액이 바뀌고 답이 나온다: ' + df.말);
  const Z = run(d2, F); ok(amount(X2, Z), nm + ' ③ 통장을 더 넣고 다시 합쳐도 남는다');
  const zk = {}; Z.rows.forEach(r => zk[r.k] = r); ok(Y.rows.filter(r => want.includes(r.k)).every(r => zk[r.k] && zk[r.k].누구 === r.누구 && zk[r.k].왜 === r.왜), nm + ' ③ 고친 줄이 그대로다');
  ok(S(run(d1, [])) === S(X0) && S(d1) === dd, nm + ' ④ 되돌리면 처음과 같다');
  ok(S(run(d1, [F[0], f('줄', { keys: [X0.rows[0].k], 왜: '전셋돈' })].slice(1))) === S(run(d1, [f('줄', { keys: [X0.rows[0].k], 왜: '전셋돈' })])), nm + ' ④ 하나만 골라 되돌려진다');
  tie(Y, nm + ' ⑤'); tie(Z, nm + ' ⑤ 통장 더함');
  return Y;
};

// 말씀 1 「수풀동은 지점이다」
const Y1 = five('「지점」', f('지점', { 글자: '수풀동' }), r => /수풀동/.test(r.글), (X, Y) => by(X, '사람', '수풀동').나감 > 0 && by(Y, '사람', '수풀동').나감 === 0);
ok(!Y1.사람표.some(x => /수풀동/.test(x.이름)), '「지점」 사람 표에서도 사라진다');
ok(!run(d2, [f('지점', { 글자: '수풀동' })]).사람표.some(x => /수풀동/.test(x.이름)), '「지점」 새 통장이 와도 사람 표에 다시 서지 않는다');
// 말씀 2 「이 사람은 피상속인이다」 — 이름을 잘못 읽은 사건(「재발급」)
const e1 = D(base1, { base: { 상속개시일: '2025-12-01', 피상속인: '재발급' } }); e1.taxpayer = '재발급'; e1.R.forEach(r => r.holder = '');
const E0 = run(e1), E1 = run(e1, [f('본인', { 이름: '가나다' })]), ed = box.finFixDiff_(E0, E1);
ok(who(E0, '가나다') === 1, '「피상속인」 고치기 전: 본인이 거래 상대로 서 있다');
ok(who(E1, '가나다') === 0 && E1.기준.피상속인 === '가나다' && ed.줄 === 1, '「피상속인」 ① 그 줄만 본인이 되고 사건의 이름도 바로잡힌다');
ok(ed.금액.some(m => m.이름 === '가나다' && m.전 === 40000000 && m.뒤 === 0), '「피상속인」 ② 금액: ' + ed.말);
const e2 = D(base1.concat(more), { base: e1.U.base }); e2.taxpayer = '재발급'; e2.R.forEach(r => r.holder = '');
ok(who(run(e2, [f('본인', { 이름: '가나다' })]), '가나다') === 0, '「피상속인」 ③ 통장을 더 넣어도 남는다'); ok(S(run(e1, [])) === S(E0), '「피상속인」 ④ 되돌리면 처음과 같다'); tie(E1, '「피상속인」 ⑤');
// 말씀 3 「며느리에게 간 돈은 아들 일가다」
const Y3 = five('「일가」', f('일가', { 이름: '바사아', 일가: '가라마' }), r => r.누구 === '바사아', (X, Y) => by(Y, '일가', '가라마').나감 - by(X, '일가', '가라마').나감 === by(X, '사람', '바사아').나감);
ok(by(Y3, '일가', '가라마').나감 === 350000000, '「일가」 아들과 며느리를 합쳐 3억 5천');
// 말씀 4 「모두 소명됐다」 — 걸러 보시는 줄 전체에
const kj = X0.rows.filter(r => r.누구 === '자차카').map(r => r.k);
five('「소명」', f('줄', { keys: kj, 왜: '소명됨 — 공사대금' }), r => r.누구 === '자차카', (X, Y) => s15(X)[0] - s15(Y)[0] === 71000000);
five('「소명 — 사람」', f('사람왜', { 이름: '자차카', 왜: '공사대금' }), r => r.누구 === '자차카', (X, Y) => s15(X)[0] - s15(Y)[0] === 71000000);
// 그 줄만 / 같은 사람 거래 모두
const one = five('「그 줄만」', f('줄', { keys: [kj[0]], 누구: '가라마' }), r => r.k === kj[0], (X, Y) => by(Y, '사람', '가라마').나감 - by(X, '사람', '가라마').나감 === 60000000);
ok(who(one, '자차카') === 1, '「그 줄만」 같은 사람의 다른 줄은 그대로다');
five('「모두」', f('이름모두', { 글자: '자차카', 누구: '가라마' }), r => r.누구 === '자차카', (X, Y) => by(Y, '사람', '가라마').나감 - by(X, '사람', '가라마').나감 === 71000000);
const mix = run(d1, [f('줄', { keys: [kj[0]], 누구: '너더러' }), f('이름모두', { 글자: '자차카', 누구: '가라마' })]);
ok(mix.rows.find(r => r.k === kj[0]).누구 === '너더러' && mix.rows.find(r => r.k === kj[1]).누구 === '가라마', '줄마다 정하신 것이 「모두」보다 이긴다');
ok(s15(run(d1, [f('사람왜', { 이름: '자차카', 왜: '공사대금' }), f('줄', { keys: [kj[0]], 왜: '모름' })]))[0] === s15(X0)[0] - 11000000, '「모름」이라 적으시면 소명으로 세지 않는다');
ok(s15(run(d1, [f('줄', { keys: [kj[0]], 왜: '10,000,000 병원비' })]))[0] === s15(X0)[0] - 10000000, '맨 앞에 금액을 적으시면 그 금액만 소명된다');
ok(run(d1, [f('사람', { 이름: '자차카', 갈래: '상속인', 관계: '딸' })]).일가.some(x => x.이름 === '자차카'), '갈래를 상속인으로 고치시면 일가 표에 선다');
ok(run(d1, [f('기준', { 칸: '상속개시일', 값: '2024-12-01' })]).기준.상속개시일 === '2024-12-01', '사망일을 고치면 셈에 닿는다');
ok(finBad({ 종류: '지점', 글자: '수' }) && finBad({ 종류: '줄', keys: [] }) && finBad({ 종류: '없음' }) && !finBad({ 종류: '지점', 글자: '수풀동' }), '빈 말씀은 받지 않는다');
function finBad(x) { return box.finFixBad_(x); }
ok(box.finFixWon_(350000000) === '3억 5,000만원' && box.finFixWon_(12340500) === '1,234만 500원', '돈 읽는 글');

// ── 금융 낱말 — 이 사건만 / 모든 사건
const W = (갈래, 글자, 성격, 방향) => ({ 종류: '낱말', 갈래, 글자, 성격: 성격 || '', 방향: 방향 || '' });
const dw = (d, L) => Object.assign({}, d, { words: L });
five('「낱말 — 이름 아님」', f('낱말', W('기관', '수풀동')), r => /수풀동/.test(r.글), (X, Y) => by(X, '사람', '수풀동').나감 > 0 && by(Y, '사람', '수풀동').나감 === 0);
const natRow = X0.rows.find(r => /현금/.test(r.글));
const YN = five('「낱말 — 쓰임」', f('낱말', W('성격', '현금', '병원비', '나감')), r => r.k === natRow.k, (X, Y) => s15(X)[0] - s15(Y)[0] === 70000000);
ok(YN.rows.find(r => r.k === natRow.k).왜.includes('병원비'), '낱말로 정한 쓰임이 「왜」에 나온다');
ok(S(run(d1, [f('낱말', W('성격', '현금', '병원비', '들어옴'))]).rows) === S(X0.rows), '들어온 돈 낱말은 나간 돈을 바꾸지 않는다');
ok(S(run(dw(d1, [W('기관', '수풀동')]), []).사람) === S(run(d1, [f('낱말', W('기관', '수풀동'))]).사람), '모든 사건 낱말과 이 사건 낱말의 결과가 같다');
const both = run(dw(d1, [W('성격', '현금', '병원비')]), [f('낱말', W('성격', '현금', '장례비'))]);
ok(both.rows.find(r => r.k === natRow.k).왜.includes('장례비'), '이 사건 낱말이 모든 사건 낱말보다 이긴다 ' + S(both.rows.find(r => r.k === natRow.k).왜));
ok(run(dw(d1, [W('성격', '현금', '병원비')]), [f('줄', { keys: [natRow.k], 왜: '전셋돈' })]).rows.find(r => r.k === natRow.k).왜.includes('전셋돈'), '줄에 적으신 말씀이 낱말보다 이긴다');
ok(S(run(d1, [])) === S(X0), '낱말을 걷으면 처음과 같다');
ok(finBad(W('성격', '현금', '없는쓰임')) && finBad(W('', '현금')) && !finBad(W('기관', '수풀동')), '틀린 낱말은 받지 않는다');

// ── 정기예금 넣고 찾기
const dep = L => run(D(base1.concat(L)), []);
const at = (X, d) => X.rows.find(r => r.d === d);
const P1 = dep([mk('111-11', '2025-02-10', 0, 100000000, '', '정기예금신규'), mk('111-11', '2025-10-10', 102000000, 0, '', '정기예금해지')]);
ok(at(P1, '2025-02-10').안 && at(P1, '2025-10-10').안, '예금에 넣고 이자 붙어 찾은 돈은 본인 돈 이동이다 ' + S(at(P1, '2025-02-10').왜));
tie(P1, '정기예금');
const P2 = dep([mk('111-11', '2025-02-10', 0, 100000000, '', '정기예금신규'), mk('111-11', '2025-10-10', 150000000, 0, '', '정기예금해지')]);
ok(!at(P2, '2025-10-10').안 && !/정기예금 넣고 찾음/.test(S(at(P2, '2025-02-10'))), '이자로 볼 수 없게 많으면 짝짓지 않는다');
const P3 = dep([mk('111-11', '2025-02-10', 0, 100000000, '', '정기예금신규'), mk('111-11', '2025-02-11', 0, 100000000, '', '정기예금신규'), mk('111-11', '2025-10-10', 102000000, 0, '', '정기예금해지')]);
ok(!at(P3, '2025-10-10').안, '어느 예금인지 둘로 갈리면 짝짓지 않는다');
const P4 = run(D(base1.concat([mk('111-11', '2025-02-10', 0, 100000000, '', '정기예금신규'), mk('111-11', '2025-10-10', 102000000, 0, '', '정기예금해지')])), [f('줄', { keys: [at(P1, '2025-02-10').k], 왜: '병원비' })]);
ok(at(P4, '2025-02-10').왜.includes('병원비') && !at(P4, '2025-02-10').안, '정하신 줄은 짝짓기가 덮지 않는다');
/* ── 상대별 표와 일가 합산 ── */
{
  const X = X0, all = X.rows.filter(r => r.own && !r.안), sum = (L, k) => L.reduce((a, x) => a + x[k], 0);
  ok(sum(X.사람, '나감') === sum(all.filter(r => r.krw), 'out'), '이름대로 표 나간 돈 합계 = 거래 합계');
  X.사람.concat(X.일가).forEach(x => {
    ok(x.큰돈.나감 + x.작은돈.나감 === x.나감 && x.큰돈.들어옴 + x.작은돈.들어옴 === x.들어옴 && x.큰돈.줄 + x.작은돈.줄 === x.줄, '큰돈 + 작은 돈 = 합계 ' + x.이름);
  });
  X.일가.forEach(x => ok(sum(x.식구, '나감') === x.나감 && sum(x.식구, '줄') === x.줄, '일가 = 식구들 합 ' + x.이름));
  const P = [{ 이름: '가라마', 갈래: '상속인' }, { 이름: '바사아', 갈래: '상속인의 배우자' }];
  let kn = 0;
  const w = (d, out, 누구, 일가, o) => Object.assign({ k: 'z' + (++kn), d, t: '', in: 0, out, own: true, krw: true, 안: '', 누구, 일가: 일가 || '' }, o || {});
  const B = { 상속개시일: '2025-12-01', 시각: '', 큰돈: 10000000 };
  const one = (L, key, n) => box.finFixFlow_(L, key, B, P).표.filter(x => x.이름 === n)[0];
  ok(one([w('2025-01-01', 6000000, '가'), w('2025-01-07', 5000000, '가')], '누구', '가').큰돈.나감 === 11000000, '이레 안에 나누어 보낸 돈은 큰돈');
  ok(one([w('2025-01-01', 6000000, '가'), w('2025-01-08', 5000000, '가')], '누구', '가').큰돈.나감 === 0, '여드레째는 따로');
  ok(one([w('2025-01-01', 6000000, '가라마', '가라마'), w('2025-01-02', 5000000, '바사아', '가라마')], '일가', '가라마').큰돈.나감 === 11000000, '일가 이름으로 나눈 돈도 합쳐 큰돈');
  ok(one([w('2025-01-01', 6000000, ''), w('2025-01-02', 5000000, '')], '누구', '').큰돈.나감 === 0, '모르는 줄은 서로 합치지 않음');
  ok(one([w('2025-01-01', 6000000, '가'), w('2025-01-02', 0, '가', '', { in: 5000000 })], '누구', '가').큰돈.줄 === 0, '방향이 다르면 합치지 않음');
  const Y = one([w('2016-01-01', 3, '가라마', '가라마'), w('2016-01-01', 40, '바사아', '가라마'), w('2020-12-01', 500, '바사아', '가라마'), w('2020-11-30', 6000, '바사아', '가라마'), w('2015-11-30', 70000, '가라마', '가라마'), w('2025-12-02', 800000, '가라마', '가라마')], '일가', '가라마');
  ok(Y.이름대로.나감 === 503, '이름대로 — 상속인 10년·그 밖 5년 (' + Y.이름대로.나감 + ')');
  ok(Y.상속인몫.나감 === 6543, '상속인이 받았다고 볼 때 — 모두 10년 (' + Y.상속인몫.나감 + ')');
  ok(box.finFixFlow_([w('2020-01-01', 1, '가')], '누구', { 큰돈: 1 }, []).표[0].이름대로 === null, '상속개시일을 모르면 기간 금액을 내지 않음');
}
{ // 엑셀 왕복
  const X = run(d1), cp = t => JSON.parse(S(t)), T = () => cp(box.finFixSheet_(X).거래장), K = 9;
  const back = t => box.finFixFromSheet_(X, t);
  let t = T(); ok(t.length === X.rows.length + 1 && back(t).고침.length === 0 && !back(t).알림.length, '엑셀 — 안 고치고 올리면 바뀌는 것 없음');
  t = T().map((r, i) => i ? r.map((c, j) => j === 3 || j === 4 ? (c === '' ? '' : Number(c).toLocaleString('en-US')) : j === 0 ? c.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1. $2. $3') : c) : r);
  ok(back(t).고침.length === 0 && !back(t).알림.length, '엑셀 — 날짜·금액 모양만 바뀐 것은 고침이 아님');
  t = T(); const a = t[1], b = t[2]; a[6] = '  차카타 '; b[6] = '차카타'; const kk = [a[K], b[K]]; const h = t.shift(); t.reverse(); t.unshift(h);
  let g = back(t); ok(g.고침.length === 1 && S(g.고침[0].keys.slice().sort()) === S(kk.slice().sort()) && g.고침[0].누구 === '차카타' && g.고침[0].왜 == null, '엑셀 — 차례를 바꿔도 고친 두 줄만, 같은 말은 한 고침으로 ' + S(g.고침));
  const Y = run(d1, g.고침); ok(kk.every(k => Y.rows.find(r => r.k === k).누구 === '차카타') && Y.rows.every(r => kk.includes(r.k) || r.누구 === X.rows.find(x => x.k === r.k).누구), '엑셀 — 넣으면 그 줄만 바뀜');
  ok(back(Object.assign(T())).고침.length === 0 && S(run(d1, []).rows) === S(X.rows), '엑셀 — 되돌리면 처음과 같음');
  t = T(); t[1][4] = '999'; t[2] = t[1].slice(); t.push(['x', '', '', '', '', '', '누구', '왜', '', '없는열쇠', '', '']); t.splice(3, 1);
  g = back(t); ok(g.고침.length === 0 && g.알림.length === 3, '엑셀 — 금액 고침·겹친 줄·모르는 줄을 알림 ' + S(g.알림));
  const Z = run(d1, [{ 종류: '줄', keys: [T()[1][K]], 누구: '화면고침' }]); ok(box.finFixFromSheet_(Z, T()).고침.length === 0, '엑셀 — 내려받은 뒤 화면에서 고치신 것을 덮지 않음');
  t = T(); t[1][6] = '엑셀고침'; g = box.finFixFromSheet_(Z, t); ok(g.고침[0].누구 === '엑셀고침' && g.알림.length === 1, '엑셀 — 둘 다 고쳤으면 알리고 엑셀 글로');
  ok(back([['가', '나'], [1, 2]]).error, '엑셀 — 다른 파일은 거절'); ok(box.finFixSheet_(X).상대별.length === X.사람.length + 1 && box.finFixSheet_(X).일가.length === X.일가.length + 1, '엑셀 — 상대별·일가 시트');
}
{ // 돈 흐름 — 추정은 금액을 안 바꾸고, 「맞음」이면 바뀐다
  const X1 = run(d1, []), pick = X1.rows.filter((r) => !r.안 && r.out > 0).slice(0, 2), ks = pick.map((r) => r.k), sum = pick.reduce((a, r) => a + r.out, 0);
  const fl = { id: 'fw1', 종류: '흐름', 누구: '마바사', 왜: '생활비', 까닭: '달마다 같은 날 나감', 뜻: '증여 아님', 확인: '마바사 님은 누구신가요', keys: ks, by: '넥스' };
  const X2 = run(d1, [fl]), F2 = box.finFlows_(X2, [fl])[0];
  ok(JSON.stringify(X2.s15) === JSON.stringify(X1.s15) && JSON.stringify(X2.사람) === JSON.stringify(X1.사람), '흐름 추정은 금액·표를 안 바꿈');
  ok(F2.상태 === '추정' && F2.나감 === sum && F2.줄 === 2, '흐름 금액은 GAS가 셈');
  const yes = { id: 'y1', 종류: '줄', keys: ks, 누구: '마바사', 왜: '생활비', 흐름: 'fw1', by: '세무사님' };
  const X3 = run(d1, [fl, yes]), F3 = box.finFlows_(X3, [fl, yes])[0];
  ok(F3.상태 === '확정' && F3.확정id === 'y1' && X3.rows.filter((r) => r.누구 === '마바사').length >= 2, '맞음 → 확정·줄에 적힘');
  ok(box.finFlows_(run(d1, [fl]), [fl])[0].상태 === '추정', '맞음 되돌리면 다시 추정');
  ok(box.finFlows_(X2, [fl, { ...yes, by: '넥스' }])[0].상태 === '추정', '넥스는 스스로 확정 못 함');
  ok(box.finFlows_(X2, [{ ...fl, keys: ks.concat(['없는열쇠']) }])[0].없어진줄 === 1, '없어진 줄을 말함');
  ok(!!box.finFixBad_({ ...fl, 까닭: '' }) && !!box.finFixBad_({ ...fl, keys: [] }) && !box.finFixBad_(fl), '모자란 것 하나만 말함');
  const V = box.finNexView_(X2, {}, [fl]), W = box.finNexView_(X2, { view: '줄', limit: 3 }, [fl]);
  ok(V.통장.every((a) => !/\d{6,}/.test(a.통장)) && V.흐름.length === 1 && V.일가.length > 0, '넥스 요약 — 계좌번호 가림');
  ok(W.줄.length === 3 && W.줄[0].열쇠 && W.다음 === 3 && W.모두 > 3, '넥스 줄 읽기 — 열쇠·이어 읽기');
  ok(box.finNexView_(X2, { view: '줄', who: '모름' }, []).줄.every((r) => r.누구 === '모름'), '모르는 줄만');
}
// 예전에 적으신 답 — 하나도 말없이 빠지지 않는다
{
  const X1 = run(d1, []), a = X1.rows[0], b = X1.rows.find((r) => r.k !== a.k && !r.안) || X1.rows[1], w = X1.rows.find((r) => r.글열쇠);
  const U = JSON.parse(S(d1.U || {})); U.rows = Object.assign({}, U.rows); 
  const e = X1.rows.find((r) => r.k !== a.k && r.k !== b.k && !r.안 && r.out > 0); U.rows[e.k] = { 소명액: '병원비로 냄' };
  U.rows[b.k] = { 상대: '타카파', 성격: '식비', 메모: '확인함' }; U.rows['없는줄'] = { 성격: '식비' };
  U.flags = Object.assign({}, U.flags, { ['C1:' + b.k]: { 상태: '확인 끝', 메모: '메모함' } }); U.wants = { '통장:1': { 요청: '요청함' } };
  U.nexV = { 'ask:who:하하하': { v: '친구', why: '' } };
  const D2 = JSON.parse(S(d1)); D2.U = U; const Xo = run(D2, []), before = S(Xo), O = box.finOldAnswers_(Xo, U), g = (m, t) => O.답.find((x) => x.무엇 === m && (!t || x.답 === t));
  ok(O.모두 === O.답.length && O.답.filter((x) => !x.이어짐).length + O.이어짐 === O.모두, '옛 답 — 이어짐+자리 없음 = 모두');
  ok(g('소명', '병원비로 냄') && g('소명', '병원비로 냄').이어짐 && Xo.rows.find((r) => r.k === e.k).왜누가 === '세무사님', '옛 소명 글이 글 그대로 「왜」로');
  ok(g('상대', '타카파').이어짐 && g('상대', '타카파').어디 === '누구', '옛 상대가 「누구」로');
  ok(O.답.filter((x) => x.무엇 === '성격' && x.답 === '식비').map((x) => x.이어짐).sort().join() === 'false,true', '옛 성격 — 있는 줄은 이어짐, 없는 줄은 목록에');
  ok(Xo.rows.find((r) => r.k === b.k).왜 === '식비', '옛 성격이 줄의 「왜」에 그대로 보임(GAS 짐작이 덮지 않음)');
  { const D3 = JSON.parse(S(D2)); D3.U.rows[e.k] = { 소명액: '병원비로 냄', 성격: '가족비' }; const X3 = run(D3, []), O3 = box.finOldAnswers_(X3, D3.U), z = O3.답.find((x) => x.무엇 === '성격' && x.답 === '가족비');
    ok(X3.rows.find((r) => r.k === e.k).왜 === '병원비로 냄' && !z.이어짐 && /병원비로 냄/.test(z.까닭), '소명·성격을 함께 적으신 줄은 까닭과 함께 사실대로'); }
  ok(!g('메모').이어짐 && !g('짚을 곳').이어짐 && !g('짚을 곳 메모').이어짐 && !g('받을 자료').이어짐, '자리 없는 답은 모두 목록에');
  ok(g('짚을 곳').keys[0] === b.k && O.넥스 === 1, '짚을 곳 거래 보기·넥스 답 수');
  ok(S(Xo) === before, '옛 답 훑기는 셈을 안 바꿈'); ok(O.답.every((x) => x.이어짐 || x.까닭), '못 옮긴 답마다 까닭');
}
// 통장을 더 넣고 다시 합쳐 잔액이 달라져도 고치신 것·추정이 남는다
{
  const X1 = run(d1, []), cnt = {}, bs = (k) => k.replace(/#\d+$/, '').split('|').slice(0, 5).join('|');
  X1.rows.forEach((r) => { cnt[bs(r.k)] = (cnt[bs(r.k)] || 0) + 1; });
  const one = X1.rows.find((r) => r.out && cnt[bs(r.k)] === 1), D2 = JSON.parse(S(d1));
  D2.R.forEach((r) => { const p = r.k.split('|'); p[5] = String(p[5]).replace(/^(\d+)/, (m) => +m + 777); r.k = p.join('|'); });
  const row = { id: 'rk1', 종류: '줄', keys: [one.k], 누구: '타카파', 왜: '생활비', by: '세무사님' }, X2 = run(D2, [row]);
  ok(!X2.rows.some((r) => r.k === one.k), '다시 합친 자료 — 열쇠가 달라짐');
  ok(X2.rows.filter((r) => r.누구 === '타카파').length === 1 && X2.rows.find((r) => r.누구 === '타카파').out === one.out, '잔액이 달라져도 줄 고침이 남음');
  const fl = { id: 'rk2', 종류: '흐름', 누구: '타카파', 왜: '생활비', 까닭: 'ㄱ', 뜻: 'ㄴ', 확인: 'ㄷ', keys: [one.k], by: '넥스' };
  ok(box.finFlows_(X2, [fl])[0].없어진줄 === 0, '잔액이 달라져도 추정이 남음');
  const A = 'a|2025-01-01|10:00|0|5|', rk = (ks, k) => box.finFixRekey_(ks, [{ keys: [k] }])[0].keys[0];
  ok(rk([A + '1', A + '2'], A + '9') === A + '9' && rk([A + '1'], A + '9') === A + '1' && rk([A + '9', A + '1'], A + '9') === A + '9', '같은 줄이 둘이면 붙이지 않음');
}
console.log(fail ? '실패 ' + fail + ' / ' + n : '모두 통과 ' + n); process.exitCode = fail ? 1 : 0;
