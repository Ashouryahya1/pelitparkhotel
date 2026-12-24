(() => {
  const ALLOWED_EVENTS = new Set(["booking_click", "whatsapp_click", "directions_click"]);

  function pageLanguage() {
    const declared = (document.documentElement.lang || "").toLowerCase().split("-")[0];
    if (["tr", "en", "ar", "ka", "ru", "az", "fa", "de"].includes(declared)) return declared;
    const segment = window.location.pathname.split("/").filter(Boolean)[0];
    return ["en", "ar", "ka", "ru", "az", "fa", "de"].includes(segment) ? segment : "tr";
  }

  // Only fixed placement labels, never the chosen dates or guest details.
  function surface(link) {
    const slot = link.getAttribute("data-surface");
    if (["arrival_guide", "price_guide", "airport_page"].includes(slot)) return slot;
    if (link.closest?.(".reserve")) return "hero";
    if (link.closest?.("#sticky")) return "sticky";
    if (link.closest?.(".room__card")) return "room";
    if (link.closest?.("footer")) return "footer";
    return "page";
  }

  function inferredEvent(link) {
    const explicit = link.getAttribute("data-booking-event");
    if (ALLOWED_EVENTS.has(explicit)) return explicit;

    try {
      const url = new URL(link.href, window.location.href);
      if (["wa.me", "api.whatsapp.com"].includes(url.hostname)) return "whatsapp_click";
      if (url.hostname === "pelit-park.rezervasyonal.com") return "booking_click";
    } catch (_) {
      return "";
    }
    return "";
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link || link.getAttribute('data-picker')) return;

    const eventName = inferredEvent(link);
    if (!eventName) return;

    const url = new URL(link.href, window.location.href);
    const parameters = {
      page_language: pageLanguage(),
      click_surface: surface(link),
      page_path: window.location.pathname,
      link_host: url.hostname,
      link_path: url.pathname,
      conversion_stage: "outbound_click",
      booking_confirmed: false
    };

    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, parameters);
      if (eventName === "whatsapp_click") {
        window.gtag("event", "conversion", {
          send_to: "AW-18172085628/ug94CNrMjM8cEPyKkNlD",
          transport_type: "beacon",
          conversion_stage: "outbound_click",
          booking_confirmed: false
        });
      }
    } else {
      window.dataLayer.push({ event: eventName, ...parameters });
    }
  });

  // Yandex Metrica is optional. Keep it separate from the existing Google events.
  const TAG = 115053960;
  const consentKey = "pp.metrica.1";
  const lifetime = 180 * 86400000;
  const messages = {
    tr: ["Yandex Metrica çerezleri","Pelit Park Hotel, ziyaretleri ve rezervasyon, WhatsApp, telefon ve yol tarifi tıklamalarını ölçmek için Yandex ile kullanım verilerini paylaşabilir mi?","Kabul et","Reddet","Gizlilik","Analiz tercihleri"],
    ru: ["Файлы cookie Яндекс Метрики","Можно ли передавать Яндексу данные о посещениях сайта Pelit Park Hotel и нажатиях на кнопки бронирования, WhatsApp, звонка и маршрута?","Разрешить","Отклонить","Конфиденциальность","Настройки аналитики"],
    en: ["Yandex Metrica cookies","May Pelit Park Hotel share visit data with Yandex to measure site visits and clicks on booking, WhatsApp, phone and directions links?","Accept","Decline","Privacy","Analytics preferences"],
    ar: ["ملفات تعريف الارتباط من ياندكس","هل تسمح لفندق بيليت بارك بمشاركة بيانات الزيارة مع ياندكس لقياس الزيارات والضغط على روابط الحجز وواتساب والهاتف والاتجاهات؟","أوافق","أرفض","الخصوصية","تفضيلات التحليلات"],
    ka: ["Yandex Metrica-ს ქუქიები","შეუძლია თუ არა Pelit Park Hotel-ს გაუზიაროს Yandex-ს მონაცემები საიტზე ვიზიტებისა და ჯავშნის, WhatsApp-ის, ტელეფონისა და მარშრუტის ბმულებზე დაწკაპუნებების შესახებ?","ვეთანხმები","უარი","კონფიდენციალურობა","ანალიტიკის პარამეტრები"],
    az: ["Yandex Metrica kukiləri","Pelit Park Hotel sayt ziyarətlərini, rezervasiya, WhatsApp, telefon və marşrut linklərinə klikləri ölçmək üçün istifadə məlumatlarını Yandex ilə paylaşa bilərmi?","Qəbul et","Rədd et","Məxfilik","Analitika seçimləri"],
    fa: ["کوکی‌های یاندکس متریکا","آیا اجازه می‌دهید هتل پلیت پارک برای سنجش بازدیدها و کلیک روی پیوندهای رزرو، واتساپ، تماس و مسیریابی، اطلاعات استفاده از سایت را با یاندکس به اشتراک بگذارد؟","می‌پذیرم","رد می‌کنم","حریم خصوصی","تنظیمات تحلیل بازدید"],
    de: ["Cookies von Yandex Metrica","Darf das Pelit Park Hotel Nutzungsdaten mit Yandex teilen, um Besuche und Klicks auf Buchung, WhatsApp, Telefon und Anfahrt zu messen?","Zustimmen","Ablehnen","Datenschutz","Analyse-Einstellungen"]
  };

  function getChoice() {
    try {
      const choice = JSON.parse(localStorage.getItem(consentKey));
      if (choice && choice.until > Date.now() && typeof choice.allow === "boolean") return choice;
    } catch (_) {}
    return null;
  }

  function metricaGoal(link) {
    const inferred = inferredEvent(link);
    if (inferred) return inferred;
    if (link.protocol === "tel:") return "phone_click";
    if (["maps.app.goo.gl", "maps.google.com", "maps.yandex.com"].includes(link.hostname)
        || (/^(www\.)?(google\.com|yandex\.(com|ru|com\.tr))$/.test(link.hostname)
            && /^\/maps(?:\/|$)/.test(link.pathname))) return "directions_click";
    return "";
  }

  // Keep attribution parameters but omit arbitrary query strings, fragments and referral paths.
  function campaignUrl() {
    const source = new URL(location.href);
    const clean = new URL(source.origin);
    clean.pathname = source.pathname;
    for (const key of ["yclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      const value = source.searchParams.get(key);
      if (value && /^[\p{L}\p{N}_ .+-]{1,180}$/u.test(value)) clean.searchParams.set(key, value);
    }
    return clean.href;
  }

  // Paid Yandex clicks only. Earlier permissions to count outbound clicks do
  // not authorize measurement of a purchase.
  const campaignSlot = "pp.ym.paid.1";
  function paidClick(choice) {
    try {
      if (!choice?.allow || !choice.booking || !(choice.until > Date.now())) {
        sessionStorage.removeItem(campaignSlot);
        return "";
      }
      const query = new URL(location.href).searchParams;
      const click = query.get("yclid");
      if (/^[0-9]{6,40}$/.test(click)) {
        sessionStorage.setItem(campaignSlot, JSON.stringify({click, until: Date.now() + 1800000}));
        return click;
      }
      if (query.has("gclid") || (query.has("utm_source") && query.get("utm_source") !== "yandex")) {
        sessionStorage.removeItem(campaignSlot);
        return "";
      }
      const entry = JSON.parse(sessionStorage.getItem(campaignSlot));
      if (entry && entry.until > Date.now() && /^[0-9]{6,40}$/.test(entry.click)) return entry.click;
    } catch (_) {}
    return "";
  }
  function linkPaidBooking(link) {
    const click = paidClick(getChoice());
    if (!click) return;
    const destination = new URL(link.href);
    if (destination.origin !== "https://pelit-park.rezervasyonal.com") return;
    const prior = {rel: link.rel, policy: link.referrerPolicy, href: link.href};
    destination.searchParams.set("yclid", click);
    destination.searchParams.set("ppym", String(Date.now()));
    link.relList.add("noopener");
    link.relList.remove("noreferrer");
    link.referrerPolicy = "origin";
    link.href = destination.href;
    setTimeout(() => {
      if (link.href === destination.href) link.href = prior.href;
      else {
        const current = new URL(link.href);
        if (current.searchParams.get("ppym") === destination.searchParams.get("ppym")) {
          current.searchParams.delete("yclid");
          current.searchParams.delete("ppym");
          link.href = current.href;
        }
      }
      link.rel = prior.rel;
      link.referrerPolicy = prior.policy;
    }, 0);
  }

  function setupMetrica() {
    if (!["pelitparkhotel.com", "www.pelitparkhotel.com"].includes(location.hostname) || document.getElementById("pp-ym-settings")) return;
    const lang = pageLanguage();
    let active = false;
    function start() {
      paidClick(getChoice());
      if (active) return;
      const src = "https://mc.yandex.ru/metrika/tag.js?id=" + TAG;
      window.ym = window.ym || function () {
        (window.ym.a = window.ym.a || []).push(arguments);
      };
      window.ym.l = window.ym.l || Date.now();
      let referrer = "";
      try { referrer = new URL(document.referrer).origin; } catch (_) {}
      window.ym(TAG, "init", {
        url: campaignUrl(), referrer, clickmap: false, trackLinks: false,
        webvisor: false, ecommerce: false, sendTitle: false, accurateTrackBounce: true
      });
      active = true;
      if (!Array.from(document.scripts).some(s => s.src === src)) {
        const script = document.createElement("script");
        script.async = true;
        script.src = src;
        script.referrerPolicy = "strict-origin";
        document.head.append(script);
      }
    }

    document.addEventListener("click", event => {
      if (!active || !event.isTrusted) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.getAttribute('data-picker')) return;
      const goal = metricaGoal(link);
      if (goal === "booking_click") linkPaidBooking(link);
      if (goal) window.ym(TAG, "reachGoal", goal, { page_language: lang, click_surface: surface(link) });
    }, true);

    const [title, notice, yes, no, privacy, settings] = messages[lang] || messages.en;
    const element = (tag, text) => {
      const el = document.createElement(tag);
      el.textContent = text;
      if (tag === "button") el.type = "button";
      return el;
    };
    const style = element("style", `
      #pp-ym-settings { display:block; margin:0 auto; background:#171717; color:#f3e6d6;
        border:0; padding:12px 16px; font:inherit; font-size:13px; line-height:1.5;
        text-decoration:underline; cursor:pointer; text-underline-offset:3px }
      #pp-ym-notice { position:fixed; z-index:10990; inset-inline-start:14px;
        bottom:calc(var(--pp-ym-base, 0px) + 12px); width:min(405px, calc(100vw - 28px));
        background:#fffdfa; border:1px solid #d0b693; padding:15px 17px; color:#252017;
        box-sizing:border-box; font:normal 14px/1.48 system-ui, sans-serif;
        max-height:calc(95vh - var(--pp-ym-base, 0px)); overflow:auto; text-align:start;
        box-shadow:0 6px 28px #25160226; border-radius:12px }
      @media (max-width:768px) {
        body:has(.mobile-booking-bar) .language-suggestion {bottom:calc(5rem + env(safe-area-inset-bottom))}
      }
      #pp-ym-notice[hidden] { display:none!important }
      #pp-ym-notice strong { font:600 15px/1.4 system-ui,sans-serif }
      #pp-ym-notice p { margin:6px 0 12px; font:inherit; color:inherit }
      #pp-ym-notice a { color:#694a27; text-decoration:underline; font:inherit }
      #pp-ym-notice div { display:flex; gap:10px }
      #pp-ym-notice button { flex:1; min-height:44px; padding:6px; color:#241b12; cursor:pointer;
        border:1px solid #a88152; background:#faf4ec; border-radius:7px; font:600 14px/1.3 system-ui,sans-serif }
      #pp-ym-notice button:hover, #pp-ym-notice button:focus-visible { background:#efdfca }
      @media print { #pp-ym-notice, #pp-ym-settings { display:none!important } }
    `);
    document.head.append(style);
    const prefs = element("button", settings);
    prefs.id = "pp-ym-settings";
    const footer = document.querySelector(".footer__bar") || document.querySelector("footer") || document.body;
    footer.append(prefs);
    const panel = element("section", "");
    panel.id = "pp-ym-notice";
    panel.setAttribute("data-nosnippet", "");
    panel.hidden = true;
    panel.dir = ["ar", "fa"].includes(lang) ? "rtl" : "ltr";
    panel.setAttribute("aria-label", title);
    const bookingNotice = {
      "tr": "Yandex reklamından geldiyseniz onaylanan rezervasyonun tutarı ve para birimi de ölçülür. Adınız ve rezervasyon numaranız paylaşılmaz.",
      "en": "For Yandex ad visits we also measure confirmed booking value and currency. We do not send your name or booking number.",
      "ru": "Для переходов из рекламы Яндекса мы также передаём сумму и валюту подтверждённого бронирования без имени и номера брони.",
      "ar": "إذا جئت من إعلان ياندكس، نشارك مع ياندكس أيضًا قيمة الحجز المؤكد وعملته دون اسمك أو رقم حجزك.",
      "az": "Yandex reklamından gəldikdə təsdiqlənmiş rezervasiyanın məbləği və valyutası da ölçülür. Adınız və rezervasiya nömrəniz ötürülmür.",
      "de": "Bei Besuchen über Yandex-Anzeigen messen wir auch Betrag und Währung bestätigter Buchungen. Ihr Name und Ihre Buchungsnummer werden nicht übermittelt.",
      "ka": "თუ Yandex-ის რეკლამიდან გადმოხვედით, ასევე გავაზიარებთ დადასტურებული ჯავშნის თანხასა და ვალუტას, თქვენი სახელისა და ჯავშნის ნომრის გარეშე.",
      "fa": "اگر از تبلیغات یاندکس آمده‌اید، مبلغ و ارز رزرو تأییدشده نیز بدون نام و شماره رزرو شما به یاندکس ارسال می‌شود."
    };
    const detail = element("p", notice + " " + (bookingNotice[lang] || bookingNotice.en) + " ");
    const policy = element("a", privacy);
    policy.href = "https://yandex.com.tr/legal/confidential";
    policy.target = "_blank";
    policy.rel = "noopener noreferrer";
    detail.append(policy);
    const actions = element("div", "");
    const accept = element("button", yes);
    const reject = element("button", no);
    actions.append(accept, reject);
    panel.append(element("strong", title), detail, actions);
    // Reserve a place for the first consent request outside the booking controls.
    const intro = document.querySelector('body[data-stay="home"] > .pp-shell,body[data-stay="guide"] .guide-photo,body[data-stay="guide"] .guide-index .guide-intro,body[data-stay="inside"] > header,body[data-stay="campaign"] > header') || document.querySelector("body[data-stay] > header");
    if (intro) {
      panel.classList.add("pp-inline");
      intro.after(panel);
    } else document.body.append(panel);

    function position() {
      if (panel.hidden) return;
      let inset = 0;
      for (const bar of document.querySelectorAll(".mobile-booking-bar,.georgian-mobile-bar,.language-suggestion,#sticky")) {
        const rect = bar.getBoundingClientRect();
        if (rect.height && getComputedStyle(bar).position === "fixed") inset = Math.max(inset, innerHeight - rect.top);
      }
      panel.style.setProperty("--pp-ym-base", inset + "px");
    }
    function open() {
      panel.hidden = false;
      position();
    }
    function choose(allow) {
      try {
        localStorage.setItem(consentKey, JSON.stringify({allow, booking: allow, until: Date.now() + lifetime}));
      } catch (_) {}
      panel.hidden = true;
      if (!allow) paidClick(null);
      if (allow) start();
      else if (active) {
        active = false;
        location.reload();
      }
    }

    prefs.addEventListener("click", () => { panel.classList.remove("pp-inline"); document.body.append(panel); open(); reject.focus({preventScroll:true}); });
    accept.addEventListener("click", () => choose(true));
    reject.addEventListener("click", () => choose(false));
    window.addEventListener("resize", position, {passive:true});
    window.addEventListener("storage", event => {
      if (event.key !== consentKey && event.key !== null) return;
      const choice = getChoice();
      if (choice) panel.hidden = true;
      if (choice?.allow) start();
      else if (active) { active = false; location.reload(); }
    });
    window.addEventListener("pageshow", event => {
      if (event.persisted && active !== Boolean(getChoice()?.allow)) location.reload();
    });

    const choice = getChoice();
    if (choice?.allow) start();
    if (!choice) {
      const suggestion = document.querySelector(".language-suggestion");
      if (!suggestion) open();
      else {
        // Preserve campaign attribution when following the site's language suggestion.
        const alternate = suggestion.querySelector("a[href]");
        const tags = new URL(campaignUrl()).search;
        if (alternate && alternate.origin === location.origin && tags && !alternate.search) {
          alternate.search = tags;
        }
        // Avoid covering the existing language chooser on small screens.
        const observer = new MutationObserver(() => {
          if (!suggestion.isConnected) {
            observer.disconnect();
            if (!getChoice()) open();
          }
        });
        observer.observe(document.body, {childList:true});
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupMetrica, {once:true});
  } else {
    setupMetrica();
  }
})();
