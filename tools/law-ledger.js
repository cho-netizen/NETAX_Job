// [2027-01-02] 개정 대조 장부 만들기·이어 쓰기 — 빈틈 메우기 ⑤(세무사님 「빈틈을 모두 메꿔라」)
//  밤 감시가 「대조 안 닫힘」으로 적은 판마다 법령 보관함의 옛 판·새 판 원문을 조문별로 맞대, 바뀐 조문을 빠짐없이 장부에 올린다.
//  기계가 대조했다고 적는 것은 하나뿐 — 개정 표시(<개정 …>·띄어쓰기)를 빼면 글이 똑같은 조문(「글 그대로」). 나머지는 사람·넥스가 본문과 부칙을 읽고 「대조」 칸을 채워야 닫힌다.
//  이미 채운 「대조」는 다시 돌려도 그대로 남는다. 우리 계산기·조견표·지침에 이름이 나오는 조문은 「먼저」로 표시한다.
//  실행: node tools/law-ledger.js [--dry]   장부: 업무관리자/법령/_감시/개정대조_장부.json (EnvWatch.js envLawGaps_가 밤마다 읽음)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = 'J:/내 드라이브/0 NETAX/업무관리자', LAW = ROOT + '/법령', DRY = process.argv.includes('--dry');
const key = (s) => String(s).replace(/\s/g, '');
const bare = (s) => String(s).replace(/[<\[〈](?:개정|신설|전문개정|본조신설|제목개정|종전|삭제|시행일)[^>\]〉]*[>\]〉]/g, '').replace(/\s/g, '');
const flat = (v) => v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(flat).join('\n') : typeof v === 'object' ? Object.values(v).map(flat).join('\n') : String(v);
// 조문 글만 꺼낸다 — 시행일·변경여부 같은 곁 정보는 글이 아니다
const SKIP = /^(시행|시행일|조문시행일자|변경|변경여부|개정|그림|이동|key)$/;
function artText(a) { if (a == null || typeof a !== 'object') return flat(a); if (Array.isArray(a)) return a.map(artText).join('\n'); return Object.keys(a).filter((k) => !SKIP.test(k)).map((k) => artText(a[k])).join('\n'); }
function arts(doc) { const m = {}, j = doc.조 || {}; (Array.isArray(j) ? j.map((a) => [a.조 || a.번호, a]) : Object.entries(j)).forEach(([n, a]) => { m[n] = artText(a); }); return m; }
function diff(oldDoc, newDoc) {
  const A = arts(oldDoc), B = arts(newDoc), out = [];
  [...new Set(Object.keys(B).concat(Object.keys(A)))].forEach((n) => {
    if (A[n] === B[n]) return;
    const kind = A[n] == null ? '새 조문' : B[n] == null ? '없어진 조문' : bare(A[n]) === bare(B[n]) ? '글 그대로' : /^[^가-힣]*제[\d조의]+삭제/.test(bare(B[n])) ? '삭제' : '글 바뀜';
    out.push({ 조: n, 구분: kind });
  });
  // 별표(세율표·요율표 같은 것)도 조문과 똑같이 센다. 별지 서식은 서식 감시가 따로 본다
  const T = (d) => { const m = {}; (d.별표 || []).forEach((x) => { if (x.구분 === '별표') m['별표' + (x.번호 || '')] = String(x.제목 || '') + String(x.내용 || ''); }); return m; }, P = T(oldDoc), Q = T(newDoc);
  [...new Set(Object.keys(Q).concat(Object.keys(P)))].forEach((n) => { if (P[n] !== Q[n]) out.push({ 조: n, 구분: P[n] == null ? '새 별표' : Q[n] == null ? '없어진 별표' : bare(P[n]) === bare(Q[n]) ? '글 그대로' : '글 바뀜' }); });
  return out;
}
module.exports = { bare, diff, artText };
if (require.main !== module) return;

const read = (law, tag) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(LAW, '_본문', key(law), tag + '.json.gz'))));
const walk = (d, re, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (/^(_이전판|_기록)/.test(e.name)) continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p, re, o) : re.test(e.name) && o.push(p); } return o; };
// 우리 글에 나오는 조문 — 법 이름(줄임말 포함) 뒤 가까이에 「§n·제n조」가 있으면 쓰는 것으로 본다
const ABBR = { 소득세법: '소득세법|소득법|소법', '상속세 및 증여세법': '상속세\\s*및\\s*증여세법|상증세법|상증법', 조세특례제한법: '조세특례제한법|조특법', 국세기본법: '국세기본법|국기법', 부가가치세법: '부가가치세법|부가세법|부가법', 법인세법: '법인세법', 종합부동산세법: '종합부동산세법|종부세법', 지방세특례제한법: '지방세특례제한법|지특법' };
const repo = path.join(__dirname, '..');
const texts = walk(path.join(repo, 'reftables'), /\.json$/).map((p) => ['조견표', p]).concat(['gs-backend/manage/taxcalc-engine.html', 'gs-fin'].flatMap((p) => { const f = path.join(repo, p); return !fs.existsSync(f) ? [] : fs.statSync(f).isDirectory() ? walk(f, /\.js$/) : [f]; }).map((p) => ['계산기', p]),
  fs.readdirSync(ROOT, { withFileTypes: true }).filter((e) => e.name !== '법령' && !/^_이전판/.test(e.name)).flatMap((e) => e.isDirectory() ? walk(path.join(ROOT, e.name), /\.md$/) : /\.md$/.test(e.name) ? [path.join(ROOT, e.name)] : []).map((p) => ['지침', p])).map(([k, p]) => [k, fs.readFileSync(p, 'utf8')]);
