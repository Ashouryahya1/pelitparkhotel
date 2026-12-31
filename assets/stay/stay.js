(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  if (!window.PelitLabels || !$("#topbar")) return;
  const paths = {
    chat: '<path d="M21.6 11.6a9.6 9.6 0 0 1-14.2 8.5L2 21.7l1.5-5.2A9.6 9.6 0 1 1 21.6 11.6Z"/><path d="M8 7c-2 2 2 8 6 9l2-2-2-1-1 1q-2-1-3-3l1-1-1-3Z"/>',
    world:
      '<circle cx="12" cy="12" r="9.6"/><ellipse cx="12" cy="12" rx="4.3" ry="9.6"/><path d="M2.4 12h19.2"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    spark:
      '<path fill="currentColor" stroke="none" d="M10 2q.7 9.9 9.5 10Q10.7 13 10 22 9.2 13 1 12 9.3 11.9 10 2ZM19 1q.4 4 4 4.4Q19.4 6 19 10q-.5-4-4-4.6Q18.5 5 19 1Zm.2 14q.4 3.2 3.4 3.6-3 .4-3.4 3.6-.7-3.2-3.4-3.6 2.8-.4 3.4-3.6Z"/>',
    search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
    cal: '<rect x="3" y="4.8" width="18" height="16.5" rx="3"/><path d="M7.5 2.5V7M16.5 2.5V7M3 10h18M7.5 14h.2m4.3 0h.2m4.2 0h.2m-9.1 3.5h.2m4.3 0h.2"/>',
    sea: '<path d="M2 15q2-3 5 0t5 0 5 0 5 0M2 20q2-3 5 0t5 0 5 0 5 0M6 11a6 6 0 0 1 12 0M3 11h18"/>',
    stairs: '<path d="M2 21h5v-5h5v-5h5V6h5M2 12 11 3M4 3h7v7"/>',
    people:
      '<circle cx="9" cy="7" r="3.6"/><path d="M2 20v-1a7 5.5 0 0 1 14 0v1M15 3.8a3.6 3.6 0 0 1 0 7m3 3.3q4 1.3 4 5.9"/>',
    play: '<path d="M7 5.1Q7 3.4 8.6 4.4l11 6.8q1.2.8 0 1.6l-11 6.8Q7 20.6 7 19Z" fill="currentColor" stroke="none"/>',
    pause: '<path stroke-width="3" d="M8 5v14M16 5v14"/>',
    menu: '<path d="M3 8h18M3 16h18"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    zoom: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
    wifi: '<path d="M2 8a15 14 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4q4-3.5 8 0M12 19h.1" />',
    park: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 17V7h3a3 3 0 1 1 0 6h-3"/>',
    clock: '<circle cx="12" cy="12" r="9.4"/><path d="M12 6v6l4 2"/>',
    coffee: '<path d="M3 9h14v4q0 6-7 6t-7-6Zm14 1h2a3 3 0 1 1 0 6h-2M2 22h17M6 2v3m4-3v3m4-3v3"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
    bed: '<path d="M2 19v-5q0-2 2-2h16q2 0 2 2v5M2 17h20M4 12V7q0-2 2-2h12q2 0 2 2v5M7 12V9h4v3m2 0V9h4v3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="m4 13 5 5L20 6"/>',
    send: '<path d="M21 3 3 10l7.5 3L14 21Zm0 0L10.5 13"/>',
  };
  const svg = (k) =>
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[k] +
    "</svg>";
  const icon = (k) => '<i data-icon="' + k + '">' + svg(k) + "</i>";
  $$("i[data-icon]").forEach((el) => (el.innerHTML = svg(el.dataset.icon)));
  const dict = {
    hello: "Nasıl bir oda arıyorsunuz?|What feels right for your stay?|ما الغرفة التي تبحث عنها؟",
    hint: "Tarihleri, kişi sayısını ve istediğiniz özellikleri yazın. Size bir oda önereyim.|Tell me your dates, guests and preferences. I’ll suggest a room.|اكتب موعد الوصول وعدد الليالي والضيوف وما تفضله لأقترح لك غرفة.",
    s1: "Yarın, 2 gece, deniz manzaralı|Sea view tomorrow for 2 nights|من بكرة ليلتين بإطلالة بحر",
    s2: "İki ayrı yatak|Two separate beds|سريرين منفصلين",
    s3: "En uygun oda, kahvaltılı|Best value with breakfast|أوفر غرفة بالفطار",
    s4: "Otopark nerede?|Where do I park?|فين الباركنج؟",
    ask: "Konaklamanızı anlatın…|Tell me about your stay…|اكتب طلبك…",
    send: "Gönder|Send|إرسال",
    local:
      "Oda önerileri cihazınızda hazırlanır|Room suggestions run on your device|تُجهّز اقتراحات الغرف على جهازك",
    reserve: "Odayı seç|Select room|اختيار الغرفة",
    aiParking:
      "Ücretsiz otopark, girişin yanındaki geçidin sonunda. Resepsiyon 7/24 yardımcı olur.|Free parking is at the end of the passage beside the entrance. Reception can help 24 hours a day.|الموقف مجاني، في نهاية الممر بجانب المدخل. الاستقبال متاح طوال اليوم لمساعدتك.",
    aiTime:
      "Giriş 14.00’ten itibaren, çıkış en geç 12.00’de. Geç varışlarda resepsiyon 7/24 açık.|Check-in is from 2 pm and check-out by noon. Reception is open all night for late arrivals.|تسجيل الدخول من الثانية ظهرًا والمغادرة حتى الظهر. الاستقبال متاح طوال الليل.",
    aiAirport:
      "Havalimanından otele araçla yaklaşık 5 dakika. Süre trafiğe göre değişir.|The airport is about five minutes by car, depending on traffic.|يبعد المطار نحو خمس دقائق بالسيارة حسب حركة المرور.",
    aiMany:
      "Birden fazla oda veya kalabalık gruplar için resepsiyona ulaşın.|For larger groups or multiple rooms, please contact reception.|للمجموعات الكبيرة أو حجز أكثر من غرفة، يُرجى التواصل مع الاستقبال.",
    aiMeal:
      "Kahvaltı terasta 08.00–11.00 arasında servis edilir. Rezervasyon yaparken kahvaltı dahil seçeneğini kontrol edin.|Breakfast is served on the terrace from 8 to 11 am. Check whether your rate includes breakfast.|يُقدَّم الإفطار على التراس من الثامنة إلى الحادية عشرة صباحًا. تحقق من شمول الإفطار عند اختيار السعر.",
    deluxeInfo:
      "Deniz manzarası ve çift kişilik yatak için Deluxe odayı öneririm.|For a sea view and a double bed, I suggest the Deluxe room.|أقترح غرفة ديلوكس بإطلالة على البحر وسرير مزدوج.",
    twinInfo:
      "Ayrı yataklar için iki tek kişilik yataklı Twin odayı öneririm.|For separate beds, choose the Twin room with two singles.|أقترح غرفة توأم وفيها سريران منفصلان.",
    standardInfo:
      "Çift kişilik yataklı Standart odaya göz atın. En uygun fiyatı bulmak için müsait odaları karşılaştırın.|Try the Standard room with a double bed. Compare available rooms for the lowest price on your dates.|جرّب غرفة ستاندرد بسرير مزدوج وقارن أسعار الغرف المتاحة لتواريخك.",
    family:
      "Aile odasının uygunluğunu kontrol edin. Daha fazla alana ihtiyacınız varsa resepsiyonla görüşün.|Check the availability of the family room. Reception can help with larger groups.|تحقّق من توفر الغرفة العائلية. يمكن للاستقبال مساعدتك إن احتجت لأكثر من غرفة.",
    more: "Tarihler ve misafir sayısı aktarılır. Güncel fiyatı görüp odanızı sonraki ekranda seçebilirsiniz.|Your dates and guest count carry over. Check live rates and select your room on the next screen.|سننقل التواريخ وعدد الضيوف. في الصفحة التالية يمكنك الاطلاع على الأسعار واختيار غرفتك.",
    food: "Kahvaltı dahil seçeneğini kontrol edin.|Look for the breakfast included rate.|اختر السعر الذي يشمل الإفطار إن توفر.",
    aiClarify:
      "Deniz manzarası, iki ayrı yatak veya uygun bir fiyat mı arıyorsunuz? Tarihleri de söyleyebilirsiniz.|Would you like a sea view, separate beds or our lowest rate? You can also tell me your dates.|تفضّل إطلالة بحرية، سريرين منفصلين، أم أقل سعر؟ يمكنك أيضًا تحديد موعد وصولك.",
    other: "Başka bir istek|Ask something else|طلب آخر",
    dateHint: "Tarihleri kontrol edin|Check dates|راجع التواريخ",
    tryDates: "Takvimden tarih seçin.|Please choose your dates on the calendar.|اختر المواعيد من التقويم.",
  };
  const lang = document.documentElement.lang.split("-")[0];
  const L = (tr, en, ar) => ({ tr, en, ar })[lang] || en;
  const t = (k) => window.PelitLabels[k] || (dict[k] ? L(...dict[k].split("|")) : "");
  const locale = () =>
    ({
      tr: "tr-TR",
      en: "en-GB",
      ar: "ar-EG-u-ca-gregory-nu-latn",
      ka: "ka-GE",
      ru: "ru-RU",
      az: "az-AZ",
      de: "de-DE",
      fa: "fa-IR-u-ca-gregory-nu-latn",
    })[lang] || "en-GB";
  const people = (n) =>
    lang === "ar"
      ? n === 1
        ? "ضيف واحد"
        : n === 2
          ? "ضيفان"
          : n + " ضيوف"
      : lang === "en"
        ? n === 1
          ? "1 guest"
          : n + " guests"
        : lang === "tr"
          ? n + " kişi"
          : n + " " + t("guests");
  const nights = (n) =>
    lang === "ar"
      ? n === 1
        ? "ليلة واحدة"
        : n === 2
          ? "ليلتان"
          : n <= 10
            ? n + " ليالٍ"
            : n + " ليلة"
      : lang === "en" && n === 1
        ? "1 night"
        : lang === "de" && n === 1
          ? "1 Nacht"
          : lang === "ru"
            ? n +
              " " +
              (n % 100 >= 11 && n % 100 <= 14
                ? "ночей"
                : n % 10 === 1
                  ? "ночь"
                  : n % 10 > 1 && n % 10 < 5
                    ? "ночи"
                    : "ночей")
            : n + " " + t("night");
  // Browsers with reduced locale data can print 'M12' instead of a month name.
  const nativeCalendar = {
    az: {
      month: "yanvar fevral mart aprel may iyun iyul avqust sentyabr oktyabr noyabr dekabr".split(" "),
      week: ["B.e.", "Ç.a.", "Ç.", "C.a.", "C.", "Ş.", "B."],
    },
    ka: {
      month:
        "იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი".split(
          " ",
        ),
      week: "ორშ სამ ოთხ ხუთ პარ შაბ კვი".split(" "),
    },
  }[lang];
  const dateLabel = (d, weekday = false) =>
    nativeCalendar
      ? new Date(d * 86400000).getUTCDate() +
        " " +
        nativeCalendar.month[new Date(d * 86400000).getUTCMonth()].slice(0, 3)
      : new Intl.DateTimeFormat(locale(), {
          day: "numeric",
          month: "short",
          ...(weekday ? { weekday: "short" } : {}),
          timeZone: "UTC",
        }).format(new Date(d * 86400000));
  function today() {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(new Date());
    const n = (k) => +parts.find((p) => p.type === k).value;
    return Date.UTC(n("year"), n("month") - 1, n("day")) / 86400000;
  }
  const stay = { start: today(), end: today() + 1, adult: 2, child: 0, ages: [], childBirthdays: [], room: "deluxe", meal: false };
  const rooms = ["deluxe", "twin", "standard"];
  const brief = (s) => "<bdi>" + dateLabel(s.start) + "</bdi> – <bdi>" + dateLabel(s.end) + "</bdi>";
  const closeBtn = () =>
    '<button data-do="close" class="close" aria-label="' + t("close") + '">' + icon("close") + "</button>";
  const head = (label, id = "panelTitle") =>
    '<div class="topline"><h2 id="' + id + '">' + label + "</h2>" + closeBtn() + "</div>";
  const media = (id) => {
    const original = {
      deluxe: "room-1",
      twin: "room-2",
      standard: "room-3",
      coast: "ganita",
      town: "boztepe",
      lobby: "lobi",
    }[id];
    return "/assets/" + (original || "stay/media/" + id) + ".webp";
  };
  const heroPhotos = ["deluxe", "dusk", "lobby", "coast"];
  const gallery = ["hotel", "lobby", "breakfast", "sea", "deluxe", "twin", "standard", "detail", "bed"];
  const film = ["dusk", "hotel", "lobby", "deluxe", "detail", "twin", "breakfast", "sea", "coast", "town"];
  const panel = $("#panel"),
    picker = $("#picker"),
    viewer = $("#viewer");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let shot = 0,
    kind = "",
    audioOn = false;

  const hero = $("#pp-hero");
  const storageKey = "pp.stay.1";
  const iso = (day) => new Date(day * 86400000).toISOString().slice(0, 10);
  const validStay = (s) =>
    s &&
    [s.start, s.end, s.adult, s.child].every(Number.isInteger) &&
    s.start >= today() &&
    s.end > s.start &&
    s.end <= today() + 730 &&
    s.adult >= 1 &&
    s.adult <= 4 &&
    s.child >= 0 &&
    s.child <= 3 &&
    Array.isArray(s.ages) &&
    s.ages.length === s.child &&
    s.ages.every((n) => Number.isInteger(n) && n >= 0 && n <= 12);
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (validStay(saved)) {
      const { start, end, adult, child, ages } = saved;
      Object.assign(stay, { start, end, adult, child, ages });
    }
  } catch {}
  // Use the parameters emitted by the hotel's Rezervasyonal widget.
  // Keep a working link to the original engine if the local service is offline.
  function bookingUrl(s) {
    const dest = new URL("https://pelit-park.rezervasyonal.com/");
    const params = {
      currency: "TRY",
      language: lang === "tr" ? "tr" : "en",
      Checkin: iso(s.start),
      Checkout: iso(s.end),
      Adult: String(s.adult),
    };
    if (s.child) {
      params.ChildAges = s.ages.join("+");
      params.child = String(s.child);
    }
    dest.search = new URLSearchParams(params);
    return dest.toString();
  }
  const bookingHome = lang === "tr" ? "/" : "/" + lang + "/";
  const bookingPath = bookingHome + "booking/";
  const isBooking = () => location.pathname === bookingPath;
  const directEntry = document.body.dataset?.bookingEntry !== undefined;
  const searchLinks = [...document.links].filter(
    (a) => (a.hostname === "pelit-park.rezervasyonal.com" && a.pathname === "/" && !a.search && !a.hash && !("hosted" in (a.dataset || {}))) ||
      (a.origin === location.origin && a.pathname === bookingPath && a.hasAttribute("data-direct")),
  );
  const bookingAssets = document.currentScript?.dataset;
  const production = ["https://pelitparkhotel.com", "https://www.pelitparkhotel.com"].includes(location.origin);
  const hasRates = production || !!$('meta[name="pelit-booking"][content="enabled"]');
  const useBooking = bookingAssets?.bookingJs && (hasRates || lang === "tr");
  const collectBirthdays = useBooking && hasRates;
  let bookingPage, bookingLoad, preference;
  // Each route also has a real index.html for reloads, shared links and new tabs.
  // Keep the user's originating page in history, never guest details in the URL.
  function enterBooking() {
    if (!isBooking()) history.pushState({ booking: true }, "", bookingPath);
  }
  function leaveBooking() {
    if (!isBooking()) return;
    if (history.state?.booking) history.back();
    else if (history.state?.bookingReturn && !directEntry) {
      history.replaceState(null, "", history.state.bookingReturn);
    }
    else location.replace(bookingHome);
  }
  function openBooking() {
    if (!bookingAssets?.bookingJs || !isBooking()) return;
    closeMenus();
    if (!bookingLoad) {
      const style = document.createElement("link");
      style.rel = "stylesheet";
      style.href = bookingAssets.bookingCss;
      const loaded = new Promise((resolve, reject) => {
        style.onload = resolve;
        style.onerror = reject;
      });
      document.head.append(style);
      bookingLoad = Promise.all([import(bookingAssets.bookingJs), loaded]);
    }
    bookingLoad.then(([module]) => {
      if (!isBooking()) return;
      bookingPage ??= module.bookingPage({
        stay, lang, t, locale: locale(), icon, dateLabel, nights, people, bookingUrl, iso, hasRates, production, today, guestPicker,
        enterBooking, leaveBooking,
      });
      bookingPage.open(preference);
      preference = undefined;
    }).catch(() => {
      // Keep the hosted fallback an explicit choice even on a failed asset load.
      if (isBooking() && !directEntry) location.replace(bookingPath);
    });
  }
  function setupBooking() {
    if (!bookingAssets?.bookingJs) return;
    if (useBooking) {
      for (const link of searchLinks) {
        const card = link.closest(".room__card, #family-suite");
        const key = card?.dataset.ppKey || card?.id?.replace(/^room-/, "");
        link.dataset.picker = "booking";
        link.removeAttribute("target");
        link.removeAttribute("data-booking-event");
        link.addEventListener("click", (event) => {
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (key) preference = { room: key === "family-suite" ? "family" : key };
          enterBooking();
          openBooking();
        });
      }
    }
    function routeBooking() {
      // Upgrade old bookmarks in place, without adding a second Back step.
      if (location.hash === "#booking" && !isBooking()) {
        history.replaceState({ bookingReturn: location.pathname + location.search }, "", bookingPath);
      } else if (location.pathname === bookingPath + "index.html" || (isBooking() && location.hash === "#booking")) {
        history.replaceState(history.state, "", bookingPath + location.search);
      }
      if (isBooking()) openBooking();
      else {
        bookingPage?.close();
        // A reload after pushState can leave the static booking document in
        // both history entries. Restore the actual source document on Back.
        if (directEntry && !isBooking()) location.reload();
      }
    }
    addEventListener("popstate", routeBooking);
    addEventListener("hashchange", routeBooking);
    routeBooking();
  }
  function sync() {
    const compact = innerWidth < 1010;
    if (hero) {
      const dow = !compact || (["tr", "en"].includes(lang) && innerWidth >= 360);
      $("#from").textContent = dateLabel(stay.start, dow);
      $("#to").textContent = dateLabel(stay.end, dow);
      $("#howmany").textContent = stay.child
        ? people(stay.adult + stay.child)
        : lang === "tr"
          ? stay.adult + " Yetişkin"
          : people(stay.adult);
    }
    const short = (d) => iso(d).slice(5).split("-").reverse().join("/");
    $("#tripDates").innerHTML =
      icon("cal") +
      (innerWidth < 520
        ? '<bdi dir="ltr">' + short(stay.start) + " – " + short(stay.end) + "</bdi>"
        : "<span>" + brief(stay) + "</span>");
    $("#tripGuests").innerHTML = icon("people") + (stay.adult + stay.child);
    // Keep the first on-page price action and the persistent bar in sync.
    for (const el of $$("[data-rate-dates]")) {
      const from = iso(stay.start),
        to = iso(stay.end);
      const sameMonth = from.slice(0, 7) === to.slice(0, 7);
      const range = sameMonth
        ? Number(from.slice(-2)) + " – " + dateLabel(stay.end)
        : short(stay.start) + " – " + short(stay.end);
      el.innerHTML = '<bdi dir="ltr">' + range + "</bdi>";
      el.parentElement.closest("button").setAttribute("aria-label", t("dates") + " " + from + " – " + to);
    }
    for (const el of $$("[data-rate-people]")) el.textContent = people(stay.adult + stay.child);
    const url = useBooking ? bookingPath : bookingUrl(stay);
    for (const anchor of searchLinks) anchor.href = url;
  }
  function updateStay() {
    sync();
    bookingPage?.refresh();
    const { start, end, adult, child, ages } = stay;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ start, end, adult, child, ages }));
    } catch {}
  }
  function closeMenus() {
    $$("#topbar details[open]").forEach((d) => (d.open = false));
  }
  function openPanel() {
    closeMenus();
    panel.className = "assistant";
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }
  let draft,
    viewMonth,
    choosing,
    thenSearch = false;
  function dates(which) {
    draft = { ...stay };
    choosing = which;
    const d = new Date((which === "out" ? draft.end : draft.start) * 86400000);
    viewMonth = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 86400000;
    calendar();
    picker.showModal();
  }
  function shiftMonth(d, delta) {
    const m = new Date(d * 86400000);
    return Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + delta, 1) / 86400000;
  }
  function calendar() {
    const base = today(),
      monthCut = shiftMonth(viewMonth, 1),
      first = new Date(viewMonth * 86400000);
    let grid = Array.from(
      { length: 7 },
      (_, i) =>
        "<span>" +
        (nativeCalendar
          ? nativeCalendar.week[i]
          : new Intl.DateTimeFormat(locale(), { timeZone: "UTC", weekday: "short" }).format(
              Date.UTC(2026, 0, 5 + i),
            )) +
        "</span>",
    ).join("");
    grid += "<div></div>".repeat((first.getUTCDay() + 6) % 7);
    for (let d = viewMonth; d < monthCut; d++) {
      const edge = d === draft.start || d === draft.end;
      const off =
        d < base ||
        d > base + 730 ||
        (choosing === "in" && d === base + 730) ||
        (choosing === "out" && d <= draft.start);
      grid +=
        '<button aria-label="' +
        dateLabel(d, true) +
        '" data-day="' +
        d +
        '" aria-pressed="' +
        edge +
        '" ' +
        (off ? "disabled" : "") +
        ' class="' +
        (edge ? "edge" : d > draft.start && d < draft.end ? "inrange" : "") +
        '">' +
        (d - viewMonth + 1) +
        "</button>";
    }
    picker.innerHTML =
      head(t("dates"), "pickerTitle") +
      '<div class="bod"><div class="pickerIntro">' +
      ["in", "out"]
        .map(
          (k) =>
            '<button class="datebox ' +
            (k === choosing ? "hot" : "") +
            '" data-datepick="' +
            k +
            '"><span>' +
            t(k) +
            "</span>" +
            dateLabel(k === "in" ? draft.start : draft.end, true) +
            "</button>",
        )
        .join("") +
      '</div><div class="months"><button aria-label="' +
      t("prev") +
      '" data-month="-1" ' +
      (viewMonth <= base ? "disabled" : "") +
      ">" +
      icon("left") +
      '</button><strong aria-live="polite">' +
      (nativeCalendar
        ? nativeCalendar.month[first.getUTCMonth()] + " " + first.getUTCFullYear()
        : new Intl.DateTimeFormat(locale(), { timeZone: "UTC", year: "numeric", month: "long" }).format(
            first,
          )) +
      '</strong><button aria-label="' +
      t("next") +
      '" data-month="1" ' +
      (monthCut > base + 730 ? "disabled" : "") +
      ">" +
      icon("right") +
      '</button></div><div class="gridDays">' +
      grid +
      '</div><div class="tray"><span aria-live="polite">' +
      (choosing === "out" ? t("chooseOut") + " · " : "") +
      nights(draft.end - draft.start) +
      '</span><button class="dark" data-do="apply">' +
      t("apply") +
      "</button></div></div>";
  }
  // Price a child by completed years at check-in, even after a change of dates.
  // Only the age is saved in the search or sent to the rates endpoint.
  function ageAtArrival(birth, start) {
    if (!birth || birth > iso(today())) return null;
    const arrival = iso(start);
    const years = Number(arrival.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(birth.slice(5) > arrival.slice(5));
    return years >= 0 && years <= 12 ? years : null;
  }
  function updateChildAges(s) {
    if (!collectBirthdays) return;
    s.childBirthdays = s.childBirthdays.slice(0, s.child);
    s.ages = Array.from({ length: s.child }, (_, i) => ageAtArrival(s.childBirthdays[i], s.start));
  }
  function applyPicker() {
    updateChildAges(draft);
    if (!validStay(draft)) {
      guestForm();
      return false;
    }
    Object.assign(stay, draft);
    picker.close();
    updateStay();
    return true;
  }
  function guestPicker(option = stay) {
    draft = { ...option, ages: [...option.ages] };
    updateChildAges(draft);
    guestForm();
    picker.showModal();
  }
  function guestForm() {
    const stepper = (key, min) =>
      '<div class="count"><span>' +
      t(key === "child" ? "children" : "adults") +
      '</span><div class="stepper"><button data-count="' +
      key +
      '" data-k="-1" aria-label="' +
      t(key === "child" ? "children" : "adults") +
      ' −" ' +
      (draft[key] <= min ? "disabled" : "") +
      ">" +
      icon("minus") +
      '</button><span aria-live="polite">' +
      draft[key] +
      '</span><button data-count="' +
      key +
      '" data-k="1" aria-label="' +
      t(key === "child" ? "children" : "adults") +
      ' +" ' +
      (draft[key] >= (key === "child" ? 3 : 4) ? "disabled" : "") +
      ">" +
      icon("plus") +
      "</button></div></div>";

    // A child must still be under 13 on arrival. Clamp a leap-day
    // anniversary to the last day of February in the earlier year.
    const arrival = new Date(draft.start * 86400000);
    const year = arrival.getUTCFullYear() - 13, month = arrival.getUTCMonth();
    const day = Math.min(arrival.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    const earliest = iso(Date.UTC(year, month, day + 1) / 86400000);
    const ages = draft.ages
      .map(
        (v, i) => collectBirthdays ?
          `<label class="pp-age"><span>${t("childBirthday").replace("{n}", i + 1)}
            <small>${t("age")} · <bdi aria-live="polite">${v ?? "0–12"}</bdi></small></span>
            <input type="date" dir="ltr" data-child-birth="${i}" autocomplete="off" required
              min="${earliest}" max="${iso(today())}" value="${draft.childBirthdays[i] || ""}"></label>` :
          '<label class="pp-age">' +
          t("age") +
          " " +
          (i + 1) +
          '<select data-age="' +
          i +
          '" required><option value="" disabled ' +
          (v == null ? "selected" : "") +
          ">—</option>" +
          Array.from(
            { length: 13 },
            (_, n) => '<option value="' + n + '" ' + (v === n ? "selected" : "") + ">" + n + "</option>",
          ).join("") +
          "</select></label>",
      )
      .join("");
    picker.innerHTML =
      head(t("guests"), "pickerTitle") +
      '<div class="bod" id="guestsBody">' +
      stepper("adult", 1) +
      stepper("child", 0) +
      (draft.child ? `<a class="pp-info-link" href="/rezervasyon-bilgileri.html#gizlilik" hreflang="tr" target="_blank" rel="noopener noreferrer">${t("privacyInfo")}${lang === "tr" ? "" : " (TR)"}</a>` : "") +
      ages +
      '<button class="dark" data-do="apply" ' +
      (validStay(draft) ? "" : "disabled") +
      ">" +
      t("apply") +
      "</button></div>";
  }
  picker.addEventListener("change", (e) => {
    if (!e.target.matches("[data-age]")) return;
    draft.ages[+e.target.dataset.age] = +e.target.value;
    picker.querySelector("[data-do=apply]").disabled = !validStay(draft);
  });
  picker.addEventListener("input", (e) => {
    if (!e.target.matches("[data-child-birth]")) return;
    const i = Number(e.target.dataset.childBirth);
    draft.childBirthdays[i] = e.target.value;
    const age = ageAtArrival(e.target.value, draft.start);
    draft.ages[i] = age;
    e.target.closest("label").querySelector("bdi").textContent = age ?? "0–12";
    e.target.setAttribute("aria-invalid", String(age === null));
    picker.querySelector("[data-do=apply]").disabled = !validStay(draft);
  });
  // On-device, multilingual intent matching. Never sends the visitor's query to a service.
  const examples = {
    deluxe: "deniz|manzara|karadeniz|delüks|deluxe|delux|sea|ocean|view|king|بحر|اطلاله|اطلالة|ديلوكس|ملك|فيو",
    twin: "ayri yatak|2 yatak|tekli yatak|2 tek|balkon|twin|separate|two beds|2 beds|balcony|singles|friends|arkadas|بلكون|شرفه|شرفة|صاحب|توين|سريرين|منفصل",
    standard:
      "hesapli|en uygun|ucuz|ekonom|standart|standard|fiyat|best value|low price|cheap|afford|budget|economy|اقل سعر|رخيص|ارخص|اوفر|اقتصاد|ستاندرد|وفر",
    aiAirport: "airport|havalimani|مطار|طياره|havaalani",
    aiTime:
      "giris|cikis|check in|check out|checkout|checkin|resepsiyon|reception|gece yarisi|الدخول|الوصول|المغادرة|الخروج|متاخر|نص الليل",
    aiParking:
      "otopark|arabam|park yeri|parking|park et|park my|i park|we park|باركينج|باركن|موقف|اركن|جراج|السياره",
    aiMeal: "kahvalti|breakfast|فطور|فطار|افطار",
  };
  const clean = (s) =>
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f\u064b-\u065f]/g, "")
      .toLowerCase()
      .replace(/ı/g, "i")
      .replace(/ة/g, "ه")
      .replace(/[٠-٩]/g, (v) => v.charCodeAt(0) - 1632)
      .replace(/[-,،?؟]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const corpus = Object.entries(examples).map(([id, s]) => [id, s.split("|").map(clean)]);
  function match(q) {
    const hit = corpus
      .map(([key, ex]) => [
        key,
        ex.reduce((score, phrase) => score + (q.includes(phrase) ? 1 + phrase.length / 12 : 0), 0),
      ])
      .filter((x) => x[1])
      .sort((a, b) => b[1] - a[1]);
    return hit.map((v) => v[0]);
  }
  // Recognise explicit day/month and named month ranges. Ambiguity goes to the calendar.
  const monthKeys = [
    "january jan ocak oca يناير",
    "february feb subat sub فبراير",
    "march mar mart مارس",
    "april apr nisan nis ابريل",
    "may mayis مايو",
    "june jun haziran haz يونيو",
    "july jul temmuz tem يوليو",
    "august aug agustos agu اغسطس",
    "september sept sep eylul eyl سبتمبر",
    "october oct ekim eki اكتوبر",
    "november nov kasim kas نوفمبر",
    "december dec aralik ara ديسمبر",
  ].flatMap((names, i) => names.split(" ").map((k) => [k, i + 1]));
  const nameMonth = new Map(monthKeys);
  const monthsRE = monthKeys.map(([x]) => x).join("|");
  function readDates(input) {
    let q = clean(input.replace(/[-–—]/g, " to "));
    const bad = { invalid: true };
    if (/\b20\d\d\s+to\s+\d+\s+to\s+\d+/.test(q)) return bad;
    q = q.replace(
      new RegExp(
        "(" + monthsRE + ")\\s+(\\d{1,2})\\b(?!\\s+(?:gece|night|kisi|adults?|guests?|people|ليال|ليله|اشخاص))",
        "g",
      ),
      (m, k, d, offset) => (/\d\s*$/.test(q.slice(0, offset)) ? m : d + " " + k),
    );
    q = q.replace(
      new RegExp("(\\d{1,2})\\s*(?:to|الي|لحد|حتي|ل|ila)\\s*(\\d{1,2})\\s*(" + monthsRE + ")(?![a-z])", "g"),
      "$1 $3 to $2 $3",
    );
    const tokens = [
      ...q.matchAll(
        new RegExp(
          "(?:^|[^0-9])([0-9]{1,2})(?:[/.]([0-9]{1,2})|\\s*(" +
            monthsRE +
            ")(?![a-z]))(?:[/. ](20[0-9]{2}))?(?![0-9])",
          "g",
        ),
      ),
    ];
    if (!tokens.length) return null;
    if (tokens.length > 2) return bad;
    let min = today(),
      first;
    for (const [, d, m, name, y] of tokens) {
      const day = +d,
        month = +m || nameMonth.get(name);
      let yr = y ? +y : new Date(min * 86400000).getUTCFullYear();
      if (!y && Date.UTC(yr, month - 1, day) / 86400000 < min) yr++;
      const t = Date.UTC(yr, month - 1, day) / 86400000,
        dt = new Date(t * 86400000);
      if (!month || dt.getUTCDate() !== day || dt.getUTCMonth() !== month - 1 || t < min || t > today() + 730)
        return bad;
      if (first !== undefined) return t === first || (!y && t - first > 180) ? bad : { start: first, end: t };
      first = t;
      min = t;
    }
    if (/\d+\s+(?:to|الي|حتي|لحد)\s+\d+/.test(q) || /\d{1,2}[/.]\d{1,2}[/.]\d{2}(?!\d)/.test(q)) return bad;
    return { start: first };
  }
  function suggest(input) {
    let q = clean(input).replace(
      /\b(one|two|three|four|five|six|seven|bir|iki|uc|dort|bes|alti|yedi)\b/g,
      (v) =>
        String(
          ("one two three four five six seven bir iki uc dort bes alti yedi".split(" ").indexOf(v) % 7) + 1,
        ),
    );
    const fixed = readDates(input);
    if (fixed?.invalid) return { msg: t("tryDates"), dates: true };
    const prefs = match(q);
    let s = { ...stay };
    const bed = prefs.find((p) => rooms.includes(p)),
      fact = prefs.find((p) => !rooms.includes(p));
    const days = +(
      q.match(/(\d+)\s*(?:gece|nights?|ليال|ليله|ايام)/)?.[1] ||
      (/ليلتين|ليلتان/.test(q) ? 2 : /ليله واحده/.test(q) ? 1 : 0)
    );
    const adult = +(
      q.match(/(\d+)\s*(?:kisi|yetiskin|adults?|people|guests?|اشخاص|افراد|شخص|ضيوف)/)?.[1] ||
      (/لشخصين|شخصين|لفردين|اتنين|اثنين|ضيفين|for 2(?!\s*(?:nights?|days?|beds?|kids?))|couple/.test(q)
        ? 2
        : /لوحدي|لشخص واحد|لواحد|alone|solo/.test(q)
          ? 1
          : 0)
    );
    const kids = +(
      q.match(/(\d+)\s*(?:cocuk|kids?|children|اطفال)/)?.[1] ||
      (/طفلين/.test(q) ? 2 : /طفل|cocuk|child/.test(q) ? 1 : 0)
    );
    const rel = /بعد بكر|day after tomorrow|obur gun/.test(q)
      ? 2
      : /yarin|tomorrow|بكر|غدا/.test(q)
        ? 1
        : /bugun|bu gece|tonight|today|النهارده|الليله|اليوم/.test(q)
          ? 0
          : null;
    if (adult) {
      s.adult = adult;
      s.child = 0;
    }
    if (kids) s.child = kids;
    s.ages = Array.from({ length: Math.min(s.child, 3) }, (_, i) => s.ages[i] ?? null);
    if (s.adult > 4 || s.child > 3) return { msg: t("aiMany") };
    if (days > 730) return { msg: t("tryDates"), dates: true };
    if (rel !== null || days) {
      const length = days || s.end - s.start;
      if (rel !== null) s.start = today() + rel;
      s.end = s.start + length;
    }
    const wantsDates = /\d+[./]\d+/.test(q) || new RegExp("(?:^|[^a-z])(?:" + monthsRE + ")(?![a-z])").test(q);
    if (fixed) {
      s.start = fixed.start;
      s.end = fixed.end ?? s.start + (days || stay.end - stay.start);
    }
    if ((wantsDates && !fixed) || s.end > today() + 730) return { msg: t("tryDates"), dates: true };
    updateChildAges(s);
    const hasRoom = !!(
      fixed ||
      bed ||
      days ||
      kids ||
      adult ||
      rel !== null ||
      /book|oda|rezerv|room|حجز|غرف|اوضه/.test(q)
    );
    if (!hasRoom) return { msg: t(fact || "aiClarify") };
    if (bed) s.room = bed;
    if (/without|no breakfast|haric|kahvaltisiz|بدون|من غير|مش عايز فطار/.test(q)) s.meal = false;
    else if (prefs.includes("aiMeal")) s.meal = true;
    return {
      msg:
        (fact && fact !== "aiMeal" ? t(fact) + " " : "") +
        t(s.adult + s.child > 3 ? "family" : s.room + "Info"),
      s,
    };
  }
  let suggested = null;
  function assistant(message) {
    suggested = null;
    let body =
      '<h3 class="hello">' +
      t("hello") +
      '</h3><p class="text">' +
      t("hint") +
      '</p><div class="suggests">' +
      ["s1", "s2", "s3", "s4"]
        .map((k) => '<button data-suggest="' + k + '" class="suggest">' + t(k) + "</button>")
        .join("") +
      "</div>";
    if (message) {
      const res = suggest(message);
      suggested = res.s;
      body = '<div class="userline" dir="auto"></div><div class="response"><p class="text">' + res.msg + "</p>";
      if (res.dates) body += '<button class="secondary" data-do="editDates">' + t("dates") + "</button>";

      if (suggested) {
        const s = suggested,
          r = s.room,
          pax = s.adult + s.child;
        body +=
          '<div class="roomchoice">' +
          (pax <= 3 ? '<img alt="" src="/assets/stay/media/' + r + '-sm.webp">' : "") +
          "<span><b>" +
          (pax <= 3 ? t(r) : t("rooms")) +
          "</b><small>" +
          brief(s) +
          " · " +
          people(pax) +
          "</small><small>" +
          nights(s.end - s.start) +
          "</small></span></div>";
        body += '<p class="faint">' + t("more") + (s.meal ? " " + t("food") : "") + "</p>";
        body +=
          '<div class="miniTotal"><a href="https://wa.me/905521510012">' +
          t("whatsapp") +
          '</a><button class="dark" data-do="accept">' +
          (validStay(s) ? t("find") : t("age")) +
          "</button></div>";
      } else if (!res.dates)
        body += '<a class="secondary" href="https://wa.me/905521510012">' + t("whatsapp") + "</a>";
      body +=
        '</div><button class="faint" data-do="assistant" style="margin-top:14px;text-decoration:underline">' +
        t("other") +
        "</button>";
    }
    panel.innerHTML =
      head(icon("spark") + '<bdi dir="ltr">Pelit AI</bdi>') +
      '<div class="bod">' +
      body +
      '<form class="ask"><input type="text" dir="auto" aria-label="' +
      t("ask") +
      '" maxlength="200" required placeholder="' +
      t("ask") +
      '" autocomplete="off"><button type="submit" class="dark" aria-label="' +
      t("send") +
      '">' +
      icon("send") +
      '</button></form><span class="fineprint">' +
      t("local") +
      "</span></div>";
    if (message) $(".userline").textContent = message;
    openPanel("assistant");
  }
  panel.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = $(".ask input").value.trim();
    if (value) assistant(value);
  });

  // Slow camera movement responds to the viewer, never blocks natural scrolling.
  function changeScene(step) {
    shot = (shot + step + heroPhotos.length) % heroPhotos.length;
    const prev = $(".frame.showing");
    let next = $("#frame" + shot);
    if (!shot) next = $(".frame");
    if (!next) {
      const isDusk = heroPhotos[shot] === "dusk";
      next = document.createElement("picture");
      next.className = isDusk ? "frame frame-dusk" : "frame";
      next.id = "frame" + shot;
      next.innerHTML =
        (isDusk ? '<source media="(max-width:760px)" srcset="' + media("dusk-m") + '">' : "") +
        '<img decoding="async" alt="" src="' + media(heroPhotos[shot]) + '">';
      $("#frames").append(next);
    }
    const target = shot;
    function show() {
      if (shot !== target) return;
      $$(".frame").forEach((q) => q.classList.toggle("showing", q === next));
      $("#phase").style.width = (target + 1) * 25 + "%";
      $("#shotN").textContent = "0" + (target + 1);
      $("#slideName").textContent = t(heroPhotos[target]);
    }
    const image = next.querySelector("img");
    if (image.complete) show();
    else image.onload = show;
  }

  const inlineRates = document.querySelectorAll(".pp-ratebox")[0];
  let pending = false;
  function scrollState() {
    const y = Math.max(0, window.scrollY),
      height = hero ? hero.clientHeight : innerHeight;
    const compact = hero ? y > height - 88 : y > 125;
    $("#topbar").classList.toggle("compact", compact);
    // Do not put the fixed CTA on top of the inline rate picker on small screens.
    const bounds = inlineRates?.getBoundingClientRect();
    const inlineVisible = bounds && bounds.bottom > 88 && bounds.top < height;
    $("#sticky").hidden = Boolean((hero && y < height - 115) || inlineVisible);
    if (!compact && y > 100) closeMenus();
    if (hero && y < height + 10 && !reduced.matches) {
      const p = Math.min(y / height, 1);
      hero.style.setProperty("--scroll", y * 0.28 + "px");
      hero.style.setProperty("--depth", 1 + p * 0.13);
      hero.style.setProperty("--opacity", Math.max(0, 1 - p * 2.4));
      hero.style.setProperty("--text-shift", y * 0.19 + "px");
    }
    pending = false;
  }
  addEventListener(
    "scroll",
    () => {
      if (!pending) {
        pending = true;
        requestAnimationFrame(scrollState);
      }
    },
    { passive: true },
  );
  addEventListener("resize", () => {
    scrollState();
    sync();
  });
  hero?.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse" || reduced.matches) return;
      hero.style.setProperty("--x", (e.clientX / innerWidth - 0.5) * -1.8 + "%");
      hero.style.setProperty("--y", (e.clientY / innerHeight - 0.5) * -1.8 + "%");
    },
    { passive: true },
  );
  function swipe(el, cb) {
    let sx, sy;
    el.addEventListener(
      "touchstart",
      (e) => {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      },
      { passive: true },
    );
    el.addEventListener(
      "touchend",
      (e) => {
        const dx = e.changedTouches[0].clientX - sx,
          dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) cb(dx < 0 ? 1 : -1);
      },
      { passive: true },
    );
  }
  if (hero) swipe(hero, changeScene);
  let ctx, vol;
  function soundLabels() {
    document.body.classList.toggle("playing", audioOn);
    $$("[data-sound]").forEach((s) => (s.textContent = t(audioOn ? "mute" : "audio")));
    $$('[data-do="audio"]').forEach((s) => {
      s.setAttribute("aria-pressed", String(audioOn));
      s.setAttribute("aria-label", t(audioOn ? "mute" : "audio"));
    });
  }
  async function toggleSound() {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        vol = ctx.createGain();
        vol.gain.value = 0;
        vol.connect(ctx.destination);
        const noise = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const a = noise.getChannelData(ch);
          let value = 0;
          for (let i = 0; i < a.length; i++) {
            value = value * 0.965 + 0.035 * (Math.random() * 2 - 1);
            a[i] = value;
          }
        }
        for (let j = 0; j < 2; j++) {
          const src = ctx.createBufferSource(),
            filter = ctx.createBiquadFilter(),
            wash = ctx.createGain(),
            lfo = ctx.createOscillator(),
            depth = ctx.createGain();
          src.buffer = noise;
          src.loop = true;
          src.playbackRate.value = j ? 1.36 : 0.89;
          filter.type = "lowpass";
          filter.frequency.value = j ? 4150 : 1150;
          lfo.frequency.value = j ? 0.113 : 0.086;
          depth.gain.value = 0.25;
          wash.gain.value = 0.35;
          lfo.connect(depth).connect(wash.gain);
          src.connect(filter).connect(wash).connect(vol);
          lfo.start();
          src.start(0, j * 2);
        }
      }
      if (!audioOn) await ctx.resume();
      audioOn = !audioOn;
      vol.gain.setTargetAtTime(audioOn ? 0.66 : 0, ctx.currentTime, 0.17);
      if (!audioOn)
        setTimeout(() => {
          if (!audioOn) ctx.suspend();
        }, 760);
    } catch {
      audioOn = false;
      $$("[data-do=audio]").forEach((el) => (el.hidden = true));
    }
    soundLabels();
  }
  let playlist = gallery,
    frameIndex = 0,
    timer,
    paused = false,
    since = 0,
    elapsed = 0;
  function enterViewer(isMovie, index = 0) {
    playlist = isMovie ? film : gallery;
    paused = false;
    frameIndex = index;
    viewer.className = isMovie ? "movie" : "";
    viewer.innerHTML =
      '<div class="slidebar"><div dir="ltr">Pelit Park Hotel</div><div class="audio"><button data-do="audio" class="audio">' +
      ($(".foot-controls .audio")?.innerHTML || "") +
      "</button>" +
      closeBtn() +
      '</div></div><div id="screen"></div><div class="transport"><span id="caption" aria-live="polite"></span><span id="progressN" dir="ltr"></span><div dir="ltr"><button data-do="prior" class="ring" aria-label="' +
      t("prev") +
      '">' +
      icon("left") +
      "</button>" +
      (isMovie
        ? '<button class="ring" id="pause" data-do="pause" aria-label="' +
          t("stop") +
          '">' +
          icon("pause") +
          "</button>"
        : "") +
      '<button data-do="after" class="ring" aria-label="' +
      t("next") +
      '">' +
      icon("right") +
      "</button></div></div>" +
      (isMovie ? '<span id="filmProgress"></span>' : "");
    viewer.showModal();
    soundLabels();
    scene(0);
  }
  const duration = 4050;
  function scene(step) {
    cancelAnimationFrame(timer);
    frameIndex = (playlist.length + frameIndex + step) % playlist.length;
    const id = playlist[frameIndex],
      frame = new Image();
    frame.src = media(id === "dusk" && innerWidth <= 760 ? "dusk-m" : id);
    frame.className = "enter" + (paused ? " paused" : "");
    frame.alt = t(id);
    const stage = $("#screen");
    stage.replaceChildren(frame);
    $("#caption").textContent = t(id);
    $("#progressN").textContent = frameIndex + 1 + " / " + playlist.length;
    elapsed = 0;
    since = performance.now();
    if (playlist === film) {
      if (frameIndex < film.length - 1) {
        const next = new Image();
        next.src = media(film[frameIndex + 1]);
      }
      $("#filmProgress").style.transform = "scaleX(" + frameIndex / film.length + ")";
      if (!paused) timer = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    if (!viewer.open || paused || playlist !== film) return;
    const passed = now - since + elapsed;
    if (passed >= duration) {
      if (frameIndex === film.length - 1) viewer.close();
      else scene(1);
      return;
    }
    $("#filmProgress").style.transform = "scaleX(" + (frameIndex + passed / duration) / film.length + ")";
    timer = requestAnimationFrame(tick);
  }
  function pauseFilm() {
    if (playlist !== film) return;
    paused = !paused;
    if (paused) {
      cancelAnimationFrame(timer);
      elapsed += performance.now() - since;
    } else {
      since = performance.now();
      timer = requestAnimationFrame(tick);
    }
    $("#screen img").classList.toggle("paused", paused);
    $("#pause").innerHTML = icon(paused ? "play" : "pause");
    $("#pause").setAttribute("aria-label", t(paused ? "film" : "stop"));
  }
  viewer.addEventListener("close", () => {
    cancelAnimationFrame(timer);
    viewer.innerHTML = "";
  });
  swipe(viewer, scene);
  document.addEventListener("keydown", (e) => {
    if (viewer.open) {
      if (e.key === "ArrowRight") scene(1);
      if (e.key === "ArrowLeft") scene(-1);
      if (e.key === " " && playlist === film) {
        e.preventDefault();
        pauseFilm();
      }
    } else if (e.key === "Escape") closeMenus();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && viewer.open && playlist === film && !paused) pauseFilm();
    if (ctx && audioOn) {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    }
  });
  for (const dlg of [panel, picker])
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) {
        const b = dlg.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dlg.close();
      }
    });

  function setupRooms() {
    const grid = $('body[data-stay="home"] .room__container .room__grid');
    if (!grid) return;
    const cards = [...grid.querySelectorAll(".room__card")];
    if (!cards.length) return;
    const roomKeys = cards.map((card) => card.dataset.ppKey);
    const tabs = document.createElement("div");
    tabs.className = "pp-tabs";
    cards.forEach((card, i) => {
      const btn = document.createElement("button");
      const key = roomKeys[i];
      const standard =
        { tr: "Standart", ar: "ستاندرد", ru: "Стандарт", fa: "استاندارد", az: "Standart", ka: "სტანდარტი" }[
          lang
        ] || "Standard";
      btn.textContent =
        card.dataset.tab ||
        {
          deluxe: { ar: "ديلوكس", fa: "دلوکس", ru: "Делюкс", ka: "დელუქსი" }[lang] || "Deluxe",
          twin: { ar: "توين", fa: "توئین", ru: "Твин", ka: "ტვინი" }[lang] || "Twin",
          standard,
        }[key] ||
        card.querySelector("h3,h4")?.textContent;
      tabs.append(btn);
      btn.addEventListener("click", () => show(i));
      const image = card.querySelector(".room__card__image");
      if (!image || !gallery.includes(key)) return;
      const zoom = document.createElement("button");
      zoom.className = "pp-zoom";
      zoom.setAttribute("aria-label", t("zoom"));
      zoom.innerHTML = icon("zoom");
      zoom.addEventListener("click", () => enterViewer(false, gallery.indexOf(key)));
      image.append(zoom);
    });
    function show(which) {
      cards.forEach((card, i) => {
        card.hidden = which !== i;
        tabs.children[i].setAttribute("aria-pressed", String(which === i));
      });
    }
    function hashRoom() {
      const match = cards.findIndex((c) => c.id && location.hash === "#" + c.id);
      if (match >= 0) show(match);
    }
    grid.before(tabs);
    grid.parentElement.classList.add("pp-interactive");
    show(0);
    hashRoom();
    addEventListener("hashchange", hashRoom);
  }
  picker.addEventListener("close", () => {
    thenSearch = false;
    if (!picker.open) {
      picker.replaceChildren();
      draft = null;
    }
  });
  const submitSearch = () => {
    if (useBooking) preference = { room: stay.adult + stay.child > 3 ? "family" : stay.room, breakfast: stay.meal };
    $("#sticky a[data-stay-search]").click();
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button,a[data-pic],a[data-picker]");
    if (!e.target.closest("#topbar details") || e.target.closest(".pp-drop a,.pp-drop button")) closeMenus();
    if (e.target.closest("#topbar summary"))
      $$("#topbar details[open]").forEach((d) => {
        if (!d.contains(e.target)) d.open = false;
      });
    if (!b || b.disabled || !b.closest(".pp-shell")) return;
    const a = b.dataset;
    if (a.picker === "booking") return;
    if (a.picker) {
      e.preventDefault();
      dates("in");
      return;
    }
    if (a.pic !== undefined) {
      e.preventDefault();
      enterViewer(false, +a.pic);
      return;
    }
    if (a.suggest) {
      assistant(t(a.suggest));
      return;
    }
    if (a.month) {
      viewMonth = shiftMonth(viewMonth, +a.month);
      calendar();
      return;
    }
    if (a.datepick) {
      choosing = a.datepick;
      const d = new Date((choosing === "in" ? draft.start : draft.end) * 86400000);
      viewMonth = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 86400000;
      calendar();
      return;
    }
    if (a.day) {
      const day = +a.day;
      if (choosing === "in") {
        draft.start = day;
        if (draft.end <= day) draft.end = day + 1;
        choosing = "out";
        if (day + 1 === shiftMonth(viewMonth, 1)) viewMonth = day + 1;
        calendar();
      } else if (day > draft.start) {
        draft.end = day;
        applyPicker();
      }
      return;
    }

    if (a.count) {
      draft[a.count] += +a.k;
      if (a.count === "child") {
        if (+a.k > 0) draft.ages.push(null);
        else {
          draft.ages.pop();
          draft.childBirthdays.length = Math.min(draft.childBirthdays.length, draft.child);
        }
      }
      guestForm();
      const active = picker.querySelector('[data-count="' + a.count + '"][data-k="' + a.k + '"]');
      if (active && !active.disabled) active.focus({ preventScroll: true });
      return;
    }
    switch (a.do) {
      case "prev":
        changeScene(-1);
        break;
      case "next":
        changeScene(1);
        break;
      case "film":
        enterViewer(true);
        break;
      case "gallery":
        enterViewer(false);
        break;
      case "enlarge":
        enterViewer(false, gallery.indexOf(stay.room));
        break;
      case "prior":
        scene(-1);
        break;
      case "after":
        scene(1);
        break;
      case "pause":
        pauseFilm();
        break;
      case "audio":
        toggleSound();
        break;
      case "close":
        b.closest("dialog").close();
        break;
      case "in":
      case "out":
        dates(a.do);
        break;

      case "guests":
        guestPicker();
        break;
      case "apply":
        if (validStay(draft)) {
          const go = thenSearch;
          if (applyPicker() && go) submitSearch();
        }
        break;
      case "editDates":
        panel.close();
        dates("in");
        break;
      case "assistant":
        assistant();
        break;
      case "accept":
        if (suggested) {
          const option = suggested;
          panel.close();
          if (!validStay(option)) {
            thenSearch = true;
            guestPicker(option);
            return;
          }
          Object.assign(stay, option);
          updateStay();
          submitSearch();
        }
        break;
    }
  });
  const arrival = $(".arrival");
  if (arrival) {
    const loadCoast = () => arrival.style.setProperty("--arrival-image", 'url("/assets/ganita.webp")');
    if ("IntersectionObserver" in window) {
      const coast = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            loadCoast();
            coast.disconnect();
          }
        },
        { rootMargin: "300px" },
      );
      coast.observe(arrival);
    } else loadCoast();
  }
  function setupPlaces() {
    const targets = $$("body[data-stay=home] :is(.seo-location-links, .georgian-intro) .goal__card");
    if (!targets.length) return;
    const highlight = (active) =>
      targets.forEach((target) => target.toggleAttribute("data-current", target === active));
    targets.forEach((target) => {
      target.addEventListener("pointerenter", () => highlight(target));
      target.addEventListener("focusin", () => highlight(target));
      // The Georgian cards have two native links inside an article.
      if (target.matches("article")) {
        target.addEventListener("click", (event) => {
          if (!event.target.closest("a") && !window.getSelection()?.toString())
            target.querySelector("h3 a")?.click();
        });
      }
    });
    highlight(targets[0]);
  }
  sync();
  setupBooking();
  setupRooms();
  setupPlaces();
  scrollState();
  document.body.classList.add("pp-ready");
})();
