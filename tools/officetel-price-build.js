#!/usr/bin/env node
// [2026.12.24] 오피스텔·상업용 건물 기준시가 자료 만들기 — 세무사님 「오피스텔 기준시가 파일을 넥스 조회 도구로 넣어라」
// 원본: 공공데이터포털 「국세청_상업용건물 오피스텔 기준시가」(data.go.kr/data/3036455, 해마다 3월쯤 그해 1월 1일 고시분 xlsx·zip).
// 근거: 국세청 고시 제2025-38호 제5조① 호별 기준시가 = 호별 ㎡당 고시가액 × 건물면적(공부상 전용면적 + 공용면적).
// 쓰는 법: node tools/officetel-price-build.js <내려받은 zip 또는 xlsx> <내보낼 폴더>
//   지난해 고시분은 같은 쪽 「이력」에 남아 있음(2005~2020 맨 CSV(2018·2019·2020은 두 조각 — 한 번에 넘김)·2021~2023 zip 속 CSV·2024~ xlsx — 이 도구가 다 읽음, 옛 숫자 부호도 글자로 바꿈)
//   → <내보낼 폴더>/<고시연도>/<시군구 5자리>.json.gz 와 _색인.json
//   만든 폴더를 드라이브 「0 NETAX/업무관리자/_오피스텔기준시가/<고시연도>」로 옮기면 서버(OfficetelPrice.js)가 읽는다.
// job 서버 밖(드라이브)에 두는 까닭: 전국 약 250만 호라 job 서버 용량(10MB 한도)에 못 들어간다.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');

function zipEntries(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size;
  const tailLen = Math.min(size, 70000), tail = Buffer.alloc(tailLen);
  fs.readSync(fd, tail, 0, tailLen, size - tailLen);
  let e = -1; for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('zip 끝 표시를 찾지 못했습니다: ' + file);
  const n = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
  const cd = Buffer.alloc(cdSize); fs.readSync(fd, cd, 0, cdSize, cdOff);
  const out = []; let p = 0;
  for (let k = 0; k < n; k++) {
    const method = cd.readUInt16LE(p + 10), csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24);
    const nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32), lho = cd.readUInt32LE(p + 42);
    out.push({ name: cd.slice(p + 46, p + 46 + nl), method, csize, usize, lho });
    p += 46 + nl + xl + cl;
  }
  return { fd, out };
}
function entryStream(file, z, ent) {
  const h = Buffer.alloc(30); fs.readSync(z.fd, h, 0, 30, ent.lho);
  const start = ent.lho + 30 + h.readUInt16LE(26) + h.readUInt16LE(28);
  const raw = fs.createReadStream(file, { start, end: start + ent.csize - 1 });
  return ent.method === 0 ? raw : raw.pipe(zlib.createInflateRaw());
}
function readEntry(file, z, ent) {
  return new Promise((ok, no) => { const bufs = []; entryStream(file, z, ent).on('data', b => bufs.push(b)).on('end', () => ok(Buffer.concat(bufs))).on('error', no); });
}
const unx = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');

