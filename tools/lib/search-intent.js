// Render the same facts for visitors and crawlers. Prices stay in the booking engine.
const { guideGroups, groups } = require("./site-languages");
const { booking } = require("../../data/hotel-facts.json");
const home = require("../../data/home-booking.json");
const reviews = require("../../data/review-selections.json").locales;

const escape = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (x) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
      })[x],
  );

const benefits = {
  tr: ["Ücretsiz otopark", "7/24 resepsiyon"],
  en: ["Free parking", "24-hour reception"],
  ar: ["مواقف مجانية", "استقبال على مدار الساعة"],
  ru: ["Бесплатная парковка", "Стойка регистрации 24/7"],
  az: ["Pulsuz parkinq", "24 saat resepsiyon"],
  ka: ["უფასო პარკინგი", "24-საათიანი მიღება"],
  fa: ["پارکینگ رایگان", "پذیرش شبانه‌روزی"],
  de: ["Kostenlos parken", "24-Stunden-Rezeption"],
};
const copy = {
  tr: {
    area: "Pelit Park Hotel · Ortahisar",
    airport: "Trabzon Havalimanı’ndan",
    forum: "Forum Trabzon’dan",
    between: " araçla yaklaşık 5, ",
    after: " yaklaşık 2 dakikada otele ulaşabilirsiniz. Süre trafiğe göre değişir.",
    review: "Misafir yorumlarını okuyun",
    rate: "Fiyatı gör",
    budget: "Ekonomik oda ve kahvaltı seçenekleri",
    priceHint: "Önce fiyatları görebilirsiniz. Odayı ve iptal koşullarını bir sonraki adımda seçersiniz.",
    imageAlt: "Pelit Park Hotel’de deniz manzaralı Deluxe çift kişilik oda",
  },
  en: {
    area: "Pelit Park Hotel · Ortahisar",
    airport: "Trabzon Airport",
    forum: "Forum Trabzon",
    before: "By car, the hotel is about 5 minutes from ",
    between: " and 2 minutes from ",
    after: ", depending on traffic.",
    review: "Read guest reviews",
    rate: "See rates",
    budget: "Economy rooms and breakfast options",
    priceHint: "Check prices first. Choose your room and cancellation terms on the next screen.",
    imageAlt: "Deluxe double room at Pelit Park Hotel in Trabzon",
  },
  ar: {
    area: "فندق بيليت بارك · أورتاحصار",
    airport: "مطار طرابزون",
    forum: "مول فوروم",
    before: "يستغرق الوصول بالسيارة نحو 5 دقائق من ",
    between: " ودقيقتين من ",
    after: " حسب حركة المرور.",
    review: "اقرأ آراء الضيوف",
    rate: "عرض الأسعار",
    budget: "الغرفة الاقتصادية وخيارات الإفطار",
    priceHint: "اطّلع على السعر أولًا، ثم اختر الغرفة وشروط الإلغاء في الخطوة التالية.",
    imageAlt: "غرفة ديلوكس مزدوجة في فندق بيليت بارك طرابزون",
  },
};

function benefitLine(lang) {
  return (
    '<p class="pp-benefits">' + benefits[lang].map((s) => "<span>" + escape(s) + "</span>").join("") + "</p>"
  );
}
function reviewStrip(lang) {
  const d = copy[lang];
  const r = reviews[lang].booking.find((item) => item.author === "Arina");
  if (!r) throw Error("Guest excerpt not found in " + lang);
  const line = r.quoteHtml.match(/^“([^<]+?\.)\s/)?.[1];
  if (!line) throw Error("Guest excerpt needs editorial review: " + lang);
  return (
    '<div data-nosnippet><figure class="pp-guest-voice">' +
    "<blockquote>“" +
    escape(line) +
    "”</blockquote><figcaption><bdi>" +
    escape(r.author) +
    "</bdi> · <bdi>Booking.com</bdi> · " +
    escape(r.details) +
    "</figcaption>" +
    '<a href="' +
    groups.reviews[lang] +
    '#booking-reviews">' +
    escape(d.review) +
    '<span aria-hidden="true"> ↗</span></a></figure></div>'
  );
}
function intro(lang) {
  const d = copy[lang],
    a = (url, text) => '<a href="' + url + '">' + escape(text) + "</a>";
  return (
    '<div class="pp-context"><div class="pp-orient"><p>' +
    escape(d.area) +
    "</p><h1>" +
    escape(home[lang].h1) +
    "</h1>" +
    "<p>" +
    escape(d.before || "") +
    a(groups.airport[lang], d.airport) +
    escape(d.between) +
    a(groups.forum[lang], d.forum) +
    escape(d.after) +
    "</p>" +
    '<div class="pp-budget">' +
    a(guideGroups["guide:hotel-prices"][lang], d.budget) +
    "</div></div>" +
    reviewStrip(lang) +
    "</div>"
  );
}

