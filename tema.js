/* Yachting Master — small touches of the design system (tema.css). Presentation only: no record, total or setting is read or changed here.
   1) Cash figures (#kasa): the minor part (",20 €") is wrapped in a smaller span, the text itself stays exactly what the program wrote.
   2) The cash-on-hand figure counts up to its value when it changes (not with "reduce motion", not under automation: tests read the final text at once).
   3) Home page: sections fade in as they scroll into view (class "gor"); with "reduce motion" everything is visible at once.
   Texts are written with textContent / text nodes only (no HTML from data). */
(function (g) {
  "use strict";
  const d = g.document; if (!d) return;
  const azHareket = () => { try { return g.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return true; } };
  const otomasyon = () => { try { return !!g.navigator.webdriver; } catch (e) { return false; } };

  // "30.621,20 €" / "€30,621.20" → [head, minor part, tail]; null when the text does not end with a two-digit minor part
  function bol(s) { const m = /^(.*\d)([.,]\d{2})(\D*)$/.exec(String(s)); return m ? [m[1], m[2], m[3]] : null; }
  function yaz(el, s) {
    const b = bol(s);
    el.textContent = "";
    if (!b) { el.textContent = s; return; }
    el.appendChild(d.createTextNode(b[0]));
    const k = d.createElement("span"); k.className = "kr"; k.textContent = b[1] + b[2];
    el.appendChild(k);
  }
  // integer minor units of a written amount (digits only), and the same amount written back in the look of the sample text
  const kurus = s => { const r = String(s).replace(/\D/g, ""); return r ? parseInt(r, 10) : 0; };
  function bicim(n, ornek) {
    const b = bol(ornek); if (!b) return ornek;
    const on = /^\D*/.exec(b[0])[0], grup = (/\d(\D)\d{3}(?!\d)/.exec(b[0]) || [])[1] || "";
    const tam = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, grup);
    return on + tam + b[1].charAt(0) + String(n % 100).padStart(2, "0") + b[2];
  }

  let onceki = null, kare = 0, gozcu = null;
  function kasa() {
    const k = d.getElementById("kasa"); if (!k) return;
    if (gozcu) gozcu.disconnect();
    k.querySelectorAll(".kc .v").forEach(el => {
      const s = el.textContent; if (el.dataset.ym === s) return;
      yaz(el, s); el.dataset.ym = s;
      if (!el.parentNode.classList.contains("end")) return;
      const hedef = kurus(s), eksi = /[-−]/.test(s);
      g.cancelAnimationFrame(kare);
      if (onceki !== null && onceki !== hedef && !eksi && !azHareket() && !otomasyon() && bol(s)) {
        const bas = onceki, t0 = g.performance.now(), sure = 600;
        const adim = t => {
          const x = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - x, 3);
          if (x >= 1 || el.dataset.ym !== s) { if (el.dataset.ym === s) yaz(el, s); baglan(); return; }
          if (gozcu) gozcu.disconnect();
          yaz(el, bicim(Math.round(bas + (hedef - bas) * e), s)); el.dataset.ym = s;
          baglan(); kare = g.requestAnimationFrame(adim);
        };
        kare = g.requestAnimationFrame(adim);
      }
      onceki = hedef;
    });
    baglan();
  }
  function baglan() { const k = d.getElementById("kasa"); if (k && gozcu) gozcu.observe(k, { childList: true, subtree: true, characterData: true }); }

  // a card whose title only repeats the page title: the title stays for screen readers, the eye sees it once
  function yinelenen() {
    const b = d.getElementById("sayfaBas"), m = d.getElementById("main"); if (!b || !m) return;
    const ad = (b.textContent || "").trim().toLocaleLowerCase(); if (!ad) return;
    const h = m.querySelector(":scope > .panel:first-child > h3:first-child");
    if (h && !h.classList.contains("ym-yinelenen") && (h.textContent || "").trim().toLocaleLowerCase() === ad) h.classList.add("ym-yinelenen");
  }
  function bolumler() {
    const L = d.querySelectorAll(".ah [data-gor]:not(.gor)"); if (!L.length) return;
    if (azHareket() || !("IntersectionObserver" in g)) { L.forEach(e => e.classList.add("gor")); return; }
    const io = new g.IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("gor"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    L.forEach(e => io.observe(e));
  }

  function kur() {
    if ("MutationObserver" in g) {
      gozcu = new g.MutationObserver(kasa);
      const m = d.getElementById("main");
      if (m) new g.MutationObserver(() => { bolumler(); yinelenen(); }).observe(m, { childList: true, subtree: true });
    }
    if (!azHareket() && "IntersectionObserver" in g) d.documentElement.classList.add("ym-anim");
    kasa(); bolumler(); yinelenen();
  }
  g.KJ = g.KJ || {}; g.KJ.tema = { bol, bicim, kurus, yaz };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", kur); else kur();
})(typeof window !== "undefined" ? window : globalThis);
