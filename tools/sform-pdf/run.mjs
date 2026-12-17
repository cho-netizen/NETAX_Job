// 법정서식 원본(법제처 PDF) 전부 → md 서식표(gs-backend/templates/보고서/<이름>.md)와 목록(catalog.json).
//  node tools/sform-pdf/run.mjs tools/sform-pdf/forms.json <pdf 폴더> gs-backend tools/sform-pdf/catalog.json [세목]
//  그다음 node tools/sform-pdf/build.js 가 서버·화면 서식 목록에 넣는다. pdf.js는 extract.mjs 맨 위 PJ 주소(설치된 pdfjs-dist 4.x).
import fs from 'fs';
import path from 'path';
import { convert } from './convert.mjs';
import { fieldmap } from './fieldmap.mjs'; // [2026-12-17] 값 칸마다 칸 이름 표시(자동채움 칸 지도)

const [, , ROWS, PDF, GSB, CAT, ONLY] = process.argv;
const rows = JSON.parse(fs.readFileSync(ROWS, 'utf8'));
const TPL = path.join(GSB, 'templates', '보고서');
const codeLabels = (() => { const m = /const REPORT_SFORM_LABELS_ = (\[[^\n]*\]);/.exec(fs.readFileSync(path.join(GSB, 'Code.js'), 'utf8')); return m ? eval(m[1]) : []; })();
const prevCat = fs.existsSync(CAT) ? JSON.parse(fs.readFileSync(CAT, 'utf8')) : [];
const catNames = new Set(prevCat.map(c => c.label));
const handLabels = codeLabels.filter(l => !catNames.has(l));
// 이미 손으로 만든 md(서식표 머리 주석의 근거 별지)
const have = new Set();
fs.readdirSync(TPL).filter(f => f.endsWith('.md')).forEach(f => {
  if (catNames.has(f.slice(0, -3))) return;
  const h = fs.readFileSync(path.join(TPL, f), 'utf8').split('\n').slice(0, 2).join(' ');
  (h.match(/([가-힣 ]+(?:시행규칙|시행령|규정|법))\s*\[별지\s*(제[0-9]+호(?:의[0-9]+)?(?:\([0-9]+\))?)서식/g) || []).forEach(m => have.add(m.replace(/\s+/g, '').replace(/서식$/, '')));
});
const lawOf = r => ((r.파일.match(/\(([^()]*(?:법|규칙|규정|령))\)_(개정|신설|제정|개정표시없음)/) || [])[1] || '').trim();
const noOf = r => ((r.파일.match(/^\[(별지[^\]]*)\]/) || [])[1] || '').replace(/서식$/, '');
const keyOf = r => lawOf(r).replace(/\s+/g, '') + '[' + noOf(r).replace(/\s+/g, '').replace(/서식.*$/, '').replace(/부표.*$/, '');
const TAG = { '소득세법 시행규칙': '소득', '법인세법 시행규칙': '법인', '상속세 및 증여세법 시행규칙': '상증', '부가가치세법 시행규칙': '부가', '조세특례제한법 시행규칙': '조특', '종합부동산세법 시행규칙': '종부', '국세기본법 시행규칙': '국기', '국제조세조정에 관한 법률 시행규칙': '국조', '상속세 및 증여세 사무처리규정': '상증규정' };
const titleOf = r => {
  let t = (r.원래 || r.파일).replace(/^\[[^\]]*\]\s*/, '').replace(/\([^()]*(?:법|규칙|규정|령)\)(_.*)?$/, '').replace(/\.pdf$/, '').replace(/¸/g, ',').trim();
  return t;
};
const nameOf = t => {
  t = t.replace(/^[\s,·]+/, '');
  // 여러 서식이 든 PDF는 첫 서식 이름 + 「등」(괄호 밖 쉼표에서 자름)
  let d = 0, cut = -1; for (let k = 0; k < t.length; k++) { const ch = t[k]; if ('([（'.includes(ch)) d++; else if (')]）'.includes(ch)) d--; else if (ch === ',' && d === 0) { cut = k; break; } }
  let n = (cut > 0 ? t.slice(0, cut) : t).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '').replace(/_/g, '·').replace(/\[/g, '(').replace(/\]/g, ')').replace(/,/g, '·');
  if (cut > 0) n += '등';
  return n;
};
// 같은 PDF(본표·부표 묶음)끼리
const byUrl = new Map();
rows.forEach(r => { if (!byUrl.has(r.url)) byUrl.set(r.url, []); byUrl.get(r.url).push(r); });
const used = new Set(handLabels);
const out = [], skipped = { 삭제: 0, 이미있음: 0, 한글원본: 0, 받지못함: 0, 거름: 0 };
for (const [url, rs] of byUrl) {
  const main = rs.find(r => !/부표/.test(r.번호 + r.파일)) || rs[0];
  if (ONLY && main.세목 !== ONLY) { skipped.거름++; continue; }
  if (rs.every(r => /^\[[^\]]*\]\s*(삭제|.*으로\s*이동)/.test(r.파일))) { skipped.삭제++; continue; }
  if (rs.some(r => have.has(keyOf(r)))) { skipped.이미있음++; continue; }
  if (!/\.pdf$/.test(main.파일)) { skipped.한글원본++; continue; }
  const id = (url.match(/flSeq=(\d+)/) || [])[1]; const pf = path.join(PDF, id + '.pdf');
  if (!fs.existsSync(pf)) { skipped.받지못함++; continue; }
  const law = lawOf(main), no = noOf(main), title = titleOf(main), rev = main.개정;
  let label = nameOf(title);
  const prev = prevCat.find(c => c.url === url);
  if (prev) label = prev.label; // 한 번 정한 이름은 그대로(다시 돌려도 같은 파일)
  else {
    if (used.has(label)) label = label + '(' + (TAG[law] || law.slice(0, 2)) + ')';
    if (used.has(label)) label = label.replace(/\)$/, no.replace(/\s+/g, '').replace(/^별지/, '') + ')');
  }
  used.add(label);
  let r;
  try { r = await convert(pf); } catch (e) { console.log('✗ 옮기기 실패', label, e.message); continue; }
  const src = law + ' [' + no + '서식] ' + title + (rev ? ' <' + (/표시없음/.test(main.파일) ? '개정 표시 없음' : '개정 ' + rev) + '>' : '');
  const head = '<!-- 서식표: ' + src + ' -->\n<!-- 작성 안내(화면·인쇄에는 안 보임) — ' + title + '.\n'
    + '세무사님 원문(2026-12-17): 「이 참에 모든 서식을 md서식으로 구현하라.」 → 계획서 「권커푸배」.\n'
    + '· 법제처 원본 PDF(' + url + ')의 선과 글자를 그대로 옮긴 서식표입니다 — 칸 이름·인쇄 문장·차례는 원본 그대로(고치지 마세요). 값만 채웁니다.\n'
    + '· 첫 줄 「| %숫자 |」는 원본 칸 너비라 지우지 마세요. 「^」·「<」는 위·왼쪽 칸과 합친 표시입니다. {서명} = 고객이 서명할 자리.\n'
    + (rs.length > 1 ? '· 같은 묶음: ' + rs.map(x => noOf(x)).join(' · ') + '\n' : '')
    + '· 양식은 tools/sform-pdf/run.mjs로 만듭니다. -->\n';
  // 작성방법 속 견본 번호(예: 123456-5000000)도 주민번호 모양이면 뒤 여섯 자리를 가림 — 저장소에 주민번호 모양 글자를 두지 않음(올리기 전 점검)
  const body = r.md.replace(/(^|[^0-9])([0-9]{6}) *- *([1-8])[0-9]{6}(?![0-9])/g, '$1$2-$3******');
  fs.writeFileSync(path.join(TPL, label + '.md'), fieldmap(head + body + '\n').md);
  // 원본 글자가 md에 다 들어갔나(글자 수로 맞대기)
  const cnt = s => { const m = {}; for (const ch of s.replace(/\s/g, '')) m[ch] = (m[ch] || 0) + 1; return m; };
  const a = cnt(r.allText.replace(/□/g, '[ ]')), b = cnt(r.md.replace(/<br>|\*\*|\{서명\}|\| %[\d.]+/g, ' ').replace(/\|\s*[<^](?=\s*\|)/g, ' ').replace(/^(#+|>>?)\s/gm, ' ').replace(/[|]|={3}/g, ' ') + ' (서명또는인)'.repeat(20));
  let tot = 0, hit = 0; for (const k of Object.keys(a)) { tot += a[k]; hit += Math.min(a[k], b[k] || 0); }
  out.push({ label, group: main.세목, law, no: no + '서식', title, rev, url, pages: r.pages, cover: tot ? Math.round(hit / tot * 1000) / 10 : 100, rows: rs.length });
  process.stdout.write('.');
}
const all = prevCat.filter(c => !out.some(o => o.url === c.url)).concat(out);
fs.writeFileSync(CAT, JSON.stringify(all, null, 1));
console.log('\n옮김', out.length, '건너뜀', JSON.stringify(skipped), '모두', all.length);
const low = out.filter(o => o.cover < 99); console.log('글자 맞대기 99% 아래', low.length, low.slice(0, 10).map(o => o.label + ' ' + o.cover).join(' / '));
