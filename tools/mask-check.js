// 계좌번호 가리기 시험(cxMask_) — 숫자만 붙여 쓴 계좌번호가 AI로 그대로 나가지 않는지, 금액·날짜는 남는지
const fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '../gs-backend/CrossCheck.js'), 'utf8');
const a = s.indexOf('function cxMask_('), b = s.indexOf('\nvar CX_LAST_');
const cxMask_ = new Function(s.slice(a, b) + '; return cxMask_;')();
const hide = ['12345678901234', '국민은행 12345678901234 이체', '농협 1234567890', '이체 12345678901 홍길동', '통장번호 12345678901234', '123-456-789012', '900101-' + '1234567', '카카오뱅크(3333012345678)'];
const keep = ['32354500', '1,234,567,890', '12000000000원', '10000000000', '2026-12-25', '국민은행 150000000원', '112-36-31504', '농협 2026.12.25 500000', '1168010100101230045'];
let bad = 0;
hide.forEach((t) => { if (!/\*{4}/.test(cxMask_(t))) { bad++; console.log('안 가려짐: ' + t + ' → ' + cxMask_(t)); } });
keep.forEach((t) => { if (cxMask_(t) !== t) { bad++; console.log('잘못 가림: ' + t + ' → ' + cxMask_(t)); } });
console.log(bad ? '실패 ' + bad : '통과 ' + (hide.length + keep.length)); process.exit(bad ? 1 : 0);
