// Chạy không cần mạng. Mã app: lấy bản mới trước, mất mạng thì dùng bản đã lưu.
// Dữ liệu kinh (data/) gần như không đổi: lấy từ máy trước. Khi tạo lại dữ liệu, tăng số của DATA.
const SHELL = 'nikaya-app-v3';
const DATA = 'nikaya-data-v2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/engine.js', 'js/topics.js', 'js/glossary.js', 'js/ai.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const BOOKS = ['index', 'dn', 'mn', 'sn', 'an', 'kn'].map((x) => `data/${x}.json`);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await (await caches.open(SHELL)).addAll(FILES);
    const data = await caches.open(DATA);
    for (const f of BOOKS) if (!(await data.match(f))) await data.add(f);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // chỉ dọn kho của app này, không đụng tới app Đọc Sách ở cùng địa chỉ
    for (const k of await caches.keys()) if (k.startsWith('nikaya-') && k !== SHELL && k !== DATA) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  const keep = async (name, res) => {
    if (res.ok && res.type === 'basic' && !res.redirected) await (await caches.open(name)).put(e.request, res.clone());
    return res;
  };
  if (url.pathname.includes('/data/')) {
    e.respondWith((async () => (await (await caches.open(DATA)).match(e.request, { ignoreSearch: true })) || keep(DATA, await fetch(e.request)))());
    return;
  }
  e.respondWith((async () => {
    try { return await keep(SHELL, await fetch(e.request, { cache: 'no-cache' })); } catch {
      const c = await caches.open(SHELL);
      return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('index.html'))) || Response.error();
    }
  })());
});
