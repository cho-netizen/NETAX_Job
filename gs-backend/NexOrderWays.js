// ═══════════════════════════════════════════════════════════════
// 업무지시 — 넥스가 아닌 구성원의 길 넷 [2026.12.29]
//   app  = 클로드 앱(클외저·클외중·클외고) — 드라이브 목록에 적어 두면 이 PC의 「NX 클로드 손」이 바로 가져가 읽고 고치고, 못 끝낸 것은 밤 작업이 한다. 결과 파일을 남긴다
//   free = 무료 제미니(젬내무)        — 그 자리에서 답까지 받아 마친다
//   flow = 자동 흐름(젬웤)          — 시트에 물음을 넣고 1분 점검이 답을 맞춘다
//   hand = 제미나이 앱(젬외고)        — 붙여 넣을 글을 마련해 두고 대표가 답을 올리신다
// 고객을 알아볼 말이 있으면 free·flow·hand로는 아무것도 보내지 않고 넥스에게 돌려준다(toNex).
// 장부(NexOrders.js)의 상태는 여섯 그대로 — 어느 길인지는 「일감」 이름 앞머리로만 안다.
// ═══════════════════════════════════════════════════════════════
var OR_APP_FILE_ = '_업무지시_클로드앱.json', OR_APP_DONE_ = '_업무지시_클로드앱_결과.json';
var OR_OUT_DIR_ = '업무지시 결과';
var OR_WAY_MIN_ = 60000;
var OR_TO_NEX_ = '고객을 알아볼 말이 있어 넥스가 합니다';
var OR_SAFE_WHY_ = ''; // [2026.12.30] 방금 검사에 걸린 자리 — 장부 기록에 까닭을 남긴다
function or_toNex_(why) { return { toNex: true, why: OR_TO_NEX_ + (why ? '(' + String(why).replace(/^보내지 않음 — /, '').slice(0, 80) + ')' : '') }; }

