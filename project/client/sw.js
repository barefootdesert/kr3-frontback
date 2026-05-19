const SHELL_CACHE = "vintage-sound-shell-v1";
const API_CACHE = "vintage-sound-api-v1";
const SHELL_ASSETS = [
  "/",
  "/index.html",
  "/styles.css",
  "/app.js",
  "/manifest.json",
  "/offline.html",
  "/icons/favicon.svg",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(cache => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => ![SHELL_CACHE, API_CACHE].includes(key))
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const requestUrl = new URL(event.request.url);

  if (event.request.method !== "GET") {
    return;
  }

  if (requestUrl.origin === self.location.origin && requestUrl.pathname === "/api/products") {
    event.respondWith(networkFirstApi(event.request));
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const clone = response.clone();
          caches.open(SHELL_CACHE).then(cache => cache.put("/index.html", clone));
          return response;
        })
        .catch(async () => {
          const cachedApp = await caches.match("/index.html");
          return cachedApp || caches.match("/offline.html");
        })
    );
    return;
  }

  if (requestUrl.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        return (
          cached ||
          fetch(event.request).then(response => {
            const clone = response.clone();
            caches.open(SHELL_CACHE).then(cache => cache.put(event.request, clone));
            return response;
          })
        );
      })
    );
  }
});

self.addEventListener("push", event => {
  const data = readPushData(event);
  const options = {
    body: data.body,
    icon: "/icons/icon-192.svg",
    badge: "/icons/icon-192.svg",
    data: {
      reminderId: data.reminderId || null,
      url: data.url || "/"
    },
    actions: data.reminderId
      ? [{ action: "snooze", title: "Отложить на 5 минут" }]
      : []
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "Vintage Sound", options)
  );
});

self.addEventListener("notificationclick", event => {
  const targetUrl = event.notification.data && event.notification.data.url ? event.notification.data.url : "/";
  const reminderId = event.notification.data && event.notification.data.reminderId;

  event.notification.close();

  if (event.action === "snooze" && reminderId) {
    event.waitUntil(
      fetch(`/api/snooze?reminderId=${encodeURIComponent(reminderId)}`, {
        method: "POST"
      }).then(() => focusOrOpen(targetUrl))
    );
    return;
  }

  event.waitUntil(focusOrOpen(targetUrl));
});

async function networkFirstApi(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(API_CACHE);
    cache.put(request, response.clone());
    return response;
  } catch (_error) {
    const cached = await caches.match(request);
    return cached || caches.match("/offline.html");
  }
}

function readPushData(event) {
  if (!event.data) {
    return { title: "Vintage Sound", body: "Новое событие в каталоге." };
  }

  try {
    return event.data.json();
  } catch (_error) {
    return { title: "Vintage Sound", body: event.data.text() };
  }
}

async function focusOrOpen(url) {
  const windowClients = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true
  });

  const existing = windowClients.find(client => client.url.includes(self.location.origin));

  if (existing) {
    await existing.focus();
    existing.navigate(url);
    return existing;
  }

  return self.clients.openWindow(url);
}

