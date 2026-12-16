// [2026-12-17] 법정서식 전부 md — 세무사님 「이 참에 모든 서식을 md서식으로 구현하라.」 → 계획서 「권커푸배」
//  tools/sform-pdf/catalog.json(run.mjs가 원본 PDF를 옮기며 만든 목록)을 서버·화면 서식 목록에 넣는다.
//   ① 서버 gs-backend/Code.js REPORT_SFORM_LABELS_ 한 줄 = 손으로 만든 서식(앞) + 원본 옮긴 서식(뒤), 바로 아래 REPORT_SFORM_PDF_FROM_ = 손 서식 수
//      (넥스 office_form·보고서 종류·서명 받기가 그대로 쓰고, 드라이브 양식 점검은 손 서식만 — 옮긴 서식은 저장소 판을 받아 씀)
//   ② 화면 gs-backend/manage/mdrender.html NX_SFORMS_ 끝 「법정서식 전부」 묶음(보고서 탭 「관청 서식 만들기」 → 「법정서식 전부」 찾기·세목별)
//  node tools/sform-pdf/build.js   (다시 돌려도 같은 결과 — 표시 줄 사이만 새로 씀)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const cat = JSON.parse(fs.readFileSync(path.join(__dirname, 'catalog.json'), 'utf8'));
const tpl = path.join(root, 'gs-backend', 'templates', '보고서');
const miss = cat.filter(c => !fs.existsSync(path.join(tpl, c.label + '.md')));
if (miss.length) { console.log('✗ 양식 파일 없음: ' + miss.map(c => c.label).join(', ')); process.exit(1); }
const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const ORDER = ['양도', '증여', '상속', '공통', '종부', '부가', '소득', '법인'];
cat.sort((a, b) => (ORDER.indexOf(a.group) - ORDER.indexOf(b.group)) || a.label.localeCompare(b.label, 'ko'));
const names = cat.map(c => c.label);

// ① 서버
const codeF = path.join(root, 'gs-backend', 'Code.js');
let code = fs.readFileSync(codeF, 'utf8');
const eol = /\r\n/.test(code) ? '\r\n' : '\n';
const m = /const REPORT_SFORM_LABELS_ = (\[[^\n]*\]);/.exec(code);
if (!m) { console.log('✗ Code.js REPORT_SFORM_LABELS_ 줄을 찾지 못함'); process.exit(1); }
const now = eval(m[1]);
const fromM = /\nconst REPORT_SFORM_PDF_FROM_ = (\d+);[^\n]*/.exec(code);
const hand = fromM ? now.slice(0, Number(fromM[1])) : now.filter(l => names.indexOf(l) === -1);
const dup = hand.filter(l => names.indexOf(l) !== -1);
if (dup.length) { console.log('✗ 손 서식과 이름이 겹침: ' + dup.join(', ')); process.exit(1); }
const line = 'const REPORT_SFORM_LABELS_ = [' + hand.concat(names).map(q).join(', ') + '];';
code = code.replace(m[0], line);
const fromLine = 'const REPORT_SFORM_PDF_FROM_ = ' + hand.length + '; // [2026-12-17] 이 번호부터는 법제처 원본 PDF를 옮긴 서식(tools/sform-pdf — 양식은 저장소 판, 드라이브 양식 점검에서 뺌)';
if (fromM) code = code.replace(fromM[0], '\n' + fromLine);
else code = code.replace(line, line + eol + fromLine);
fs.writeFileSync(codeF, code);

// ② 화면
const mrF = path.join(root, 'gs-backend', 'manage', 'mdrender.html');
let mr = fs.readFileSync(mrF, 'utf8');
const BEG = '  // ▼ 법정서식 전부(tools/sform-pdf/build.js가 만듦 — 손대지 말 것)', END = '  // ▲ 법정서식 전부 끝';
const body = cat.map(c => '  { label: ' + q(c.label) + ', group: ' + q('법정·' + c.group) + ', src: ' + q(c.law + ' ' + c.no + (c.rev ? ' (' + c.rev + ')' : '') + ' — 법제처 원본 그대로') + ', up: null, pdf: 1 },').join(eol);
const block = BEG + eol + body + eol + END;
const re = /  \/\/ ▼ 법정서식 전부[^\n]*\n[\s\S]*?  \/\/ ▲ 법정서식 전부 끝/;
if (re.test(mr)) mr = mr.replace(re, () => block);
else {
  const mb = /const NX_SFORMS_ = \[[\s\S]*?(\r?\n)\];/.exec(mr);
  if (!mb) { console.log('✗ mdrender.html NX_SFORMS_를 찾지 못함'); process.exit(1); }
  const at = mb.index + mb[0].length - mb[1].length - 2;
  mr = mr.slice(0, at) + eol + block + mr.slice(at);
}
fs.writeFileSync(mrF, mr);
console.log('법정서식 ' + names.length + '장 → 서버 목록(손 서식 ' + hand.length + ' 뒤)·화면 목록');
