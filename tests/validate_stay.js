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
function fixture(lang, saved) {
  const nodes = new Map(),
    events = {};
  function find(key) {
    if (!key.startsWith("#") && !key.startsWith(".userline")) return null;
    if (!nodes.has(key))
      nodes.set(key, {
        style: { setProperty() {} },
        classList: { toggle() {} },
        clientHeight: 800,
        addEventListener() {},
        setAttribute() {},
        showModal() {
          this.open = true;
        },
        close() {
          this.open = false;
        },
        querySelector() {
          return null;
        },
        querySelectorAll() {
          return [];
        },
      });
    return nodes.get(key);
  }
  const dest = new URL(booking.engineUrl);
  const document = {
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
    URL,
    URLSearchParams,
    window: { PelitLabels: labels, scrollY: 0 },
    sessionStorage: { getItem: () => JSON.stringify(saved), setItem() {} },
    matchMedia: () => ({ matches: true }),
    addEventListener() {},
    innerWidth: 375,
    innerHeight: 800,
  };
  script.runInNewContext(context);
  const click = (dataset) => events.click({ target: { closest: () => ({ dataset, closest: () => true }) } });
  return { find, dest, click };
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
console.log(
  "Validated shared navigation on " +
    pages +
    " pages, eight localized search forms, dates, child ages, room suggestions and galleries.",
);
