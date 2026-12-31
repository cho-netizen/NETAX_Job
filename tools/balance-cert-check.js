// 잔액증명 읽기·금융재산 확정 시험 — node tools/balance-cert-check.js (이름·번호·금액은 모두 가짜, 0원)
//  2026-12-31: 기업은행 통합잔액증명서 합계를 못 읽고 말없이 빼서, 상속재산이 적게 잡힌 채 「확정」으로 세액이 나왔다
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = f => fs.readFileSync(path.join(__dirname, '../gs-backend', f), 'utf8').replace(/\r/g, '');
const code = G('Code.js'), led = G('CaseLedger.js'), fn = (s, n) => { const i = s.indexOf('\nfunction ' + n + '('); return s.slice(i + 1, s.indexOf('\n}\n', i) + 3); };
let ok = 0; const bad = [], t = (n, c, x) => { c ? ok++ : (bad.push(n), console.log('✗ ' + n + (x === undefined ? '' : ' ' + JSON.stringify(x)))); };
const L = { rows: {}, log: [] }, ctx = vm.createContext({ ledgerLoad_: () => L, ledgerMutate_: (id, f) => f(L), ledgerLogTo_: (l, e) => l.log.push(e), caseProcNow_: () => '2026-12-31 10:00' });
vm.runInContext(code.slice(code.indexOf('var BAL_BANKS_'), code.indexOf('\n', code.indexOf('function balAmt_(')) + 1) + fn(code, 'balParse_') + fn(led, 'ledgerFinUnsure_'), ctx);
const ibk = (mark, total) => '통합잔액증명서\n예금주. 위탁자 (Name of Depositor. Truster): 가나다\n보통예금\n\\#175,000,543\nKRW\n금액/평가금액\nIBK기업은행\n저축예금\nKRW\n582\n020-000005-01-017\nCOPY\n285-000006-02-011\nKRW\n금액합계\n(Total Amount)\nKRW\n' + mark + (total || '\\#175,001,125') + '\n미결제 타점권 합계\n(Total Amount of Uncleared\nChecks & Bills)\n2026년 06월 17일 현재 이와 같음을 증명합니다.';
[['복사본\n', '복사본'], ['', '글자 없음'], ['COPY\n', 'COPY']].forEach(([m, n]) => { const r = ctx.balParse_(ibk(m)); t('기업은행 합계 — ' + n, r.총액 === 175001125 && r.증명.length === 1 && r.증명[0].검산 && r.증명[0].계좌별.length === 2 && r.기준일 === '2026-06-17', r); });
let r = ctx.balParse_('농협\n잔액증명서\n₩1,234,567\n합계 ₩1,234,567\n2026년 06월 17일 현재'); t('예전에 읽던 양식 그대로', r.총액 === 1234567 && r.증명[0].검산, r);
r = ctx.balParse_('잔액증명서\n합계\n복사본\n1. 주의'); t('각주 번호를 합계로 읽지 않음', !r.총액 || r.총액 < 10, r);
t('못 읽은 잔액증명은 못 읽은 서류로', /by\('balance'\)\.forEach\([^\n]*!r\.총액[^\n]*finUnread\.push/.test(code));
const row = (kind, state) => { L.rows = { 'i.financialAmount': { v: '600000000', state: state || '확정', src: { kind } } }; L.log = []; ctx.ledgerFinUnsure_('C', { financialAsk: '⚠ 못 읽은 서류 1개' }); return L.rows['i.financialAmount']; };
r = row('규칙'); t('규칙이 정한 확정은 잠정으로', r.state === '추정' && r.v === '600000000' && r.hist.length === 1 && L.log.length === 1, r);
t('세무사님·넥스 값은 그대로', row('세무사님').state === '확정' && row('넥스').state === '확정' && !L.log.length);
L.rows = {}; ctx.ledgerFinUnsure_('C', {}); t('값이 없으면 아무 일도 안 함', !L.log.length);
console.log((bad.length ? '실패 ' + bad.length + ' · ' : '') + '통과 ' + ok); process.exit(bad.length ? 1 : 0);
