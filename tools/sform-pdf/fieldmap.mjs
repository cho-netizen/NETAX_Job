// [2026-12-17] 법정서식 칸 지도 — 세무사님 「자동채움 목적으로 이 MD서식을 구현하는 것이다. 보기용으로 참고용으로 구현한 것이 아니다.」
//  원본 PDF에서 옮긴 서식표의 빈 값 칸마다 「무엇을 적는 칸인지」 표시(⚠[확인필요: 칸 이름])를 붙인다.
//  칸 이름 = (사람 무리 이름) + 칸 이름표. 무리 = 그 줄 맨 왼쪽의 세로로 합친 이름 칸(신청인·양도자·대리인…), 칸 이름표 = 바로 왼쪽 이름 칸, 없으면 위쪽 머리 줄.
//  목록 표(머리 줄 아래 빈 줄 여럿)는 「칸 이름 (줄 n)」 — 둘째 줄부터는 채울 값이 있을 때만(빈 줄 허용).
//  채우는 일은 서버 SformFill.js가 칸 이름으로 사건 정보에 값을 청해 한다(이 파일은 이름 붙이기만).
//  쓰는 곳: run.mjs가 양식을 만들 때 마지막에 부른다(node tools/sform-pdf/fieldmap.mjs 로 양식 폴더 전체를 다시 붙일 수도 있다).

const NEED = (n) => '⚠[확인필요: ' + n + ']';
const isBold = (t) => /^\*\*[\s\S]*\*\*$/.test(String(t || '').trim());
const strip = (t) => String(t || '').replace(/^\*\*|\*\*$/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/\\([|*_])/g, '$1');

// 칸 이름 다듬기 — 번호(①·1.·가.)·괄호 속 설명·띄어 쓴 한 글자씩을 걷는다
export function cleanName(t) {
  let s = strip(t);
  s = s.replace(/[①-⑳㉑-㉟㊱-㊿]/g, ' ').replace(/\(\s*\d+\s*\)/g, ' ').replace(/^\s*(\d+|[가-하])[.)]\s*/, '');
  s = s.replace(/\s*[※*].*$/, '');
  s = s.replace(/\(([^)]{0,30})\)/g, function (m, x) { return /전화|휴대|팩스|e-?mail|전자우편/.test(x) ? ' ' : '(' + x.trim() + ')'; });
  // 「성 명」「소 재 지」처럼 한 글자씩 띄운 것
  for (let k = 0; k < 4; k++) s = s.replace(/(^|\s)([가-힣])\s(?=[가-힣](\s|$))/g, '$1$2');
  s = s.replace(/\s+/g, ' ').trim();
  return s.slice(0, 40);
}

function splitRow(line) {
  let s = line.trim(); if (!s.startsWith('|')) return null;
  s = s.slice(1); if (s.endsWith('|')) s = s.slice(0, -1);
  const out = []; let cur = '';
  for (let i = 0; i < s.length; i++) { const ch = s[i]; if (ch === '\\' && i + 1 < s.length) { cur += ch + s[i + 1]; i++; continue; } if (ch === '|') { out.push(cur.trim()); cur = ''; continue; } cur += ch; }
  out.push(cur.trim());
  return out;
}

