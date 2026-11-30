/* Yachting Master — window logic. On the computer everything is saved through the local program; on the iPhone
   through the app's own storage (sw.js + yerel.js). Google Drive synchronisation is in senk.js. */
"use strict";
(function () {
  const K = window.KJ;
  const { tl, num, fx, esc, dmy, monthLabel, shortMon, addMonth, todayISO, curYM, isIn, r2, lower, pad, t } = K;
  const meta = n => (document.querySelector('meta[name="' + n + '"]') || {}).content || "";
  const TOKEN = meta("kj-token"), SURUM = meta("kj-surum"), META_DIL = meta("kj-dil");
  const WEB = meta("kj-ortam") === "web";       // the iPhone app (installed from the web page) instead of the Windows program
  // store mode (magaza.js): the Google Play build (Android TWA) shows no prices, no "buy" buttons, no Paddle links; web/PWA and Windows are unchanged
  const MAGAZA = () => !!(WEB && K.magaza && K.magaza.modu());
  const $ = s => document.querySelector(s);
  const toNum = v => K.toNumKutu(v);             // the text in a number box is in the chosen language's format (a rate "1,085" is 1.085, "1.085" is 1085)
  // the book's currency: chosen once; amounts are never converted, so it is locked while the book has entries
  const paraKilitli = () => S.items.length > 0 && !K.paraUyumsuz(S.items, S.set).length;   // unlocked only to repair a mismatch
  // F-14: a book with a closed month or deleted entries (archive / deletion records) never shows the first-use currency card; "reset" is offered only when safe (para-secim.js)
  const senkBelirsiz = () => !!window.KJSenk && !S.senk;
  const paraEk = () => ({ silinenKayitlar: S.silinenKayitlar, silinenler: S.silinenler, senkBelirsiz: senkBelirsiz() });
  const paraSifirlaGerek = () => S.mode === "live" && !!K.paraSifirlaUygun && paraKilitli() && K.paraSifirlaUygun(S.set, S.items, paraEk());
  const paraSecHTML = id => { const kilit = paraKilitli(), pb = !kilit && K.paraSecimGerekli && K.paraSecimGerekli(S.set, S.items, paraEk()) ? (K.sonPara() || K.paraOneriTarayici(K.lang) || K.paraKodu()) : K.paraKodu(); return '<div class="field parafield"><label for="' + id + '">' + esc(t("Defter para birimi")) + '</label><select id="' + id + '"' + (kilit ? " disabled" : "") + '>' + K.PARALAR.map(c => '<option value="' + c + '"' + (c === pb ? " selected" : "") + '>' + esc(c + " · " + K.curName(c)) + '</option>').join("") + '</select><span class="help">' + esc(kilit ? t("Defterde kayıt var: para birimi değiştirilemez, çünkü tutarlar çevrilmez. Başka para biriminde defter için yeni tekne açın.") : t("Bütün tutarlar bu para biriminde tutulur. İlk kayıttan sonra değiştirilemez.")) + '</span>' + (kilit ? '<button type="button" class="btn sm" data-yeni-tekne style="margin-top:8px">' + esc(t("Yeni tekne aç")) + '</button>' + (paraSifirlaGerek() ? '<button type="button" class="linkbtn" data-para-sifirla style="margin-top:6px;align-self:flex-start;text-align:start">' + esc(t("Defteri sıfırla ve para birimini değiştir")) + '</button>' : "") : "") + '</div>'; };
  const paraOku = id => { const el = $("#" + id); return el && !el.disabled && K.CUR[el.value] && !paraKilitli() ? el.value : (S.set.para || "TRY"); };
  // first use: an empty book whose currency was never chosen asks for it (para-secim.js); the choice is kept as "para" + "paraSecildi" (with the usual setting stamps)
  const paraKartGerek = () => S.mode === "live" && !!K.paraSecimGerekli && K.paraSecimGerekli(S.set, S.items, paraEk());
  function paraKartDenetle() {
    if (S.paraKartAtla) { if (S.tab === "hesap") return; S.paraKartAtla = false; }   // the user went to switch synchronisation on: the card waits while that page is open
    if (!paraKartGerek() || modalOpen() || S.terms || kilitli() || needTerms() || S.anasayfa) return;   // not over the home page (anasayfa.js): it comes after sign-in, as before
    if (senkBelirsiz()) return;   // N-3: sign-in state not known yet (the sign-in page may be about to open): the card waits
    const oneri = K.sonPara() || K.paraOneriTarayici(K.lang);
    $("#sheetHost").innerHTML = K.paraKartHTML({ oneri, secili: oneri, esitleme: !!window.KJSenk && (!S.senk || S.senk.hazir !== false) });
    setTimeout(() => { const r = document.querySelector('#paraKart input[name="paraSec"]:checked') || document.querySelector('#paraKart input[name="paraSec"]'); if (r) r.focus(); }, 30);
  }
  async function paraKartKaydet() {
    const r = document.querySelector('#paraKart input[name="paraSec"]:checked'), hata = $("#pkerr");
    if (!r || !K.CUR[r.value]) { if (hata) hata.textContent = t("Önce bir para birimi seçin."); return; }
    if (!paraKartGerek()) { $("#sheetHost").innerHTML = ""; render(); return; }   // another device chose it meanwhile: nothing is overwritten here
    const prev = JSON.stringify(S.set), btn = $("#pkOnay"); if (btn) btn.disabled = true;
    S.set.para = r.value; S.set.paraSecildi = S.set.paraSifirlandi ? "sifirlandi" : true;   // after a reset the choice is a plain, newest setting (not the weak first-use card stamp, and not "true", which K.birlestir lets a book with content override)
    try { await persistSettings(false, S.set.paraSifirlandi ? [] : ["para", "paraSecildi"]); K.sonParaYaz(r.value); $("#sheetHost").innerHTML = ""; render(); }
    catch (e) { S.set = JSON.parse(prev); if (btn) btn.disabled = false; if (hata) hata.textContent = e.message; }
  }
  const defaultSet = () => ({ opening: null, openingDate: null, name: "", preparedBy: "", approvedBy: "", lowLimit: 10000, rates: {}, closed: [], openedThrough: null, lang: null, kabul: null });
  const S = { items: [], set: defaultSet(), setBase: {}, silinenler: {}, silinenKayitlar: {}, senk: null, gbag: null, guncel: null, rev: -1, period: null, q: "", cat: "", tab: "ana", imp: null, mode: "loading", saving: 0, lastSaved: null, saveErr: null, offline: false, klasor: "", dosya: "", ph: null, editing: null, catTouched: false, notice: "", first: false, terms: null };

  const kasaFor = p => K.kasaFor(S.items, S.set, p);
  const eskiMod = () => K.eskiMod(S.set, S.items);   // no accounts/cards defined: every expense leaves the cash box, as in 2.5.0
  const runningMap = () => K.runningMap(S.items, S.set);
  const monthRange = () => K.monthRange(S.items, S.set);
  const isClosed = m => K.isClosed(S.set, m);
  // F-22: the chip of an entry that is out of the totals says WHY (a reset-revived entry of the same currency is not a "currency mismatch")
  const dislamaYazisi = n => n === "sifirlama" ? t("Sıfırlamadan önceki kayıt") : n === "bagli" ? t("Bağlı kayıt toplam dışı") : n === "tarih" ? t("Geçersiz tarih") : t("Para birimi uyuşmazlığı");
  const periodItems = () => S.items.filter(e => S.period === "all" || (e.date || "").slice(0, 7) === S.period);
  const allCats = () => [...new Set([...K.CATS, ...S.items.map(i => i.cat).filter(Boolean)])];
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const fotoURL = id => "foto/" + encodeURIComponent(id) + (WEB ? "" : "?t=" + encodeURIComponent(TOKEN));
  const clone = o => JSON.parse(JSON.stringify(o));
  const hm = d => d ? pad(d.getHours()) + ":" + pad(d.getMinutes()) : "";
  const curBalance = () => kasaFor("all").kalan;
  /* ---------------- accounts and cards (rules in hesap.js) ---------------- */
  const TUR_AD = () => ({ nakit: t("Nakit kasa"), banka: t("Banka hesabı"), kart: t("Kredi kartı"), avans: t("Personel avansı"), diger: t("Diğer ödeme kaynağı") });
  const VARS_AD = Object.assign(Object.create(null), { nakit: "Nakit kasa", kart: "Kredi kartı", banka: "Banka hesabı" });
  const hesapListe = () => K.hesaplar(S.set);
  const hesapAdi = h => (VARS_AD[h.id] && h.ad === VARS_AD[h.id] ? t(h.ad) : h.ad) + (h.son4 ? " ··" + h.son4 : "");
  const hesapAd = id => { const h = K.hesapBul(S.set, id); return h ? hesapAdi(h) : id === "kart" ? t("Kredi kartı") : id === "banka" ? t("Banka hesabı") : t("Nakit kasa"); };
  const kasadaMi = (e, hid) => eskiMod() ? !K.isTr(e) : nakitMi(hid);
  const nakitMi = id => K.hesapTur(S.set, id) === "nakit";
  const ozetFor = p => K.ozetFor(S.items, S.set, p);
  // the accounts offered in a form: active ones, plus the one the entry already uses
  function hesapSecenek(secili, haric) {
    const l = hesapListe().filter(h => (h.durum === "aktif" || h.id === secili) && h.id !== haric);
    const gr = {}; l.forEach(h => (gr[h.tur] = gr[h.tur] || []).push(h));
    return K.HESAP_TURLERI.filter(x => gr[x]).map(x => '<optgroup label="' + esc(TUR_AD()[x]) + '">' + gr[x].map(h => '<option value="' + esc(h.id) + '"' + (h.id === secili ? " selected" : "") + '>' + esc(hesapAdi(h) + (h.sahip ? " · " + h.sahip : "")) + '</option>').join("") + '</optgroup>').join("");
  }
  function sonHesap(type) {
    const s = S.items.filter(e => (e.type || "out") === type).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    const id = s[0] ? K.hesapOf(s[0]) : "nakit", h = K.hesapBul(S.set, id);
    return h && h.durum === "aktif" ? id : "nakit";
  }
  const modalOpen = () => !!$("#sheetHost .scrim");
  const mustAccept = () => !!(S.terms && S.terms.mode === "accept");

  const ICON = {
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    fuel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>'
  };

  /* ---------------- language ---------------- */
  // the language chosen on this device, else the program's (Windows) language, else the browser's; English when none of ours
  const dilSec = () => K.dilGecerli(S.set.lang) || K.dilGecerli(META_DIL) || [navigator.language, ...(navigator.languages || [])].map(K.dilBul).find(Boolean) || "en";
  function applyLang() {
    const l = K.setLang(dilSec());
    document.documentElement.lang = l; document.documentElement.dir = K.dir || "ltr";   // Arabic reads right to left
    document.querySelectorAll("[data-t]").forEach(el => { if (el.dataset.src == null) el.dataset.src = el.textContent.trim(); el.textContent = t(el.dataset.src); });
    document.querySelectorAll("[data-t-title]").forEach(el => { el.title = t(el.dataset.tTitle); });
    document.querySelectorAll("[data-t-aria]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.tAria)); });
    document.querySelectorAll(".langsw [data-lang]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === l)));
    document.querySelectorAll(".langsw select").forEach(s => { s.value = l; });
    renderFoot();
    if (S.kur) kurCiz();
  }
  async function setLanguage(l) {
    if (!K.dilGecerli(l) || (l === K.lang && S.set.lang === l)) return;
    const prev = S.set.lang;
    S.set.lang = l; applyLang(); render(); if (S.terms) renderTerms();
    if (S.mode !== "live") return;
    try { await persistSettings(); }
    catch (e) { S.set.lang = prev; applyLang(); render(); if (S.terms) renderTerms(); toast(e.message); }
  }
  // compact language menu (top bar, legal texts): "TR", "EN", … with the language's own name as the tooltip
  const langSwitchHTML = () => '<span class="langsw"><select name="lang" aria-label="Dil / Language">' + K.DILLER.map(d => '<option value="' + d + '" title="' + esc(K.DIL_ADI[d]) + '"' + (d === K.lang ? " selected" : "") + '>' + d.toUpperCase() + '</option>').join("") + '</select></span>';
  function renderFoot() {
    const fp = $("#footPath"); if (fp) fp.textContent = WEB ? t("Kayıtlar bu telefonda saklanır.") : S.klasor ? t("Kayıtlar: {yol}", { yol: S.klasor }) : t("Kayıtlar bu bilgisayarda saklanır. İnternet gerekmez.");
    const fk = $("#footKeys"); if (fk && WEB) fk.hidden = true; else if (fk) fk.innerHTML = esc(t("Kısayollar:")) + ' <kbd>Ctrl</kbd>+<kbd>S</kbd> ' + esc(t("kaydet")) + ' · <kbd>N</kbd> ' + esc(t("yeni fiş")) + ' · <kbd>' + esc(t("G")) + '</kbd> ' + esc(t("gelen para")) + ' · <kbd>Esc</kbd> ' + esc(t("kapat"));
  }

  /* ---------------- number boxes: separators appear while typing (15000 → 15.000) ---------------- */
  const SEP = () => K.SEP;                       // from hesap.js: "," / "." in English, "." / "," (French: space / ",") in the others
  const group = (ip, g) => ip.replace(/\B(?=(\d{3})+(?!\d))/g, g);
  // The other language's decimal mark ("." in a box that uses ",", "," in the English one) typed at the end of a box that has no
  // decimal mark yet is taken as the decimal mark: "12.50" is 12,50, not 1.250 (a 100x error). In a box with at most 2 decimals
  // (money, litres), a third digit after 1-3 digits ("1.250") means it was a thousands separator after all and the digits are
  // grouped. A box with more decimals (the rate, K.KUR_ONDALIK = 8) never does that: "1.085" is 1,085 and "38.1234" is 38,1234. A leading
  // zero ("0.250") is never thousands. Pasted text follows the same rules in K.toNumInput(text, max).
  function fmtNumBox(el, ev) {
    const { g, d } = SEP(), max = +(el.dataset.dec || 2), alt = d === "," ? "." : ",";
    if (/[\u0660-\u0669\u06f0-\u06f9\u066b\u066c]/.test(el.value)) { const c0 = el.selectionStart; el.value = K.rakamLatin(el.value); if (c0 != null) el.setSelectionRange(c0, c0); }   // an Arabic keyboard's digits are read as 0-9
    let v = el.value, caret = el.selectionStart == null ? v.length : el.selectionStart;
    const yazilan = ev && typeof ev.data === "string" ? K.rakamLatin(ev.data) : "";
    if (yazilan === d || !v.includes(d)) el._nokta = false;
    if (max > 0 && ev && caret === v.length) {
      if (yazilan === alt && !v.slice(0, -1).includes(d)) {
        // the alt mark just typed at the end: it becomes the decimal mark (earlier ones were thousands separators)
        const bas = v.slice(0, -1), neg = /^\s*-/.test(bas) ? "-" : "";
        const grp = bas.split(g).length > 1 && bas.replace(/^\s*-/, "").trim().split(g).every((x, i) => i ? /^\d{3}$/.test(x) : /^[1-9]\d{0,2}$/.test(x));   // "1.250" already typed with its thousands mark: "1.250.000"
        v = neg + (bas.replace(/[^0-9]/g, "") || "0") + d; el._nokta = grp ? "g" : true; el.value = v; caret = v.length;
      } else if (el._nokta && v.includes(d)) {
        const i = v.indexOf(d), fp = v.slice(i + 1).replace(/[^0-9]/g, "");
        if (fp.length === 3 && yazilan && /\d/.test(yazilan) && max <= 2 && (el._nokta === "g" || /^[1-9]\d{0,2}$/.test(v.slice(0, i).replace(/[^0-9]/g, "")))) { v = v.slice(0, i).replace(/[^0-9-]/g, "") + fp; el._nokta = false; caret = v.length; }
      }
    }
    let before = 0;                                  // digits and decimal mark typed before the caret
    for (let i = 0; i < caret && i < v.length; i++) if (/\d/.test(v[i]) || (v[i] === d && max > 0)) before++;
    const neg = el.dataset.neg === "1" && /^\s*-/.test(v);
    let s = v.split(g).join("").replace(d === "," ? /[^0-9,]/g : /[^0-9.]/g, "");
    const di = max > 0 ? s.indexOf(d) : -1;
    let ip = di < 0 ? s.split(d).join("") : s.slice(0, di), fp = di < 0 ? null : s.slice(di + 1).split(d).join("").slice(0, max);
    const z = ip.length - ip.replace(/^0+(?=\d)/, "").length; ip = ip.slice(z); before = Math.max(0, before - z);
    if (ip === "" && fp !== null) { ip = "0"; before++; }
    const out = (neg ? "-" : "") + group(ip, g) + (fp !== null ? d + fp : "");
    let pos = neg ? 1 : 0, n = 0;
    while (pos < out.length && n < before) { if (/\d/.test(out[pos]) || out[pos] === d) n++; pos++; }
    if (el.value !== out) { el.value = out; if (document.activeElement === el) { try { el.setSelectionRange(pos, pos); } catch (e) { } } }
  }
  function boxText(n, dec) {                         // a number shown inside a box: "15.000,5" / "15,000.5"
    if (n == null || n === "" || isNaN(+n)) return "";
    const { g, d } = SEP(); const v = Math.abs(+n);
    let [ip, fp] = v.toFixed(dec).split("."); fp = (fp || "").replace(/0+$/, "");
    return (+n < 0 ? "-" : "") + group(ip, g) + (fp ? d + fp : "");
  }
  const numBox = (id, value, dec, extra) => '<input id="' + id + '" class="num-in" data-dec="' + dec + '"' + (extra || "") + ' inputmode="decimal" autocomplete="off" value="' + esc(value) + '"';

  /* ---------------- local program connection ---------------- */
  // ham: a request to the program (or the iPhone app's storage) with the window's key; returns the raw answer
  const ham = (path, init = {}) => fetch(path, Object.assign({}, init, { headers: Object.assign({ "X-KJ-Token": TOKEN, "X-KJ-Dil": K.lang, "X-KJ-Tekne": S.tekne || "ana" }, init.headers || {}) }));
  async function api(path, opt = {}) {
    const o = Object.assign({}, opt);
    if (opt.json !== undefined) { o.body = JSON.stringify(opt.json); o.headers = Object.assign({ "Content-Type": "application/json" }, opt.headers || {}); delete o.json; }
    let r;
    try { r = WEB && window.KJ_SWDENETIM ? await KJ_SWDENETIM.getir({ fetch: ham, sw: navigator.serviceWorker, guncelle: () => S.swReg && S.swReg.update() }, path, o) : await ham(path, o); }
    catch (e) {
      // H1: the request would have left the phone's own storage (405 from the real site, or no service worker yet): a plain message, not "Hata 405"
      if (e && e.swSorun) throw new Error(t("Kayıt şu an tamamlanamadı. Birkaç saniye sonra tekrar deneyin; kayıtlarınız bozulmaz."));
      S.offline = true; updSave(); throw new Error(WEB ? t("Uygulamanın kayıtlarına ulaşılamadı. Uygulamayı kapatıp yeniden açın.") : t("Program arka planda kapanmış. Bu pencereyi kapatıp Yachting Master’ı masaüstünden yeniden açın.")); }
    if (S.offline) { S.offline = false; updSave(); }
    if (r.status === 204) return null;
    if (opt.raw && r.ok) return r;
    const ct = r.headers.get("content-type") || "";
    const body = ct.includes("json") ? await r.json().catch(() => null) : await r.text();
    if (!r.ok) { const e = new Error((body && body.hata) || t("Hata {kod}", { kod: r.status })); e.body = body; e.status = r.status; e.kod = body && body.kod || ""; throw e; }
    return body;
  }
  async function op(o) {
    S.saving++; updSave();
    try { const r = await api("api/islem", { method: "POST", json: o }); S.rev = r.rev; S.lastSaved = new Date(); S.saveErr = null; if (window.KJSenk) KJSenk.degisti(); return r; }
    catch (e) { S.saveErr = e.message; throw e; }
    finally { S.saving--; updSave(); }
  }
  const persistEntry = k => op({ islem: "kaydet", kayit: k });
  // Only the settings that changed are sent, each with the time it changed (so another device can tell which is newer).
  // zayifKurali: the automatic "eski" stamp of a book in its 2.5.0 state gets the weakest possible time (1970), so any choice
  // the user makes on another device always wins when the books are merged (otherwise a later automatic stamp would overwrite it)
  async function persistSettings(zayifKurali, zayifAlanlar) {
    const f = K.ayarFarki(S.setBase, S.set);
    if (!Object.keys(f.degisen).length) return null;
    if (zayifKurali && f.zaman.hesapKurali) f.zaman.hesapKurali = "1970-01-01T00:00:00.000Z";
    for (const k of zayifAlanlar || []) if (f.zaman[k]) f.zaman[k] = "1970-01-01T00:00:00.000Z";   // the first-use currency card: a choice made without seeing another device never beats that device
    const r = await op({ islem: "ayar", degisen: f.degisen, damgalar: f.zaman });
    S.set._zaman = Object.assign({}, S.set._zaman, f.zaman); S.setBase = clone(S.set);
    return r;
  }
  const persistAll = () => op({ islem: "tumunu", defter: { ayarlar: S.set, kayitlar: S.items, silinenler: S.silinenler, silinenKayitlar: S.silinenKayitlar }, taban: S.rev });
  // who made a change, for the change history (gecmis.js): this device and, when synchronising, its Google account
  const kimBu = () => (WEB ? "iPhone" : "PC") + (S.senk && S.senk.hesap ? " · " + S.senk.hesap : "");

  function toast(msg, actions) {
    const h = $("#toastHost");
    h.innerHTML = '<div class="toast" role="status"><span>' + esc(msg) + '</span>' + (actions || []).map((a, i) => '<button data-ta="' + i + '">' + esc(a.label) + '</button>').join("") + '</div>';
    (actions || []).forEach((a, i) => { const b = h.querySelector('[data-ta="' + i + '"]'); if (b) b.onclick = () => { h.innerHTML = ""; a.run(); }; });
    clearTimeout(toast.t); toast.t = setTimeout(() => { h.innerHTML = ""; }, actions && actions.length ? 7000 : 3200);
  }
  function fail(e, what) { toast((what ? what + ": " : "") + (kaydetHatasi(e) || t("beklenmeyen hata")), [{ label: t("Yeniden kaydet"), run: manualSave }]); render(); }

  function updSave() {
    const b = $("#saveNow"), st = $("#saveState");
    if (!b) return;
    b.classList.remove("warn", "busy");
    if (S.mode === "loading") { b.classList.add("busy"); st.textContent = t("Açılıyor…"); return; }
    if (S.offline) { b.classList.add("warn"); st.textContent = t("Bağlantı kesildi"); return; }
    if (S.saving) { b.classList.add("busy"); st.textContent = t("Kaydediliyor…"); return; }
    if (S.saveErr) { b.classList.add("warn"); st.textContent = t("Kaydedilemedi!"); return; }
    st.textContent = S.lastSaved ? t("Kaydedildi · {saat}", { saat: hm(S.lastSaved) }) : WEB ? t("Bu cihazda kayıtlı") : t("Bu bilgisayarda kayıtlı");
  }

  /* ---------------- render ---------------- */
  function buildPeriodSel() {
    if (!S.period) S.period = curYM();
    const ms = monthRange();
    const sel = $("#periodSel");
    sel.innerHTML = ms.map(m => '<option value="' + esc(m) + '">' + esc(monthLabel(m) + (isClosed(m) ? " · " + t("kapandı") : "")) + '</option>').join("") + '<option value="all">' + esc(t("Tüm dönemler")) + '</option>';
    if (S.period !== "all" && !ms.includes(S.period)) S.period = ms[0];
    sel.value = S.period;
    const ix = ms.indexOf(S.period);
    $("#prevM").disabled = S.period === "all" || ix >= ms.length - 1;
    $("#nextM").disabled = S.period === "all" || ix <= 0;
    const cl = S.period !== "all" && isClosed(S.period);
    $("#closedTag").hidden = !cl;
    $("#newPeriod").hidden = !(S.mode === "live" && S.period !== "all" && !cl);
    $("#exportBtn").hidden = S.mode !== "live";
  }
  function paySplitLine(p) {
    const sp = K.paySplit(p === "all" ? S.items : S.items.filter(e => (e.date || "").slice(0, 7) === p), S.set, K.kayitIndeksi(S.items));
    if (!sp.kart && !sp.none) return "";
    return '<span class="from">' + esc(t("Nakit") + " " + tl(sp.nakit) + " · " + t("Kart") + " " + tl(sp.kart) + (sp.none ? " · " + t("Banka ve diğer") + " " + tl(sp.none) : "")) + '</span>';
  }
  function renderKasa() {
    $("#bookName").textContent = S.set.name || t("Günlük harcama ve kasa takibi");
    document.title = S.set.name ? "Yachting Master · " + S.set.name : "Yachting Master";
    const k = kasaFor(S.period || curYM()), oz = ozetFor(S.period || curYM());
    const first = S.period === "all";
    const isLatest = S.period === "all" || S.period >= (monthRange()[0] || curYM());
    const low = isLatest && k.kalan >= 0 && +S.set.lowLimit > 0 && k.kalan < +S.set.lowLimit;
    $("#kasa").innerHTML =
      '<div class="kc"><span class="lbl">' + esc(first ? t("Başlangıç kasası") : t("Devir kasa")) + '</span><span class="v' + (k.devir < 0 ? " neg" : "") + '">' + tl(k.devir) + '</span>' + (!first && S.set.openingDate && S.period > S.set.openingDate.slice(0, 7) ? '<span class="from">' + esc(t("{ay} kalanı", { ay: monthLabel(addMonth(S.period, -1)) })) + '</span>' : "") + '</div>' +
      '<div class="kc in"><span class="lbl">' + esc(t("Gelen para")) + '</span><span class="v">' + tl(oz.gelir) + '</span></div>' +
      '<div class="kc"><span class="lbl">' + esc(t("Toplam harcama")) + '</span><span class="v">' + tl(oz.gider) + '</span>' + paySplitLine(S.period || curYM()) + '</div>' +
      '<div class="kc end' + (k.kalan < 0 ? " neg" : "") + (low ? " low" : "") + '"><span class="lbl">' + esc(k.kalan < 0 ? t("Kasa açığı") : t("Kalan kasa")) + '</span><span class="v">' + tl(k.kalan) + '</span>' + (k.kalan < 0 ? '<span class="from">' + esc(t("Gelen para önce açığı kapatır")) + '</span>' : low ? '<span class="from">' + esc(t("Uyarı sınırının altında")) + '</span>' : "") + '</div>';
    $("#formula").textContent = S.set.opening == null && S.mode === "live" && S.items.length ? t("Başlangıç kasası girilmedi; “Ayarlar” bölümünden ekleyin.") : eskiMod() ? t("Kalan kasa = Devir {devir} + gelen para {gir} − harcama {cik}. Bütün harcamalar (nakit ve kart) kasadan düşer.", { devir: tl(k.devir), gir: tl(k.in), cik: tl(k.out) }) : t("Kalan kasa = Devir {devir} + kasaya giren {gir} − kasadan çıkan {cik}. Kart, banka ve avans harcamaları nakit kasayı değiştirmez.", { devir: tl(k.devir), gir: tl(k.in), cik: tl(k.out) });
  }
  function render() {
    K.setPara(S.set && S.set.para);
    if (S.mode === "live") { buildPeriodSel(); renderKasa(); }
    if (window.KJ_FILO) KJ_FILO.baslik();   // boat picker (tekne.js)
    if (S.tab === "io") S.tab = "ayar";
    document.body.classList.toggle("sade", !(S.tab === "list" || S.tab === "sum" || S.tab === "fisler"));
    const sb = $("#sayfaBas"); if (sb) sb.textContent = SAYFA_ADI()[S.tab] || "";
    const ah = !!(S.anasayfa && K.anasayfa && S.mode === "live");   // home page (anasayfa.js): the view before signing in, or from the menu
    const ahOnce = ah && !S.anasayfa.girisli;   // before signing in: the page is the whole screen; from the menu (signed in) the app header stays
    const giris = kilitli() || ahOnce;
    document.body.classList.toggle("girisli", giris);
    document.body.classList.toggle("anasayfali", ahOnce);
    $("#fab").hidden = !(S.mode === "live" && !giris && !ah && (S.tab === "list" || S.tab === "sum"));
    let h = "";
    if (S.mode === "error") h = '<div class="note err"><span><b>' + esc(t("Kayıtlar açılamadı")) + '</b>' + esc(S.bootErr || "") + '</span></div>';
    else if (S.mode === "loading") h = '<div class="loading">' + esc(t("Jurnal açılıyor…")) + '</div>';
    else if (ah) h = anasayfaHTML();
    else if (giris) h = girisGerekli() ? girisHTML() : erisimHTML();
    else if (S.mode === "live" && window.KJSenk && S._senkKur && !S.senk && !S.terms) h = '<div class="loading">' + esc(t("Jurnal açılıyor…")) + '</div>';
    else h = banners() + (S.tab === "ana" ? viewAna() : S.tab === "hesabim" ? viewHesabim() : S.tab === "fisler" ? viewFisler() : S.tab === "list" ? viewList() : S.tab === "sum" ? viewSum() : S.tab === "rapor" ? viewRapor() : S.tab === "yonetim" ? viewYonetim() : S.tab === "hesaplar" ? viewHesaplar() : (S.tab === "tekneler" || S.tab === "sirket") && window.KJ_FILO ? KJ_FILO.view(S.tab) : viewIO(S.tab));
    $("#main").innerHTML = h;
    if (S.tab === "list" && S._focusQ) { const q = $("#q"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } S._focusQ = false; }
    if (S.tab === "excel" || S.tab === "tum") syncMapSelects();
    renderFoot();
    updSave();
    updSenk();
    paraKartDenetle();
  }
  function banners() {
    let h = "";
    if (WEB && S.yeniSurum) h += '<div class="note"><span><b>' + esc(t("Yeni sürüm hazır")) + '</b>' + esc(t("Yachting Master’ın yeni sürümü indirildi. Kayıtlarınız olduğu gibi kalır.")) + '</span><span class="btns"><button class="btn sm pri" id="swGuncelle">' + esc(t("Şimdi güncelle")) + '</button></span></div>';
    if (!WEB && S.guncel && S.guncel.yeni && !S.guncelSonra) h += '<div class="note"><span><b>' + esc(t("Yeni sürüm: Yachting Master {surum}", { surum: S.guncel.yeni.surum })) + '</b>' + esc((S.guncel.yeni.notlar && (S.guncel.yeni.notlar[K.lang] || (K.lang !== "tr" && S.guncel.yeni.notlar.en) || S.guncel.yeni.notlar.tr)) || t("Kayıtlarınıza dokunulmadan güncellenir.")) + '</span><span class="btns"><button class="btn sm" id="guncelSonra">' + esc(t("Sonra")) + '</button><button class="btn sm pri" id="guncelAc">' + esc(t("Güncelle")) + '</button></span></div>';
    const os = odemeSorunu();
    if (os && S.tab !== "hesabim" && !MAGAZA()) h += '<div class="note err"><span><b>' + esc(t("Ödeme alınamadı, kartınızı güncelleyin")) + '</b>' + esc(t("Aboneliğiniz {tarih} tarihine kadar açık kalır. Kartınızı “Aboneliği yönet” bölümünden güncelleyebilirsiniz.", { tarih: dmy(os.ekSureSon) })) + '</span><span class="btns"><button class="btn sm pri" data-menu="hesabim">' + esc(t("Aboneliği yönet")) + '</button></span></div>';
    const kg = os ? null : kalanGun();
    if (kg != null && kg <= 7) h += '<div class="note warn"><span><b>' + esc(kg <= 0 ? (S.senk.lisans.deneme ? t("Deneme sürenizin son günü") : t("Kullanım sürenizin son günü")) : S.senk.lisans.deneme ? t("Deneme sürenizin bitmesine {n} gün kaldı", { n: kg }) : t("Kullanım sürenizin bitmesine {n} gün kaldı", { n: kg })) + '</b>' + esc(t("Son gün: {tarih}. Sonra da kullanmak için Yachting Master ile iletişime geçin.", { tarih: dmy(S.senk.lisans.bitis) })) + '</span></div>';
    const dis = K.dislananlar(S.items, S.set), pu = dis.filter(x => x.neden === "para").map(x => x.e);
    { const dn = nm => dis.filter(x => x.neden === nm).length;
      if (dn("sifirlama")) h += '<div class="note err"><span><b>' + esc(t("Sıfırlamadan önceki kayıtlar")) + '</b>' + esc(t("{n} kayıt sıfırlamadan önceki defterden geri gelmiş; toplamlara katılmıyor. Kaydı açıp tutarı ve para birimini kontrol ederek kaydedin ya da silin.", { n: dn("sifirlama") })) + '</span></div>';
      if (dn("bagli")) h += '<div class="note err"><span><b>' + esc(t("Bağlı kayıt toplam dışı")) + '</b>' + esc(t("{n} iade, bağlı olduğu kayıt toplam dışı olduğu için toplamlara katılmıyor. Özgün kaydı düzeltin; düzelince iade kendiliğinden yeniden sayılır, yine de kontrol edin.", { n: dn("bagli") })) + '</span></div>';
      if (dn("tarih")) h += '<div class="note err"><span><b>' + esc(t("Geçersiz tarih")) + '</b>' + esc(t("{n} kaydın tarihi geçersiz olduğu için toplamlara katılmıyor. Kaydı açıp tarihi düzeltin.", { n: dn("tarih") })) + '</span></div>';
      const ga = K.gecersizAcilis(S.set);
      if (ga.length) h += '<div class="note err"><span><b>' + esc(t("Başlangıç tutarı geçersiz")) + '</b>' + esc(t("Başlangıç tutarı {sinir} sınırını aşıyor ya da okunamıyor; 0 sayıldı ({liste}). Ayarlar’dan düzeltin.", { sinir: tutarSiniri(), liste: ga.map(x => x.tur === "kasa" ? t("Başlangıç kasası") : x.ad).join(", ") })) + '</span></div>'; }
    if (pu.length) h += '<div class="note err"><span><b>' + esc(t("Para birimi uyuşmazlığı")) + '</b>' + esc(t("{n} kayıt {eski} defterindeyken girilmiş; defterin para birimi şimdi {yeni}. Tutarlar çevrilmez: bu kayıtlar toplamlara katılmıyor. Defter para birimini Ayarlar’dan {eski} yapın ya da kayıtları düzeltin.", { n: pu.length, eski: K.kayitParasi(pu[0]), yeni: K.paraKodu() })) + '</span></div>';
    if (S.notice) h += '<div class="note warn"><span><b>' + esc(t("Bilgi")) + '</b>' + esc(S.notice) + '</span><span class="btns"><button class="btn sm" data-dismiss>' + esc(t("Tamam")) + '</button></span></div>';
    if (S.saveErr) h += '<div class="note err"><span><b>' + esc(t("Son değişiklik kaydedilemedi")) + '</b>' + esc(S.saveErr) + '</span><span class="btns"><button class="btn sm pri" id="retrySave">' + esc(t("Yeniden kaydet")) + '</button></span></div>';
    if (S.tab === "list" && S.items.length) {
      const b = curBalance();
      if (b < 0) h += '<div class="note err"><span><b>' + esc(t("Kasa eksiye düştü: {tutar}", { tutar: tl(b) })) + '</b>' + esc(t("Harcamalar kasadaki paradan fazla. Gelen para eklendiğinde önce bu açık kapanır.")) + '</span><span class="btns"><button class="btn sm ok" data-addin>' + esc(t("Gelen para ekle")) + '</button></span></div>';
      else if (+S.set.lowLimit > 0 && b < +S.set.lowLimit) h += '<div class="note warn"><span><b>' + esc(t("Kasa azaldı: {tutar} kaldı", { tutar: tl(b) })) + '</b>' + esc(t("Uyarı sınırı {sinir}. Avans isteme zamanı olabilir.", { sinir: tl(S.set.lowLimit) })) + '</span><span class="btns"><button class="btn sm ok" data-addin>' + esc(t("Gelen para ekle")) + '</button></span></div>';
    }
    return h;
  }

  /* ---------------- Jurnal (list) ---------------- */
  function viewList() {
    if (!S.items.length) return welcome();
    const q = lower(S.q);
    const giderMi = i => K.isOut(i) || K.isIade(i);
    const flt = i => !S.cat || (S.cat === "__in" ? isIn(i) : S.cat === "__tr" ? K.isTr(i) : S.cat === "__iade" ? K.isIade(i) : S.cat === "__nakit" ? (giderMi(i) && nakitMi(K.hesapOf(i))) : S.cat === "__kart" ? (giderMi(i) && K.hesapTur(S.set, K.hesapOf(i)) === "kart") : S.cat === "__foto" ? !!i.photo : S.cat === "__doviz" ? (i.cur && i.cur !== "TRY") : S.cat.startsWith("__h:") ? (K.hesapOf(i) === S.cat.slice(4) || i.hedef === S.cat.slice(4)) : i.cat === S.cat);
    const its = periodItems().filter(i => flt(i) && (!q || lower([i.desc, i.cat, K.catLabel(i.cat), i.vendor, i.note, i.amount, K.amountNote(i)].join(" ")).includes(q))).sort(K.cmpEntry);
    const run = runningMap(), hIdx = K.kayitIndeksi(S.items);
    let h = '<div class="filters"><input id="q" type="search" placeholder="' + esc(t("Ara: firma, açıklama, not, tutar…")) + '" value="' + esc(S.q) + '" aria-label="' + esc(t("Fişlerde ara")) + '"><select id="catSel" class="pill" aria-label="' + esc(t("Filtre")) + '"><option value="">' + esc(t("Tüm kayıtlar")) + '</option>' +
      [["__in", t("Yalnız gelen para")], ["__nakit", t("Nakit harcamalar")], ["__kart", t("Kartla harcamalar")], ["__tr", t("Transferler")], ["__iade", t("İadeler")], ["__doviz", t("Dövizli kayıtlar")], ["__foto", t("Fotoğraflı fişler")]].map(([v, l]) => '<option value="' + v + '"' + (S.cat === v ? " selected" : "") + '>' + esc(l) + '</option>').join("") +
      '<optgroup label="' + esc(t("Hesap / kart")) + '">' + hesapListe().map(h => '<option value="__h:' + esc(h.id) + '"' + (S.cat === "__h:" + h.id ? " selected" : "") + '>' + esc(hesapAdi(h) + (h.sahip ? " · " + h.sahip : "")) + '</option>').join("") + '</optgroup>' +
      '<optgroup label="' + esc(t("Kategori")) + '">' + allCats().map(c => '<option value="' + esc(c) + '"' + (c === S.cat ? " selected" : "") + '>' + esc(K.catLabel(c)) + '</option>').join("") + '</optgroup></select></div>';
    const filtered = !!(q || S.cat);
    if (!its.length) {
      if (filtered) return h + '<div class="empty"><h3>' + esc(t("Bu filtreye uyan kayıt yok")) + '</h3><p>' + esc(t("Aramayı ya da süzgeci temizleyin.")) + '</p></div>';
      const prev = monthRange().find(m => m < S.period && S.items.some(e => (e.date || "").startsWith(m)));
      return h + '<div class="empty"><h3>' + esc(S.period === "all" ? t("Kayıt yok") : t("{ay} için henüz fiş yok", { ay: monthLabel(S.period) })) + '</h3><p>' + (S.period !== "all" ? esc(t("Devir bir önceki aydan kendiliğinden geldi. İlk fişi ekleyince bu ayın listesi başlar.")) : "") + '</p><div class="btns"><button class="btn pri" data-new>' + esc(t("Fiş ekle")) + '</button>' + (prev ? '<button class="btn" data-month="' + prev + '">' + esc(t("{ay} fişlerine bak", { ay: monthLabel(prev) })) + '</button>' : "") + '</div></div>' + (isClosed(S.period) ? stampHTML(S.period, kasaFor(S.period).kalan) : "");
    }
    const groups = {}; its.forEach(i => { const k = (i.date || "0000-00").slice(0, 7); (groups[k] = groups[k] || []).push(i); });
    Object.keys(groups).sort().reverse().forEach(k => {
      const g = groups[k], s = K.sums(g, hIdx);
      h += '<section class="month"><div class="mhead"><h2>' + esc(k === "0000-00" ? t("Tarihsiz") : monthLabel(k)) + (isClosed(k) ? '<span class="mtag">' + esc(t("Kapandı")) + '</span>' : "") + '</h2><div class="sub"><span>' + esc(t("Harcama {tutar}", { tutar: tl(s.out) })) + '</span>' + (s.in ? '<span class="g">' + esc(t("Gelen {tutar}", { tutar: tl(s.in) })) + '</span>' : "") + '</div></div><ul class="rows">';
      if (!filtered && k !== "0000-00") { const kk = kasaFor(k); h += '<li><div class="row devir"><span class="d"><b>01</b>' + esc(shortMon(k)) + '</span><span class="t"><span class="ds">' + esc(t("Devir · önceki dönemden kalan kasa")) + '</span></span><span class="amt' + (kk.devir < 0 ? " neg" : "") + '">' + tl(kk.devir) + '</span></div></li>'; }
      g.forEach(i => {
        const inn = isIn(i), tr = K.isTr(i), iade = K.isIade(i), hid = K.hesapOf(i, hIdx);
        const meta = [
          K.tutarGecerli(i) ? "" : '<span class="chip">' + esc(t("Geçersiz tutar")) + '</span>',
          K.tutarGecerli(i) && !K.hesabaGirer(i, S.set, hIdx) ? '<span class="chip">' + esc(dislamaYazisi(K.dislamaNedeni(i, S.set, hIdx))) + '</span>' : "",
          inn ? '<span class="chip in">' + esc(t("Gelen para")) + '</span>' : tr ? '<span class="chip in">' + esc(t("Transfer")) + '</span>' : iade ? '<span class="chip in">' + esc(t("İade")) + '</span>' : "",
          !inn && !tr && i.cat ? '<span class="chip">' + esc(K.catLabel(i.cat)) + '</span>' : "",
          '<span class="chip pay">' + esc(tr ? K.okMetni(hesapAd(hid), hesapAd(i.hedef)) : hesapAd(hid)) + '</span>',
          inn && i.pay ? '<span class="chip pay">' + esc(K.payName(i.pay)) + '</span>' : "",
          i.cur && i.cur !== K.paraKodu() && +i.fxAmount > 0 ? '<span class="chip cur">' + esc(fx(i.fxAmount, i.cur) + " · " + t("kur") + " " + K.kurStr(i.fxRate)) + '</span>' : "",
          +i.lt > 0 ? '<span class="chip cur">' + ICON.fuel + esc(K.ltStr(i.lt) + " · " + K.perL(i.amount / i.lt)) + '</span>' : "",
          i.photo ? '<span class="chip cam">' + ICON.cam + esc(t("Fiş")) + '</span>' : "",
          i.note ? '<span>' + esc(i.note) + '</span>' : ""
        ].filter(Boolean).join("");
        const title = i.vendor ? esc(i.vendor) + (i.desc ? ' <small>· ' + esc(i.desc) + '</small>' : "") : esc(i.desc || "—");
        h += '<li><button class="row' + (inn || iade ? " in" : "") + '" data-edit="' + esc(i.id) + '"><span class="d"><b>' + esc((i.date || "").slice(8, 10) || "–") + '</b>' + (k !== "0000-00" ? esc(shortMon(k)) : "") + '</span><span class="t"><span class="ds">' + title + '</span>' + (meta ? '<span class="mt">' + meta + '</span>' : "") + '</span><span class="amtw"><span class="amt">' + (inn || iade ? "+ " : tr ? "⇄ " : "") + esc(K.hesabaGirer(i, S.set, hIdx) || !K.tutarGecerli(i) ? tl(+i.amount || 0) : fx(+i.amount || 0, K.kayitParasi(i))) + '</span><span class="bal' + (run[i.id] < 0 && kasadaMi(i, hid) ? " neg" : "") + '">' + esc(kasadaMi(i, hid) ? t("Kasa") + " " + tl(run[i.id]) : hesapAd(hid)) + '</span></span></button></li>';
      });
      h += '</ul>';
      if (!filtered && isClosed(k)) h += stampHTML(k, kasaFor(k).kalan);
      h += '</section>';
    });
    return h;
  }
  function stampHTML(m, kalan) { return '<div class="stamp"><span class="st">' + ICON.check + esc(t("Dönem kapandı")) + '</span><span class="sx">' + esc(t("Kalan kasa")) + ' <b>' + tl(kalan) + '</b> → ' + esc(t("{ay} devrine geçti", { ay: monthLabel(addMonth(m, 1)) })) + '</span><button class="linkbtn" data-reopen="' + m + '">' + esc(t("Dönemi yeniden aç")) + '</button></div>'; }
  function welcome() {
    return '<div class="empty"><h3>' + esc(t("Yachting Master’a hoş geldiniz")) + '</h3><p>' + esc(WEB ? t("Fişlerinizi buraya girin; kasa, devir ve raporlar kendiliğinden hesaplanır. Her şey bu telefona kaydedilir, internet gerekmez.") : t("Fişlerinizi buraya girin; kasa, devir ve raporlar kendiliğinden hesaplanır. Her şey bu bilgisayara kaydedilir, internet gerekmez.")) + '</p>' +
      '<div class="btns"><button class="btn pri" data-new>' + esc(t("İlk fişi ekle")) + '</button><button class="btn" data-go="tekne" data-focus="opName">' + esc(t("Tekne bilgileri")) + '</button><button class="btn" data-go="excel" data-focus="drop">' + esc(t("Excel’den içe aktar")) + '</button></div>' + (S.senk && S.senk.hazir && !S.senk.bagli ? '<p class="small" style="margin-top:14px">' + esc(t("Defteriniz başka bir cihazda mı? Ayarlar’dan Google Drive eşitlemesini açın; kayıtlar buraya gelir.")) + ' <button class="linkbtn" data-go="hesap" data-focus="gBagla">' + esc(t("Eşitlemeyi aç")) + '</button></p>' : "") + '</div>';
  }

  /* ---------------- home page: welcome, this month at a glance, latest entries, about the program ---------------- */
  const ANA_OZ = [
    ["kasa", "Otomatik kasa", "Devir, gelen para ve kalan kasa her fişte kendiliğinden hesaplanır."],
    ["foto", "Fiş fotoğrafı", "Fişin fotoğrafını çekin, kayıtla birlikte saklansın ve rapora eklensin."],
    ["doviz", "Döviz ve yakıt", "Euro, dolar, sterlin; kuru yazın, tutar TL’ye çevrilsin. Yakıtta litre fiyatı hazır."],
    ["rapor", "PDF ve Excel rapor", "Ay sonunda imza alanlı kasa raporu ve formüllü Excel tablosu tek tıkla."],
    ["esit", "iPhone + Windows", "Aynı defter telefonda ve bilgisayarda; Google Drive ile kendiliğinden eşitlenir."],
    ["cevrim", "İnternetsiz çalışır", "Denizde internet yokken de kayıt girin; bağlantı gelince eşitlenir."]
  ];
  const ANA_IK = {
    kasa: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>',
    foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    doviz: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5a4 4 0 1 0 0 7M7.5 11h6M7.5 13.5h6"/>',
    rapor: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h4"/>',
    esit: '<rect x="2" y="5" width="13" height="10" rx="1.5"/><path d="M6 19h5"/><rect x="16" y="8" width="6" height="12" rx="1.5"/>',
    cevrim: '<path d="M2 8.8a15 15 0 0 1 4.2-2.6M9.6 5.2A15 15 0 0 1 22 8.8M5 12.6a10 10 0 0 1 5.2-2.7M14.2 10a10 10 0 0 1 4.8 2.6M8.5 16.1a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/><path d="M3 3l18 18"/>'
  };
  const anaIk = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ANA_IK[n] + '</svg>';
  // "<first name> Kaptan" from the captain's name in the boat details (the first name, as captains are addressed)
  function kaptan() {
    const ad = String(S.set.preparedBy || "").split(/\s+/).filter(w => w && !/^(kpt|kap|kapt|kaptan|capt|captain|cpt)\.?$/i.test(w))[0] || "";
    if (!ad) return "";
    const Ad = ad[0].toLocaleUpperCase(K.loc) + ad.slice(1);
    return t("{ad} Kaptan", { ad: Ad });
  }
  // a 45–50 m motor yacht in profile: long raked hull, four stepped decks with tinted glass, radar mast with domes
  function anaYat() {
    const B = "#F4F7FA", G = "#132F4C", G2 = "#1E4468", C = "#D3DCE3";
    return '<g class="tekne"><g transform="scale(1.3)">' +
      '<defs><linearGradient id="cam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + G2 + '"/><stop offset="1" stop-color="' + G + '"/></linearGradient></defs>' +
      // wake behind the stern and the bow wave
      '<path d="M-92 7 q-14 -3 -30 1 M-94 11 q-20 -2 -38 3 M76 9 q9 2 18 -2" stroke="rgba(255,255,255,.5)" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
      // hull, swim platform, shading, boot stripe
      '<path d="M-86 -2 L36 -3 Q64 -4 94 -13 L76 10 L-80 10 L-88 4Z" fill="' + B + '"/>' +
      '<path d="M-92 3.5 H-82 V6.5 H-92Z" fill="' + C + '"/>' +
      '<path d="M-84 5 L80 5 L76 10 L-80 10Z" fill="' + C + '"/>' +
      '<path d="M-82 6.6 L79 6.6" stroke="#D4A040" stroke-width="1.4"/>' +
      '<path d="M-84 -1.6 L36 -2.6 Q63 -3.6 92 -12.2" stroke="#9FB1C2" stroke-width=".7" fill="none"/>' +
      // hull windows and portholes
      '<rect x="-60" y="0.6" width="24" height="2" rx="1" fill="' + G + '"/><rect x="-32" y="0.6" width="16" height="2" rx="1" fill="' + G + '"/>' +
      '<circle cx="-10" cy="1.6" r="1" fill="' + G + '"/><circle cx="-5" cy="1.6" r="1" fill="' + G + '"/><circle cx="0" cy="1.6" r="1" fill="' + G + '"/>' +
      // main deck
      '<path d="M-78 -2.4 L-74 -13 L26 -13 Q44 -12.6 60 -3.6Z" fill="' + B + '"/>' +
      '<path d="M-68 -10.4 L24 -10.4 Q37 -10 46 -5 L-70 -5Z" fill="url(#cam)"/>' +
      '<path d="M-40 -10.4 V-5 M-12 -10.4 V-5 M12 -10.4 V-5" stroke="' + B + '" stroke-width=".8"/>' +
      // upper deck
      '<path d="M-62 -13 L-58 -22.5 L10 -22.5 Q26 -22 40 -13Z" fill="' + B + '"/>' +
      '<path d="M-54 -20.2 L8 -20.2 Q20 -19.8 30 -15.4 L-56 -15.4Z" fill="url(#cam)"/>' +
      '<path d="M-30 -20.2 V-15.4 M-6 -20.2 V-15.4" stroke="' + B + '" stroke-width=".8"/>' +
      // bridge deck
      '<path d="M-48 -22.5 L-44 -30.5 L-4 -30.5 Q8 -30 20 -22.5Z" fill="' + B + '"/>' +
      '<path d="M-40 -28.4 L-6 -28.4 Q4 -28 12 -24.4 L-42 -24.4Z" fill="url(#cam)"/>' +
      // sun deck with hard top
      '<path d="M-38 -30.5 L-36 -33 L-10 -33 L-4 -30.5Z" fill="' + C + '"/>' +
      '<path d="M-44 -38.5 L-6 -38.5 L-2 -36.6 L-44 -36.6Z" fill="' + B + '"/>' +
      '<path d="M-40 -36.6 V-33 M-10 -36.6 V-33" stroke="' + B + '" stroke-width="1"/>' +
      // radar mast and domes
      '<path d="M-30 -38.5 L-27 -47 L-17 -47 L-13 -38.5Z" fill="' + B + '"/>' +
      '<circle cx="-26" cy="-49.4" r="2.6" fill="' + B + '"/><circle cx="-18" cy="-49" r="2.1" fill="' + B + '"/>' +
      '<path d="M-22 -47 V-56 M-25 -53 H-19" stroke="' + B + '" stroke-width=".9" stroke-linecap="round"/><circle cx="-22" cy="-56.6" r="1" fill="#D4A040"/>' +
      // foredeck rail and aft deck rail
      '<path d="M48 -4.4 Q70 -6 90 -12" stroke="' + B + '" stroke-width=".7" fill="none" opacity=".8"/>' +
      '<path d="M-86 -2 V-6 H-78" stroke="' + B + '" stroke-width=".7" fill="none" opacity=".8"/>' +
      teknedeAd() + '</g></g>';
  }
  // the boat's name painted on the bow of the yacht (from the boat details), small but readable
  function teknedeAd() {
    const ad = String(S.set.name || "").trim().toLocaleUpperCase(K.loc);
    if (!ad) return "";
    const uzun = ad.length * 3.3 > 52;
    return '<text class="tad" x="64" y="2.6" text-anchor="end"' + (uzun ? ' textLength="52" lengthAdjust="spacingAndGlyphs"' : "") + '>' + esc(ad) + '</text>';
  }
  function selam() { const h = new Date().getHours(); return h < 5 ? t("İyi geceler") : h < 12 ? t("Günaydın") : h < 18 ? t("İyi günler") : t("İyi akşamlar"); }
  function anaSahne() {   // night-chart sea: compass rose, a motor yacht riding the waves, twinkling stars
    const dalga = (y, a, c) => '<path class="dl" d="M0 ' + y + ' ' + Array.from({ length: 8 }, (_, i) => 'Q' + (i * 200 + 50) + ' ' + (y - a) + ' ' + (i * 200 + 100) + ' ' + y + ' T' + (i * 200 + 200) + ' ' + y).join(" ") + ' V220 H0z" fill="' + c + '"/>';
    return '<svg class="sahne" viewBox="0 0 800 220" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">' +
      [[70, 40], [180, 22], [310, 52], [460, 30], [620, 18], [720, 58], [540, 70]].map(([x, y], i) => '<circle class="yildiz" style="--i:' + i + '" cx="' + x + '" cy="' + y + '" r="1.6"/>').join("") +
      '<g class="pusula" transform="translate(700 52)"><g class="don"><circle r="34" fill="none" stroke="currentColor" stroke-opacity=".45"/><circle r="26" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="1.5 3"/><path d="M0 -32 L5 -5 L32 0 L5 5 L0 32 L-5 5 L-32 0 L-5 -5Z" fill="currentColor" fill-opacity=".35"/><path d="M0 -32 L5 -5 L0 0 L-5 -5Z M32 0 L5 5 L0 0 L5 -5Z" fill="currentColor"/></g></g>' +
      '<g class="dalgalar">' + dalga(170, 10, "rgba(255,255,255,.06)") + '</g>' +
      anaYat() +
      '<g class="dalgalar on">' + dalga(188, 8, "rgba(255,255,255,.09)") + '</g>' +
      '<g class="dalgalar on2">' + dalga(204, 6, "rgba(14,39,64,.9)") + '</g></svg>';
  }
  function viewAna() {   // a welcome screen only: the lists and figures live in the journal
    const anim = !S._anaGoruldu; S._anaGoruldu = true;
    return '<div class="ana' + (anim ? " anim" : "") + '">' +
      '<section class="kahraman">' + anaSahne() + '<div class="kyazi"><span class="selam">' + esc(selam()) + (S.set.name ? " · " + esc(S.set.name) : "") + '</span><h1>' + esc(kaptan() ? t("{kaptan}, hoş geldiniz", { kaptan: kaptan() }) : t("Hoş geldiniz")) + '</h1><p>Yachting Master · ' + esc(t("Teknenin kasası, tek defterde.")) + '</p>' +
      (kaptan() ? "" : '<p class="kad"><button type="button" class="linkbtn" data-go="tekne" data-focus="opPrep">' + esc(t("Kaptan adını ekleyin")) + '</button></p>') +
      '<div class="btns"><button type="button" class="btn pri" data-go="list">' + esc(t("Jurnal’i aç")) + '</button><button type="button" class="btn acik" data-new>' + esc(t("Fiş ekle")) + '</button><button type="button" class="btn acik" data-addin>' + esc(t("Gelen para")) + '</button></div></div></section>' +
      '<section class="hakkinda"><h2>' + esc(t("Yachting Master hakkında")) + '</h2><p class="lead">' + esc(t("Yachting Master; yatlar, tekneler ve küçük işletmeler için hazırlanmış bir kasa defteridir. Harcamaları ve gelen parayı (donatan avansı, havale, EFT, nakit) fiş fotoğraflarıyla kaydeder, kasayı her fişte kendiliğinden hesaplar, ay sonunda imza alanlı PDF rapor ve Excel tablosu hazırlar.")) + '</p><div class="ozellikler">' +
      ANA_OZ.map(([ik, b, a], n) => '<div class="ozellik" style="--i:' + n + '"><span class="oik">' + anaIk(ik) + '</span><b>' + esc(t(b)) + '</b><span>' + esc(t(a)) + '</span></div>').join("") +
      '</div><p class="small anasurum">Yachting Master ' + esc(SURUM || "") + ' · yachtingmaster.com</p></section></div>';
  }
  /* ---------------- receipts page: the photos of the period chosen above ---------------- */
  function viewFisler() {
    const its = periodItems().filter(i => i.photo).sort(K.cmpEntry);
    const ad = S.period === "all" ? t("Tüm aylar") : monthLabel(S.period || curYM());
    let h = '<div class="panel fisbas"><div><h3>' + esc(t("{ay} fişleri", { ay: ad })) + '</h3><p class="small" style="margin:0">' +
      esc(its.length ? t("{n} fotoğraflı fiş · Dönemi yukarıdan değiştirin.", { n: its.length }) : t("Bu dönemde fotoğraflı fiş yok. Fiş eklerken fotoğrafını çekin; burada aylara göre görünür.")) + '</p></div>' +
      (S.senk && S.senk.bagli ? '<p class="small fisdrive">' + esc(t("Google Drive’da da “Fişler” klasöründe aylara göre saklanır.")) + '</p>' : "") + '</div>';
    if (!its.length) return h;
    h += '<div class="fisizgara">' + its.map(i => '<figure class="fiskart"><button type="button" class="fisfoto" data-fisgor="' + esc(i.photo) + '" aria-label="' + esc(t("Fotoğrafı büyüt")) + '"><img loading="lazy" alt="" src="' + esc(fotoURL(i.photo)) + '"></button>' +
      '<figcaption><button type="button" class="linkbtn" data-edit="' + esc(i.id) + '"><b>' + esc(i.vendor || i.desc || "—") + '</b></button><span>' + esc(i.date ? dmy(i.date) : t("Tarihsiz")) + '</span><span class="ftut' + (isIn(i) ? " in" : "") + '">' + (isIn(i) ? "+ " : "") + tl(i.amount) + '</span></figcaption></figure>').join("") + '</div>';
    return h;
  }

  /* ---------------- Özet ---------------- */
  function viewSum() {
    const pits = periodItems(), outs = pits.filter(e => K.isOut(e) || K.isIade(e));
    const ixAll = K.kayitIndeksi(S.items), tot = K.sums(pits, ixAll).out;
    let h = eskiMod() ? '<p class="small eskinot" style="margin:0 0 12px">' + esc(K.eskiDefter(S.set, S.items) ? t("Hesaplar ve kartlar tanımlı değil: bütün harcamalar kasadan düşer. Kart ya da banka hesaplarınızı ekleyince kart harcamaları kasayı etkilemez.") : t("Eski kural: bütün harcamalar (nakit ve kart) kasadan düşer")) + '</p>' : '';
    if (eskiMod()) { const ntr = S.items.filter(e => K.isTr(e)).length; if (ntr) h += '<p class="small eskinot" style="margin:0 0 12px">' + esc(t("Bu defterde {n} transfer kaydı var; eski kuralda nakit kasa toplamına katılmaz.", { n: ntr })) + '</p>'; }
    if (!outs.length) h += '<div class="empty" style="margin-bottom:14px"><h3>' + esc(S.period === "all" ? t("Harcama yok") : t("{ay} için harcama yok", { ay: monthLabel(S.period) })) + '</h3><p>' + esc(t("Yukarıdan başka bir dönem seçin.")) + '</p></div>';
    else {
      const rows = K.catSplit(outs, ixAll), max = rows[0][1] || 1;
      h += '<div class="grid2p"><div class="panel"><h3>' + esc(t("Kategoriye göre harcama")) + '</h3>' + rows.map(([k, v]) => '<div class="cbar"><span class="n">' + esc(K.catLabel(k)) + '</span><span class="v">' + tl(v) + ' <span class="pc">' + K.pct(tot ? Math.round(v / tot * 100) : 0) + '</span></span><div class="track"><div class="fill" style="width:' + (v / max * 100).toFixed(1) + '%"></div></div></div>').join("") + '</div>';
      const oz = ozetFor(S.period || "all"), renk = { nakit: "var(--ok)", kart: "var(--accent)", banka: "var(--brass)", avans: "var(--muted)", diger: "var(--muted)" };
      const prow = Object.entries(oz.hesap).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(([id, v]) => [hesapAd(id), v, renk[K.hesapTur(S.set, id)] || "var(--muted)"]), pt = prow.reduce((a, x) => a + x[1], 0);
      const pm = Math.max(...prow.map(r => r[1]), 1);
      const bv = {}; outs.forEach(i => { const k = i.vendor || i.desc || "—"; bv[k] = r2((bv[k] || 0) + (+i.amount || 0) * (K.isIade(i) ? -1 : 1)); });
      const vr = Object.entries(bv).sort((a, b) => b[1] - a[1]).slice(0, 6), vm = vr.length ? vr[0][1] : 1;
      h += '<div><div class="panel"><h3>' + esc(t("Hesaba ve karta göre")) + '</h3>' + prow.map(([n, v, c]) => '<div class="cbar"><span class="n">' + esc(n) + '</span><span class="v">' + tl(v) + ' <span class="pc">' + K.pct(pt ? Math.round(v / pt * 100) : 0) + '</span></span><div class="track"><div class="fill" style="width:' + (v / pm * 100).toFixed(1) + '%;background:' + c + '"></div></div></div>').join("") + '</div>' +
        '<div class="panel"><h3>' + esc(t("En çok ödeme yapılan firmalar")) + '</h3>' + vr.map(([k, v]) => '<div class="cbar"><span class="n">' + esc(k) + '</span><span class="v">' + tl(v) + '</span><div class="track"><div class="fill" style="width:' + (v / vm * 100).toFixed(1) + '%;background:var(--brass)"></div></div></div>').join("") + '</div></div></div>';
    }
    const fs = K.fuelStats(pits);
    if (fs.fills.length) {
      h += '<div class="panel"><h3>' + esc(t("Yakıt defteri")) + '</h3><div class="kv"><div><span>' + esc(t("Toplam yakıt")) + '</span><b>' + (fs.lt ? esc(K.ltStr(fs.lt)) : "—") + '</b></div><div><span>' + esc(t("Yakıt tutarı")) + '</span><b>' + tl(fs.tot) + '</b></div><div><span>' + esc(t("Ortalama fiyat")) + '</span><b>' + (fs.avg ? esc(K.perL(fs.avg)) : "—") + '</b></div></div>' +
        '<div class="scroll"><table class="tbl"><thead><tr><th>' + esc(t("Tarih")) + '</th><th>' + esc(t("Firma")) + '</th><th class="r">' + esc(t("Litre")) + '</th><th class="r">' + esc(K.tp("₺/Lt")) + '</th><th class="r">' + esc(t("Tutar")) + '</th></tr></thead><tbody>' +
        fs.fills.map(e => '<tr><td>' + esc(dmy(e.date)) + '</td><td>' + esc(e.vendor || e.desc || "") + '</td><td class="r">' + (+e.lt > 0 ? esc(K.qty(e.lt)) : "—") + '</td><td class="r">' + (+e.lt > 0 ? num(e.amount / e.lt) : "—") + '</td><td class="r">' + tl(e.amount) + '</td></tr>').join("") +
        '</tbody></table></div>' + (fs.fills.some(e => !(+e.lt > 0)) ? '<p class="lead" style="margin:8px 0 0;font-size:13px">' + esc(t("Litresi girilmemiş yakıt fişleri ortalamaya katılmaz. Fişe dokunup litreyi ekleyebilirsiniz.")) + '</p>' : "") + '</div>';
    }
    const end = S.period === "all" ? curYM() : S.period; const ms = []; for (let k = 11; k >= 0; k--) ms.push(addMonth(end, -k));
    const mv = ms.map(m => K.sums(S.items.filter(i => (i.date || "").slice(0, 7) === m), ixAll).out);
    const mmax = Math.max(...mv, 0);
    if (mmax > 0) {
      const en = K.lang === "en";
      const kisa = K.lang === "tr" || en ? null : new Intl.NumberFormat(K.loc, { notation: "compact", maximumFractionDigits: 1 });
      const short = v => { const a = Math.abs(v); return kisa ? kisa.format(v) : a >= 1e6 ? (en ? (v / 1e6).toFixed(1) : (v / 1e6).toFixed(1).replace(".", ",")) + "M" : a >= 1e4 ? Math.round(v / 1e3) + (en ? "K" : "B") : Math.round(v).toLocaleString(en ? "en-GB" : "tr-TR"); };
      h += '<div class="panel"><h3>' + esc(t("Aylık harcama · son 12 ay")) + '</h3><div class="months">' + ms.map((m, ix) => { const v = mv[ix]; return '<div class="mcol' + (m === end ? " cur" : "") + '" title="' + esc(monthLabel(m) + ": " + tl(v)) + '">' + (v > 0 ? '<span class="bv">' + short(v) + '</span>' : "") + '<div class="b" style="height:calc(' + (v / mmax * 100).toFixed(1) + '% - 16px)"></div></div>'; }).join("") + '</div><div class="mlbl">' + ms.map(m => '<span>' + esc(shortMon(m)) + '</span>').join("") + '</div></div>';
    }
    return h;
  }

  /* ---------------- Ayarlar ve yedek ---------------- */
  const FIELDS = [["date", "Tarih"], ["vendor", "Firma"], ["desc", "Açıklama"], ["out", "Harcama"], ["in", "Gelen para"], ["pay", "Ödeme şekli"], ["cat", "Kategori"], ["note", "Not"], ["cur", "Para birimi"]];
  // one page per menu item; "tum" (all sections together) is used only by the tests
  const SAYFA_ADI = () => ({ ana: "", list: t("Jurnal"), fisler: t("Fiş fotoğrafları"), hesabim: MAGAZA() ? t("Hesabım") : t("Hesabım ve abonelik"), sum: t("Özet"), rapor: t("Raporlar"), tekne: t("Tekne bilgileri"), hesaplar: t("Hesaplar ve kartlar"), hesap: t("Google hesabı ve eşitleme"), excel: t("Excel’den içe aktar"), yedek: t("Yedekler"), ayar: t("Ayarlar"), yonetim: t("Yönetim merkezi"), tum: t("Ayarlar"), tekneler: t("Tekneler"), sirket: t("Şirket paneli") });
  function viewIO(bolum) {
    const st = S.set, tum = bolum === "tum";
    const P = {};
    let h = '<div class="panel"><h3>' + esc(t("Dil · Language")) + '</h3><div class="seg langseg" role="radiogroup" aria-label="Dil / Language">' + K.DILLER.map(d => '<label lang="' + d + '"><input type="radio" name="lang" value="' + d + '"' + (K.lang === d ? " checked" : "") + '><span>' + esc(K.DIL_ADI[d]) + '</span></label>').join("") + '</div>' +
      '<p class="lead" style="margin:10px 0 0;font-size:13px">' + esc(t("Ekran, PDF rapor ve Excel tablosu seçilen dilde hazırlanır. Kayıtlarınız dil değişince değişmez. Tarih kutularının görünümü program bir sonraki açılışta yeni dile uyar.")) + '</p></div>';
    P.dil = h; h = "";
    P.hesap = senkPanel();
    h = '<div class="panel" id="tekPanel"><h3>' + esc(t("Tekne bilgileri")) + '</h3><p class="lead">' + esc(t("Defter adı ekranın üstünde ve raporlarda görünür. Hazırlayan ve onaylayan adları PDF raporun imza alanlarına yazılır.")) + '</p>' +
      '<div class="inline"><div class="field" style="flex-basis:100%"><label for="opName">' + esc(t("Tekne adı (ya da şirket, ev)")) + '</label><input id="opName" maxlength="80" value="' + esc(st.name || "") + '" placeholder="' + esc(t("Örn. M/Y Mavi Rüzgâr")) + '"></div>' +
      '<div class="field"><label for="opPrep">' + esc(t("Kaptan (raporu hazırlayan)")) + '</label><input id="opPrep" maxlength="80" value="' + esc(st.preparedBy || "") + '" placeholder="' + esc(t("Örn. Ad Soyad")) + '"></div>' +
      '<div class="field"><label for="opAppr">' + esc(t("Donatan (onaylayan)")) + '</label><input id="opAppr" maxlength="80" value="' + esc(st.approvedBy || "") + '" placeholder="' + esc(t("Örn. Ad Soyad (donatan ya da yetkilisi)")) + '"></div></div>' +
      '<div class="inline ayarsatir" style="margin-top:10px"><div class="field"><label for="opAmt">' + esc(K.tp("Başlangıç kasası (₺)")) + '</label>' + numBox("opAmt", st.opening != null ? num(st.opening) : "", 2, ' data-neg="1"') + ' placeholder="' + esc(num(0)) + '"><span class="help">' + esc(t("Defterin başladığı gün kasadaki para")) + '</span></div>' +
      '<div class="field"><label for="opDate">' + esc(t("Başlangıç tarihi")) + '</label><input id="opDate" type="date" value="' + esc(st.openingDate || "") + '"></div>' +
      '<div class="field"><label for="opLow">' + esc(K.tp("Kasa uyarı sınırı (₺)")) + '</label>' + numBox("opLow", num(+st.lowLimit || 0), 2) + '><span class="help">' + esc(t("Kasa bunun altına inince uyarır. 0 = kapalı")) + '</span></div>' +
      paraSecHTML("opPara") +
      '<button class="btn pri" id="saveOp">' + esc(t("Ayarları kaydet")) + '</button></div></div>' +
      '<div class="panel"><h3>' + esc(t("Kasa kuralı")) + '</h3><p class="lead">' + esc(eskiMod() ? t("Eski kural: bütün harcamalar (nakit ve kart) kasadan düşer") : t("Yeni kural: kart ve banka harcamaları nakit kasayı düşürmez")) + '</p><div class="btns" style="justify-content:flex-start"><button class="btn" id="kuralAc">' + esc(t("Kasa kuralını değiştir")) + '</button></div></div>';
    P.tekne = h;
    h = '<div class="panel" id="importPanel"><h3>' + esc(t("Excel’den içe aktar")) + '</h3>';
    if (!S.imp) h += '<label class="drop" id="drop" for="file" tabindex="0"><strong>' + esc(t("Fiş takip tablonuzu (.xlsx) seçin")) + '</strong><p>' + esc(WEB ? t("Dosyayı Dosyalar uygulamasından seçin. Aylık sayfaların hepsi birden okunur; defterde zaten olan fişler tekrar eklenmez.") : t("Dosyayı buraya sürükleyip bırakın ya da tıklayıp seçin. Aylık sayfaların hepsi birden okunur; defterde zaten olan fişler tekrar eklenmez.")) + '</p><span class="btn pri">' + esc(t("Dosya seç")) + '</span></label><input id="file" type="file" accept=".xlsx,.xlsm" hidden>';
    else h += viewImport();
    h += '</div>';
    P.excel = h; h = "";
    if (WEB) h += '<div class="panel" id="yedekPanel"><h3>' + esc(t("Kayıt yeri ve yedekler")) + '</h3><p class="lead">' + esc(t("Her değişiklik anında bu telefona kaydedilir ve her gün kendiliğinden bir yedek alınır. Uygulamayı ana ekrandan sildiğinizde ya da Safari’nin site verilerini temizlediğinizde telefondaki kayıtlar da silinir; Google Drive eşitlemesini açık tutun ya da ara ara yedek dosyası alın.")) + '</p>' +
      '<div class="btns" style="justify-content:flex-start"><button class="btn" id="backupNow">' + esc(t("Yedek dosyası al")) + '</button><label class="btn" for="restoreFile" style="cursor:pointer">' + esc(t("Yedekten geri yükle")) + '</label><input id="restoreFile" type="file" accept=".json,application/json" hidden>' + silinenBtn() + '</div>' + sifKopyaHTML() +
      '<p class="lead" style="margin:8px 0 0;font-size:13px">' + esc(t("Asıl fiş ve faturaları kâğıt ya da elektronik olarak ayrıca saklayın; programa fotoğraf eklemek, mevzuattaki saklama yükümlülüğünün (ör. VUK m. 253, TTK m. 82) yerine geçmez.")) + '</p></div>';
    else h += '<div class="panel" id="yedekPanel"><h3>' + esc(t("Kayıt yeri ve yedekler")) + '</h3><p class="lead">' + esc(t("Her değişiklik anında bu bilgisayara kaydedilir ve her gün kendiliğinden bir yedek alınır. Program kapanıp açıldığında kaldığı yerden devam eder.")) + '</p>' +
      '<div class="pathbox">' + esc(S.klasor || "") + '</div>' +
      '<div class="btns" style="justify-content:flex-start"><button class="btn" id="openFolder">' + esc(t("Klasörü aç")) + '</button><button class="btn" id="backupNow">' + esc(t("Şimdi yedek al")) + '</button><label class="btn" for="restoreFile" style="cursor:pointer">' + esc(t("Yedekten geri yükle")) + '</label><input id="restoreFile" type="file" accept=".json" hidden>' + silinenBtn() + '</div>' +
      '<p class="lead" style="margin:12px 0 0;font-size:13px">' + esc(t("Başka bilgisayara taşımak için bu klasörü USB belleğe kopyalayın. Yeni bilgisayarda programı kurup klasörü aynı yere (Belgeler) yapıştırın.")) + '</p>' +
      '<p class="lead" style="margin:8px 0 0;font-size:13px">' + esc(t("Asıl fiş ve faturaları kâğıt ya da elektronik olarak ayrıca saklayın; programa fotoğraf eklemek, mevzuattaki saklama yükümlülüğünün (ör. VUK m. 253, TTK m. 82) yerine geçmez.")) + '</p></div>';
    P.yedek = h;
    const k = st.kabul;
    h = '<div class="panel" id="hakPanel"><h3>' + esc(t("Hakkında ve yasal bilgiler")) + '</h3><p class="lead">' + esc(WEB
      ? t("Yachting Master {surum} (iPhone) · Kayıtlarınız bu telefonda durur; Google Drive eşitlemesini açarsanız kendi Google hesabınıza da kopyalanır. Uygulama yeni sürümü kendiliğinden alır. Kaldırmak için ana ekrandaki simgeye basılı tutup “Uygulamayı Sil”i seçin (telefondaki kayıtlar da silinir).", { surum: SURUM })
      : t("Yachting Master {surum} · Kayıtlarınız bu bilgisayarda durur; Google Drive eşitlemesini açarsanız kendi Google hesabınıza da kopyalanır. Kaldırmak için: Windows Ayarlar › Uygulamalar › Yachting Master › Kaldır (kayıtlarınız silinmez).", { surum: SURUM })) + '</p>' +
      (WEB ? "" : '<label class="check" style="margin:4px 0 10px"><input type="checkbox" id="guncelDenetim"' + (S.set.guncelleme !== false ? " checked" : "") + '> <span>' + esc(t("Yeni sürümleri kendiliğinden kontrol et (günde iki kez, yalnızca sürüm bilgisi indirilir)")) + '</span></label>' +
        '<div class="btns" style="justify-content:flex-start;margin-bottom:10px"><button class="btn sm" id="guncelNow">' + esc(t("Güncellemeleri şimdi kontrol et")) + '</button>' + (S.guncel && S.guncel.yeni ? '<button class="btn sm pri" id="guncelKur">' + esc(t("Yachting Master {surum} sürümüne güncelle", { surum: S.guncel.yeni.surum })) + '</button>' : "") + '</div>') +
      '<div class="btns" style="justify-content:flex-start"><button class="btn" id="openGuide">' + esc(t("Kullanım kılavuzu")) + '</button><button class="btn" data-legal="kosullar">' + esc(t("Kullanım Koşulları")) + '</button><button class="btn" data-legal="gizlilik">' + esc(t("Gizlilik Bildirimi")) + '</button><button class="btn" data-legal="lisanslar">' + esc(t("Üçüncü taraf lisansları")) + '</button><a class="btn" href="ocr/NOTICE.txt" target="_blank" rel="noopener">' + esc(t("Fiş okuma motoru lisansları")) + '</a></div>' +
      (k && k.tarih ? '<p class="lead" style="margin:12px 0 0;font-size:13px">' + esc(t("Kullanım Koşulları {tarih} tarihinde kabul edildi (sürüm {surum}).", { tarih: K.dateTime(new Date(k.tarih)), surum: k.surum || "" })) + '</p>' : "") +
      '<p class="lead" style="margin:6px 0 0;font-size:13px">' + esc(t("© 2026 Yachting Master geliştiricisi. Tüm hakları saklıdır.")) + '</p></div>';
    P.ayar = P.dil + h;
    if (tum) return P.ayar + P.hesap + P.tekne + P.excel + P.yedek;
    return P[bolum] || P.ayar;
  }

  /* ---------------- Hesaplar ve kartlar ---------------- */
  // the book has no accounts or cards yet: explain the old cash rule; the account rules start only when the user chooses them (and sees what changes)
  function viewHesaplarEski() {
    const et = K.kuralEtkisi(S.items, S.set);
    return '<div class="panel"><h3>' + esc(t("Hesaplar ve kartlar")) + '</h3><p class="lead">' + esc(t("Henüz hesap ya da kart tanımlamadınız; bütün harcamalar (nakit ve kart) kasadan düşer. Kart, banka ya da avans hesabı eklemek için önce yeni hesap kurallarına geçin: bundan sonra kart ve banka harcamaları nakit kasadan düşmez.")) + '</p>' +
      '<p class="small">' + esc(t("Kasa şimdi {simdi}; yeni kurallarla {sonra} olur.", { simdi: tl(et.eski), sonra: tl(et.yeni) })) + '</p>' +
      '<div class="btns" style="justify-content:flex-start;margin-top:10px"><button class="btn pri" id="yeniKuralGec">' + esc(t("Yeni hesap kurallarına geç")) + '</button></div></div>';
  }
  /* Kasa kuralı: the cash rule of the book is a setting (hesapKurali "eski" | "yeni"), chosen by the user and shown with its effect.
     The window opens from Ayarlar, from the Hesaplar page, and once a day for a book touched by 3.0.0 (cards/accounts, no choice yet). */
  const kuralAd = k => k === "yeni" ? t("Yeni kural") : t("Eski kural");
  function openKural(ilk) {
    const et = K.kuralEtkisi(S.items, S.set), simdiki = eskiMod() ? "eski" : "yeni", bu = simdiki === "eski" ? et.eski : et.yeni;
    const sec = (k, ad, ac) => {
      const sonra = k === "eski" ? et.eski : et.yeni, ayni = k === simdiki;
      const kap = !ayni && et.kapali.length ? '<p class="small">' + esc(t("Kapanmış aylar da değişir: {liste}", { liste: et.kapali.map(x => monthLabel(x.ay) + " " + tl(k === "eski" ? x.yeni : x.eski) + " " + (K.ok || "→") + " " + tl(k === "eski" ? x.eski : x.yeni)).join("; ") })) + '</p>' : "";
      const hs = k === "yeni" && !ayni ? (et.hesaplar.length ? '<p class="small">' + esc(t("Hesap bakiyeleri: {liste}", { liste: et.hesaplar.map(h => h.tur === "kart" && h.kalan < 0 ? t("{ad} {tutar} (borç)", { ad: hesapAd(h.id), tutar: tl(h.kalan) }) : t("{ad} {tutar}", { ad: hesapAd(h.id), tutar: tl(h.kalan) })).join("; ") })) + '</p>' : "") +
        (et.gelen.n ? '<p class="small" style="color:var(--red);font-weight:600">' + esc(t("{n} gelen para kaydı ({tutar}) hesapsız; yeni kuralda nakit kasaya girmiş sayılır. Havale/EFT ile bankaya girdiyse bu kayıtları düzenleyip banka hesabı seçin.", { n: et.gelen.n, tutar: tl(et.gelen.tutar) })) + '</p>' : "") +
        '<p class="small">' + esc(t("Eski kurala Ayarlar’dan istediğiniz zaman dönebilirsiniz.")) + '</p>' : "";
      return '<div class="panel" style="margin:10px 0"><h3 style="margin-top:0">' + esc(ad) + (ayni ? ' <span class="chip">' + esc(t("Şu an kullanılan kural")) + '</span>' : "") + '</h3><p class="small">' + esc(ac) + '</p>' +
        '<p><b>' + esc(ayni ? t("Kasa {tutar}", { tutar: tl(bu) }) : t("Kasa {simdi} → {sonra} olacak.", { simdi: tl(bu), sonra: tl(sonra) })) + '</b></p>' + hs + kap +
        '<button type="button" class="btn' + (ayni ? "" : " pri") + '" data-kural="' + k + '">' + esc(ayni ? t("Böyle kalsın") : t("Bu kuralı seç")) + '</button></div>';
    };
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" id="kuralForm" role="dialog" aria-modal="true" aria-labelledby="sh"><h3 id="sh">' + esc(t("Kasa kuralını seçin")) + '</h3>' +
      (ilk ? '<p class="small">' + esc(t("Bu defterde kart ya da hesap kayıtları var. Hangi kuralla hesaplanacağını seçin; seçmezseniz eski kural kullanılır ve bu soru yarın yeniden sorulur.")) + '</p>' : "") +
      sec("eski", t("Eski kural: bütün harcamalar (nakit ve kart) kasadan düşer"), t("Kalan kasa = açılış + gelen para − bütün harcamalar (nakit ve kart). Kayıtların hesap alanı ve transferler kasa toplamına katılmaz; 2.5.0 ile aynı sonucu verir.")) +
      sec("yeni", t("Yeni kural: kart ve banka harcamaları nakit kasayı düşürmez"), t("Her kayıt kendi hesabına yazılır; kasa yalnızca nakit hesapları gösterir. Hesapsız eski kayıtlar: kartla ödenen harcamalar kart hesabına, diğerleri ve gelen paralar nakit kasaya yazılır.")) +
      '<div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button></div></div></div></div>';
  }
  async function kuralYaz(k) {
    if (k !== "eski" && k !== "yeni") return;
    if (k === (eskiMod() ? "eski" : "yeni") && S.set.hesapKurali === k) { closeSheet(); return; }
    const once = S.set.hesapKurali; S.set.hesapKurali = k;
    try { await persistSettings(); closeSheet(); render(); toast(t("Kasa kuralı kaydedildi.")); }
    catch (e) { S.set.hesapKurali = once; if (once === undefined) delete S.set.hesapKurali; toast(e.message); }
  }
  // once per loaded book: a book in its 2.5.0 state is stamped "eski"; a book touched by 3.0.0 asks (at most once a day) and meanwhile shows the old rule
  function kuralDenetle() {
    if (S.set.hesapKurali === "eski" || S.set.hesapKurali === "yeni" || S.mode !== "live") return;
    const anahtar = S.tekne || "ana";
    S._kuralSorulan = S._kuralSorulan || {}; if (S._kuralSorulan[anahtar]) return;
    if (K.eskiDefter(S.set, S.items)) {
      S._kuralSorulan[anahtar] = true;
      S.set.hesapKurali = "eski"; persistSettings(true).catch(() => { delete S.set.hesapKurali; S._kuralSorulan[anahtar] = false; });
      return;
    }
    if (mustAccept() || modalOpen()) return;
    const bugun = todayISO(), kk = "kj_kural_sor_" + anahtar;
    try { if (localStorage.getItem(kk) === bugun) { S._kuralSorulan[anahtar] = true; return; } localStorage.setItem(kk, bugun); } catch (e) { }
    S._kuralSorulan[anahtar] = true; openKural(true);
  }
  function viewHesaplar() {
    if (eskiMod()) return viewHesaplarEski();
    const p = S.period || curYM(), tur = TUR_AD();
    const satir = h => {
      const all = K.hesapFor(S.items, S.set, h.id, "all"), kart = h.tur === "kart", harcama = ozetFor(p).hesap[h.id] || 0;
      const n = S.items.filter(e => K.hesapOf(e) === h.id || e.hedef === h.id).length;
      const durum = h.durum === "pasif" ? '<span class="chip">' + esc(t("Pasif")) + '</span>' : h.durum === "arsiv" ? '<span class="chip">' + esc(t("Arşivde")) + '</span>' : "";
      const limit = kart && +h.limit > 0 && p !== "all" ? '<span class="chip' + (harcama > +h.limit ? " neg" : "") + '">' + esc(t("Limit {tutar}", { tutar: tl(h.limit) })) + '</span>' : "";
      return '<li><button class="row hrow" data-hesap="' + esc(h.id) + '"><span class="t"><span class="ds">' + esc(hesapAdi(h)) + (h.sahip ? ' <small>· ' + esc(h.sahip) + '</small>' : "") + '</span><span class="mt"><span class="chip pay">' + esc(tur[h.tur] || h.tur) + '</span>' + (h.banka ? '<span>' + esc(h.banka) + '</span>' : "") + durum + limit + '<span>' + esc(t("{n} işlem", { n })) + '</span></span></span>' +
        '<span class="amtw"><span class="amt">' + (kart ? tl(harcama) : tl(all.kalan)) + '</span><span class="bal">' + esc(kart ? (p === "all" ? t("Toplam harcama") : t("{ay} harcaması", { ay: monthLabel(p) })) : t("Bakiye")) + '</span></span></button></li>';
    };
    const l = hesapListe(), akt = l.filter(h => h.durum !== "arsiv"), ars = l.filter(h => h.durum === "arsiv");
    let h = '<div class="panel"><h3>' + esc(t("Hesaplar ve kartlar")) + '</h3><p class="lead">' + esc(t("Nakit kasa, banka hesapları, kredi kartları ve personel avansları ayrı ayrı izlenir. Kartla yapılan harcama kartın hesabına yazılır; nakit kasadan düşmez. Kart numarasının yalnızca son 4 hanesi saklanır.")) + '</p>' +
      '<div class="btns" style="justify-content:flex-start;margin-bottom:10px"><button class="btn pri" id="hesapEkle">' + esc(t("Hesap / kart ekle")) + '</button><button class="btn" id="trEkle">' + esc(t("Transfer kaydet")) + '</button></div>' +
      '<ul class="rows">' + akt.map(satir).join("") + '</ul></div>';
    if (ars.length) h += '<div class="panel"><h3>' + esc(t("Arşivdeki hesaplar")) + '</h3><ul class="rows">' + ars.map(satir).join("") + '</ul></div>';
    return h;
  }
  function openHesap(id) {
    const x = id ? K.hesapBul(S.set, id) : null, v = x || { tur: "kart", ad: "", durum: "aktif" }, tur = TUR_AD(), nakit = v.id === "nakit";
    const kul = x ? S.items.some(e => K.hesapOf(e) === x.id || e.hedef === x.id) : false;
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><form class="sheet" id="hForm" role="dialog" aria-modal="true" aria-labelledby="sh" novalidate><h3 id="sh">' + esc(x ? hesapAdi(x) : t("Hesap / kart ekle")) + '</h3><div class="grid2">' +
      '<div class="field"><label for="h_tur">' + esc(t("Türü")) + '</label><select id="h_tur"' + (nakit ? " disabled" : "") + '>' + K.HESAP_TURLERI.map(k => '<option value="' + k + '"' + (v.tur === k ? " selected" : "") + '>' + esc(tur[k]) + '</option>').join("") + '</select></div>' +
      '<div class="field"><label for="h_ad">' + esc(t("Adı")) + '</label><input id="h_ad" maxlength="60" value="' + esc(x ? hesapAdi(x).replace(/ ··\d{4}$/, "") : "") + '" placeholder="' + esc(t("Örn. Kaptan kartı")) + '"></div>' +
      '<div class="field"><label for="h_sahip">' + esc(t("Sahibi / kullanan")) + '</label><input id="h_sahip" maxlength="60" value="' + esc(v.sahip || "") + '" placeholder="' + esc(t("Örn. Kaptan, hostes")) + '"></div>' +
      '<div class="field"><label for="h_banka">' + esc(t("Banka")) + '</label><input id="h_banka" maxlength="60" value="' + esc(v.banka || "") + '" placeholder="' + esc(t("İsteğe bağlı")) + '"></div>' +
      '<div class="field"><label for="h_son4">' + esc(t("Kartın son 4 hanesi")) + '</label><input id="h_son4" inputmode="numeric" maxlength="4" value="' + esc(v.son4 || "") + '" placeholder="1234"><span class="help">' + esc(t("Tam kart numarası, CVV ya da şifre yazmayın; saklanmaz.")) + '</span></div>' +
      '<div class="field"><label for="h_limit">' + esc(K.tp("Aylık harcama limiti (₺)")) + '</label>' + numBox("h_limit", +v.limit > 0 ? num(v.limit) : "", 2) + ' placeholder="' + esc(t("İsteğe bağlı")) + '"></div>' +
      (nakit ? '<p class="help full">' + esc(t("Nakit kasanın başlangıç tutarı “Tekne bilgileri” bölümünde.")) + '</p>' : '<div class="field"><label for="h_acilis">' + esc(K.tp("Başlangıç bakiyesi (₺)")) + '</label>' + numBox("h_acilis", v.acilis != null && v.acilis !== "" ? num(v.acilis) : "", 2, ' data-neg="1"') + ' placeholder="' + esc(num(0)) + '"></div>') +
      '<div class="field full"><label for="h_aciklama">' + esc(t("Açıklama")) + '</label><input id="h_aciklama" maxlength="200" value="' + esc(v.aciklama || "") + '"></div>' +
      (nakit ? "" : '<div class="full"><p class="seglbl" style="margin-bottom:4px">' + esc(t("Durum")) + '</p><div class="seg" role="radiogroup">' + [["aktif", t("Aktif")], ["pasif", t("Pasif")], ["arsiv", t("Arşivde")]].map(([k, l]) => '<label><input type="radio" name="h_durum" value="' + k + '"' + ((v.durum || "aktif") === k ? " checked" : "") + '><span>' + esc(l) + '</span></label>').join("") + '</div><span class="help">' + esc(t("Pasif ve arşivdeki hesaplar yeni kayıtlarda çıkmaz; eski kayıtları korunur.")) + '</span></div>') +
      '</div><div class="err-t" id="herr"></div><div class="acts">' + (x && !nakit && !kul ? '<button type="button" class="btn danger" id="hesapSilBtn" data-id="' + esc(x.id) + '">' + esc(t("Sil")) + '</button>' : "") + '<div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="submit" class="btn pri">' + esc(t("Kaydet")) + '</button></div></div></form></div>';
    S.hesapDuz = x ? x.id : null;
    setTimeout(() => { const f = $("#h_ad"), a = document.activeElement; if (f && !(a && a.closest && a.closest("#hForm"))) f.focus(); }, 30);
  }
  async function hesapKaydet() {
    const g = id => document.getElementById(id), err = g("herr");
    const ad = g("h_ad").value.trim(), son4 = g("h_son4").value.replace(/\s/g, ""), limit = toNum(g("h_limit").value), acilis = g("h_acilis") ? toNum(g("h_acilis").value) : NaN;
    if (!ad) { err.textContent = t("Hesaba bir ad verin."); g("h_ad").focus(); return; }
    if (son4 && !/^\d{4}$/.test(son4)) { err.textContent = t("Kart numarasının yalnızca son 4 hanesini yazın."); g("h_son4").focus(); return; }
    const l = hesapListe().map(h => Object.assign({}, h)), x = S.hesapDuz ? l.find(h => h.id === S.hesapDuz) : null;
    if (!isNaN(acilis) && Math.abs(acilis) > K.TUTAR_USTSINIR) { err.textContent = t("Başlangıç tutarı {sinir} değerini aşamaz.", { sinir: tutarSiniri() }); g("h_acilis").focus(); return; }   // F-19
    if (!x && l.length >= 60) { err.textContent = t("En fazla 60 hesap tanımlanabilir."); return; }
    const h = x || { id: "h" + newId(), sira: Math.max(0, ...l.map(y => +y.sira || 0)) + 1 };
    h.ad = x && VARS_AD[x.id] && ad === t(VARS_AD[x.id]) ? VARS_AD[x.id] : ad;
    if (h.id !== "nakit") h.tur = g("h_tur").value;
    h.sahip = g("h_sahip").value.trim(); h.banka = g("h_banka").value.trim(); h.son4 = son4; h.aciklama = g("h_aciklama").value.trim();
    h.limit = limit > 0 ? r2(limit) : null; if (h.id !== "nakit") h.acilis = isNaN(acilis) ? null : r2(acilis);
    const d = document.querySelector('input[name="h_durum"]:checked'); h.durum = h.id === "nakit" ? "aktif" : d ? d.value : "aktif";
    Object.keys(h).forEach(k => { if (h[k] === "" || h[k] == null) delete h[k]; });
    { const eng = K.hesapEngeli(S.set, x ? K.hesapBul(S.set, x.id) : null, h);   // a closed month is final: what its balances rest on is not changed under it
      if (eng) { err.textContent = engelMesaji(eng); return; } }
    if (!x) l.push(h);
    const once = S.set.hesaplar; S.set.hesaplar = l;
    try { await persistSettings(); closeSheet(); render(); toast(x ? t("Hesap güncellendi.") : t("Hesap eklendi: {ad}", { ad: hesapAdi(h) })); }
    catch (e) { S.set.hesaplar = once; err.textContent = e.message; }
  }
  async function hesapSilIslem(id) {
    if (S.items.some(e => K.hesapOf(e) === id || e.hedef === id)) { toast(t("Bu hesabın kayıtları var; silinemez, pasife alın ya da arşivleyin.")); return; }
    { const eng = K.hesapEngeli(S.set, K.hesapBul(S.set, id), null); if (eng) { toast(engelMesaji(eng)); return; } }   // a closed month: an account with an opening balance is not deleted under it
    const once = S.set.hesaplar; S.set.hesaplar = hesapListe().filter(h => h.id !== id);
    try { await persistSettings(); closeSheet(); render(); toast(t("Hesap silindi.")); } catch (e) { S.set.hesaplar = once; toast(e.message); }
  }

  /* ---------------- Excel import ---------------- */
  function viewImport() {
    const I = S.imp, P = I.parsed;
    let h = '<div class="stat">' + esc(t("Dosya:")) + ' <b>' + esc(I.name) + '</b></div>';
    if (I.sheets.length > 1) h += '<div class="field" style="max-width:340px"><label for="sheetSel">' + esc(t("Sayfa")) + '</label><select id="sheetSel"><option value="__all"' + (I.sheet === "__all" ? " selected" : "") + '>' + esc(t("Tüm sayfalar ({n})", { n: I.sheets.length })) + '</option>' + I.sheets.map(s => '<option' + (s === I.sheet ? " selected" : "") + '>' + esc(s) + '</option>').join("") + '</select></div>';
    if (I.sheet !== "__all") {
      h += '<div class="field" style="max-width:340px;margin-top:10px"><label for="hdrSel">' + esc(t("Başlık satırı")) + '</label><select id="hdrSel">' + I.raw.slice(0, 25).map((r, ix) => '<option value="' + ix + '"' + (ix === I.hdr ? " selected" : "") + '>' + esc(t("{n}. satır: {ozet}", { n: ix + 1, ozet: (r || []).filter(x => x != null && x !== "").slice(0, 4).join(" · ").slice(0, 60) })) + '</option>').join("") + '</select></div>';
      const cols = I.headers.map((c, ix) => '<option value="' + ix + '">' + esc(c || t("Sütun {n}", { n: ix + 1 })) + '</option>').join("");
      h += '<p class="lead" style="margin:14px 0 0">' + esc(t("Sütunları tahmin ettim, gerekirse düzeltin.")) + '</p><div class="maps">' + FIELDS.map(([k, l]) => '<div class="field"><label for="map_' + k + '">' + esc(t(l)) + '</label><select id="map_' + k + '" data-map="' + k + '"><option value="-1">' + esc(t("— yok —")) + '</option>' + cols + '</select></div>').join("") + '</div>';
    }
    const nOut = P.ok.filter(r => r.type === "out"), nIn = P.ok.filter(r => r.type === "in");
    h += '<div class="stat">' + esc(t("Eklenecek:")) + ' <b>' + esc(t("{n} harcama", { n: nOut.length })) + '</b> (' + tl(K.sums(nOut).out) + ') · <b>' + esc(t("{n} gelen para", { n: nIn.length })) + '</b> (' + tl(K.sums(nIn).in) + ')</div>';
    P.uyari.forEach(u => { h += '<div class="note warn"><span>' + esc(u) + '</span></div>'; });
    if (P.atlanan.length) h += '<div class="stat" style="color:var(--muted)">' + esc(P.atlanan.some(n => K.xlsSayfaTuru(n) === "fis") ? t("Kart, konsolide ve fiş sayfaları (aylık sayfalardaki kayıtların tekrarı ya da fotoğraf sayfası) okunmadı: {liste}.", { liste: P.atlanan.join(", ") }) : t("Kart ve konsolide sayfaları (aylık sayfalardaki kayıtların tekrarı) okunmadı: {liste}.", { liste: P.atlanan.join(", ") })) + '</div>';
    if (P.doviz) h += '<div class="note warn"><span>' + esc(t("{n} satır başka para biriminde ({kod}); defter {para}. Kur olmadan çevrilemeyeceği için bu satırlar içe aktarılmayacak. Onları fiş formundan kurla girin.", { n: P.doviz, kod: P.dovizKod, para: K.paraKodu() })) + '</span></div>';
    if (P.gecersizTarih && P.gecersizTarih.length) h += '<div class="note warn"><span>' + esc(t("{n} satır geçerli bir tarih taşımadığı için atlandı (satır numarası: tarih hücresi). Tarih gerçek bir gün olmalı ve 2000–2100 arasında olmalı: {liste}. Düzeltip dosyayı yeniden yükleyin; diğer satırlar aktarılabilir.", { n: P.gecersizTarih.length, liste: P.gecersizTarih.slice(0, 8).map(x => (x.sayfa && I.sheets.length > 1 ? x.sayfa + " " : "") + x.satir + ": " + x.deger).join("; ") + (P.gecersizTarih.length > 8 ? "…" : "") })) + '</span></div>';
    if (P.toplamAtla.length) h += '<div class="note warn"><span>' + esc(t("{n} satır toplam satırı sanılıp atlandı: {liste}. Gerçek kayıtsa firma ya da açıklama alanını doldurun (tarihi yoksa tarih sütununu da) ve dosyayı yeniden yükleyin.", { n: P.toplamAtla.length, liste: [...new Set(P.toplamAtla)].slice(0, 6).join(", ") + (new Set(P.toplamAtla).size > 6 ? "…" : "") })) + '</span></div>';
    if (P.dup || P.skip) h += '<div class="stat" style="color:var(--muted)">' + esc([P.dup ? t("{n} fiş zaten defterde, atlanacak.", { n: P.dup }) : "", P.skip ? t("{n} satır atlanacak: tutarı okunamadı ya da transfer satırı. Transfer satırları içe aktarılmaz.", { n: P.skip }) : ""].filter(Boolean).join(" ")) + '</div>';
    if (P.acilisOnce) h += '<div class="stat" style="color:var(--danger)">' + esc(t("{n} satır açılış tarihinden ({tarih}) önceye ait, atlanacak.", { n: P.acilisOnce, tarih: dmy(P.acilis) })) + '</div>';
    if (P.kapali) h += '<div class="stat" style="color:var(--danger)">' + esc(t("{n} satır kapatılmış bir döneme ait, atlanacak. Bu satırları eklemek için önce dönemi yeniden açın.", { n: P.kapali })) + '</div>';
    const kapaliAy = (S.set.closed || []).slice().sort()[0] || "";   // a closed month carried the cash on: the opening cash is not changed under it
    if (P.devir != null && kapaliAy) h += '<div class="note warn"><span>' + esc(t("{ay} dönemi kapatıldı. Önce dönemi yeniden açın.", { ay: monthLabel(kapaliAy) })) + '</span></div>';
    if (P.devir != null && P.oncekiKayit) h += '<div class="note warn"><span>' + esc(t("Defterde {tarih} tarihinden önce kayıtlar var; başlangıç kasasını bu tarihe ayarlarsanız bu kayıtlar iki kez sayılır. Bu yüzden kutu işaretsiz geldi.", { tarih: dmy(P.devirMonth + "-01") })) + '</span></div>';
    if (P.devir != null) h += '<label class="check" style="margin:10px 0"><input type="checkbox" id="setOp"' + (I.setOp ? " checked" : "") + (kapaliAy ? " disabled" : "") + '> <span>' + esc(t("Başlangıç kasasını {tutar} ({ay} devri) olarak ayarla", { tutar: tl(P.devir), ay: monthLabel(P.devirMonth) })) + (S.set.opening != null ? esc(" · " + t("şu an {tutar}", { tutar: tl(S.set.opening) })) : "") + '</span></label>';
    if (P.ok.length) h += '<div class="scroll" style="border:1px solid var(--line);border-radius:10px"><table class="pv"><thead><tr><th>' + esc(t("Tarih")) + '</th><th>' + esc(t("Firma")) + '</th><th>' + esc(t("Açıklama")) + '</th><th>' + esc(t("Kategori")) + '</th><th>' + esc(t("Ödeme")) + '</th><th style="text-align:end">' + esc(t("Harcama")) + '</th><th style="text-align:end">' + esc(t("Gelen")) + '</th></tr></thead><tbody>' + P.ok.slice(0, 10).map(r => '<tr><td class="mono">' + dmy(r.date) + '</td><td>' + esc(r.vendor) + '</td><td>' + esc(r.desc) + '</td><td>' + esc(K.catLabel(r.cat)) + '</td><td>' + esc(K.payName(r.pay)) + '</td><td class="r">' + (r.type === "out" ? tl(r.amount) : "") + '</td><td class="r g">' + (r.type === "in" ? tl(r.amount) : "") + '</td></tr>').join("") + '</tbody></table></div><p class="lead" style="margin:6px 0 0;font-size:13px">' + esc((P.ok.length > 10 ? t("İlk 10 satır gösteriliyor.") + " " : "") + t("Kategoriler firma adından tahmin edildi; sonra fişe dokunup değiştirebilirsiniz.")) + '</p>';
    const can = (P.ok.length || (P.devir != null && I.setOp)) && !I.busy;
    h += '<div class="btns" style="justify-content:flex-start;margin-top:16px"><button class="btn pri" id="doImport"' + (can ? "" : " disabled") + '>' + esc(I.busy ? t("Aktarılıyor…") : P.ok.length ? t("{n} kaydı ekle", { n: P.ok.length }) : t("Kasayı ayarla")) + '</button><button class="btn" id="cancelImport"' + (I.busy ? " disabled" : "") + '>' + esc(t("Vazgeç")) + '</button></div>';
    return h;
  }
  const t1904 = () => !!(S.imp && S.imp.wb && S.imp.wb.Tarih1904);   // a workbook that counts dates from 1904 (Excel for Mac)
  const toISO = v => K.xlsTarih(v, t1904());   // the importer's date rule lives in hesap.js (K.xlsTarih, K.xlsSatirTarihi): a real day, 2000-2100, as for a saved entry
  const GUESS = {
    date: [/tarih/, /date/],
    vendor: [/şirket|sirket|firma|tedarik|vendor|supplier|company|payee/, /mağaza|magaza|nereden|satıcı|satici|yer$|shop|store|merchant/],
    desc: [/açıklama|aciklama/, /description|detay|kalem|item|ürün|urun|hizmet|details/],
    out: [/harcama|expense/, /tutar|amount|gider|bedel|ücret|ucret|fiyat|price|cost|spent|debit/],
    in: [/gelen|cash in|money in/, /gelir|tahsilat|giriş|giris|income|received|deposit/],
    pay: [/ödeme|odeme|payment|hesap \/ kart|account \/ card/, /nakit|kart|şekli|sekli|method|hesap|account/],
    cat: [/kategori|category/, /tür$|tip$|grup|type$/],
    note: [/^not\b|notlar|note|remark|comment/],
    cur: [/para birimi|döviz|doviz|currency|^cur$|^ccy$/]
  };
  const hdrLower = x => String(x ?? "").toLocaleLowerCase("tr").trim();
  const anyRe = (re, x) => { const s = String(x ?? "").trim(); return !!s && (re.test(s.toLocaleLowerCase("tr")) || re.test(s.toLocaleLowerCase("en"))); };
  // headers → column of each field. First the words of the export in all seven languages (hesap.js xlsAlan), then the looser Turkish / English patterns.
  function guessMap(headers) {
    const used = new Set(), map = {};
    for (const [k] of FIELDS) map[k] = -1;
    headers.forEach((h, i) => { const k = K.xlsAlan(h); if (k === "yok") used.add(i); else if (k && map[k] === -1) { map[k] = i; used.add(i); } });
    for (const [k] of FIELDS) { if (map[k] > -1) continue; outer: for (const re of GUESS[k]) { for (let i = 0; i < headers.length; i++) { if (!used.has(i) && anyRe(re, headers[i])) { map[k] = i; used.add(i); break outer; } } } }
    return map;
  }
  // the month sheets of an export of this program have a fixed layout (row 7: date, company, description, expense, cash in, account, category, cash effect, note): a column the words did not find is read from there
  const KJ_DUZEN = { date: 0, vendor: 1, desc: 2, out: 3, in: 4, pay: 5, cat: 6, note: 8 };
  function mapFor(name, raw, hdr) {
    const headers = headersOf(raw, hdr), map = guessMap(headers), wb = S.imp && S.imp.wb;
    if (wb && wb.Dil && hdr === 6 && headers.length >= 9 && K.xlsSayfaTuru(name) === "ay") {
      const used = new Set(Object.values(map));
      for (const [k, i] of Object.entries(KJ_DUZEN)) if (map[k] === -1 && !used.has(i)) { map[k] = i; used.add(i); }
    }
    return map;
  }
  function detectHeader(raw) { let best = 0, bs = -1; raw.slice(0, 25).forEach((r, ix) => { const cells = (r || []).filter(x => typeof x === "string" && x.trim()); const hits = cells.filter(c => K.xlsAlan(c) || Object.values(GUESS).some(a => a.some(re => anyRe(re, c)))).length; const sc = hits * 3 + (cells.length > 1 ? cells.length : 0); if (sc > bs) { bs = sc; best = ix; } }); return best; }
  function headersOf(raw, hdr) { const r = raw[hdr] || []; const w = Math.max(0, ...raw.slice(hdr, hdr + 60).map(x => (x || []).length)); return Array.from({ length: w }, (_, i) => r[i] != null ? String(r[i]).trim() : ""); }
  function sheetPeriod(raw) { for (let r = 0; r < Math.min(raw.length, 10); r++) for (const v of raw[r] || []) { if (typeof v === "number" && v > 30000 && v < 80000) { const d = toISO(v); if (d) return d.slice(0, 7); } } return null; }
  const keyOf = i => (i.type || "out") + "|" + (i.date || "") + "|" + (+i.amount || 0).toFixed(2) + "|" + hdrLower(i.vendor) + "|" + hdrLower(i.desc);
  // the account a card payment of the import goes to: the book's card account (id "kart" or the first active card); none at all → "kart", which the book reads as a card too
  const kartHesapId = () => { const l = K.hesaplar(S.set).filter(h => h.tur === "kart" && h.durum === "aktif"); return (l.find(h => h.id === "kart") || l[0] || { id: "kart" }).id; };
  const KART_RE = /kart|kredi|card|\bpos\b|carte|carta|tarjeta|cr[eé]dit|πιστωτικ|κάρτα|κάρτες/, NAKIT_RE = /nakit|cash|peşin|caisse|esp[eè]ces|cassa|contanti|caja|efectivo|kasse|bargeld|μετρητ|ταμείο/, HAVALE_RE = /havale|eft|transfer|virement|bonifico|transferencia|überweisung|μεταφορά/;
  const kartHesaplari = () => K.hesaplar(S.set).filter(h => h.tur === "kart" && h.durum === "aktif");
  function hesapUyar(acc, ad) { const k = String(ad ?? "").trim().slice(0, 40); (acc.hesapUyari = acc.hesapUyari || {})[k] = ((acc.hesapUyari || {})[k] || 0) + 1; }
  const hesapCoz = pr => { const m = K.xlsHesapEsle(S.set, pr); return m ? { h: m.h, belirsiz: m.belirsiz } : {}; };
  function parseSheet(raw, hdr, M, acc) {
    let lastDate = null;
    const cell = (row, k) => M[k] > -1 ? row[M[k]] : null;
    // the currency of a row: its currency column, a symbol or code in the amount ("100 €"), or the amount column's header ("Harcama (€)")
    const bas = raw[hdr] || [], PB = K.paraKodu();
    const basPara = k => M[k] > -1 ? K.paraTani(bas[M[k]]) : "";
    const satirPara = row => K.paraTani(cell(row, "cur")) || (typeof cell(row, "out") === "string" ? K.paraTani(cell(row, "out")) : "") || (typeof cell(row, "in") === "string" ? K.paraTani(cell(row, "in")) : "") || basPara("out") || basPara("in");
    for (let r = hdr + 1; r < raw.length; r++) {
      const row = raw[r]; if (!row || !row.some(x => x != null && x !== "")) continue;
      const firstTxt = row.find(x => typeof x === "string" && x.trim()) || "";
      const outV = K.toNum(cell(row, "out")), inV = K.toNum(cell(row, "in"));
      const satirTuru = K.xlsSatirTuru(firstTxt);
      if (row.some(K.xlsOdemeTransferMi)) { acc.skip++; continue; }   // a payment / transfer between accounts (Kartlar sheet): never an expense or a refund
      if ((satirTuru === "devir" || anyRe(/devir|brought forward|carried forward|opening balance/, firstTxt)) && !toISO(cell(row, "date"))) { const v = !isNaN(inV) ? inV : outV; if (!isNaN(v) && Math.abs(v) > K.TUTAR_USTSINIR) { acc.devirAsan = String(!isNaN(inV) ? cell(row, "in") : cell(row, "out")).slice(0, 24); continue; } if (!isNaN(v) && acc.devirRaw == null) acc.devirRaw = v; continue; }   // F-19: an opening line above the ceiling (an IBAN in the amount column) is never an opening: skipped and said
      const duzTxt = String(firstTxt).replace(/\d{1,4}[-./]\d{1,2}[-./]\d{1,4}/g, " ").replace(/[\s:·\-–()]+$/, "").trim(), tarihli = !!toISO(cell(row, "date"));
      const bos = k => M[k] < 0 || String(cell(row, k) ?? "").trim() === "";
      // a totals row: a totals label with no date in the row; skipped. With a date in the row it is a record ("Total Energies Bodrum", a company called "Total" with its description),
      // except in a file this program did not write when the label has the date inside it ("Toplam 30.11.2026") or the row has neither description nor category (a dated "Ara toplam").
      // In this program's own export no dated row is ever a totals row.
      const toplamGibi = satirTuru === "toplam" || anyRe(/^(genel )?toplam|^kalan kasa|^ara toplam|^total|^subtotal|^cash on hand|^balance|krem renkli|dönem kapandı|^period closed/, firstTxt);
      const tarihliToplam = tarihli && !acc.bizim && K.xlsToplamEtiketi(duzTxt) && (duzTxt !== String(firstTxt).trim() || (bos("desc") && bos("cat")));
      if (toplamGibi && (!tarihli || tarihliToplam)) {
        // a plain undated totals label is skipped without a word; anything else that looked like one is counted and shown, with its amount
        if (!K.xlsToplamEtiketi(firstTxt) || tarihli) { const tv = !isNaN(outV) && outV ? outV : !isNaN(inV) ? inV : NaN; (acc.toplamAtla = acc.toplamAtla || []).push(String(firstTxt).trim() + (isNaN(tv) ? "" : " " + tl(tv))); }
        continue;
      }
      const vendor = String(cell(row, "vendor") ?? "").trim(), desc = String(cell(row, "desc") ?? "").trim();
      let type, amount;
      if (!isNaN(outV) && outV < 0) { type = "iade"; amount = outV; }   // a refund is written as a negative expense
      else if (!isNaN(outV) && outV !== 0) { type = "out"; amount = outV; } else if (!isNaN(inV) && inV !== 0) { type = "in"; amount = inV; } else { if (vendor || desc) acc.skip++; continue; }
      if (Math.abs(amount) > K.TUTAR_USTSINIR) { (acc.gecersizTutar = acc.gecersizTutar || []).push({ satir: r + 1, sayfa: acc.ad || "", deger: String(cell(row, "out") !== "" && cell(row, "out") != null ? cell(row, "out") : cell(row, "in")).slice(0, 24) }); continue; }   // F-5: an amount above the ceiling (an IBAN in the amount column): the row is skipped and listed, the rest is imported
      const rp = satirPara(row);
      if (rp && rp !== PB) { acc.doviz = (acc.doviz || 0) + 1; acc.dovizKod = acc.dovizKod || rp.replace(/^\?/, ""); continue; }   // "?¥": a currency the book cannot hold   // never booked 1:1 in another currency
      const rawDate = cell(row, "date"), sd = K.xlsSatirTarihi(rawDate, lastDate, t1904());
      // a date cell that holds something that is not a date (31.02.2026, 1995, an Excel serial of another century): the row is skipped and listed, never a wrong day;
      // an EMPTY date cell keeps the date of the row above, as before
      if (sd.atla) { (acc.gecersizTarih = acc.gecersizTarih || []).push({ satir: r + 1, sayfa: acc.ad || "", deger: String(rawDate).slice(0, 30) }); continue; }
      let date = sd.tarih; if (date) lastDate = date;
      let note = String(cell(row, "note") ?? "").trim();
      if (typeof rawDate === "string" && /\d\s*[-–]\s*\d/.test(rawDate) && !note) note = t("Tarih: {tarih}", { tarih: rawDate.trim() });
      const cat = type === "in" ? "" : (K.catKey(String(cell(row, "cat") ?? "").trim()) || K.guessCat(vendor, desc));
      const pr = cell(row, "pay");
      const xo = K.xlsOdeme(pr);   // an export of this program ends the account with " · <how it was paid>", in its own language
      const ac = hesapCoz(pr);
      const payIn = xo ? (xo === "kart" ? "" : xo) : anyRe(/eft/, pr) ? "eft" : anyRe(/havale|transfer|banka|bank/, pr) ? "havale" : anyRe(/nakit|cash|peşin/, pr) ? "nakit" : "";
      let pay, hesap = "";
      if (ac.h) {   // the cell names one of the book's accounts: account and type come from there, in any language
        hesap = ac.h.id === "nakit" ? "" : ac.h.id;
        pay = type === "in" ? payIn : ac.h.tur === "kart" ? "kart" : ac.h.tur === "nakit" ? "nakit" : "";
        if (ac.belirsiz) hesapUyar(acc, pr);
      } else if (type === "in") { pay = payIn; }
      else if (xo) { pay = xo === "havale" || xo === "eft" ? "" : xo; }
      else if (!String(pr ?? "").trim()) { pay = ""; }
      else if (KART_RE.test(hdrLower(pr))) { pay = "kart"; if (kartHesaplari().length > 1) hesapUyar(acc, pr); }   // last resort: the words of the seven languages
      else if (NAKIT_RE.test(hdrLower(pr))) { pay = "nakit"; }
      else { pay = ""; if (!HAVALE_RE.test(hdrLower(pr))) hesapUyar(acc, pr); }   // a name nobody knows (a bank account, "Garanti Bonus"): said out loud, not guessed
      const rec = { type, date: date || todayISO(), vendor, desc, cat, amount: r2(Math.abs(amount)), note };
      if (pay) rec.pay = pay;
      if (eskiMod()) { /* old cash rule: the book has no accounts; the entry keeps its way of paying (pay) and no `hesap` */ }
      else if (pay === "kart" && type !== "in") rec.hesap = hesap || kartHesapId();   // an expense AND a refund on a card belong to the card account, not the cash box
      else if (hesap) rec.hesap = hesap;
      if (cat === "Yakıt") { const lt = K.parseLt(desc + " " + note); if (lt > 0) rec.lt = lt; }
      acc.rows.push(rec);
      if (date && (!acc.minDate || date < acc.minDate)) acc.minDate = date;
    }
  }
  // what the reader could not use of a sheet, said out loud: never a silent shortfall
  function sheetUyari(name, raw, hdr, M, uyari) {
    if (!raw.slice(hdr + 1).some(r => r && r.some(x => x != null && x !== ""))) return;
    if (M.out < 0 && M.in < 0) { uyari.push(t("“{sayfa}” sayfasında tutar sütunu (Harcama ya da Gelen para) tanınmadı; bu sayfadan kayıt alınmayacak. Sayfayı tek tek seçip sütunları elle eşleyebilirsiniz.", { sayfa: name })); return; }
    const kullanilan = new Set(Object.values(M)), tanimsiz = [];
    headersOf(raw, hdr).forEach((h, i) => { if (h && !kullanilan.has(i) && K.xlsAlan(h) !== "yok" && !tanimsiz.includes(h)) tanimsiz.push(h); });
    if (tanimsiz.length) uyari.push(t("“{sayfa}” sayfasındaki şu sütun başlıkları tanınmadı ve okunmadı: {liste}.", { sayfa: name, liste: tanimsiz.slice(0, 6).join(", ") + (tanimsiz.length > 6 ? "…" : "") }));
  }
  function runParse() {
    const I = S.imp; const have = new Set(S.items.map(keyOf));
    const tum = I.sheet === "__all";
    // the card and consolidated sheets of an export repeat what the month sheets already hold; they are not read again
    // (only in a file this program exported, marked I.wb.Dil; somebody else's "Cards" or "Konsolide" sheet is read like any other, with a warning)
    const bizim = !!I.wb.Dil, kk = n => ["kart", "konsolide", "fis"].includes(K.xlsSayfaTuru(n));
    const sheets = tum ? I.sheets.filter(n => !bizim || !kk(n) || I.sheets.every(kk)) : [I.sheet];
    const atlanan = tum ? I.sheets.filter(n => !sheets.includes(n)) : [];
    if (!tum && bizim && kk(I.sheet)) {   // the card / consolidated sheet of this program's own export repeats the month sheets: refused, not read
      I.parsed = { ok: [], gecersizTarih: [], skip: 0, dup: 0, devir: null, devirMonth: null, kapali: 0, acilisOnce: 0, acilis: "", doviz: 0, dovizKod: "", uyari: [(K.xlsSayfaTuru(I.sheet) === "fis" ? t("“{sayfa}” sayfası ayrı içe aktarılamaz: Fişler sayfası yalnız fiş fotoğraflarını gösterir, kayıt içermez. Aylık sayfaları ya da “Tüm sayfalar”ı seçin.", { sayfa: I.sheet }) : t("“{sayfa}” sayfası ayrı içe aktarılamaz: Kartlar ve Konsolide sayfaları aylık sayfalardaki kayıtların tekrarıdır. Aylık sayfaları ya da “Tüm sayfalar”ı seçin.", { sayfa: I.sheet }))], atlanan: [], toplamAtla: [] };
      I.setOp = false; return;
    }
    const all = []; let skip = 0, devir = null, devirMonth = null, devirKey = null, doviz = 0, dovizKod = "";
    const uyari = [], toplamAtla = [], hesapUyari = {}, gecersizTarih = [];
    if (tum && !bizim) I.sheets.filter(kk).forEach(n => uyari.push(t("“{sayfa}” sayfası bu programın dışa aktardığı dosyadan olmadığı için okunuyor. Aynı kayıtlar başka sayfalarda da varsa iki kez eklenebilir; önizlemeyi kontrol edin.", { sayfa: n })));
    if (I.wb.Atlanan && I.wb.Atlanan.length) uyari.push(t("Dosyadaki şu sayfalar okunamadı ve atlandı: {liste}.", { liste: I.wb.Atlanan.join(", ") }));
    sheets.forEach(name => {
      let raw, hdr, M;
      if (name === I.sheet) { raw = I.raw; hdr = I.hdr; M = I.map; } else { raw = I.wb.Sheets[name] || []; hdr = detectHeader(raw); M = mapFor(name, raw, hdr); }
      sheetUyari(name, raw, hdr, M, uyari);
      const acc = { rows: [], skip: 0, devirRaw: null, minDate: null, bizim, ad: name };
      parseSheet(raw, hdr, M, acc); skip += acc.skip; if (acc.gecersizTutar && acc.gecersizTutar.length) uyari.push(t("{n} satırın tutarı {sinir} sınırını aştığı için atlandı (satır numarası: tutar): {liste}. Düzeltip dosyayı yeniden yükleyin; diğer satırlar aktarılabilir.", { n: acc.gecersizTutar.length, sinir: tutarSiniri(), liste: acc.gecersizTutar.slice(0, 8).map(x => (tum ? x.sayfa + " " : "") + x.satir + ": " + x.deger).join("; ") + (acc.gecersizTutar.length > 8 ? "…" : "") })); gecersizTarih.push(...(acc.gecersizTarih || [])); all.push(...acc.rows); toplamAtla.push(...(acc.toplamAtla || [])); Object.entries(acc.hesapUyari || {}).forEach(([k, n]) => { hesapUyari[k] = (hesapUyari[k] || 0) + n; }); doviz += acc.doviz || 0; dovizKod = dovizKod || acc.dovizKod || "";
      if (acc.devirAsan) uyari.push(t("Excel’deki Devir satırı ({deger}) {sinir} sınırını aştığı için atlandı; başlangıç kasası olarak yazılmayacak.", { deger: (tum ? name + " " : "") + acc.devirAsan, sinir: tutarSiniri() }));
      if (acc.devirRaw != null) { const pm = sheetPeriod(raw) || (acc.minDate ? acc.minDate.slice(0, 7) : null); const k = pm || "9999"; if (devirKey == null || k < devirKey) { devirKey = k; devir = acc.devirRaw; devirMonth = pm || curYM(); } }
    });
    { const hl = Object.entries(hesapUyari); if (hl.length) uyari.push(t("{n} satırın hesabı defterdeki hesaplarla eşleştirilemedi ya da birden fazla hesapla eşleşti ({liste}); bu satırlar nakit kasaya ya da varsayılan karta yazılacak. Önizlemeyi kontrol edin; gerekirse önce hesabı ekleyip dosyayı yeniden yükleyin.", { n: hl.reduce((a, x) => a + x[1], 0), liste: hl.slice(0, 6).map(x => "“" + x[0] + "”").join(", ") + (hl.length > 6 ? "…" : "") })); }
    const ok = []; let dup = 0;
    all.forEach(r => { if (have.has(keyOf(r))) { dup++; return; } ok.push(r); });
    // entries already in the book that are older than the day the opening cash would be counted on: they would be counted twice, so the box does not come ticked
    const oncekiKayit = devir != null && S.items.some(e => e.date && e.date < devirMonth + "-01");
    if (I.setOp == null) I.setOp = devir != null && S.set.opening == null && !(S.set.closed || []).length && !oncekiKayit;
    // rows dated before the opening day are not added (the opening cash was counted on that day: they would be counted twice, K.degisiklikEngeli "acilis")
    const acilis = I.setOp && devir != null ? devirMonth + "-01" : S.set.openingDate || "";
    const sonra = acilis ? ok.filter(r => r.date >= acilis) : ok, acilisOnce = ok.length - sonra.length;
    const ka = K.kapaliAyikla(S.set, sonra);   // rows in a closed month are not added
    I.parsed = { ok: ka.acik, gecersizTarih, skip, dup, devir, devirMonth, kapali: ka.kapali.length, oncekiKayit, acilisOnce, acilis, doviz, dovizKod, uyari, atlanan, toplamAtla };
  }
  function loadSingle(name) { const I = S.imp; I.raw = I.wb.Sheets[name] || []; I.hdr = detectHeader(I.raw); I.headers = headersOf(I.raw, I.hdr); I.map = mapFor(name, I.raw, I.hdr); }
  async function handleFile(f) {
    if (!f) return;
    try {
      const wb = await api("api/excel-oku", { method: "POST", body: await f.arrayBuffer(), headers: { "Content-Type": "application/octet-stream" } });
      S.imp = { name: f.name, wb, sheets: wb.SheetNames, sheet: wb.SheetNames.length > 1 ? "__all" : wb.SheetNames[0], busy: false, setOp: null };
      if (S.imp.sheet !== "__all") loadSingle(S.imp.sheet);
      if (S.tab !== "tum") S.tab = "excel";
      runParse(); render();
      const p = $("#importPanel"); if (p) p.scrollIntoView({ block: "start", behavior: "smooth" });
    } catch (e) { toast(e.message || t("Dosya okunamadı.")); }
  }
  function syncMapSelects() { if (!S.imp || !S.imp.map) return; FIELDS.forEach(([k]) => { const el = document.getElementById("map_" + k); if (el) el.value = String(S.imp.map[k]); }); }
  async function doImport() {
    const I = S.imp; if (!I || I.busy) return; const rows = I.parsed.ok;   // (a second click after the screen closed does nothing)
    I.busy = true; render();
    try {
      const stamp = new Date().toISOString();
      const recs = rows.map((r, i) => Object.assign({ id: newId() + i.toString(36), createdAt: stamp, updatedAt: stamp, ord: i, src: "excel" }, r));
      if (recs.length) { await op({ islem: "toplu", kayitlar: recs }); S.items.push(...recs); }
      // only now, with the entries saved, the opening cash and its date (a failed import leaves every setting as it was, CT-41)
      if (I.setOp && I.parsed.devir != null && !(S.set.closed || []).length) {
        const once = { opening: S.set.opening, openingDate: S.set.openingDate };
        S.set.opening = I.parsed.devir; S.set.openingDate = I.parsed.devirMonth + "-01";
        try { await persistSettings(); }
        catch (e) {
          // the entries ARE saved: the screen closes (a second click would add them again) and the user is told what was not
          S.set.opening = once.opening; S.set.openingDate = once.openingDate;
          const lm = recs.map(r => r.date.slice(0, 7)).sort().pop();
          S.imp = null; S.tab = "list"; if (lm) S.period = lm; render();
          toast(t("Kayıtlar eklendi, açılış kasası kaydedilemedi: Ayarlar’dan kontrol edin."));
          return;
        }
      }
      const lastM = recs.map(r => r.date.slice(0, 7)).sort().pop();
      S.imp = null; S.tab = "list"; if (lastM) S.period = lastM; render();
      toast(t("{n} kayıt eklendi ve kaydedildi.", { n: recs.length }) + (I.parsed.kapali ? " " + t("{n} satır kapatılmış döneme ait olduğu için atlandı.", { n: I.parsed.kapali }) : ""));
    } catch (e) { I.busy = false; fail(e, t("İçe aktarılamadı")); }
  }

  /* ---------------- entry form ---------------- */
  function quickPicks(type) {
    const since = addMonth(curYM(), -6) + "-01";
    const m = new Map();
    S.items.filter(e => (e.type || "out") === type && (e.date || "") >= since).sort((a, b) => (a.createdAt || a.date || "").localeCompare(b.createdAt || b.date || "")).forEach(e => {
      const key = lower(e.vendor) + "|" + lower(e.desc);
      if (!lower(e.vendor) && !lower(e.desc)) return;
      const x = m.get(key) || { n: 0, last: e }; x.n++; x.last = e; m.set(key, x);
    });
    return [...m.values()].sort((a, b) => b.n - a.n || (b.last.date || "").localeCompare(a.last.date || "")).slice(0, 8).map(x => x.last);
  }
  function quickHTML(type) {
    const ps = quickPicks(type);
    if (type === "in") {
      const adlar = [...new Set([t("Donatan"), ...ps.map(e => e.vendor).filter(Boolean)])].slice(0, 6);
      return '<div class="quick"><span class="ql">' + esc(t("Kimden geldi? Dokunun, yazılsın")) + '</span>' + adlar.map(a => '<button type="button" class="qchip" data-kimden="' + esc(a) + '">' + esc(a) + '</button>').join("") + '</div>';
    }
    if (!ps.length) return "";
    return '<div class="quick"><span class="ql">' + esc(t("Sık kullanılanlar · dokunun, bilgiler dolsun")) + '</span>' + ps.map(e => '<button type="button" class="qchip" data-quick="' + esc(e.id) + '">' + esc(e.vendor || e.desc) + (e.vendor && e.desc ? ' <small>· ' + esc(e.desc) + '</small>' : "") + ' <small>' + esc(e.cur && e.cur !== "TRY" ? fx(e.fxAmount, e.cur) : tl(e.amount)) + '</small></button>').join("") + '</div>';
  }
  function lastPay(type) { const s = S.items.filter(e => isIn(e) && e.pay).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")); return s[0] ? s[0].pay : "havale"; }
  // How the money moved: a receipt is paid in cash or by card; money coming in arrives by bank transfer, EFT or cash.
  const PAYS = type => type === "in" ? [["havale", t("Havale")], ["eft", t("EFT")], ["nakit", t("Nakit")]] : [["nakit", t("Nakit")], ["kart", t("Kart")]];
  // where the money came from / went to: the account (cash box, a card, the bank…); money coming in also says how it arrived
  // eski mod (no accounts or cards defined): as in 2.5.0 — how it was paid / how it arrived, never an account; an entry carries no `hesap`
  function payHTMLEski(type, payV, v) {
    const ops = PAYS(type === "in" ? "in" : "out"), sec = x => (ops.some(o => o[0] === x) ? x : "");
    const seg = (lbl, sel) => '<p class="seglbl" style="margin-bottom:4px">' + esc(lbl) + '</p><div class="seg" role="radiogroup" aria-label="' + esc(lbl) + '">' + ops.map(([x, l]) => '<label><input type="radio" name="pay" value="' + x + '"' + (sel === x ? " checked" : "") + '><span>' + esc(l) + '</span></label>').join("") + '</div>';
    if (type === "in") return seg(t("Nasıl geldi?"), sec(payV) || lastPay("in"));
    if (type === "iade") return payHTMLIade(v);
    return seg(t("Nasıl ödendi?"), sec(payV) || sec(v.pay) || "nakit");
  }
  function payHTMLIade(v) {
    const son = S.items.filter(e => K.isOut(e) && (e.date || "") >= addMonth(curYM(), -6) + "-01").sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 80);
    return '<div class="field full"><label for="f_iadeOf">' + esc(t("Hangi harcamanın iadesi? (isteğe bağlı)")) + '</label><select id="f_iadeOf"><option value="">—</option>' + son.map(e => '<option value="' + esc(e.id) + '"' + (e.id === v.iadeOf ? " selected" : "") + '>' + esc(dmy(e.date) + " · " + (e.vendor || e.desc || "") + " · " + tl(e.amount)) + '</option>').join("") + '</select></div>';
  }
  function payHTML(type, payV, v) {
    v = v || {};
    if (eskiMod() && type !== "tr") return payHTMLEski(type, payV, v);
    const hs = v.hesap || (v.id ? K.hesapOf(v) : sonHesap(type));
    const sec = (id, lbl, val, haric) => '<div class="field full"><label for="' + id + '">' + esc(lbl) + '</label><select id="' + id + '">' + hesapSecenek(val, haric) + '</select></div>';
    if (type === "tr") {
      const hd = v.hedef || (hs === "nakit" ? "" : "nakit");
      return '<div class="grid2">' + sec("f_hesap", t("Nereden"), hs === hd ? "banka" : hs) + sec("f_hedef", t("Nereye"), hd || "nakit") + '</div>';
    }
    if (type === "iade") {
      const son = S.items.filter(e => K.isOut(e) && (e.date || "") >= addMonth(curYM(), -6) + "-01").sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 80);
      return sec("f_hesap", t("Para hangi hesaba döndü?"), hs) +
        '<div class="field full"><label for="f_iadeOf">' + esc(t("Hangi harcamanın iadesi? (isteğe bağlı)")) + '</label><select id="f_iadeOf"><option value="">—</option>' + son.map(e => '<option value="' + esc(e.id) + '"' + (e.id === v.iadeOf ? " selected" : "") + '>' + esc(dmy(e.date) + " · " + (e.vendor || e.desc || "") + " · " + tl(e.amount)) + '</option>').join("") + '</select></div>';
    }
    if (type === "in") {
      const ops = PAYS("in"); if (!ops.some(o => o[0] === payV)) payV = lastPay("in");
      return '<p class="seglbl" style="margin-bottom:4px">' + esc(t("Nasıl geldi?")) + '</p><div class="seg" role="radiogroup" aria-label="' + esc(t("Nasıl geldi?")) + '">' + ops.map(([x, l]) => '<label><input type="radio" name="pay" value="' + x + '"' + (payV === x ? " checked" : "") + '><span>' + esc(l) + '</span></label>').join("") + '</div>' +
        sec("f_hesap", t("Hangi hesaba girdi?"), v.id ? hs : (v.hesap || "nakit"));
    }
    return sec("f_hesap", t("Ödeme kaynağı (nakit, kart, banka…)"), hs);
  }
  const formMetin = type => type === "in"
    ? { kim: t("Kimden geldi (donatan)"), kimOrn: t("Örn. Donatan"), acOrn: t("Örn. Donatandan seyir avansı") }
    : type === "tr" ? { kim: t("Kim yaptı (isteğe bağlı)"), kimOrn: t("Örn. Kaptan"), acOrn: t("Örn. Bankadan kasaya nakit çekim") }
    : type === "iade" ? { kim: t("Firma"), kimOrn: t("Örn. marina, akaryakıt, tekne market"), acOrn: t("Örn. Hatalı yedek parça iadesi") }
    : { kim: t("Firma"), kimOrn: t("Örn. marina, akaryakıt, tekne market"), acOrn: t("Örn. Mazot, liman ücreti, kumanya") };
  const sheetTitle = (editing, inn, copy, type) => type === "tr" ? (editing ? t("Transferi düzenle") : t("Hesaplar arası transfer")) : type === "iade" ? (editing ? t("İadeyi düzenle") : t("İade kaydı")) : editing ? (inn ? t("Gelen parayı düzenle") : t("Fişi düzenle")) : (inn ? t("Gelen para ekle") : copy ? t("Fişi kopyala") : t("Yeni fiş"));
  const TURLER = () => [["out", t("Harcama")], ["in", t("Gelen para")], ["tr", t("Transfer")], ["iade", t("İade")]];
  // what a clean-up of a synchronised or restored entry replaced (date, currencies), shown so that the user can put the right value back
  function orijinalIpucu(e) {
    const o = e && e.temizlenen; if (!o || typeof o !== "object") return "";
    const l = [o.date ? t("Tarih") + " " + o.date : "", o.para ? t("Defter para birimi") + " " + o.para : "", o.cur ? t("Para birimi") + " " + o.cur : ""].filter(Boolean);
    return l.length ? '<p class="small" id="f_orijinal">' + esc(t("Temizlenmeden önceki değer: {liste}", { liste: l.join(", ") })) + '</p>' : "";
  }
  function openSheet(id, presetType, copyFrom) {
    if (mustAccept()) return;
    if (paraKartGerek() && !id) { if (!modalOpen()) paraKartDenetle(); return; }
    const it = id ? S.items.find(x => x.id === id) : null; if (id && !it) return;
    const src = it || copyFrom || null;
    const ym = S.period && S.period !== "all" ? S.period : curYM();
    const defDate = ym === curYM() ? todayISO() : (ym < curYM() ? ym + "-01" : todayISO());
    const v = src ? Object.assign({}, src) : { type: presetType || "out", vendor: "", desc: "", cat: "", amount: "", note: "" };
    if (!it) v.date = copyFrom ? todayISO() : defDate;
    const PB = K.paraKodu(), cur = K.CUR[v.cur] ? v.cur : PB;
    const amountShown = v.amount === "" ? "" : (cur !== PB && +v.fxAmount > 0 ? num(v.fxAmount) : num(v.amount));
    const hk = cur !== PB && !v.fxRate ? K.hatirlananKur(S.set, cur) : null;   // remembered rate of this book's currency, with its own date and source
    const rate = cur !== PB ? (v.fxRate || (hk && hk.kur) || "") : "";
    S.fxKaynak = cur === PB ? null : v.fxRate ? { kaynak: v.fxSource || "elle", tarih: v.fxDate || (v.fxSource ? "" : v.date || "") } : hk ? { kaynak: hk.kaynak, tarih: hk.tarih } : null;
    const payV = it ? (it.pay || "") : (v.pay || lastPay("in"));
    const fm = formMetin(v.type || "out");
    const vendors = [...new Set(S.items.map(i => i.vendor).filter(Boolean))].slice(0, 400);
    const ty = v.type || "out";
    const showLt = ty === "out" && (v.cat === "Yakıt" || +v.lt > 0 || K.guessCat(v.vendor, v.desc) === "Yakıt");
    S.ph = { id: it && it.photo || null, blob: null, preview: null, removed: false };
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><form class="sheet" id="form" role="dialog" aria-modal="true" aria-labelledby="sh" novalidate>' +
      '<h3 id="sh">' + esc(sheetTitle(!!it, v.type === "in", !!copyFrom, ty)) + '</h3>' +
      '<div id="quickBox">' + (it ? "" : quickHTML(v.type || "out")) + '</div>' +
      '<div class="seg turseg" role="radiogroup" aria-label="' + esc(t("Kayıt türü")) + '" style="margin-bottom:14px">' + TURLER().filter(x => !eskiMod() || x[0] !== "tr" || ty === "tr").map(([x, l]) => '<label><input type="radio" name="ty" value="' + x + '"' + (ty === x ? " checked" : "") + '><span>' + esc(l) + '</span></label>').join("") + '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label for="f_amount" id="amtLbl">' + esc(t("Tutar")) + '</label><div class="amtline">' + numBox("f_amount", amountShown, 2) + ' placeholder="' + esc(num(0)) + '"><select id="f_cur" class="cursel" aria-label="' + esc(t("Para birimi")) + '">' + K.PARALAR.map(c => '<option value="' + c + '"' + (c === cur ? " selected" : "") + '>' + esc(K.CUR[c].sym === c ? c : K.CUR[c].sym + ' ' + c) + '</option>').join("") + '</select></div></div>' +
      '<div class="field"><label for="f_date">' + esc(t("Tarih")) + '</label><input id="f_date" type="date" value="' + esc(v.date) + '"' + (it ? "" : ' data-varsayilan="' + esc(v.date) + '"') + '>' + orijinalIpucu(it) + '</div>' +
      '<div class="field full" id="rateWrap"' + (cur === PB ? " hidden" : "") + '><label for="f_rate" id="rateLbl">' + esc(K.tp("Kur (1 {cur} = ? ₺)", { cur })) + '</label>' + numBox("f_rate", K.dec(rate), K.KUR_ONDALIK) + ' placeholder="' + esc(t("Örn. 37,85")) + '"><div class="fxline" id="fxLine"></div><div class="fxline" id="fxResmi"></div></div>' +
      '<div class="field full"><label for="f_vendor" id="vendLbl">' + esc(fm.kim) + '</label><input id="f_vendor" list="vendlist" maxlength="120" autocomplete="off" value="' + esc(v.vendor) + '" placeholder="' + esc(fm.kimOrn) + '"><datalist id="vendlist">' + vendors.map(c => '<option value="' + esc(c) + '">').join("") + '</datalist></div>' +
      '<div class="field full"><label for="f_desc">' + esc(t("Açıklama")) + '</label><input id="f_desc" maxlength="200" autocomplete="off" value="' + esc(v.desc) + '" placeholder="' + esc(fm.acOrn) + '"></div>' +
      '<div class="field" id="catWrap"' + (ty === "in" || ty === "tr" ? " hidden" : "") + '><label for="f_cat">' + esc(t("Kategori")) + '</label><input id="f_cat" list="catlist" autocomplete="off" value="' + esc(K.catLabel(v.cat)) + '" placeholder="' + esc(t("Kendiliğinden önerilir")) + '"><datalist id="catlist">' + allCats().map(c => '<option value="' + esc(K.catLabel(c)) + '">').join("") + '</datalist></div>' +
      '<div class="field" id="ltWrap"' + (showLt ? "" : " hidden") + '><label for="f_lt">' + esc(t("Yakıt (litre)")) + '</label>' + numBox("f_lt", +v.lt > 0 ? K.qty(v.lt) : "", 2) + ' placeholder="' + esc(t("Örn. 900")) + '"><div class="fxline" id="ltLine"></div></div>' +
      '<div class="full" id="payWrap">' + payHTML(ty, payV, it || copyFrom ? v : null) + '</div>' +
      '<div class="field full"><label for="f_note">' + esc(t("Not")) + '</label><textarea id="f_note" maxlength="1000">' + esc(v.note) + '</textarea></div>' +
      '<div class="field full"><label>' + esc(t("Fiş fotoğrafı")) + ' <span style="font-weight:400">' + esc(t("(isteğe bağlı)")) + '</span></label><div class="ph" id="phBox">' + phBoxHTML() + '</div><div id="ocrDurum" aria-live="polite"></div></div>' +
      (it ? K.gecmis.formHTML(it, { hesapAd }) : "") +
      '</div><div class="err-t" id="ferr"></div>' +
      '<div class="acts">' + (it ? '<button type="button" class="btn danger" id="delBtn" data-id="' + esc(it.id) + '">' + esc(t("Sil")) + '</button><button type="button" class="btn" id="copyBtn" data-id="' + esc(it.id) + '">' + esc(t("Bugüne kopyala")) + '</button>' : "") + '<div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="submit" class="btn pri" id="saveBtn">' + esc(t("Kaydet")) + '</button></div></div>' +
      '</form></div>';
    S.editing = it ? it.id : null; S.catTouched = !!(src && src.cat);
    updFx(); updLt(); resmiKur();
    // put the cursor in the amount box, unless the user has already moved into the form
    setTimeout(() => { const f = document.getElementById("f_amount"), a = document.activeElement; if (f && !(a && a.closest && a.closest("#form"))) { f.focus(); f.select(); } }, 30);
  }
  function fillFrom(e) {
    const g = id => document.getElementById(id);
    const PB = K.paraKodu(), cur = K.CUR[e.cur] ? e.cur : PB;
    g("f_cur").value = cur;
    g("f_amount").value = cur !== PB && +e.fxAmount > 0 ? num(e.fxAmount) : num(e.amount);
    if (cur !== PB) { const hk = K.hatirlananKur(S.set, cur); g("f_rate").value = K.dec(hk ? hk.kur : e.fxRate || ""); S.fxKaynak = hk ? { kaynak: hk.kaynak, tarih: hk.tarih } : e.fxRate ? { kaynak: e.fxSource || "elle", tarih: e.fxDate || "" } : null; }
    g("f_vendor").value = e.vendor || ""; g("f_desc").value = e.desc || "";
    if (!isIn(e)) { g("f_cat").value = K.catLabel(e.cat); S.catTouched = !!e.cat; const hs = g("f_hesap"), id = K.hesapOf(e), h = K.hesapBul(S.set, id); if (hs && h && h.durum === "aktif") hs.value = id; g("f_lt").value = ""; }
    g("rateWrap").hidden = cur === PB;
    g("ltWrap").hidden = !(!isIn(e) && (e.cat === "Yakıt" || +e.lt > 0));
    updFx(); updLt(); resmiKur(); g("f_amount").focus(); g("f_amount").select();
  }
  function updFx() {
    const g = id => document.getElementById(id); if (!g("f_cur")) return;
    const PB = K.paraKodu(), cur = g("f_cur").value; g("rateWrap").hidden = cur === PB;
    g("amtLbl").textContent = t("Tutar ({sym})", { sym: K.paraSym(cur) });
    if (g("rateLbl")) g("rateLbl").textContent = K.tp("Kur (1 {cur} = ? ₺)", { cur });
    const a = toNum(g("f_amount").value), r = toNum(g("f_rate").value);
    const ty = (document.querySelector('input[name="ty"]:checked') || {}).value;
    const kz = S.fxKaynak && r > 0 ? " · " + (S.fxKaynak.kaynak === "elle" ? t("elle girilen kur") : S.fxKaynak.kaynak) + (S.fxKaynak.tarih ? " " + dmy(S.fxKaynak.tarih) : "") : "";
    g("fxLine").innerHTML = cur !== PB && a > 0 && r > 0 ? '= <b>' + tl(a * r) + '</b> ' + esc(ty === "in" || ty === "iade" ? t("hesaba girer") : ty === "tr" ? t("aktarılır") : t("hesaptan düşer")) + esc(kz) : (cur !== PB ? esc(t("Kuru girin; tutar defterin para birimine ({para}) çevrilip hesaba işlenir.", { para: PB })) : "");
  }
  // the official rate for the chosen currency (TCMB for a lira book, ECB for others): fills an empty rate box, otherwise offered with a button
  async function resmiKur() {
    const g = id => document.getElementById(id); if (!g("f_cur")) return;
    const PB = K.paraKodu(), cur = g("f_cur").value, kutu = g("fxResmi"); if (!kutu) return;
    kutu.innerHTML = "";
    if (cur === PB) return;
    try {
      if (!S.paraKur || S.paraKur.baz !== PB || Date.now() - S.paraKurZ > 1800e3) { const y = K.kurlarFor(await api("api/kur?para=" + PB), PB); if (y) { S.paraKur = y; S.paraKurZ = Date.now(); } }
    } catch (e) { return; }
    const y = S.paraKur, k = y && y.baz === PB && y.kurlar[cur]; if (!k || !g("f_cur") || g("f_cur").value !== cur) return;
    const fr = g("f_rate");
    if (!fr.value) { fr.value = K.dec(k); S.fxKaynak = { kaynak: y.kaynak, tarih: y.tarih }; updFx(); updLt(); return; }
    if (toNum(fr.value) === k) return;
    kutu.innerHTML = esc(t("{kaynak} kuru {tarih}: 1 {cur} = {kur} {para}", { kaynak: y.kaynak, tarih: y.tarih ? dmy(y.tarih) : "", cur, kur: K.kurStr(k), para: PB })) + ' <button type="button" class="btn sm" id="resmiKullan">' + esc(t("Bu kuru kullan")) + '</button>';
    g("resmiKullan").onclick = () => { fr.value = K.dec(k); S.fxKaynak = { kaynak: y.kaynak, tarih: y.tarih }; kutu.innerHTML = ""; updFx(); updLt(); };
  }
  function updLt() {
    const g = id => document.getElementById(id); if (!g("f_lt")) return;
    const lt = toNum(g("f_lt").value), cur = g("f_cur").value, a = toNum(g("f_amount").value), r = cur === K.paraKodu() ? 1 : toNum(g("f_rate").value);
    g("ltLine").textContent = lt > 0 && a > 0 && r > 0 ? K.perL(a * r / lt) : "";
  }
  function closeSheet() { if (mustAccept()) return; $("#sheetHost").innerHTML = ""; S.editing = null; S.terms = null; if (S.ph && S.ph.preview) URL.revokeObjectURL(S.ph.preview); S.ph = null; if (S._pending) { S._pending = false; render(); } }
  const tutarSiniri = () => new Intl.NumberFormat(K.lang === "tr" ? "tr-TR" : K.lang).format(K.TUTAR_USTSINIR);   // F-5 ceiling, written for the reader
  async function saveForm() {
    const g = id => document.getElementById(id);
    const type = document.querySelector('input[name="ty"]:checked').value;
    const cur = g("f_cur").value;
    const PB = K.paraKodu(), typed = toNum(g("f_amount").value), rate = cur === PB ? 1 : toNum(g("f_rate").value);
    const date = g("f_date").value, vendor = g("f_vendor").value.trim(), desc = g("f_desc").value.trim();
    const err = g("ferr");
    if (isNaN(typed) || typed <= 0) { err.textContent = t("Tutarı rakamla yazın, ör. {ornek}", { ornek: boxText(1250.5, 2) }); g("f_amount").focus(); return; }
    if (typed > K.TUTAR_USTSINIR || (cur !== PB && typed * rate > K.TUTAR_USTSINIR)) { err.textContent = t("Tutar {sinir} değerini aşamaz.", { sinir: tutarSiniri() }); g("f_amount").focus(); return; }   // F-5: caught before it is sent
    if (cur !== PB && !K.kurGecerli(rate)) { err.textContent = t("Kuru yazın, ör. {ornek}", { ornek: K.dec(37.85) }); g("f_rate").focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { err.textContent = t("Tarih seçin."); g("f_date").focus(); return; }
    const eski = eskiMod();
    const hesap = g("f_hesap") ? g("f_hesap").value : "nakit", hedef = g("f_hedef") ? g("f_hedef").value : "";
    if (type === "tr" && (!hedef || hedef === hesap)) { err.textContent = t("Transfer için iki farklı hesap seçin."); (g("f_hedef") || g("f_hesap")).focus(); return; }
    if (!vendor && !desc && type !== "tr") { err.textContent = t("Firma ya da açıklama yazın."); g("f_vendor").focus(); return; }
    const old = S.editing ? S.items.find(x => x.id === S.editing) : null;
    const eng = K.degisiklikEngeli(S.set, old, { date }); if (eng) { err.textContent = engelMesaji(eng); g("f_date").focus(); return; }
    // F-21/K-4: an entry entered in another currency is saved in the book's currency WITHOUT conversion: the user confirms it knowingly
    { const pu = old ? K.eskiParaOnayi(old, S.set, typed, cur, rate) : null;
      if (pu) {
        const mesaj = !pu.donusum
          ? (pu.eski ? t("Bu kayıt {eski} ile girilmişti; defter şimdi {yeni}. Tutar çevrilmez: {tutar} olarak sayılacak. Tutarı kontrol edin; kaydedilsin mi?", { eski: pu.eski, yeni: pu.yeni, tutar: K.fx(typed, pu.yeni) }) : t("Bu kayıt başka bir para birimiyle girilmişti; defter şimdi {yeni}. Tutar çevrilmez: {tutar} olarak sayılacak. Tutarı kontrol edin; kaydedilsin mi?", { yeni: pu.yeni, tutar: K.fx(typed, pu.yeni) }))
          : t("Bu kayıt {eski} ile girilmişti; defter şimdi {yeni}. Formdaki {girilen} {cur} tutarı {kur} kuruyla çevrilip {tutar} olarak sayılacak. Tutarı kontrol edin; kaydedilsin mi?", { eski: pu.eski || t("başka bir para birimi"), yeni: pu.yeni, girilen: K.dec(pu.girilen), cur: pu.cur, kur: K.kurStr(pu.kur), tutar: K.fx(pu.tutar, pu.yeni) }) + (pu.eskiKur ? " " + t("Dikkat: kur eski kayıttan geliyor ve eski para birimine göre olabilir; yeni kuru yazın.") : "");
        if (!window.confirm(mesaj)) return;
      } }
    const now = new Date().toISOString();
    const body = { id: old ? old.id : newId(), type, date, vendor, desc, cat: type === "in" || type === "tr" ? "" : (K.catKey(g("f_cat").value) || K.guessCat(vendor, desc)), amount: 0, hesap, note: g("f_note").value.trim(), createdAt: old ? old.createdAt || now : now, updatedAt: K.damga(old && old.updatedAt) };
    if (S.set.paraSifirlandi) body.sifirlamaSonrasi = S.set.paraSifirlandi;   // CT-K1/K2: saved on a device that knows the reset: K.birlestir never treats it as an old entry that came back
    if (old && old.src) body.src = old.src; if (old && old.ord != null) body.ord = old.ord;
    const fk = S.fxKaynak || {};
    Object.assign(body, K.dovizAlanlari(typed, cur, rate, fk.kaynak || "elle", fk.tarih != null ? fk.tarih : date));
    if (type === "in") { const p = document.querySelector('input[name="pay"]:checked'); if (p) body.pay = p.value; }
    if (type === "out") { const pr = eski && document.querySelector('input[name="pay"]:checked'); body.pay = eski ? (pr && pr.value === "kart" ? "kart" : "nakit") : K.hesapTur(S.set, hesap) === "kart" ? "kart" : "nakit"; }   // older versions read the payment method
    if (eski) delete body.hesap;   // no accounts: an entry carries no account, so the book stays on the old cash rule
    if (type === "tr") { body.hedef = hedef; if (!desc) body.desc = t("Transfer"); }
    if (type === "iade") { const io = g("f_iadeOf") && g("f_iadeOf").value; if (io) { body.iadeOf = io; const o = S.items.find(x => x.id === io); if (o && !body.cat) body.cat = o.cat || ""; } }
    if (type === "out") { const lt = toNum(g("f_lt").value); if (lt > 0 && !g("ltWrap").hidden) body.lt = lt; }
    const sb = g("saveBtn"); sb.disabled = true; sb.textContent = t("Kaydediliyor…");
    const before = curBalance();
    try {
      let oldPhoto = null;
      if (S.ph.blob) { sb.textContent = t("Fotoğraf kaydediliyor…"); const up = await api("api/foto", { method: "POST", body: S.ph.blob, headers: { "Content-Type": "image/jpeg" } }); body.photo = up.id; if (old && old.photo) oldPhoto = old.photo; }
      else if (S.ph.id && !S.ph.removed) body.photo = S.ph.id;
      else if (old && old.photo && S.ph.removed) oldPhoto = old.photo;
      sb.textContent = t("Kaydediliyor…");
      if (old) K.gecmis.izle(old, body, kimBu());   // change history: the fields that changed, their earlier values
      await persistEntry(body);
      if (window.KJOcr) KJOcr.kaydedildi();   // the receipt reader's measure counts only saved entries
      if (old) Object.keys(old).forEach(k => delete old[k]), Object.assign(old, body); else S.items.push(body);
      if (oldPhoto) api("api/foto/" + oldPhoto, { method: "DELETE" }).catch(() => { });
      if (cur !== PB) { const hk = K.hatirlananKur(S.set, cur); if (!hk || hk.kur !== rate || hk.kaynak !== body.fxSource || hk.tarih !== (body.fxDate || "")) { Object.assign(S.set, K.kurHatirla(S.set, cur, rate, body.fxSource, body.fxDate)); persistSettings().catch(() => { }); } }
      const after = curBalance();
      const msg = [old ? t("Değişiklik kaydedildi.") : (type === "in" ? t("Gelen para kaydedildi.") : type === "tr" ? t("Transfer kaydedildi.") : type === "iade" ? t("İade kaydedildi.") : t("Fiş kaydedildi."))];
      if (old && type !== "iade") { const n = K.disaIadeSayisi(S.items, S.set, body.id); if (n) msg.push(t("{n} bağlı iade hâlâ toplam dışı görünüyor. Özgün kayıt düzelince iade kendiliğinden yeniden sayılır; yine de iadeyi kontrol edin.", { n })); }   // F-20/K-1
      if (!old) {
        if (type === "in" && before < 0) msg.push(after >= 0 ? t("Kasa açığı kapandı, kasada {tutar} var.", { tutar: tl(after) }) : t("Açık {tutar} kaldı.", { tutar: tl(-after) }));
        else if (type === "out" && after < 0 && before >= 0 && nakitMi(hesap)) msg.push(t("Kasa eksiye düştü: {tutar}.", { tutar: tl(after) }));
        else if (type === "out" && after >= 0 && +S.set.lowLimit > 0 && after < +S.set.lowLimit && before >= +S.set.lowLimit) msg.push(t("Kasa uyarı sınırının altına indi: {tutar}.", { tutar: tl(after) }));
      }
      const ym = date.slice(0, 7); const moved = S.period !== "all" && ym !== S.period;
      if (moved) msg.push(t("{ay} gösteriliyor.", { ay: monthLabel(ym) }));
      closeSheet(); if (moved) S.period = ym; render();
      toast(msg.join(" "));
    } catch (e) { sb.disabled = false; sb.textContent = t("Kaydet"); err.textContent = kaydetHatasi(e) || t("Kaydedilemedi."); }
  }
  // why an entry cannot be saved or deleted (K.degisiklikEngeli), in words
  const engelMesaji = x => x.kod === "kapali" ? t("{ay} dönemi kapatıldı. Önce dönemi yeniden açın.", { ay: monthLabel(x.ay) })
    : t("Bu tarih başlangıç tarihinden ({tarih}) önce. Başlangıç kasası o günkü sayımdır; daha eski bir kayıt devri bozar. Tarihi düzeltin ya da Ayarlar’da başlangıç tarihini değiştirin.", { tarih: dmy(x.tarih) });
  // the opening cash and its date are the base of every carry-over: with a closed month they are not changed (the month must be reopened first), as for an entry (K.degisiklikEngeli "kapali")
  function acilisEngeli(op, tarih) {
    const kap = (S.set.closed || []).slice().sort()[0]; if (!kap) return null;
    const ac = (op == null ? null : r2(op)) !== (S.set.opening == null ? null : r2(S.set.opening)), ta = (tarih || null) !== (S.set.openingDate || null);
    return ac || ta ? { kod: "kapali", ay: kap } : null;
  }
  /* ---------------- reset the book to change the wrong currency (para-secim.js) ---------------- */
  // the backup is mandatory: when it cannot be taken nothing is deleted (desktop: the program writes it to the backups folder; iPhone: a file download)
  // iPhone / installed web app (WEB): a browser download cannot be verified (cancelled, blocked in the standalone app), so two things are required:
  // (1) a full copy of the book in its own, never-pruned IndexedDB key, written and read back BEFORE anything is deleted (api/sifirlama-kopya; an error = no reset),
  // (2) the user ticks "I saved the backup file". The computer program writes the file itself and checks it (api/yedek): no second tick.
  async function yedekIndir() {
    const d = await api("api/veri"); if (!d || !d.defter) throw new Error(t("beklenmeyen hata"));
    const blob = new Blob([JSON.stringify(d.defter, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "Yachting Master yedek " + todayISO() + ".json"; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }
  async function yedekZorunlu() {
    if (WEB) { const r = await api("api/sifirlama-kopya", { method: "POST" }); if (!r || !r.zaman) throw new Error(t("beklenmeyen hata")); return; }
    const r = await api("api/yedek", { method: "POST" }); if (!r || !r.yol) throw new Error(t("beklenmeyen hata"));
  }
  const senkBelirsizUyari = () => !!(S.senk && !S.senk.bagli && (S.senk.hazir === false || S.senk.hesap));   // state unknown or an account was connected before: the soft sentence (no blocking)
  async function sifKopyaYukle() {
    if (!WEB) return;
    try { const r = await api("api/sifirlama-kopya"), yeni = r && r.var ? { zaman: r.zaman, n: r.kayitSayisi, para: r.para } : null, once = JSON.stringify(S.sifKopya || null); S.sifKopya = yeni; if (JSON.stringify(yeni) !== once && !modalOpen()) render(); } catch (e) { }
  }
  // the "Reset" button stays closed until the confirmation word is typed (and, on the iPhone, the backup file is ticked as saved)
  function psOnayDurumu() {
    const b = $("#psOnay"), z = $("#psSoz"), k = $("#psKaydettim");
    if (b) b.disabled = !(z && K.sifirlaSozcukTamam(z.value)) || (WEB && !(k && k.checked));
  }
  function openParaSifirla() {
    if (!paraSifirlaGerek()) { toast(t("Bu defter sıfırlanamaz.")); return; }
    $("#sheetHost").innerHTML = K.paraSifirlaHTML({ esitleme: !!(S.senk && S.senk.bagli), belirsiz: senkBelirsizUyari(), indirme: WEB });
    setTimeout(() => { const f = $("#psSoz"); if (f) f.focus(); }, 50);
  }
  async function paraSifirla() {
    const err = $("#pserr"), btn = $("#psOnay"), say = m => { if (err) err.textContent = m; };
    if (!K.sifirlaSozcukTamam($("#psSoz").value)) { say(t("Onay sözcüğü doğru değil.")); return; }
    if (!paraSifirlaGerek()) { say(t("Bu defter sıfırlanamaz.")); return; }
    if (WEB && !($("#psKaydettim") || {}).checked) { say(t("Önce yedek dosyasını kaydettiğinizi işaretleyin.")); return; }
    btn.disabled = true; say("");
    const parmak = l => (l || []).map(x => x.id + "|" + (x.updatedAt || x.createdAt || "")).sort().join(), sabitAyar = o => K.sabit(Object.assign({}, o, { kaydedilme: undefined }));
    let g0, g1;
    try { g0 = await api("api/veri"); await yedekZorunlu(); g1 = await api("api/veri"); }   // the backup itself counts as a write, so the revision is read again afterwards
    catch (e) { say(t("Yedek alınamadığı için defter sıfırlanmadı: {hata}", { hata: e.message })); btn.disabled = false; return; }
    // the book on disk must be exactly what the user saw and what the backup holds (a synchronisation may have changed it meanwhile): otherwise nothing is deleted
    const d0 = (g0 && g0.defter) || {}, d1 = (g1 && g1.defter) || {};
    if (parmak(d0.kayitlar) !== parmak(S.items) || parmak(d1.kayitlar) !== parmak(d0.kayitlar) || sabitAyar(d1.ayarlar) !== sabitAyar(d0.ayarlar) || !K.paraSifirlaUygun(d1.ayarlar, d1.kayitlar, { silinenKayitlar: d1.silinenKayitlar })) {
      say(t("Kayıtlar bu arada değişti; yeniden deneyin.")); btn.disabled = false; reload().catch(() => { }); return;
    }
    const yeni = K.paraSifirlaDefter({ set: d1.ayarlar, setBase: d1.ayarlar, items: d1.kayitlar, silinenler: d1.silinenler || {}, silinenKayitlar: d1.silinenKayitlar || {} });   // built on copies
    try { await op({ islem: "tumunu", defter: yeni, taban: g1.rev }); } catch (e) { say(e.message); btn.disabled = false; return; }   // one atomic write; on an error the book is unchanged
    if (WEB) sifKopyaYukle();
    S.items = []; S.silinenler = yeni.silinenler; S.silinenKayitlar = yeni.silinenKayitlar; S.set = Object.assign(defaultSet(), yeni.ayarlar); S.setBase = clone(S.set); K.setPara(S.set.para);
    $("#sheetHost").innerHTML = ""; render(); toast(t("Defter sıfırlandı. Yeni para birimini seçin."));
  }
  async function delItem(btn) {
    { const eng = K.degisiklikEngeli(S.set, S.items.find(x => x.id === btn.dataset.id), null); if (eng) { $("#ferr").textContent = engelMesaji(eng); return; } }
    if (!btn.classList.contains("arm")) { btn.classList.add("arm"); btn.textContent = t("Silmek için yeniden basın"); return; }
    const id = btn.dataset.id; btn.disabled = true;
    const it = S.items.find(x => x.id === id) || {}, zaman = K.damga(it.updatedAt || it.createdAt);
    const arsiv = it.id ? K.gecmis.arsivKaydi(it, zaman, kimBu()) : null;   // kept 400 days, can be restored (the photo stays for it)
    try {
      await op({ islem: "sil", id, zaman, arsiv });
      S.items = S.items.filter(x => x.id !== id); S.silinenler[id] = zaman; if (arsiv) S.silinenKayitlar[id] = arsiv;
      closeSheet(); render(); toast(t("Kayıt silindi."));
    } catch (e) { btn.disabled = false; $("#ferr").textContent = e.message; }
  }
  /* ---------------- deleted entries (gecmis.js): list and restore ---------------- */
  const silinenBtn = () => { const n = K.gecmis.arsivListesi(S.silinenKayitlar).length; return n ? '<button type="button" class="btn" data-silinenler>' + esc(t("Silinen kayıtlar ({n})", { n })) + '</button>' : ""; };
  function openSilinenler() {
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><h3 id="sh">' + esc(t("Silinen kayıtlar")) + '</h3>' + K.gecmis.arsivHTML(S.silinenKayitlar, { isClosed }) +
      '<div class="acts"><div class="r"><button type="button" class="btn pri" id="closeSheet">' + esc(t("Kapat")) + '</button></div></div></div></div>';
  }
  async function geriYukle(btn) {
    const id = btn.dataset.geriyukle, x = S.silinenKayitlar[id]; if (!x) return;
    if (!K.gecmis.paraUyar(x, K.paraKodu())) { toast(t("Bu kayıt {para} ile tutulan defterden silinmiş; para birimi farklı olduğu için geri yüklenemez.", { para: x.para || "TRY" })); return; }
    { const eng = K.degisiklikEngeli(S.set, null, x.kayit || {}); if (eng) { toast(engelMesaji(eng)); return; } }   // M-3: a closed month or a date before the opening is refused, as for a new entry
    btn.disabled = true;
    const k = K.gecmis.geriYukle(x, kimBu());
    if (S.set.paraSifirlandi) k.sifirlamaSonrasi = S.set.paraSifirlandi;   // CT-K1: a deliberate restore after a reset is not an entry that came back by itself
    try {
      await persistEntry(k);
      delete S.silinenKayitlar[id]; S.items.push(k);
      openSilinenler(); render();
      toast(t("Kayıt geri yüklendi."));
    } catch (e) { btn.disabled = false; toast(e.message); }
  }
  function phBoxHTML() {
    const P = S.ph || {}; const has = (P.preview || P.id) && !P.removed;
    return (has ? '<button type="button" class="thumb" id="phView" aria-label="' + esc(t("Fotoğrafı büyüt")) + '"><img alt="' + esc(t("Fiş fotoğrafı")) + '" src="' + esc(P.preview || fotoURL(P.id)) + '"></button>' : "") +
      '<label class="btn" for="f_photo" style="cursor:pointer">' + esc(has ? t("Değiştir") : t("Fotoğraf ekle")) + '</label><input id="f_photo" type="file" accept="image/*" hidden>' +
      (has && P.blob && window.KJOcr ? KJOcr.dugmeHTML(esc) : "") + (has ? '<button type="button" class="btn danger" id="phRemove">' + esc(t("Kaldır")) + '</button>' : '<span class="hint">' + esc(WEB ? t("Fişin fotoğrafını çekin ya da galeriden seçin") : t("Telefondan aktardığınız ya da taradığınız fiş fotoğrafı")) + '</span>');
  }
  async function shrinkImage(file) {
    const draw = (src, w, h) => { const k = Math.min(1, 1800 / Math.max(w, h)); const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("enc")), "image/jpeg", 0.85)); };
    try { const bmp = await createImageBitmap(file); return await draw(bmp, bmp.width, bmp.height); }
    catch (e) { const img = await new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("dec")); im.src = u; }); return await draw(img, img.naturalWidth, img.naturalHeight); }
  }
  async function pickPhoto(file) {
    if (!file) return; const box = $("#phBox"); if (box) box.innerHTML = '<span class="hint">' + esc(t("Fotoğraf hazırlanıyor…")) + '</span>';
    try { const b = await shrinkImage(file); if (S.ph.preview) URL.revokeObjectURL(S.ph.preview); S.ph.blob = b; S.ph.preview = URL.createObjectURL(b); S.ph.removed = false; }
    catch (e) { const f = $("#ferr"); if (f) f.textContent = t("Bu fotoğraf açılamadı. JPEG ya da PNG bir fotoğraf seçin."); }
    const bx = $("#phBox"); if (bx) bx.innerHTML = phBoxHTML();
  }

  /* ---------------- periods ---------------- */
  function openNewPeriod() {
    const last = S.period && S.period !== "all" ? S.period : monthRange()[0], next = addMonth(last, 1), k = kasaFor(last);
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><h3 id="sh">' + esc(t("{ay} kapanıyor", { ay: monthLabel(last) })) + '</h3><p style="margin:0 0 14px;color:var(--muted)">' + esc(t("Dönem kapandı olarak işaretlenecek ve {ay} açılacak. Kalan kasa yeni ayın devrine kendiliğinden geçer. Kapanan aya sonradan fiş eklemek ya da düzeltmek için önce dönemi yeniden açmanız gerekir.", { ay: monthLabel(next) })) + '</p><div class="closebox"><span>' + esc(t("Devir kasa")) + '</span><span class="v">' + tl(k.devir) + '</span><span>' + esc(t("Gelen para")) + '</span><span class="v" style="color:var(--ok)">' + tl(k.in) + '</span><span>' + esc(t("Toplam harcama")) + '</span><span class="v">' + tl(k.out) + '</span><span class="tot">' + esc(t("{ay} devri", { ay: monthLabel(next) })) + '</span><span class="v tot">' + tl(k.kalan) + '</span></div><div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="button" class="btn pri" id="confirmNewP" data-m="' + esc(next) + '" data-close="' + esc(last) + '">' + esc(t("Dönemi kapat ve yeni aya geç")) + '</button></div></div></div></div>';
  }
  async function confirmNewPeriod(btn) {
    const m = btn.dataset.m, c = btn.dataset.close;
    if (K.paraUyumsuz(S.items, S.set).length) { toast(t("Para birimi uyuşmazlığı giderilmeden dönem kapatılamaz.")); return; }   // R7
    btn.disabled = true;
    const prev = JSON.stringify(S.set);
    S.set.closed = [...new Set([...(S.set.closed || []), c])].sort();
    if (!S.set.openedThrough || m > S.set.openedThrough) S.set.openedThrough = m;
    try { await persistSettings(); S.period = m; closeSheet(); render(); toast(t("{ay} kapandı. Kalan kasa {yeni} devrine geçti.", { ay: monthLabel(c), yeni: monthLabel(m) })); }
    catch (e) { S.set = JSON.parse(prev); btn.disabled = false; toast(e.message); }
  }

  /* ---------------- save / backups ---------------- */
  // F-17/Q-2: a refused entry (validation) has its own text; the server's technical detail stays in its log
  const kaydetHatasi = e => e && e.kod === "kayit-gecersiz" ? t("Kayıt geçersiz. Tutarı, tarihi ve para birimini kontrol edin.") : e && e.message;
  async function manualSave() {
    if (mustAccept()) return;
    try { await persistAll(); openSaveInfo(); }
    catch (e) { if (e.status === 409) { try { await reload(); openSaveInfo(); return; } catch (e2) { } } toast(kaydetHatasi(e) || t("Kaydedilemedi")); render(); }
  }
  function openSaveInfo() {
    const n = S.items.length;
    if (WEB) {
      const sb = S.senk && S.senk.bagli;
      $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><div class="done"><span class="oi x">✓</span><div><h3 id="sh" style="margin-bottom:6px">' + esc(t("Kaydedildi")) + '</h3><div class="info"><p>' + esc(t("Tüm kayıtlarınız ({n} kayıt) bu telefona kaydedildi.", { n })) + ' ' + esc(sb ? t("Google Drive eşitlemesi açık; değişiklikler diğer cihazlarınıza da gider.") : t("Telefon değişirse ya da uygulama silinirse kayıtlar kaybolmasın diye Ayarlar’dan Google Drive eşitlemesini açabilir ya da yedek dosyası alabilirsiniz.")) + '</p>' + (S.lastSaved ? '<p style="color:var(--muted);font-size:13px">' + esc(t("Son kayıt: bugün {saat}", { saat: hm(S.lastSaved) })) + '</p>' : "") + '</div></div></div>' +
        '<div class="acts"><div class="r"><button type="button" class="btn" id="backupNow">' + esc(t("Yedek dosyası al")) + '</button><button type="button" class="btn pri" id="closeSheet">' + esc(t("Tamam")) + '</button></div></div></div></div>';
      return;
    }
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><div class="done"><span class="oi x">✓</span><div><h3 id="sh" style="margin-bottom:6px">' + esc(t("Kaydedildi")) + '</h3><div class="info"><p>' + esc(t("Tüm kayıtlarınız ({n} kayıt) bu bilgisayara kaydedildi. Program kapatılıp açıldığında kaldığı yerden devam eder; her gün kendiliğinden yedek de alınır.", { n })) + '</p><div class="pathbox">' + esc(S.dosya || S.klasor) + '</div>' + (S.lastSaved ? '<p style="color:var(--muted);font-size:13px">' + esc(t("Son kayıt: bugün {saat}", { saat: hm(S.lastSaved) })) + '</p>' : "") + '</div></div></div>' +
      '<div class="acts"><div class="r"><button type="button" class="btn" id="openFolder">' + esc(t("Klasörü aç")) + '</button><button type="button" class="btn" id="backupNow">' + esc(t("Ek yedek al")) + '</button><button type="button" class="btn pri" id="closeSheet">' + esc(t("Tamam")) + '</button></div></div></div></div>';
  }
  // WEB: the copy taken before the last "reset the book" can be restored here (date and number of entries shown); kept until deleted for good or 400 days
  const sifKopyaHTML = () => S.sifKopya ? '<div class="pathbox" id="sifKopya" style="margin-top:10px"><button type="button" class="linkbtn" data-sif-geri style="text-align:start">' + esc(t("Son sıfırlamadan önceki defteri geri yükle")) + '</button><p class="small" style="margin:4px 0 6px">' + esc(t("{tarih} tarihli kopya, {n} kayıt.", { tarih: dmy(String(S.sifKopya.zaman).slice(0, 10)), n: S.sifKopya.n })) + '</p><button type="button" class="linkbtn" data-sif-sil style="font-weight:400">' + esc(t("Bu kopyayı kalıcı olarak sil")) + '</button></div>' : "";
  async function sifGeriAc() {
    let r; try { r = await api("api/sifirlama-kopya?tam=1"); } catch (e) { toast(e.message); return; }
    if (!r || !r.var || !r.defter) { S.sifKopya = null; render(); toast(t("Geri yüklenecek kopya bulunamadı.")); return; }
    const kd = r.defter.kayitlar || [];
    for (const e of kd) { const eng = K.degisiklikEngeli(S.set, null, e); if (eng) { toast(engelMesaji(eng)); return; } }   // a closed month of the CURRENT book refuses entries dated in it (and a date before its opening)
    restoreDefter(r.defter, t("Son sıfırlamadan önceki defter"));
  }
  async function sifKopyaSil(btn) {
    if (!btn.classList.contains("arm")) { btn.classList.add("arm"); btn.textContent = t("Silmek için yeniden basın"); return; }
    try { await api("api/sifirlama-kopya", { method: "DELETE" }); S.sifKopya = null; render(); toast(t("Kopya silindi.")); } catch (e) { toast(e.message); }
  }
  async function backupNow() {
    if (WEB) {
      try { const d = await api("api/veri"); const ad = "Yachting Master yedek " + todayISO() + ".json"; dosyaHazir(t("Yedek dosyası hazır"), ad, new Blob([JSON.stringify(d.defter, null, 1)], { type: "application/json" }), "JSON"); }
      catch (e) { toast(e.message); }
      return;
    }
    try { const r = await api("api/yedek", { method: "POST" }); toast(t("Yedek alındı: {ad}", { ad: r.yol.split(/[\\/]/).pop() }), [{ label: t("Klasörde göster"), run: () => openPath(r.yol, true) }]); }
    catch (e) { toast(e.message); }
  }
  async function openPath(yol, goster) { try { await api("api/ac", { method: "POST", json: { yol: yol || "", goster: !!goster } }); } catch (e) { toast(e.message); } }
  const BELGE = { kilavuz: { tr: "Yachting-Master-Kullanim-Kilavuzu.pdf", en: "Yachting-Master-User-Guide.pdf" }, yasal: { tr: "Yachting-Master-Kosullar-ve-Gizlilik.pdf", en: "Yachting-Master-Terms-and-Privacy.pdf" } };
  async function openDoc(ad) {
    if (WEB) { window.open("belgeler/" + (BELGE[ad] || BELGE.kilavuz)[K.lang === "tr" ? "tr" : "en"], "_blank"); return; }
    try { await api("api/belge", { method: "POST", json: { ad, dil: K.lang } }); } catch (e) { toast(e.message); }
  }
  async function restoreFile(f) {
    if (!f) return;
    let d;
    try { d = JSON.parse(await f.text()); } catch (e) { toast(t("Bu dosya bir Yachting Master yedeği değil.")); return; }
    restoreDefter(d, f.name);
  }
  // the common restore path (a backup file, or the copy taken before the last reset): the same sheet, the same stamping, the same cleaning
  function restoreDefter(d, dosyaAdi) {
    const ay = d.ayarlar || d.settings, ky = d.kayitlar || d.items;
    if (!Array.isArray(ky)) { toast(t("Bu dosya bir Yachting Master yedeği değil.")); return; }
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><h3 id="sh">' + esc(t("Yedek yüklensin mi?")) + '</h3><div class="info"><p>' + esc(t("{dosya} dosyasında {n} kayıt var.", { dosya: dosyaAdi, n: ky.length }) + (d.kaydedilme ? " " + t("Kaydedilme tarihi: {tarih}.", { tarih: dmy(String(d.kaydedilme).slice(0, 10)) }) : "")) + '</p><p>' + esc(t("Şu anki {n} kayıt bu yedekle değiştirilecek. Şu anki hâli önce Yedekler klasörüne kaydedilir; gerekirse geri dönebilirsiniz.", { n: S.items.length })) + '</p></div><div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="button" class="btn pri" id="confirmRestore">' + esc(t("Yedekten geri yükle")) + '</button></div></div></div></div>';
    $("#confirmRestore").onclick = async () => {
      try {
        const keep = { lang: S.set.lang, kabul: S.set.kabul, guncelleme: S.set.guncelleme };   // the person at this device already chose these
        const ayar = Object.assign({}, ay || {}); delete ayar._zaman; if (!ayar.lang) ayar.lang = keep.lang; ayar.kabul = keep.kabul; if (keep.guncelleme !== undefined) ayar.guncelleme = keep.guncelleme;
        // stamp everything "now" so the restored book also replaces the copies on the other devices
        const simdi = K.damga(), z = {};
        for (const k of new Set([...Object.keys(ayar), ...Object.keys(S.set)])) {
          if (K.YEREL_AYAR.includes(k) || k === "_zaman") continue;
          if (k === "closed") new Set([...(ayar.closed || []), ...(S.set.closed || [])]).forEach(m => { z["closed/" + m] = simdi; });
          else if (k === "rates") Object.keys(Object.assign({}, S.set.rates, ayar.rates)).forEach(c => { z["rates/" + c] = simdi; });
          else { z[k] = simdi; if (!(k in ayar)) ayar[k] = null; }
        }
        ayar._zaman = z;
        // entries with an invalid date or currency are cleaned and listed to the user, not refused: a whole backup is not lost for one bad
        // entry (CT-30, CT-31); a single entry typed or imported is refused, as before
        const tm = K.defterTemizle({ kayitlar: ky }), kay = tm.defter.kayitlar.map(e => Object.assign({}, e, { updatedAt: simdi })), yeni = new Set(kay.map(e => e.id));
        const sil = Object.assign({}, S.silinenler, (d.silinenler && typeof d.silinenler === "object") ? d.silinenler : {});
        S.items.forEach(e => { if (!yeni.has(e.id)) sil[e.id] = simdi; }); yeni.forEach(id => { delete sil[id]; });
        const yanit = await op({ islem: "geriyukle", defter: { ayarlar: ayar, kayitlar: kay, silinenler: sil, silinenKayitlar: K.gecmis.arsivBirlestir(S.silinenKayitlar, d.silinenKayitlar, yeni) } }); closeSheet(); await reload(); toast(t("Yedek yüklendi: {n} kayıt.", { n: ky.length }));
        { const nl = tm.notlar.concat(((yanit && yanit.temizlenen) || []).map(n => ({ tarih: n.tarih, satici: n.satici, alanlar: n.alanlar || [] }))); if (nl.length) temizlenenUyari([{ tekneAdi: "", notlar: nl }]); }
      } catch (e) { toast(e.message); }
    };
  }

  // a server message as a sentence: capital first letter, full stop at the end
  const cumle = m => { m = m.trim(); return m ? m[0].toLocaleUpperCase(K.loc) + m.slice(1) + (/[.!?]$/.test(m) ? "" : ".") : ""; };
  /* ---------------- terms of use and privacy (first start and Settings) ---------------- */
  const YASAL = () => window.KJ_YASAL || null;
  const needTerms = () => { const Y = YASAL(); return !!Y && (!S.set.kabul || S.set.kabul.surum !== Y.surum); };
  // the legal texts exist in Turkish and English only: the other languages read the English text, with a note that the Turkish one is binding
  const yasalDil = () => K.lang === "tr" ? "tr" : "en";
  function legalHTML(which) {
    const Y = YASAL(); if (!Y) return ""; const L = Y[yasalDil()] || Y.tr, h = L[which] || "";
    return h && K.lang !== yasalDil() ? '<p class="box" lang="' + K.lang + '">' + esc(K.yasalNot()) + '</p>' + h : h;
  }
  function openTerms(mode, tab) { S.terms = { mode, tab: tab || "kosullar", c1: false, c2: false }; renderTerms(); }
  function renderTerms() {
    const T = S.terms; if (!T) return;
    const acc = T.mode === "accept", Y = YASAL(), k = S.set.kabul;
    const tabs = [["kosullar", t("Kullanım Koşulları")], ["gizlilik", t("Gizlilik Bildirimi")], ["lisanslar", t("Üçüncü taraf lisansları")]];
    $("#sheetHost").innerHTML = '<div class="scrim" id="' + (acc ? "termsScrim" : "scrim") + '"><div class="sheet wide terms" role="dialog" aria-modal="true" aria-labelledby="sh" id="termsSheet">' +
      '<div class="thead"><h3 id="sh">' + esc(acc ? t("Yachting Master’a hoş geldiniz") : t("Yasal bilgiler")) + '</h3>' + langSwitchHTML() + '</div>' +
      (acc ? '<p class="lead">' + esc(WEB ? t("Uygulamayı kullanmaya başlamadan önce lütfen aşağıdaki metinleri okuyun. Kayıtlarınız bu telefonda saklanır; Google Drive eşitlemesini siz açmadıkça hiçbir kayıt internete gönderilmez.") : t("Programı kullanmaya başlamadan önce lütfen aşağıdaki metinleri okuyun. Kayıtlarınız bu bilgisayarda saklanır; Google Drive eşitlemesini siz açmadıkça hiçbir kayıt internete gönderilmez.")) + '</p>' : "") +
      '<div class="ttabs" role="tablist">' + tabs.map(([id, l]) => '<button type="button" role="tab" data-ttab="' + id + '" aria-selected="' + (T.tab === id) + '">' + esc(l) + '</button>').join("") + '</div>' +
      '<div class="legal" id="legalBox" tabindex="0" lang="' + yasalDil() + '">' + legalHTML(T.tab) + '</div>' +
      (acc ? '<div class="accept"><label class="check"><input type="checkbox" id="acc1"' + (T.c1 ? " checked" : "") + '> <span>' + esc(t("Kullanım Koşulları ve Lisans Sözleşmesi’ni okudum ve kabul ediyorum.")) + '</span></label>' +
        '<label class="check"><input type="checkbox" id="acc2"' + (T.c2 ? " checked" : "") + '> <span>' + esc(t("Gizlilik ve Kişisel Veriler Bilgilendirmesi’ni okudum ve anladım.")) + '</span></label></div>'
        : (k && k.tarih ? '<p class="small">' + esc(t("Kullanım Koşulları {tarih} tarihinde kabul edildi (sürüm {surum}).", { tarih: K.dateTime(new Date(k.tarih)), surum: k.surum || "" })) + '</p>' : "")) +
      '<div class="err-t" id="terr"></div>' +
      '<div class="acts">' + (acc
        ? '<button type="button" class="btn" id="declineTerms">' + esc(t("Kabul etmiyorum")) + '</button><div class="r"><button type="button" class="btn pri" id="acceptTerms"' + (T.c1 && T.c2 ? "" : " disabled") + '>' + esc(t("Kabul ediyorum, devam et")) + '</button></div>'
        : '<button type="button" class="btn" id="openLegalPdf">' + esc(t("PDF olarak aç")) + '</button><div class="r"><button type="button" class="btn pri" id="closeSheet">' + esc(t("Kapat")) + '</button></div>') + '</div>' +
      (Y ? '<p class="small ver">' + esc(t("Metin sürümü {surum} · Yürürlük {tarih}", { surum: Y.surum, tarih: dmy(Y.tarih) })) + '</p>' : "") +
      '</div></div>';
  }
  async function acceptTerms(btn) {
    const Y = YASAL(); if (!Y || !S.terms || !S.terms.c1 || !S.terms.c2) return;
    btn.disabled = true;
    const prev = S.set.kabul;
    S.set.kabul = { surum: Y.surum, tarih: new Date().toISOString(), dil: K.lang, kosullar: true, gizlilik: true };
    if (!S.set.lang) S.set.lang = K.lang;
    try { await persistSettings(); S.terms = null; $("#sheetHost").innerHTML = ""; render(); toast(t("Teşekkürler. İyi seyirler!")); senkKur(); }
    catch (e) { S.set.kabul = prev; btn.disabled = false; const r = $("#terr"); if (r) r.textContent = e.message; }
  }
  async function declineTerms() {
    if (WEB) { document.body.innerHTML = '<div class="bye"><h1>Yachting Master</h1><p>' + esc(t("Yachting Master’ı kullanmak için Kullanım Koşulları’nı kabul etmeniz gerekir. Uygulamayı kapatabilirsiniz; yeniden açtığınızda metinler tekrar gösterilir.")) + '</p></div>'; return; }
    try { await api("api/kapat", { method: "POST" }); } catch (e) { }
    document.body.innerHTML = '<div class="bye"><h1>Yachting Master</h1><p>' + esc(t("Program kapatıldı. Yachting Master’ı kullanmak için Kullanım Koşulları’nı kabul etmeniz gerekir. Bu pencereyi kapatabilirsiniz.")) + '</p></div>';
    setTimeout(() => { try { window.close(); } catch (e) { } }, 400);
  }

  /* ---------------- export (PDF report / Excel) ---------------- */
  function exportMonths(scope) { return scope === "all" || S.period === "all" ? K.monthsWithData(S.items) : [S.period]; }
  function openExport() {
    const one = S.period !== "all";
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh" id="expSheet"><h3 id="sh">' + esc(t("Rapor al")) + '</h3>' +
      '<div class="opts" role="radiogroup" aria-label="' + esc(t("Dosya türü")) + '">' +
      '<label class="opt"><input type="radio" name="fmt" value="pdf" checked><span class="oi">PDF</span><span class="ot"><b>' + esc(t("PDF rapor")) + '</b><span>' + esc(WEB ? t("Kasa raporu açılır; “Yazdır / PDF” ile yazdırabilir ya da PDF olarak paylaşabilirsiniz") : t("Yazdırmaya, e-postayla göndermeye hazır kasa raporu: özet, fiş listesi, anlık kasa, kategori, yakıt ve imza alanları")) + '</span></span></label>' +
      '<label class="opt"><input type="radio" name="fmt" value="xlsx"><span class="oi x">XLS</span><span class="ot"><b>' + esc(t("Excel tablosu")) + '</b><span>' + esc(t("Aylık fiş takip tablosu düzeninde; toplamlar formüllü")) + '</span></span></label></div>' +
      '<p class="seglbl" style="margin:14px 0 4px">' + esc(t("Hangi dönem?")) + '</p><div class="seg" role="radiogroup" aria-label="' + esc(t("Kapsam")) + '">' + (one ? '<label><input type="radio" name="scope" value="period" checked><span>' + esc(monthLabel(S.period)) + '</span></label>' : "") + '<label><input type="radio" name="scope" value="all"' + (one ? "" : " checked") + '><span>' + esc(t("Tüm aylar")) + '</span></label></div>' +
      (kartVar() ? '<label class="check" style="margin-top:12px" id="kartOpt"><input type="checkbox" id="withKart"> <span>' + esc(t("Kart ekstresi ve banka hareketleri")) + '</span></label>' : "") +
      '<label class="check" style="margin-top:12px" id="konsOpt" hidden><input type="checkbox" id="withKons"> <span>' + esc(t("Tüm tekneler (konsolide)")) + '</span></label>' +
      '<div id="fisHost"></div>' +
      '<p class="small" style="margin:12px 0 0">' + (WEB ? esc(t("iPhone’da PDF rapor Google Drive’a otomatik kaydedilmez; Excel raporu kaydedilir.")) + "</p>" + '<p class="small" style="margin:6px 0 0">' : "") + esc(t("Rapor ve tablo Türkçe hazırlanır. Dili Ayarlar’dan değiştirebilirsiniz.")) + '</p>' +
      '<div class="err-t" id="xerr"></div>' +
      '<div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="button" class="btn pri" id="runExport">' + esc(t("Raporu oluştur")) + '</button></div></div></div></div>';
    fisSorusuYenile();
    tekneVerisi().then(x => { const o = $("#konsOpt"); if (o && x && x.tekneler.length > 1) o.hidden = false; });
  }
  // "Add the receipts to the report?" (rapor-fis.js): asked every time, nothing preselected; no question when the chosen period has no receipt photo
  function fisSorusuYenile() {
    const h = $("#fisHost"); if (!h) return;
    const sc = document.querySelector('input[name="scope"]:checked');
    h.innerHTML = K.fisSorusuHTML(K.fisliKayitlar(S.items, exportMonths(sc ? sc.value : "period")).length, WEB ? K.FIS_EXCEL_EN_COK_TELEFON : 0);   // Q-2
  }
  // reports (konsolide.js): card statements when the book has card/bank movements; several boats when the
  // multi-boat part provides window.KJ_TEKNELER() (a list, or { sirket, tekneler }); hidden without it
  const kartVar = () => !eskiMod() && S.items.some(e => K.isTr(e) || K.hesapTur(S.set, K.hesapOf(e)) !== "nakit");
  async function tekneVerisi() {
    try {
      const f = window.KJ_TEKNELER, x = typeof f === "function" ? await f() : null;
      const tekneler = Array.isArray(x) ? x : x && Array.isArray(x.tekneler) ? x.tekneler : [];
      const sirket = (x && !Array.isArray(x) && x.sirket) || (typeof window.KJ_SIRKET === "function" ? await window.KJ_SIRKET() : null) || null;
      return { tekneler: tekneler.filter(y => y && y.defter), sirket };
    } catch (e) { return { tekneler: [], sirket: null }; }
  }
  async function runExport(btn) {
    const fmt = document.querySelector('input[name="fmt"]:checked').value, scope = document.querySelector('input[name="scope"]:checked').value;
    if (!K.ozellikIste(fmt === "pdf" ? "pdf_rapor" : "excel", fmt === "pdf" ? t("PDF rapor") : t("Excel tablosu"))) return;   // paket.js
    let months = exportMonths(scope);
    const wk = $("#withKart"), kart = !!(wk && wk.checked), wkn = $("#withKons"), tv = await tekneVerisi();
    let kons = null;
    if (wkn && wkn.checked && tv.tekneler.length > 1) {
      if (K.ozellikIste && !K.ozellikIste("konsolide_rapor", t("Konsolide rapor"))) return;   // paket.js (Fleet)
      if (scope === "all" || S.period === "all") months = [...new Set(tv.tekneler.flatMap(x => K.monthsWithData(x.defter.kayitlar || [])))].sort();
      kons = K.konsolide(tv.tekneler, months);
    }
    const ek = { kart, konsolide: kons, sirket: tv.sirket };
    if (!months.length) { $("#xerr").textContent = t("Rapora girecek fiş yok."); return; }
    const fisN = K.fisliKayitlar(S.items, months).length, fisSec = document.querySelector('input[name="fis"]:checked');
    if (fisN && !fisSec) { $("#xerr").textContent = t("Lütfen fişlerin rapora eklenip eklenmeyeceğini seçin."); return; }
    const fisli = !!(fisN && fisSec && fisSec.value === "1");   // receipts in the report: asked every time
    const sayfalar = () => (kons ? [K.konsolideSayfasi(kons, tv.sirket && tv.sirket.ad)] : []).concat(months.map(sheetSpec), kart ? [K.kartlarSayfasi(S.items, S.set, months)].filter(Boolean) : [], fisli ? [K.fisSayfasi(S.items, S.set, months, undefined, WEB ? K.FIS_EXCEL_EN_COK_TELEFON : undefined)].filter(Boolean) : []);
    const label = months.length === 1 ? monthLabel(months[0]) : monthLabel(months[0]) + " – " + monthLabel(months[months.length - 1]);
    const base = (S.set.name ? S.set.name + " - " : "");
    btn.disabled = true; btn.textContent = fmt === "pdf" ? t("PDF hazırlanıyor…") : t("Excel hazırlanıyor…");
    if (WEB) {
      try {
        if (fmt === "pdf") { let x = ""; try { if (kons || ek.sirket) { sessionStorage.setItem("kj_rapor_ek", JSON.stringify({ konsolide: kons, sirket: ek.sirket })); x = "&ek=1"; } } catch (e) { } location.href = "rapor?ay=" + encodeURIComponent(months.join(",")) + "&foto=" + (fisli ? "1" : "0") + (kart ? "&kart=1" : "") + x + "&dil=" + K.lang + "&tekne=" + encodeURIComponent(S.tekne || "ana"); return; }
        const ad = K.fisRaporDriveAdi(base + "Yachting Master - " + label, fisli, ".xlsx", "");   // Q-4: the local name carries "(Fiş fotoğrafları)" by the same rule as the Drive name
        const r = await api("api/excel", { method: "POST", raw: true, json: { dosya: ad, dil: K.lang, para: K.paraKodu(), sayfalar: sayfalar() } });
        const xb = await r.blob();
        dosyaHazir(t("Excel dosyası hazır"), ad, xb, "XLS");
        K.fisDriveaGonder({ tur: "xlsx", aylar: months, ad: K.fisRaporDriveAdi(base + "Yachting Master - " + label, fisli, ".xlsx", isClosed(K.fisRaporAyi(months)) ? K.todayISO() : ""), blob: xb, tekne: S.tekne || "ana", defterAdi: S.set.name }).then(d => { const l = K.fisDriveSatiri(d); if (l) toast(l); });
      } catch (e) { btn.disabled = false; btn.textContent = t("Yeniden dene"); $("#xerr").textContent = e.message; }
      return;
    }
    try {
      let r;
      if (fmt === "pdf") { r = await api("api/pdf", { method: "POST", json: Object.assign({ aylar: months, fotograflar: fisli, dosya: K.fisRaporDriveAdi(base + t("Kasa Raporu") + " - " + label, fisli, "", ""), dil: K.lang }, ek) }); }
      else r = await api("api/excel", { method: "POST", json: { dosya: K.fisRaporDriveAdi(base + "Yachting Master - " + label, fisli, "", ""), dil: K.lang, para: K.paraKodu(), sayfalar: sayfalar() } });
      const sh = $("#expSheet");
      sh.innerHTML = '<div class="done"><span class="oi' + (fmt === "pdf" ? "" : " x") + '">' + (fmt === "pdf" ? "PDF" : "XLS") + '</span><div><h3 style="margin-bottom:6px">' + esc(fmt === "pdf" ? t("PDF rapor hazır") : t("Excel dosyası hazır")) + '</h3><div class="info"><p><b>' + esc(r.ad) + '</b></p><div class="pathbox">' + esc(r.yol) + '</div><p class="small" id="driveNot"></p></div></div></div><div class="acts"><div class="r"><button type="button" class="btn" id="showFile">' + esc(t("Klasörde göster")) + '</button><button type="button" class="btn pri" id="openFile">' + esc(t("Aç")) + '</button><button type="button" class="btn" id="closeSheet">' + esc(t("Kapat")) + '</button></div></div>';
      $("#openFile").onclick = () => openPath(r.yol, false);
      $("#showFile").onclick = () => openPath(r.yol, true);
      // a copy goes to the month folder in Google Drive too (when Drive is connected; without internet it waits in a queue)
      const dTaban = fmt === "pdf" ? base + t("Kasa Raporu") + " - " + label : base + "Yachting Master - " + label;
      K.fisDriveaGonder({ tur: fmt === "pdf" ? "pdf" : "xlsx", aylar: months, ad: K.fisRaporDriveAdi(dTaban, fisli, fmt === "pdf" ? ".pdf" : ".xlsx", isClosed(K.fisRaporAyi(months)) ? K.todayISO() : ""), yol: r.yol, api, tekne: S.tekne || "ana", defterAdi: S.set.name }).then(d => { const el = $("#driveNot"); if (el) el.textContent = K.fisDriveSatiri(d); });
    } catch (e) {
      btn.disabled = false; btn.textContent = t("Yeniden dene");
      const pv = e.body && e.body.onizleme;
      $("#xerr").innerHTML = esc(e.message) + (pv ? '<br><button type="button" class="btn sm" id="pvBtn" style="margin-top:8px">' + esc(t("Raporu pencerede aç ve yazdır")) + '</button>' : "");
      if (pv) $("#pvBtn").onclick = () => window.open(pv, "_blank");
    }
  }
  function serial(iso) { const [y, m, d] = iso.split("-").map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5; }
  function sheetSpec(ym) {
  const dislamaNotu = (n, tutar) => n === "sifirlama" ? t("TOPLAM DIŞI: sıfırlamadan önceki defterden, {tutar}", { tutar }) : n === "bagli" ? t("TOPLAM DIŞI: bağlı olduğu kayıt toplamda değil, {tutar}", { tutar }) : n === "tarih" ? t("TOPLAM DIŞI: geçersiz tarih, {tutar}", { tutar }) : t("UYUMSUZ PARA BİRİMİ: {tutar}, toplama katılmadı", { tutar });
    const k = kasaFor(ym), oz = ozetFor(ym);
    const hIdx2 = K.kayitIndeksi(S.items);
    const its = S.items.filter(e => (e.date || "").slice(0, 7) === ym && K.tutarGecerli(e)).sort(K.cmpEntry);
    const H = []; const put = (r, v, st, f) => H.push({ r, v: v === undefined ? null : v, st: st || "", f: f || "" });
    const up = s => s.toLocaleUpperCase(K.loc);
    const eski = K.eskiMod(S.set), kasaEtki = e => r2(K.kasaEtki(e, S.set, eski, hIdx2) / 100);
    put("A1", S.set.name || "Yachting Master", "baslik"); put("E1", up(t("Dönem")), "etiket"); put("E2", serial(ym + "-01"), "donem");
    put("A2", t("Günlük harcama fiş takip tablosu"), "etiket");
    const pu = K.dislananlar(its, S.set).filter(x => x.neden === "para").map(x => x.e); if (pu.length) put("A3", t("{n} kayıt başka bir para biriminde girilmiş (defter {para}); bu kayıtlar toplamlara katılmadı:", { n: pu.length, para: K.paraKodu() }) + " " + pu.map(e => K.dmy(e.date) + " " + K.fx(e.amount, K.kayitParasi(e))).join(", "), "etiket");
    // row 4–5: the cash box equation (Devir + Kasaya giren − Kasadan çıkan = Kalan kasa); income and expenses of every account on their own, labelled
    put("A4", up(t("Devir kasa")), "etiket"); put("C4", up(t(K.eskiMod(S.set) ? "Gelen para" : "Kasaya giren")), "etiket"); put("D4", up(t(K.eskiMod(S.set) ? "Toplam harcama" : "Kasadan çıkan")), "etiket"); put("E4", up(t("Kalan kasa")), "etiket");
    const sp = K.paySplit(its, S.set, hIdx2);
    // old rule: ONE summary (Devir, Gelen para, Toplam harcama, Kalan kasa) and how the spending was paid; account rule: the cash box and, beside it, all accounts
    if (eski) { put("G4", up(t("Nakit")), "etiket"); put("H4", up(t("Kart")), "etiket"); if (sp.none) put("I4", up(t("Banka ve diğer")), "etiket"); }
    else { put("G4", up(t("Gelen para (tüm hesaplar)")), "etiket"); put("H4", up(t("Toplam harcama (tüm hesaplar)")), "etiket"); }
    const onceki = K.oncekiIadeler ? K.oncekiIadeler(S.items) : new Set();
    [t("Tarih"), t("Firma"), t("Açıklama"), t("Harcama") + " (" + K.paraSym() + ")", t("Gelen para") + " (" + K.paraSym() + ")", (eski ? t("Ödeme") : t("Hesap / kart")), t("Kategori"), t("Kasa etkisi") + " (" + K.paraSym() + ")", t("Not")].map(up).forEach((x, i) => put("ABCDEFGHI"[i] + "7", x, i === 3 || i === 4 || i === 7 ? "basliksatirsag" : "basliksatir"));
    put("A8", up(t("Devir")) + " · " + t("önceki dönemden kalan kasa"), "metin"); ["B8", "C8", "D8", "F8", "G8", "I8"].forEach(c => put(c, null, "metin")); put("E8", k.devir, "para"); put("H8", k.devir, "para");
    its.forEach((e, ix) => {
      const r = 9 + ix, inn = isIn(e), tr = K.isTr(e), iade = K.isIade(e), hid = K.hesapOf(e, hIdx2);
      put("A" + r, serial(e.date), "tarih"); put("B" + r, e.vendor || "", "metin"); put("C" + r, e.desc || "", "metin");
      const gir = K.hesabaGirer(e, S.set, hIdx2);   // R7: an entry in another book currency stays out of every column that is added up
      put("D" + r, inn || tr || !gir ? null : (iade ? -1 : 1) * (+e.amount || 0), "para"); put("E" + r, inn && gir ? +e.amount || 0 : null, "paragelen");
      put("F" + r, tr ? K.okMetni(hesapAd(hid), hesapAd(e.hedef)) : eski ? (inn ? K.payName(e.pay) : e.pay === "kart" ? t("Kart") : t("Nakit")) : hesapAd(hid) + (inn && e.pay ? " · " + K.payName(e.pay) : ""), "metin");
      put("G" + r, inn ? t("Gelen para") : tr ? t("Transfer") : (iade ? (onceki.has(e.id) ? t("Önceki dönem iadesi") : t("İade")) + " · " : "") + K.catLabel(e.cat), "metin");
      const ke = gir ? kasaEtki(e) : 0; put("H" + r, ke || null, "para");
      put("I" + r, [gir ? "" : dislamaNotu(K.dislamaNedeni(e, S.set, hIdx2), K.fx(e.amount, K.kayitParasi(e))), K.amountNote(e), e.note, e.photo ? t("Fiş fotoğrafı var") : ""].filter(Boolean).join(" · "), "metin");
    });
    const first = 9, last = Math.max(first, 8 + its.length), tot = last + 1, kal = last + 2;
    put("A" + tot, up(t("Toplam")), "kalinzemin"); ["B", "C", "F", "G", "I"].forEach(c => put(c + tot, null, "kalinzemin"));
    put("D" + tot, oz.gider, "parakalin", "SUM(D" + first + ":D" + last + ")"); put("E" + tot, oz.gelir, "parakalin", "SUM(E" + first + ":E" + last + ")");
    put("H" + tot, k.kalan, "parakalin", "SUM(H8:H" + last + ")");
    put("A" + kal, up(t("Kalan kasa")) + "  (" + (eski ? t("Devir + kasa etkisi; bütün harcamalar kasadan düşer") : t("Devir + kasa etkisi; kart ve banka harcamaları nakit kasayı değiştirmez")) + ")", "kalin"); put("H" + kal, k.kalan, "kalan", "H" + tot);
    if (isClosed(ym)) put("A" + (kal + 1), up(t("Dönem kapandı")) + " · " + t("kalan kasa {ay} devrine aktarıldı", { ay: monthLabel(addMonth(ym, 1)) }), "etiket");
    // F-22: an entry with an invalid amount (negative, above the ceiling, unreadable) is not written to the sheet: say so, with the rows (date, name, amount as written)
    const gecersiz = S.items.filter(e => (e.date || "").slice(0, 7) === ym && !K.tutarGecerli(e)).sort(K.cmpEntry);
    const gAc = K.gecersizAcilis(S.set).map(x => x.tur === "kasa" ? t("Başlangıç kasası") : x.ad);   // CT-T3: an opening counted as 0 is said in the sheet too
    const notA6 = [gecersiz.length ? t("{n} kaydın tutarı geçersiz olduğu için bu sayfada yok:", { n: gecersiz.length }) + " " + gecersiz.slice(0, 10).map(e => K.dmy(e.date) + " " + String(e.vendor || e.desc || "—").slice(0, 30) + " " + String(e.amount === undefined || e.amount === null ? "" : e.amount).slice(0, 24)).join("; ") + (gecersiz.length > 10 ? "…" : "") : "",
      gAc.length ? t("Başlangıç tutarı {sinir} sınırını aşıyor ya da okunamıyor; 0 sayıldı ({liste}). Ayarlar’dan düzeltin.", { sinir: tutarSiniri(), liste: gAc.join(", ") }) : ""].filter(Boolean).join(" | ");
    if (notA6) put("A6", notA6, "etiket");
    const kek = its.map(e => K.hesabaGirer(e, S.set, hIdx2) ? Math.round(kasaEtki(e) * 100) : 0), gir = r2(kek.reduce((a, x) => a + (x > 0 ? x : 0), 0) / 100), cik = r2(kek.reduce((a, x) => a - (x < 0 ? x : 0), 0) / 100);
    put("A5", k.devir, "para", "H8");
    // one definition for Excel, PDF and the screen (kasaFor): old rule → money in / net spending (a refund lowers it); account rule → what moved in and out of the cash accounts
    if (eski) { put("C5", k.in, "paragelen", "E" + tot); put("D5", k.out, "para", "D" + tot); }
    else { put("C5", gir, "paragelen", 'SUMIF(H' + first + ':H' + last + ',">0")'); put("D5", cik, "para", '-SUMIF(H' + first + ':H' + last + ',"<0")'); } put("E5", k.kalan, "kalan", "H" + kal);
    if (eski) { put("G5", sp.nakit, "para"); put("H5", sp.kart, "para"); if (sp.none) put("I5", sp.none, "para"); }
    else { put("G5", oz.gelir, "paragelen", "E" + tot); put("H5", oz.gider, "para", "D" + tot); }
    return { ad: K.monthName(+ym.slice(5, 7)) + "_" + ym.slice(0, 4), sutunlar: [12, 24, 30, 15, 15, 22, 20, 15, 34], dondur: 8,
      birlesik: ["A1:C1", "A2:C2", "E1:F1", "E2:F2", "A4:B4", "A5:B5", "A8:G8", "A" + tot + ":C" + tot, "A" + kal + ":G" + kal], hucreler: H };
  }




  /* ---------------- sign-in first: the book opens after the Google account is connected (later it also works offline) ---------------- */
  const girisGerekli = () => S.mode === "live" && !S.terms && !!(S.senk && S.senk.hazir && S.senk.zorunlu && !S.senk.bagli);
  // signed in, but this Google account may not use Yachting Master (closed, time over) or it is still being checked
  const erisimEngeli = () => S.mode === "live" && !S.terms && !!(S.senk && S.senk.bagli && S.senk.lisansAcik && !S.senk.izinli);
  const kilitli = () => girisGerekli() || erisimEngeli();
  const bugunISO = () => todayISO();
  const odemeSorunu = () => { const L = S.senk && S.senk.lisans; return L && L.izin && !L.kapali && L.abonelik && L.abonelik.odemeSorunu || null; };   // Paddle: ödeme alınamadı, ek süre
  function kalanGun() {
    const L = S.senk && S.senk.lisans;
    if (!L || !L.izin || !L.bitis || L.kapali) return null;
    return Math.round((new Date(L.bitis + "T12:00:00") - new Date(bugunISO() + "T12:00:00")) / 86400000);
  }
  function erisimHTML() {
    const b = S.senk, L = b.lisans;
    const kutu = (baslik, govde, dugmeler) => '<div class="giris"><img class="glogo" src="ikon.png" alt=""><h2>' + esc(baslik) + '</h2>' + govde + (dugmeler ? '<div class="gdugme">' + dugmeler + '</div>' : "") + (b.hesap ? '<p class="small">' + esc(t("Oturum açık: {hesap}", { hesap: b.hesap })) + '</p>' : "") + '</div>';
    if (!L && !b.lisansHata) return kutu(t("Erişim kontrol ediliyor…"), '<p class="lead"><span class="spin"></span>' + esc(t("Google hesabınızın Yachting Master erişimi kontrol ediliyor.")) + '</p>', "");
    const dene = '<button type="button" class="btn pri" id="erisimDene">' + esc(t("Yeniden dene")) + '</button>';
    const cik = '<button type="button" class="btn" id="erisimCikis">' + esc(t("Başka hesapla oturum aç")) + '</button>';
    const yedek = '<button type="button" class="btn" id="erisimYedek">' + esc(t("Yedek dosyası al")) + '</button>';
    const verim = '<p class="small">' + esc(t("Kayıtlarınız silinmedi: bu cihazda ve Google Drive’ınızda duruyor. Erişim açılınca kaldığınız yerden devam edersiniz.")) + '</p>';
    if (!L) return kutu(t("Erişim kontrol edilemedi"), '<p class="lead">' + esc(cumle(t(String(b.lisansHata || "")))) + ' ' + esc(t("İnternet bağlantınızı kontrol edip yeniden deneyin.")) + '</p>', dene + cik);
    const mesaj = L.mesaj ? '<div class="note"><span><b>' + esc(t("Yachting Master’ın notu")) + '</b>' + esc(L.mesaj) + '</span></div>' : "";
    if (L.izin && L.onbellek && !(L.bitis && L.bitis < bugunISO())) return kutu(t("İnternet bağlantısı gerekiyor"), '<p class="lead">' + esc(t("Yachting Master uzun süredir erişiminizi kontrol edemedi. İnternete bağlanıp yeniden deneyin.")) + '</p>' + verim, dene + yedek);
    const baslik = L.durum === "kapali" ? t("Hesabınız kullanıma kapalı") : L.deneme ? t("Deneme süreniz doldu") : t("Kullanım süreniz doldu");
    const acik = L.durum === "kapali" ? t("Bu Google hesabıyla Yachting Master şu an kullanılamıyor.") : t("Yachting Master’ı {tarih} tarihine kadar kullanabiliyordunuz.", { tarih: dmy(L.bitis) });
    return kutu(baslik, '<p class="lead">' + esc(acik) + ' ' + esc(t("Kullanmaya devam etmek için Yachting Master ile iletişime geçin.")) + '</p>' + mesaj + verim, dene + yedek + cik);
  }
  const GOOGLE_G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  function girisHTML() {
    return '<div class="giris"><img class="glogo" src="ikon.png" alt=""><h2>' + esc(t("Yachting Master’a hoş geldiniz")) + '</h2>' +
      '<p class="lead">' + esc(t("Başlamak için Google hesabınızla oturum açın. Kayıtlarınız Google Drive’ınızdaki “Yachting Master” klasöründe saklanır; telefonda ve bilgisayarda aynı defteri kullanırsınız. Yachting Master Drive’daki diğer dosyalarınızı göremez.")) + '</p>' +
      (S.gbag ? '<div class="gkutu">' + gAkisHTML(S.gbag) + '</div>' : '<button type="button" class="btn gbtn" id="gBagla">' + GOOGLE_G + '<span>' + esc(t("Google ile oturum aç")) + '</span></button>') +
      (S.gbag || !window.KJDriveIzin ? "" : KJDriveIzin.ipucu()) +
      '<p class="small">' + esc(t("İlk girişte internet gerekir; sonra internet olmadan da çalışır. Google parolanız Yachting Master’a girilmez.")) + '</p>' +
      (S.senk && S.senk.lisansAcik ? '<p class="small">' + esc(t("Oturum açtığınızda Google hesabınızın e-posta adresi, giriş tarihleri, cihaz türü ve uygulama sürümü yalnızca erişim yönetimi (deneme süresi, kullanım hakkı) için Yachting Master’a kaydedilir. Kayıtlarınız Yachting Master’a gönderilmez. Ayrıntılar Gizlilik Bildirimi’nde.")) + ' <a href="#" data-yasal-ac>' + esc(t("Gizlilik Bildirimi")) + '</a></p>' : "") + langSwitchHTML() + '</div>';
  }
  /* ---------------- home page (anasayfa.js): shown before signing in; the plan choice once after the first sign-in ---------------- */
  const kompaktMu = () => !WEB || kurulu() || MAGAZA();   // installed apps (Windows, iPhone/Android app): short form with "more information"
  function anasayfaHTML() {
    const A = S.anasayfa || {};
    return K.anasayfa.html({ magaza: MAGAZA(), kompakt: kompaktMu() && !A.girisli, acik: !!A.acik, donem: A.donem || "aylik", dil: K.lang, bolge: navigator.language, girisli: !!A.girisli, dilSecici: langSwitchHTML(), surum: SURUM });
  }
  // true when the home page must come first: sign-in is required and this device is not signed in (a signed-in user goes straight to the book; ?anasayfa=0 skips it)
  async function anasayfaGerekli() {
    if (!window.KJSenk || !K.anasayfa || /[?&]anasayfa=0(&|$)/.test(String(location.search))) return false;
    try { KJSenk.ayarla({ ortam: WEB ? "web" : "pc", api, ham, fotoURL, cihaz: WEB ? "iPhone" : "PC", surum: SURUM }); const b = await KJSenk.yenile(); return !!(b && b.hazir && b.zorunlu && !b.bagli); } catch (e) { return false; }
  }
  // after the first sign-in (and the access check): the plan choice, once per account on this device; the plan chosen on the home page comes first
  function planKontrol() {
    const A = K.anasayfa, b = S.senk;
    if (!A || !S._planAkis || MAGAZA() || !b || !b.bagli || !b.izinli || !b.lisans || S.terms) return;
    S._planAkis = false;
    const L = b.lisans, n = A.niyetOku();
    A.niyetSil();
    if (L.yonetici || L.kapali || !(L.deneme || L.durum === "deneme" || L.durum === "ucretsiz") || A.gorulduMu(b.hesap)) return;
    A.gorulduYaz(b.hesap);
    if (n && n.plan === "ucretsiz") { toast(t("Ücretsiz plan seçildi. İlk 30 gün tüm özellikler açık.")); return; }
    const goster = () => { if (modalOpen()) { setTimeout(goster, 3000); return; } $("#sheetHost").innerHTML = A.planPenceresi({ hesap: b.hesap, niyet: n, dil: K.lang, birim: A.birim(K.lang, navigator.language), odemeAdresi: (kod, donem) => odemeAdresi(kod, donem, b.hesap) }); };
    goster();
  }
  // after the first sign-in: the boat's details, unless they came from another device
  function openTekne() {
    const st = S.set;
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><form class="sheet" id="tekForm" role="dialog" aria-modal="true" aria-labelledby="sh" novalidate><h3 id="sh">' + esc(t("Tekne bilgileri")) + '</h3>' +
      '<p class="lead" style="margin:0 0 12px">' + esc(t("Bu bilgiler ekranın üstünde ve raporlarda görünür. Sonra Ayarlar’dan değiştirebilirsiniz.")) + '</p><div class="grid2">' +
      '<div class="field full"><label for="tk_ad">' + esc(t("Tekne adı (ya da şirket, ev)")) + '</label><input id="tk_ad" maxlength="80" value="' + esc(st.name || "") + '" placeholder="' + esc(t("Örn. M/Y Mavi Rüzgâr")) + '"></div>' +
      '<div class="field"><label for="tk_kap">' + esc(t("Kaptan (raporu hazırlayan)")) + '</label><input id="tk_kap" maxlength="80" value="' + esc(st.preparedBy || "") + '" placeholder="' + esc(t("Örn. Ad Soyad")) + '"></div>' +
      '<div class="field"><label for="tk_don">' + esc(t("Donatan (onaylayan)")) + '</label><input id="tk_don" maxlength="80" value="' + esc(st.approvedBy || "") + '" placeholder="' + esc(t("Örn. Ad Soyad (donatan ya da yetkilisi)")) + '"></div>' +
      '<div class="field"><label for="tk_kasa">' + esc(K.tp("Başlangıç kasası (₺)")) + '</label>' + numBox("tk_kasa", st.opening != null ? num(st.opening) : "", 2, ' data-neg="1"') + ' placeholder="' + esc(num(0)) + '"></div>' +
      '<div class="field"><label for="tk_tarih">' + esc(t("Başlangıç tarihi")) + '</label><input id="tk_tarih" type="date" value="' + esc(st.openingDate || todayISO()) + '"></div>' +
      paraSecHTML("tk_para") +
      '</div><div class="err-t" id="tkerr"></div><div class="acts"><button type="button" class="btn" id="closeSheet">' + esc(t("Sonra")) + '</button><div class="r"><button type="submit" class="btn pri" id="tkKaydet">' + esc(t("Kaydet ve başla")) + '</button></div></div></form></div>';
    setTimeout(() => { const f = $("#tk_ad"); if (f) f.focus(); }, 50);
  }
  async function tekneKaydet() {
    const ad = $("#tk_ad").value.trim(), kv = $("#tk_kasa").value.trim(), kasa = kv ? toNum(kv) : null;
    if (!ad) { $("#tkerr").textContent = t("Tekne adını yazın."); $("#tk_ad").focus(); return; }
    if (kv && isNaN(kasa)) { $("#tkerr").textContent = t("Başlangıç kasasını rakamla yazın."); return; }
    if (kasa != null && Math.abs(kasa) > K.TUTAR_USTSINIR) { $("#tkerr").textContent = t("Başlangıç tutarı {sinir} değerini aşamaz.", { sinir: tutarSiniri() }); return; }   // F-19
    const tv = $("#tk_tarih").value, yeniTarih = (!S.set.openingDate && tv === todayISO() && kasa == null ? "" : tv) || S.set.openingDate || todayISO();   // an untouched, pre-filled date is no change
    { const eng = acilisEngeli(kasa == null ? S.set.opening : kasa, (!S.set.openingDate && kasa == null && yeniTarih === todayISO()) ? S.set.openingDate : yeniTarih); if (eng) { $("#tkerr").textContent = engelMesaji(eng); return; } }
    const prev = JSON.stringify(S.set);
    Object.assign(S.set, { name: ad, preparedBy: $("#tk_kap").value.trim(), approvedBy: $("#tk_don").value.trim(), opening: kasa == null ? S.set.opening : r2(kasa), openingDate: yeniTarih });
    const yp = paraOku("tk_para"); if (yp !== (S.set.para || "TRY")) S.set.para = yp;
    if (!paraKilitli() && !S.items.length && $("#tk_para") && !$("#tk_para").disabled) { S.set.para = yp; S.set.paraSecildi = true; K.sonParaYaz(yp); }
    try { await persistSettings(); closeSheet(); render(); toast(t("Tekne bilgileri kaydedildi. İlk fişi ekleyebilirsiniz.")); }
    catch (e) { S.set = JSON.parse(prev); $("#tkerr").textContent = e.message; }
  }

  /* ---------------- access line and the owner's control centre (yonetim/Kod.gs) ---------------- */
  function erisimSatiri() {
    const L = S.senk && S.senk.lisans;
    if (!L || L.kapali || !S.senk.lisansAcik) return "";
    if (L.yonetici) return t("Yönetici · süresiz");
    if (!L.izin) return "";
    const tur = L.deneme ? t("Deneme") : t("Açık");
    return L.bitis ? t("{tur} · {tarih} tarihine kadar", { tur, tarih: dmy(L.bitis) }) : t("{tur} · süresiz", { tur });
  }
  const YDURUM = Object.assign(Object.create(null), { deneme: ["Deneme", "dene"], acik: ["Açık", "acik"], "suresi-doldu": ["Süresi doldu", "doldu"], kapali: ["Kapalı", "kapali"] });
  const gunFark = ymd => Math.round((new Date(ymd + "T12:00:00") - new Date(todayISO() + "T12:00:00")) / 86400000);
  function gunEkleISO(ymd, gun, ay) { const d = new Date(ymd + "T12:00:00"); if (ay) d.setMonth(d.getMonth() + ay); d.setDate(d.getDate() + (gun || 0)); return d.toISOString().slice(0, 10); }
  async function yonYukle(zorla) {
    S.yon = S.yon || { filtre: "hepsi", ara: "" };
    if (S.yon.veri && !zorla) return;
    S.yon.yukleniyor = true; S.yon.hata = "";
    if (S.tab === "yonetim") render();
    try { S.yon.veri = await KJSenk.yonetim({ islem: "liste" }); }
    catch (e) { S.yon.hata = e.message; }
    S.yon.yukleniyor = false;
    if (S.tab === "yonetim" && !modalOpen()) render();
  }
  function yKullanicilarHTML() {
    const Y = S.yon || {}, V = Y.veri;
    let h = '<div class="panel"><h3>' + esc(t("Kullanıcılar")) + '</h3><p class="lead">' + esc(t("Yachting Master’da oturum açan Google hesapları. Birini kapatabilir, süre verebilir ya da süresiz açabilirsiniz. Değişiklik, kişi uygulamayı yeniden açınca ya da en geç 6 saat içinde geçerli olur.")) + '</p>';
    if (Y.hata) h += '<div class="note err"><span><b>' + esc(t("Liste alınamadı")) + '</b>' + esc(Y.hata) + '</span><span class="btns"><button class="btn sm" id="yYenile">' + esc(t("Yeniden dene")) + '</button></span></div>';
    if (!V) return h + (Y.hata ? "" : '<p class="small"><span class="spin"></span>' + esc(t("Liste alınıyor…")) + '</p>') + '</div>';
    const l = V.kullanicilar || [], say = k => l.filter(x => x.kod === k).length;
    const sayac = [["hepsi", t("Toplam"), l.length], ["acik", t("Açık"), say("acik")], ["deneme", t("Deneme"), say("deneme")], ["suresi-doldu", t("Süresi doldu"), say("suresi-doldu")], ["kapali", t("Kapalı"), say("kapali")]];
    h += '<div class="ysay">' + sayac.map(([k, l2, n]) => '<button type="button" class="ykutu' + (Y.filtre === k ? " on" : "") + '" data-yfiltre="' + k + '"><b>' + n + '</b><span>' + esc(l2) + '</span></button>').join("") + '</div>';
    h += '<div class="ybar"><input id="yAra" type="search" placeholder="' + esc(t("E-posta ara")) + '" value="' + esc(Y.ara || "") + '" autocomplete="off"><button type="button" class="btn pri" id="yEkle">' + esc(t("Kişi ekle")) + '</button><button type="button" class="btn" id="yYenile"' + (Y.yukleniyor ? " disabled" : "") + '>' + esc(t("Yenile")) + '</button></div>';
    const q = (Y.ara || "").trim().toLowerCase();
    const g = l.filter(x => (Y.filtre === "hepsi" || x.kod === Y.filtre) && (!q || x.eposta.includes(q) || (x.not || "").toLowerCase().includes(q)))
      .sort((a, b) => (b.son || b.ilk || "").localeCompare(a.son || a.ilk || "") || a.eposta.localeCompare(b.eposta));
    if (!g.length) h += '<p class="small" style="margin:12px 0 0">' + esc(l.length ? t("Bu süzgece uyan kişi yok.") : t("Henüz kimse oturum açmadı.")) + '</p>';
    else h += '<div class="ylist">' + g.map(x => {
      const d = YDURUM[x.kod] || YDURUM.acik, kg = x.bitis ? gunFark(x.bitis) : null;
      const bit = x.bitis ? t("Bitiş {tarih}", { tarih: dmy(x.bitis) }) + (kg >= 0 ? " · " + t("{n} gün kaldı", { n: kg }) : "") : t("Süresiz");
      const son = x.son ? t("Son giriş {zaman}", { zaman: K.dateTime(new Date(x.son)) }) : t("Henüz giriş yapmadı");
      const pk = x.paket ? " · " + (PAKET_ADI()[x.paket] || x.paket) + (x.donem ? " (" + (x.donem === "yillik" ? t("yıllık") : t("aylık")) + ")" : "") : "";
      return '<button type="button" class="yrow" data-ykisi="' + esc(x.eposta) + '"><span class="ybil"><b>' + esc(x.eposta) + esc(pk) + '</b><span>' + esc(bit) + ' · ' + esc(son) + (x.cihaz ? ' · ' + esc(x.cihaz === "iphone" ? "iPhone" : x.cihaz === "windows" ? "Windows" : x.cihaz) : "") + (x.surum ? ' ' + esc(x.surum) : "") + '</span>' + (x.not ? '<span class="ynot">' + esc(x.not) + '</span>' : "") + '</span><span class="yrozet ' + d[1] + '">' + esc(t(d[0])) + '</span></button>';
    }).join("") + '</div>';
    h += '</div>';
    const A = V.ayar || { denemeGun: 30, yeniDurum: "Deneme" };
    h += '<div class="panel" id="yAyarPanel"><h3>' + esc(t("Yeni kullanıcılar")) + '</h3><p class="lead">' + esc(t("Biri ilk kez oturum açtığında ne olsun?")) + '</p>' +
      '<div class="yayar">' + [["Deneme", t("Deneme süresi verilsin")], ["Kapalı", t("Ben açana kadar kapalı kalsın")], ["Açık", t("Süresiz açık olsun")]].map(([v, l2]) => '<label class="check"><input type="radio" name="yYeni" value="' + v + '"' + (A.yeniDurum === v ? " checked" : "") + '> <span>' + esc(l2) + '</span></label>').join("") + '</div>' +
      '<div class="field" style="max-width:220px;margin-top:8px"><label for="yGun">' + esc(t("Deneme süresi (gün)")) + '</label><input id="yGun" type="number" min="1" max="3650" inputmode="numeric" value="' + esc(A.denemeGun) + '"></div>' +
      '<div class="btns" style="justify-content:flex-start;margin-top:10px"><button type="button" class="btn pri" id="yAyarKaydet">' + esc(t("Kaydet")) + '</button></div>' +
      '<p class="small" style="margin:12px 0 0">' + esc(t("Liste Google Drive’ınızdaki “Yachting Master Yönetim” tablosunda durur; oradan da düzenleyebilirsiniz.")) + '</p></div>';
    return h;
  }

  /* ---------------- admin panel: overview, users, plans, payments (yonetim/Kod.gs) ---------------- */
  const paketAd = (kod, ad) => PAKET_ADI()[kod] || ad || kod;   // görünen ad: Free / Starter / Pro / Advanced (sunucudaki eski adlardan bağımsız)
  const PAKET_ADI = () => { const o = Object.assign({}, K.PAKET_AD || { ucretsiz: "Free", basic: "Starter", pro: "Pro", fleet: "Advanced", standart: "Starter", premium: "Pro" }); if (K.lang === "tr") o.ucretsiz = "Ücretsiz"; return o; };   // standart/premium: 3.0 kodları
  const para = (n, c) => (c && c !== "TRY" ? K.dec(n) + " " + c : K.fx(n, "TRY"));   // Yachting Master's own prices: lira, whatever the book's currency
  function viewYonetim() {
    const Y = S.yon || {}, bol = Y.bolum || "ozet";
    const sek = [["ozet", t("Özet")], ["kullanicilar", t("Kullanıcılar")], ["paketler", t("Paketler")], ["odemeler", t("Ödemeler")]];
    let h = '<div class="ysekme" role="tablist">' + sek.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (k === bol) + '" class="' + (k === bol ? "on" : "") + '" data-ybolum="' + k + '">' + esc(l) + '</button>').join("") + '</div>';
    if (bol === "kullanicilar") return h + yKullanicilarHTML();
    if (Y.istHata) h += '<div class="note err"><span><b>' + esc(t("Bilgiler alınamadı")) + '</b>' + esc(Y.istHata) + '</span><span class="btns"><button class="btn sm" id="yIstYenile">' + esc(t("Yeniden dene")) + '</button></span></div>';
    if (!Y.ist) return h + (Y.istHata ? "" : '<div class="panel"><p class="small"><span class="spin"></span>' + esc(t("Bilgiler alınıyor…")) + '</p></div>');
    return h + (bol === "paketler" ? yPaketlerHTML() : bol === "odemeler" ? yOdemelerHTML() : yOzetHTML());
  }
  async function yIstYukle() {
    S.yon = S.yon || {}; S.yon.istHata = "";
    try { S.yon.ist = await KJSenk.yonetim({ islem: "istatistik" }); } catch (e) { S.yon.istHata = e.message; }
    if (S.tab === "yonetim" && !modalOpen()) render();
  }
  function cubuk(veri, deger, etiket) {   // a small bar chart (inline SVG)
    if (!veri.length) return "";
    const w = 600, hh = 120, n = veri.length, enb = Math.max(1, ...veri.map(deger)), bw = w / n;
    return '<svg class="ycubuk" viewBox="0 0 ' + w + ' ' + (hh + 18) + '" role="img">' + veri.map((d, i) => {
      const v = deger(d), y = hh - Math.round(v / enb * (hh - 6));
      return '<rect x="' + (i * bw + 2) + '" y="' + y + '" width="' + Math.max(2, bw - 4) + '" height="' + (hh - y) + '" rx="2"><title>' + esc(etiket(d)) + '</title></rect>';
    }).join("") + '<text x="0" y="' + (hh + 14) + '">' + esc(etiket(veri[0]).split(":")[0]) + '</text><text x="' + w + '" y="' + (hh + 14) + '" text-anchor="end">' + esc(etiket(veri[n - 1]).split(":")[0]) + '</text></svg>';
  }
  function yOzetHTML() {
    const st = S.yon.ist.istatistik, g = st.gelir;
    const kutu = (b, l, ek) => '<div class="ystat' + (ek ? " " + ek : "") + '"><span>' + esc(l) + '</span><b>' + esc(String(b)) + '</b></div>';
    let h = '<div class="panel"><h3>' + esc(t("Kullanıcılar")) + '</h3><div class="ystatlar">' +
      kutu(st.toplam, t("Toplam kullanıcı")) + kutu(st.bugunYeni, t("Bugün yeni")) + kutu(st.buAyYeni, t("Bu ay yeni")) + kutu(st.bugunAktif, t("Bugün giriş yapan")) +
      kutu(st.aktifUcretli, t("Aktif abone"), "vurgu") + kutu(st.deneme, t("Denemede")) + kutu(st.basic != null ? st.basic : st.standart, "Starter") + kutu(st.pro != null ? st.pro : st.premium, "Pro") + kutu(st.fleet || 0, "Advanced") + kutu(st.odemeSorunu || 0, t("Ödeme sorunu")) +
      kutu(st.ucretsiz, t("Ücretsiz")) + kutu(st.suresiDoldu, t("Süresi dolan")) + kutu(st.kapali, t("Kapalı / iptal")) + kutu(st.windows + " · " + st.iphone, t("Windows · iPhone")) +
      '</div><p class="seglbl" style="margin:14px 0 4px">' + esc(t("Son 30 günde yeni kullanıcılar")) + '</p>' + cubuk(st.gunluk, d => d[1], d => dmy(d[0]) + ": " + d[1]) + '</div>';
    // gelir para birimine göre ayrı gösterilir (EUR ve TL çevrilmeden toplanmaz); eski sunucuda yalnızca gelir/aylikGelir (TL) vardır
    const GP = st.gelirPara || {}, AP = st.aylikGelirPara || {}, PB = Object.keys(GP).sort((a, b) => (a === "EUR" ? 0 : a === "TRY" ? 1 : 2) - (b === "EUR" ? 0 : b === "TRY" ? 1 : 2) || (a < b ? -1 : 1));
    const sifir12 = (st.aylikGelir || []).map(d => [d[0], 0]), gelirler = PB.length ? PB.map(c => [c, GP[c], (AP[c] && AP[c].length) ? AP[c] : sifir12]) : [["TRY", g, st.aylikGelir || []]];
    h += '<div class="panel"><h3>' + esc(t("Gelir") + " (" + t("brüt") + ")") + '</h3>' + gelirler.map(([c, x, ay]) => '<div class="ystatlar">' +
      kutu(para(x.bugun, c), t("Bugün") + " · " + c) + kutu(para(x.ay, c), t("Bu ay") + " · " + c, "vurgu") + kutu(para(x.yil, c), t("Bu yıl") + " · " + c) + kutu(para(x.toplam, c), t("Toplam") + " · " + c) + '</div>').join("") +
      '<div class="ystatlar">' + kutu(st.odemeSayisi, t("Ödeme kaydı")) + kutu(st.basarisiz, t("Başarısız ödeme")) + kutu(st.iade, t("İade")) + kutu(st.tersIbraz || 0, t("Ters ibraz")) +
      '</div>' + gelirler.map(([c, x, ay]) => '<p class="seglbl" style="margin:14px 0 4px">' + esc(t("Son 12 ayın geliri") + " · " + c) + '</p>' + cubuk(ay, d => Math.max(0, d[1]), d => monthLabel(d[0]) + ": " + para(d[1], c))).join("") +
      '<p class="small" style="margin:10px 0 0">' + esc(t("Gelir, “Ödemeler” sayfasındaki başarılı kayıtlardan hesaplanır; iadeler ve ters ibrazlar düşülür. Ödeme sağlayıcısı bağlanınca kayıtlar kendiliğinden gelecek.")) + ' ' + esc(t("Tutarlar brüttür: vergi dâhil, komisyon öncesi.")) + '</p></div>';
    const sv = st.sunucu || {};
    h += '<div class="panel"><h3>' + esc(t("Sistem ve maliyet")) + '</h3><div class="kv">' +
      '<div><span>' + esc(t("Sunucu")) + '</span><b>' + esc(sv.tur || "") + '</b></div>' +
      '<div><span>' + esc(t("Aylık sunucu maliyeti")) + '</span><b>' + tl(sv.aylikMaliyet || 0) + '</b></div>' +
      '<div><span>' + esc(t("Bugünkü dış istek (tahmini) / günlük kota")) + '</span><b>' + (sv.bugunTahminiDisIstek || 0) + ' / ' + (sv.gunlukDisIstekKotasi || 0) + '</b></div></div>' +
      '<p class="small" style="margin:10px 0 0">' + esc(t("Google Apps Script ve E-Tablolar ücretsiz kotayla çalışır. Kur verisi (Trunçgil, TCMB) ve site (GitHub Pages) da ücretsizdir.")) + '</p></div>';
    return h;
  }
  // fiyat kutusu virgüllü doldurulur ("1,99"): kaydederken sayi() noktayı binlik ayracı sayıp sildiği için "1.99" 199 olurdu
  // YJ-FORM: aşağıdaki üç satır ve odemeTutari, test/yonetim_girdi.test.js tarafından bu dosyadan çekilip sınanır
  const fiyatKutu = x => x == null || x === "" ? "" : String(x).replace(".", ",");
  const paketSayi = x => { const s = String(x).trim(); if (!/^[\d.,]*$/.test(s)) return NaN; return +(/,/.test(s) ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s); };   // "1.99" ondalık, "1.000" binlik, "1.234,56" Türkçe
  const tlSayi = x => String(x).trim() === "" ? "" : paketSayi(x);   // boş TL kutusu = TL fiyatı yok
  const kurus = x => Math.round(x * 100) / 100;   // denetimler kuruşa yuvarlanmış değer üzerinde yapılır (0,004 → 0,00)
  const fiyatHata = (a, y, ta, ty, kod) => { const ucretli = kod !== "ucretsiz", gecerli = x => Number.isFinite(x) && x >= 0 && (!ucretli || kurus(x) >= 0.01); return !(gecerli(a) && gecerli(y)) || !(ta === "" || gecerli(ta)) || !(ty === "" || gecerli(ty)); };   // "abc", "1e3", "-5", "1 990", "€1,99" → NaN/negatif: kaydedilmez; boş TL serbest; yuvarlanınca 0 olan fiyat ücretli pakette geçmez
  const fiyatOnay = (yeni, eski, esik = 100) => Number.isFinite(yeni) && kurus(yeni) !== kurus(eski || 0) && (kurus(yeni) > esik || (eski > 0 && kurus(yeni) > eski * 10));   // yalnızca değer değişmişse ve 10 katı ya da eşiği aşıyorsa onay ("1.990" gibi sıçrama)
  const tutarGecerli = x => Number.isFinite(x) && kurus(x) >= 0.01;   // ödeme tutarı boş, 0, yuvarlanınca 0 ya da sayı olmayan olamaz
  const hesabimFiyat = (p, donem, tr) => { const y = donem === "yillik", tl = y ? p.tlYillik : p.tlAylik; return tr && tl != null ? para(tl, "TRY") : para(y ? p.yillik : p.aylik, p.para); };   // Hesabım paket kartı: Türkiye'de TL, başka ülkede paketin parası (EUR)
  const trKullanici = () => !!(K.fiyat && K.fiyat.birim({ dil: dilSec(), bolge: navigator.language }) === "TRY");   // ödeme sayfasıyla AYNI kural (fiyat.js): arayüz dili Türkçe ya da tarayıcı bölgesi TR
  const odemeOnay = (tutar, p, donem, para) => { const y = donem === "yillik", ref = para === "TRY" ? (y ? p.tlYillik : p.tlAylik) : (para === p.para ? (y ? p.yillik : p.aylik) : null); return fiyatOnay(tutar, ref == null ? 0 : ref, para === "EUR" ? 100 : Infinity); };   // EUR: paketin fiyatının 10 katı ya da 100 € üstü; TL: 10 kat
  const odemeTutari = (p, donem, para) => { const y = donem === "yillik", v = para === "TRY" ? (y ? p.tlYillik : p.tlAylik) : (para === p.para ? (y ? p.yillik : p.aylik) : null); return v == null ? "" : String(v).replace(".", ","); };
  function yPaketlerHTML() {
    const P = S.yon.ist.paketler || [], A = (S.yon.veri && S.yon.veri.ayar) || {};
    let h = '<div class="panel"><h3>' + esc(t("Paketler ve fiyatlar")) + '</h3><p class="lead">' + esc(t("Fiyat ve özellikleri burada değiştirin; site ve uygulama yeni fiyatı hemen gösterir. Mevcut abonelerin ödediği tutar değişmez.")) + '</p>' +
      '<label class="check" style="margin:0 0 14px"><input type="checkbox" id="yUcretsiz"' + (A.ucretsizAcik ? " checked" : "") + '> <span>' + esc(t("Ücretsiz paket açık: deneme ya da abonelik süresi biten kişi kilitlenmez, Ücretsiz pakete düşer")) + '</span></label><div class="ypaketler">';
    h += P.map(p => '<form class="ypaket" data-ypaket="' + esc(p.kod) + '"><div class="field"><label>' + esc(t("Ad")) + '</label><input name="ad" maxlength="40" value="' + esc(p.ad) + '"></div>' +
      '<div class="grid2"><div class="field"><label>' + esc(t("Aylık fiyat") + " (" + p.para + ")") + '</label><input name="aylik" inputmode="decimal" value="' + esc(fiyatKutu(p.aylik)) + '"></div><div class="field"><label>' + esc(t("Yıllık fiyat") + " (" + p.para + ")") + '</label><input name="yillik" inputmode="decimal" value="' + esc(fiyatKutu(p.yillik)) + '"></div></div>' +
      '<div class="grid2"><div class="field"><label>' + esc(t("Aylık fiyat") + " (TL)") + '</label><input name="tlAylik" inputmode="decimal" value="' + esc(fiyatKutu(p.tlAylik)) + '"></div><div class="field"><label>' + esc(t("Yıllık fiyat") + " (TL)") + '</label><input name="tlYillik" inputmode="decimal" value="' + esc(fiyatKutu(p.tlYillik)) + '"></div></div>' +
      '<div class="field"><label>' + esc(t("Özellikler (her satıra bir tane)")) + '</label><textarea name="ozellikler" rows="5">' + esc(p.ozellikler.join("\n")) + '</textarea></div>' +
      '<label class="check"><input type="checkbox" name="satista"' + (p.satista ? " checked" : "") + '> <span>' + esc(t("Sitede satışta")) + '</span></label>' +
      '<div class="btns" style="justify-content:flex-start;margin-top:10px"><button type="submit" class="btn pri">' + esc(t("Kaydet")) + '</button><span class="small">' + esc(p.para) + '</span></div></form>').join("");
    return h + '</div></div>';
  }
  function yOdemelerHTML() {
    const O = S.yon.ist.odemeler || [];
    let h = '<div class="panel"><h3>' + esc(t("Ödeme geçmişi")) + '</h3><div class="ybar"><button type="button" class="btn pri" id="yOdemeEkle">' + esc(t("Ödeme ekle")) + '</button><button type="button" class="btn" id="yIstYenile">' + esc(t("Yenile")) + '</button></div>';
    if (!O.length) return h + '<p class="small" style="margin:0">' + esc(t("Henüz ödeme kaydı yok. Havale gibi elle alınan ödemeleri “Ödeme ekle” ile kaydedebilirsiniz; ödeme sağlayıcısı bağlanınca kayıtlar kendiliğinden gelecek.")) + '</p></div>';
    return h + '<div class="ytablo"><table><thead><tr><th>' + [t("Tarih"), t("E-posta"), t("Paket"), t("Tutar"), t("Durum"), t("Kaynak")].map(esc).join("</th><th>") + '</th></tr></thead><tbody>' +
      O.map(o => '<tr class="' + (o.durum === "Başarılı" ? "" : "soluk") + '"><td>' + esc(o.tarih ? dmy(o.tarih.slice(0, 10)) : "") + '</td><td>' + esc(o.eposta) + '</td><td>' + esc((PAKET_ADI()[o.paket] || o.paket) + " · " + (o.donem === "yillik" ? t("yıllık") : t("aylık"))) + '</td><td class="num">' + esc(para(o.tutar, o.para)) + '</td><td>' + esc(t(o.durum)) + '</td><td>' + esc(o.kaynak) + (o.islemNo ? " · " + esc(o.islemNo) : "") + '</td></tr>').join("") +
      '</tbody></table></div><p class="small" style="margin:8px 0 0">' + esc(t("Son 50 kayıt. Tamamı Drive’daki “Yachting Master Yönetim” tablosunun “Ödemeler” sayfasında.")) + '</p></div>';
  }
  async function yPaketKaydet(f) {
    const v = n => f.elements[n], sayi = paketSayi;
    const eski = ((S.yon.ist && S.yon.ist.paketler) || []).find(x => x.kod === f.dataset.ypaket) || {};
    const a = sayi(v("aylik").value), y = sayi(v("yillik").value), ta = tlSayi(v("tlAylik").value), ty = tlSayi(v("tlYillik").value);
    if (fiyatHata(a, y, ta, ty, f.dataset.ypaket)) { toast(t("Fiyatı kontrol edin.")); return; }
    const euroSicrama = eski.para === "EUR" && (fiyatOnay(a, eski.aylik) || fiyatOnay(y, eski.yillik)), tlSicrama = fiyatOnay(ta, eski.tlAylik, Infinity) || fiyatOnay(ty, eski.tlYillik, Infinity);
    if ((euroSicrama || tlSicrama) && !window.confirm(t("{tutar} kaydedilecek, emin misiniz?", { tutar: K.dec(a) + " / " + K.dec(y) + " " + eski.para + (ta === "" ? "" : " · " + K.dec(ta) + " / " + K.dec(ty) + " TL") }))) return;   // yalnızca Paketler formu: nokta ancak ardından tam 3 rakam gelirse binlik sayılır (genel sayı okuma kuralları değişmedi)
    const b = f.querySelector("button[type=submit]"); b.disabled = true;
    try {
      S.yon.ist = await KJSenk.yonetim({ islem: "paketKaydet", kod: f.dataset.ypaket, ad: v("ad").value.trim(), aylik: a, yillik: y, tlAylik: ta, tlYillik: ty, ozellikler: v("ozellikler").value, satista: v("satista").checked });
      render(); toast(t("{paket} kaydedildi.", { paket: v("ad").value.trim() }));
    } catch (e) { b.disabled = false; toast(e.message); }
  }
  async function yUcretsizAyar(acik) {
    try { S.yon.veri = await KJSenk.yonetim({ islem: "ayar", ucretsizAcik: acik }); toast(acik ? t("Ücretsiz paket açıldı.") : t("Ücretsiz paket kapatıldı.")); }
    catch (e) { toast(e.message); }
    render();
  }
  function openYOdeme() {
    const P = (S.yon.ist && S.yon.ist.paketler) || [];
    const sec = (ad, l) => '<select id="' + ad + '">' + l.map(([v, x]) => '<option value="' + esc(v) + '">' + esc(x) + '</option>').join("") + '</select>';
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><form class="sheet" id="yOdemeForm" role="dialog" aria-modal="true" aria-labelledby="sh" novalidate><h3 id="sh">' + esc(t("Ödeme ekle")) + '</h3><div class="grid2">' +
      '<div class="field full"><label for="yo_eposta">' + esc(t("Google hesabı (e-posta)")) + '</label><input id="yo_eposta" type="email" maxlength="254" autocomplete="off"></div>' +
      '<div class="field"><label for="yo_paket">' + esc(t("Paket")) + '</label>' + sec("yo_paket", P.filter(p => p.kod !== "ucretsiz").map(p => [p.kod, paketAd(p.kod, p.ad)])) + '</div>' +
      '<div class="field"><label for="yo_donem">' + esc(t("Dönem")) + '</label>' + sec("yo_donem", [["aylik", t("Aylık")], ["yillik", t("Yıllık")]]) + '</div>' +
      '<div class="field"><label for="yo_para">' + esc(t("Para birimi")) + '</label>' + sec("yo_para", [["EUR", "EUR"], ["TRY", "TRY (TL)"]]) + '</div>' +
      '<div class="field"><label for="yo_tutar">' + esc(t("Tutar")) + '</label><input id="yo_tutar" inputmode="decimal"></div>' +
      '<div class="field"><label for="yo_durum">' + esc(t("Durum")) + '</label>' + sec("yo_durum", [["Başarılı", t("Başarılı")], ["Başarısız", t("Başarısız")], ["İade", t("İade")]]) + '</div>' +
      '<div class="field"><label for="yo_tarih">' + esc(t("Tarih")) + '</label><input id="yo_tarih" type="date" value="' + todayISO() + '"></div>' +
      '<div class="field"><label for="yo_no">' + esc(t("İşlem no (isteğe bağlı)")) + '</label><input id="yo_no" maxlength="80"></div>' +
      '<div class="field full"><label for="yo_not">' + esc(t("Not")) + '</label><input id="yo_not" maxlength="300"></div>' +
      '<label class="check full"><input type="checkbox" id="yo_uygula" checked> <span>' + esc(t("Başarılı ödemeyle aboneliği aç ve bir dönem uzat")) + '</span></label>' +
      '</div><div class="err-t" id="yerr"></div><div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="submit" class="btn pri" id="yOdemeKaydet">' + esc(t("Kaydet")) + '</button></div></div></form></div>';
    // para birimi varsayılanı paketin parası; TRY seçilince tutar paketin TL fiyatıyla (tlAylik/tlYillik) dolar
    const fiyat = () => { const p = P.find(x => x.kod === $("#yo_paket").value); if (p) $("#yo_tutar").value = odemeTutari(p, $("#yo_donem").value, $("#yo_para").value); };
    const paraSec = () => { const p = P.find(x => x.kod === $("#yo_paket").value); $("#yo_para").value = p && p.para === "TRY" ? "TRY" : "EUR"; fiyat(); };
    $("#yo_paket").onchange = paraSec; $("#yo_donem").onchange = fiyat; $("#yo_para").onchange = fiyat; paraSec();
  }
  async function yOdemeKaydet() {
    const eposta = ($("#yo_eposta").value || "").trim().toLowerCase(), tutar = paketSayi($("#yo_tutar").value);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) { $("#yerr").textContent = t("E-posta adresini kontrol edin."); return; }
    if (!tutarGecerli(tutar)) { $("#yerr").textContent = t("Tutarı kontrol edin."); return; }
    const pk = ((S.yon.ist && S.yon.ist.paketler) || []).find(x => x.kod === $("#yo_paket").value) || {};
    if (odemeOnay(tutar, pk, $("#yo_donem").value, $("#yo_para").value) && !window.confirm(t("{tutar} kaydedilecek, emin misiniz?", { tutar: K.dec(tutar) + " " + $("#yo_para").value }))) return;
    const b = $("#yOdemeKaydet"); b.disabled = true;
    try {
      S.yon.ist = await KJSenk.yonetim({ islem: "odemeEkle", eposta, paket: $("#yo_paket").value, donem: $("#yo_donem").value, tutar, para: $("#yo_para").value, durum: $("#yo_durum").value, tarih: $("#yo_tarih").value, islemNo: $("#yo_no").value.trim(), not: $("#yo_not").value.trim(), uygula: $("#yo_uygula").checked });
      S.yon.veri = null; yonYukle(true);
      closeSheet(); render(); toast(t("Ödeme kaydedildi."));
    } catch (e) { b.disabled = false; $("#yerr").textContent = e.message; }
  }

  /* ---------------- my account: plan, subscription, payment history, deletion request ---------------- */
  async function hesYukle() {
    S.hes = { yukleniyor: true };
    if (S.tab === "hesabim") render();
    try { S.hes = { veri: await KJSenk.yonetim({ islem: "hesabim" }) }; } catch (e) { S.hes = { hata: e.message }; }
    if (S.tab === "hesabim" && !modalOpen()) render();
  }
  function viewHesabim() {
    const H = S.hes || {}, V = H.veri;
    if (H.hata) return '<div class="note err"><span><b>' + esc(t("Hesap bilgileri alınamadı")) + '</b>' + esc(H.hata) + '</span><span class="btns"><button class="btn sm" id="hesYenile">' + esc(t("Yeniden dene")) + '</button></span></div>';
    if (!V) return '<div class="panel"><p class="small"><span class="spin"></span>' + esc(t("Bilgiler alınıyor…")) + '</p></div>';
    const a = V.abonelik || {}, kg = V.bitis ? gunFark(V.bitis) : null;
    const durum = V.durum === "deneme" ? t("Deneme") + (V.bitis ? " · " + t("{n} gün kaldı", { n: Math.max(0, kg) }) : "") : V.durum === "acik" ? t("Aktif") : V.durum === "ucretsiz" ? t("Ücretsiz") : V.durum === "suresi-doldu" ? t("Süresi doldu") : t("Kapalı");
    let h = '<div class="panel hesap"><h3>' + esc(t("Hesabım")) + '</h3><div class="kv">' +
      '<div><span>' + esc(t("Google hesabı")) + '</span><b>' + esc(V.hesap) + '</b></div>' +
      '<div><span>' + esc(t("Paket")) + '</span><b>' + esc(paketAd(a.paket, a.paketAd) || "—") + (a.donem ? " · " + esc(a.donem === "yillik" ? t("yıllık") : t("aylık")) : "") + '</b></div>' +
      '<div><span>' + esc(t("Durum")) + '</span><b>' + esc(durum) + '</b></div>' +
      '<div><span>' + esc(V.durum === "deneme" ? t("Deneme bitişi") : t("Bitiş / yenileme")) + '</span><b>' + esc(a.yenileme ? dmy(a.yenileme) : V.bitis ? dmy(V.bitis) : t("Süresiz")) + '</b></div></div>' +
      (a.ozellikler && a.ozellikler.length ? '<ul class="hozellik">' + a.ozellikler.map(o => '<li>' + esc(t(o)) + '</li>').join("") + '</ul>' : "") +
      (a.planlanan ? '<p class="small" style="margin:10px 0 0">' + esc(t("{tarih} tarihinden sonra paketiniz {paket} olacak; o güne kadar şimdiki paketiniz açık.", { tarih: dmy(a.planlanan.tarih), paket: paketAd(a.planlanan.paket, a.planlanan.paketAd) })) + '</p>' : "") + '</div>';
    if (MAGAZA() && V.durum === "deneme") h += '<p class="small" style="margin:0 0 12px">' + esc(t("Deneme süresince tüm özellikler açıktır; süre bittiğinde devam etmek için ücretli bir plan gerekir.")) + '</p>';
    if (MAGAZA()) return h + '<div class="panel"><h3>' + esc(t("Hesap işlemleri")) + '</h3><p class="lead">' + esc(t("“Hesabımı sil” ile Yachting Master hesabınız hemen silinir ve oturumunuz kapanır.")) + '</p>' +
      '<div class="btns" style="justify-content:flex-start"><a class="btn" href="mailto:destek@yachtingmaster.com?subject=' + encodeURIComponent("Destek / Support") + '">' + esc(t("Destek")) + '</a><button class="btn danger" id="hesapSilAc">' + esc(t("Hesabımı sil")) + '</button></div></div>';   // store mode: plan status + deletion only
    if (a.odemeSorunu) h = '<div class="note err"><span><b>' + esc(t("Ödeme alınamadı, kartınızı güncelleyin")) + '</b>' + esc(t("Aboneliğiniz {tarih} tarihine kadar açık kalır. Kartınızı “Aboneliği yönet” bölümünden güncelleyebilirsiniz.", { tarih: dmy(a.odemeSorunu.ekSureSon) })) + '</span>' + (a.kaynak === "web" ? '<span class="btns"><button class="btn sm pri" id="hesYonet">' + esc(t("Aboneliği yönet")) + '</button></span>' : "") + '</div>' + h;
    const P = (V.paketler || []).filter(p => p.kod !== "ucretsiz");
    if (P.length) h += '<div class="panel"><h3>' + esc(t("Paketler")) + '</h3><div class="hpaketler">' + P.map(p => '<div class="hpaket' + (p.kod === a.paket ? " on" : "") + '"><b>' + esc(paketAd(p.kod, p.ad)) + '</b><span class="fiyat">' + esc(hesabimFiyat(p, "aylik", trKullanici())) + ' <small>/ ' + esc(t("ay")) + '</small></span><span class="small">' + esc(t("Yıllık {tutar}", { tutar: hesabimFiyat(p, "yillik", trKullanici()) })) + '</span><ul>' + p.ozellikler.map(o => '<li>' + esc(t(o)) + '</li>').join("") + '</ul>' +
      '<div class="btns" style="justify-content:flex-start;margin-top:8px"><a class="btn pri sm" target="_blank" rel="noopener" href="' + esc(odemeAdresi(p.kod, "aylik", V.hesap)) + '">' + esc(t("Aylık al")) + '</a><a class="btn sm" target="_blank" rel="noopener" href="' + esc(odemeAdresi(p.kod, "yillik", V.hesap)) + '">' + esc(t("Yıllık al")) + '</a></div></div>').join("") + '</div>' +
      // KDV notu yalnız TL gösterilirken; euroda fiyat.js'in "vergi Paddle ekranında gösterilir" metni; altında Paddle notu (son fiyat ödeme ekranında)
      '<p class="small" style="margin:10px 0 0">' + esc(t("Ödeme, güvenli Paddle sayfasında yapılır; paketiniz ödemeden hemen sonra açılır.")) + (K.fiyat ? " " + esc(K.fiyat.vergiNotu(trKullanici() ? "TRY" : "EUR", dilSec())) : "") + " " + esc(t("İlk ödemeden sonraki 14 gün içinde tam iade.")) + '</p>' +
      (K.fiyat ? '<p class="small" style="margin:6px 0 0">' + esc(K.fiyat.paddleNotu(dilSec())) + '</p>' : "") + '</div>';
    const O = V.odemeler || [];
    h += '<div class="panel"><h3>' + esc(t("Ödeme geçmişi")) + '</h3>' + (O.length ? '<div class="ytablo"><table><thead><tr><th>' + [t("Tarih"), t("Paket"), t("Tutar"), t("Durum")].map(esc).join("</th><th>") + '</th></tr></thead><tbody>' +
      O.map(o => '<tr><td>' + esc(o.tarih ? dmy(o.tarih.slice(0, 10)) : "") + '</td><td>' + esc((PAKET_ADI()[o.paket] || o.paket) + " · " + (o.donem === "yillik" ? t("yıllık") : t("aylık"))) + '</td><td class="num">' + esc(para(o.tutar, o.para)) + '</td><td>' + esc(t(o.durum)) + '</td></tr>').join("") + '</tbody></table></div>' : '<p class="small" style="margin:0">' + esc(t("Henüz ödeme yok.")) + '</p>') + '</div>';
    h += '<div class="panel"><h3>' + esc(t("Abonelik ve hesap işlemleri")) + '</h3><p class="lead">' + esc(t("Aboneliğinizi “Aboneliği yönet” ile değiştirebilir, ödeme kartınızı güncelleyebilir ya da istediğiniz zaman ücretsiz iptal edebilirsiniz. “Hesabımı sil” ile Yachting Master hesabınız hemen silinir ve oturumunuz kapanır.")) + '</p>' +
      '<div class="btns" style="justify-content:flex-start">' + (a.kaynak === "web" ? '<button class="btn pri" id="hesYonet">' + esc(t("Aboneliği yönet")) + '</button>' : "") + '<a class="btn" href="mailto:destek@yachtingmaster.com?subject=' + encodeURIComponent("Abonelik / Subscription") + '">' + esc(t("Destek ve abonelik")) + '</a><button class="btn danger" id="hesapSilAc">' + esc(t("Hesabımı sil")) + '</button></div></div>';
    return h;
  }
  function openYKisi(eposta) {
    const V = S.yon && S.yon.veri, x = eposta ? (V.kullanicilar || []).find(k => k.eposta === eposta) : null;
    const v = x || { eposta: "", durum: "Açık", bitis: "", mesaj: "", not: "" };
    const ilk = x ? (x.ilk ? t("İlk giriş {zaman}", { zaman: K.dateTime(new Date(x.ilk)) }) + " · " : "") + t("{n} giriş", { n: x.sayi || 0 }) : "";
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><form class="sheet" id="yForm" role="dialog" aria-modal="true" aria-labelledby="sh" novalidate><h3 id="sh">' + esc(x ? x.eposta : t("Kişi ekle")) + '</h3>' + (ilk ? '<p class="small" style="margin:-4px 0 12px">' + esc(ilk) + '</p>' : "") +
      '<div class="grid2">' +
      (x ? "" : '<div class="field full"><label for="y_eposta">' + esc(t("Google hesabı (e-posta)")) + '</label><input id="y_eposta" type="email" maxlength="254" autocomplete="off" placeholder="' + esc(t("Örn. ad.soyad@gmail.com")) + '"></div>') +
      '<div class="full"><p class="seglbl" style="margin-bottom:4px">' + esc(t("Durum")) + '</p><div class="seg" role="radiogroup">' + ["Açık", "Deneme", "Kapalı"].map(d => '<label><input type="radio" name="y_durum" value="' + d + '"' + (v.durum === d ? " checked" : "") + '><span>' + esc(t(d)) + '</span></label>').join("") + '</div></div>' +
      '<div class="field full"><label for="y_bitis">' + esc(t("Son kullanım günü (boş = süresiz)")) + '</label><div class="ybitis"><input id="y_bitis" type="date" value="' + esc(v.bitis || "") + '"><button type="button" class="btn sm" data-ysure="30g">' + esc(t("+30 gün")) + '</button><button type="button" class="btn sm" data-ysure="3a">' + esc(t("+3 ay")) + '</button><button type="button" class="btn sm" data-ysure="1y">' + esc(t("+1 yıl")) + '</button><button type="button" class="btn sm" data-ysure="yok">' + esc(t("Süresiz")) + '</button></div></div>' +
      '<div class="field"><label for="y_paket">' + esc(t("Paket")) + '</label><select id="y_paket"><option value="">' + esc(t("Pro (varsayılan)")) + '</option>' + ["ucretsiz", "basic", "pro", "fleet"].map(k => '<option value="' + k + '"' + (K.paketKodu(v.paket) === k ? " selected" : "") + '>' + esc(PAKET_ADI()[k]) + '</option>').join("") + '</select></div>' +
      '<div class="field"><label for="y_donem">' + esc(t("Dönem")) + '</label><select id="y_donem"><option value="">—</option><option value="aylik"' + (v.donem === "aylik" ? " selected" : "") + '>' + esc(t("Aylık")) + '</option><option value="yillik"' + (v.donem === "yillik" ? " selected" : "") + '>' + esc(t("Yıllık")) + '</option></select></div>' +
      '<div class="field full"><label for="y_mesaj">' + esc(t("Kişiye gösterilecek not (erişim kapalıyken)")) + '</label><input id="y_mesaj" maxlength="500" value="' + esc(v.mesaj || "") + '" placeholder="' + esc(t("Örn. Ödeme bekleniyor.")) + '"></div>' +
      '<div class="field full"><label for="y_not">' + esc(t("Kendi notunuz (yalnızca siz görürsünüz)")) + '</label><input id="y_not" maxlength="500" value="' + esc(v.not || "") + '" placeholder="' + esc(t("Örn. M/Y Mavi Rüzgâr, aylık")) + '"></div>' +
      '</div><div class="err-t" id="yerr"></div><div class="acts">' + (x ? '<button type="button" class="btn danger" id="ySil" data-eposta="' + esc(x.eposta) + '">' + esc(t("Kaydı sil")) + '</button>' : "") + '<div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="submit" class="btn pri" id="yKaydet">' + esc(t("Kaydet")) + '</button></div></div></form></div>';
    S.yKisi = x ? x.eposta : "";
  }
  function ySure(k) {
    const f = $("#y_bitis"); if (!f) return;
    if (k === "yok") { f.value = ""; return; }
    const bugun = todayISO(), taban = f.value && f.value >= bugun ? f.value : bugun;
    f.value = k === "30g" ? gunEkleISO(taban, 30) : k === "3a" ? gunEkleISO(taban, 0, 3) : gunEkleISO(taban, 0, 12);
    const acik = document.querySelector('input[name="y_durum"][value="Açık"]'), kap = document.querySelector('input[name="y_durum"]:checked');
    if (acik && kap && kap.value === "Kapalı") acik.checked = true;
  }
  async function yKaydet() {
    const eposta = S.yKisi || ($("#y_eposta").value || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) { $("#yerr").textContent = t("E-posta adresini kontrol edin."); return; }
    const d = document.querySelector('input[name="y_durum"]:checked');
    const b = $("#yKaydet"); b.disabled = true;
    try {
      S.yon.veri = await KJSenk.yonetim({ islem: "kaydet", eposta, durum: d ? d.value : "Açık", bitis: $("#y_bitis").value || "", mesaj: $("#y_mesaj").value.trim(), not: $("#y_not").value.trim(), paket: $("#y_paket").value, donem: $("#y_donem").value });
      if (S.yon.ist) yIstYukle();
      closeSheet(); render(); toast(t("{eposta} kaydedildi.", { eposta }));
    } catch (e) { b.disabled = false; $("#yerr").textContent = e.message; }
  }
  async function ySil(b) {
    if (!b.dataset.emin) { b.dataset.emin = "1"; b.textContent = t("Silmek için yeniden basın"); return; }
    b.disabled = true;
    try { S.yon.veri = await KJSenk.yonetim({ islem: "sil", eposta: b.dataset.eposta }); closeSheet(); render(); toast(t("Kayıt silindi.")); }
    catch (e) { b.disabled = false; $("#yerr").textContent = e.message; }
  }
  async function yAyarKaydet(b) {
    const y = document.querySelector('input[name="yYeni"]:checked'), gun = parseInt($("#yGun").value, 10);
    if (!(gun >= 1 && gun <= 3650)) { toast(t("Deneme süresi 1 ile 3650 gün arasında olmalı.")); return; }
    b.disabled = true;
    try { S.yon.veri = await KJSenk.yonetim({ islem: "ayar", yeniDurum: y ? y.value : "Deneme", denemeGun: gun }); render(); toast(t("Ayar kaydedildi.")); }
    catch (e) { b.disabled = false; toast(e.message); }
  }

  /* ---------------- reports page ---------------- */
  function viewRapor() {
    const ms = K.monthsWithData(S.items).slice().reverse();
    let h = '<div class="panel"><h3>' + esc(t("Raporlar")) + '</h3><p class="lead">' + esc(t("Bir ay seçip imza alanlı PDF kasa raporu ya da formüllü Excel tablosu alın.")) + '</p>';
    if (!ms.length) return h + '<p class="small" style="margin:0">' + esc(t("Rapora girecek fiş yok.")) + '</p></div>';
    h += '<div class="rlist">' + ms.map(m => { const k = kasaFor(m); return '<div class="rrow"><div class="rbil"><b>' + esc(monthLabel(m)) + (isClosed(m) ? ' <span class="mtag">' + esc(t("Kapandı")) + '</span>' : "") + '</b><span>' + esc(t("Harcama {tutar}", { tutar: tl(k.out) })) + ' · ' + esc(t("Gelen {tutar}", { tutar: tl(k.in) })) + ' · ' + esc(t("Kalan kasa")) + ' ' + tl(k.kalan) + '</span></div><div class="btns"><button type="button" class="btn sm" data-rapor="pdf" data-ay="' + m + '">PDF</button><button type="button" class="btn sm" data-rapor="xlsx" data-ay="' + m + '">Excel</button></div></div>'; }).join("") +
      (ms.length > 1 ? '<div class="rrow"><div class="rbil"><b>' + esc(t("Tüm aylar")) + '</b><span>' + esc(monthLabel(ms[ms.length - 1]) + " – " + monthLabel(ms[0])) + '</span></div><div class="btns"><button type="button" class="btn sm" data-rapor="pdf" data-ay="all">PDF</button><button type="button" class="btn sm" data-rapor="xlsx" data-ay="all">Excel</button></div></div>' : "") + '</div>';
    return h + '</div>';
  }

  /* ---------------- menu ---------------- */
  const MI = {
    ev: '<path d="M3 11l9-7 9 7v9H5z"/><path d="M9 20v-6h6v6"/>', foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', liste: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>', ozet: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>', rapor: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h4"/>',
    tekne: '<path d="M2 14h18l2-3-3 7H5z"/><path d="M6 14l2-4h8l3 4"/><path d="M9 10l1.5-3h4l1.5 3"/>', bulut: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.75 4.75 0 0 0 7 18.5z"/>',
    excel: '<path d="M4 4h16v16H4z"/><path d="M4 9h16M9 4v16"/>', yedek: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', ayar: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    kitap: '<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3"/><path d="M20 4v14h-6"/>', yasal: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', cikis: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
    kisi: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
    kart: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
    kisiler: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.9.2 5 2.6 5 5.8"/>'
  };
  const mik = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + MI[n] + '</svg>';
  function openMenu() {
    if (kilitli() || mustAccept()) return;
    const b = S.senk || {};
    const ogeler = [["ana", "ev", t("Ana sayfa")], ["list", "liste", t("Jurnal")], ["fisler", "foto", t("Fiş fotoğrafları")], ["sum", "ozet", t("Özet")], ["rapor", "rapor", t("Raporlar")], ["hesaplar", "kart", t("Hesaplar ve kartlar")], ["tekne", "tekne", t("Tekne bilgileri")], ["tekneler", "tekne", t("Tekneler")], ["sirket", "ozet", t("Şirket paneli")],
      ["hesap", "bulut", t("Google hesabı ve eşitleme")], ["excel", "excel", t("Excel’den içe aktar")], ["yedek", "yedek", t("Yedekler")], ["ayar", "ayar", t("Ayarlar")],
      ["#anasayfa", "ev", t("Tanıtım ve paketler")], ["#kilavuz", "kitap", t("Kullanım kılavuzu")], ["#yasal", "yasal", t("Yasal bilgiler")]];
    if (b.bagli && b.lisansAcik) ogeler.splice(4, 0, ["hesabim", "kisi", MAGAZA() ? t("Hesabım") : t("Hesabım ve abonelik")]);
    if (b.lisans && b.lisans.yonetici) ogeler.splice(3, 0, ["yonetim", "kisiler", t("Yönetim merkezi")]);
    if (b.bagli) ogeler.push(["#cikis", "cikis", t("Oturumu kapat")]);
    $("#sheetHost").innerHTML = '<div class="scrim cekmece" id="scrim"><nav class="drawer" aria-label="' + esc(t("Menü")) + '"><div class="dbas"><img src="ikon.png" alt=""><div><b>Yachting Master</b><span>' + esc(S.set.name || "") + '</span>' + (b.bagli && b.hesap ? '<span class="dhesap">' + esc(b.hesap) + '</span>' : "") + (erisimSatiri() ? '<span class="dhesap">' + esc(erisimSatiri()) + '</span>' : "") + '</div></div>' +
      ogeler.map(([k, i, l]) => '<button type="button" class="ditem' + (k === S.tab ? " on" : "") + '" data-menu="' + k + '">' + mik(i) + '<span>' + esc(l) + '</span></button>').join("") +
      '<div class="dsurum">Yachting Master ' + esc(SURUM) + '</div></nav></div>';
  }
  window.KJgit = k => menuSec(k === "io" ? "tum" : k);
  function yeniTekneAc() {
    menuSec("tekneler");
    setTimeout(() => { const i = $("#yeniTekne"); if (i) { i.focus(); i.scrollIntoView({ block: "center" }); const p = i.closest(".tkekle"); if (p) { p.classList.add("vurgu"); p.insertAdjacentHTML("afterend", '<p class="small pkipucu">' + esc(t("Yeni teknenin defteri açılınca para birimini seçersiniz.")) + '</p>'); } } }, 60);
  }
  window.KJtekne = () => openTekne();   // used by the tests to open the boat form   // used by the tests to open a page directly
  function menuSec(k) {
    closeSheet();
    if (k === "#anasayfa") { if (K.anasayfa) { S.anasayfa = { girisli: true, donem: "aylik" }; render(); window.scrollTo({ top: 0 }); } return; }
    if (k === "#kilavuz") { openDoc("kilavuz"); return; }
    if (k === "#yasal") { openTerms("view"); return; }
    if (k === "#cikis") { openSenkOff(); return; }
    let [tab, yer] = k.split("#");
    if (tab === "fisler" && !K.ozellikIste("fis_arsivi", t("Fiş arşivi"))) return;   // paket.js
    if (tab === "yonetim" && !(S.senk && S.senk.lisans && S.senk.lisans.yonetici)) tab = "ana";   // the control centre is for the owner only
    S.tab = tab; if (tab === "yonetim") { yonYukle(); yIstYukle(); } if (tab === "hesabim") hesYukle(); if (tab === "ana") S._anaGoruldu = false; render();
    if (yer) setTimeout(() => { const el = document.getElementById(yer); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 30);
    else window.scrollTo({ top: 0 });
  }

  /* ---------------- Google Drive synchronisation (engine in senk.js) ---------------- */
  function senkDurumMetni(b) {
    if (b.durum === "calisiyor") return t("Eşitleniyor…");
    if (b.durum === "cevrimdisi") return t("İnternet yok; değişiklikler bekliyor");
    if (b.durum === "hata") return t("Eşitlenemedi");
    if (b.son) return t("Eşitlendi · {saat}", { saat: hm(new Date(b.son)) });
    return t("Bağlı");
  }
  function senkPanel() {
    const b = S.senk || {};
    let h = '<div class="panel" id="senkPanel"><h3>' + esc(t("Google Drive eşitleme")) + '</h3>';
    if (!b.hazir) return h + '<p class="lead" style="margin:0">' + esc(t("Bu sürümde Google Drive eşitlemesi henüz etkin değil.")) + '</p></div>';
    if (b.bagli) {
      h += '<p class="lead">' + esc(t("Kayıtlarınız ve fiş fotoğrafları, Google Drive’ınızdaki “Yachting Master” klasörü üzerinden diğer cihazlarınızla kendiliğinden eşitlenir. İnternet yokken yapılan değişiklikler, bağlantı gelince gönderilir. Bu klasörü silmeyin ve adını değiştirmeyin.")) + '</p><p class="small">' + esc(t("Fiş fotoğraflarının ve raporların okunur kopyaları Drive’ınızda “Yachting Master Archive” klasöründe tekne ve aya göre ayrılır. Bu klasörü uygulama yönetir: içindekileri başka klasöre taşımayın. Klasörü paylaşırsanız bütün fişler paylaşılmış olur. Kendiniz açtığınız “Yachting Master Archive” klasörünü uygulama göremez; ayrı bir klasör açar. iPhone’da PDF raporlar Drive’a otomatik kaydedilmez, Excel raporları kaydedilir.")) + '</p>' +
        '<div class="kv senkkv"><span>' + esc(t("Bağlı hesap")) + '</span><b>' + esc(b.hesap || (b.lisans && b.lisans.hesap) || t("Google hesabı")) + '</b><span>' + esc(t("Durum")) + '</span><b>' + esc(senkDurumMetni(b)) + '</b>' + (erisimSatiri() ? '<span>' + esc(t("Kullanım")) + '</span><b>' + esc(erisimSatiri()) + '</b>' : "") + '</div>' +
        (window.KJDriveIzin ? KJDriveIzin.hataKutusu(b) : (b.durum === "hata" && b.hata ? '<p class="err-t" style="margin:8px 0 0">' + esc(b.hata) + '</p>' : "")) +
        '<div class="btns" style="justify-content:flex-start;margin-top:12px"><button class="btn pri" id="senkNow"' + (b.calisiyor ? " disabled" : "") + '>' + esc(t("Şimdi eşitle")) + '</button><button class="btn" id="senkOff">' + esc(b.zorunlu ? t("Oturumu kapat") : t("Bağlantıyı kes")) + '</button></div>';
    } else if (S.gbag) {
      h += gAkisHTML(S.gbag);
    } else {
      h += '<p class="lead">' + esc(t("Telefonda ve bilgisayarda aynı defteri kullanmak için Google hesabınızı bağlayın. Kayıtlar Google Drive’ınızdaki “Yachting Master” klasöründe tutulur; Drive’daki diğer dosyalarınıza erişilmez.")) + '</p>' +
        '<div class="btns" style="justify-content:flex-start"><button class="btn pri" id="gBagla">' + esc(t("Google hesabını bağla")) + '</button></div>' +
        (window.KJDriveIzin ? KJDriveIzin.ipucu() : "") + '<p class="small" style="margin:10px 0 0">' + esc(t("Eşitleme isteğe bağlıdır. Bağlamazsanız kayıtlarınız yalnızca bu cihazda kalır.")) + '</p>';
    }
    return h + '</div>';
  }
  function gAkisHTML(G) {
    return '<ol class="gsteps"><li>' + esc(t("Bu telefonda ya da herhangi bir bilgisayarda şu adresi açın:")) + ' <a href="' + esc(G.adres) + '" target="_blank" rel="noopener"><b>' + esc(G.adres.replace(/^https?:\/\/(www\.)?/, "")) + '</b></a></li>' +
      '<li>' + esc(t("Şu kodu yazın:")) + '<span class="gkod" id="gKod">' + esc(G.kod) + '</span><button type="button" class="btn sm" id="gKopya">' + esc(t("Kodu kopyala")) + '</button></li>' +
      '<li>' + esc(t("Google hesabınızı seçin ve Yachting Master’a izin verin. Bu ekran kendiliğinden devam eder.")) + '</li></ol>' +
      (window.KJDriveIzin ? KJDriveIzin.ipucu() : "") + '<p class="small" id="gDurum"><span class="spin"></span>' + esc(G.mesaj || t("Onay bekleniyor…")) + '</p>' +
      '<div class="btns" style="justify-content:flex-start"><button class="btn" id="gVazgec">' + esc(t("Vazgeç")) + '</button></div>';
  }
  function updSenk() {
    const el = $("#senkBtn"), b = S.senk; if (!el) return;
    el.hidden = !(b && b.bagli && S.mode === "live");
    if (el.hidden) return;
    el.className = "senkb " + (b.durum === "hata" ? "err" : b.durum === "cevrimdisi" ? "off" : b.durum === "calisiyor" ? "busy" : "ok");
    $("#senkLbl").textContent = b.durum === "calisiyor" ? t("Eşitleniyor…") : b.durum === "hata" ? t("Eşitlenemedi") : b.durum === "cevrimdisi" ? t("Çevrimdışı") : t("Eşitlendi");
    el.title = senkDurumMetni(b) + (b.hesap ? " · " + b.hesap : "");
  }
  function senkPanelYenile() { if (kilitli() || document.body.classList.contains("girisli")) { if (!modalOpen()) render(); return; } const p = $("#senkPanel"); if (p && (S.tab === "hesap" || S.tab === "tum")) p.outerHTML = senkPanel(); }
  async function gBagla(btn) {
    if (btn) btn.disabled = true;
    try {
      const r = await KJSenk.baslat();
      S.gbag = { kod: r.kod, adres: r.adres || "https://www.google.com/device", aralik: Math.max(2, +r.aralik || 5), bitis: Date.now() + (+r.sure || 900) * 1000 };
      senkPanelYenile(); S.gbag.t = setTimeout(gBekle, S.gbag.aralik * 1000);
    } catch (e) { if (btn) btn.disabled = false; toast(e.message); }
  }
  async function gBekle() {
    const G = S.gbag; if (!G) return;
    const bitti = m => { S.gbag = null; senkPanelYenile(); if (m) toast(m); };
    if (Date.now() > G.bitis) return bitti(t("Kodun süresi doldu. Yeniden deneyin."));
    let r = null;
    try { r = await KJSenk.bekle(); G.mesaj = ""; } catch (e) { G.mesaj = e.message; }
    if (S.gbag !== G) return;                                  // cancelled meanwhile
    if (r && r.durum === "tamam") { S.kurulumBekle = true; return bitti(t("Google Drive bağlandı. Kayıtlar eşitleniyor…")); }
    if (r && r.durum === "reddedildi") return bitti(t("İzin verilmedi; eşitleme açılmadı."));
    if (r && r.durum === "suresi-doldu") return bitti(t("Kodun süresi doldu. Yeniden deneyin."));
    if (r && r.yavasla) G.aralik += 5;
    const d = $("#gDurum"); if (d) d.innerHTML = '<span class="spin"></span>' + esc(G.mesaj || t("Onay bekleniyor…"));
    G.t = setTimeout(gBekle, G.aralik * 1000);
  }
  // online payment: the checkout runs on the website (Paddle), opened in the browser with the Google account filled in
  const odemeAdresi = (paket, donem, eposta) => "https://yachtingmaster.com/odeme.html?paket=" + encodeURIComponent(paket) + "&donem=" + donem + "&eposta=" + encodeURIComponent(eposta || "");
  async function abonelikYonet(b) {
    if (MAGAZA()) return;   // store mode: no payment portal
    b.disabled = true;
    try { const r = await KJSenk.yonetim({ islem: "abonelikYonet" }); if (r.adres) window.open(r.adres, "_blank", "noopener"); }
    catch (e) { toast(e.message); }
    b.disabled = false;
  }
  // account deletion (Google Play / App Store rule): the access record is deleted on the server, then the user is signed out
  function openHesapSil() {
    const V = (S.hes && S.hes.veri) || {};
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><h3 id="sh">' + esc(t("Hesabınız silinsin mi?")) + '</h3><div class="info">' +
      '<p>' + esc(t("{hesap} hesabının Yachting Master kaydı silinir: e-posta adresiniz, giriş bilgileriniz, paketiniz ve kalan süreniz. Bu işlem geri alınamaz; ödenmiş bir aboneliğiniz varsa kalan süresi de kaybolur.", { hesap: V.hesap || "" })) + '</p>' +
      '<p>' + esc(t("Kasa kayıtlarınız ve fişleriniz silinmez: bu cihazda ve Google Drive’ınızdaki “Yachting Master” klasöründe kalır. Onları isterseniz önce dışa aktarın, sonra kendiniz silin.")) + '</p>' +
      '<p class="small">' + esc(t("Yasal yükümlülük gereği ödeme kayıtları saklanır; ücretsiz denemenin yeniden başlamaması için e-postanızın geri çevrilemez bir özeti 2 yıl tutulur.")) + '</p></div>' +
      '<div class="err-t" id="hsErr"></div><div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="button" class="btn danger" id="hesapSilOk">' + esc(t("Hesabımı kalıcı olarak sil")) + '</button></div></div></div></div>';
  }
  async function hesapSil(b) {
    b.disabled = true;
    try {
      await KJSenk.yonetim({ islem: "hesapSil" });
      try { await KJSenk.cikis(); } catch (e) { }
      closeSheet(); S.hes = null; S.tab = "list"; render(); toast(t("Hesabınız silindi ve oturumunuz kapatıldı."));
    } catch (e) { b.disabled = false; const x = $("#hsErr"); if (x) x.textContent = e.message; }
  }
  function openSenkOff() {
    const zor = S.senk && S.senk.zorunlu;
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><h3 id="sh">' + esc(zor ? t("Oturum kapatılsın mı?") : t("Google Drive bağlantısı kesilsin mi?")) + '</h3><div class="info"><p>' + esc(zor ? t("Bu cihazdaki kayıtlar silinmez. Yeniden oturum açtığınızda kaldığınız yerden devam edersiniz. Diğer cihazlarınız ve Google Drive’daki kopya etkilenmez.") : t("Bu cihazdaki kayıtlar silinmez; bundan sonra yalnızca bu cihazda kalır. Diğer cihazlarınız ve Google Drive’daki kopya etkilenmez.")) + '</p><p class="small">' + esc(t("Drive’daki kopyayı tamamen silmek için oturumu kapattıktan sonra Google Drive’daki “Yachting Master” klasörünü silin.")) + '</p></div>' +
      '<div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Vazgeç")) + '</button><button type="button" class="btn danger" id="senkOffOk">' + esc(zor ? t("Oturumu kapat") : t("Bağlantıyı kes")) + '</button></div></div></div></div>';
  }
  // the user is typing in a box on the page (a reload would wipe what was typed)
  const yazarken = () => { if (modalOpen()) return true; const a = document.activeElement; return !!(a && a.closest && a.closest("#main") && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && !/^(radio|checkbox|file|button|submit)$/i.test(a.type)))); };
  function senkKur() {
    if (!window.KJSenk || S._senkKur) return;
    S._senkKur = true;
    KJSenk.kur({
      ortam: WEB ? "web" : "pc", api, ham, fotoURL, cihaz: WEB ? "iPhone" : "PC", surum: SURUM,
      onDurum: b => {
        const once = S.senk; S.senk = b; updSenk();
        // the sign-in toast ("Google Drive bağlandı…") must not stay on screen next to the missing-permission error
        if (b && b.durum === "hata" && b.kod === "izin" && (!once || once.kod !== "izin")) { const th = $("#toastHost"); if (th) th.innerHTML = ""; }
        planKontrol();
        if (!once || once.bagli !== b.bagli || once.hazir !== b.hazir || once.durum !== b.durum || once.calisiyor !== b.calisiyor || once.izinli !== b.izinli || once.lisansHata !== b.lisansHata || JSON.stringify(once.lisans) !== JSON.stringify(b.lisans)) senkPanelYenile();
        if (S.kurulumBekle && b.bagli && b.izinli && !b.calisiyor && b.durum !== "calisiyor") {
          S.kurulumBekle = false;
          setTimeout(async () => { try { await reload(); } catch (e) { } if (!S.set.name && !modalOpen()) openTekne(); }, 300);
        }
      },
      onYerelDegisti: () => { if (yazarken()) S._pending = true; else reload().catch(() => { }); },
      onKapaliDonem: liste => kapaliDonemUyari(liste),
      onTemizlenen: liste => temizlenenUyari(liste),
      onFisUyari: () => toast(t("Google Drive’ınızda yer kalmadı; fiş kopyaları ve raporlar yazılamadı. Depolama alanı açıp yeniden deneyin.")),
      onBilgi: o => { if (o.gelen || o.giden) toast(t("Eşitleme tamam: {gelen} kayıt geldi, {giden} kayıt gönderildi.", { gelen: o.gelen, giden: o.giden })); }
    }).catch(() => { S.senk = { hazir: false, bagli: false }; render(); });
  }

  // synchronisation brought settings that changed the cash carried by a closed month (K.kapaliDonemEtkisi): nothing is changed, but the
  // warning stays on the screen, in one list for all boats, until "Tamam" is pressed (a toast would be gone or overwritten)
  function kapaliDonemUyari(liste) {
    S.kdUyari = S.kdUyari || [];
    liste.forEach(w => { const m = K.kapaliDonemMetni(w); if (!S.kdUyari.includes(m)) S.kdUyari.push(m); });
    kapaliDonemSerit();
  }
  // entries that came in with an invalid date or currency (synchronisation, restore) were cleaned: the same banner lists them
  function temizlenenUyari(liste) {
    S.kdUyari = S.kdUyari || [];
    const m = K.temizMetni(liste); if (!S.kdUyari.includes(m)) S.kdUyari.push(m);
    kapaliDonemSerit();
  }
  function kapaliDonemSerit() {
    let el = document.getElementById("kdUyari");
    if (!S.kdUyari || !S.kdUyari.length) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement("div"); el.id = "kdUyari"; el.className = "kdserit"; el.setAttribute("role", "alert");   // look: .kdserit in index.html (theme colours)
      document.body.appendChild(el);
    }
    el.innerHTML = '<div class="kdliste">' + S.kdUyari.map(m => '<p>' + esc(m) + '</p>').join("") + '</div><div class="kdalt"><button type="button" class="btn pri" id="kdTamam">' + esc(t("Tamam")) + '</button></div>';
    el.querySelector("#kdTamam").onclick = () => { S.kdUyari = []; kapaliDonemSerit(); };
  }

  /* ---------------- updates ---------------- */
  async function guncelDenetle(simdi) {
    if (WEB) return;
    try { S.guncel = simdi ? await api("api/guncelleme/denetle", { method: "POST" }) : await api("api/guncelleme"); }
    catch (e) { if (simdi) toast(e.message); return; }
    if (simdi) toast(S.guncel && S.guncel.yeni ? t("Yeni sürüm var: {surum}", { surum: S.guncel.yeni.surum }) : t("Yachting Master güncel ({surum}).", { surum: SURUM }));
    if (!modalOpen() && !yazarken()) render();
  }
  function openGuncelle() {
    const y = S.guncel && S.guncel.yeni; if (!y) return;
    const not = y.notlar ? (y.notlar[K.lang] || (K.lang !== "tr" && y.notlar.en) || y.notlar.tr || "") : "";
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh" id="gunSheet"><h3 id="sh">' + esc(t("Yachting Master {surum}", { surum: y.surum })) + '</h3><div class="info">' + (not ? '<p>' + esc(not) + '</p>' : "") + '<p>' + esc(t("Yeni sürüm indirilip kurulacak. Program birkaç saniye kapanıp yeniden açılır; kayıtlarınıza ve ayarlarınıza dokunulmaz.")) + '</p></div><div class="err-t" id="gerr"></div>' +
      '<div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Sonra")) + '</button><button type="button" class="btn pri" id="guncelOk">' + esc(t("Şimdi güncelle")) + '</button></div></div></div></div>';
  }
  async function guncelKur(btn) {
    btn.disabled = true; btn.textContent = t("İndiriliyor…");
    try {
      await api("api/guncelle", { method: "POST" });
      $("#gunSheet").innerHTML = '<div class="done"><span class="oi x">↻</span><div><h3 style="margin-bottom:6px">' + esc(t("Güncelleniyor…")) + '</h3><div class="info"><p>' + esc(t("Program kapanıp yeni sürümle yeniden açılacak. Bu pencere kendiliğinden kapanır.")) + '</p></div></div></div>';
      setTimeout(() => { try { window.close(); } catch (e) { } }, 2500);
    } catch (e) {
      btn.disabled = false; btn.textContent = t("Yeniden dene"); const r = $("#gerr"); if (r) r.textContent = e.message;
      // Windows refused to start the downloaded installer: plain step-by-step help (guncel-yonerge.js)
      const gy = K.guncelYonerge;
      if (gy && gy.algila(e) && gy.goster($("#gunSheet"), e, () => api("api/guncelle/klasor", { method: "POST" }).catch(x => toast(x.message)), { indir: S.guncel && S.guncel.indir, kok: S.guncel && S.guncel.kok })) { if (r) r.textContent = ""; btn.hidden = true; }
    }
  }

  /* ---------------- iPhone: app start, updates, files ---------------- */
  async function swHazir() {
    if (!WEB) return;
    if (!("serviceWorker" in navigator)) throw new Error(t("Bu tarayıcı Yachting Master’ı çalıştıramıyor. iPhone’da Safari ile açın."));
    const reg = await navigator.serviceWorker.register("sw.js");
    if (!navigator.serviceWorker.controller) {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise(res => { navigator.serviceWorker.addEventListener("controllerchange", res, { once: true }); setTimeout(res, 4000); });
      if (!navigator.serviceWorker.controller) { location.reload(); await new Promise(() => { }); }
    }
    const izle = w => w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) { S.yeniSurum = true; if (S.mode === "live" && !modalOpen()) render(); } });
    if (reg.waiting && navigator.serviceWorker.controller) { swGuncelle(); await new Promise(() => { }); }   // a new version arrived while the app was closed: take it now
    reg.addEventListener("updatefound", () => izle(reg.installing));
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (S._yenile) location.reload(); });
    setInterval(() => reg.update().catch(() => { }), 3600e3);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => { }); });
    S.swReg = reg;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
  }
  // On the iPhone the app must be added to the Home Screen first: Safari keeps a separate storage for a page opened in a tab.
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const kurulu = () => navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  const PAYLAS = '<svg class="ik" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 10H5v11h14V10h-2"/></svg>';
  function openKurulum(sonra) {
    $("#sheetHost").innerHTML = '<div class="scrim" id="kurScrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><h3 id="sh">' + esc(t("Yachting Master’ı ana ekrana ekleyin")) + '</h3>' +
      '<ol class="gsteps"><li>' + esc(t("Safari’nin alt çubuğundaki Paylaş düğmesine dokunun:")) + ' ' + PAYLAS + '</li><li>' + esc(t("Listeden “Ana Ekrana Ekle”yi seçin, sonra “Ekle”ye dokunun.")) + '</li><li>' + esc(t("Yachting Master’ı bundan sonra ana ekrandaki simgesinden açın. İnternet olmadan da çalışır.")) + '</li></ol>' +
      '<p class="small">' + esc(t("Kayıtlar, ana ekrana eklenen uygulamanın kendi deposunda saklanır. Bu Safari sekmesinde girilen kayıtlar oraya geçmez; bu yüzden önce uygulamayı ekleyin.")) + '</p>' +
      '<div class="acts"><button type="button" class="btn" id="kurGec">' + esc(t("Safari’de devam et")) + '</button></div></div></div>';
    $("#kurGec").onclick = () => { $("#sheetHost").innerHTML = ""; sonra(); };
  }
  function swGuncelle() { S._yenile = true; const w = S.swReg && S.swReg.waiting; if (w) w.postMessage("guncelle"); else location.reload(); }
  // A file made on the phone: offered to share (Mail, WhatsApp, Save to Files…) or downloaded.
  async function dosyaVer(blob, ad) {
    const f = new File([blob], ad, { type: blob.type || "application/octet-stream" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: ad }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = ad; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }
  function dosyaHazir(baslik, ad, blob, tur) {
    $("#sheetHost").innerHTML = '<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh"><div class="done"><span class="oi' + (tur === "PDF" ? "" : " x") + '">' + esc(tur) + '</span><div><h3 id="sh" style="margin-bottom:6px">' + esc(baslik) + '</h3><div class="info"><p><b>' + esc(ad) + '</b></p><p class="small">' + esc(t("Paylaş’a dokunun: e-postayla ya da mesajla gönderebilir, “Dosyalar’a Kaydet” ile telefona kaydedebilirsiniz.")) + '</p></div></div></div>' +
      '<div class="acts"><div class="r"><button type="button" class="btn" id="closeSheet">' + esc(t("Kapat")) + '</button><button type="button" class="btn pri" id="shareFile">' + esc(t("Paylaş / Kaydet")) + '</button></div></div></div></div>';
    $("#shareFile").onclick = () => dosyaVer(blob, ad);
  }

  /* ---------------- data loading & sync ---------------- */
  function applyData(d) {
    const df = d.defter || {};
    S.items = Array.isArray(df.kayitlar) ? df.kayitlar : [];
    S.silinenler = df.silinenler && typeof df.silinenler === "object" ? df.silinenler : {};
    S.silinenKayitlar = df.silinenKayitlar && typeof df.silinenKayitlar === "object" ? df.silinenKayitlar : {};
    S.set = Object.assign(defaultSet(), df.ayarlar || {});
    K.setPara(S.set.para);
    if (!S.set.rates || typeof S.set.rates !== "object") S.set.rates = {};
    if (!Array.isArray(S.set.closed)) S.set.closed = [];
    S.setBase = clone(S.set);
    if (WEB && S.sifKopya === undefined) sifKopyaYukle();
    S.rev = d.rev; S.klasor = d.klasor || ""; S.dosya = d.dosya || "";
    if (d.uyari) S.notice = d.uyari;
    const bozuk = K.gecersizKayitlar(S.items);   // loaded or merged from another device: kept in the book, left out of every total
    if (bozuk.length) { const m = t("{n} kaydın tutarı eksi ya da geçersiz; bu kayıtlar hesaplara katılmadı. Listede “Geçersiz tutar” ile işaretli kayıtları açıp tutarı düzeltin ya da silin.", { n: bozuk.length }); if (!String(S.notice || "").includes(m)) S.notice = [S.notice, m].filter(Boolean).join(" "); }
    if (!S.period) S.period = curYM();
    applyLang();
    setTimeout(kuralDenetle, 400);
  }
  async function reload() { if (window.KJ_FILO) { await KJ_FILO.listeAl(); KJ_FILO.yenile(); } const d = await api("api/veri"); applyData(d); render(); if (S.terms) renderTerms(); }
  async function ping() {
    // T-H1-2: on the iPhone an api call can wait up to ~15 s for the service worker; pings must not pile up meanwhile
    if (S._pingSuruyor) return;
    S._pingSuruyor = true;
    try { const r = await api("api/ping"); if (r && (r.rev !== S.rev || (r.trev != null && r.trev !== S.filoRev) || S._pending) && !S.saving) { if (yazarken()) S._pending = true; else { S._pending = false; await reload(); } } } catch (e) { render(); }
    finally { S._pingSuruyor = false; }
  }

  /* ---------------- events ---------------- */
  document.addEventListener("click", e => {
    const t0 = e.target;
    const lg = t0.closest("[data-lang]"); if (lg && lg.closest(".langsw")) { setLanguage(lg.dataset.lang); return; }
    const tt = t0.closest("[data-ttab]"); if (tt && S.terms) { S.terms.tab = tt.dataset.ttab; renderTerms(); const b = $("#legalBox"); if (b) b.scrollTop = 0; return; }
    if (t0.closest("#acceptTerms")) { acceptTerms(t0.closest("#acceptTerms")); return; }
    if (t0.closest("#declineTerms")) { declineTerms(); return; }
    if (mustAccept()) return;
    if (window.KJ_FILO && KJ_FILO.tikla(t0)) return;   // Tekneler and Şirket paneli (tekne.js)
    if (t0.closest("#menuBtn")) { openMenu(); return; }
    const mo2 = t0.closest("[data-menu]"); if (mo2) { menuSec(mo2.dataset.menu); return; }
    if (t0.closest("#erisimDene")) { const b = t0.closest("#erisimDene"); b.disabled = true; KJSenk.lisansDenetle().then(() => { render(); const k = S.senk && S.senk.izinli; if (k) KJSenk.esitle(); else toast(t("Erişim hâlâ kapalı.")); }); return; }
    if (t0.closest("#erisimYedek")) { backupNow(); return; }
    if (t0.closest("[data-yasal-ac]")) { e.preventDefault(); openTerms("view"); return; }
    if (t0.closest("#erisimCikis")) { openSenkOff(); return; }
    const yf = t0.closest("[data-yfiltre]"); if (yf) { S.yon.filtre = yf.dataset.yfiltre; render(); return; }
    const yb = t0.closest("[data-ybolum]"); if (yb) { S.yon.bolum = yb.dataset.ybolum; render(); return; }
    if (t0.closest("#yIstYenile")) { S.yon.ist = null; render(); yIstYukle(); return; }
    if (t0.closest("#yOdemeEkle")) { openYOdeme(); return; }
    if (t0.closest("#hesYenile")) { hesYukle(); return; }
    const yk = t0.closest("[data-ykisi]"); if (yk) { openYKisi(yk.dataset.ykisi); return; }
    const ys = t0.closest("[data-ysure]"); if (ys) { ySure(ys.dataset.ysure); return; }
    if (t0.closest("#yEkle")) { openYKisi(null); return; }
    if (t0.closest("#yYenile")) { yonYukle(true); return; }
    if (t0.closest("#ySil")) { ySil(t0.closest("#ySil")); return; }
    if (t0.closest("#yAyarKaydet")) { yAyarKaydet(t0.closest("#yAyarKaydet")); return; }
    const rp = t0.closest("[data-rapor]"); if (rp) { S.period = rp.dataset.ay; render(); openExport(); const r = document.querySelector('input[name="fmt"][value="' + rp.dataset.rapor + '"]'); if (r) r.checked = true; return; }
    if (t0.closest("#senkBtn")) { S.tab = "hesap"; render(); window.scrollTo({ top: 0 }); return; }
    if (t0.closest("#gBagla")) { gBagla(t0.closest("#gBagla")); return; }
    if (t0.closest("#driveIzinVer")) { const b = t0.closest("#driveIzinVer"); b.disabled = true; KJDriveIzin.ver().then(() => gBagla()).catch(e => { b.disabled = false; toast(e.message); }); return; }
    if (t0.closest("#gKopya")) { const k = S.gbag && S.gbag.kod; if (k && navigator.clipboard) navigator.clipboard.writeText(k).then(() => toast(t("Kod kopyalandı."))).catch(() => { }); return; }
    if (t0.closest("#gVazgec")) { if (S.gbag) clearTimeout(S.gbag.t); S.gbag = null; senkPanelYenile(); return; }
    if (t0.closest("#senkNow")) { KJSenk.esitle(); return; }
    if (t0.closest("#senkOff")) { openSenkOff(); return; }
    if (t0.closest("#hesapEkle")) { if (hesapListe().filter(h => h.id !== "nakit" && h.durum !== "arsiv").length >= 2 && !K.ozellikIste("coklu_hesap", t("Birden çok kart ve hesap"))) return; openHesap(null); return; }   // Basic: nakit kasa + 2 hesap/kart (paket.js)
    if (t0.closest("#yeniKuralGec") || t0.closest("#kuralAc")) { openKural(false); return; }
    { const kb = t0.closest("[data-kural]"); if (kb) { kuralYaz(kb.dataset.kural); return; } }
    if (t0.closest("#trEkle")) { openSheet(null, "tr"); return; }
    if (t0.closest("#hesapSilBtn")) { hesapSilIslem(t0.closest("#hesapSilBtn").dataset.id); return; }
    { const hb = t0.closest("[data-hesap]"); if (hb) { openHesap(hb.dataset.hesap); return; } }
    if (t0.closest("#hesapSilAc")) { openHesapSil(); return; }
    if (t0.closest("#hesYonet")) { abonelikYonet(t0.closest("#hesYonet")); return; }
    if (t0.closest("#hesapSilOk")) { hesapSil(t0.closest("#hesapSilOk")); return; }
    if (t0.closest("#senkOffOk")) { const b = t0.closest("#senkOffOk"); b.disabled = true; KJSenk.cikis().then(() => { closeSheet(); S.tab = "list"; render(); toast(S.senk && S.senk.zorunlu ? t("Oturum kapatıldı.") : t("Google Drive bağlantısı kesildi.")); }).catch(e => { b.disabled = false; toast(e.message); }); return; }
    if (t0.closest("#guncelAc") || t0.closest("#guncelKur")) { openGuncelle(); return; }
    if (t0.closest("#guncelSonra")) { S.guncelSonra = true; render(); return; }
    if (t0.closest("#guncelOk")) { guncelKur(t0.closest("#guncelOk")); return; }
    if (t0.closest("#guncelNow")) { guncelDenetle(true); return; }
    if (t0.closest("#swGuncelle")) { swGuncelle(); return; }
    if (t0.closest("[data-addin]")) { openSheet(null, "in"); return; }
    if (t0.closest("[data-new]")) { openSheet(null); return; }
    const km = t0.closest("[data-kimden]"); if (km) { const fv = $("#f_vendor"); if (fv) { fv.value = km.dataset.kimden; const fd = $("#f_desc"); if (fd && !fd.value) fd.focus(); } return; }
    const qk = t0.closest("[data-quick]"); if (qk) { const src = S.items.find(x => x.id === qk.dataset.quick); if (src) fillFrom(src); return; }
    const go = t0.closest("[data-go]"); if (go) { S.tab = go.dataset.go; render(); const f = go.dataset.focus; if (f) setTimeout(() => { const el = document.getElementById(f); if (el) { el.scrollIntoView({ block: "center" }); el.focus(); } }, 50); return; }
    const mo = t0.closest("[data-month]"); if (mo) { S.period = mo.dataset.month; render(); return; }
    const ed = t0.closest("[data-edit]"); if (ed) { openSheet(ed.dataset.edit); return; }
    const lgl = t0.closest("[data-legal]"); if (lgl) { openTerms("view", lgl.dataset.legal); return; }
    if (t0.closest("#openLegalPdf")) { openDoc("yasal"); return; }
    if (t0.closest("#openGuide")) { openDoc("kilavuz"); return; }
    if (t0.closest("[data-dismiss]")) { S.notice = ""; render(); return; }
    if (t0.closest("#prevM") || t0.closest("#nextM")) { const ms = monthRange(), ix = ms.indexOf(S.period); const n = t0.closest("#prevM") ? ix + 1 : ix - 1; if (ms[n]) { S.period = ms[n]; render(); } return; }
    if (t0.closest("#newPeriod")) { openNewPeriod(); return; }
    if (t0.closest("#confirmNewP")) { confirmNewPeriod(t0.closest("#confirmNewP")); return; }
    if (t0.closest("#exportBtn")) { openExport(); return; }
    if (t0.closest("#runExport")) { runExport(t0.closest("#runExport")); return; }
    if (t0.closest("#saveNow") || t0.closest("#retrySave")) { manualSave(); return; }
    if (t0.closest("#openFolder")) { openPath("", false); return; }
    if (t0.closest("#backupNow")) { backupNow(); return; }
    const ro = t0.closest("[data-reopen]"); if (ro) { const m = ro.dataset.reopen; const prev = S.set.closed; S.set.closed = (S.set.closed || []).filter(x => x !== m); persistSettings().then(() => { S.period = m; render(); toast(t("{ay} yeniden açıldı.", { ay: monthLabel(m) })); }).catch(err => { S.set.closed = prev; toast(err.message); }); return; }
    if (t0.closest("#ocrBtn")) { if (S.ph && S.ph.blob && window.KJOcr) KJOcr.baslat({ blob: S.ph.blob, boxText, kategoriElle: () => { S.catTouched = true; } }); return; }
    if (t0.closest("#phView")) { const src = S.ph && S.ph.preview ? S.ph.preview : fotoURL(S.ph.id); const v = document.createElement("div"); v.className = "viewer"; v.id = "viewer"; v.innerHTML = '<img alt="' + esc(t("Fiş fotoğrafı")) + '" src="' + esc(src) + '"><button type="button" id="closeViewer">' + esc(t("Kapat")) + '</button>'; document.body.appendChild(v); return; }
    const fg = t0.closest("[data-fisgor]"); if (fg) { const v = document.createElement("div"); v.className = "viewer"; v.id = "viewer"; v.innerHTML = '<img alt="' + esc(t("Fiş fotoğrafı")) + '" src="' + esc(fotoURL(fg.dataset.fisgor)) + '"><button type="button" id="closeViewer">' + esc(t("Kapat")) + '</button>'; document.body.appendChild(v); return; }
    if (t0.closest("#closeViewer") || t0.id === "viewer") { const v = $("#viewer"); if (v) v.remove(); return; }
    if (t0.closest("#phRemove")) { S.ph.removed = true; S.ph.blob = null; if (S.ph.preview) URL.revokeObjectURL(S.ph.preview); S.ph.preview = null; $("#phBox").innerHTML = phBoxHTML(); return; }
    if (t0.id === "scrim" || t0.closest("#closeSheet")) { closeSheet(); return; }
    if (t0.closest("#delBtn")) { delItem(t0.closest("#delBtn")); return; }
    if (t0.closest("[data-silinenler]")) { openSilinenler(); return; }
    if (t0.closest("[data-geriyukle]")) { geriYukle(t0.closest("[data-geriyukle]")); return; }
    if (t0.closest("#copyBtn")) { const src = S.items.find(x => x.id === t0.closest("#copyBtn").dataset.id); closeSheet(); const c = Object.assign({}, src); delete c.id; delete c.photo; delete c.createdAt; delete c.updatedAt; delete c.ord; delete c.src; openSheet(null, null, c); return; }
    if (t0.closest("[data-yeni-tekne]")) { yeniTekneAc(); return; }
    if (t0.closest("[data-para-sifirla]")) { openParaSifirla(); return; }
    if (t0.closest("#psIndir")) { const b = t0.closest("#psIndir"); b.disabled = true; yedekIndir().then(() => { b.disabled = false; }, e => { b.disabled = false; const er = $("#pserr"); if (er) er.textContent = e.message; }); return; }
    if (t0.closest("[data-sif-geri]")) { sifGeriAc(); return; }
    if (t0.closest("[data-sif-sil]")) { sifKopyaSil(t0.closest("[data-sif-sil]")); return; }
    if (t0.closest("[data-para-esitle]")) { S.paraKartAtla = true; menuSec("hesap"); return; }   // the card is not skipped: it comes back when this page is left, unless the book arrived
    if (t0.closest("#doImport")) { doImport(); return; }
    if (t0.closest("#cancelImport")) { S.imp = null; render(); return; }
    if (t0.closest("#saveOp")) {
      const av = $("#opAmt").value.trim(), a = av ? toNum(av) : null, low = toNum($("#opLow").value || "0");
      if (av && isNaN(a)) { toast(t("Başlangıç kasasını rakamla yazın.")); return; }
      if (a != null && Math.abs(a) > K.TUTAR_USTSINIR) { toast(t("Başlangıç tutarı {sinir} değerini aşamaz.", { sinir: tutarSiniri() })); return; }   // F-19
      if (isNaN(low) || low < 0) { toast(t("Uyarı sınırını rakamla yazın (0 = kapalı).")); return; }
      const yeniTarih = $("#opDate").value || S.set.openingDate || (a == null ? null : todayISO());
      { const eng = acilisEngeli(a, yeniTarih); if (eng) { toast(engelMesaji(eng)); return; } }
      const prev = JSON.stringify(S.set);
      Object.assign(S.set, { name: $("#opName").value.trim(), preparedBy: $("#opPrep").value.trim(), approvedBy: $("#opAppr").value.trim(), opening: a == null ? null : r2(a), openingDate: yeniTarih, lowLimit: r2(low) });
      const yp = paraOku("opPara"); if (yp !== (S.set.para || "TRY")) S.set.para = yp;
      if (!paraKilitli() && !S.items.length && $("#opPara") && !$("#opPara").disabled) { S.set.para = yp; S.set.paraSecildi = true; K.sonParaYaz(yp); }
      persistSettings().then(() => { render(); toast(t("Ayarlar kaydedildi.")); }).catch(err => { S.set = JSON.parse(prev); toast(err.message); });
      return;
    }
  });
  document.addEventListener("submit", e => { if (e.target.id === "paraKart") { e.preventDefault(); paraKartKaydet(); } else if (e.target.id === "psForm") { e.preventDefault(); paraSifirla(); } else if (e.target.id === "form") { e.preventDefault(); saveForm(); } else if (e.target.id === "tekForm") { e.preventDefault(); tekneKaydet(); } else if (e.target.id === "hForm") { e.preventDefault(); hesapKaydet(); } else if (e.target.id === "yForm") { e.preventDefault(); yKaydet(); } else if (e.target.id === "yOdemeForm") { e.preventDefault(); yOdemeKaydet(); } else if (e.target.dataset && e.target.dataset.ypaket) { e.preventDefault(); yPaketKaydet(e.target); } });
  document.addEventListener("keydown", e => {
    const el = e.target;
    if (el && el.classList && el.classList.contains("num-in") && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const { g, d } = SEP();
      if (e.code === "NumpadDecimal" && e.key !== d) {        // the keypad's decimal key always gives the decimal mark
        e.preventDefault();
        if (!el.value.includes(d) && +(el.dataset.dec || 2) > 0) { const p = el.selectionStart; el.value = el.value.slice(0, p) + d + el.value.slice(el.selectionEnd); el.setSelectionRange(p + 1, p + 1); el._nokta = false; fmtNumBox(el); el.dispatchEvent(new Event("input", { bubbles: true })); }
        return;
      }
      const p = el.selectionStart;
      if (p === el.selectionEnd) {                            // step over a separator so Backspace/Delete remove a digit
        if (e.key === "Backspace" && p > 0 && el.value[p - 1] === g) el.setSelectionRange(p - 1, p - 1);
        else if (e.key === "Delete" && el.value[p] === g) el.setSelectionRange(p + 1, p + 1);
      }
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) { e.preventDefault(); manualSave(); return; }
    if (e.key === "Escape") { const v = $("#viewer"); if (v) { v.remove(); return; } if ($("#scrim")) closeSheet(); return; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((el || {}).tagName || "");
    if (typing || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || S.mode !== "live" || kilitli()) return;
    if (e.key === "n" || e.key === "N") { e.preventDefault(); openSheet(null); }
    else if (e.key === "g" || e.key === "G" || e.key === "i" || e.key === "I" || e.key === "İ") { e.preventDefault(); openSheet(null, "in"); }
  });
  document.addEventListener("paste", e => {
    const el = e.target;
    if (!(el && el.classList && el.classList.contains("num-in"))) return;
    const txt = (e.clipboardData || window.clipboardData).getData("text");
    if (!txt || !/\d/.test(txt)) return;
    const max = +(el.dataset.dec || 2), n = K.toNumInput(txt, max);   // the same rules as typing; a text that can mean two numbers is refused, never guessed
    e.preventDefault();
    if (isNaN(n)) { toast(t("Yapıştırılan “{metin}” sayısı belirsiz; tahmin edilmedi. Sayıyı kutuya elle yazın.", { metin: txt.trim().slice(0, 24) })); return; }
    el.value = boxText(el.dataset.neg === "1" ? n : Math.abs(n), max);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  document.addEventListener("input", e => {
    const tg = e.target;
    if (tg.classList && tg.classList.contains("num-in")) fmtNumBox(tg, e);
    if (tg.id === "yAra") { S.yon.ara = tg.value; clearTimeout(S._yt); S._yt = setTimeout(() => { render(); const q = $("#yAra"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 160); return; }
    if (tg.id === "q") { S.q = tg.value; S._focusQ = true; clearTimeout(S._qt); S._qt = setTimeout(render, 160); return; }
    if (tg.id === "f_cat") { S.catTouched = true; const lw = $("#ltWrap"); if (lw) lw.hidden = K.catKey(tg.value) !== "Yakıt" && !(toNum($("#f_lt").value) > 0); }
    if ((tg.id === "f_vendor" || tg.id === "f_desc") && !S.catTouched) { const c = K.guessCat($("#f_vendor").value, $("#f_desc").value); const fc = $("#f_cat"); if (fc) fc.value = K.catLabel(c); const lw = $("#ltWrap"); if (lw) { lw.hidden = c !== "Yakıt" && !(toNum($("#f_lt").value) > 0); if (c === "Yakıt" && !$("#f_lt").value) { const lt = K.parseLt($("#f_desc").value); if (lt > 0) { $("#f_lt").value = boxText(lt, 2); updLt(); } } } }
    if (tg.id === "f_rate") S.fxKaynak = null;   // typed by hand
    if (tg.id === "f_amount" || tg.id === "f_rate") { updFx(); updLt(); }
    if (tg.id === "f_lt") updLt();
    if (tg.id === "psSoz") psOnayDurumu();
  });
  document.addEventListener("change", e => {
    const tg = e.target;
    if (window.KJ_FILO && KJ_FILO.degisti(tg)) return;
    if (tg.id === "acc1" || tg.id === "acc2") { if (S.terms) { S.terms[tg.id === "acc1" ? "c1" : "c2"] = tg.checked; const b = $("#acceptTerms"); if (b) b.disabled = !(S.terms.c1 && S.terms.c2); } return; }
    if (tg.name === "lang") { setLanguage(tg.value); return; }
    if (tg.id === "yUcretsiz") { yUcretsizAyar(tg.checked); return; }
    if (tg.name === "scope") { fisSorusuYenile(); return; }   // the receipt question follows the chosen period
    if (tg.id === "guncelDenetim") { const prev = S.set.guncelleme; S.set.guncelleme = tg.checked; persistSettings().then(() => { toast(tg.checked ? t("Yeni sürümler kendiliğinden kontrol edilecek.") : t("Sürümlerin kendiliğinden kontrolü kapatıldı.")); if (tg.checked) guncelDenetle(false); }).catch(e => { S.set.guncelleme = prev; tg.checked = prev !== false; toast(e.message); }); return; }
    if (tg.name === "ty") {
      const ty = tg.value, gizli = ty === "in" || ty === "tr";
      const cw = $("#catWrap"); if (cw) cw.hidden = gizli;
      const lw = $("#ltWrap"); if (lw && ty !== "out") lw.hidden = true;
      const pw = $("#payWrap"); if (pw) pw.innerHTML = payHTML(ty, "");
      const fm = formMetin(ty), vl = $("#vendLbl"); if (vl) vl.textContent = fm.kim;
      const fv = $("#f_vendor"); if (fv) fv.placeholder = fm.kimOrn; const fd = $("#f_desc"); if (fd) fd.placeholder = fm.acOrn;
      const qb = $("#quickBox"); if (qb && !S.editing) qb.innerHTML = ty === "out" || ty === "in" ? quickHTML(ty) : "";
      $("#sh").textContent = sheetTitle(!!S.editing, ty === "in", false, ty); updFx(); return;
    }
    if (tg.id === "f_iadeOf" && tg.value) { const o = S.items.find(x => x.id === tg.value); if (o) { const fc = $("#f_cat"); if (fc) { fc.value = K.catLabel(o.cat); S.catTouched = true; } const fh = $("#f_hesap"), h = K.hesapBul(S.set, K.hesapOf(o)); if (fh && h && h.durum === "aktif") fh.value = h.id; const fv = $("#f_vendor"); if (fv && !fv.value) fv.value = o.vendor || ""; } return; }
    if (tg.id === "f_cur") { const cur = tg.value, PB = K.paraKodu(); const hk = cur !== PB ? K.hatirlananKur(S.set, cur) : null; const fr = $("#f_rate"); S.fxKaynak = hk ? { kaynak: hk.kaynak, tarih: hk.tarih } : null; if (fr) fr.value = hk ? K.dec(hk.kur) : ""; updFx(); updLt(); resmiKur(); if (cur !== PB && fr && !fr.value) fr.focus(); return; }
    if (tg.id === "periodSel") { S.period = tg.value; render(); return; }
    if (tg.id === "catSel") { S.cat = tg.value; render(); return; }
    if (tg.id === "file") { handleFile(tg.files[0]); tg.value = ""; return; }
    if (tg.id === "psKaydettim") { psOnayDurumu(); return; }
    if (tg.id === "restoreFile") { restoreFile(tg.files[0]); tg.value = ""; return; }
    if (tg.id === "f_photo") { pickPhoto(tg.files[0]); return; }
    if (tg.id === "sheetSel") { S.imp.sheet = tg.value; if (tg.value !== "__all") loadSingle(tg.value); S.imp.setOp = null; runParse(); render(); return; }
    if (tg.id === "hdrSel") { const I = S.imp; I.hdr = +tg.value; I.headers = headersOf(I.raw, I.hdr); I.map = mapFor(I.sheet, I.raw, I.hdr); runParse(); render(); return; }
    if (tg.dataset && tg.dataset.map) { S.imp.map[tg.dataset.map] = +tg.value; runParse(); render(); return; }
    if (tg.id === "setOp") { S.imp.setOp = tg.checked && !(S.set.closed || []).length; runParse(); render(); return; }
  });
  ["dragover", "dragenter"].forEach(ev => document.addEventListener(ev, e => { const d = e.target.closest && e.target.closest("#drop"); if (d) { e.preventDefault(); d.classList.add("over"); } }));
  document.addEventListener("dragleave", e => { const d = e.target.closest && e.target.closest("#drop"); if (d) d.classList.remove("over"); });
  document.addEventListener("drop", e => { const d = e.target.closest && e.target.closest("#drop"); if (d) { e.preventDefault(); d.classList.remove("over"); handleFile(e.dataTransfer.files[0]); } else if (e.dataTransfer && e.dataTransfer.files.length) e.preventDefault(); });
  document.addEventListener("dragover", e => { if (!(e.target.closest && e.target.closest("#drop"))) e.preventDefault(); });
  window.addEventListener("pagehide", () => { if (WEB) return; try { navigator.sendBeacon("api/veda?t=" + encodeURIComponent(TOKEN)); } catch (e) { } });

  /* ---------------- strip at the top: UTC and local time, TCMB exchange rates scrolling by ---------------- */
  const iki = n => String(n).padStart(2, "0");
  function saatYaz() {
    const d = new Date(), u = $("#saatUtc"), y = $("#saatYerel"), f = $("#saatFark");
    if (u) u.textContent = iki(d.getUTCHours()) + ":" + iki(d.getUTCMinutes()) + ":" + iki(d.getUTCSeconds());
    if (y) y.textContent = iki(d.getHours()) + ":" + iki(d.getMinutes()) + ":" + iki(d.getSeconds());
    const tr = $("#saatTarih"); if (tr) { const v = d.toLocaleDateString(K.loc, { day: "numeric", month: "long", year: "numeric", weekday: "short" }); if (tr.textContent !== v) tr.textContent = v; }
    if (f) { const m = -d.getTimezoneOffset(), h = Math.trunc(Math.abs(m) / 60), dk = Math.abs(m) % 60; f.textContent = "UTC" + (m < 0 ? "−" : "+") + h + (dk ? ":" + iki(dk) : ""); }
  }
  // live free-market rates and gold from Trunçgil Finans (free, no key, updated every few minutes);
  // if it cannot be reached, the TCMB daily rates from api/kur (the program, or kur.json on the site for the iPhone)
  const CANLI = "https://finans.truncgil.com/v4/today.json";
  const CANLI_KALEM = [["USD"], ["EUR"], ["GBP"], ["CHF"], ["GRA", "Gram altın"], ["CEYREKALTIN", "Çeyrek altın"], ["ONS", "Ons ($)"]];
  async function canliKurlar() {
    const ks = new AbortController(), zaman = setTimeout(() => ks.abort(), 8000);
    try {
      const r = await fetch(CANLI, { cache: "no-store", signal: ks.signal });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json(), kurlar = [];
      CANLI_KALEM.forEach(([k, ad]) => { const v = d[k]; if (v && +v.Buying > 0 && +v.Selling > 0) kurlar.push({ kod: k, ad: ad || "", alis: +v.Buying, satis: +v.Selling, degisim: isFinite(+v.Change) ? +v.Change : null, altin: v.Type === "Gold" }); });
      if (!kurlar.length) throw new Error("boş");
      const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)/.exec(d.Update_Date || "");
      return { kaynak: "Trunçgil Finans", canli: true, saat: m ? m[2] : "", tarih: m ? m[1] : "", kurlar };
    } finally { clearTimeout(zaman); }
  }
  const kurSayi = (v, ondalik) => new Intl.NumberFormat(K.loc, { minimumFractionDigits: ondalik, maximumFractionDigits: ondalik }).format(v);
  function kurCiz() {
    const kap = $("#kurKay"), don = $("#kurDon"), y = S.kur;
    if (!kap || !don) return;
    if (!y || !Array.isArray(y.kurlar) || !y.kurlar.length) { kap.hidden = true; return; }
    const bas = y.canli ? t("Serbest piyasa · {saat} · alış / satış", { saat: y.saat }) + " · " + y.kaynak
      : t("TCMB {tarih} · alış / satış", { tarih: y.tarih ? dmy(y.tarih) : "" }) + (y.eski ? " · " + t("son alınan") : "");
    const parca = '<span class="kbas">' + esc(bas) + '</span>' + y.kurlar.map(k => {
      const ad = k.altin && k.ad ? t(k.ad) : (k.birim > 1 ? k.birim + " " : "") + k.kod, n = k.altin ? 2 : 4;   // currencies by code (TCMB also sends long English names)
      const dg = k.degisim == null ? "" : '<em class="' + (k.degisim > 0 ? "yuk" : k.degisim < 0 ? "dus" : "") + '">' + (k.degisim > 0 ? "▲" : k.degisim < 0 ? "▼" : "•") + " %" + kurSayi(Math.abs(k.degisim), 2) + '</em>';
      return '<span class="kur"><b>' + esc(ad) + '</b> ' + kurSayi(k.alis, n) + ' <i>/</i> ' + kurSayi(k.satis, n) + (dg ? " " + dg : "") + '</span>';
    }).join("");
    don.innerHTML = '<span class="kparca">' + parca + '</span><span class="kparca" aria-hidden="true">' + parca + '</span>';
    kap.hidden = false;
    const w = don.firstElementChild.getBoundingClientRect().width;
    don.style.setProperty("--kursure", Math.max(24, Math.round(w / 45)) + "s");
  }
  async function kurYukle() {
    if (document.visibilityState === "hidden" && S.kur) return;   // nobody is looking: wait
    try { S.kur = await canliKurlar(); }
    catch (e) {
      if (!S.kur || !S.kur.canli || !S._tcmbDenendi) { try { S.kur = await api("api/kur"); S._tcmbDenendi = true; } catch (e2) { /* no rates: only the clocks */ } }
    }
    kurCiz();
  }

  /* ---------------- headings: every word starts with a capital ("Hakkında Ve Yasal Bilgiler"), with Turkish i → İ ---------------- */
  const BASLIK = ".sayfabas, .ditem span, .panel h3, .sheet h3, .empty h3, .hakkinda h2, .ozellik b, .kahraman h1, .dbas b";
  // words such as "iPhone" (a capital inside) are left as they are
  // (in English, short joining words stay small: "Terms of Use and Privacy")
  const TR_KUCUK = new Set(["ve", "veya", "ile", "ya", "ki", "de", "da", "mi", "mı", "mu", "mü"]);   // Turkish titles keep conjunctions and the question particle lowercase
  const EN_KUCUK = new Set(["a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of", "on", "or", "the", "to", "with"]);
  // only Turkish and English headings are written this way; the other languages keep the translator's capitals
  const basHarfli = m => K.lang !== "tr" && K.lang !== "en" ? m : m.replace(/(^|[\s(“"/–-])(\p{Ll})([^\s]*)/gu, (x, on, h, kalan, yer) => /\p{Lu}/u.test(kalan) || (yer > 0 && (K.lang === "en" ? EN_KUCUK : TR_KUCUK).has(h + kalan.replace(/[^\p{L}]/gu, ""))) ? x : on + h.toLocaleUpperCase(K.lang === "en" ? "en" : "tr") + kalan);
  function basliklar(kok) {
    const els = kok.matches && kok.matches(BASLIK) ? [kok] : [];
    if (kok.querySelectorAll) els.push(...kok.querySelectorAll(BASLIK));
    for (const el of els) {
      const yuru = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = yuru.nextNode(); n; n = yuru.nextNode()) { const v = basHarfli(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    }
  }
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) basliklar(n); else if (n.nodeType === 3 && n.parentElement && n.parentElement.closest(BASLIK)) { const v = basHarfli(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } })
    .observe(document.body, { childList: true, subtree: true });

  /* ---------------- start ---------------- */
  (async () => {
    saatYaz(); setInterval(saatYaz, 1000);
    if (window.KJ_FILO) KJ_FILO.kur({ S, api, render, toast, reload, esc, t, applyData, closeSheet });
    applyLang(); render();
    try { await swHazir(); if (window.KJ_FILO) await KJ_FILO.listeAl(); applyData(await api("api/veri")); S.mode = "live"; }
    catch (e) { S.mode = "error"; S.bootErr = e.message; }
    render();
    const basla = () => { if (S.mode === "live" && needTerms()) openTerms("accept"); else if (S.mode === "live") senkKur(); };
    const devam = () => { if (S.mode === "live" && WEB && IOS && !kurulu() && !S.items.length) openKurulum(basla); else basla(); };
    if (K.anasayfa) K.anasayfa.kur({
      durum: () => S.anasayfa, yenile: () => render(), bagli: () => !!(S.senk && S.senk.bagli), kapat: closeSheet,
      devam: () => { S.anasayfa = null; S._planAkis = true; render(); devam(); },      // home page -> the old start: terms -> Google sign-in -> (plan choice) -> book
      jurnal: () => { S.anasayfa = null; render(); window.scrollTo({ top: 0 }); },
      ode: (kod, donem) => { const h = S.senk && S.senk.bagli && S.senk.hesap; if (h && !MAGAZA()) window.open(odemeAdresi(kod, donem, h), "_blank", "noopener"); }
    });
    if (S.mode === "live" && await anasayfaGerekli()) { if ($("#paraKart")) $("#sheetHost").innerHTML = ""; S.anasayfa = { donem: "aylik", acik: false }; render(); } else devam();   // the currency card of the first render waits until after the home page
    setInterval(ping, 10000); setInterval(paraKartDenetle, 1500);
    if (S.mode === "live") { kurYukle(); setInterval(kurYukle, 60e3); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") kurYukle(); }); }
    if (S.mode === "live" && !WEB) { setTimeout(() => guncelDenetle(false), 12000); setInterval(() => guncelDenetle(false), 3600e3); }
  })();
})();
