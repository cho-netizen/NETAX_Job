// ============================================================
// [2026.12.24] 바로가기 — 늘 쓰시는 바깥 사이트를 넥스 한 곳에서 여는 목록
//  세무사님(12-24): "자 그러면 넥스로 옮기는 것으로 하고, 어떻게 정비할 것인지 검토하자" → "권커푸배"
//  목록은 드라이브 _AI대화기록/_바로가기.json 한 장(비공개). 저장소가 공개라 실제 주소는 코드에 적지 않는다.
//  지우는 길은 두지 않는다 — 안 쓰는 것은 「보관」으로 내리고 언제든 되살린다. 앞 판은 _이전판 폴더에 하루 한 장.
//  모양: { v, groups:[묶음], items:[{id,name,url,group,off?,was?}], today:[id], updatedAt }
// ============================================================
var SC_FILE_ = '_바로가기.json';
var SC_USE_FILE_ = '_바로가기쓰임.json';

function sc_(body) {
  var a = String((body && body.action) || '');
  if (a === 'sc_list') return sc_list();
  if (a === 'sc_save') return sc_save(body);
  if (a === 'sc_use') return sc_use(body);
  return { success: false, message: '바로가기에 없는 일입니다: ' + a };
}

function scFile_(name, create) {
  var folder = ai_convFolder_(), it = folder.getFilesByName(name);
  if (it.hasNext()) return it.next();
  return create ? folder.createFile(name, '{}', 'application/json') : null;
}
// 읽지 못하면 던진다 — 빈 목록으로 알고 덮어쓰는 일이 없게
function scRead_(file) {
  if (!file) return {};
  var t = file.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, '');
  if (!t.trim()) return {};
  try { return JSON.parse(t) || {}; } catch (e) { throw new Error('바로가기 목록 파일을 읽지 못했습니다 — 목록은 그대로 두었습니다. (' + e.message + ')'); }
}
function scShape_(d) {
  return {
    v: 1,
    groups: (Array.isArray(d.groups) ? d.groups : []).map(String).filter(Boolean),
    items: (Array.isArray(d.items) ? d.items : []).filter(function (x) { return x && x.id && x.name && scUrl_(x.url); }),
    today: (Array.isArray(d.today) ? d.today : []).map(String),
    updatedAt: String(d.updatedAt || '')
  };
}
// http(s) 주소만 — 「javascript:」 같은 것은 막는다. 앞머리를 안 적으시면 https로.
function scUrl_(u) {
  var s = String(u || '').trim();
  if (!s || /\s/.test(s)) return '';
  if (!/^[a-z][a-z0-9+.\-]*:/i.test(s) || /^[^\/]+\.[^\/:]+:\d+(\/|$)/.test(s)) s = 'https://' + s;
  return /^https?:\/\/[^\/?#]+\.[^\/?#]+/i.test(s) ? s.slice(0, 2000) : '';
}
function scNorm_(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }

function sc_list() {
  try {
    var d = scShape_(scRead_(scFile_(SC_FILE_, false))), use = {};
    try { use = scRead_(scFile_(SC_USE_FILE_, false)); } catch (e) { use = {}; }
    return { success: true, groups: d.groups, items: d.items, today: d.today, use: use, updatedAt: d.updatedAt };
  } catch (e) { return { success: false, message: e.message }; }
}

// 한 번에 한 가지씩 고친다 — 다른 기기에서 고친 것과 섞여도 서로 덮지 않는다.
//  op: add{name,url,group} · edit{id,name,url,group} · off{id} · on{id,group} · today{id,on} · move{id,dir} · group{name}
function sc_save(body) {
  var op = String((body && body.op) || ''), id = String((body && body.id) || '');
  var r = withLock_(10000, function () {
    try {
      var f = scFile_(SC_FILE_, true), raw = scRead_(f), d = scShape_(raw);
      var cur = d.items.filter(function (x) { return x.id === id; })[0];
      if (op !== 'add' && op !== 'group' && !cur) return { success: false, message: '그 바로가기를 찾지 못했습니다 — 화면을 새로 고쳐 주세요.' };
      if (op === 'add' || op === 'edit') {
        var name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 60), url = scUrl_(body.url), group = String(body.group || '').trim().slice(0, 30);
        if (!name) return { success: false, message: '이름을 적어 주세요.' };
        if (!url) return { success: false, message: '주소가 올바르지 않습니다 — 「https://…」 모양으로 적어 주세요.' };
        if (!group) return { success: false, message: '묶음을 골라 주세요.' };
        var same = d.items.filter(function (x) { return x.id !== id && scNorm_(x.name) === scNorm_(name); })[0];
        if (same) return { success: false, message: '「' + same.name + '」이(가) 이미 있습니다' + (same.off ? '(보관에 있음 — 「되살리기」를 누르세요).' : '.') };
        if (d.groups.indexOf(group) < 0) d.groups.push(group);
        if (op === 'add') { cur = { id: 's' + new Date().getTime().toString(36), name: name, url: url, group: group }; d.items.push(cur); }
        else { cur.name = name; cur.url = url; cur.group = group; }
      } else if (op === 'off') {
        cur.off = true; cur.was = cur.group || cur.was || ''; cur.group = '';
        d.today = d.today.filter(function (x) { return x !== id; });
      } else if (op === 'on') {
        var g = String(body.group || cur.was || '').trim();
        if (d.groups.indexOf(g) < 0) g = d.groups[0] || '바로가기';
        if (d.groups.indexOf(g) < 0) d.groups.push(g);
        cur.group = g; delete cur.off; delete cur.was;
      } else if (op === 'today') {
        if (cur.off) return { success: false, message: '보관에 있는 것은 먼저 되살려 주세요.' };
        d.today = d.today.filter(function (x) { return x !== id; });
        if (body.on) {
          if (d.today.length >= 12) return { success: false, message: '「오늘」에는 열두 개까지 올릴 수 있습니다 — 하나를 내린 뒤 올려 주세요.' };
          d.today.push(id);
        }
      } else if (op === 'move') {
        // 같은 묶음 안에서 앞(-1)·뒤(1) 한 칸
        var mates = d.items.filter(function (x) { return !x.off && x.group === cur.group; });
        var to = mates[mates.indexOf(cur) + (Number(body.dir) < 0 ? -1 : 1)];
        if (to) { var i = d.items.indexOf(cur), j = d.items.indexOf(to); d.items[i] = to; d.items[j] = cur; }
      } else if (op === 'group') {
        var gn = String(body.name || '').trim().slice(0, 30);
        if (!gn) return { success: false, message: '묶음 이름을 적어 주세요.' };
        if (d.groups.indexOf(gn) < 0) d.groups.push(gn);
      } else return { success: false, message: '모르는 고침입니다: ' + op };
      var now = Utilities.formatDate(new Date(), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ss.SSS");
      if (raw.updatedAt && String(raw.updatedAt).slice(0, 10) !== now.slice(0, 10)) {
        try { my_getOrCreateSubfolder_(ai_convFolder_(), '_이전판').createFile('_바로가기_' + String(raw.updatedAt).replace(/[^\d]/g, '') + '.json', JSON.stringify(raw), 'application/json'); } catch (e) { }
      }
      d.updatedAt = now;
      f.setContent(JSON.stringify(d));
      return { success: true, id: cur ? cur.id : '', groups: d.groups, items: d.items, today: d.today, updatedAt: now };
    } catch (e) { return { success: false, message: e.message }; }
  });
  return r && r.error ? { success: false, message: r.error } : r;
}

// 누른 횟수 — 화면이 하루치를 모아 한 번 보낸다. counts:{id:n}
function sc_use(body) {
  var c = (body && body.counts) || {};
  var r = withLock_(5000, function () {
    try {
      var f = scFile_(SC_USE_FILE_, true), u = scRead_(f), day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
      Object.keys(c).slice(0, 200).forEach(function (k) {
        var n = Math.min(500, Math.max(0, Math.floor(Number(c[k]) || 0)));
        if (!n || !/^s[a-z0-9]{1,20}$/.test(k)) return;
        var x = u[k] || (u[k] = { n: 0, last: '' }); x.n += n; x.last = day;
      });
      f.setContent(JSON.stringify(u));
      return { success: true };
    } catch (e) { return { success: false, message: e.message }; }
  });
  return r && r.error ? { success: false, message: r.error } : r;
}
