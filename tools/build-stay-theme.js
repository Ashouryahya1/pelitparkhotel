// Final pass after localization. Only this file owns the generated presentation
// blocks. Keep each page’s own copy, headings, footer, tracking and metadata.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { ROOT, navigationLanguages, languageForPath, groups } = require("./lib/site-languages");
const { languageSelector } = require("./lib/language-selector");
const { applyLinker } = require("./apply-linker");
const { buildPaymentPreviews } = require("./build-payment-preview");
const { forLanguage } = require("../assets/stay/labels");
const { booking } = require("../data/hotel-facts.json");
const { benefitLine, enhanceSearch, copy: intentCopy } = require("./lib/search-intent");
const { roomSelector, enhanceCollections } = require("./lib/stay-presentation");

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (
      ["node_modules", "sales", "assets", "tools", "tests", "outputs", "docs", "data", "translations"].includes(
        e.name,
      ) ||
      e.name.startsWith(".")
    )
      return [];
    const absolute = path.join(dir, e.name);
    return e.isDirectory() ? files(absolute) : e.name === "index.html" ? [absolute] : [];
  });
}
function asset(file) {
  const hash = crypto
    .createHash("sha256")
    .update(fs.readFileSync(path.join(ROOT, "assets/stay", file)))
    .digest("hex")
    .slice(0, 12);
  return "/assets/stay/" + file + "?v=" + hash;
}
const style = asset("stay.css"),
  script = asset("stay.js"),
  bookingScript = asset("booking.js"),
  bookingStyle = asset("booking.css"),
  labels = asset("labels.js");
const pp = (name, code) => "<!-- PP:" + name + " -->" + code + "<!-- /PP:" + name + " -->";
const ico = (k) => '<i data-icon="' + k + '" aria-hidden="true"></i>';
const link = (url, label, cls = "") =>
  '<a href="' + url + '"' + (cls ? ' class="' + cls + '"' : "") + ">" + label + "</a>";
const search = (d, cls) =>
  '<a class="' +
  cls +
  '" data-stay-search href="' +
  booking.engineUrl +
  '" data-booking-event="booking_click">' +
  ico("search") +
  "<span>" +
  d.find +
  "</span></a>";