// 표 한 덩이(줄 배열) → 고친 줄 배열과 셈
function mapTable(lines, stat) {
  const rows = lines.map(splitRow);
  let start = 0; if (rows[0] && rows[0].every(c => /^%[\d.]+$/.test(c))) start = 1;
  const G = rows.slice(start); const R = G.length; if (!R) return lines;
  const C = Math.max(...G.map(r => r.length));
  const at = (i, j) => (G[i] && G[i][j] != null ? G[i][j] : '');
  // 칸의 본디 자리(합친 칸의 왼쪽 위)
  const origin = (i, j) => { let a = i, b = j, n = 0; while (n++ < 400) { const t = at(a, b); if (t === '<' && b > 0) { b--; continue; } if (t === '^' && a > 0) { a--; continue; } break; } return [a, b]; };
  const rowSpan = (i, j) => { let n = 1; while (i + n < R && at(i + n, j) === '^') n++; return n; };
  const isHeadRow = (i) => { let lab = 0, emp = 0; for (let j = 0; j < C; j++) { const t = at(i, j); if (t === '<' || t === '^') continue; if (isBold(t)) lab++; else if (!t) emp++; else return false; } return lab >= 2 && emp === 0; };
  // [2026-12-17] 값 칸 없이 줄 끝까지 합쳐진 이름표 — 원본 PDF에서 이름표와 쓰는 자리가 한 칸으로 옮겨진 것(예: 「② 생년월일 | <」·「③ 주소(전화번호: ) | < | <」).
  //  사람·자산 칸 이름이면 이름표는 첫 칸만 쓰고 나머지를 값 칸으로 연다(머리 줄·제목 줄은 그대로).
  const opened = {};
  const VALUE_LABEL = /^(성명|생년월일|주민등록번호|외국인등록번호|주소|거소|전화번호|휴대전화|사업자등록번호|고유번호|법인등록번호|상호|법인명|대표자|소재지|사업장 ?소재지|본점 ?소재지|면적|취득일|양도일|증여일|상속개시일|사망일|관계|직업|전자우편)/;
  for (let i = 0; i < R; i++) {
    if (isHeadRow(i)) continue;
    for (let j = 1; j < C; j++) {
      const t = at(i, j); if (!isBold(t)) continue;
      let e = j + 1; while (e < C && at(i, e) === '<') e++;
      if (e !== C || e === j + 1) continue; // 줄 끝까지 「<」로 이어진 이름표만
      if (!VALUE_LABEL.test(cleanName(t).replace(/\([^)]*\)/g, '').trim())) continue;
      G[i][j + 1] = ''; opened[i + ',' + (j + 1)] = 1; stat.opened = (stat.opened || 0) + 1;
    }
  }
  const used = {};
  // 이미 붙은 칸 이름은 다시 쓰지 않게(다시 돌려도 같은 이름이 둘 생기지 않음)
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const m = /^⚠\[확인필요: (.+)\]$/.exec(at(i, j)); if (m) { const b = m[1].replace(/ \(\d+\)$/, ''); used[b] = (used[b] || 0) + 1; } }
  const out = G.map(r => r.slice());
  for (let i = 0; i < R; i++) {
    // 줄 전체가 비면(띄움 줄) 건너뜀
    let any = false; for (let j = 0; j < C; j++) { const t = at(i, j); if (t && t !== '<' && t !== '^') { any = true; break; } }
    if (!any) continue;
    for (let j = 0; j < C; j++) {
      if (at(i, j) !== '') continue;
      stat.cells++;
      // 왼쪽 이름표
      let left = '', group = '';
      for (let k = j - 1; k >= 0; k--) {
        const [a, b] = origin(i, k); const t = at(a, b);
        if (!t) continue; // 빈 칸이 이어지면 더 왼쪽
        if (isBold(t)) { left = t; k = b; break; }
        break; // 인쇄 글 칸에서 멈춤
      }
      // 무리 이름 — 줄 맨 왼쪽 칸이 세로로 합친 이름 칸이고 왼쪽 이름표와 다르면
      { const [a, b] = origin(i, 0); const t = at(a, b); if (isBold(t) && t !== left && (rowSpan(a, b) > 1 || a < i)) group = t; }
      // 위쪽 머리 줄
      let up = '', headRow = -1;
      for (let k = i - 1; k >= 0; k--) { if (!isHeadRow(k)) continue; const [a, b] = origin(k, j); const t = at(a, b); if (isBold(t)) { up = t; headRow = k; } break; }
      let name = '';
      const L = cleanName(left), U = cleanName(up), Gn = cleanName(group);
      if (opened[i + ',' + j] && L) name = (Gn ? Gn + ' ' : '') + L; // 새로 연 값 칸은 제 이름표로만(위 머리 줄과 섞지 않음)
      else if (L && U && headRow >= 0 && headRow < i) name = L + ' ' + U;
      else if (L) name = (Gn ? Gn + ' ' : '') + L;
      else if (U) {
        // 목록 표 — 머리 줄 아래 몇 번째 줄인가
        let n = 0; for (let k = headRow + 1; k <= i; k++) if (at(k, j) === '') n++;
        let rowsBelow = 0; for (let k = headRow + 1; k < R; k++) if (at(k, j) === '') rowsBelow++;
        name = (Gn ? Gn + ' ' : '') + U + (rowsBelow > 1 ? ' (줄 ' + n + ')' : '');
      }
      name = name.replace(/\s+/g, ' ').trim();
      if (!name || name.length < 2) { stat.unnamed++; continue; }
      // 관청이 적는 칸(접수번호·처리기간 등)은 빈칸 그대로 — 채움 대상이 아님(SformFill.js 갈래 「관청」과 같은 잣대)
      if (/^(접수번호|접수일자?|처리기간|처리결과|결재|담당자?|확인자|확인란|수수료|처리부서|접수자|접수처|접수인|처리일자?)/.test(name.replace(/\s+/g, ''))) { stat.office = (stat.office || 0) + 1; continue; }
      if (used[name]) { // 같은 이름이 또 나오면 차례를 붙인다(다른 칸에 같은 값이 들어가지 않게)
        used[name]++; if (!/\(줄 \d+\)$/.test(name)) name += ' (' + used[name] + ')';
      } else used[name] = 1;
      out[i][j] = NEED(name); stat.named++;
    }
  }
  const res = lines.slice(0, start);
  out.forEach(r => res.push('| ' + r.join(' | ') + ' |'));
  return res;
}

