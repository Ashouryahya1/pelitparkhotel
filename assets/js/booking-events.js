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

  const TAG = 115053960;
  const GOOGLE = "AW-18172085628";
  const production = ["pelitparkhotel.com", "www.pelitparkhotel.com"].includes(location.hostname);
  const linker = document.currentScript?.hasAttribute("data-pp-linker");
  const choice = () => window.PPPrivacy?.read() || null;
  let google = false, yandex = false, stopping = false;

  function load(src) {
    const script = document.createElement("script");
    script.async = true;
    script.src = src;
    script.referrerPolicy = "strict-origin";
    document.head.append(script);
  }

  function startAds() {
    google = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      ad_storage: "granted", ad_user_data: "granted",
      ad_personalization: "denied", analytics_storage: "denied"
    });
    if (linker) window.gtag("set", "linker", {domains: ["pelit-park.rezervasyonal.com"]});
    window.gtag("js", new Date());
    window.gtag("config", GOOGLE, {allow_ad_personalization_signals: false});
    load("https://www.googletagmanager.com/gtag/js?id=" + GOOGLE);
  }

  function reportAdClick(link, eventName) {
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

    window.gtag("event", eventName, parameters);
    if (eventName === "whatsapp_click") {
      window.gtag("event", "conversion", {
        send_to: "AW-18172085628/ug94CNrMjM8cEPyKkNlD",
        transport_type: "beacon",
        conversion_stage: "outbound_click",
        booking_confirmed: false
      });
    }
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
  function campaignUrl(ads) {
    const source = new URL(location.href);
    const clean = new URL(source.origin);
    clean.pathname = source.pathname;
    if (!ads) return clean.href;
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
      if (!choice?.analytics || !choice.ads || !(choice.until > Date.now())) {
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
    const click = paidClick(choice());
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

  function startAnalytics(ads) {
    yandex = true;
    window.ym = window.ym || function () {
      (window.ym.a = window.ym.a || []).push(arguments);
    };
    window.ym.l = window.ym.l || Date.now();
    let referrer = "";
    try { referrer = new URL(document.referrer).origin; } catch (_) {}
    window.ym(TAG, "init", {
      url: campaignUrl(ads), referrer, clickmap: false, trackLinks: false,
      webvisor: false, ecommerce: false, sendTitle: false, accurateTrackBounce: true
    });
    load("https://mc.yandex.ru/metrika/tag.js?id=" + TAG);
  }

  function sync() {
    if (!production || stopping) return;
    const value = choice();
    if ((google && !value?.ads) || (yandex && !value?.analytics)) {
      // A loaded third-party script cannot be unloaded by removing the script element.
      // Stop our handlers immediately and rebuild the page from the saved decision.
      stopping = true;
      window["disableYaCounter" + TAG] = true;
      window["ga-disable-" + GOOGLE] = true;
      if (google && !value?.ads) {
        window.gtag("consent", "update", {ad_storage:"denied", ad_user_data:"denied",
          ad_personalization:"denied", analytics_storage:"denied"});
      }
      location.reload();
      return;
    }
    if (!value) return;
    if (value.ads && !google) startAds();
    if (value.analytics && !yandex) startAnalytics(value.ads);
    if (value.ads && value.analytics) paidClick(value);
  }

  document.addEventListener("click", event => {
    if (stopping || !event.isTrusted || (!google && !yandex)) return;
    const value = choice();
    if (!value) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.getAttribute("data-picker")) return;
    if (google && value.ads) {
      const eventName = inferredEvent(link);
      if (eventName) reportAdClick(link, eventName);
    }
    if (yandex && value.analytics) {
      const goal = metricaGoal(link);
      if (goal === "booking_click" && value.ads) linkPaidBooking(link);
      if (goal) window.ym(TAG, "reachGoal", goal, {page_language:pageLanguage(), click_surface:surface(link)});
    }
  }, true);

  window.addEventListener("pp:privacy", sync);
  sync();
})();
