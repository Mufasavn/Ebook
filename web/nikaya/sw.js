// Mở app từ bản đã lưu trên máy nên mạng yếu hay mất mạng vẫn mở ngay.
// Hai mã dưới đây là dấu vân tay của mã app và dữ liệu, do tools/nikaya/stamp.py ghi;
// mã đổi → trình duyệt cài trọn bộ bản mới, lần mở sau dùng bản mới.
const SHELL = 'nikaya-app-85a9d6ddc8';
const DATA = 'nikaya-data-01b534d284';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/engine.js', 'js/topics.js', 'js/glossary.js', 'js/guide.js', 'js/answers.js', 'js/synonyms.js', 'js/ai.js', 'js/guard.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const BOOKS = ['index', 'dn', 'mn', 'sn', 'an', 'kn', 'vt'].map((x) => `data/${x}.json`);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    // 'reload': bỏ qua bộ nhớ đệm thường của trình duyệt, tránh lưu nhầm bản cũ
    const fresh = (f) => new Request(f, { cache: 'reload' });
    await (await caches.open(SHELL)).addAll(FILES.map(fresh));
    const data = await caches.open(DATA);
    for (const f of BOOKS) if (!(await data.match(f))) await data.add(fresh(f));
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
  e.respondWith((async () => {
    const c = await caches.open(url.pathname.includes('/data/') ? DATA : SHELL);
    const hit = (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('index.html')));
    return hit || fetch(e.request);
  })());
});
