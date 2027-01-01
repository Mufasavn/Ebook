// Service worker: app chạy được khi không có mạng.
// - Thư viện (vendor/) và icon: lấy từ bộ nhớ đệm trước (ít khi đổi).
// - Mã nguồn app: lấy bản mới trên mạng trước, mất mạng thì dùng bản đã lưu → app tự cập nhật.
const CACHE = 'docsach-v16';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/db.js', 'js/util.js', 'js/importer.js', 'js/pdfreflow.js',
  'js/reader.js', 'js/library.js', 'js/search.js', 'js/habit.js', 'js/settings.js', 'js/stats.js', 'js/icons.js',
  'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'vendor/jszip.min.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('docsach-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Chỉ phục vụ/lưu các file nằm trong thư mục của app (scope), bỏ qua tham số ?…
  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;
  // App Kinh Nikaya nằm trong thư mục con, có bộ nhớ đệm riêng
  if (url.pathname.startsWith(scope.pathname + 'nikaya/')) return;
  // Chỉ lưu bản trả về hợp lệ, cùng nguồn (không lưu trang lỗi / chuyển hướng)
  const store = (res) => {
    if (res.ok && res.type === 'basic' && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  };

  const cacheFirst = url.pathname.includes('/vendor/') || url.pathname.includes('/icons/');
  if (cacheFirst) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then(store)));
    return;
  }

  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(store).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      // Chỉ trả trang chính cho yêu cầu mở trang, không đưa HTML thay cho file JS/CSS
      if (req.mode === 'navigate') return caches.match('index.html');
      return Response.error();
    }))
  );
});
