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
console.log(fail ? '실패 ' + fail + ' / ' + n : '모두 통과 ' + n); process.exitCode = fail ? 1 : 0;
