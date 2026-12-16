const CACHE_NAME = 'duobang-v4'; // v4：index.html 拆分后补充 css/js 预缓存，确保首次离线也能完整渲染

// 这里列出第一次打开网站时需要缓存的核心文件
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './logo.png',
  // 拆分后的本地样式与脚本（保证首次在线访问后断网仍可完整打开）
  './css/style.css',
  './js/render-mode.js',
  './js/main.js',
  './js/racing.js',
  './js/athletics.js',
  './js/sw-register.js',
  './js/learning-engine.js',
  './js/learning-chassis.js',
  './js/circuit.js',
  './js/learning-uk-plug.js',
  './js/power-lab.js',
  './js/auth.js',
  './js/mobile-swipe.js',
  './js/onboarding.js',
  './js/lang-lab.js',
  './js/car-repair.js',
  './js/kpp-quiz.js',
  './js/ui-refactor.js',
  './js/settings.js',
  './js/track.js',
  './js/arena.js',
  './js/building-overlay.js',
  './js/recycle-admin.js',
  // 外部依赖：
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js'
];

// 安装时：把文件存入缓存（逐个缓存，单个 CDN 失败不会导致整个安装失败、导致新版本永远激活不了）
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        ASSETS_TO_CACHE.map((url) => cache.add(url).catch(() => {}))
      );
    })
  );
  self.skipWaiting(); // 强制让新的 Service Worker 立即生效
});

// 拦截请求：网络优先（Network First）。先用网络，拿到新内容就顺手更新缓存；断网/失败时才回退到缓存。
// 注意：不再优先读缓存，否则 index.html 会永远定格在旧版本（PWA 永远不更新的根因）。
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return; // 只处理 GET
  const url = new URL(e.request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return; // 跳过非 http(s) 协议
  if (e.request.headers.get('range')) return; // Range 分段请求（PDF/音视频）不进缓存，避免缓存到残缺内容

  e.respondWith(
    fetch(e.request)
      .then((response) => {
        // 只缓存成功响应和跨域不透明响应；clone 一份用于写缓存，原响应继续返回给页面
        if (response && (response.ok || response.type === 'opaque')) {
          const cacheCopy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(e.request, cacheCopy))
            .catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(e.request)) // 网络失败 → 回退缓存
  );
});

// 清理旧缓存
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache); // 把旧的 v1 缓存删掉
          }
        })
      );
    })
  );
  self.clients.claim();
});