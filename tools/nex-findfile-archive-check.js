// 넥스 file_read 이름 찾기 — 같은 이름이 지금 판 하나와 「_」 보관 폴더 사본으로 갈리면 지금 판을 고르는지(2026-12-15 셀프혁신)
// 쓰는 법: node tools/nex-findfile-archive-check.js [Code.js 경로]
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'gs-backend', 'Code.js'), 'utf8');
const m = src.match(/function caseProcNexFindFile_\([\s\S]*?\r?\n}\r?\n/);
if (!m) { console.log('✗ caseProcNexFindFile_ 함수를 찾지 못함'); process.exit(1); }
const sim = src.match(/function caseProcNexSimilar_\([\s\S]*?\r?\n}\r?\n/); // 비슷한 이름 찾기 도우미(12-23)
if (!sim) { console.log('✗ caseProcNexSimilar_ 함수를 찾지 못함'); process.exit(1); }
let FILES = [];
const fn = new Function('caseProcNexAllFiles_', (src.match(/function nfc_[^\n]*\r?\nfunction nfcFile_[^\n]*/) || [''])[0] + '\n' + m[0] + '\n' + sim[0] + '\nreturn caseProcNexFindFile_;')(function () { return FILES; });
let ok = 0, bad = 0;
function t(name, files, ref, want) {
  FILES = files; const r = fn({}, ref);
  const got = r == null ? null : r.여러개 ? 'many' : r.id;
  if (got === want) { ok++; console.log('✓ ' + name); } else { bad++; console.log('✗ ' + name + ' — 바람 ' + want + ' / 나옴 ' + got); }
}
const F = function (id, dir, name) { return { id: id, dir: dir, name: name }; };
t('지금 판 + _이전판 사본 → 지금 판', [F('a', '보고서', '검토서_양도.md'), F('b', '보고서/_이전판', '검토서_양도.md')], '검토서_양도.md', 'a');
t('지금 판 + _보관 사본 둘 → 지금 판', [F('a', '보고서/_보관', 'x.md'), F('b', '보고서', 'x.md'), F('c', '_보관', 'x.md')], 'x.md', 'b');
t('보관 밖 둘(양도·증여 가족관계증명서) → 그대로 물음', [F('a', '양도', '가족관계증명서.pdf'), F('b', '증여', '가족관계증명서.pdf'), F('c', '양도/_원본사진', '가족관계증명서.pdf')], '가족관계증명서.pdf', 'many');
t('하나뿐이면 그대로', [F('a', '보고서', 'y.md')], 'y.md', 'a');
t('보관 폴더에만 있으면 그것', [F('a', '보고서/_이전판', 'z.md')], 'z.md', 'a');
t('보관에만 둘 → 물음', [F('a', '보고서/_이전판', 'z.md'), F('b', '_보관', 'z.md')], 'z.md', 'many');
t('느슨한 이름 — 지금 판 하나 + 보관 → 지금 판', [F('a', '보고서', '개별검토서_양도소득세.md'), F('b', '보고서/_이전판', '개별검토서_양도소득세_20261201.md')], '양도소득세', 'a');
t('느슨한 이름 — 보관 밖 둘 → 물음', [F('a', '보고서', '개별검토서_양도소득세.md'), F('b', '보고서', '종합검토서_양도소득세.md')], '양도소득세', 'many');
t('없으면 null', [F('a', '보고서', 'y.md')], '없는파일', null);
console.log((bad ? '✗' : '✓') + ' 넥스 이름 찾기 보관 폴더 점검: ' + ok + ' 통과 · ' + bad + ' 실패');
process.exit(bad ? 1 : 0);
