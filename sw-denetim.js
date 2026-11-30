/* Yachting Master — iPhone: isteğin "telefonun kendi deposuna" gittiğinden emin olma (H1: karşılama ekranında "Hata 405").
   Sorun: iPhone'da api/... istekleri service worker'ın yerel deposuna gider. Güncelleme anında (ya da worker henüz
   sayfayı denetlemiyorsa) istek gerçek siteye (GitHub Pages) düşer; o POST'u kabul etmez ve 405 döner.
   Çözüm: (1) sayfayı denetleyen worker yoksa ağa HİÇ çıkma, önce bekle; (2) yine de siteden gelen bir yanıt (405 ya da
   JSON olmayan hata sayfası) alınırsa bir kez daha dene; (3) olmazsa teknik hata yerine sade bir hata ver.
   Para ya da kayıt verisine dokunmaz; yalnızca istek yolunu denetler. */
"use strict";
(function (g) {
  const bekleVar = ms => new Promise(r => setTimeout(r, ms));
  const yerelMi = p => /^(api\/|foto\/|rapor)/.test(p);
  // yabanci: yanıt telefonun kendi deposundan değil, gerçek siteden geldi (yerel hatalar hep JSON'dur)
  function yabanci(yol, r) {
    if (!/^api\//.test(yol)) return false;
    if (r.status === 405) return true;
    const ct = (r.headers && r.headers.get && r.headers.get("content-type")) || "";
    return !r.ok && /text\/html/i.test(ct);
  }
  // denetlendi: sayfa bir service worker tarafından denetleniyor mu; değilse en çok ~7 sn bekler
  async function denetlendi(sw, bekle) {
    if (sw.controller) return true;
    try { await Promise.race([sw.ready, bekle(4000)]); } catch (e) { /* hazır olmadı: aşağıda yine beklenir */ }
    if (sw.controller) return true;
    await new Promise(res => {
      let bitti = false; const bit = () => { if (!bitti) { bitti = true; res(); } };
      try { sw.addEventListener("controllerchange", bit, { once: true }); } catch (e) { }
      bekle(3000).then(bit);
    });
    return !!sw.controller;
  }
  // getir: deps = { fetch(yol, secenekler), sw (navigator.serviceWorker), bekle(ms), guncelle() }. En çok iki deneme.
  async function getir(deps, yol, o) {
    const bekle = deps.bekle || bekleVar;
    for (let n = 0; ; n++) {
      if (deps.sw && yerelMi(yol) && !(await denetlendi(deps.sw, bekle))) {
        if (n >= 1) { const e = new Error("sw-yok"); e.swSorun = true; throw e; }
        await bekle(800); continue;
      }
      const r = await deps.fetch(yol, o);
      if (!yabanci(yol, r)) return r;
      if (n >= 1) { const e = new Error("sw-yabanci"); e.swSorun = true; e.durum = r.status; throw e; }
      try { if (deps.guncelle) await deps.guncelle(); } catch (e) { /* güncelleme denetimi başarısız olabilir */ }
      await bekle(800);
    }
  }
  g.KJ_SWDENETIM = { getir, yabanci, yerelMi };
})(typeof self !== "undefined" ? self : globalThis);
