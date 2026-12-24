// 자동 생성 — 고치지 말 것. 원본: gs-backend/manage/publicpc.html (tools/build-app.js)
(function(){
  // 보안 접속이 아니면 바로 넘긴다(http://job.netax.kr)
  if (location.protocol === 'http:' && /(^|\.)netax\.kr$/.test(location.hostname)){ location.replace('https:' + location.href.slice(5)); return; }
  var realS = null, realL = null, realI = null, realC = null;
  try { realS = window.sessionStorage; } catch (e) {}
  try { realL = window.localStorage; } catch (e) {}
  try { realI = window.indexedDB; } catch (e) {}
  try { realC = window.caches; } catch (e) {}
  function flag(k, v){ try { if (v === undefined) return realS.getItem(k); if (v === null) realS.removeItem(k); else realS.setItem(k, v); } catch (e) {} return null; }

  // 「이 PC만 로그아웃」 — 다른 코드가 저장소를 열기 전에 지운다. 화면 모양 설정(고객 내용 없음)만 남긴다.
  var KEEP = /^(nx_dark_mode|nx_font_zoom|nx_device_override|nx_menu_more|nx_menu_pin|nx_side_pin|nxSplitRatio|nxWaitSound)$/;
  function wipeDb(name){
    try {
      var r = realI.open(name);
      r.onupgradeneeded = function(){ try { r.transaction.abort(); } catch (e) {} }; // 없던 저장소면 만들지 않는다
      r.onerror = function(ev){ try { ev.preventDefault(); } catch (e) {} };
      r.onsuccess = function(){
        var d = r.result, names = Array.prototype.slice.call(d.objectStoreNames);
        try { if (names.length){ var tx = d.transaction(names, 'readwrite'); names.forEach(function(n){ tx.objectStore(n).clear(); }); tx.oncomplete = function(){ d.close(); }; } else d.close(); } catch (e) { try { d.close(); } catch (e2) {} }
      };
    } catch (e) {}
  }
  if (flag('nxWipe') === '1'){
    var pub = flag('nxPublicPc');
    try { Object.keys(realL).forEach(function(k){ if (!KEEP.test(k)) realL.removeItem(k); }); } catch (e) {}
    try { realS.clear(); } catch (e) {}
    if (pub === '1') flag('nxPublicPc', '1');
    if (realI){
      var known = ['nxLists', 'nxReportWriterDB', 'nxConsult']; known.forEach(wipeDb);
      try { if (realI.databases) realI.databases().then(function(a){ (a || []).forEach(function(x){ if (x.name && known.indexOf(x.name) < 0) wipeDb(x.name); }); }).catch(function(){}); } catch (e) {}
    }
    try { if (realC) realC.keys().then(function(a){ a.forEach(function(k){ realC.delete(k); }); }).catch(function(){}); } catch (e) {}
  }

  function memStore(){
    var m = new Map();
    var api = {
      getItem: function(k){ k = String(k); return m.has(k) ? m.get(k) : null; },
      setItem: function(k, v){ m.set(String(k), String(v)); },
      removeItem: function(k){ m.delete(String(k)); },
      clear: function(){ m.clear(); },
      key: function(i){ return Array.from(m.keys())[i] || null; }
    };
    Object.defineProperty(api, 'length', { get: function(){ return m.size; } });
    // Object.keys(localStorage)처럼 쓰는 곳도 진짜와 같게
    return new Proxy(api, { ownKeys: function(){ return Array.from(m.keys()).concat(['length']).filter(function(k, i, a){ return a.indexOf(k) === i; }); },
      getOwnPropertyDescriptor: function(t, k){ return m.has(k) ? { value: m.get(k), writable: true, enumerable: true, configurable: true } : Reflect.getOwnPropertyDescriptor(t, k); } });
  }
  // 넥스가 쓰는 만큼만 흉내 낸 메모리 IndexedDB(넥스 저장소 이름만 — 그 밖 이름은 「못 엶」으로 답해 부품이 스스로 메모리를 쓰게 한다)
  function memIdb(){
    var dbs = {};
    function later(f){ setTimeout(f, 0); }
    function copy(v){ try { return structuredClone(v); } catch (e) { return v; } }
    function dbOf(name){
      var stores = (dbs[name] = dbs[name] || { made: false, s: {} }).s;
      return {
        objectStoreNames: { contains: function(n){ return !!stores[n]; } },
        createObjectStore: function(n, o){ stores[n] = { m: new Map(), kp: o && o.keyPath, seq: 0 }; },
        close: function(){},
        transaction: function(){
          var tx = {}, q = [];
          function req(f){ var r = { result: undefined }; r.result = f(); q.push(r); return r; }
          tx.objectStore = function(n){
            var st = stores[n]; if (!st) throw new Error('없는 저장소: ' + n);
            function put(v, k){ return req(function(){ var key = k !== undefined ? k : st.kp ? v[st.kp] : ++st.seq; st.m.set(key, copy(v)); return key; }); }
            return { get: function(k){ return req(function(){ return copy(st.m.get(k)); }); }, getAll: function(){ return req(function(){ return Array.from(st.m.values()).map(copy); }); },
              getAllKeys: function(){ return req(function(){ return Array.from(st.m.keys()); }); }, put: put, add: put,
              delete: function(k){ return req(function(){ st.m.delete(k); }); }, clear: function(){ return req(function(){ st.m.clear(); }); } };
          };
          later(function(){ q.forEach(function(r){ if (r.onsuccess) r.onsuccess({ target: r }); }); if (tx.oncomplete) tx.oncomplete({ target: tx }); });
          return tx;
        }
      };
    }
    return {
      open: function(name){
        var r = {};
        later(function(){
          if (!/^nx/.test(name)){ r.error = new Error('공용 PC에서는 저장하지 않습니다'); if (r.onerror) r.onerror({ target: r, preventDefault: function(){} }); return; }
          var first = !(dbs[name] && dbs[name].made); r.result = dbOf(name); dbs[name].made = true;
          if (first && r.onupgradeneeded) r.onupgradeneeded({ target: r });
          if (r.onsuccess) r.onsuccess({ target: r });
        });
        return r;
      },
      deleteDatabase: function(name){ var r = {}; delete dbs[name]; later(function(){ if (r.onsuccess) r.onsuccess({ target: r }); }); return r; },
      databases: function(){ return Promise.resolve([]); }
    };
  }

  var on = flag('nxPublicPc') === '1', ok = true;
  if (on){
    var L = memStore(), S = memStore(), I = memIdb();
    try {
      Object.defineProperty(window, 'localStorage', { configurable: true, get: function(){ return L; } });
      Object.defineProperty(window, 'sessionStorage', { configurable: true, get: function(){ return S; } });
      Object.defineProperty(window, 'indexedDB', { configurable: true, get: function(){ return I; } });
    } catch (e) {}
    ok = window.localStorage === L && window.sessionStorage === S && window.indexedDB === I;
    // 못 보낸 저장은 이 창 메모리에만 있다 — 남은 채 닫거나 새로 고치면 한 번 묻는다
    window.addEventListener('beforeunload', function(e){
      var n = 0; try { n = JSON.parse(L.getItem('nxOutbox') || '[]').length; } catch (x) {}
      if (n && !window.nxPubLeaving_){ e.preventDefault(); e.returnValue = ''; }
    });
  }
  window.nxPub_ = {
    on: on, ok: ok,
    set: function(v){ flag('nxPublicPc', v ? '1' : null); return (flag('nxPublicPc') === '1') === !!v; },
    wipe: function(){ window.nxPubLeaving_ = 1; flag('nxWipe', '1'); location.reload(); }
  };
})();
