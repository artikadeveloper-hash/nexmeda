const CACHE_NAME = "nexmeda-v18";
const FILES_TO_CACHE = [
    "./",
    "./index.html",
    "./style.css?v=20261211-clinic-management",
    "./script.js?v=20261211-clinic-management-v2",
    "./supabase-config.js?v=20261207-supabase",
    "./manifest.json",
    "./assets/logo-nexmeda.png",
    "./assets/icon.svg"
];
const STATIC_ASSET_PATHS = new Set(
    FILES_TO_CACHE.map(function (file) {
        return new URL(file, self.location.href).pathname;
    })
);

self.addEventListener("install", function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(FILES_TO_CACHE);
        })
    );
    self.skipWaiting();
});

self.addEventListener("activate", function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys
                    .filter(function (key) { return key !== CACHE_NAME; })
                    .map(function (key) { return caches.delete(key); })
            );
        })
    );
    self.clients.claim();
});

self.addEventListener("fetch", function (event) {
    const requestUrl = new URL(event.request.url);
    if (
        event.request.method !== "GET" ||
        requestUrl.origin !== self.location.origin ||
        !STATIC_ASSET_PATHS.has(requestUrl.pathname)
    ) {
        return;
    }

    event.respondWith(
        caches.match(event.request).then(function (cachedResponse) {
            return cachedResponse || fetch(event.request).then(function (networkResponse) {
                if (networkResponse && networkResponse.status === 200) {
                    const copy = networkResponse.clone();
                    caches.open(CACHE_NAME).then(function (cache) {
                        cache.put(event.request, copy);
                    });
                }
                return networkResponse;
            });
        })
    );
});
