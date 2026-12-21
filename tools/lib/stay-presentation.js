// Native HTML is the source of truth. These small additions are rebuilt in
// every locale from the same facts used by the individual room detail pages.
const { load } = require("cheerio");
const { groups, guideGroups } = require("./site-languages");
const { booking, rooms } = require("../../data/hotel-facts.json");
const copy = require("../../data/home-booking.json");
const details = require("../../data/room-details.json");
const { forLanguage } = require("../../assets/stay/labels");
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fields = {
  regularBase: rooms.regularOccupancy.baseGuests,
  regularMax: rooms.regularOccupancy.withExtraBedGuests,
  suiteBase: rooms.familySuite.baseGuests,
  suiteMax: rooms.familySuite.withExtraBedGuests,
  suiteFloor: rooms.familySuite.floor,
  liftFloor: rooms.familySuite.liftTopFloor,
};
function localized(s) {
  return esc(
    s.replace(/\{(\w+)\}/g, (_, name) => {
      if (!(name in fields)) throw Error("Unknown stay field " + name);
      return fields[name];
    }),
  );
}
const roomLinks = ["room-deluxe", "room-twin", "room-standard", "family-suite"];
const bundle = {
  tr: [
    "Aile",
    "Oda detayları",
    "Ulaşım süreleri",
    "Konaklama tarihleriniz için kahvaltı seçeneklerini ve iptal koşullarını karşılaştırın.",
  ],
  en: [
    "Family",
    "Room details",
    "Travel times",
    "Compare breakfast options and cancellation terms for your dates.",
  ],
  ar: [
    "عائلي",
    "تفاصيل الغرفة",
    "المسافات ووقت الوصول",
    "عند اختيار السعر، راجع ما إذا كان يشمل الإفطار وشروط الإلغاء.",
  ],
  ka: [
    "საოჯახო",
    "ნომრის დეტალები",
    "მგზავრობის დრო",
    "თქვენი თარიღებისთვის შეადარეთ საუზმის ვარიანტები და გაუქმების პირობები.",
  ],
  az: [
    "Ailə",
    "Otaq haqqında",
    "Yol müddəti",
    "Seçdiyiniz tarixlər üçün səhər yeməyi seçimlərini və ləğv şərtlərini müqayisə edin.",
  ],
  ru: [
    "Семейный",
    "Подробнее о номере",
    "Время в пути",
    "Сравните варианты с завтраком и условия отмены на выбранные даты.",
  ],
  fa: [
    "خانوادگی",
    "جزئیات اتاق",
    "مدت مسیر",
    "هنگام انتخاب نرخ، گزینه‌های صبحانه و شرایط لغو را برای تاریخ سفر خود بررسی کنید.",
  ],
  de: ["Familie", "Zimmerdetails", "Fahrzeiten", ""],
};
const row = (icon, label) =>
  '<li><i data-icon="' + icon + '" aria-hidden="true"></i><span>' + label + "</span></li>";
const suiteArtwork = (label) =>
  '<div class="room__card__image pp-suite-art"><img src="/assets/stay/suite-beds.svg" width="860" height="680" loading="lazy" decoding="async" alt="' +
  esc(label) +
  '"></div>';
