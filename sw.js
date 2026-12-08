/**
 * 樂知學 - Service Worker (sw.js)
 * 確保 PWA Standalone 完整安裝資格，採用網路優先並提供優雅離線備援
 */

const CACHE_NAME = 'logic-learn-shell-v1';
const STATIC_ASSETS = [
    '/css/style.css',
    '/css/components/header.css',
    '/js/components.js',
    '/manifest.json',
    '/images/logo.svg'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(STATIC_ASSETS).catch(() => {});
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    // 略過 Supabase 與外部資源請求，確保雲端資料同步即時正確
    if (url.origin !== self.location.origin) return;

    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.status === 200) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(async () => {
                    const cached = await caches.match(req);
                    if (cached) return cached;
                    return new Response(
                        '<!DOCTYPE html><html lang="zh-Hant-TW"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>目前無網路連線｜樂知學</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f5f7fa;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans TC",sans-serif;color:#263238;padding:20px;text-align:center;}.box{background:linear-gradient(145deg,#ffffff 0%,#f0f7ff 100%);border:1px solid #dce7f0;border-radius:18px;padding:38px 28px;max-width:360px;box-shadow:0 6px 20px rgba(28,45,64,.08);}h1{font-size:20px;margin:0 0 8px;}p{font-size:14px;color:#60717d;margin:0 0 22px;line-height:1.6;}button{background:#0b76d1;color:#fff;border:none;border-radius:10px;padding:11px 24px;font-size:14px;font-weight:750;cursor:pointer;}</style></head><body><div class="box"><h1>目前無網路連線</h1><p>樂知學需要網際網路連線才能讀取雲端教材與同步學習進度，請確認連線狀態後再試一次。</p><button onclick="location.reload()">重新嘗試連線</button></div></body></html>',
                        { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
                    );
                })
        );
        return;
    }

    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && res.status === 200) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(req))
    );
});