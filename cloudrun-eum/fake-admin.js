// 시험 전용 가짜 firebase-admin(test.js가 FAKE_FS=1로 server.js를 띄울 때만) — 이미지(Dockerfile)에는 들어가지 않는다
'use strict';
const store = {};
function docRef(path) {
  return {
    get: async function () { const d = store[path]; return { exists: !!d, data: function () { return d ? JSON.parse(JSON.stringify(d)) : undefined; } }; },
    set: async function (v) { store[path] = JSON.parse(JSON.stringify(v)); if (process.env.FAKE_LOG) console.log('FAKESET ' + path + ' ' + JSON.stringify(v)); },
    collection: function (n) { return col(path + '/' + n); },
    _p: path
  };
}
function col(path) {
  return {
    doc: function (id) { return docRef(path + '/' + id); },
    count: function () { return { get: async function () { return { data: function () { return { count: 0 }; } }; } }; }
  };
}
module.exports = {
  initializeApp: function () {},
  firestore: function () { return { runTransaction: async function (fn) { return fn({ get: function (r) { return r.get(); }, set: function (r, v) { r.set(v); } }); }, collection: col, batch: function () { const del = []; return { delete: function (ref) { if (ref && ref._p) del.push(ref._p); }, commit: async function () { del.forEach(function (p) { delete store[p]; if (process.env.FAKE_LOG) console.log('FAKEDEL ' + p); }); } }; } }; },
  auth: function () { return { createCustomToken: async function (uid) { return 'FAKE-CT-' + uid; } }; },
  _store: store
};