const cta = (d) => '<a class="pp-book" href="' + booking.engineUrl + '" data-picker="in">' + d.book + "</a>";
function navigation(context) {
  const { home, isHome, lang, d, language, originalLinks } = context;
  const rooms = home + "#pp-rooms";
  const primary = [
    [rooms, d.rooms],
    [home + "#pp-gallery", d.gallery],
    [home + "#arrival", d.location],
  ];
  const brand =
    '<a href="' +
    home +
    '" class="brand" aria-label="Pelit Park Hotel" dir="ltr"><img src="/assets/logo.png" width="637" height="392" alt="Pelit Park Hotel" decoding="async"></a>';
  const assistant = ["tr", "en", "ar"].includes(lang)
    ? '<button class="concierge" data-do="assistant">' + ico("spark") + '<bdi dir="ltr">Pelit AI</bdi></button>'
    : cta(d);
  // Preserve page-specific links, adding only the missing shortcuts to the menu.
  const hasUrl = (url) => originalLinks.includes('href="' + url + '"');
  const full = [];
  if (
    !hasUrl("#zimmer") &&
    !hasUrl("#rooms") &&
    !hasUrl(groups.rooms[lang]) &&
    !originalLinks.includes(">" + d.rooms + "</a>")
  )
    full.push(primary[0]);
  full.push(primary[1], [primary[2][0], d.arrival]);
  if (groups.rooms[lang] && !hasUrl(groups.rooms[lang])) full.push([groups.rooms[lang], d.overview]);
  if (lang !== "de" && !hasUrl(home + "guides/")) full.push([home + "guides/", d.guides]);
  const shortcuts = full.map(([url, name]) => "<li>" + link(url, name) + "</li>").join("");
  return `<div id="topbar" data-nosnippet role="navigation" aria-label="${d.menu}">${brand}
  <div id="mainnav">${primary.map(([url, name]) => link(url, name)).join("")}</div>
  <div class="actions">${language}${assistant}
  <details class="pp-menu"><summary aria-label="${d.menu}">${ico("menu")}</summary>
   <div class="pp-drop"><ul class="pp-shortcuts">${shortcuts}</ul>
   <ul class="pp-original">${originalLinks}</ul>
   <div class="pp-direct">${cta(d)}${link(booking.whatsappUrl, d.whatsapp)}</div></div>
  </details></div></div>`;
}
const heroImage = "/assets/room-1.webp";
function hero(d, lang) {
  const field = (k, id, i) =>
    `<button data-do="${k}" class="field"><i data-icon="${i}"></i><span><small>${d[k]}</small><strong id="${id}"></strong></span>${k === "guests" ? ico("down") : ""}</button>`;
  return `<section id="pp-hero" class="pp-hero">
  <div class="scenery"><div id="frames"><picture class="frame showing"><img src="${heroImage}" width="1600" height="1160" fetchpriority="high" decoding="async" alt=""></picture></div></div>
  <div class="story">
   <p class="eyebrow">${d.city}</p>
   <div class="pp-title" dir="ltr">Pelit Park <em>Hotel</em></div>
   ${benefitLine(lang)}
   <button class="film" data-do="film">${ico("play")}<span>${d.film}</span></button>
  </div>
  <div class="reserve" data-nosnippet aria-label="${d.book}">${field("in", "from", "cal")}${field("out", "to", "cal")}${field("guests", "howmany", "people")}${search(d, "search")}</div>
  <div class="foot-controls">
   <div class="shots" dir="ltr">
    <button class="ring" data-do="prev" aria-label="${d.prev}">${ico("left")}</button>
    <button class="ring" data-do="next" aria-label="${d.next}">${ico("right")}</button>
    <div class="meter"><span id="shotN">01</span><span class="track"><span id="phase"></span></span><span>04</span></div>
   </div>
   <a href="#pp-rooms" class="discover" aria-label="${d.rooms}">${ico("down")}</a>
   <button class="audio" aria-label="${d.audio}" data-do="audio"><span class="bars">${"<b></b>".repeat(8)}</span><span data-sound>${d.audio}</span></button>
  </div>
  <span class="sr" id="slideName" aria-live="polite">${d.deluxe}</span>
 </section>`;
}
function gallery(d) {
  const photos = ["hotel", "lobby", "breakfast", "sea"].map((id, i) => {
    const src = id === "lobby" ? "/assets/lobi.webp" : "/assets/stay/media/" + id + ".webp";
    return `<a class="photo" href="${src}" data-pic="${i}"><img src="${src}" alt="" loading="lazy" decoding="async"><span>${d[id]}</span></a>`;
  });
  return pp(
    "gallery",
    `<section id="pp-gallery" class="pp-shell content gallery"><div class="gallery-head"><div><p class="tag">${d.gallery}</p><h2>${d.inside}</h2></div><button class="secondary" data-do="gallery">${ico("grid")}${d.all}</button></div><div class="mosaic">${photos.join("")}</div></section>`,
  );
}
function persistent(d) {
  return `<div class="mini-book" id="sticky" data-nosnippet hidden><button data-do="in" id="tripDates" aria-label="${d.dates}"></button><button data-do="guests" id="tripGuests" aria-label="${d.guests}"></button>${search(d, "dark")}<a class="pp-wa" href="${booking.whatsappUrl}" aria-label="${d.whatsapp}">${ico("chat")}</a></div>
  <dialog id="panel" aria-labelledby="panelTitle"></dialog><dialog id="picker" aria-labelledby="pickerTitle"></dialog><dialog id="viewer" aria-label="Pelit Park Hotel"></dialog>`;
}
function portrait(route) {
  if (/room-types|booking|sea-view/.test(route)) return "room";
  if (/airport|havaliman/.test(route)) return "airport";
  if (/explore|tips|summer|batumi/.test(route)) return "nature";
  if (/forum|farabi|hastanesi|hospital/.test(route)) return "coast";
  if (/reviews|about/.test(route)) return "lobby";
  return "city";
}

