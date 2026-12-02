const CACHE = "kayte-v1";

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) => cache.addAll(["/api/content", "/api/posts"]))
            .catch(() => undefined)
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
            )
            .then(() => self.clients.claim())
    );
});

function isBypassed(pathname) {
    return (
        pathname.startsWith("/api/visitor") ||
        pathname.startsWith("/api/contact") ||
        pathname.startsWith("/api/last-update")
    );
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    const network = fetch(request)
        .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
        })
        .catch(() => cached);
    return cached || network;
}

async function cacheFirst(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
}

async function networkFirst(request) {
    const cache = await caches.open(CACHE);
    try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
    } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        throw error;
    }
}

self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET") return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin || isBypassed(url.pathname)) return;

    if (
        url.pathname === "/api/content" ||
        url.pathname === "/api/posts" ||
        url.pathname.startsWith("/api/posts/") ||
        url.pathname.startsWith("/api/github-stars") ||
        url.pathname.startsWith("/api/status") ||
        url.pathname.startsWith("/api/88x31")
    ) {
        event.respondWith(staleWhileRevalidate(request));
        return;
    }

    if (url.pathname === "/api/discord") {
        event.respondWith(networkFirst(request));
        return;
    }

    if (/\.(?:png|gif|svg|css|js|webp|ico|woff2?|jpg|jpeg)$/.test(url.pathname)) {
        event.respondWith(cacheFirst(request));
        return;
    }

    if (request.mode === "navigate") {
        event.respondWith(networkFirst(request));
    }
});
