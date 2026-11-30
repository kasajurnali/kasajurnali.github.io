/* Yachting Master — home page ("ana sayfa"): the view shown BEFORE signing in (welcome, features, short videos, plans, FAQ, footer).
   Flow: home page → Start / Sign in → (terms) → Google sign-in → (access check) → plan choice once → the book (Jurnal).
   The page is a view inside index.html (no new address): service worker scope, start_url, the TWA address and the Windows server start are unchanged.
   Plans and features come from ONE place: paket.js (names, rights) and anasayfa-veri.js (prices, generated from araclar/odeme.json). No Paddle price IDs here.
   Store mode (magaza.js): no plans, no prices, no buy buttons; one line only.
   Pure view code: KJ.anasayfa.html(o) returns a string (all texts escaped); the clicks are handled by one delegated listener (kur).
   RTL ready: the style sheet (anasayfa.css) uses logical properties only. */
(function (g) {
  "use strict";
  const KJ = g.KJ = g.KJ || {};
  const PLANLAR = ["ucretsiz", "basic", "pro", "fleet"], POPULER = "pro", ALTIN = "fleet", DONEMLER = ["aylik", "yillik"];
  const NIYET = "kj_plan_niyet", GORULDU = "kj_plan_goruldu";
  const t = (s, v) => (KJ.t ? KJ.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"'`]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" }[c]));
  const veri = () => KJ.anasayfaVeri || { deneme: 30, fiyat: {}, video: { hero: "", galeri: [] } };

  /* ---------------- feature rows of the plan cards: [text, rights that all must be in the plan] (rights = paket.js PAKET_HAKLARI) ---------------- */
  const SATIRLAR = [
    ["Tek tekne", ["tek_tekne"]],
    ["Kasa defteri: gelir ve gider", ["kasa", "gelir_gider"]],
    ["PDF aylık kasa raporu", ["pdf_rapor"]],
    ["Birden çok kart ve hesap", ["coklu_hesap"]],
    ["Excel tablosu", ["excel"]],
    ["Fiş arşivi ve fiş okuma", ["fis_arsivi", "fis_okuma"]],
    ["Gelişmiş filtre ve ekstre eşleştirme", ["gelismis_filtre", "ekstre_eslestirme"]],
    ["Birden çok tekne", ["coklu_tekne"]],
    ["Şirket paneli ve konsolide rapor", ["sirket_paneli", "konsolide_rapor"]]
  ];
  // the highlight under each plan name
  const OZET = { ucretsiz: "Kasa defterinin temeli", basic: "Tek tekne, PDF rapor", pro: "Excel, fiş okuma, çoklu hesap", fleet: "Çoklu tekne, şirket paneli" };
  const VIDEOLAR = ["Yachting Master'ı tanıyın", "Başlangıç rehberi: 12 adımda", "İlk kaydı girmek", "Fiş fotoğrafı ve fiş okuma", "Rapor, PDF ve Excel", "Birden çok tekne", "Google Drive eşitleme", "Kart ve hesaplar"];
  const SSS = [
    ["Yachting Master ücretsiz mi?", "Yeni kullanıcılar ilk 30 gün tüm özellikleri ücretsiz dener; kart istenmez. Sonra ücretsiz Free planla devam edebilir ya da bir paket alabilirsiniz."],
    ["Kayıtlarım nerede saklanır?", "Kayıtlarınız cihazınızda ve kendi Google Drive’ınızdaki “Yachting Master” klasöründe durur. Yachting Master Drive’daki diğer dosyalarınızı göremez."],
    ["İnternet olmadan çalışır mı?", "Evet. İlk girişte internet gerekir; sonra kayıt girebilir ve raporları internet olmadan da açabilirsiniz. Bağlanınca eşitlenir."],
    ["Hangi cihazlarda kullanabilirim?", "Windows bilgisayarda, iPhone’da (ana ekrana ekleyerek) ve Android’de. Aynı Google hesabıyla hepsinde aynı defteri görürsünüz."],
    ["Aboneliği iptal edebilir miyim?", "İstediğiniz zaman ücretsiz iptal edebilirsiniz. İlk ödemeden sonraki 14 gün içinde tam iade edilir."]
  ];
  const SSS_MAGAZA = [SSS[0], SSS[1], SSS[2], SSS[3],
    ["Sorum olursa kime yazarım?", "destek@yachtingmaster.com adresine yazabilirsiniz."]];
  const DESTEK = "destek@yachtingmaster.com";

  /* ---------------- pure helpers ---------------- */
  const planGecerli = k => PLANLAR.includes(k);
  const donemGecerli = d => (DONEMLER.includes(d) ? d : "aylik");
  const hak = (kod, haklar) => { const H = (KJ.PAKET_HAKLARI || {})[kod] || []; return haklar.every(x => H.includes(x)); };
  const planAdi = kod => (KJ.paketAdi ? KJ.paketAdi(kod) : kod);
  const birim = (dil, bolge) => (KJ.fiyat ? KJ.fiyat.birim({ dil: dil, bolge: bolge }) : "EUR");
  // price lines of one paid plan (integer minor units; the "old price" is 12 monthly payments, shown only for the yearly period and only when the data has both)
  function fiyatSatiri(kod, donem, b, dil) {
    const F = (veri().fiyat || {})[kod], P = F && F[b];
    if (!P || !Number.isInteger(P.aylik) || !Number.isInteger(P.yillik) || P.aylik <= 0 || P.yillik <= 0) return null;
    const yaz = n => (KJ.fiyat ? KJ.fiyat.yaz(n, b, dil) : String(n));
    if (donem === "yillik") {
      const eski = P.aylik * 12, tasarruf = eski - P.yillik;
      return { tutar: yaz(P.yillik), per: "yil", eski: tasarruf > 0 ? yaz(eski) : "", tasarruf: tasarruf > 0 ? yaz(tasarruf) : "" };
    }
    return { tutar: yaz(P.aylik), per: "ay", eski: "", tasarruf: "" };
  }
  // a video source is accepted only from this site: "video/…" or "/video/…" (no scheme, no host, no "..")
  function videoKaynagi(s) {
    s = String(s || "");
    return /^\/?video\/[A-Za-z0-9._\-\/]+\.(mp4|webm)$/.test(s) && s.indexOf("..") < 0 ? s : "";
  }
  // the poster picture of the hero: same rule, an image under video/
  function posterKaynagi(s) {
    s = String(s || "");
    return /^\/?video\/[A-Za-z0-9._\-\/]+\.(jpg|jpeg|png|webp)$/.test(s) && s.indexOf("..") < 0 ? s : "";
  }
  // slow line (2g) or "data saver": the video is not loaded by itself (the person can still press play)
  const yavasHat = () => { try { const c = g.navigator && g.navigator.connection; return !!(c && (c.saveData || /(^|-)2g$/.test(String(c.effectiveType || "")))); } catch (e) { return false; } };
  const azHareket = () => { try { return !!(g.matchMedia && g.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } };

  /* ---------------- remembered plan (chosen before signing in) and "plan screen seen" ---------------- */
  let bellek = { niyet: null, goruldu: {} };
  const depo = (f) => { try { return f(g.localStorage); } catch (e) { return undefined; } };
  function niyetYaz(plan, donem) {
    if (!planGecerli(plan)) return false;
    bellek.niyet = { plan: plan, donem: donemGecerli(donem) };
    depo(s => s.setItem(NIYET, JSON.stringify(bellek.niyet)));
    return true;
  }
  function niyetOku() {
    let n = bellek.niyet;
    if (!n) { const h = depo(s => s.getItem(NIYET)); try { n = h ? JSON.parse(h) : null; } catch (e) { n = null; } }
    return n && planGecerli(n.plan) ? { plan: n.plan, donem: donemGecerli(n.donem) } : null;
  }
  function niyetSil() { bellek.niyet = null; depo(s => s.removeItem(NIYET)); }
  const hesapAnahtari = h => String(h || "").trim().toLowerCase();
  function gorulduMu(hesap) {
    const a = hesapAnahtari(hesap); if (!a) return true;
    if (bellek.goruldu[a]) return true;
    let m = {}; try { m = JSON.parse(depo(s => s.getItem(GORULDU)) || "{}") || {}; } catch (e) { m = {}; }
    return m[a] === true;
  }
  function gorulduYaz(hesap) {
    const a = hesapAnahtari(hesap); if (!a) return;
    bellek.goruldu[a] = true;
    let m = {}; try { m = JSON.parse(depo(s => s.getItem(GORULDU)) || "{}") || {}; } catch (e) { m = {}; }
    m[a] = true; depo(s => s.setItem(GORULDU, JSON.stringify(m)));
  }
  const sifirla = () => { bellek = { niyet: null, goruldu: {} }; depo(s => { s.removeItem(NIYET); s.removeItem(GORULDU); }); };   // for the tests

  /* ---------------- markup ---------------- */
  const IC_ONAY = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const IC_CARPI = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  const IC_DURAKLAT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  const IC_OYNAT_K = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  const IC_OYNAT = '<svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';

  function ozellikListesi(magaza) {
    const dil = KJ.DILLER ? KJ.DILLER.length : 7, para = KJ.PARALAR ? KJ.PARALAR.length : 0;
    const L = [
      ["Kasa defteri", "Gelir, gider, transfer ve iade kayıtları; her teknenin kasası ayrı."],
      ["Çoklu tekne ve hesaplar", "Nakit, banka, kart ve avans hesapları; birden çok tekne (Advanced)."],
      ["Excel ve PDF", "Aylık kasa raporu PDF; Excel’e dışa ve Excel’den içe aktarma."],
      ["Fiş okuma", "Fişin fotoğrafını çekin; tutar ve tarih okunur, fiş arşivde kalır."],
      ["Google Drive eşitleme", "Telefonda ve bilgisayarda aynı defter; kayıtlar kendi Drive’ınızda."],
      ["Çevrimdışı çalışır", "İnternet olmadan da kayıt girin; bağlanınca eşitlenir."]
    ];
    L.splice(2, 0, ["{n} para birimi", "Her teknenin defteri kendi para biriminde tutulur.", para]);
    L.push(["{n} dil", "Arayüzü kendi dilinizde kullanın; dili istediğiniz an değiştirebilirsiniz.", dil]);
    return L.map(x => ({ b: x[2] ? t(x[0], { n: x[2] }) : t(x[0]), a: t(x[1]) }));
  }

  // The hero background: poster layer (picture or colour gradient) + the video on top of it when the files exist. Same-origin only.
  // No sources → no video is loaded and the gradient + logo design stands alone. Reduced motion / data saver / slow line → no autoplay (poster only, the play button stays).
  function heroArka(V) {
    const H = (V && V.video && V.video.hero) || {}, mp4 = videoKaynagi(H.mp4), webm = videoKaynagi(H.webm), poster = posterKaynagi(H.poster);
    const var_ = !!(mp4 || webm), oto = var_ && !azHareket() && !yavasHat();
    const kaynaklar = (webm ? '<source src="' + esc(webm) + '" type="video/webm">' : "") + (mp4 ? '<source src="' + esc(mp4) + '" type="video/mp4">' : "");
    return { var_: var_, oto: oto, poster: !!poster, html: '<div class="ah-arka" aria-hidden="true">' + (poster ? '<img class="ah-poster-img" src="' + esc(poster) + '" alt="">' : "") +
      '<video id="ahVideo" class="ah-video-el" muted loop playsinline preload="' + (oto ? "metadata" : "none") + '"' + (oto ? " autoplay" : "") + (poster ? ' poster="' + esc(poster) + '"' : "") + (var_ ? "" : " hidden") + ' tabindex="-1">' + kaynaklar + '</video></div><div class="ah-perde"></div>' };
  }

  function planKarti(kod, o, b) {
    const ad = planAdi(kod), ucretsiz = kod === "ucretsiz", donem = o.donem, f = ucretsiz ? null : fiyatSatiri(kod, donem, b, o.dil);
    const pop = kod === POPULER, altin = kod === ALTIN;
    let fiyat;
    if (ucretsiz) fiyat = '<span class="ah-tutar">' + esc(t("Ücretsiz")) + '</span><span class="ah-per">' + esc(t("süresiz")) + '</span>';
    else if (f) fiyat = (f.eski ? '<s class="ah-eski" aria-label="' + esc(t("Eski fiyat")) + '">' + esc(f.eski) + '</s>' : "") +
      '<span class="ah-tutar">' + esc(f.tutar) + '</span><span class="ah-per">/ ' + esc(f.per === "yil" ? t("yıl") : t("ay")) + '</span>' +
      (f.tasarruf ? '<span class="ah-tasarruf">' + esc(t("{tutar} tasarruf", { tutar: f.tasarruf })) + '</span>' : "");
    else fiyat = '<span class="ah-tutar ah-yakinda">' + esc(t("Yakında")) + '</span>';
    const satirlar = SATIRLAR.map(s => { const var_ = hak(kod, s[1]); return '<li class="' + (var_ ? "var" : "yok") + '">' + (var_ ? IC_ONAY : IC_CARPI) + '<span class="ah-sr">' + esc(var_ ? t("Dahil") : t("Dahil değil")) + ': </span><span>' + esc(t(s[0])) + '</span></li>'; }).join("");
    const dugme = o.girisli && ucretsiz ? "" : '<button type="button" class="btn ' + (pop || altin ? "pri" : "") + ' ah-sec" data-ah="plan" data-plan="' + esc(kod) + '">' + esc(ucretsiz ? t("Ücretsiz başla") : t("Planı seç")) + '</button>';
    return '<article class="ah-plan' + (pop ? " ah-pop" : "") + (altin ? " ah-altin" : "") + '" aria-labelledby="ahp-' + esc(kod) + '">' +
      (pop ? '<span class="ah-serit">' + esc(t("EN POPÜLER")) + '</span>' : "") +
      '<h3 id="ahp-' + esc(kod) + '">' + esc(ad) + '</h3><p class="ah-ozet">' + esc(t(OZET[kod])) + '</p>' +
      '<div class="ah-fiyat">' + fiyat + '</div><ul class="ah-liste">' + satirlar + '</ul>' + dugme + '</article>';
  }

  function paketler(o) {
    const b = o.birim, V = veri();
    const secici = '<div class="ah-donem" role="group" aria-label="' + esc(t("Ödeme dönemi")) + '">' + DONEMLER.map(d => '<button type="button" data-ah="donem" data-donem="' + d + '" aria-pressed="' + (o.donem === d) + '">' + esc(d === "aylik" ? t("Aylık") : t("Yıllık")) + '</button>').join("") + '</div>';
    const notlar = KJ.fiyat ? '<p class="ah-kucuk">' + esc(KJ.fiyat.denemeMetni(o.dil, V.deneme)) + ' ' + esc(KJ.fiyat.vergiNotu(b, o.dil)) + ' ' + esc(KJ.fiyat.paddleNotu(o.dil)) + '</p>' : "";
    return '<section class="ah-kusak ah-paket-bolum" id="ah-paketler" aria-labelledby="ah-hp"><div class="ah-ic-genis" data-gor><div class="ah-bas"><h2 id="ah-hp">' + esc(t("Paketler")) + '</h2><p class="ah-bolum-alt">' + esc(t("Önce deneyin, sonra size uyan planı seçin. İstediğiniz zaman değiştirebilir ya da iptal edebilirsiniz.")) + '</p></div>' + secici +
      '<div class="ah-planlar">' + PLANLAR.map(k => planKarti(k, o, b)).join("") + '</div>' + notlar + '</div></section>';
  }

  /* ---------------- line icons (one family: 24 px grid, 1.5 px stroke, round joins) ---------------- */
  const ik = p => '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const IKON = {
    defter: ik('<path d="M5 4.5h11.5a2 2 0 0 1 2 2V19.5H7a2 2 0 0 1-2-2z"/><path d="M5 17.5a2 2 0 0 1 2-2h11.5M9 8.5h6M9 11.5h4"/>'),
    tekne: ik('<path d="M3 16.5h18l-2.2 3.5H5.2z"/><path d="M12 3.5v10M12 5l5.5 8.5H12M10 7.5 6.5 13.5H10"/>'),
    para: ik('<circle cx="12" cy="12" r="8.5"/><path d="M15 9.2a3.4 3.4 0 1 0 0 5.6M7.5 11h5M7.5 13.2h5"/>'),
    rapor: ik('<path d="M6.5 3.5h7.5l4 4V20.5h-11.5z"/><path d="M14 3.5v4h4M9.5 16.5v-3M12.25 16.5v-5M15 16.5v-2"/>'),
    fis: ik('<path d="M4 8.5h3.2l1.3-2h7l1.3 2H20v10.5H4z"/><circle cx="12" cy="13.5" r="3.2"/>'),
    bulut: ik('<path d="M7.2 18.5h9.9a3.9 3.9 0 0 0 .6-7.75 5.75 5.75 0 0 0-11-1.3A4.55 4.55 0 0 0 7.2 18.5z"/><path d="M9.5 13.6l1.8 1.8 3.4-3.6"/>'),
    cevrimdisi: ik('<path d="M4 9.5a12 12 0 0 1 16 0M7 12.8a7.5 7.5 0 0 1 10 0M10 16a3 3 0 0 1 4 0"/><path d="M12 19.2h.01M4.5 4.5l15 15"/>'),
    dil: ik('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17"/>'),
    kalkan: ik('<path d="M12 3.5l7 2.6v5.4c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6.1z"/><path d="M9.2 12.2l2 2 3.6-3.8"/>'),
    cihaz: ik('<rect x="3.5" y="5" width="12.5" height="9.5" rx="1.2"/><path d="M2.5 17.5h11"/><rect x="16" y="9" width="5" height="10.5" rx="1.2"/>')
  };
  const OZ_IKON = ["defter", "tekne", "para", "rapor", "fis", "bulut", "cevrimdisi", "dil"];
  // pictures of the page: same-origin files under video/ only (posterKaynagi); the people in them come from the brand film
  const resim = (yol, sinif, alt, w, h) => { const p = posterKaynagi(yol); return p ? '<img class="' + sinif + '" src="' + esc(p) + '" alt="' + esc(alt || "") + '" width="' + w + '" height="' + h + '" loading="lazy" decoding="async">' : ""; };
  const sure = s => { s = Number(s); if (!Number.isInteger(s) || s <= 0) return ""; return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const ROLLER = [
    ["Kaptan", "Harcamayı saniyeler içinde girer; kasada ne kaldığını her an görür.", "video/k-kaptan.webp"],
    ["Mürettebat", "Fişin fotoğrafını çeker; tutar ve tarih kendiliğinden okunur.", "video/k-murettebat.webp"],
    ["Donatan", "Ay sonunda imzaya hazır PDF raporunu ve Excel tablosunu alır.", "video/k-donatan.webp"]
  ];
  const GUVEN = [
    ["kalkan", "30 gün ücretsiz", "Kart istenmez"],
    ["bulut", "Kayıtlar sizin", "Kendi Google Drive’ınızda saklanır"],
    ["cevrimdisi", "İnternetsiz çalışır", "Bağlanınca eşitlenir"],
    ["cihaz", "Her cihazda", "Windows, iPhone ve Android"]
  ];
  const VITRIN = ["Nakit, kart ve banka ayrı izlenir; kart harcaması nakit kasayı değiştirmez.", "Her kaydın yanında o andaki kasa bakiyesi.", "Kapanan ay kilitlenir; devir yeni aya kendiliğinden geçer."];
  const EKRAN_DILI = dil => (dil === "tr" || dil === "ar" ? dil : "en");

  function galeri(V, dil) {
    const gal = (V.video && V.video.galeri) || [], ek = (V.video && V.video.galeriEk) || [];
    // only the guides that really have a video file get a card; with none, the whole section is left out (no empty "soon" boxes)
    const L = VIDEOLAR.map((ad, i) => ({ ad: ad, v: videoKaynagi(gal[i]), e: ek[i] || {} })).filter(x => x.v);
    if (!L.length) return "";
    const kart = (x, buyuk) => {
      const s = sure(x.e.sure), p = posterKaynagi(x.e.poster), en = dil && dil !== "tr" ? videoKaynagi(x.e.en) : "", yol = en || x.v;
      return '<li class="ah-vkart"><a class="ah-vlink' + (buyuk ? " ah-vbuyuk" : "") + '" href="' + esc(yol) + '" target="_blank" rel="noopener" data-ah="oynat">' +
        '<span class="ah-poster">' + (p ? '<img src="' + esc(p) + '" alt="" loading="lazy" decoding="async">' : "") + '<span class="ah-oynat" aria-hidden="true">' + IC_OYNAT + '</span>' + (s ? '<span class="ah-sure">' + esc(s) + '</span>' : "") + '</span>' +
        '<span class="ah-vmetin">' + (buyuk ? '<span class="ah-vust">' + esc(t("Tanıtım filmi")) + '</span>' : "") + '<h3>' + esc(t(x.ad)) + '</h3><span class="ah-izle">' + esc(t("İzle")) + '</span></span></a></li>';
    };
    return '<section class="ah-kusak ah-gece" aria-labelledby="ah-hv"><div class="ah-ic-genis" data-gor><div class="ah-bas"><h2 id="ah-hv">' + esc(t("Nasıl kullanılır?")) + '</h2><p class="ah-bolum-alt">' + esc(t("Kısa videolarla ilk kayıttan aylık rapora.")) + '</p></div>' +
      '<ul class="ah-galeri' + (L.length === 1 ? " ah-tek" : "") + '">' + L.map((x, i) => kart(x, i === 0)).join("") + '</ul></div></section>';
  }

  // o: { magaza, kompakt, acik, donem, dil, bolge, girisli (already signed in: viewed from the menu), dilSecici (html of the language selector), surum }
  function html(o) {
    o = o || {};
    const magaza = !!o.magaza, dil = o.dil || KJ.lang || "tr", b = birim(dil, o.bolge), V = veri();
    o = Object.assign({}, o, { dil: dil, birim: b, donem: donemGecerli(o.donem) });
    const tam = !o.kompakt || o.acik;
    const not = magaza ? t("İlk 30 gün tüm özellikler ücretsiz; sonra ücretli plan gerekir.") : t("Yeni kullanıcılar ilk 30 gün tüm özellikleri ücretsiz dener; kart istenmez.");
    const dugmeler = o.girisli ? '<button type="button" class="btn pri" data-ah="jurnal">' + esc(t("Jurnal’a dön")) + '</button>'
      : '<button type="button" class="btn pri" id="ahBasla" data-ah="basla">' + esc(t("Başla")) + '</button><button type="button" class="btn" id="ahGiris" data-ah="giris">' + esc(t("Giriş yap")) + '</button>';
    const A = heroArka(V);
    const vdugme = A.var_ ? '<button type="button" class="ah-vdugme" data-ah="video" aria-pressed="' + (A.oto ? "false" : "true") + '"><span class="ah-sr">' + esc(A.oto ? t("Videoyu duraklat") : t("Videoyu oynat")) + '</span><span aria-hidden="true">' + (A.oto ? IC_DURAKLAT : IC_OYNAT_K) + '</span></button>' : "";
    let h = '<div class="ah' + (o.girisli ? " ah-ic" : "") + '" id="ahKok"><section class="ah-hero' + (A.var_ || A.poster ? "" : " ah-yok") + '" aria-labelledby="ah-h1">' + A.html +
      '<div class="ah-hero-ic"><div class="ah-ust"><span class="ah-marka"><img src="ikon.png" alt="" width="36" height="36">Yachting Master</span>' + (o.dilSecici || "") + '</div>' +
      '<div class="ah-hero-metin"><p class="ah-kicker">' + esc(t("Kaptanlar, yat yöneticileri ve donatanlar için kasa defteri")) + '</p>' +
      '<h1 id="ah-h1">' + esc(t("Yatınızın kasası.")) + '</h1>' +
      '<p class="ah-alt">' + esc(t("Harcamalar, gelen para ve fişler tek defterde. Telefonda ve bilgisayarda aynı kasa; ay sonunda imzaya hazır rapor.")) + '</p>' +
      '<div class="ah-dugmeler">' + dugmeler + '</div><p class="ah-not">' + esc(not) + '</p></div></div>' + vdugme + '</section>';
    if (!tam) return h + '<div class="ah-icerik"><div class="ah-daha"><button type="button" class="btn" data-ah="daha">' + esc(t("Daha fazla bilgi")) + '</button></div></div></div>';
    // trust strip: four short facts under the hero
    h += '<section class="ah-guven" aria-label="Yachting Master"><ul class="ah-ic-genis">' + GUVEN.map(x => '<li>' + IKON[x[0]] + '<span><b>' + esc(t(x[1])) + '</b><small>' + esc(t(x[2])) + '</small></span></li>').join("") + '</ul></section>';
    // who it is for: three people on board, one book
    h += '<section class="ah-kusak" aria-labelledby="ah-hr"><div class="ah-ic-genis" data-gor><div class="ah-bas"><h2 id="ah-hr">' + esc(t("Gemide herkes aynı defterde")) + '</h2></div><ol class="ah-roller">' +
      ROLLER.map((r, i) => '<li>' + resim(r[2], "ah-rol-resim", "", 960, 540) + '<span class="ah-no" aria-hidden="true">' + String(i + 1).padStart(2, "0") + '</span><h3>' + esc(t(r[0])) + '</h3><p>' + esc(t(r[1])) + '</p></li>').join("") + '</ol></div></section>';
    // the product itself: the cash figures on the real screen
    const ed = EKRAN_DILI(dil);
    h += '<section class="ah-kusak ah-gece ah-vitrin" aria-labelledby="ah-he"><div class="ah-ic-genis" data-gor><div class="ah-vitrin-metin"><h2 id="ah-he">' + esc(t("Kasada ne kadar var? Bir bakışta.")) + '</h2><ul>' +
      VITRIN.map(x => '<li>' + IC_ONAY + '<span>' + esc(t(x)) + '</span></li>').join("") + '</ul></div>' +
      '<div class="ah-vitrin-ekran">' + resim("video/ekran-masaustu-" + ed + ".webp", "ah-ekran-m", t("Yachting Master kasa defteri ekranı"), 1280, 800) + resim("video/ekran-telefon-" + ed + ".webp", "ah-ekran-t", "", 390, 780) + '</div></div></section>';
    h += '<section class="ah-kusak" aria-labelledby="ah-hf"><div class="ah-ic-genis" data-gor><div class="ah-bas"><h2 id="ah-hf">' + esc(t("Neler yapabilirsiniz?")) + '</h2></div><ul class="ah-ozellikler">' +
      ozellikListesi(magaza).map((x, i) => '<li>' + (IKON[OZ_IKON[i]] || "") + '<h3>' + esc(x.b) + '</h3><p>' + esc(x.a) + '</p></li>').join("") + '</ul></div></section>';
    h += galeri(V, dil);
    if (!magaza) h += paketler(o);
    h += '<section class="ah-kusak ah-sss-bolum" aria-labelledby="ah-hs"><div class="ah-ic-genis" data-gor><div class="ah-bas"><h2 id="ah-hs">' + esc(t("Sık sorulan sorular")) + '</h2><p class="ah-bolum-alt"><a href="mailto:' + DESTEK + '">' + esc(DESTEK) + '</a></p></div><div class="ah-sss">' +
      (magaza ? SSS_MAGAZA : SSS).map(s => '<details><summary>' + esc(t(s[0])) + '</summary><p>' + esc(t(s[1])) + '</p></details>').join("") + '</div></div></section>';
    // closing call: the owner on the terrace, the yacht in the bay
    h += '<section class="ah-kapanis" aria-labelledby="ah-hk">' + resim("video/k-kapanis.webp", "ah-kapanis-resim", "", 1280, 720) + '<div class="ah-ic-genis"><h2 id="ah-hk">' + esc(t("İlk kaydınızı bugün girin.")) + '</h2>' +
      '<div class="ah-dugmeler">' + (o.girisli ? '<button type="button" class="btn pri" data-ah="jurnal">' + esc(t("Jurnal’a dön")) + '</button>' : '<button type="button" class="btn pri" data-ah="basla">' + esc(t("Başla")) + '</button>') + '</div><p class="ah-not">' + esc(not) + '</p></div></section>';
    h += '<footer class="ah-alt-bilgi"><div class="ah-ic-genis"><p class="ah-alt-marka"><img src="ikon.png" alt="" width="32" height="32" loading="lazy"><span>Yachting Master<small>' + esc(t("Yatınızın kasası.")) + '</small></span></p><nav aria-label="' + esc(t("Yasal bilgiler")) + '"><button type="button" class="linkbtn" data-legal="gizlilik">' + esc(t("Gizlilik Bildirimi")) + '</button><button type="button" class="linkbtn" data-legal="kosullar">' + esc(t("Kullanım Koşulları")) + '</button>' +
      '<a href="mailto:' + DESTEK + '">' + esc(DESTEK) + '</a></nav>' + (o.dilSecici || "") + '<p class="ah-kucuk">Yachting Master' + (o.surum ? " " + esc(o.surum) : "") + '</p></div></footer></div>';
    return h;
  }

  /* ---------------- plan choice, once after the first sign-in (a sheet over the book) ---------------- */
  // o: { hesap, niyet, birim, dil, odemeAdresi(plan, donem) }
  function planPenceresi(o) {
    o = o || {}; const b = o.birim || birim(o.dil), dil = o.dil || KJ.lang || "tr", niyet = o.niyet && planGecerli(o.niyet.plan) ? o.niyet : null;
    const satir = kod => {
      const ad = planAdi(kod), ucretsiz = kod === "ucretsiz", a = ucretsiz ? null : fiyatSatiri(kod, "aylik", b, dil), y = ucretsiz ? null : fiyatSatiri(kod, "yillik", b, dil);
      const href = d => (o.odemeAdresi ? esc(o.odemeAdresi(kod, d)) : "#");
      return '<li class="ah-ps' + (niyet && niyet.plan === kod ? " on" : "") + '"><div class="ah-ps-bas"><b>' + esc(ad) + '</b><span>' + esc(t(OZET[kod])) + '</span></div>' +
        (ucretsiz ? '<button type="button" class="btn pri sm" data-ah="plan-ucretsiz">' + esc(t("Ücretsiz devam et")) + '</button>'
          : (a ? '<span class="ah-ps-fiyat">' + esc(a.tutar) + ' / ' + esc(t("ay")) + '</span><span class="ah-ps-dug"><a class="btn sm' + (niyet && niyet.plan === kod && niyet.donem === "aylik" ? " pri" : "") + '" target="_blank" rel="noopener" href="' + href("aylik") + '">' + esc(t("Aylık al")) + '</a>' +
            (y ? '<a class="btn sm' + (niyet && niyet.plan === kod && niyet.donem === "yillik" ? " pri" : "") + '" target="_blank" rel="noopener" href="' + href("yillik") + '">' + esc(t("Yıllık al")) + '</a>' : "") + '</span>'
            : '<span class="ah-ps-fiyat">' + esc(t("Yakında")) + '</span>')) + '</li>';
    };
    return '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh" id="planSheet"><h3 id="sh">' + esc(t("Planınızı seçin")) + '</h3>' +
      '<p class="lead">' + esc(niyet && niyet.plan !== "ucretsiz" ? t("Seçtiğiniz plan: {plan}. Ödeme güvenli Paddle sayfasında yapılır; hesabınız: {hesap}.", { plan: planAdi(niyet.plan), hesap: o.hesap || "" })
        : t("İlk 30 gün tüm özellikler açık; kart istenmez. Şimdi ücretsiz devam edebilir ya da bir paket seçebilirsiniz.")) + '</p>' +
      '<ul class="ah-ps-liste">' + PLANLAR.map(satir).join("") + '</ul>' +
      '<div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Şimdilik Jurnal’a geç")) + '</button></div></div></div></div>';
  }

  /* ---------------- clicks (one delegated listener) ---------------- */
  let O = {};
  function tikla(e) {
    const el = e.target && e.target.closest ? e.target.closest("[data-ah]") : null; if (!el) return false;
    const a = el.dataset.ah, d = (O.durum && O.durum()) || {};
    if (a === "basla" || a === "giris") { if (O.devam) O.devam(); return true; }
    if (a === "jurnal") { if (O.jurnal) O.jurnal(); return true; }
    if (a === "daha") { d.acik = true; if (O.yenile) O.yenile(); return true; }
    if (a === "donem") { d.donem = donemGecerli(el.dataset.donem); if (O.yenile) O.yenile(); return true; }
    if (a === "plan") {
      const kod = el.dataset.plan; if (!planGecerli(kod)) return true;
      if (O.bagli && O.bagli()) { if (kod !== "ucretsiz" && O.ode) O.ode(kod, donemGecerli(d.donem)); else if (O.jurnal) O.jurnal(); }   // signed in (menu view): straight on
      else { niyetYaz(kod, d.donem); if (O.devam) O.devam(); }                                                                            // not signed in: remember the plan, sign in first
      return true;
    }
    if (a === "plan-ucretsiz") { if (O.kapat) O.kapat(); niyetSil(); return true; }
    if (a === "oynat") {   // a guide video: played in a layer over the page (same-origin file only); without scripts the link opens the file itself
      const v = videoKaynagi(el.getAttribute && el.getAttribute("href")); if (!v || !g.document || !g.document.body) return true;
      if (e.preventDefault) e.preventDefault(); oynatici(v, el); return true;
    }
    if (a === "video") {
      const v = g.document && g.document.getElementById("ahVideo"); if (!v) return true;
      const sr = el.querySelector(".ah-sr"), ik = el.querySelector("[aria-hidden]");
      if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => { }); if (sr) sr.textContent = t("Videoyu duraklat"); if (ik) ik.innerHTML = IC_DURAKLAT; el.setAttribute("aria-pressed", "false"); }
      else { v.pause(); if (sr) sr.textContent = t("Videoyu oynat"); if (ik) ik.innerHTML = IC_OYNAT_K; el.setAttribute("aria-pressed", "true"); }
      return true;
    }
    return false;
  }
  function oynatici(kaynak, donus) {
    const d = g.document, eski = d.getElementById("ahOynatici"); if (eski) eski.remove();
    const k = d.createElement("div"); k.id = "ahOynatici"; k.className = "ah-oynatici"; k.setAttribute("role", "dialog"); k.setAttribute("aria-modal", "true"); k.setAttribute("aria-label", t("Nasıl kullanılır?"));
    const v = d.createElement("video"); v.controls = true; v.autoplay = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.src = kaynak;
    const b = d.createElement("button"); b.type = "button"; b.className = "ah-oynatici-kapat"; b.textContent = t("Kapat");
    const kapat = () => { try { v.pause(); } catch (x) { } k.remove(); d.removeEventListener("keydown", tus); if (donus && donus.focus) donus.focus(); };
    const tus = x => { if (x.key === "Escape") kapat(); };
    b.addEventListener("click", kapat); k.addEventListener("click", x => { if (x.target === k) kapat(); }); d.addEventListener("keydown", tus);
    k.appendChild(b); k.appendChild(v); d.body.appendChild(k); b.focus();
  }
  function kur(opts) {
    O = opts || {};
    if (g.document && !kur.bagli) { kur.bagli = true; g.document.addEventListener("click", e => { tikla(e); }); }
  }

  KJ.anasayfa = { PLANLAR, SATIRLAR, VIDEOLAR, SSS, SSS_MAGAZA, html, planPenceresi, fiyatSatiri, videoKaynagi, posterKaynagi, heroArka, galeri, niyetYaz, niyetOku, niyetSil, gorulduMu, gorulduYaz, sifirla, kur, tikla, birim, ozellikListesi };
})(typeof window !== "undefined" ? window : globalThis);
