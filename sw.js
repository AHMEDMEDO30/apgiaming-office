"use strict";
self.addEventListener("install", event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith("apg-office-"))await caches.delete(k);
 await self.clients.claim();
})()));