function roomSelector(source, lang) {
  const $ = load(source, {}, false),
    block = $(".room__container"),
    grid = block.find(".room__grid");
  if (!grid.length) throw Error("Room grid missing for " + lang);
  const d = details[lang],
    text = copy[lang],
    buttons = forLanguage(lang);
  const [suiteTab, more, , terms] = bundle[lang];
  // Allow a standalone rebuild of already-rendered pages.
  block.find(".pp-room-meta,.pp-room-more,.pp-room-tools,.pp-suite-card,.pp-suite-art,.pp-de-action").remove();
  block.find(".room__card").removeAttr("data-pp-key data-tab");
  if (lang !== "de") {
    block.find("> .georgian-section__actions,> .international-more").remove();
    block.children(".section__header").attr("id", "rooms-and-rates-title");
    grid.attr("id", "rooms-and-rates");
    const suite =
      '<article class="room__card pp-suite-card"><div class="room__card__details">' +
      "<h3>" +
      esc(d.roomNames[3]) +
      "</h3><p>" +
      localized(
        lang === "ar"
          ? "غرفتان يربطهما ممر خاص، إحداهما بسرير مزدوج والأخرى بسريرين منفصلين. لكل غرفة حمّام خاص. يتسع الجناح لـ{suiteBase} أشخاص، أو {suiteMax} مع سرير إضافي."
          : d.suiteLayout,
      ) +
      "</p>" +
      '<a class="btn" href="' +
      booking.engineUrl +
      '" data-booking-event="booking_click">' +
      esc(buttons.find) +
      "</a></div></article>";
    grid.append(suite);
    const compare = groups.rooms[lang],
      budget = guideGroups["guide:hotel-prices"][lang];
    const textLink = (href, label) => '<a href="' + href + '">' + esc(label) + "</a>";
    const extra = lang === "ar" ? textLink("/ar/sea-view-hotel-trabzon/", "الغرف المطلة على البحر") : "";
    block.append(
      '<div class="pp-room-tools" id="stay-options-title"><p>' +
        esc(terms) +
        "</p><div>" +
        textLink(compare, text.rooms) +
        textLink(budget, text.prices) +
        extra +
        "</div></div>",
    );
  }
  const cards = grid.find(".room__card");
  if (cards.length !== 4) throw Error("Expected four room choices for " + lang);
  cards.each((i, el) => {
    const card = $(el),
      body = card.find(".room__card__details");
    const photo = card.find(".room__card__image img").attr("src") || "";
    const n = Number(photo.match(/room-([123])\.webp/)?.[1] || 4) - 1;
    const suite = n === 3;
    const key = ["deluxe", "twin", "standard", "family"][n];
    card.attr("data-pp-key", key);
    if (suite) {
      card
        .attr("data-tab", suiteTab)
        .prepend(suiteArtwork(lang === "de" ? "Ein Doppelbett und zwei Einzelbetten" : d.suiteBeds));
    }
    const action = body.find("a.btn");
    if (lang === "de") {
      const count = suite ? fields.suiteBase : fields.regularBase;
      const capacity = suite ? fields.suiteMax : fields.regularMax;
      const info =
        '<ul class="pp-room-meta">' +
        row("people", count + " Gäste · " + capacity + " mit Zustellbett") +
        (suite
          ? row(
              "stairs",
              "5. Etage, Aufzug bis zur 4. Etage. Die letzte Etage ist nur über die Treppe erreichbar.",
            )
          : "") +
        "</ul>";
      body.append(
        info +
          '<a href="' +
          booking.engineUrl +
          '" class="btn pp-de-action" data-booking-event="booking_click">' +
          esc(buttons.find) +
          "</a>",
      );
      return;
    }
    if (!action.length) throw Error("Missing booking button on " + lang + "/" + key);
    // Avoid repeating bed, capacity or view claims already present in that selection.
    let facts = "";
    const existingAmenities = body.find(".room__amenities").length;
    if (!suite) {
      facts += row(
        "people",
        lang === "ar"
          ? localized("ضيفان، أو {regularMax} ضيوف مع سرير إضافي")
          : esc(d.columns[2]) + " · " + localized(d.regularCapacity).replace(/[;؛]/g, " ·"),
      );
      if (n === 2 && !existingAmenities) facts += row("bed", esc(d.doubleBed));
      if (n !== 0) facts += row("sea", esc(d.unspecifiedView));
    } else {
      facts += row("sea", esc(d.suiteView));
      facts += row(
        "stairs",
        localized(
          lang === "ar"
            ? "سقف الجناح مائل. يصل المصعد إلى الطابق {liftFloor}، وتكمل إلى الطابق {suiteFloor} بالسلم."
            : d.suiteAccess,
        ),
      );
    }
    action.before('<ul class="pp-room-meta">' + facts + "</ul>");
    action.after(
      '<a class="pp-room-more" href="' +
        groups.rooms[lang] +
        "#" +
        roomLinks[n] +
        '">' +
        esc(more) +
        '<span aria-hidden="true"> ↗</span></a>',
    );
  });
  return $.html().trim();
}

