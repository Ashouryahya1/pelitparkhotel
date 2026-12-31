const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const cheerio = require("cheerio");
const { ROOT, navigationLanguages, languageForPath } = require("../tools/lib/site-languages");
const { booking } = require("../data/hotel-facts.json");
const { forLanguage } = require("../assets/stay/labels");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const homeSet = new Set(Object.values(navigationLanguages).map((v) => v.home));
const terms = cheerio.load(read("rezervasyon-bilgileri.html"));
const sections = ["on-bilgilendirme", "mesafeli-satis", "iptal", "rezervasyon", "gizlilik", "iletisim"];
for (const id of sections) {
  assert.equal(terms("section#" + id).length, 1, id);
  assert.equal(terms('nav a[href="#' + id + '"]').length, 1, id);
}
assert(terms("#iletisim").text().includes("0728077864800001"));
assert.equal(terms('#iletisim a[href="tel:+904625020012"]').length, 1);
assert.equal(terms("form").length, 0);
const seen = new Set();
let pages = 0;
function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name.startsWith(".") ||
      ["assets", "node_modules", "translations", "tools", "tests", "outputs", "docs", "data"].includes(
        entry.name,
      )
    )
      continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      visit(file);
      continue;
    }
    if (entry.name !== "index.html") continue;
    const route = "/" + path.relative(ROOT, file).split(path.sep).join("/").slice(0, -10);
    const html = fs.readFileSync(file, "utf8");
    if (route.startsWith("/sales/")) {
      assert(!html.includes("data-stay="));
      continue;
    }
    const $ = cheerio.load(html);
    const routeLang = languageForPath(route);
    const planBase = navigationLanguages[routeLang].home + "booking/payment/";
    if (route === planBase || route === planBase + "non-refundable/") {
      const flexible = route === planBase;
      // A separate, scriptless document without the booking or analytics shell.
      assert.equal($("body[data-payment-preview]").length, 1, route);
      assert.equal($("html").attr("lang"), routeLang);
      assert.equal($("script,iframe,form,button,textarea,select,a,input:not([type=radio])").length, 0, route);
      const csp = $('meta[http-equiv="Content-Security-Policy"]').attr("content");
      for (const directive of ["default-src", "form-action", "script-src", "connect-src", "base-uri"]) {
        assert(csp.split(";").map(s => s.trim()).includes(directive + " 'none'"), route);
      }
      assert.equal($('input[name="example-plan"]').length, flexible ? 2 : 1);
      assert.equal($("input[checked]").attr("value"), flexible ? "first_night" : "full");
      if (!flexible) assert(!html.includes("first_night"));
      const options = [["full", "800000"]];
      if (flexible) options.push(["first_night", "245050"]);
      for (const [plan, now] of options) {
        assert.equal($("input#" + plan).attr("value"), plan);
        assert.equal($("label[for=" + plan + "]").length, 1);
        const meter = $("[data-plan=" + plan + "] meter");
        assert.equal(meter.attr("max"), "800000");
        assert.equal(meter.attr("value"), now);
      }
      assert(!/https?:|undefined|NaN|sb_(?:publishable|secret)_|data-booking|card-number/i.test(html));
      continue;
    }
    assert($("body[data-stay]").length, route);
    const ids = $("[id]")
      .map((_, e) => e.attribs.id)
      .get();
    assert.equal(ids.length, new Set(ids).size, route + " duplicate IDs");
    for (const selector of [
      "#topbar",
      ".pp-menu",
      "#picker",
      "#viewer",
      "#panel",
      "#sticky a[data-stay-search]",
      'script[src^="/assets/stay/stay.js"]',
      'script[src^="/assets/stay/labels.js"]',
      'link[href^="/assets/stay/stay.css"]',
    ]) {
      assert.equal($(selector).length, 1, route + " " + selector);
    }
    assert.equal($("#topbar .language-switcher__list a").length, homeSet.size, route);
    $("[data-stay-search]").each((_, a) => assert.equal(a.attribs.href, booking.engineUrl, route));
    assert.equal($('#topbar .brand img[src="/assets/logo.png"]').length, 1, route + " original logo");
    assert.equal($('img[src*="oak.svg"]').length, 0, route);
    assert.equal($('.guide-card .pp-post-photo img[loading="lazy"]').length, $(".guide-card").length, route);
    const lang = languageForPath(route);
    const bookingPath = navigationLanguages[lang].home + "booking/";
    assert.equal($("footer .pp-info a[data-direct]").attr("href"), bookingPath, route);
    assert.equal($('a[href="#booking"]').length, 0, route);
    for (const id of sections) {
      assert.equal($('footer .pp-info a[hreflang="tr"][href="/rezervasyon-bilgileri.html#' + id + '"]').length, 1, route);
    }
    if (route === bookingPath) {
      assert.equal($("body[data-booking-entry]").length, 1, route);
      assert.equal($("html").attr("lang"), lang);
      assert.equal($("html").attr("dir"), ["ar", "fa"].includes(lang) ? "rtl" : "ltr");
      assert.equal($('link[rel="canonical"]').attr("href"), "https://pelitparkhotel.com" + bookingPath);
      assert.equal($("a[data-hosted]").attr("href"), booking.engineUrl);
      assert.equal($('meta[http-equiv="refresh"], iframe, form').length, 0);
      for (const [code, info] of Object.entries(navigationLanguages)) {
        assert.equal($('.language-switcher a[lang="' + code + '"]').attr("href"), info.home + "booking/");
      }
    }
    assert.equal($(".concierge").length, ["ar", "en", "tr"].includes(lang) ? 1 : 0, route);
    if (homeSet.has(route)) {
      seen.add(route);
      assert.equal($(".stay-options,section#rooms-and-rates").length, 0, route + " no duplicate room sections");
      assert.equal($(".room__grid .pp-suite-art").length, 1, route);
      assert.equal($(".room__grid .pp-room-meta").length, 4, route);
      assert.equal($(".room__grid a.btn").length, 4, route);
      if (lang !== "de") {
        assert.equal($(".room__grid .pp-room-more").length, 4, route);
        assert.equal($(".room__grid .pp-room-more[href$='#family-suite']").length, 1, route);
        assert.equal(
          $(".pp-place-art img[loading=lazy]").length,
          $(".seo-location-links .goal__card,.georgian-intro .goal__card").length,
          route,
        );
        assert.equal($(".pp-distances").length, 1, route);
        assert.equal($(".pp-room-tools").length, 1, route);
      }
      assert.equal($("#pp-hero [data-stay-search]").length, 1, route);
      assert.equal($('#pp-hero [data-do="guests"]').length, 1, route);
      assert.equal($('#pp-hero img[fetchpriority="high"]').length, 1, route);
      assert.equal($('#pp-gallery .photo img[src][loading="lazy"]').length, 4, route);
      assert.equal($(".room__container .room__grid .room__card").length, 4, route);
      assert.equal($("#arrival").length, 1, route);
    }
    pages++;
  }
}
visit(ROOT);
assert.deepEqual(seen, homeSet);

