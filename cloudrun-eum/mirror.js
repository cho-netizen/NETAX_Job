// ============================================================
// [2026-12-24] 빠른 자리(화면이 볼 목록 사본) — 세무사님 「땜빵만 하려말고 근본적인 개선책을 마련하라」 → 「권커푸배」
//  계획서 총괄관리자/_기록/속도_근본개선_계획서_20261224.html 1단계(사건·고객 목록 둘).
//  원본은 늘 구글 시트. 여기엔 목록에 보이는 가벼운 칸만 둔다(주민번호·계좌·서류 내용·사건개요는 받지도 않는다 — FIELDS 밖의 칸은 버림).
//   POST /mir    화면이 읽는다 — 세무사님 로그인 표를 관리 서버(fbok)로 확인한 화면에만. 판 번호(ver)가 같으면 본문 없이 same
//   POST /mirput GAS가 넣는다 — 구글 신분 토큰(직결 서비스와 같은 확인)·허락된 계정만
//  저장: mir/head(판 번호·심장박동·끔·모두 로그아웃한 때) + mir/cases·mir/clients(줄 묶음). 보안 규칙에 mir가 없어 화면은 저장소를 직접 못 읽는다.
// ============================================================
'use strict';
const crypto = require('crypto'), zlib = require('zlib');
const FIELDS = {
  cases: ['id', '고객ID', '고객명', '사건명', '세목', '업무유형', '담당자', '의뢰일', '기준일', '법정일', '완료전법정일', '납세자', '상태', '생성일', '수정일'],
  clients: ['id', '성명', '전화번호', '구분', '등록일', '수정일']
};
const LISTS = Object.keys(FIELDS);
const RRN = /\d{6}\s*-?\s*[1-8]\d{6}(?!\d)/; // 주민번호 모양이 든 값은 넣지 않는다
const SESSION_MS = 12 * 3600000, RECHECK_MS = Number(process.env.MIR_RECHECK_MS || 600000), HEAD_MS = Number(process.env.MIR_HEAD_MS || 2000);
const STALE_MS = 40 * 60000; // 심장박동이 이보다 오래 없으면 사본을 믿지 않는다(화면은 지금 길로)
const OPS_KEEP_MS = 15 * 60000;
const AUDIENCE = process.env.MIR_AUD || '638504746086-826uq73k9hj7ikingvmuub8o240ddfjt.apps.googleusercontent.com';
const EMAILS = String(process.env.MIR_EMAILS || '').split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);