function cited(law) {
  const base = law.replace(/ (시행령|시행규칙)$/, ''), sub = (/ (시행령|시행규칙)$/.exec(law) || [])[1] || '', hit = {};
  const re = new RegExp('(?:' + (ABBR[base] || base.replace(/\s/g, '\\s*')) + ')\\s*(시행령|시행규칙)?((?:[^\\n가-힣]|제|조|의|항|호|목|및|와|과|시행령|시행규칙){0,80})', 'g');
  for (const [k, t] of texts) for (const m of t.matchAll(re)) { let cur = m[1] || ''; for (const x of m[2].matchAll(/(시행령|시행규칙)|(?:§\s*|제)(\d+)조?(?:의\s*(\d+))?/g)) { if (x[1]) { cur = x[1]; continue; } if (cur === sub) { const n = x[2] + (x[3] ? '의' + x[3] : ''); (hit[n] = hit[n] || new Set()).add(k); } } }
  return hit;
}
const env = JSON.parse(fs.readFileSync(process.env.ENV_RESULT || path.join(process.env.TEMP, 'env.json'), 'utf8'));
const file = LAW + '/_감시/개정대조_장부.json', old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { 항목: [] }, 항목 = old.항목.slice();
const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), sum = { 판: 0, 바뀜: 0, 대조: 0, 먼저: 0, 닫음: 0 };
for (const l of env.laws.items) for (const g of l.대조남음 || []) {
  const law = l.법령, tag = g.판, dir = path.join(LAW, '_본문', key(law)), have = fs.readdirSync(dir).map((f) => (/^(\d{8}_\d+)\.json\.gz$/.exec(f) || [])[1]).filter(Boolean).sort();
  if (!have.includes(tag)) { console.log('✗ 보관함에 없음', law, tag); continue; }
  const prev = have.filter((t) => t.slice(0, 8) < tag.slice(0, 8)).pop(); if (!prev) { console.log('✗ 옛 판 없음', law, tag); continue; }
  const use = cited(law), was = 항목.find((x) => x.법령 === law && x.판 === tag), done = {}; (was && was.조문 || []).forEach((a) => { if (a.대조) done[a.조] = a.대조; });
  const list = diff(read(law, prev), read(law, tag)).map((a) => Object.assign(a, { 쓰는곳: [...(use[a.조] || [])].join('·'), 대조: done[a.조] || (a.구분 === '글 그대로' ? today + ' 옛 판·새 판 글자 맞댐 — 개정 표시만 다름' : '') }));
  const rest = list.filter((a) => !a.대조), first = rest.filter((a) => a.쓰는곳);
  const row = { 법령: law, 판: tag, 견준옛판: prev, 바뀐조문수: list.length, 대조조문수: list.length - rest.length, 상태: rest.length ? '진행' : '닫음', 남은것: rest.length ? '남은 조문 ' + rest.length + '개' + (first.length ? ' — 먼저 볼 것(우리 글에 쓰임) ' + first.length + '개: ' + first.map((a) => (/^별표/.test(a.조) ? '' : '§') + a.조).join(' ') : '') : '', 고친날: today, 조문: list };
  was ? Object.assign(was, row) : 항목.push(row);
  sum.판++; sum.바뀜 += list.length; sum.대조 += row.대조조문수; sum.먼저 += first.length; if (!rest.length) sum.닫음++;
  const env1 = (l.바뀐조문 || []).length; console.log((rest.length ? '진행' : '닫음'), law, prev, '→', tag, '바뀐', list.length, '(밤 감시', env1 + ')', '글 그대로', row.대조조문수, '먼저', first.length);
}
console.log(JSON.stringify(sum));
if (!DRY) { if (fs.existsSync(file)) fs.copyFileSync(file, LAW + '/_이전판/개정대조_장부_' + Date.now() + '.json'); fs.writeFileSync(file, JSON.stringify({ 설명: '개정 대조 장부 — 세법개정팀이 조문마다 본문·부칙을 읽고 「대조」 칸에 날짜와 결론을 적는다. 바뀐 조문을 모두 대조해야 「닫음」. 다시 만들기·이어 쓰기: node tools/law-ledger.js', 항목 }, null, 1)); console.log('저장', file); }