function or_viaOf_(ai) {
  ai = String(ai || '');
  return /클외|클앱|클[저중고]/.test(ai) ? 'app' : /젬내|젬AP/i.test(ai) ? 'free' : /젬웤/.test(ai) ? 'flow' : /젬외|젬앱/.test(ai) ? 'hand' : 'nex';
}
// [2026-12-30 나-1] 넥스가 맡는 팀의 AI — 업무분장표 표시 셋: 클내저 = Haiku 5.5 · 클내중 = Sonnet 5.6 · 클내고 = Opus 5.6(2027-01-01 세무사님 「클외, 클내로 구분할까」 — 내 = 넥스 안에서 부르는 API, 외 = 넥스 밖의 앱. 옛 표시 클AP·클앱·클저·클중·클고·젬AP·젬앱도 그대로 알아본다). 그 밖([GAS]만·모르는 표시·둘 이상)은 '' = 모델을 적지 않음(기본 모델)
function or_markOf_(ai) {
  var l = String(ai || '').split('+').map(function (x) { return x.trim(); }).filter(function (x) { return /^클(AP|내)/i.test(x); });
  var m = l.length === 1 && /^클(?:AP|내)\s*([저중고]?)$/i.exec(l[0]);
  return !m ? '' : m[1] === '저' ? 'low' : m[1] === '고' ? 'high' : 'mid';
}
// 이 팀 일감에 적을 모델. low를 적지 않은 팀은 클내저로 적혀 있어도 Sonnet으로 하고 까닭을 장부 기록에 남긴다
function or_aiFor_(team, ai) {
  var k = or_markOf_(ai), t = or_teamTools_(team);
  if (k === 'low' && !(t && t.low)) return { model: DEFAULT_MODEL, note: '클내저로 적혔으나 클내중으로 함 — ' + (t ? '세액·금액·주민번호를 다루는 팀' : '도구 표에 없는 팀') };
  return { model: k === 'low' ? CASEPROC_AI_LIGHT_MODEL_ : k === 'high' ? HIGH_MODEL : k === 'mid' ? DEFAULT_MODEL : '', note: '' };
}
// 팀마다 일감을 시작할 때 꺼내 줄 도구(확정안 3절 표 + 팀 매뉴얼에 적힌 도구). 늘 싣는 도구(Code.js NX_TOOL_LATER_에 없는 것)는 적지 않는다. 표에 없는 팀은 사건만 보고 정한다(가-4)
//  t = 꺼낼 도구 · own = 사건 세목·업무유형의 도구와 주 계산기까지 싣는 팀 · calc = 사건이 없을 때의 주 계산기 · low = 클내저를 받을 수 있는 팀
//  low는 세액을 계산하지 않고 금액·주민번호를 읽지 않는 팀에만. 계산기를 실으면 10만 토큰을 넘어 Haiku 값이 5배가 되고, 예전에 Haiku가 금액을 잘못 읽었다. 풀려면 견준 뒤 세무사님 결정으로 이 표에 low를 적는다
var OR_LAND_ = 'judge_tax_relief lookup_adjusted_area lookup_official_price lookup_real_estate_price lookup_building_register lookup_land_info';
var OR_TEAM_TOOLS_ = {
  secretary: { low: 1, t: 'lookup_calendar_events lookup_google_tasks add_google_task search_emails' },
  budget: { low: 1, t: '' }, // 세무사님 결정(2026-12-31) — 견주기 없이 예외. 숫자는 job_lookup(usage)의 「예산」·「서비스」로 GAS가 셈해 준다
  chief: { low: 1, t: 'list_clients lookup_calendar_events lookup_google_tasks add_google_task search_emails' }, // [2026-12-31] 접수와 전달만 — 세액 계산기는 싣지 않는다
  coord: { t: 'judge_tax_relief list_clients' }, // 서류와 결과는 GAS가 챙겨 준다
  judge: { t: '' },
  innov: { t: '' },
  client: { low: 1, t: 'list_clients add_consult_log list_consult_logs lookup_calendar_events' },
  cases: { low: 1, t: 'create_work_case add_work_subtask update_work_subtask_status add_log_entry list_clients lookup_calendar_events lookup_google_tasks' },
  contract: { t: 'office_form poa_form list_clients list_consult_logs verify_business_registration lookup_business_status hometax' },
  hold: { own: 1, t: OR_LAND_ + ' biz_jong_calc calculate_property_tax calculate_acquisition_tax' },
  transfer: { own: 1, calc: ['transfer'], t: OR_LAND_ },
  inherit: { own: 1, calc: ['inheritance', 'gift'], t: OR_LAND_ + ' bank_merge calculate_burdened_gift_transfer' },
  stock: { t: 'lookup_business_status calculate_unlisted_stock_value calculate_goodwill_value calculate_adjusted_share_count' },
  advice: { own: 1, t: OR_LAND_ + ' gemini_ask calculate_tax_plan_compare calculate_burdened_gift_transfer' },
  appeal: { own: 1, t: OR_LAND_ + ' bank_merge office_form poa_form gemini_ask' },
  review: { t: 'gemini_ask judge_tax_relief' },
  book: { t: 'wehago hometax wetax office_form biz_vat_calc biz_inc_calc biz_corp_calc biz_adj_calc verify_business_registration lookup_business_status' },
  pay: { t: 'wehago hometax biz_wht_calc biz_ye_calc biz_ins_calc biz_pay_collect' },
  docs: { t: 'doc_organize search_emails' },
  facts: { t: 'list_consult_logs lookup_adjusted_area lookup_building_register lookup_land_info search_address_kakao verify_business_registration lookup_business_status' },
  bank: { t: 'bank_merge bank_note' },
  value: { t: 'lookup_official_price lookup_real_estate_price lookup_building_register lookup_land_info hometax get_building_price_index_tables calculate_building_standard_price calculate_land_value calculate_house_value calculate_listed_stock_value calculate_rental_conversion_value calculate_mortgaged_or_leased_property_value check_fair_market_value_recognition' },
  law: { low: 1, t: 'gemini_ask office_form' },
  calc: { own: 1, t: 'yangdo_korea calculate_proportional_allocation calculate_acquisition_allocation calculate_filing_penalty_reduction calculate_installment_split_payment_limit calculate_installment_payment_schedule' },
  report: { t: '' },
  filing: { t: 'yangdo_korea hometax wetax office_form doc_organize' },
  pr: { low: 1, t: 'list_consult_logs tax_gap_case' },
  content: { low: 1, t: '' },
  store: { low: 1, t: '' },
  partner: { low: 1, t: 'office_form add_consult_log add_work_subtask update_work_subtask_status' }
};
function or_teamTools_(team) {
  team = og_idOf_(team);
  return Object.prototype.hasOwnProperty.call(OR_TEAM_TOOLS_, team) ? OR_TEAM_TOOLS_[team] : null;
}
// 이 지시가 갈 길 — 「제미나이 자문」(GemList.js)에서 통째로 맡기게 켜 두신 일만 제미나이로 가고, 나머지는 담당이 한다. 사건이 딸린 지시는 제미나이로 가지 않는다
function or_viaFor_(o, teams) {
  var t = (teams || []).filter(function (x) { return x.name === o.team; })[0];
  var via = (t && (t.via || or_viaOf_(t.ai))) || 'nex';
  via = gm_via_(o, via);
  return o.caseId && /^(free|flow|hand)$/.test(via) ? 'nex' : via;
}
function or_jobWay_(job) { job = String(job || ''); var m = /^(app|free|flow|hand|sub)_/.exec(job); return m ? m[1] : job ? 'nex' : ''; }
// 팀과 말씀의 짧은 표식 — 하는 중에 지시를 고치셨는지 본다
function or_mark_(o) {
  var s = String(o.team || '') + '\n' + String(o.text || ''), h = 5381;
  for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function or_wayJob_(way, o) { return way + '_' + String(o.id).replace(/\D/g, '') + '_' + Date.now().toString(36) + '_' + or_mark_(o); }
function or_sameMark_(o) { return String(o.job || '').split('_').pop() === or_mark_(o); }
// 시작한 때 — 일감 이름(또는 자동 흐름 물음 번호) 속 시각
function or_wayStart_(job) {
  var p = String(job || '').split('_'), q = /^[QR](\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)\d\d$/.exec(p[1] || '');
  if (q) return Date.parse('20' + q[1] + '-' + q[2] + '-' + q[3] + 'T' + q[4] + ':' + q[5] + ':' + q[6] + '+09:00');
  return parseInt(p[2], 36) || 0;
}

// 매뉴얼 + 말씀 — 고객 글이 섞이지 않게 사건·기한·파일 주소는 싣지 않는다
function or_ask_(o, manual, max, how) {
  var tail = '\n\n' + (how || '') + '[지시]\n' + String(o.text || '').slice(0, 2000) + '\n\n[내놓을 것]\n' + (/^파일/.test(o.out) ? '파일에 그대로 담을 글' : '답');
  if (o.result) tail += '\n\n[지난번에 낸 것]\n' + String(o.result).slice(0, 1200);
  var m = String(manual || '').trim(), head = m ? '[' + o.team + ' 매뉴얼]\n' : '', cut = '\n(뒤 줄임)', room = Math.max(0, (max || 6000) - head.length - tail.length);
  if (m.length > room) m = m.slice(0, Math.max(0, room - cut.length)) + cut;
  return (head + m + tail).trim().slice(0, max || 6000);
}

// 바깥으로 나갈 글 — 말씀과 지난 결과에 하나라도 걸리면 '' (넥스가 한다). 매뉴얼은 고객 글이 아니라 「지워진」 같은 헛걸림만 [가림]으로 바꾸고, 합친 글은 보내기 전에 한 번 더 검사된다
function or_askSafe_(o, manual, max) {
  var g = aiFreeGate_(String(o.text || '') + '\n' + String(o.result || ''), { mode: 'issue' }); OR_SAFE_WHY_ = '';
  if (!g.ok) { OR_SAFE_WHY_ = '말씀: ' + (g.why || ''); return ''; }
  var m = freeGateMask_(String(manual || ''), { mode: 'issue' });
  if (m.blocked) { OR_SAFE_WHY_ = '매뉴얼을 가려도 남음'; return ''; }
  return or_ask_(o, m.text, max, gm_howAsk_(o));
}

function or_wayStuck_(o, why) {
  why = aiNoKey_(why || '시작하지 못했습니다').slice(0, 300);
  var r = or_set_(o.id, o.job, function (x) { if (x.status !== '하는 중') return false; x.status = '막힘'; x.why = why; or_log_(x, '막힘 — ' + why.slice(0, 120)); });
  or_wayAfter_(r);
  return { ok: false, why: why };
}
function or_wayAfter_(r) {
  or_kick_();
  if (r && r.error) console.error('업무지시 장부에 결과를 못 적음: ' + r.error); // 1분 점검이 다시 본다
  if (r && r.success) or_after_(r.row);
}
// 하는 중에 지시를 고치셨으면 하던 것을 버리고 처음부터
function or_wayReset_(x) { x.status = '받음'; x.job = ''; x.result = ''; x.files = ''; or_log_(x, '지시를 고치셔서 다시'); }

// 이미 「하는 중」으로 바뀐 줄을 시작한다(잠금 밖에서 부를 것)
function or_runWay_(way, o, manual) {
  try {
    if (o.caseId && way !== 'app') return { toNex: true, why: OR_TO_NEX_ };
    if (way === 'app') { or_appWrite_(); return { ok: true }; }
    if (way === 'free') return or_runFree_(o, manual);
    if (way === 'flow') return or_runFlow_(o, manual);
    if (way === 'hand') return or_runHand_(o, manual);
    return or_wayStuck_(o, '모르는 길입니다 — ' + way);
  } catch (e) { return or_wayStuck_(o, String((e && e.message) || e)); }
}
function or_runFree_(o, manual) {
  var ask = or_askSafe_(o, manual, 6000); if (!ask) return or_toNex_(OR_SAFE_WHY_);
  var r = geminiAsk_free_('team', { question: ask });
  if (r.ok) {
    var f = or_finish_(o.id, o.job, { result: r.답 + '\n\n[알림] ' + (r.누가 || '무료 제미니') + '의 답입니다. 금액·날짜는 바꿔 보냈으니 답 속 숫자와 조문은 원문으로 확인하세요.' + gm_howChk_(o) });
    return f.ok ? { ok: true } : f;
  }
  if (r.보냄 === false) return or_toNex_('보내기 직전: ' + String(r.why || r.error || '').replace(/^보내지 않음 — /, ''));
  return or_wayStuck_(o, r.why || r.error);
}
function or_runFlow_(o, manual) {
  // 오늘 날짜를 맨 앞에(없으면 지난해 명절 날짜를 적는다) · 소식과 자료 모으기엔 팀 매뉴얼을 빼고 지시만(매뉴얼이 지시보다 길어 그 차례대로 일반 보고서를 써 왔다 — 2027-01-01 지시-0053)
  var rs = gm_isResearch_(o), day = '오늘은 ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy년 M월 d일') + '이다. 날짜와 「최근」은 오늘을 기준으로 하고, 모르는 날짜는 지어내지 말고 비워 둔다(아래에 흔한 경우로 정하라고 되어 있어도 날짜는 정하지 않는다).\n\n';
  var ask = or_askSafe_(o, rs ? '' : manual, 6000 - day.length), cache = CacheService.getScriptCache(); if (ask) ask = day + ask;
  if (!ask) return or_toNex_(OR_SAFE_WHY_);
  if (cache.get('or_flow_wait')) return { wait: true };
  var r = geminiAsk_flow_(rs ? 'research' : 'general', { question: ask, nowait: true });
  if (r.ok && r.번호) {
    var s = or_set_(o.id, o.job, function (x) { if (x.status !== '하는 중') return false; x.job = 'flow_' + r.번호 + '_' + String(x.job).split('_').pop(); or_log_(x, '자동 흐름에 물음 ' + r.번호); });
    return s && s.success ? { ok: true } : { ok: false, why: (s && s.error) || '그사이 지시가 바뀌었습니다' }; // 못 적었으면 번호 없는 채로 남아 10분 뒤 막힘
  }
  if (r.보냄 === false && r.걸린것) return or_toNex_(r.why);
  if (r.보냄 === false) { cache.put('or_flow_wait', '1', 180); return { wait: true }; }
  return or_wayStuck_(o, r.why || r.error);
}
function or_runHand_(o, manual) {
  var text = or_askSafe_(o, manual, 12000);
  if (!text || !aiFreeGate_(text, { mode: 'issue' }).ok) return { toNex: true, why: OR_TO_NEX_ };
  var s = or_set_(o.id, o.job, function (x) { if (x.status !== '하는 중') return false; x.result = text; or_log_(x, '제미나이 앱에 붙여 넣을 글 마련'); });
  if (s && s.success) { gd_order_(s.row); return { ok: true }; }
  return s && s.error ? or_wayStuck_(o, s.error) : { ok: false, why: '그사이 지시가 바뀌었습니다' };
}