// 이름 칸 안에 값 자리 — 「주소 (전화번호: )」 같은 것
function inlineSlots(line, stat) {
  return line.replace(/\((\s*)(전화번호|휴대전화|휴대전화번호|전자우편 ?주소|팩스번호)(\s*[:：]\s*)\)/g, function (m, a, k, c) { stat.inline++; return '(' + k + ': ' + NEED('전화번호' === k || /휴대/.test(k) ? '전화번호' : k) + ')'; });
}

export function fieldmap(md) {
  const stat = { cells: 0, named: 0, unnamed: 0, inline: 0 };
  // 이미 붙인 양식도 다시 돌려도 된다 — 새로 연 값 칸·빈 칸만 이름을 붙이고, 붙은 이름은 그대로 둔다
  const lines = md.split('\n'); const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\|/.test(lines[i])) {
      const blk = []; while (i < lines.length && /^\s*\|/.test(lines[i])) { blk.push(inlineSlots(lines[i], stat)); i++; } i--;
      mapTable(blk, stat).forEach(l => out.push(l));
    } else out.push(lines[i]);
  }
  return { md: out.join('\n'), stat };
}

// 직접 돌리면: 법정서식 양식 전체에 붙인다(이미 붙인 것은 건너뜀)
import { fileURLToPath } from 'node:url';
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const fs = await import('node:fs'); const path = await import('node:path');
  const here = path.dirname(fileURLToPath(import.meta.url));
  const cat = JSON.parse(fs.readFileSync(path.join(here, 'catalog.json'), 'utf8'));
  const dir = path.join(here, '..', '..', 'gs-backend', 'templates', '보고서');
  const dry = process.argv.includes('--dry');
  const tot = { files: 0, cells: 0, named: 0, unnamed: 0, inline: 0, opened: 0, changed: 0 }; const names = {};
  for (const c of cat) {
    const f = path.join(dir, c.label + '.md'); if (!fs.existsSync(f)) continue;
    const src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    const { md, stat } = fieldmap(src);
    tot.files++; ['cells', 'named', 'unnamed', 'inline', 'opened'].forEach(k => tot[k] += stat[k] || 0);
    (md.match(/⚠\[확인필요: ([^\]]+)\]/g) || []).forEach(m => { const n = m.slice(8, -1).replace(/ \(\d+\)$/, '').replace(/ \(줄 \d+\)$/, ''); names[n] = (names[n] || 0) + 1; });
    if (md !== src) { tot.changed++; if (!dry) fs.writeFileSync(f, md); }
  }
  console.log(JSON.stringify(tot));
  if (process.argv.includes('--names')) console.log(Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 120).map(x => x[1] + ' ' + x[0]).join('\n'));
}
