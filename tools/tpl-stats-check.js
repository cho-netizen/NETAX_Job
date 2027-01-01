// 템플릿 사용 통계 흉내 시험(개선#S-0230) — 진짜 Code.js 함수를 가짜 드라이브로 돌린다.
//  node tools/tpl-stats-check.js [Code.js 경로]   (고치기 전 판을 주면 「안 바뀐 파일은 다시 안 읽음」에서 실패해야 맞다)
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const src = fs.readFileSync(process.argv[2] || path.join(__dirname, '../gs-backend/Code.js'), 'utf8').replace(/\r\n/g, '\n');
const a = src.indexOf('var TPL_ISSUE_WORDS_ ='), b = src.indexOf('// 「수정 반영」 때 템플릿 동기화', a);
const rx = /^(?:const|var|let) TEXT_TEMPLATE_EXT_REGEX_ = .*$/m.exec(src);
if (a < 0 || b < 0 || !rx) { console.log('✗ 시험할 자리를 못 찾음'); process.exit(1); }
let ok = 0, bad = 0;
const t = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗ ' + n + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };

let clock = Date.UTC(2026, 11, 24, 15, 0), reads = 0, cost = 1000;
class D extends Date { constructor(...v) { if (v.length) super(...v); else super(clock); } static now() { return clock; } }
const iter = arr => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
let seq = 0;
function file(name, text, at) {
  const f = { id: 'f' + (++seq), name, text, at: at || Date.UTC(2026, 10, 1), dead: false };
  f.getName = () => f.name; f.getId = () => f.id; f.getLastUpdated = () => new Date(f.at);
  f.getBlob = () => ({ getDataAsString: () => { if (!f.memo) { reads++; clock += cost; } return f.text; } });
  f.setContent = x => { f.text = x; f.at = clock; return f; };
  f.getParents = () => iter([home]);
  return f;
}
function folder(id, files) {
  return { files, getId: () => id, getFiles: () => iter(files), getFoldersByName: () => iter([F3]), getFilesByName: n => iter(files.filter(f => f.name === n)),
    createFile: (n, x) => { const f = file(n, x, clock); f.memo = true; files.push(f); return f; } };
}
const home = folder('home', []);
const F1 = folder('d1', [file('종합검토서.md', '# 종합\n## 고객 정보\n- 이름:\n## 결론\n'), file('안내문.md', '# 안내\n## 끝\n'), file('그림.png', 'x')]);
const F2 = folder('d2', [file('의뢰서_양도.md', '## 물건\n- 주소:\n')]);
const F3 = folder('d3', [file('비과세.md', '## 비과세 문단\n글')]);
const copies = [1, 2, 3].map(i => file('종합검토서_' + i + '.md', '## 고객 정보\n- 이름:\n## 새 쟁점\n환산 이야기\n## 비과세 문단\n'));
let prevReport = null, people = [['홍길동', '가나다라건설']];
const noCnt = r => JSON.stringify(Object.assign({}, r, { 사본새로읽음: 0 }));
const memoOf = () => home.files.find(f => f.name === '_템플릿사본기억.json');
const reportFile = file('_개선후보.json', '{}'); reportFile.memo = true;
const ctx = vm.createContext({ Date: D, console, JSON, Math, Object, String, RegExp, Array,
  Utilities: { base64Encode: x => x.toString('base64'), computeDigest: (_, s) => crypto.createHash('md5').update(s, 'utf8').digest(), DigestAlgorithm: {}, Charset: {}, formatDate: d => new Date(+d + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') },
  MimeType: {}, Drive: { Files: { list: () => ({ files: copies.map(f => ({ id: f.id, name: f.name, parents: ['z'], modifiedTime: new Date(f.at).toISOString() })) }) } },
  DriveApp: { getFileById: id => copies.find(f => f.id === id) },
  getReportTemplateFolder_: () => F1, getCaseTemplateFolder_: () => F2, work_getSheet_: () => { if (!people) throw new Error('x'); return { getDataRange: () => ({ getValues: () => [['고객명', '납세자']].concat(people) }) }; },
  work_colMap_: h => { const o = {}; h.forEach((x, i) => o[x] = i); return o; },
  improve_reportFile_: () => reportFile, getImprovementReport_: () => ({ success: true, report: prevReport }) });
vm.runInContext(rx[0].replace(/^(const|let)/, 'var') + '\n' + src.slice(a, b), ctx);
const run = () => { reads = 0; return JSON.parse(JSON.stringify(ctx.tplBuildUsageStats_())); };

const r1 = run();
t('처음엔 템플릿 넷·사본 셋을 읽음', reads === 7, reads);
t('통계 셈(공통추가제목·문단)', r1.사본수 === 3 && r1.템플릿별[0].공통추가제목.join() === '새 쟁점 (3),비과세 문단 (3)' && r1.문단사용[0].사용 === 3, r1.템플릿별);
t('원문 칸은 예전 모양 그대로', Object.keys(r1.현재원문.보고서[0]).join() === 'name,md5,chars,text,판', Object.keys(r1.현재원문.보고서[0]));
clock += 86400000;
const r2 = run();
t('안 바뀐 파일은 사본까지 다시 안 읽음', reads === 0 && r2.사본새로읽음 === 0, reads);
t('다시 안 읽어도 결과가 같음', noCnt(r1) === noCnt(r2));
F1.files[1].text = '# 안내\n## 바뀜\n'; F1.files[1].at = clock; clock += 86400000;
const r3 = run();
t('바뀐 파일만 읽음', reads === 1, reads);
t('바뀐 글이 실림', r3.현재원문.보고서[1].text.indexOf('바뀜') > 0);
F1.files.push(file('새서식.md', '## 새\n')); clock += 86400000;
const r4 = run();
t('새 파일이 실림', reads === 1 && r4.현재원문.보고서.length === 3, reads);
F1.files.splice(1, 1);
t('지운 파일은 빠짐', run().현재원문.보고서.length === 2);

// 사본 기억
copies[0].text = '## 고객 정보\n- 이름: 홍길동\n## 홍길동 님 쟁점\n## 고친 쟁점\n'; copies[0].at = clock; clock += 86400000;
const c1 = run();
t('바뀐 사본만 다시 읽음', reads === 1 && c1.사본새로읽음 === 1 && c1.문단사용[0].사용 === 2, [reads, c1.문단사용]);
t('기억에 고객 이름·원문이 없음', !/홍길동|이야기/.test(memoOf().text) && /고친 쟁점/.test(memoOf().text), memoOf().text);
clock += 86400000;
t('이름 든 제목을 빼고 기억해도 결과가 같음', noCnt(run()) === noCnt(c1) && reads === 0, reads);
copies[1].text += '## 가나다라건설 경위\n'; copies[1].at = clock; clock += 86400000; run();
t('긴 상호가 제목에 들면 기억하지 않음', memoOf().text.indexOf('가나다라') < 0 && (run(), reads === 1), reads);
F2.files[0].text += '- 면적:\n'; F2.files[0].at = clock; clock += 86400000; run();
t('템플릿 칸이 바뀌면 그날만 사본을 다시 읽음', reads === 4 && (run(), reads === 1), reads);
const gone = copies.pop(); run();
t('사라진 사본은 기억에서도 빠짐', memoOf().text.indexOf('"' + gone.id + '"') < 0);
copies.push(gone); people = null; run(); run();
t('이름 목록을 못 읽은 밤에는 새로 기억하지 않음', reads === 2 && memoOf().text.indexOf('"' + gone.id + '"') < 0, reads);
people = [['홍길동', '']];

// 시간이 모자랄 때 — 한 번에 60초씩 걸리면 100초 몫에서 둘까지만 읽힘
home.files.length = 0; cost = 60000;
prevReport = { templates: r4 };
const p1 = run();
t('다 못 읽으면 지난 통계를 그대로 싣고 사본은 안 읽음', p1.덜읽음 > 0 && p1.사본수 === 3 && reads === 2, [p1.덜읽음, reads]);
const p2 = run();
t('다음 밤에 이어 읽어 다 채움', !p2.덜읽음 && p2.현재원문.보고서.length === 2 && p2.현재원문.문단.length === 1, p2.덜읽음);
home.files.length = 0; prevReport = null;
t('지난 통계도 없으면 건너뜀으로 적음', run().skipped === true);
console.log((bad ? '✗ 실패 ' + bad + ' · ' : '✓ ') + '통과 ' + ok);
process.exit(bad ? 1 : 0);
