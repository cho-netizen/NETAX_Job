// 원본 서식 PDF → 쪽마다 글자 조각(자리·크기)과 선(가로·세로 선분) 뽑기
import fs from 'fs';
import path from 'path';
const PJ = process.env.PDFJS || 'file:///C:/GitHub/musco/musco/node_modules/pdfjs-dist/legacy/build/pdf.mjs'; // pdfjs-dist 4.x legacy 빌드 (다른 곳이면 PDFJS=file:///…/pdf.mjs)
const pdfjs = await import(PJ);
const { OPS } = pdfjs;
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export async function extract(file) {
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await pdfjs.getDocument({ data, verbosity: 0, disableFontFace: true, useSystemFonts: false }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p);
    const vp = pg.getViewport({ scale: 1 });
    const W = vp.width, H = vp.height, VT = vp.transform; // 뷰포트 변환(위가 0)
    const tc = await pg.getTextContent();
    const texts = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const m = mul(VT, it.transform);
      const fs_ = Math.hypot(it.transform[2], it.transform[3]);
      const x = m[4], yb = m[5]; // 글자 바닥선
      texts.push({ s: it.str, x, y: yb - fs_ * 0.8, w: it.width, h: fs_, fs: fs_, vert: Math.abs(it.transform[1]) > Math.abs(it.transform[0]) });
    }
    const ol = await pg.getOperatorList();
    const segs = [], rects = [];
    let ctm = [1, 0, 0, 1, 0, 0]; const st = [];
    let pendingPaths = [];
    const flush = (stroke, fill) => {
      for (const pth of pendingPaths) {
        if (pth.t === 'r') {
          const [x, y, w, h] = pth.r; const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(q => ap(mul(VT, pth.m), q[0], q[1]));
          const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
          const R = { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
          if (fill && !stroke && (R.x2 - R.x1 < 2.5 || R.y2 - R.y1 < 2.5)) { // 얇은 채운 네모 = 선
            if (R.x2 - R.x1 >= R.y2 - R.y1) segs.push({ o: 'h', a: R.x1, b: R.x2, c: (R.y1 + R.y2) / 2 }); else segs.push({ o: 'v', a: R.y1, b: R.y2, c: (R.x1 + R.x2) / 2 });
          } else if (stroke) {
            segs.push({ o: 'h', a: R.x1, b: R.x2, c: R.y1 }, { o: 'h', a: R.x1, b: R.x2, c: R.y2 }, { o: 'v', a: R.y1, b: R.y2, c: R.x1 }, { o: 'v', a: R.y1, b: R.y2, c: R.x2 });
          } else if (fill) rects.push(R);
        } else if (pth.t === 'l' && stroke) {
          const [p1, p2] = [ap(mul(VT, pth.m), pth.a[0], pth.a[1]), ap(mul(VT, pth.m), pth.b[0], pth.b[1])];
          if (Math.abs(p1[1] - p2[1]) < 1.2) segs.push({ o: 'h', a: Math.min(p1[0], p2[0]), b: Math.max(p1[0], p2[0]), c: (p1[1] + p2[1]) / 2 });
          else if (Math.abs(p1[0] - p2[0]) < 1.2) segs.push({ o: 'v', a: Math.min(p1[1], p2[1]), b: Math.max(p1[1], p2[1]), c: (p1[0] + p2[0]) / 2 });
        }
      }
      pendingPaths = [];
    };
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], args = ol.argsArray[i];
      if (fn === OPS.save) st.push(ctm.slice());
      else if (fn === OPS.restore) ctm = st.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.transform) ctm = mul(ctm, args);
      else if (fn === OPS.constructPath) {
        const ops = args[0], co = args[1]; let k = 0; let cur = null, start = null;
        for (const op of ops) {
          if (op === OPS.rectangle) { pendingPaths.push({ t: 'r', r: co.slice(k, k + 4), m: ctm.slice() }); k += 4; }
          else if (op === OPS.moveTo) { cur = [co[k], co[k + 1]]; start = cur; k += 2; }
          else if (op === OPS.lineTo) { const nx = [co[k], co[k + 1]]; if (cur) pendingPaths.push({ t: 'l', a: cur, b: nx, m: ctm.slice() }); cur = nx; k += 2; }
          else if (op === OPS.curveTo) { cur = [co[k + 4], co[k + 5]]; k += 6; }
          else if (op === OPS.curveTo2 || op === OPS.curveTo3) { cur = [co[k + 2], co[k + 3]]; k += 4; }
          else if (op === OPS.closePath) { if (cur && start) pendingPaths.push({ t: 'l', a: cur, b: start, m: ctm.slice() }); cur = start; }
        }
      } else if (fn === OPS.stroke || fn === OPS.closeStroke) flush(true, false);
      else if (fn === OPS.fill || fn === OPS.eoFill) flush(false, true);
      else if (fn === OPS.fillStroke || fn === OPS.eoFillStroke || fn === OPS.closeFillStroke || fn === OPS.closeEOFillStroke) flush(true, true);
      else if (fn === OPS.endPath) pendingPaths = [];
    }
    pages.push({ W, H, texts, segs, rects });
  }
  return { pages };
}

if (process.argv[2] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const r = await extract(process.argv[2]);
  const out = process.argv[3];
  if (out) fs.writeFileSync(out, JSON.stringify(r));
  else r.pages.forEach((p, i) => console.log('쪽', i + 1, 'W', p.W.toFixed(0), 'H', p.H.toFixed(0), '글자', p.texts.length, '선', p.segs.length, '네모', p.rects.length));
}
