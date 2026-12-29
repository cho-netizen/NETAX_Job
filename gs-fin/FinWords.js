/**
 * FinWords.js — 금융 낱말 규칙표 (2026-12-25, 금융거래분석 다시 짜기 계획서 4절)
 *
 * 은행·지점·가게 이름과 쓰임 낱말을 코드가 아니라 표에 적어 두고, 세무사님과 넥스가 그 자리에서 고친다.
 *  - 규칙 하나: {id, 종류:'낱말', 갈래:'기관'|'성격', 글자, 성격, 방향:'나감'|'들어옴'|'', 누가, 때}
 *  - 이 사건만 쓰는 낱말은 그 사건의 고침 목록에, 모든 사건에 쓰는 낱말은 업무관리자 폴더의 표 파일에 둔다.
 *  - 모든 사건 규칙을 먼저 입히고 그 위에 이 사건 고침을 입힌다(이 사건 것이 이김).
 * 위쪽은 화면과 서버가 같이 쓰는 셈, 아래쪽(finWords…)은 서버만 쓰는 파일 읽기·쓰기다.
 */
function finWordBad_(w) {
  w = w || {};
  if (finRvNorm_(w.글자).length < 2) return '낱말을 두 글자 넘게 적어 주세요.';
  if (w.갈래 === '기관') return '';
  if (w.갈래 !== '성격') return '낱말이 은행·지점·가게 이름인지, 돈의 쓰임인지 골라 주세요.';
  if (FIN_RV_NATURES_.indexOf(String(w.성격 || '')) === -1) return '돈의 쓰임을 목록에서 골라 주세요.';
  if (w.방향 && w.방향 !== '나감' && w.방향 !== '들어옴') return '나간 돈인지 들어온 돈인지 골라 주세요.';
  return '';
}

function finWordSay_(w) {
  if (w.갈래 === '기관') return '「' + w.글자 + '」' + finFixJosa_(w.글자, '은', '는') + ' 은행·지점·가게 이름(사람 아님)';
  return '「' + w.글자 + '」이 적힌 ' + (w.방향 === '나감' ? '나간 돈은 ' : w.방향 === '들어옴' ? '들어온 돈은 ' : '돈은 ') + w.성격;
}

/** 줄 하나에 걸리는 낱말 규칙의 쓰임 — 나중에 적은 것이 이긴다 */
function finWordNature_(r, U) {
  var ws = U && U._fx && U._fx.words;
  if (!ws || !ws.length) return '';
  var t = finRvNorm_(r.txt);
  for (var i = ws.length - 1; i >= 0; i--) {
    var w = ws[i];
    if (w.방향 === '나감' && !(r.out > 0)) continue;
    if (w.방향 === '들어옴' && !(r.in > 0)) continue;
    if (t.indexOf(finRvNorm_(w.글자)) !== -1) return w.성격;
  }
  return '';
}

// ───────── 서버만 — 모든 사건에 쓰는 표 ─────────
var FIN_WORDS_FILE_ = '_금융_낱말규칙표.json';

/** 업무관리자 폴더 — 못 찾으면 빈 표로 넘기지 않고 멈춘다(빈 표로 덮어쓰지 않게). */
function finWordsHome_() {
  var f = getBusinessManagerFolder_();
  if (!f) throw new Error('업무관리자 폴더를 찾지 못해 낱말표를 열 수 없습니다. 잠시 뒤 다시 해 주세요.');
  return f;
}
function finWordsFile_() {
  var it = finWordsHome_().getFilesByName(FIN_WORDS_FILE_);
  return it.hasNext() ? it.next() : null;
}

/** 표가 깨졌으면 빈 표로 여기지 않고 멈춘다(빈 표로 덮어쓰면 적으신 낱말이 사라진다) */
function finWordsLoad_() {
  var f = finWordsFile_();
  if (!f) return { words: [], n: 0 };
  var o;
  try { o = JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { o = null; }
  if (!o || !Array.isArray(o.words)) throw new Error('금융 낱말 규칙표(' + FIN_WORDS_FILE_ + ')를 읽지 못했습니다. 표를 덮어쓰지 않고 멈췄습니다.');
  return o;
}

function finWordsSave_(o) {
  var s = JSON.stringify(o, null, 1), f = finWordsFile_();
  if (f) f.setContent(s); else finWordsHome_().createFile(FIN_WORDS_FILE_, s, 'application/json');
}

function finWordsGet_() {
  return { ok: true, words: finWordsLoad_().words.map(function (w) { return finWordRow_(w); }) };
}

function finWordRow_(w) {
  var o = {};
  Object.keys(w).forEach(function (k) { o[k] = w[k]; });
  o.풀이 = finWordSay_(w);
  return o;
}

/** 모든 사건에 쓰는 낱말 더하기. preview면 지금 사건에서 바뀔 줄만 돌려주고 적지 않는다. */
function finWordsAdd_(b) {
  var src = b.word || {}, w = { 종류: '낱말', 갈래: String(src.갈래 || ''), 글자: String(src.글자 || '').trim(), 성격: String(src.성격 || ''), 방향: String(src.방향 || ''), 누가: b.who === '넥스' ? '넥스' : '세무사님' };
  if (w.갈래 === '기관') { w.성격 = ''; w.방향 = ''; }
  var bad = finWordBad_(w);
  if (bad) return { ok: false, error: bad };
  var df = null;
  if (b.caseId) {
    var x = finLgFolder_(b), P = finLgRead_(x.folder, FIN_LG_NOW_);
    if (P && P.R) {
      var J = finFixLoad_(x.folder), base = finWordsLoad_().words;
      P.words = base;
      var before = finFixRun_(P, J.fix);
      P.words = base.concat([w]);
      df = finFixDiff_(before, finFixRun_(P, J.fix), [w]);
    }
  }
  if (b.preview) return { ok: true, preview: true, 풀이: finWordSay_(w), 바뀜: df };
  return finLgLock_(function () {
    var o = finWordsLoad_();
    var same = o.words.filter(function (q) { return q.갈래 === w.갈래 && finRvNorm_(q.글자) === finRvNorm_(w.글자) && (q.방향 || '') === w.방향; })[0];
    if (same && same.성격 === w.성격) return { ok: false, error: '이미 표에 있는 낱말입니다 — ' + finWordSay_(same) };
    if (same) o.words = o.words.filter(function (q) { return q !== same; });
    o.n = (o.n || 0) + 1;
    w.id = 'W' + o.n;
    w.때 = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    if (same) w.앞 = same;
    o.words.push(w);
    finWordsSave_(o);
    return { ok: true, word: finWordRow_(w), 바뀜: df, words: o.words.map(finWordRow_) };
  });
}

/** 되돌리기 — 앞 규칙을 바꾼 것이면 앞 규칙을 되살린다 */
function finWordsUndo_(b) {
  return finLgLock_(function () {
    var o = finWordsLoad_(), w = o.words.filter(function (q) { return q.id === b.id; })[0];
    if (!w) return { ok: false, error: '그 낱말을 표에서 찾지 못했습니다.' };
    o.words = o.words.filter(function (q) { return q !== w; });
    if (w.앞) o.words.push(w.앞);
    finWordsSave_(o);
    return { ok: true, words: o.words.map(finWordRow_) };
  });
}