// 1분 점검 — 넥스가 아닌 「하는 중」 줄 하나를 본다(잠금 밖)
function or_tickWay_(o, now) {
  now = now || Date.now();
  var way = or_jobWay_(o.job); if (!way || way === 'nex' || o.status !== '하는 중') return;
  if (!or_sameMark_(o)) {
    or_set_(o.id, o.job, function (x) { if (x.status !== '하는 중' || or_sameMark_(x)) return false; or_wayReset_(x); });
    if (way === 'app') or_appWrite_(); else if (way === 'sub') or_dropKids_(o.id);
    or_kick_(); return;
  }
  if (way === 'sub') return or_join_(o.id);
  var age = now - (or_wayStart_(o.job) || or_ms_(o.upd) || now);
  if (way === 'hand') return gd_handTick_(o, age);
  if (way === 'app') return or_tickApp_(o, age);
  var q = way === 'flow' && /^flow_([QR]\d{14})_/.exec(o.job);
  if (!q) { if (age > 10 * OR_WAY_MIN_) or_wayStuck_(o, '시작하다 끊겼습니다 — 다시 시키시면 처음부터 합니다'); return; }
  if (age > 10 * OR_WAY_MIN_ && age <= 60 * OR_WAY_MIN_ && !or_wayTurn_(o.job, 300)) return;
  var r = geminiAsk_result_(q[1]);
  if (r.ok && r.답) { or_finish_(o.id, o.job, { result: r.답 + (r.알림 ? '\n\n[알림] ' + r.알림 : '') + gm_howChk_(o) }); return; }
  if (r.ok === false) { or_wayStuck_(o, r.why || '답이 섞여 쓸 수 없습니다'); return; }
  if (age > 60 * OR_WAY_MIN_) or_wayStuck_(o, '자동 흐름의 답이 한 시간 넘게 오지 않습니다');
}
// 오래 걸리는 일은 1분마다 드라이브를 열지 않는다
function or_wayTurn_(job, sec) {
  var c = CacheService.getScriptCache(), k = 'or_way_' + job;
  if (c.get(k)) return false;
  c.put(k, '1', sec); return true;
}
function or_tickApp_(o, age) {
  var late = age > 4 * 86400000;
  if (!late && !or_wayTurn_(o.job, 600)) return;
  var d = sv_readJson_(OR_APP_DONE_), rows = (d && !d.bad && d.j && d.j.rows) || [];
  var hit = rows.filter(function (x) { return x && x.id === o.id && x.job === o.job; }).pop();
  if (hit) { or_finish_(o.id, o.job, { result: hit.result, files: hit.files, why: hit.blocked }); return; }
  if (late) { or_wayStuck_(o, '클로드 앱이 나흘 넘게 가져가지 않았습니다(이 PC가 꺼졌거나 사용 한도)'); or_appWrite_(); }
}