module.exports = function (db, light, guardNow) {
  const col = function () { return db.collection('mir'); };
  let HEAD = { t: 0, v: null }, DATA = {}, TOK = new Map(), oauth = null;

  async function verifyGas(req) {
    const m = String(req.headers.authorization || '').match(/^Bearer (.+)$/); if (!m || !EMAILS.length) return false;
    if (process.env.FAKE_FS === '1') return m[1] === process.env.FAKE_IDTOKEN; // 시험(test.js)만
    if (!oauth) { const L = require('google-auth-library'); oauth = new L.OAuth2Client(); }
    try {
      const p = (await oauth.verifyIdToken({ idToken: m[1], audience: AUDIENCE })).getPayload();
      return !!p && /^(https:\/\/)?accounts\.google\.com$/.test(p.iss) && p.email_verified !== false && EMAILS.indexOf(String(p.email || '').toLowerCase()) !== -1;
    } catch (e) { return false; }
  }
  // 로그인 표 — 처음 한 번 관리 서버에 묻고 10분 기억. 10분이 지나면 지난 확인으로 답하면서 뒤에서 다시 묻는다. 「모두 로그아웃」 전에 받은 표는 곧바로 거절
  function askLight(h, s) { return light({ __eumAdm: { op: 'fbok', token: s } }).then(function (r) { const ok = !!(r && r.success === true); if (ok) { if (TOK.size > 200) TOK.clear(); TOK.set(h, Date.now()); } else TOK.delete(h); return ok; }); }
  async function verifyScreen(s, head) {
    if (typeof s !== 'string' || s.length < 20 || s.length > 200) return false;
    const exp = Number(s.split('.')[0]), now = Date.now();
    if (!exp || exp <= now || exp > now + SESSION_MS + 60000) return false;
    if (head && head.revokeAt && exp - SESSION_MS <= head.revokeAt) return false;
    const h = crypto.createHash('sha256').update(s).digest('hex'), at = TOK.get(h);
    if (at) { if (now - at > RECHECK_MS) { TOK.set(h, now); askLight(h, s).catch(function () { TOK.delete(h); }); } return true; }
    return askLight(h, s);
  }
  async function headNow(force) {
    if (!force && HEAD.v && Date.now() - HEAD.t < HEAD_MS) return HEAD.v;
    const d = await col().doc('head').get(); HEAD = { t: Date.now(), v: d.exists ? d.data() : {} };
    return HEAD.v;
  }
  const clean = function (list, r) {
    const o = {}; FIELDS[list].forEach(function (k) { const v = r[k]; o[k] = v == null ? '' : (typeof v === 'number' ? v : String(v).slice(0, 200)); if (k !== '고객ID' && RRN.test(String(o[k]))) o[k] = ''; /* 고객ID는 만든 때 숫자라 모양이 겹칠 수 있음 */ });
    o.id = String(r.id); return o;
  };
  const same = function (list, a, b) { return FIELDS[list].every(function (k) { return String(a[k]) === String(b[k]); }); };

  // 줄 넣기·전부 맞대기 — 한 번에 하나씩(트랜잭션). 전부 맞대기를 읽기 시작한 뒤에 들어온 줄은 덮지 않는다
  async function put(q) {
    const list = q.list, ref = col().doc(list), href = col().doc('head'), now = Date.now();
    const out = await db.runTransaction(async function (tx) {
      const hs = await tx.get(href), ds = await tx.get(ref), head = hs.exists ? hs.data() : {}, d = ds.exists ? ds.data() : {};
      const m = new Map(); JSON.parse(d.rows || '[]').forEach(function (r) { m.set(r.id, r); });
      let ops = JSON.parse(d.ops || '{}'); Object.keys(ops).forEach(function (k) { if (now - ops[k] > OPS_KEEP_MS) delete ops[k]; });
      const n = { chg: 0, add: 0, del: 0 }; let bump = !ds.exists, wrote = bump, res = m;
      if (q.op === 'full') {
        const readAt = Number(q.readAt) || now; res = new Map();
        q.rows.forEach(function (raw) {
          if (!raw || raw.id == null || raw.id === '') return;
          const r = clean(list, raw), o = m.get(r.id); r._h = String(raw._h || '').slice(0, 24);
          if (ops[r.id] > readAt) { if (o) res.set(r.id, o); return; }
          res.set(r.id, r);
          if (!o) { n.add++; bump = true; }
          else if (!same(list, o, r)) { n.chg++; bump = true; }
          else if (o._h !== r._h) { wrote = true; if (o._h && o._h[0] !== 'u') bump = true; } // 'u' = 저장 때 바로 넣은 줄(이미 판을 올렸음)
        });
        m.forEach(function (o, id) { if (res.has(id)) return; if (ops[id] > readAt) res.set(id, o); else { n.del++; bump = true; } });
      } else {
        (q.rows || []).forEach(function (raw) {
          if (!raw || raw.id == null || raw.id === '') return;
          const r = clean(list, raw), o = m.get(r.id); r._h = 'u' + now;
          m.set(r.id, r); ops[r.id] = now; bump = true; if (o) n.chg++; else n.add++;
        });
        (q.del || []).forEach(function (id) { id = String(id); ops[id] = now; if (m.delete(id)) n.del++; bump = true; });
      }
      const h0 = head[list] || {}, ver = bump ? Math.max((h0.ver || 0) + 1, now) : h0.ver;
      if (bump || wrote) {
        const s = JSON.stringify(Array.from(res.values())); if (Buffer.byteLength(s) > 950000) throw new Error('목록이 너무 큼 ' + s.length);
        tx.set(ref, { rows: s, ops: JSON.stringify(ops), ver: ver });
      }
      const nh = Object.assign({}, head, { beat: now }); nh[list] = { ver: ver, n: res.size, at: now, full: q.op === 'full' ? now : (h0.full || 0) };
      if (q.revokeAt) nh.revokeAt = Math.max(Number(q.revokeAt) || 0, head.revokeAt || 0);
      tx.set(href, nh);
      return { ok: true, ver: ver, n: res.size, diff: n };
    });
    HEAD.t = 0; return out;
  }
  async function gas(req, body) {
    if (!(await verifyGas(req))) return { code: 403, v: { ok: false, error: 'auth' } };
    if ((await guardNow()).off) return { code: 200, v: { ok: false, guard: 1 } };
    let q; try { q = JSON.parse(body); } catch (e) { return { code: 400, v: { ok: false } }; }
    if ((q.op === 'full' && Array.isArray(q.rows)) || q.op === 'rows') { if (LISTS.indexOf(q.list) === -1) return { code: 400, v: { ok: false } }; return { code: 200, v: await put(q) }; }
    if (q.op === 'beat') { // 심장박동·끄는 스위치·모두 로그아웃
      const h = await db.runTransaction(async function (tx) {
        const href = col().doc('head'), s = await tx.get(href), h0 = s.exists ? s.data() : {}, h1 = Object.assign({}, h0, { beat: Date.now() });
        if (typeof q.off === 'boolean') h1.off = q.off;
        if (q.revokeAt) h1.revokeAt = Math.max(Number(q.revokeAt) || 0, h0.revokeAt || 0);
        tx.set(href, h1); return h1;
      });
      HEAD.t = 0; return { code: 200, v: { ok: true, head: h } };
    }
    return { code: 400, v: { ok: false } };
  }
  async function screen(body) {
    let q; try { q = JSON.parse(body); } catch (e) { return { ok: false }; }
    if ((await guardNow()).off) return { ok: false, guard: 1 };
    const head = await headNow();
    if (!(await verifyScreen(q.s, head))) return { ok: false, auth: false };
    if (head.off || !head.beat || Date.now() - head.beat > STALE_MS) return { ok: false, stale: 1 };
    const out = { ok: true, lists: {} };
    for (const list of LISTS) {
      const h = head[list]; if (!h || !h.full) continue; // 한 번도 전부 맞대지 않은 목록은 주지 않는다
      if (q.v && Number(q.v[list]) === h.ver) { out.lists[list] = { ver: h.ver, same: 1 }; continue; }
      let c = DATA[list];
      if (!c || c.ver !== h.ver) { const s = await col().doc(list).get(), d = s.exists ? s.data() : null; if (!d) continue; c = DATA[list] = { ver: d.ver, rows: JSON.parse(d.rows || '[]').map(function (r) { const o = Object.assign({}, r); delete o._h; return o; }) }; }
      out.lists[list] = { ver: c.ver, rows: c.rows };
    }
    return out;
  }
  const reply = function (req, res, code, obj, headers) {
    const h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}); let b = Buffer.from(JSON.stringify(obj));
    if (b.length > 1500 && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) { b = zlib.gzipSync(b); h['Content-Encoding'] = 'gzip'; }
    res.writeHead(code, h); res.end(b);
  };
  // server.js가 부른다 — 맡은 주소면 true
  return function (req, res, origin, allowed) {
    if (req.method !== 'POST' || (req.url !== '/mir' && req.url !== '/mirput')) return false;
    const isPut = req.url === '/mirput', max = isPut ? 3000000 : 2000;
    if (isPut ? !!origin : !allowed) { reply(req, res, 403, { ok: false }); return true; } // 넣기는 화면(브라우저)에서 못 부른다
    const cors = isPut ? {} : { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }, parts = []; let size = 0;
    req.on('data', function (c) { size += c.length; if (size > max) req.destroy(); else parts.push(c); });
    req.on('end', function () {
      const body = Buffer.concat(parts).toString('utf8');
      (isPut ? gas(req, body) : screen(body).then(function (v) { return { code: 200, v: v }; }))
        .then(function (r) { reply(req, res, r.code, r.v, cors); })
        .catch(function (e) { console.error('빠른 자리 오류 ' + (e && e.message)); reply(req, res, 200, { ok: false, error: 'server' }, cors); });
    });
    return true;
  };
};
