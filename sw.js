/* APGiaming office — service worker (v2).
   كل حاجة من نفس الموقع: network-first مع fallback للكاش، عشان أي تعديل يوصل فورًا.
   vendor + icons: cache-first (ملفات كبيرة مش بتتغير).
   أي حاجة برّه الموقع (Apps Script): network only. */
var CACHE = "apg-office-enc-v1";
var SHELL = [
  "./", "./index.html", "./styles.css", "./app.js", "./unlock.js", "./data.enc.json",
  "./manifest.json", "./logo.png", "./office3d.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png",
  "./vendor/three.module.js", "./vendor/addons/controls/OrbitControls.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function cacheFirst(req) {
  return caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (r) {
      if (r && r.ok) {
        var cp = r.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); });
      }
      return r;
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return; /* network only */

  /* vendor + icons: cache-first */
  if (/\/vendor\//.test(url.pathname) || /\/icons\//.test(url.pathname)) {
    e.respondWith(cacheFirst(req));
    return;
  }

  /* الباقي: network-first */
  e.respondWith(
    fetch(req, { cache: "no-store" }).then(function (r) {
      if (r && r.ok) {
        var cp = r.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); });
      }
      return r;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || caches.match("./index.html");
      });
    })
  );
});