function bookingInformation(html, lang, d) {
  const source = html.replace(/<!-- PP:info -->[\s\S]*?<!-- \/PP:info -->/g, "");
  const footer = source.lastIndexOf("<footer");
  const end = source.lastIndexOf("</footer>");
  if (footer < 0 || end < footer) throw Error("Missing footer for booking information");
  const bar = source.indexOf('<div class="footer__bar"', footer);
  const at = bar > footer && bar < end ? bar : end;
  const items = [["rezervasyon", d.bookingGuide], ["on-bilgilendirme", d.preInfo],
    ["mesafeli-satis", d.saleTerms], ["iptal", d.refundTerms],
    ["gizlilik", d.privacyTerms], ["iletisim", d.companyInfo]];
  const links = items.map(([section, label]) =>
    `<a href="/rezervasyon-bilgileri.html#${section}" hreflang="tr">${label}${lang === "tr" ? "" : " (TR)"}</a>`
  ).join("");
  const direct = `<a data-direct href="${navigationLanguages[lang].home}booking/">${d.book}</a>`;
  return source.slice(0, at) + pp("info", `<div class="pp-info">${direct}${links}</div>`) + source.slice(at);
}

// GitHub Pages serves physical directories. Keep shared booking links reloadable
// without hash redirects, extra client routers or copies of the whole home page.
const routes = Object.fromEntries(Object.entries(navigationLanguages).map(([k, v]) => [k, v.home + "booking/"]));
function bookingEntry(lang, route) {
  const { home } = navigationLanguages[lang];
  const d = forLanguage(lang);
  const dir = ["ar", "fa"].includes(lang) ? "rtl" : "ltr";
  const nav = navigation({ home, isHome: false, lang, d, language: languageSelector(lang, routes), originalLinks: "" });
  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,follow">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${d.bookingInfo} | Pelit Park Hotel</title>
  <link rel="canonical" href="https://pelitparkhotel.com${route}">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
  <link rel="stylesheet" href="${style}">
  <script defer src="${labels}"></script>
  <script defer data-booking-js="${bookingScript}" data-booking-css="${bookingStyle}" src="${script}"></script>
</head>
<body data-stay="inside" data-scene="room" data-booking-entry>
  <div class="pp-shell">${nav}${persistent(d)}</div>
  <main>
    <span>Pelit Park Hotel · ${d.city}</span>
    <h1>${d.bookingInfo}</h1>
    <a href="${booking.engineUrl}" data-hosted>${d.book} · Rezervasyonal ↗</a>
    <a href="tel:+904625020012" dir="ltr">+90 462 502 00 12</a>
    <a href="${home}">Pelit Park Hotel</a>
  </main>
  <footer></footer>
  <script src="/assets/js/booking-events.js"></script>
</body>
</html>
`;
  const dirPath = path.join(ROOT, route);
  fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(path.join(dirPath, "index.html"), applyLinker(bookingInformation(html, lang, d)));
}

let count = 0,
  homes = 0;
for (const file of files(ROOT)) {
  const route =
    "/" +
    path
      .relative(ROOT, file)
      .split(path.sep)
      .join("/")
      .replace(/index\.html$/, "");
  if (Object.values(routes).some(booking => route === booking || route.startsWith(booking + "payment/"))) continue;
  const lang = languageForPath(route),
    home = navigationLanguages[lang].home,
    isHome = route === home,
    d = { ...forLanguage(lang) };
  if (intentCopy[lang]) d.find = intentCopy[lang].rate;
  let html = fs.readFileSync(file, "utf8");
  if (!html.includes("<header") || !html.includes("<body")) continue;
  if (process.argv.includes("--booking-only")) {
    const updated = html.replace(/\/assets\/stay\/(stay\.css|labels\.js|booking\.js|booking\.css|stay\.js)\?v=[a-f0-9]+/g,
      (_, name) => asset(name));
    fs.writeFileSync(file, bookingInformation(updated, lang, d));
    count++;
    if (isHome) homes++;
    continue;
  }
  const isAd = route === "/ar/google-ads/";
  const type = isHome ? "home" : isAd ? "campaign" : route.includes("/guides/") ? "guide" : "inside";
  const old = html.match(/<!-- PP:shell -->([\s\S]*?)<!-- \/PP:shell -->/)?.[1];
  const nav = old || html.match(/<header\b[^>]*>[\s\S]*?(<nav\b[^>]*>[\s\S]*?<\/nav>)/)?.[1] || "";
  const language =
    nav.match(/<details class="language-switcher">[\s\S]*?<\/details>/)?.[0] || languageSelector(lang);
  const originalLinks =
    nav.match(/<ul\b[^>]*(?:id="nav-links"|class="pp-original")[^>]*>([\s\S]*?)<\/ul>/)?.[1] || "";
  if (!originalLinks && !isAd) throw Error("Cannot locate native links: " + route);
  html = html.replace(/<!-- PP:(head|shell|gallery|room) -->[\s\S]*?<!-- \/PP:\1 -->/g, "");
  if (!old && nav) html = html.replace(nav, "");
  html = html.replace(/<script[^>]*src=["']https:\/\/unpkg.com\/scrollreveal[^"']*["'][^>]*><\/script>/gi, "");
  html = html.replace(
    /<link\b[^>]*cdn\.jsdelivr\.net\/npm\/remixicon@4\.0\.0\/fonts\/remixicon\.css[^>]*>/g,
    "",
  );
  if (isHome) {
    homes++;
    // The search form takes guests to the same engine with the selected stay.
    html = html
      .replace(/<!-- STAY_OPTIONS_START -->[\s\S]*?<!-- STAY_OPTIONS_END -->/g, "")
      .replace(/<link data-stay-options-css[^>]*>/g, "")
      .replace(/<link data-home-hero[^>]*>/g, "")
      .replace(`<link rel="preload" as="image" href="${heroImage}" />`, "")
      .replace(
        /<!-- HOME_BOOKING_START -->[\s\S]*?<!-- HOME_BOOKING_END -->/g,
        "<!-- HOME_BOOKING_START --><!-- HOME_BOOKING_END -->",
      )
      .replace(/<section class="section__container booking__container">[\s\S]*?<\/section>/g, "")
      .replace(/<div class="slide slide[12]"><\/div>/g, "");
    const rooms = html.match(
      /<section\b[^>]*class="[^"]*\broom__container\b[^"]*"[^>]*>[\s\S]*?<\/section>/,
    )?.[0];
    if (!rooms) throw Error("Missing room selector on " + route);
    html = html.replace(rooms, "");
    const marker = pp("room", '<div id="pp-rooms"></div>');
    const content = marker + roomSelector(rooms, lang) + gallery(d);
    const anchor = /<\/header>\s*<main\b[^>]*>/.test(html) ? /<\/header>\s*<main\b[^>]*>/ : /<\/header>/;
    html = html.replace(anchor, (part) => part + content);
  }
  html = enhanceCollections(html, lang, isHome);
  html = enhanceSearch(html, lang, route, isHome, d);
  const preload = isHome
    ? `<link rel="preload" as="image" href="${heroImage}" fetchpriority="high">`
    : "";
  // Permit larger previews of the hotel's photography on indexable pages.
  const allowPreview = /<meta\b[^>]*name="robots"[^>]*content="index,follow"/i.test(html);
  const assets =
    (allowPreview ? '<meta name="googlebot" content="max-image-preview:large">' : "") +
    preload +
    '<link rel="preload" as="font" href="/assets/stay/fonts/CormorantGaramond_400Regular.woff" type="font/woff" crossorigin><link rel="stylesheet" href="' +
    style +
    '"><script defer src="' +
    labels +
    '"></script><script defer data-booking-js="' + bookingScript + '" data-booking-css="' + bookingStyle + '" src="' +
    script +
    '"></script>';
  const shell =
    '<div class="pp-shell">' +
    navigation({ home, isHome, lang, d, language, originalLinks }) +
    (isHome ? hero(d, lang) : "") +
    persistent(d) +
    "</div>";
  html = html
    .replace("</head>", pp("head", assets) + "</head>")
    .replace(
      /<body\b[^>]*>/,
      (body) =>
        body.replace(/ data-stay="[^"]*" data-scene="[^"]*"/, "").slice(0, -1) +
        ' data-stay="' +
        type +
        '" data-scene="' +
        portrait(route) +
        '">' +
        pp("shell", shell),
    );
  // Avoid new empty lines when the sources are the previous build's pages.
  html = html.replace(/[ \t]+(?=\r?\n)/g, "").replace(/(\r?\n){3,}/g, "$1$1");
  fs.writeFileSync(file, bookingInformation(html, lang, d));
  count++;
}
for (const [code, route] of Object.entries(routes)) bookingEntry(code, route);
buildPaymentPreviews(asset("payment-preview.css"));
console.log("Updated " + count + " pages including " + homes + " homepages and built " + Object.keys(routes).length + " booking routes.");
