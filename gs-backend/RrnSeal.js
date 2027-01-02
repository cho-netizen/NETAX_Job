// RrnSeal.js — [2027-01-02 성능정비 09] 고객 주민등록번호 잠그기(새 방식). 세무사님 「1,2번외에 나머지는 지금 조치하자」
//  값마다 새 무작위 번호로 다른 무늬를 만들어 덮고(HMAC-SHA256 이어 붙이기), 끝에 변조 확인표를 단다. 모양: v2.<무작위 번호>.<잠근 값>.<확인표>
//  열쇠는 스크립트 속성 CLIENT_RRN_KEY2 — 서버가 스스로 만들고 밖으로 내보내지 않는다. 이 속성을 지우면 저장된 주민번호를 다시 읽을 수 없다.
//  열쇠 만들기와 옛 값 바꾸기는 뒷일 rrn_reseal(BgQueue.js) 한 곳에서만 — 배포 직후 점검과 밤 점검이 부른다. 토큰 0원.

var RRN_KEY_PROP_ = 'CLIENT_RRN_KEY2', RRN_STATE_PROP_ = 'RRN_RESEAL', RRN_AGENT_PROP_ = 'TAX_AGENT_RRN_ENC';

function rrnKey_() { return PropertiesService.getScriptProperties().getProperty(RRN_KEY_PROP_) || ''; }
function rrnIsNew_(v) { return /^v2\./.test(String(v || '')); }
function rrnPad_(bytes, nonce, key) {
  var out = [], block = null;
  for (var i = 0; i < bytes.length; i++) {
    if (i % 32 === 0) block = Utilities.computeHmacSha256Signature(nonce + ':' + (i / 32), 'enc|' + key);
    var r = (bytes[i] & 0xFF) ^ (block[i % 32] & 0xFF); out.push(r > 127 ? r - 256 : r);
  }
  return out;
}
function rrnTag_(nonce, body, key) { return Utilities.base64Encode(Utilities.computeHmacSha256Signature(nonce + '.' + body, 'mac|' + key)); }
function rrnSeal_(plain, key) {
  if (!key) throw new Error('주민번호 열쇠가 없습니다');
  var nonce = Utilities.getUuid().replace(/-/g, ''), body = Utilities.base64Encode(rrnPad_(Utilities.newBlob(String(plain)).getBytes(), nonce, key));
  return 'v2.' + nonce + '.' + body + '.' + rrnTag_(nonce, body, key);
}
// 못 풀면 빈 값(옛 방식과 같음) — 고쳐진 값도 빈 값
function rrnOpen_(v, key) {
  var p = String(v || '').split('.'); if (!key || p.length !== 4 || p[0] !== 'v2' || rrnTag_(p[1], p[2], key) !== p[3]) return '';
  try { return Utilities.newBlob(rrnPad_(Utilities.base64Decode(p[2]), p[1], key)).getDataAsString(); } catch (e) { return ''; }
}
// 옛 값 하나를 새 값으로. 풀어 보고 다시 잠근 뒤, 새 값이 같은 글로 풀리는 것까지 본다. 못 읽는 값은 '' — 부르는 쪽이 손대지 않는다
function rrnRenew_(old, key) {
  var plain = client_decryptRRN_(old); if (!plain || !/^[\d\s-]+$/.test(plain)) return '';
  var v = rrnSeal_(plain, key); return rrnOpen_(v, key) === plain ? v : '';
}

// 옛 방식으로 잠긴 값을 모두 바꾼다. 여러 번 돌아도 같다. 기록에는 건수만(값·이름 없음)
function rrnReseal_() {
  var P = PropertiesService.getScriptProperties(), lock = LockService.getScriptLock(), out = { at: lrNow_(), 새로: 0, 이미: 0, 못읽음: 0 };
  if (!lock.tryLock(20000)) throw new Error('다른 저장이 진행 중이라 주민번호 잠금을 바꾸지 못함');
  try {
    var sh = client_getSheets_().clients, d = sh.getDataRange().getValues(), c = client_colMap_(d[0], CLIENT_HEADERS), at = c.주민등록번호암호화, agent = P.getProperty(RRN_AGENT_PROP_) || '';
    var vals = d.slice(1).map(function (r) { return String(r[at] || '').trim(); }), key = rrnKey_();
    if (!key) {
      if (rrnIsNew_(agent) || vals.some(rrnIsNew_)) throw new Error('주민번호 열쇠(' + RRN_KEY_PROP_ + ')가 사라졌습니다 — 새로 만들지 않고 멈춤');
      P.setProperty(RRN_KEY_PROP_, Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()); key = rrnKey_();
    }
    vals.forEach(function (v, i) {
      if (!v) return;
      if (rrnIsNew_(v)) { if (rrnOpen_(v, key)) out.이미++; else out.못읽음++; return; }
      var nv = rrnRenew_(v, key); if (!nv) { out.못읽음++; return; }
      var now = sh.getRange(i + 2, 1, 1, d[0].length).getValues()[0]; // 그 사이 줄이 밀렸거나 고쳐졌으면 다음 밤에
      if (String(now[c.id]) !== String(d[i + 1][c.id]) || String(now[at] || '').trim() !== v) { out.밀림 = (out.밀림 || 0) + 1; return; }
      sh.getRange(i + 2, at + 1).setNumberFormat('@').setValue(nv); out.새로++;
    });
    if (agent && !rrnIsNew_(agent)) { var na = rrnRenew_(agent, key); if (na) { P.setProperty(RRN_AGENT_PROP_, na); out.대리인 = 1; } else out.못읽음++; }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  P.setProperty(RRN_STATE_PROP_, JSON.stringify(out));
  if (out.못읽음) awNoticeAdd_('보안', '저장된 주민등록번호 가운데 풀리지 않는 것이 ' + out.못읽음 + '건 있습니다. 그 값은 손대지 않았습니다.', '', 'rrn:bad');
  return out;
}
// 배포 직후 점검 한 줄 — 안 돌았거나 옛 방식이 남았으면 뒷일을 걸고 알린다
function rrnSeam_() {
  var s = null; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(RRN_STATE_PROP_) || 'null'); } catch (e) { s = null; }
  var k = rrnKey_(), t = k ? rrnSeal_('000000-0000000', k) : '';
  if (k && (rrnOpen_(t, k) !== '000000-0000000' || rrnOpen_(t.replace(/.$/, '!'), k) !== '')) return '주민번호 잠그기·풀기가 어긋남';
  if (!k || !s || s.밀림) { bgEnqueue_('rrn_reseal', {}, 'rrn_reseal', '주민번호 잠금 새 방식으로'); return '옛 잠금을 새 방식으로 바꾸는 중(몇 분 뒤 다시 점검)'; }
  return s.못읽음 ? '풀리지 않는 주민번호 ' + s.못읽음 + '건(새 방식 ' + (s.새로 + s.이미) + '건)' : '';
}
