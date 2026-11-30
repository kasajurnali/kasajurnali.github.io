/* Yachting Master — the brand in one place (name and web address) and the "we have moved" notice shown on the old web addresses.
   KJ.marka = { ad, alanAdi, adres } (frozen). KJ.marka.eskiAdresMi(host) tells whether a host is one of the old addresses.
   The notice only appears when the page is opened from an OLD address (the data of a browser/iPhone app belongs to its address, so
   the records must be carried over by Google Drive sync or a backup file before the new address is used). It never touches records.
   Old names appear in this file only on the lines marked [eski-ad]; test/marka.test.js allows exactly those. */
(function (g) {
  "use strict";
  const KJ = g.KJ = g.KJ || {};
  const AD = "Yachting Master", ALANADI = "yachtingmaster.com";
  const ESKI_ALANLAR = ["yachtingjurnal.com", "www.yachtingjurnal.com"];   // [eski-ad]
  const eskiAdresMi = host => ESKI_ALANLAR.indexOf(String(host || "").toLowerCase()) >= 0;
  const M = { ad: AD, alanAdi: ALANADI, adres: "https://" + ALANADI + "/", eskiAdresMi };

  // the notice, in the 9 languages (the language of the device; English when it is none of them)
  const DUYURU = {
    tr: { m: "Yachting Jurnal artık Yachting Master oldu ve yachtingmaster.com adresine taşındı. Kayıtlarınız bu cihazda durur: yeni adrese geçmeden önce Ayarlar’dan Google Drive eşitlemesini açın ya da yedek dosyası alın, sonra yeni adresi açıp aynı Google hesabıyla girin.", d: "Yeni adresi aç" },   // [eski-ad]
    en: { m: "Yachting Jurnal is now Yachting Master and has moved to yachtingmaster.com. Your records are stored on this device: before you switch to the new address, turn on Google Drive sync in Settings or save a backup file, then open the new address and sign in with the same Google account.", d: "Open the new address" },   // [eski-ad]
    fr: { m: "Yachting Jurnal devient Yachting Master et passe à l’adresse yachtingmaster.com. Vos écritures sont conservées sur cet appareil : avant de changer d’adresse, activez la synchronisation Google Drive dans les Réglages ou enregistrez un fichier de sauvegarde, puis ouvrez la nouvelle adresse et connectez-vous avec le même compte Google.", d: "Ouvrir la nouvelle adresse" },   // [eski-ad]
    it: { m: "Yachting Jurnal ora è Yachting Master e si è spostato su yachtingmaster.com. Le tue registrazioni restano su questo dispositivo: prima di passare al nuovo indirizzo attiva la sincronizzazione con Google Drive nelle Impostazioni o salva un file di backup, poi apri il nuovo indirizzo e accedi con lo stesso account Google.", d: "Apri il nuovo indirizzo" },   // [eski-ad]
    es: { m: "Yachting Jurnal ahora es Yachting Master y se ha trasladado a yachtingmaster.com. Tus registros se guardan en este dispositivo: antes de pasar a la nueva dirección, activa la sincronización con Google Drive en Ajustes o guarda un archivo de copia de seguridad, y luego abre la nueva dirección e inicia sesión con la misma cuenta de Google.", d: "Abrir la nueva dirección" },   // [eski-ad]
    de: { m: "Yachting Jurnal heißt jetzt Yachting Master und ist auf yachtingmaster.com umgezogen. Ihre Einträge liegen auf diesem Gerät: Aktivieren Sie vor dem Wechsel in den Einstellungen die Google-Drive-Synchronisierung oder speichern Sie eine Sicherungsdatei, öffnen Sie dann die neue Adresse und melden Sie sich mit demselben Google-Konto an.", d: "Neue Adresse öffnen" },   // [eski-ad]
    el: { m: "Το Yachting Jurnal είναι πλέον Yachting Master και μεταφέρθηκε στο yachtingmaster.com. Οι εγγραφές σας αποθηκεύονται σε αυτή τη συσκευή: πριν μεταβείτε στη νέα διεύθυνση, ενεργοποιήστε τον συγχρονισμό Google Drive στις Ρυθμίσεις ή αποθηκεύστε αρχείο αντιγράφου ασφαλείας, και μετά ανοίξτε τη νέα διεύθυνση και συνδεθείτε με τον ίδιο λογαριασμό Google.", d: "Άνοιγμα νέας διεύθυνσης" },   // [eski-ad]
    ru: { m: "Yachting Jurnal теперь называется Yachting Master и переехал на yachtingmaster.com. Ваши записи хранятся на этом устройстве: перед переходом на новый адрес включите в настройках синхронизацию с Google Диском или сохраните файл резервной копии, затем откройте новый адрес и войдите с тем же аккаунтом Google.", d: "Открыть новый адрес" },   // [eski-ad]
    ar: { m: "أصبح Yachting Jurnal الآن Yachting Master وانتقل إلى yachtingmaster.com. تُحفظ سجلاتك على هذا الجهاز: قبل الانتقال إلى العنوان الجديد فعّل مزامنة Google Drive من الإعدادات أو احفظ ملف نسخة احتياطية، ثم افتح العنوان الجديد وسجّل الدخول بحساب Google نفسه.", d: "فتح العنوان الجديد" }   // [eski-ad]
  };
  const dilSec = () => {
    let l = "";
    try { l = String((g.navigator && (g.navigator.language || (g.navigator.languages || [])[0])) || "").slice(0, 2).toLowerCase(); } catch (e) { l = ""; }
    return DUYURU[l] ? l : "en";
  };
  M.duyuru = dilSec;   // for the tests: the language the notice would be shown in

  function goster() {
    const d = g.document;
    if (!d || !d.body || d.getElementById("kjEskiAdres")) return;
    const dl = DUYURU[dilSec()];
    const kutu = d.createElement("div");
    kutu.id = "kjEskiAdres";
    kutu.setAttribute("role", "status");
    kutu.dir = dilSec() === "ar" ? "rtl" : "ltr";
    const st = kutu.style;
    st.position = "sticky"; st.top = "0"; st.zIndex = "9999"; st.background = "#0b3a5b"; st.color = "#fff";
    st.padding = "10px 14px"; st.font = "14px/1.4 system-ui, sans-serif"; st.textAlign = "center";
    const metin = d.createElement("span");
    metin.textContent = dl.m + " ";
    const a = d.createElement("a");
    a.href = M.adres; a.textContent = dl.d; a.rel = "noopener";
    a.style.color = "#fff"; a.style.fontWeight = "700"; a.style.textDecoration = "underline";
    kutu.appendChild(metin); kutu.appendChild(a);
    d.body.insertBefore(kutu, d.body.firstChild);
  }
  M.duyuruGoster = goster;
  KJ.marka = Object.freeze(M);

  if (g.location && g.document && eskiAdresMi(g.location.hostname)) {
    if (g.document.readyState === "loading") g.document.addEventListener("DOMContentLoaded", goster); else goster();
  }
})(typeof window !== "undefined" ? window : globalThis);
