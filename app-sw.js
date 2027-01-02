// [2027-01-02] job 화면(/app/)을 열 때 인터넷이 끊겨 있으면 「연결이 끊겼습니다」 안내만 보인다 — 그 밖의 요청은 손대지 않고, 화면을 보관하지도 않는다.
// 맨 위 폴더에 두는 까닭: 여기 있어야 /app/을 맡을 수 있다(등록은 gs-backend/manage/gasbridge.html).
importScripts('/m/offline.js');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', (e) => { if (e.request.mode === 'navigate' && e.request.method === 'GET') e.respondWith(nxOffline_(e.request)); });