async function main() {
  const srcs = process.argv.slice(2), outDir = srcs.pop();
  if (!srcs.length || !outDir) { console.error('쓰는 법: node tools/officetel-price-build.js <zip·xlsx·csv 하나 이상(같은 해 조각)> <내보낼 폴더>'); process.exit(2); }
  const sgg = new Map(); let rows = 0, ofc = 0, biz = 0, year = '', head = null;
  // 한 줄(15칸: 상가건물번호·상가종류·고시일자·법정동코드·특수지·번지·호·건물명·동·층구분·층·호수·㎡당 고시가액·전용·공용)을 받아 시군구 묶음에 넣음
  const onVals = v => {
    v = v.map(x => String(x == null ? '' : x).trim());
    if (v[0] === '상가건물번호') { head = head || v; return; }
    if (!/^\d{10}$/.test(v[3])) return;
    // 2019년 이전 파일은 종류·특수지·층구분이 숫자 부호 — 공공데이터포털 「분류코드표(2018)」: 건물구분 1 상가·2 오피스텔·3 복합건물 / 특수지 0 일반지번·1 산 / 층구분 1 지하·4 지상·5 옥탑
    if (/^\d$/.test(v[1])) v[1] = ({ 1: '상가', 2: '오피스텔', 3: '복합건물' })[v[1]] || v[1];
    if (/^[0-9A]$/.test(v[4])) v[4] = v[4] === '1' ? '산' : '일반지번';
    if (/^\d$/.test(v[9])) v[9] = ({ 1: '지하층', 4: '지상층', 5: '옥탑층' })[v[9]] || v[9];
    rows++; if (v[1] === '오피스텔') ofc++; else biz++;
    const ym = /^(\d{4})-?\d{2}-?\d{2}$/.exec(v[2]); if (!year && ym) year = ym[1];
    const g = v[3].slice(0, 5); let m = sgg.get(g); if (!m) { m = {}; sgg.set(g, m); }
    // 한 지번 열쇠: 법정동 뒤 5자리|산(1 일반 2 산)|본번|부번
    const san = /산/.test(v[4]) ? '2' : '1';
    const key = v[3].slice(5) + '|' + san + '|' + ('0000' + (+v[5] || 0)).slice(-4) + '|' + ('0000' + (+v[6] || 0)).slice(-4);
    const bld = v[7] || '';
    const blds = m[key] || (m[key] = {});
    const b = blds[bld] || (blds[bld] = { no: v[0], r: [] });
    // 줄: [동, 층구분(1 지상 2 지하 등 글자 그대로), 층, 호, ㎡당 고시가액, 전용, 공용, 종류(오/상)]
    b.r.push([v[8], v[9], v[10], v[11], +String(v[12]).replace(/,/g, '') || 0, +v[13] || 0, +v[14] || 0, v[1] === '오피스텔' ? '오' : v[1] === '복합건물' ? '복' : '상']);
  };
  // CSV 한 덩어리를 줄마다 onVals로 — enc: euc-kr(옛 한글) 또는 utf-8
  const csvStream = (stream, enc) => new Promise((ok, no) => {
    const dec = new TextDecoder(enc); let buf = '', first = true;
    const eat = last => {
      let s = 0, e;
      while ((e = buf.indexOf('\n', s)) >= 0 || (last && s < buf.length)) {
        if (e < 0) e = buf.length;
        let line = buf.slice(s, e).replace(/\r$/, ''); s = e + 1;
        if (first) { line = line.replace(/^\uFEFF/, ''); first = false; }
        if (!line) continue;
        const v = []; let cur = '', q = false;
        for (let i = 0; i < line.length; i++) { const c = line[i];
          if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
          else if (c === '"') q = true; else if (c === ',') { v.push(cur); cur = ''; } else cur += c; }
        v.push(cur); onVals(v);
      }
      buf = buf.slice(Math.min(s, buf.length));
    };
    stream.on('data', d => { buf += dec.decode(d, { stream: true }); eat(false); })
      .on('end', () => { buf += dec.decode(); eat(true); ok(); }).on('error', no);
  });
  // 맨 CSV 파일의 글자 방식: 앞머리 BOM이면 utf-8, 앞 64KB가 utf-8로 안 풀리면 euc-kr
  const sniffEnc = file => { const fd = fs.openSync(file, 'r'), b = Buffer.alloc(65536), n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
    if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return 'utf-8';
    try { new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, Math.max(0, n - 4))); return 'utf-8'; } catch (e) { return 'euc-kr'; } };
  for (let src of srcs) {
  const head4 = (() => { const fd = fs.openSync(src, 'r'), b = Buffer.alloc(2); fs.readSync(fd, b, 0, 2, 0); fs.closeSync(fd); return b.toString('latin1'); })();
  if (head4 !== 'PK') { // 2005~2020 고시분 일부는 압축 없는 맨 CSV로 나옴
    const enc = sniffEnc(src); await csvStream(fs.createReadStream(src), enc); console.log(path.basename(src), enc, '누적', rows); continue;
  }
  let z = zipEntries(src);
  const csvEnts = z.out.filter(e => { const n = new TextDecoder('euc-kr').decode(e.name); return /\.csv$/i.test(n) && /기준시가/.test(n); });
  if (csvEnts.length) { // 2021~2023 고시분은 CSV(옛 한글 글자 방식 euc-kr)로 나옴
    csvEnts.sort((x, y) => new TextDecoder('euc-kr').decode(x.name).localeCompare(new TextDecoder('euc-kr').decode(y.name), 'ko', { numeric: true }));
    for (const ent of csvEnts) {
      await csvStream(entryStream(src, z, ent), 'euc-kr');
      console.log(new TextDecoder('euc-kr').decode(ent.name), '누적', rows);
    }
  } else {
  const xlsxEnt = z.out.find(e => /\.xlsx$/i.test(e.name.toString('latin1')));
  if (xlsxEnt && !z.out.find(e => e.name.toString() === 'xl/workbook.xml')) { // 바깥 zip 안의 xlsx를 꺼냄
    const tmp = path.join(outDir, '_원본.xlsx'); fs.mkdirSync(outDir, { recursive: true });
    await new Promise((ok, no) => entryStream(src, z, xlsxEnt).pipe(fs.createWriteStream(tmp)).on('finish', ok).on('error', no));
    src = tmp; z = zipEntries(src);
  }
  const byName = n => z.out.find(e => e.name.toString() === n);
  const ssXml = (await readEntry(src, z, byName('xl/sharedStrings.xml'))).toString('utf8');
  const ss = []; ssXml.replace(/<si>([\s\S]*?)<\/si>/g, (m, inner) => { let t = ''; inner.replace(/<t[^>]*>([\s\S]*?)<\/t>/g, (mm, x) => { t += x; }); ss.push(unx(t)); });
  console.log('공유 글자', ss.length);
  const sheets = z.out.filter(e => /^xl\/worksheets\/sheet\d+\.xml$/.test(e.name.toString())).sort((a, b) => a.name.toString().localeCompare(b.name.toString(), 'en', { numeric: true }));
  const COLS = 'ABCDEFGHIJKLMNO';
  for (const sh of sheets) {
    await new Promise((ok, no) => {
      let buf = '';
      const onRow = r => {
        const v = new Array(15).fill('');
        r.replace(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (m, col, attr, inner) => {
          const i = COLS.indexOf(col); if (i < 0 || !inner) return;
          const vm = /<v>([\s\S]*?)<\/v>/.exec(inner); const is = /<t[^>]*>([\s\S]*?)<\/t>/.exec(inner);
          let x = vm ? vm[1] : is ? unx(is[1]) : '';
          if (/t="s"/.test(attr)) x = ss[+x];
          v[i] = String(x).trim();
        });
        onVals(v);
      };
      entryStream(src, z, sh).setEncoding('utf8').on('data', d => {
        buf += d; let s = 0, e;
        while ((e = buf.indexOf('</row>', s)) >= 0) { const st = buf.lastIndexOf('<row', e); onRow(buf.slice(st, e)); s = e + 6; }
        buf = buf.slice(s);
      }).on('end', ok).on('error', no);
    });
    console.log(sh.name.toString(), '누적', rows);
  }
  }
  }
  if (!year) throw new Error('고시일자를 읽지 못했습니다');
  const dir = path.join(outDir, year); fs.mkdirSync(dir, { recursive: true });
  const idx = { 출처: '공공데이터포털 국세청_상업용건물 오피스텔 기준시가(data.go.kr/data/3036455)', 고시: '국세청 고시 ' + (year === '2026' ? '제2025-38호' : '(' + year + '.1.1. 시행분 — 고시번호 확인 필요)'), 고시연도: year, 시행일: year + '-01-01', 계산식: '호별 기준시가 = ㎡당 고시가액 × (전용면적 + 공용면적)', 머리줄: head, 호수: rows, 오피스텔: ofc, 상업용: biz, 시군구: {} };
  for (const [g, m] of sgg) {
    const js = JSON.stringify(m); fs.writeFileSync(path.join(dir, g + '.json.gz'), zlib.gzipSync(Buffer.from(js, 'utf8'), { level: 9 }));
    idx.시군구[g] = Object.keys(m).length;
  }
  fs.writeFileSync(path.join(dir, '_색인.json'), JSON.stringify(idx));
  console.log(JSON.stringify({ 고시연도: year, 호수: rows, 오피스텔: ofc, 상업용: biz, 시군구: sgg.size }));
}
main().catch(e => { console.error(e.stack || e); process.exit(1); });
