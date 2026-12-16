// 법정서식 원본 PDF 받기 — forms.json(법제처 별지 서식 목록)의 주소마다 법제처 내려받기 → <pdf 폴더>/<flSeq>.pdf (0.7초 간격, 이미 받은 것은 건너뜀)
//  node tools/sform-pdf/dl.js <pdf 폴더>
const fs = require('fs'), path = require('path');
const out = process.argv[2]; if (!out) { console.log('쓰는 법: node tools/sform-pdf/dl.js <pdf 폴더>'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const rows = JSON.parse(fs.readFileSync(path.join(__dirname, 'forms.json'), 'utf8'));
const urls = [...new Set(rows.filter(r => /\.pdf$/.test(r.파일)).map(r => r.url))];
(async () => {
  let ok = 0; const bad = [];
  for (const u of urls) {
    const id = (u.match(/flSeq=(\d+)/) || [])[1]; const f = path.join(out, id + '.pdf');
    if (fs.existsSync(f) && fs.statSync(f).size > 1000) { ok++; continue; }
    try { const r = await fetch(u); const b = Buffer.from(await r.arrayBuffer()); if (b.slice(0, 4).toString() === '%PDF') { fs.writeFileSync(f, b); ok++; } else bad.push(id + ' ' + r.status); } catch (e) { bad.push(id + ' ' + e.message); }
    await new Promise(r => setTimeout(r, 700));
  }
  console.log('받음', ok, '못 받음', bad.length); bad.slice(0, 20).forEach(x => console.log(x));
})();