// This booking form shares the existing date picker and guest selector. It is
// usable without scripts via a direct link to the hotel reservation engine.
function quickRate(lang, d, area) {
  const c = copy[lang];
  return (
    '<div class="pp-shell pp-ratebox" data-nosnippet>' +
    '<div class="pp-rate-controls">' +
    '<button type="button" data-do="in" class="pp-edit-date"><i data-icon="cal" aria-hidden="true"></i><span><small>' +
    escape(d.dates) +
    "</small><b data-rate-dates></b></span></button>" +
    '<button type="button" data-do="guests" class="pp-edit-guests"><i data-icon="people" aria-hidden="true"></i><span><small>' +
    escape(d.guests) +
    "</small><b data-rate-people></b></span></button>" +
    '<a class="pp-rate-action" data-stay-search data-booking-event="booking_click" data-surface="' +
    area +
    '" href="' +
    booking.engineUrl +
    '">' +
    escape(c.rate) +
    '<span aria-hidden="true"> ↗</span></a>' +
    '</div><p class="pp-assurance">' +
    escape(c.priceHint) +
    "</p></div>"
  );
}

function enhanceSearch(html, lang, route, isHome, d) {
  const c = copy[lang];
  if (!c) return html;
  if (isHome) {
    const context = /<div class="section__container header__container" id="home">[\s\S]*?(?=<\/header>)/;
    if (!context.test(html)) throw Error("Missing home header: " + route);
    html = html.replace(
      context,
      () => '<div class="section__container header__container" id="home">' + intro(lang) + "</div>\n    ",
    );
    html = html.replace(
      /(<section\b[^>]*room__container[^>]*>[\s\S]*?<h2\b[^>]*class="section__header"[^>]*>)[\s\S]*?<\/h2>/,
      (_, start) => start.replace(/ data-translate="[^"]*"/g, "") + escape(home[lang].heading) + "</h2>",
    );
    html = html
      .replace(
        /(<meta (?:property="og:image"|name="twitter:image") content=")[^"]+(".*?>)/g,
        "$1https://pelitparkhotel.com/assets/room-1.webp$2",
      )
      .replace(/<meta (?:property="og:image:alt"|name="twitter:image:alt") content="[^"]*"\s*\/?>/g, "")
      .replace(
        /(<meta property="og:image"[^>]*>)/,
        '$1<meta property="og:image:alt" content="' + escape(c.imageAlt) + '" />',
      )
      .replace(
        /(<meta name="twitter:image"[^>]*>)/,
        '$1<meta name="twitter:image:alt" content="' + escape(c.imageAlt) + '" />',
      );
    return html;
  }
  const budget = route === guideGroups["guide:hotel-prices"][lang];
  const transfer = route === guideGroups["guide:airport-arrival"][lang];
  if (budget || transfer) {
    const area = budget ? "price_guide" : "arrival_guide";
    const beforeMeta =
      /(<div class="guide-heading">[\s\S]*?<p class="guide-intro">[\s\S]*?<\/p>)[\s\S]*?(?=<p class="guide-meta">)/;
    if (!beforeMeta.test(html)) throw Error("Missing guide intro " + route);
    return html.replace(
      beforeMeta,
      (_, start) => start + '<div class="guide-actions">' + quickRate(lang, d, area) + "</div>",
    );
  }
  if (route === groups.airport[lang]) {
    // Preserve the actual route and contact buttons.
    return html.replace(
      /(<div class="georgian-hero__actions">)<a [^>]*data-booking-event="booking_click"[^>]*>[\s\S]*?<\/a>/,
      (_, start) => start + quickRate(lang, d, "airport_page"),
    );
  }
  return html;
}
module.exports = { benefitLine, enhanceSearch, copy };