const topics = {
  "where-to-stay-in-trabzon": "ganita",
  "trabzon-hotel-prices-and-budget": "stay/media/breakfast",
  "family-hotel-and-room-guide-trabzon": "room-2",
  "trabzon-hotel-free-parking-guide": "stay/media/hotel",
  "sea-view-hotel-rooms-trabzon": "stay/media/sea",
  "trabzon-airport-arrival-and-hotel-check-in": "transfer",
  "forum-trabzon-shopping-and-hotel-stay": "explore",
  "first-trip-to-trabzon-three-day-plan": "uzungol",
  "direct-hotel-booking-trabzon-checklist": "stay/media/detail",
  "trabzon-business-ktu-farabi-stay-guide": "lobi",
};
const headings = {
  tr: "Trabzon’da nereye gidiyorsunuz?",
  en: "Where are you headed in Trabzon?",
  ar: "ما وجهتك في طرابزون؟",
};
const art = (key, cls) =>
  '<img class="' +
  cls +
  '" src="/assets/' +
  key +
  '.webp" width="960" height="690" loading="lazy" decoding="async" fetchpriority="low" alt="">';
const imageForTarget = (href) => {
  if (/havalimanina|airport/.test(href)) return ["transfer", "TZX"];
  if (/forum/.test(href)) return ["explore", "Forum Trabzon"];
  if (/farabi/.test(href)) return ["stay/media/sea", "KTÜ · Farabi"];
  if (/batumi/.test(href)) return ["ganita", "Batumi — Trabzon"];
  return ["room-1", "Pelit Park Hotel"];
};
const arrow =
  '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
function enhanceCollections(html, lang, isHome) {
  // Insert images in place, leaving existing localized anchors and their text intact.
  html = html.replace(/<!-- PP:art -->[\s\S]*?<!-- \/PP:art -->/g, "");
  const fragment = (inner) => "<!-- PP:art -->" + inner + "<!-- /PP:art -->";
  html = html.replace(/<article class="guide-card">[\s\S]*?<\/article>/g, (card) => {
    const slug = card.match(/href="[^"]*\/guides\/([^/]+)\//)?.[1];
    if (!topics[slug]) return card;
    const cover =
      '<div class="pp-post-photo" aria-hidden="true">' +
      art(topics[slug], "pp-post-image") +
      "<span>" +
      arrow +
      "</span></div>";
    return card.replace('<article class="guide-card">', (s) => s + fragment(cover));
  });
  html = html.replace(
    /<footer\b[^>]*class="footer"[^>]*>/,
    (s) => s + fragment(art("stay/media/dusk-m", "pp-foot-scene")),
  );
  if (!isHome) return html;
  if (lang === "de") {
    return html.replace(
      /<section\b[^>]*id="(lage|preise)"[^>]*>/g,
      (s, id) => s + fragment(art(id === "lage" ? "ganita" : "stay/media/detail", "pp-de-photo")),
    );
  }
  const home = copy[lang];
  html = html.replace(
    /<div class="arrival__links">/,
    (s) =>
      fragment(
        '<details class="pp-distances"><summary>' +
          esc(bundle[lang][2]) +
          "</summary><p>" +
          esc(home.location) +
          "</p></details>",
      ) + s,
  );
  return html.replace(
    /<section\b[^>]*class="[^"]*\b(?:seo-location-links|georgian-intro)\b[^"]*"[^>]*>[\s\S]*?<\/section>/,
    (section) => {
      if (headings[lang])
        section = section.replace(
          /(<h2\b[^>]*>)[\s\S]*?<\/h2>/,
          (_, start) => start + esc(headings[lang]) + "</h2>",
        );
      let idx = 0;
      const len = (section.match(/\bclass="goal__card\b/g) || []).length;
      return section.replace(/<(a|article)\b[^>]*class="goal__card[^"]*"[^>]*>[\s\S]*?<\/\1>/g, (card) => {
        const href = card.match(/href="([^"]+)"/)?.[1] || "";
        const [key, caption] = imageForTarget(href);
        idx++;
        const figure =
          '<span class="pp-place-art" aria-hidden="true">' +
          art(key, "pp-place-photo") +
          '<span class="pp-place-caption" dir="ltr"><span>' +
          esc(caption) +
          "</span><small>0" +
          idx +
          " / 0" +
          len +
          "</small></span></span>" +
          '<span class="pp-place-arrow" aria-hidden="true">' +
          arrow +
          "</span>";
        return card.replace(/^[^>]+>/, (start) => start + fragment(figure));
      });
    },
  );
}
module.exports = { roomSelector, enhanceCollections };
