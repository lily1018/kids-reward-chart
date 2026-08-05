/* 오프라인 캐시 — 앱 파일만 캐시한다. 아이들 기록은 IndexedDB에 있으므로 영향 없음. */
const VERSION = 'v10';
const CACHE = 'reward-chart-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg',
               './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 앱 파일(HTML/JS)은 network-first — 새 버전을 올리면 바로 반영된다.
   오프라인이면 캐시로 떨어진다. 아이콘 등 나머지는 cache-first. */
const isAppFile = url =>
  url.pathname.endsWith('/') || /\.(html|js|webmanifest)$/.test(url.pathname);

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (req.mode === 'navigate' || isAppFile(url)) {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }))
  );
});