// 클로드 앱이 할 지시 목록 — 통째로 다시 쓴다(끝난 줄은 저절로 빠진다)
function or_appWrite_() {
  var b = or_book_(false), ai = {}; if (!b) return 0;
  var rows = or_read_(b.sh), mine = rows.filter(function (o) { return o.status === '하는 중' && or_jobWay_(o.job) === 'app'; });
  if (mine.length) or_teams_().forEach(function (t) { ai[t.name] = t.ai || ''; });
  sv_writeJson_(OR_APP_FILE_, { at: or_now_(), rows: mine.map(function (o) {
    return { id: o.id, job: o.job, team: o.team, ai: ai[o.team] || '', text: caseProcAiMask_(o.text + or_factsFor_(o, rows)), out: o.out, due: o.due, pri: o.pri, manual: OR_MANUAL_ + o.team + '.md', prev: caseProcAiMask_(String(o.result || '').slice(0, 4000)) };
  }) });
  return mine.length;
}

function or_saveResult_(o, text) {
  var root = getChiefManagerFolder_(), it = root.getFoldersByName(OR_OUT_DIR_), dir = it.hasNext() ? it.next() : root.createFolder(OR_OUT_DIR_);
  return dir.createFile(o.id + '_' + String(o.team).replace(/[\\\/:*?"<>|\s]+/g, '') + '.md', text, 'text/markdown');
}
// 결과를 받아 마친다 — 파일 만들기와 실재 확인은 잠금 밖에서, 장부에는 번호와 일감이 그대로일 때만 적는다
function or_finish_(id, job, d) {
  d = d || {};
  var b = or_book_(false), o = b && or_find_(or_read_(b.sh), id), made = null;
  if (!o || o.job !== job || o.status !== '하는 중') return { ok: false, why: '그사이 지시가 바뀌었습니다' };
  var text = String(d.result || ''), files = Array.isArray(d.files) ? d.files.join('\n') : String(d.files || ''), why = String(d.why || '').slice(0, 1000);
  if (or_sameMark_(o)) {
    if (!why && /^파일/.test(o.out) && !or_fileIds_(files).length && text.replace(/\s/g, '').length >= 5) {
      try { made = or_saveResult_(o, text); files = (files ? files + '\n' : '') + made.getUrl(); } catch (e) { why = '결과 파일을 저장하지 못했습니다 — ' + String((e && e.message) || e).slice(0, 200); }
    }
    if (!why) { var c = {}; for (var k in o) c[k] = o[k]; c.result = text; c.files = files; why = or_check_(c); }
  }
  var r = or_set_(o.id, job, function (x) {
    if (x.status !== '하는 중') return false;
    if (!or_sameMark_(x)) { or_wayReset_(x); return; }
    x.result = text.slice(0, 20000); x.files = files; x.why = why; x.status = why ? '막힘' : '확인 기다림';
    or_log_(x, x.status + (why ? ' — ' + why.slice(0, 120) : ''));
  });
  if (made && !(r && r.success && r.row.files)) try { made.setTrashed(true); } catch (e) {} // 장부에 못 올린 방금 만든 파일만 거둔다
  or_wayAfter_(r);
  if (or_jobWay_(job) === 'app') try { or_appWrite_(); } catch (e) { console.error('클로드 앱 목록 ' + e); }
  if (!r || !r.success) return { ok: false, why: (r && r.error) || '그사이 지시가 바뀌었습니다' };
  return r.row.status === '확인 기다림' ? { ok: true, row: r.row } : { ok: false, why: r.row.why || '지시를 고치셔서 다시', row: r.row };
}
// 대표가 제미나이 앱의 답을 올리심
function or_paste_(id, text) {
  text = String(text || '').trim(); if (text.length < 5) return { success: false, message: '붙여 넣은 답이 없습니다.' };
  var b = or_book_(false), o = b && or_find_(or_read_(b.sh), id);
  if (!o || o.status !== '하는 중' || or_jobWay_(o.job) !== 'hand') return { success: false, message: '답을 기다리는 제미나이 앱 지시가 아닙니다.' };
  var r = or_set_(o.id, o.job, function (x) { if (x.status !== '하는 중') return false; gd_handOver_(x, '직접 물으신 제미나이', text); }); // [2027-01-01] 제미나이는 자문역 — 담당이 가려 마무리한다(GemDesk.js)
  if (r && r.success) or_go_();
  return or_out2_(r, '그사이 지시가 바뀌었습니다.');
}
