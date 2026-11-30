/* Yachting Master — help for a Windows block on the update (desktop program only).
   The new installer carries no Windows (Authenticode) signature, so Smart App Control / an application control policy may refuse to
   start it ("Uygulama Denetimi ilkesi bu dosyayı engelledi"). The program's own Ed25519 check is separate and stays as it is.
   When the update cannot be started, this shows plain step-by-step help, a download link and "show in folder".
   Every text goes through K.esc(); the link is used only if it lies under the update folder the program itself trusts
   ("kok" from the server: guncellemeKoku in guncelle.go, or its signed move to a new address). No address is kept here (CTO Y-1). */
"use strict";
(function (g) {
  const K = g.KJ;
  // the server marks the case (kod "guncel-engel"); the words are a fallback for blocks that arrive as another message
  // T-H2-2: narrowed to the wording of a Windows policy block; general words ("engellendi", "access is denied") no longer count
  const BELIRTI = /uygulama denetimi|application control|app control|smart app|code integrity|policy has blocked|ilkesi.{0,20}engelle|windows kurulum dosyas/i;

  function algila(e) {
    if (!e) return false;
    const b = e.body || {};
    if (e.kod === "guncel-engel" || b.kod === "guncel-engel") return true;
    return BELIRTI.test(String(e.message || b.hata || ""));
  }

  // kok: https, a host, ending in "/", no spaces/quotes/brackets (the same rule as gecerliKok in guncelle.go, https only)
  const KOK_DESENI = /^https:\/\/[a-z0-9.-]+(?::\d{1,5})?\/(?:[^\s"'<>\\]*\/)?$/i;
  const guvenliKok = k => typeof k === "string" && k.length <= 200 && KOK_DESENI.test(k) ? k : "";
  const guvenliAdres = (u, kok) => {
    const k = guvenliKok(kok);
    return k && typeof u === "string" && u.length > k.length && u.startsWith(k) && !/[\s"'<>\\]/.test(u) ? u : "";
  };

  // the help box as HTML text (user and server texts are escaped)
  function html(e, ek) {
    const b = (e && e.body) || {}, t = K.t, esc = K.esc;
    const indir = guvenliAdres(b.indir || (ek && ek.indir), b.kok || (ek && ek.kok));
    return '<div class="guncel-yonerge" id="gyKutu" role="alert">' +
      '<h4>' + esc(t("Windows güncellemeyi çalıştırmadı")) + '</h4>' +
      '<p>' + esc(t("Yeni sürüm indirildi ve doğrulandı, ama Windows kurulum dosyasını güvenlik ilkesi gereği engelledi. Kayıtlarınıza dokunulmadı; şimdiki sürümle çalışmaya devam edebilirsiniz.")) + '</p>' +
      (b.dosya ? '<div class="pathbox">' + esc(t("Dosya: {ad}", { ad: b.dosya })) + '</div>' : "") +
      '<ol class="gy-adim"><li>' + esc(t("1) İndirilen kurulum dosyasına sağ tıklayın > Özellikler. Altta “Engellemeyi kaldır” kutusu varsa işaretleyip Uygula’ya basın.")) + '</li>' +
      '<li>' + esc(t("2) Dosyayı yeniden çalıştırın. “Windows bilgisayarınızı korudu” uyarısı çıkarsa “Ek bilgi” > “Yine de çalıştır” deyin.")) + '</li>' +
      '<li>' + esc(t("3) Hâlâ engelleniyorsa Windows Güvenliği > Uygulama ve tarayıcı denetimi > Akıllı Uygulama Denetimi ayarlarına bakın. Bu ayar bazı Windows sürümlerinde kapatıldıktan sonra yeniden açılamaz; kararı siz verin. İş bilgisayarıysa BT yöneticinize danışın.")) + '</li></ol>' +
      '<div class="btns" style="justify-content:flex-start">' +
      (b.dosya ? '<button type="button" class="btn sm" id="gyGoster">' + esc(t("Klasörde göster")) + '</button>' : "") +
      (indir ? '<a class="btn sm" id="gyIndir" href="' + esc(indir) + '" target="_blank" rel="noopener noreferrer">' + esc(t("Kurulum dosyasını tarayıcıyla indir")) + '</a>' : "") + '</div>' +
      (indir ? '<p class="small">' + esc(t("Dosyayı tarayıcınızla indirirseniz yukarıdaki adımlar genellikle uygulanabilir.")) + '</p>' : "") + '</div>';
  }

  // puts the box into the update window (replaces an earlier one); klasor() shows the downloaded file in its folder
  function goster(kok, e, klasor, ek) {
    if (!kok) return false;
    const eski = kok.querySelector("#gyKutu"); if (eski) eski.remove();
    const yer = kok.querySelector(".acts");
    const h = html(e, ek);
    if (yer) yer.insertAdjacentHTML("beforebegin", h); else kok.insertAdjacentHTML("beforeend", h);
    const gb = kok.querySelector("#gyGoster");
    if (gb && typeof klasor === "function") gb.onclick = () => klasor();
    return true;
  }

  K.guncelYonerge = { algila, html, goster, guvenliAdres, guvenliKok };
  if (typeof module !== "undefined") module.exports = K.guncelYonerge;
})(typeof window !== "undefined" ? window : globalThis);