// Exercise the actual browser script with just the elements used by the search
// controls. The test never connects to the booking service or the analytics tags.
const script = new vm.Script(read("assets/stay/stay.js"));
function fixture(lang, saved, origin) {
  const nodes = new Map(),
    events = {}, pickerEvents = {}, apply = {};
  let stored;
  function find(key) {
    if (!key.startsWith("#") && !key.startsWith(".userline")) return null;
    if (!nodes.has(key))
      nodes.set(key, {
        style: { setProperty() {} },
        classList: { toggle() {} },
        clientHeight: 800,
        addEventListener(name, f) {
          if (key === "#picker") pickerEvents[name] = f;
        },
        setAttribute() {},
        showModal() {
          this.open = true;
        },
        close() {
          this.open = false;
        },
        querySelector(selector) {
          if (key === "#picker" && selector === "[data-do=apply]") return apply;
          return null;
        },
        querySelectorAll() {
          return [];
        },
      });
    return nodes.get(key);
  }
  const engine = new URL(booking.engineUrl);
  const dest = origin ? {
    hostname: engine.hostname, pathname: "/", search: "", hash: "", dataset: {},
    closest: () => null, removeAttribute() {}, addEventListener() {},
  } : engine;
  const document = {
    currentScript: origin ? { dataset: { bookingJs: "/assets/stay/booking.js" } } : undefined,
    documentElement: { lang },
    links: [dest],
    body: { classList: { add() {}, toggle() {} } },
    querySelector: find,
    querySelectorAll: () => [],
    addEventListener(name, f) {
      events[name] = f;
    },
  };
  const labels = forLanguage(lang);
  for (const [key, value] of Object.entries(labels)) assert(value, lang + " " + key);
  const context = {
    document,
    location: new URL(origin || "http://127.0.0.1:8000/"),
    URL,
    URLSearchParams,
    window: { PelitLabels: labels, scrollY: 0 },
    sessionStorage: { getItem: () => JSON.stringify(saved), setItem: (_, value) => { stored = JSON.parse(value); } },
    matchMedia: () => ({ matches: true }),
    addEventListener() {},
    innerWidth: 375,
    innerHeight: 800,
  };
  script.runInNewContext(context);
  const click = (dataset) => events.click({ target: { closest: () => ({ dataset, closest: () => true }) } });
  function birthday(i, value) {
    const label = {};
    pickerEvents.input({ target: {
      value, dataset: { childBirth: String(i) }, matches: s => s === "[data-child-birth]",
      setAttribute() {}, closest: () => ({ querySelector: () => label }),
    } });
    return { age: label.textContent, disabled: apply.disabled };
  }
  return { find, dest, click, birthday, stored: () => stored };
}
const now = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).formatToParts(new Date());
const date = Object.fromEntries(now.map((p) => [p.type, +p.value]));
const start = Date.UTC(date.year, date.month - 1, date.day + 1) / 86400000;
const stay = { start, end: start + 2, adult: 2, child: 2, ages: [4, 8] };
const iso = (day) => new Date(day * 86400000).toISOString().slice(0, 10);
for (const lang of Object.keys(navigationLanguages)) {
  assert(fs.existsSync(path.join(ROOT, navigationLanguages[lang].home, "booking/index.html")));
  assert(fs.existsSync(path.join(ROOT, navigationLanguages[lang].home, "booking/payment/index.html")));
  assert(fs.existsSync(path.join(ROOT, navigationLanguages[lang].home, "booking/payment/non-refundable/index.html")));
  const publicSite = fixture(lang, stay, "https://pelitparkhotel.com/");
  assert.equal(publicSite.dest.href, navigationLanguages[lang].home + "booking/");
  assert.equal(publicSite.dest.dataset.picker, "booking");
  publicSite.click({ do: "guests" });
  const picker = publicSite.find("#picker").innerHTML;
  assert(picker.includes('data-child-birth="1"') && !picker.includes("data-age="), lang);
  assert(!picker.includes("undefined") && !picker.includes("{n}"), lang);
  const { dest, find, click } = fixture(lang, stay);
  assert.equal(dest.origin, new URL(booking.engineUrl).origin);
  assert.deepEqual(Object.fromEntries(dest.searchParams), {
    currency: "TRY",
    language: lang === "tr" ? "tr" : "en",
    Checkin: iso(start),
    Checkout: iso(start + 2),
    Adult: "2",
    ChildAges: "4+8",
    child: "2",
  });
  click({ do: "in" });
  assert(find("#picker").innerHTML.includes("data-day"));
  click({ do: "guests" });
  assert(find("#picker").innerHTML.includes('data-age="1"'));
  assert(!fixture(lang, { ...stay, ages: [4] }).dest.searchParams.has("ChildAges"));
  if (["tr", "ar", "en"].includes(lang)) {
    const ai = fixture(lang, null);
    for (const name of ["s1", "s2", "s3", "s4"]) {
      ai.click({ suggest: name });
      const html = ai.find("#panel").innerHTML;
      assert(!html.includes("undefined") && !html.includes('<p class="text"></p>'), lang + " " + name);
      if (name !== "s4") assert(html.includes('data-do="accept"'), lang + " " + name);
    }
  }
}
// The child has a birthday two days from now. Check both sides of the
// birthday and verify that the browser stores only search criteria.
{
  const ui = fixture("ar", { ...stay, child: 0, ages: [] }, "https://pelitparkhotel.com/");
  ui.click({ do: "guests" });
  ui.click({ count: "child", k: "1" });
  const born = iso(start + 1 - 1461);
  assert(ui.birthday(0, iso(start)).disabled);
  assert(ui.birthday(0, iso(start - 5200)).disabled);
  assert.deepEqual(ui.birthday(0, born), { age: 3, disabled: false });
  ui.click({ do: "apply" });
  assert.deepEqual(ui.stored(), { start, end: start + 2, adult: 2, child: 1, ages: [3] });
  ui.click({ do: "in" });
  ui.click({ day: String(start + 1) });
  ui.click({ do: "apply" });
  assert.deepEqual(ui.stored(), { start: start + 1, end: start + 2, adult: 2, child: 1, ages: [4] });
  ui.click({ do: "guests" });
  ui.click({ count: "child", k: "-1" });
  ui.click({ count: "child", k: "1" });
  assert(!ui.find("#picker").innerHTML.includes(born));
}
console.log(
  "Validated shared navigation on " +
    pages +
    " pages, eight localized search forms, dates, child ages, room suggestions and galleries.",
);

