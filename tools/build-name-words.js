#!/usr/bin/env node
// [2026-12-24 제미나이 활용 1·2번] 「사람 이름이 될 수 없는 낱말」 목록 짓기 — gs-backend/NameWords.js
//  왜: GAS가 서류의 「성명」 옆 글자를 이름으로 읽어 「재발급」을 피상속인으로 적었다(12-24 금융거래 재점검). 무료 API로 나가는 글의 가림 검사도 이름과 서식 낱말을 갈라야 한다.
//  어디서: 빈 서식 양식(gs-backend/templates/보고서)과 법령 원문(드라이브 업무관리자/법령/읽기용(md)) — 고객 자료가 없는 글만. 증명서 화면 낱말은 아래 HAND.
//  실행: node tools/build-name-words.js [--root "J:/내 드라이브/0 NETAX"]   (서식·법령이 크게 바뀌었을 때만)
const fs = require('fs'), path = require('path');
const i = process.argv.indexOf('--root'), ROOT = i > 0 ? process.argv[i + 1] : 'J:/내 드라이브/0 NETAX';
const GS = path.join(__dirname, '..', 'gs-backend');
const SUR = /var CPF_SURNAME_ = '([가-힣]+)'/.exec(fs.readFileSync(path.join(GS, 'Code.js'), 'utf8'))[1];
const PART = /[은는이가을를의에도와과로만]$/;
// 증명서·발급 화면에 찍히는 낱말(서식·법령 글에 없는 것) — 첫 글자가 성씨가 아니어도 이름 칸에 올 수 있어 함께 둔다
const HAND = '재발급,재교부,재출력,재발행,미발급,발급용,열람용,제출용,확인용,보관용,민원용,인터넷,무인용,정부이,전자문,이하여,여백임,해당없,미상임,불상자,무명남,무명녀,원본대,사본임,위조방,진위확,문서확,수수료,담당자,발행자,접수자,접수번,처리기,관공서,행정복,주민센,동장인,구청장,시청장,군수인,읍면동'.split(',');
// 세무 글에 흔한데 서식·법령·화면 글로는 안 뽑히는 것(지침 절반을 읽고 고름)
const HAND2 = '조견표,부모님,형제들,공짜,추측,가수,구분표,정리표,비교표,계산표,계산식,계산기,세목별,유형별,사례별,연도별,조문별,항목별,주의점,유의점,차이점,공통점,문제점,안내문,장특공,한꺼번,이번엔,지금은,우리가,서류들,자료들,경우들,조문들,주택들,이력,전제,정황,순서도,판단표,점검표,기재례,신고분,양도분,증여분,상속분,취득분,전년도,당해연,이듬해,이중과,소급분,원문엔,주석은,구체적,일반적,전형적,임의로,선후가,문언,연혁,옥탑,선례,우회,지소,시행판,현행판,이전판,정비전,문언상,문언대,부적당,부족해,계산해,지적한,정답지,나대지,기간표,길잡이,시기별,지목별,이익별,경우별,부분별,계산형,안분용,제자매,나누기,고치기,채우기,연휴,설날,추석,성탄,공휴,주말,신년,송년,여름,주초,연중,연내,장마,현충일,주차,계절,강의,공지,이벤트'.split(',');
// 서식 본보기에 든 이름·사무소 사람 이름은 낱말이 아니다
const NAMES = new Set(['홍길동', '홍길순', '조종호', '김길동', '이순신', '김갑동']);
function walk(d, o) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f, o); else if (/\.(md|txt)$/.test(e.name)) o.push(f); } return o; }
const A = walk(path.join(GS, 'templates', '보고서'), []), B = walk(path.join(ROOT, '업무관리자', '법령', '읽기용(md)'), []);
if (A.length < 500 || B.length < 50) { console.error('원본이 모자랍니다: 서식 ' + A.length + '·법령 ' + B.length); process.exit(1); }
const cnt = new Map(), forms = new Map();
for (const f of A.concat(B)) for (const w of fs.readFileSync(f, 'utf8').normalize('NFKC').match(/[가-힣]+/g) || []) {
  if (w.length > 5) continue;
  cnt.set(w, (cnt.get(w) || 0) + 1);
  if (PART.test(w)) { const s = w.slice(0, -1); if (!forms.has(s)) forms.set(s, new Set()); forms.get(s).add(w.slice(-1)); }
}
const ok = (w) => !NAMES.has(w) && SUR.includes(w[0]) && ((cnt.get(w) || 0) >= 2 || (forms.get(w) || { size: 0 }).size >= 2);
const two = new Set(), three = new Set();
for (const w of new Set([...cnt.keys(), ...forms.keys()])) if (ok(w)) { if (w.length === 2) two.add(w); else if (w.length === 3) three.add(w); }
// 풀어 쓴 글(이미 저장소에 공개된 화면 글·코드 설명·위하고 도움말·조견표)에서도 보탠다. 여기엔 본보기 이름이 섞일 수 있어 더 까다롭게:
//  두 글자만, 5번 이상 + 조사 셋 이상. 세 글자는 사람 이름이 섞여 들어와(시험에서 확인) 뽑지 않고 HAND2에 손으로만 적는다
const PROSE = [path.join(__dirname, '..', 'app', 'wehago-kb.json'), ].concat(fs.readdirSync(GS).filter((n) => /\.(js|html)$/.test(n) && !/^(NameWords|FreeGate|Generated|NexScreenGen)/.test(n)).map((n) => path.join(GS, n)), walk(path.join(__dirname, '..', 'reftables'), [])).filter((f) => fs.existsSync(f));
const pc = new Map(), pf = new Map();
for (const f of PROSE) for (const w of fs.readFileSync(f, 'utf8').normalize('NFKC').match(/[가-힣]+/g) || []) {
  if (w.length > 4) continue; pc.set(w, (pc.get(w) || 0) + 1);
  if (PART.test(w)) { const s = w.slice(0, -1); if (!pf.has(s)) pf.set(s, new Set()); pf.get(s).add(w.slice(-1)); }
}
let more = 0;
for (const w of new Set([...pc.keys(), ...pf.keys()])) {
  if (NAMES.has(w) || !SUR.includes(w[0]) || (pc.get(w) || 0) < 5) continue;
  if (w.length === 2 && !two.has(w) && (pf.get(w) || { size: 0 }).size >= 3) { two.add(w); more++; }
}
console.log('풀어 쓴 글 ' + PROSE.length + '개에서 보탬 ' + more);
// 업무 지침(업무관리자 맨 위 md)에서 보탠다 — 고객 자료가 아닌 글이지만 이름이 섞였을 수 있어: 서로 다른 지침 둘 이상에 나온 낱말만, 고객사건 폴더에 있는 이름과 같으면 뺀다(폴더 이름은 이 PC 안에서 맞대기만 하고 어디에도 적지 않음)
//  --half 1|2 : 지침 절반만 보고 짓는다(나머지 절반으로 헛걸림을 재려고 — tools/free-gate-check.js --half)
const HALF = Number((process.argv[process.argv.indexOf('--half') + 1] || '').match(/^[12]$/) && process.argv.includes('--half') ? process.argv[process.argv.indexOf('--half') + 1] : 0), OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : path.join(GS, 'NameWords.js');
const GD = path.join(ROOT, '업무관리자'), CD = path.join(ROOT, '..', '고객사건');
const real = new Set(); if (!fs.existsSync(CD)) { console.error('고객사건 폴더가 안 보여 이름을 맞댈 수 없습니다'); process.exit(1); }
for (const n of fs.readdirSync(CD)) for (const w of n.normalize('NFC').match(/[가-힣]{2,4}/g) || []) real.add(w);
const gf = new Map();
fs.readdirSync(GD).filter((n) => /\.md$/.test(n)).sort().forEach((n, i) => { if (HALF && i % 2 !== HALF - 1) return; for (const w of new Set(fs.readFileSync(path.join(GD, n), 'utf8').normalize('NFKC').match(/[가-힣]+/g) || [])) { const p = w.length > 2 && PART.test(w) ? [w, w.slice(0, -1)] : [w]; for (const x of p) if (x.length === 2 || x.length === 3) { if (!gf.has(x)) gf.set(x, new Set()); gf.get(x).add(n); } } });
let g2 = 0, hitReal = 0;
for (const [w, s] of gf) if (s.size >= 2 && SUR.includes(w[0]) && !NAMES.has(w)) { if (w.length === 3 && real.has(w)) { hitReal++; continue; } const t = w.length === 2 ? two : three; if (!t.has(w)) { t.add(w); g2++; } }
console.log('지침에서 보탬 ' + g2 + ' · 실제 이름과 같아 뺀 것 ' + hitReal);
// 앞에서 뽑은 것 가운데도 실제 이름과 같은 세 글자가 있으면 뺀다
let cut = 0; for (const w of [...three]) if (real.has(w) && !/^(?:상속세|증여세|양도세|공동|신고서|조사)/.test(w)) { cut++; if (process.argv.includes('--show')) console.log('  뺌 ' + w[0] + '○' + w[2]); three.delete(w); }
console.log('실제 폴더 이름과 같아 뺀 세 글자 ' + cut + ' / 이름 낱말 ' + real.size);
// 두 글자 낱말 + 조사로 풀리는 세 글자는 뺀다(쓰는 쪽이 조사를 떼고 봄)
for (const w of [...three]) if (PART.test(w) && two.has(w.slice(0, 2))) three.delete(w);
HAND.forEach((w) => three.add(w)); HAND2.forEach((w) => (w.length === 2 ? two : three).add(w));
// 붙여 적기: 두 글자·세 글자를 각각 한 줄 글로(쉼표 없이 — 길이가 고르므로)
const T = [...two].sort().join(''), H = [...three].sort().join('');
const out = `// 저절로 만든 파일 — 고치지 말고 tools/build-name-words.js를 다시 돌릴 것(빈 서식 ${A.length}장·법령 ${B.length}개에서 뽑음, 고객 자료 없음)
// 「사람 이름이 될 수 없는 낱말」 — 두 글자 ${two.size}개·세 글자 ${three.size}개(성씨로 시작하는 것 + 증명서 낱말). 붙여 적어 길이로 자른다.
var NAME_WORDS_2_ = '${T}';
var NAME_WORDS_3_ = '${H}';
var NAME_WORDS_SET_ = null;
// 이름이 아니라 서식·법령 낱말인가. 조사가 붙은 것은 strip=true일 때만 떼고 본다(「한정은」 같은 이름을 낱말로 보지 않으려고 이름 칸에서는 떼지 않는다)
// 앞 글자의 받침과 맞는 조사인가 — 「신고는」은 낱말+조사, 「신고은」은 이름일 수 있음
function nameWordPart_(prev, p) {
  var j = (prev.charCodeAt(0) - 44032) % 28;
  if ('은이을과'.indexOf(p) >= 0) return j > 0;
  if ('는가를와'.indexOf(p) >= 0) return j === 0;
  if (p === '로') return j === 0 || j === 8;
  return '의에도만엔'.indexOf(p) >= 0;
}
function nameWordIs_(w, strip) {
  if (!NAME_WORDS_SET_) {
    NAME_WORDS_SET_ = {};
    for (var i = 0; i < NAME_WORDS_2_.length; i += 2) NAME_WORDS_SET_[NAME_WORDS_2_.substr(i, 2)] = 1;
    for (var k = 0; k < NAME_WORDS_3_.length; k += 3) NAME_WORDS_SET_[NAME_WORDS_3_.substr(k, 3)] = 1;
  }
  w = String(w || '');
  if (NAME_WORDS_SET_[w] === 1) return true;
  return !!strip && w.length === 3 && nameWordPart_(w[1], w[2]) && NAME_WORDS_SET_[w.slice(0, 2)] === 1;
}
`;
fs.writeFileSync(OUT, out);
console.log('NameWords.js ' + Math.round(Buffer.byteLength(out) / 1024) + 'KB — 두 글자 ' + two.size + ' · 세 글자 ' + three.size);
