// First-party preference controls only. This file never loads a measurement tag.
(() => {
  "use strict";
  if (window.PPPrivacy) return;
  const key = "pp.privacy.2";
  const validity = 180 * 86400000;
  let temporary;
  function read() {
    let value = temporary;
    if (value === undefined) {
      try { value = JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
    }
    const now = Date.now();
    if (!value || typeof value.analytics !== "boolean" || typeof value.ads !== "boolean" ||
        !Number.isSafeInteger(value.until) || value.until <= now || value.until > now + validity) return null;
    return {analytics: value.analytics, ads: value.ads, until: value.until};
  }
  // A saved Yandex-only decision never authorizes the new purposes.
  window.PPPrivacy = Object.freeze({read});
  let timer;
  function schedule(value) {
    clearTimeout(timer);
    if (value) timer = setTimeout(refresh, Math.min(value.until - Date.now() + 1, 2147483647));
  }
  function refresh() {
    const value = read();
    schedule(value);
    if (!value?.analytics || !value?.ads) {
      try { sessionStorage.removeItem("pp.ym.paid.1"); } catch (_) {}
    }
    updatePanel(value);
    window.dispatchEvent(new Event("pp:privacy"));
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) { temporary = undefined; refresh(); }
  });
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !read()) refresh();
  });
  let updatePanel = () => {};
  // The isolated booking receipt frame can only read an existing choice.
  if (document.currentScript?.hasAttribute("data-read-only")) {
    schedule(read());
    return;
  }

  const copy = {
    tr: [
      "Çerez tercihleri", "Ziyaret ve tıklamaları Yandex Metrica ile, reklam sonuçlarını Google Ads ile ölçmek için izninizi istiyoruz. Reddetseniz de rezervasyon yapabilirsiniz.",
      "Tümünü kabul et", "Tümünü reddet", "Özelleştir", "Gizlilik", "Seçimi kaydet", "Kapat",
      "Analiz", "Ziyaretleri ve bağlantı tıklamalarını ölçer.",
      "Reklam ölçümü", "Reklam tıklamalarını ve WhatsApp dönüşümlerini ölçer.",
      "İkisini de seçerseniz Yandex reklamından gelen teyitli rezervasyonun tutarı ve para birimi de Yandex ile paylaşılabilir.",
      "Seçiminiz 180 gün saklanır. Sayfanın altından değiştirebilirsiniz.",
      "Haritayı yükle", "Haritayı yüklediğinizde tarayıcınız Google’a bağlanır ve IP adresinizi iletir."
    ],
    ar: [
      "تفضيلات الخصوصية", "نطلب إذنك لاستخدام ملفات تعريف الارتباط لقياس الزيارات والنقرات عبر Yandex Metrica ونتائج الإعلانات عبر Google Ads. يمكنك الحجز حتى لو رفضت.",
      "قبول الكل", "رفض الكل", "تخصيص", "الخصوصية", "حفظ الاختيارات", "إغلاق",
      "التحليلات", "لقياس الزيارات والنقرات على الروابط.",
      "قياس الإعلانات", "لقياس نقرات الإعلانات والتواصل عبر واتساب.",
      "عند اختيار الاثنين، قد نشارك مع ياندكس مبلغ الحجز المؤكد وعملته إذا أتيت من إعلان ياندكس.",
      "نحفظ اختيارك لمدة ١٨٠ يومًا ويمكنك تغييره من أسفل الصفحة.",
      "عرض الخريطة", "عند عرض الخريطة سيتصل متصفحك بجوجل ويرسل عنوان IP الخاص بك."
    ],
    en: [
      "Cookie preferences", "May we use cookies to measure visits and clicks with Yandex Metrica and ad results with Google Ads? You can book even if you decline.",
      "Accept all", "Reject all", "Customise", "Privacy", "Save choices", "Close",
      "Analytics", "Measures visits and link clicks.",
      "Ad measurement", "Measures ad clicks and WhatsApp conversions.",
      "If you allow both, we may share the amount and currency of confirmed bookings from Yandex ads with Yandex.",
      "Your choice is saved for 180 days. You can change it in the footer.",
      "Load map", "Loading this map connects your browser to Google and sends Google your IP address."
    ],
    ru: [
      "Настройки cookie", "Разрешить cookie для анализа посещений и кликов в Яндекс Метрике и оценки рекламы в Google Ads? Отказ не помешает бронированию.",
      "Принять все", "Отклонить все", "Настроить", "Конфиденциальность", "Сохранить выбор", "Закрыть",
      "Аналитика", "Подсчёт посещений и кликов по ссылкам.",
      "Оценка рекламы", "Учёт рекламных кликов и переходов в WhatsApp.",
      "Если выбрать оба пункта, Яндекс также может получить сумму и валюту подтверждённой брони после перехода по его рекламе.",
      "Выбор хранится 180 дней. Его можно изменить внизу страницы.",
      "Загрузить карту", "При загрузке карты браузер подключится к Google и передаст ваш IP-адрес."
    ],
    de: [
      "Cookie-Einstellungen", "Dürfen wir mit Cookies Besuche und Klicks über Yandex Metrica und Werbeergebnisse über Google Ads messen? Sie können auch bei Ablehnung buchen.",
      "Alle erlauben", "Alle ablehnen", "Anpassen", "Datenschutz", "Auswahl speichern", "Schließen",
      "Analyse", "Erfasst Besuche und Klicks auf Links.",
      "Werbemessung", "Erfasst Anzeigenklicks und WhatsApp-Kontakte.",
      "Bei Zustimmung zu beiden Zwecken können wir nach einem Yandex-Anzeigenklick Betrag und Währung der bestätigten Buchung an Yandex übermitteln.",
      "Die Auswahl gilt 180 Tage und kann unten auf der Seite geändert werden.",
      "Karte laden", "Beim Laden der Karte verbindet sich Ihr Browser mit Google und übermittelt Ihre IP-Adresse."
    ],
    fa: [
      "تنظیمات کوکی", "اجازه می‌دهید با کوکی‌ها بازدیدها و کلیک‌ها را در Yandex Metrica و نتایج تبلیغات را در Google Ads بسنجیم؟ در صورت رد هم می‌توانید رزرو کنید.",
      "پذیرش همه", "رد همه", "تنظیمات", "حریم خصوصی", "ذخیره انتخاب‌ها", "بستن",
      "تحلیل", "سنجش بازدیدها و کلیک روی پیوندها.",
      "سنجش تبلیغات", "سنجش کلیک‌های تبلیغاتی و ورود به واتساپ.",
      "با انتخاب هر دو، ممکن است مبلغ و نوع ارز رزرو تأییدشده از تبلیغ یاندکس را هم با یاندکس به اشتراک بگذاریم.",
      "انتخاب شما ۱۸۰ روز ذخیره می‌شود و از پایین صفحه قابل تغییر است.",
      "نمایش نقشه", "با بارگذاری نقشه، مرورگر شما به گوگل متصل می‌شود و نشانی IP شما را می‌فرستد."
    ],
    az: [
      "Kuki seçimləri", "Ziyarət və klikləri Yandex Metrica, reklam nəticələrini Google Ads ilə ölçmək üçün kukilərdən istifadə etməyə icazə verirsiniz? İmtina etsəniz də bron edə bilərsiniz.",
      "Hamısını qəbul et", "Hamısını rədd et", "Fərdiləşdir", "Məxfilik", "Seçimi yadda saxla", "Bağla",
      "Analitika", "Ziyarətləri və keçidlərə klikləri ölçür.",
      "Reklam ölçümü", "Reklam kliklərini və WhatsApp keçidlərini ölçür.",
      "Hər ikisini seçsəniz, Yandex reklamından sonra təsdiqlənmiş bronun məbləği və valyutası Yandex ilə paylaşıla bilər.",
      "Seçiminiz 180 gün saxlanır. Səhifənin aşağısında dəyişə bilərsiniz.",
      "Xəritəni yüklə", "Xəritə yüklənəndə brauzeriniz Google-a qoşulur və IP ünvanınızı ötürür."
    ],
    ka: [
      "ქუქიების პარამეტრები", "შეიძლება ქუქიებით გავზომოთ ვიზიტები და დაწკაპუნებები Yandex Metrica-ში და რეკლამის შედეგები Google Ads-ში? დაჯავშნას უარის შემთხვევაშიც შეძლებთ.",
      "ყველას მიღება", "ყველას უარყოფა", "არჩევა", "კონფიდენციალურობა", "არჩევანის შენახვა", "დახურვა",
      "ანალიტიკა", "ითვლის ვიზიტებსა და ბმულებზე დაწკაპუნებებს.",
      "რეკლამის გაზომვა", "ითვლის რეკლამაზე დაწკაპუნებებსა და WhatsApp-ზე გადასვლებს.",
      "ორივეზე თანხმობისას Yandex-ის რეკლამიდან დადასტურებული ჯავშნის თანხა და ვალუტა შესაძლოა Yandex-ს გადაეცეს.",
      "არჩევანი ინახება 180 დღე. მისი შეცვლა შეგიძლიათ გვერდის ბოლოში.",
      "რუკის ჩატვირთვა", "რუკის ჩატვირთვისას ბრაუზერი დაუკავშირდება Google-ს და გადასცემს თქვენს IP მისამართს."
    ]
  };
  const lang = (document.documentElement.lang || "tr").toLowerCase().split("-")[0];
  const [title, intro, yes, no, edit, privacy, save, close, analytics, visits, ads, conversions,
    combined, duration, loadMap, mapNotice] = copy[lang] || copy.en;
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    if (tag === "button") node.type = "button";
    return node;
  }
  function setup() {
    const panel = el("section");
    panel.id = "pp-privacy";
    panel.hidden = true;
    panel.dir = ["ar", "fa"].includes(lang) ? "rtl" : "ltr";
    panel.setAttribute("aria-label", title);
    panel.setAttribute("data-nosnippet", "");
    const heading = el("div", "", "pp-privacy-heading");
    const dismiss = el("button", "×", "pp-privacy-close");
    dismiss.setAttribute("aria-label", close);
    heading.append(el("strong", title), dismiss);
    const line = el("p", intro);
    const note = el("p", combined);
    const link = el("a", privacy + (lang === "tr" ? "" : " (TR)"));
    link.href = "/rezervasyon-bilgileri.html#gizlilik";
    if (location.pathname !== "/rezervasyon-bilgileri.html") {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else link.addEventListener("click", () => hide());
    note.append(" ", link);
    const choices = el("div");
    choices.id = "pp-privacy-choices";
    choices.hidden = true;
    function option(name, label, provider, description) {
      const row = el("label");
      const input = el("input");
      input.type = "checkbox";
      input.name = name;
      input.autocomplete = "off";
      const text = el("span");
      text.append(el("strong", label + " · " + provider), el("span", description));
      row.append(input, text);
      choices.append(row);
      return input;
    }
    const measure = option("analytics", analytics, "Yandex Metrica", visits);
    const advertise = option("ads", ads, "Google Ads", conversions);
    choices.append(el("p", duration));
    const buttons = el("div", "", "pp-privacy-actions");
    const accept = el("button", yes);
    const reject = el("button", no);
    const customize = el("button", edit);
    customize.setAttribute("aria-controls", choices.id);
    const apply = el("button", save, "pp-privacy-save");
    buttons.append(accept, reject, customize, apply);
    panel.append(heading, line, note, choices, buttons);
    document.body.append(panel);
    const prefs = el("button", title);
    prefs.id = "pp-privacy-settings";
    prefs.setAttribute("aria-controls", panel.id);
    (document.querySelector(".footer__bar") || document.querySelector("footer") || document.body).append(prefs);
    const coverSearch = document.querySelector("#pp-hero > .reserve");
    let opener;
    function hide() {
      panel.hidden = true;
      if (opener) opener.focus({preventScroll:true});
      opener = null;
    }
    function show(details, from) {
      const value = read();
      // Share the cover's first screen with the search form. Never float over it.
      if (coverSearch && !details) coverSearch.after(panel);
      else if (panel.parentElement !== document.body) document.body.append(panel);
      measure.checked = !!value?.analytics;
      advertise.checked = !!value?.ads;
      panel.hidden = false;
      panel.scrollTop = 0;
      if (from) opener = from;
      choices.hidden = apply.hidden = !details;
      customize.hidden = details;
      if (details) measure.focus();
    }
    function choose(analytics, ads) {
      const next = {analytics, ads, until: Date.now() + validity};
      temporary = undefined;
      try { localStorage.setItem(key, JSON.stringify(next)); }
      catch (_) {
        // A restricted browser can still refuse or make a choice for this page.
        try { localStorage.removeItem(key); } catch (_) {}
        temporary = next;
      }
      hide();
      refresh();
    }
    for (const button of [prefs, ...document.querySelectorAll("[data-pp-preferences]")]) {
      button.hidden = false;
      button.addEventListener("click", () => show(true, button));
    }
    accept.addEventListener("click", () => choose(true, true));
    reject.addEventListener("click", () => choose(false, false));
    customize.addEventListener("click", () => show(true));
    apply.addEventListener("click", () => choose(measure.checked, advertise.checked));
    dismiss.addEventListener("click", hide);
    panel.addEventListener("keydown", event => { if (event.key === "Escape") hide(); });
    updatePanel = value => {
      if (value) hide();
      else if (panel.hidden && location.hash !== "#gizlilik") show(false);
    };
    refresh();

    // Maps are separate, one-time requests. Accepting ads never loads a map.
    for (const frame of document.querySelectorAll("iframe[data-pp-map]")) {
      const box = el("div", "", "pp-load-map");
      const load = el("button", loadMap);
      box.append(el("p", mapNotice), load);
      frame.before(box);
      load.addEventListener("click", () => {
        frame.referrerPolicy = "no-referrer";
        frame.src = frame.dataset.ppMap;
        frame.hidden = false;
        box.remove();
        frame.focus();
      }, {once:true});
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, {once:true});
  else setup();
})();
