/* Yachting Master — "mağaza modu" (store mode): the Google Play (Android TWA) build of the web app.
   In store mode the app shows NO prices, NO "buy" buttons, NO Paddle links or notes and no "subscribe on the website" text; "Hesabım"
   only shows the plan status and the account deletion. The web/PWA, iPhone and Windows builds are not affected.
   Detection (KJ.magaza.modu()): the TWA opens the site with ?kaynak=twa (android/app/build.gradle), or the page was opened by the
   Android app itself (document.referrer = android-app://com.yachtingmaster.app). The answer is kept for the tab in sessionStorage
   (NOT localStorage: Chrome on Android shares localStorage with the TWA, which would switch the normal website into store mode). */
(function (g) {
  "use strict";
  const KJ = g.KJ = g.KJ || {};
  const PAKET = "com.yachtingmaster.app", ANAHTAR = "kj_magaza";
  let onbellek = null;
  function oturum(deger) {
    try { if (deger) g.sessionStorage.setItem(ANAHTAR, "1"); else return g.sessionStorage.getItem(ANAHTAR) === "1"; } catch (e) { /* private window: the address check still works */ }
    return false;
  }
  function hesapla() {
    let kaynak = "";
    try { const m = /[?&]kaynak=([^&#]*)/.exec(String((g.location && g.location.search) || "")); kaynak = m ? m[1] : ""; } catch (e) { kaynak = ""; }
    let ref = "";
    try { ref = String((g.document && g.document.referrer) || ""); } catch (e) { ref = ""; }
    if (kaynak === "twa" || ref.indexOf("android-app://" + PAKET) === 0) { oturum(true); return true; }
    return oturum(false);
  }
  const modu = () => (onbellek === null ? (onbellek = hesapla()) : onbellek);
  KJ.magaza = { modu, PAKET, sifirla: () => { onbellek = null; } };   // sifirla: for the tests
})(typeof window !== "undefined" ? window : globalThis);
