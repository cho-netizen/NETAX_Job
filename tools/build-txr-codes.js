// [2026-12-17] 양도 신고서(별지 제84호) 세율구분·자산종류 코드 — 화면 계산기(manage/taxcalc.html)의 함수를 서버로 그대로 옮겨 적는다.
//  서버 NexTaxReturn.js가 저장된 양도 계산으로 신고서 본표를 채울 때 화면과 같은 코드를 쓰게(한 곳의 코드만 — 서버에 따로 짓지 않음).
//  만든 파일: gs-backend/TxrCodesGen.js — 손으로 고치지 말 것(화면 조립 tools/build-app.js가 다시 만든다).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const tc = fs.readFileSync(path.join(root, 'gs-backend', 'manage', 'taxcalc.html'), 'utf8');
const NAMES = ['numVal', 'trHoldingYearsSimple_', 'trRateClassCode1_', 'trAssetTypeCode1_'];
function grab(name) {
  const i = tc.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('화면 계산기에 ' + name + ' 함수가 없습니다');
  let j = tc.indexOf('{', i), d = 0, k = j;
  for (; k < tc.length; k++) { if (tc[k] === '{') d++; else if (tc[k] === '}') { d--; if (!d) break; } }
  return tc.slice(i, k + 1);
}
const body = NAMES.map(grab).join('\n');
const code = body.replace(/\/\/[^\n]*/g, '').replace(/'[^'\n]*'/g, "''");
const deps = (code.match(/\b[A-Za-z_][A-Za-z0-9_]*_?\(/g) || []).map(function (s) { return s.slice(0, -1); });
const unknown = deps.filter(function (d, i, a) {
  return a.indexOf(d) === i && NAMES.indexOf(d) < 0 && !new RegExp('(var|let|const|function)\\s+' + d + '\\b').test(body) && ['numVal', 'function', 'if', 'for', 'while', 'return', 'switch', 'Number', 'String', 'Math', 'Date', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'Boolean', 'RegExp', 'Array'].indexOf(d) < 0 && !/^(test|match|replace|indexOf|slice|getTime|getFullYear|getMonth|getDate|max|min|floor|round|ceil|abs|trim|split|join|filter|map|some|every|toFixed|push|setFullYear|forEach|substring|charAt|startsWith|includes)$/.test(d);
});
if (unknown.length) throw new Error('옮길 함수가 화면의 다른 함수를 부릅니다(서버에 없음): ' + unknown.join(', '));
const out = '// 만들어진 파일 — 손으로 고치지 말 것. tools/build-txr-codes.js가 gs-backend/manage/taxcalc.html에서 옮겨 적는다(화면 조립 때).\n'
  + '// 양도 신고서(별지 제84호) 세율구분·자산종류 코드 — 화면 계산기와 같은 함수(서버 NexTaxReturn.js가 씀).\n'
  + 'function txrCodeFns_() {\n'
  + body.split('\n').map(function (l) { return '  ' + l; }).join('\n') + '\n'
  + '  return { rate: trRateClassCode1_, type: trAssetTypeCode1_ };\n}\n';
fs.writeFileSync(path.join(root, 'gs-backend', 'TxrCodesGen.js'), out);
console.log('양도 신고서 코드 함수 ' + NAMES.length + '개 → gs-backend/TxrCodesGen.js (' + out.length + '자)');
