/* Yachting Master — service worker of the iPhone app. Keeps the app on the phone so it opens without internet,
   answers the window's requests from the phone's own storage (yerel.js), and installs new versions:
   a new version waits until the app is opened again (or "Update now" is tapped), then takes over. */
"use strict";
const SURUM = "3.2.0-83bffdaf26b4";
const DOSYALAR = ["index.html", "app.js", "hesap.js", "gecmis.js", "paket.js", "magaza.js", "fiyat.js", "anasayfa.js", "anasayfa-veri.js", "anasayfa-dil.js", "anasayfa.css", "tema.css", "tema.js", "rtl.css", "para-secim.js", "tekne.js", "i18n.js", "yasal.js", "google.js", "guncel-yonerge.js", "senk.js", "marka.js", "sw-denetim.js", "drive-izin.js", "drive-duzen.js", "rapor-fis.js", "ocr-ayikla.js", "ocr.js", "xlsx.js", "yerel.js", "rapor.html", "rapor.js", "konsolide.js", "manifest.webmanifest", "ikon.png", "ikon-180.png", "ikon-192.png", "ikon-512.png", "favicon.ico", "dil/fr.js", "dil/it.js", "dil/es.js", "dil/de.js", "dil/el.js", "dil/ru.js", "dil/ar.js", "yazi/inter-latin-ext-wght-normal.woff2", "yazi/inter-latin-wght-normal.woff2", "yazi/noto-serif-display-latin-ext-wght-normal.woff2", "yazi/noto-serif-display-latin-wght-normal.woff2"];
self.KJ_SURUM = "3.2.0";
importScripts("xlsx.js", "yerel.js");
const ONBELLEK = "kj-" + SURUM;
// The receipt reader's engine (ocr/): own cache, name NOT starting with "kj-" (or the clean-up below would delete it at every version).
// A new engine version = a new name here AND in ocr.js (ocr-model-2 ...); the activate step deletes the older "ocr-model-*" caches.
const OCR_ONBELLEK = "ocr-model-1";
const kapsam = () => new URL(self.registration.scope);

self.addEventListener("install", e => {
  // "?v=<version>": an older copy kept by a CDN/proxy cannot slip into the new cache (HTML and JS must be of the same version).
  // addAll is all-or-nothing, so a half-downloaded version is never installed. Lookups below use ignoreSearch.
  e.waitUntil(caches.open(ONBELLEK).then(c => c.addAll(DOSYALAR.map(f => new Request(f + "?v=" + encodeURIComponent(SURUM), { cache: "reload" })))));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if ((k.startsWith("kj-") && k !== ONBELLEK) || (k.startsWith("ocr-model-") && k !== OCR_ONBELLEK)) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("message", e => { if (e.data === "guncelle") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url), k = kapsam();
  if (url.origin !== k.origin || !url.pathname.startsWith(k.pathname)) return;   // Google and other sites: straight to the network
  const yol = url.pathname.slice(k.pathname.length);
  if (yol.startsWith("api/") || yol.startsWith("foto/") || yol === "rapor") { e.respondWith(self.KJ_YEREL.yanitla(e.request, yol, url)); return; }
  // H1: a POST/PUT/DELETE inside the app's address never goes to the real site (GitHub Pages answers 405): the phone's storage answers (404 if unknown)
  if (e.request.method !== "GET" && e.request.method !== "HEAD") { e.respondWith(self.KJ_YEREL.yanitla(e.request, yol, url)); return; }
  if (e.request.method !== "GET") return;
  // the receipt reader's engine and language data (ocr/): fetched on first use, kept in its own cache. The name must NOT start with
  // "kj-", or the clean-up above would delete it at every new version and the phone would download 9 MB again.
  if (yol.startsWith("ocr/")) {
    e.respondWith((async () => {
      const oc = await caches.open(OCR_ONBELLEK);
      const hit = await oc.match(e.request.url);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok && r.status === 200) { try { await oc.put(e.request.url, r.clone()); } catch (err) { /* storage full: it works, just not offline */ } }
      return r;
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(ONBELLEK);
    const r = await c.match(new URL(yol === "" ? "index.html" : yol, k).href, { ignoreSearch: true });
    if (r) return r;
    try { return await fetch(e.request); }
    catch (err) {
      if (e.request.mode === "navigate") { const i = await c.match(new URL("index.html", k).href, { ignoreSearch: true }); if (i) return i; }
      throw err;
    }
  })());
});