// Keep search landing pages aligned with the hotel's own facts and the selected stay.
const { groups, guideGroups } = require("../tools/lib/site-languages");
const render = (route) => cheerio.load(read(route + "index.html"));
for (const lang of Object.keys(navigationLanguages)) {
  const $ = render(navigationLanguages[lang].home);
  assert.equal($(".pp-benefits span").length, 2, lang);
  assert.equal($('meta[name="googlebot"][content="max-image-preview:large"]').length, 1, lang);
  assert.equal($("#pp-hero .reserve[data-nosnippet]").length, 1, lang);
}
for (const lang of ["tr", "ar", "en"]) {
  const $ = render(navigationLanguages[lang].home);
  const statement = $(".pp-guest-voice blockquote").text().slice(1, -1);
  const source = render(groups.reviews[lang]);
  const guest = $(".pp-guest-voice figcaption bdi").first().text();
  const excerpt = source("#booking-reviews article[data-review-author='" + guest + "']").text();
  assert(
    statement.length > 12 && excerpt.includes(statement),
    lang + " review must match an attributed excerpt",
  );
  assert.equal($(".pp-guest-voice a").attr("href"), groups.reviews[lang] + "#booking-reviews");
  assert.equal($(".pp-budget a").attr("href"), guideGroups["guide:hotel-prices"][lang]);
  assert.equal($("meta[property='og:image']").attr("content"), "https://pelitparkhotel.com/assets/room-1.webp");
  assert.equal($(".pp-context h1").length, 1, lang);
  for (const [route, surface] of [
    [guideGroups["guide:hotel-prices"][lang], "price_guide"],
    [guideGroups["guide:airport-arrival"][lang], "arrival_guide"],
    [groups.airport[lang], "airport_page"],
  ]) {
    const page = render(route),
      box = page(".pp-ratebox");
    assert.equal(box.length, 1, route + " one price control");
    assert.equal(box.find("button[data-do=in] [data-rate-dates]").length, 1, route);
    assert.equal(box.find("button[data-do=guests] [data-rate-people]").length, 1, route);
    const button = box.find("a[data-stay-search][data-booking-event=booking_click]");
    assert.equal(button.attr("data-surface"), surface, route);
    assert.equal(button.attr("href"), booking.engineUrl, route);
  }
}
// A rate check has its own source label and never counts as a confirmed stay.
{
  const calls = [];
  let listener;
  vm.runInNewContext(read("assets/js/booking-events.js"), {
    URL,
    location: { hostname: "pelitparkhotel.com" },
    document: {
      readyState: "complete",
      documentElement: { lang: "tr" },
      createElement: () => ({}), head: {append: () => {}},
      addEventListener: (type, fn) => {
        if (type === "click") listener = fn;
      },
    },
    window: {
      location: { pathname: "/", href: "https://pelitparkhotel.com/" },
      PPPrivacy: {read: () => ({ads:true, analytics:false})},
      addEventListener: () => {},
      gtag: (...args) => calls.push(args),
    },
  });
  calls.length = 0; // Only count clicks after the consented tag's initialization.
  for (const value of ["arrival_guide", "airport_page", "price_guide", "arbitrary"]) {
    const a = {
      href: booking.engineUrl + "?Adult=3&Checkin=2030-01-01",
      getAttribute: (key) => (key === "data-surface" ? value : null),
    };
    listener({ isTrusted:true, target: { closest: () => a } });
    const [kind, name, params] = calls.at(-1);
    assert.equal(kind, "event");
    assert.equal(name, "booking_click");
    assert.equal(params.click_surface, value === "arbitrary" ? "page" : value);
    assert.equal(params.booking_confirmed, false);
    assert(!JSON.stringify(params).includes("2030-01-01"));
  }
  assert.equal(calls.length, 4);
}
console.log("Checked nine inline rate pickers, three attributed guest excerpts and outbound click sources.");
