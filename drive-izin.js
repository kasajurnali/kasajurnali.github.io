/* Yachting Master — "Drive iznini ver": help for a Google sign-in where the Drive box was left unticked on Google's
   detailed permission screen (senk.js reports it as error code "izin"). The same code runs in the computer program and on the
   iPhone. It only builds small pieces of HTML (every text goes through K.t and is escaped) and restarts the permission flow:
   the old grant is cancelled (KJSenk.cikis → Google "revoke"), so Google asks for the Drive permission again.
   The click is handled in app.js (#driveIzinVer): ver() and then the normal sign-in (gBagla). */
"use strict";
(function (g) {
  const K = g.KJ;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const t = s => (K && K.t ? K.t(s) : s);
  const izinHatasi = b => !!(b && b.durum === "hata" && b.kod === "izin");
  // the error text of the sync panel, plus the one-tap button when the cause is the missing Drive permission
  function hataKutusu(b) {
    if (!b || b.durum !== "hata" || !b.hata) return "";
    return '<p class="err-t" style="margin:8px 0 0">' + esc(b.hata) + '</p>' +
      (izinHatasi(b) ? '<div class="btns" style="justify-content:flex-start;margin-top:8px"><button type="button" class="btn pri" id="driveIzinVer">' + esc(t("Drive iznini ver")) + '</button></div>' : "");
  }
  // short hint under the sign-in button / the code steps
  const ipucu = () => '<p class="small gipucu" style="margin:8px 0 0"><b>' + esc(t("Google izin ekranında Drive kutusunu işaretleyin.")) + '</b></p>';
  // restart the permission flow: forget the old grant here and at Google; the caller then starts a new sign-in
  async function ver() { if (!g.KJSenk) throw new Error("Google"); await g.KJSenk.cikis(); }
  g.KJDriveIzin = { hataKutusu, ipucu, ver, izinHatasi };
})(window);
