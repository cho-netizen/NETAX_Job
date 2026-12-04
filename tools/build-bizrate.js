#!/usr/bin/env node
// [2026-12-04 ㉪] 기준·단순경비율 — 국세청 경비율 고시 첨부(한글 hwpx)의 표를 읽어 엔진 자료 gs-fin/BizRate.js에 해마다 한 묶음씩 더한다.
//  쓰는 법: node tools/build-bizrate.js <귀속연도> <고시.hwpx> "<고시 이름·번호·날짜>"
//   예) node tools/build-bizrate.js 2025 2025귀속경비율.hwpx "2025년 귀속 경비율 고시(국세청고시 제2026-14호, 2026.3.30.)"
//  고시는 법제처 행정규칙(lawSearch target=admrul 「경비율」)의 첨부파일. 밤 일(EnvWatch)이 새 고시를 찾으면 「답하실 것」에 올라온다.
//  표 칸: 업종코드 · 업종명 · 단순경비율(기본율) · 단순경비율(초과율 — 인적용역 940***만) · 기준경비율. 읽은 뒤 줄 수·숫자를 PDF 판과 맞대어 보고 넣는다.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const [year, file, title] = process.argv.slice(2);
if (!/^\d{4}$/.test(year || '') || !file || !title) { console.error('쓰는 법: node tools/build-bizrate.js <귀속연도> <고시.hwpx> "<고시 이름>"'); process.exit(1); }
// hwpx = zip — 압축 풀기 프로그램 없이 Contents/section0.xml만 꺼냄(중앙 목록을 읽어 deflate 풂)
function unzipEntry(buf, name) {
  let eocd = buf.length - 22; while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('zip 끝 표시를 못 찾음');
  let p = buf.readUInt32LE(eocd + 16); const n = buf.readUInt16LE(eocd + 10);
  for (let k = 0; k < n; k++) {
    const meth = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const nm = buf.slice(p + 46, p + 46 + nl).toString('utf8');
    if (nm === name) { const lnl = buf.readUInt16LE(off + 26), lxl = buf.readUInt16LE(off + 28); const data = buf.slice(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csz); return meth === 0 ? data : zlib.inflateRawSync(data); }
    p += 46 + nl + xl + cl;
  }
  throw new Error(name + ' 없음');
}
const xml = unzipEntry(fs.readFileSync(file), 'Contents/section0.xml').toString('utf8');
const rows = [];
for (const m of xml.matchAll(/<hp:tr\b[^>]*>([\s\S]*?)<\/hp:tr>/g)) {
  const cells = [...m[1].matchAll(/<hp:tc\b[^>]*>([\s\S]*?)<\/hp:tc>/g)].map(c => [...c[1].matchAll(/<hp:t>([^<]*)<\/hp:t>/g)].map(t => t[1]).join('').replace(/\s+/g, ' ').trim());
  if (/^\d{6}$/.test(cells[0] || '')) rows.push(cells);
}
if (rows.length < 1000) throw new Error('업종 줄이 ' + rows.length + '개뿐 — 표 모양이 바뀌었는지 보셔야 합니다');
const num = s => s === '' || s == null ? null : (isFinite(+s) ? +s : (() => { throw new Error('숫자 아님: ' + s); })());
const tbl = {};
rows.forEach(r => { if (r.length !== 5) throw new Error(r[0] + ' 칸 수 ' + r.length); tbl[r[0]] = [r[1], num(r[2]), num(r[3]), num(r[4])]; });
const OUT = path.join(__dirname, '..', 'gs-fin', 'BizRate.js');
let old = {};
if (fs.existsSync(OUT)) { const ctx = {}; require('vm').runInNewContext(fs.readFileSync(OUT, 'utf8') + ';this.T=BIZ_RATE_TABLES_;', ctx); old = ctx.T || {}; }
old[year] = { 고시: title, 줄수: rows.length, 표: tbl };
const years = Object.keys(old).sort();
const body = '// [2026-12-04 ㉪] 기준·단순경비율 업종코드표 — tools/build-bizrate.js가 국세청 경비율 고시 첨부(한글)에서 만든 파일(손으로 고치지 말 것)\n'
  + '//  표[업종코드] = [업종명, 단순경비율 기본율(%), 단순경비율 초과율(% — 인적용역 940***만, 수입 4천만원 넘는 부분), 기준경비율(%)]\n'
  + '//  근거: 소득세법 §80③ 단서 · 시행령 §143③④·§145③ · 시행규칙 §67 · 해마다 국세청 경비율 고시. 쓰는 곳: gs-fin/BizInc.js(종소 추계) · 화면 사업 세액계산 · 조견표 2부-74\n'
  + 'var BIZ_RATE_TABLES_ = {\n' + years.map(y => '  ' + JSON.stringify(y) + ': { 고시: ' + JSON.stringify(old[y].고시) + ', 줄수: ' + old[y].줄수 + ', 표: {\n'
    + Object.keys(old[y].표).sort().map(k => '    ' + JSON.stringify(k) + ':' + JSON.stringify(old[y].표[k])).join(',\n') + '\n  } }').join(',\n') + '\n};\n';
fs.writeFileSync(OUT, body);
console.log(year + '년 귀속 ' + rows.length + '줄 → ' + path.relative(process.cwd(), OUT) + ' (' + Math.round(body.length / 1024) + 'KB, 연도 ' + years.join('·') + ')');
