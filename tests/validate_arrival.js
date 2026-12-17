const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ROOT, BASE, navigationLanguages, languageForPath } = require("../tools/lib/site-languages");
const { identity, arrival, breakfast } = require("../data/hotel-facts.json");
const read = file => fs.readFileSync(path.join(ROOT, file), "utf8");
const pages = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
const homes = new Set();
const metadata = new Set();
function findHotels(node, hotels) {
  if (!node || typeof node !== "object") return;
  if (node["@type"] === "Hotel") hotels.push(node);
  Object.values(node).forEach(n => findHotels(n, hotels));
}
for (const url of pages) {
  const route = new URL(url).pathname;
  const lang = languageForPath(route);
  const home = navigationLanguages[lang].home;
  const html = read(route + "index.html");
  assert.ok(html.includes('rel="canonical" href="' + BASE + route + '"'), route);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, route);
  for (const value of [html.match(/<title>(.*?)<\/title>/i)?.[1], html.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1]]) {
    assert.ok(value && !metadata.has(value), route + " missing or duplicate search text");
    metadata.add(value);
  }
  const parts = [...html.matchAll(/<!-- ARRIVAL_START -->([\s\S]+?)<!-- ARRIVAL_END -->/g)];
  assert.equal(parts.length, 1, route + " one local directions block");
  const block = parts[0][1];
  assert.equal((html.match(/data-arrival-css/g) || []).length, 1, route);
  assert.equal((block.match(/data-booking-event="directions_click"/g) || []).length, 2, route);
  assert.ok(html.includes('href="tel:' + identity.telephone.replace(/\s/g, "") + '"'), route);
  const hotels = [];
  for (const item of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    findHotels(JSON.parse(item[1]), hotels);
  }
  assert.equal(hotels.length, 1, route);
  const hotel = hotels[0];
  assert.equal(hotel["@id"], BASE + "/#hotel");
  assert.deepEqual(hotel.geo, { "@type": "GeoCoordinates", ...identity.geo });
  assert.equal(hotel.checkinTime, arrival.checkIn + ":00");
  assert.equal(hotel.checkoutTime, arrival.checkOut + ":00");
  for (const link of [identity.mapUrl, identity.yandexMapUrl]) {
    assert.ok(block.includes('href="' + link + '"') && hotel.hasMap.includes(link) && hotel.sameAs.includes(link), route);
  }
  if (route === home) {
    homes.add(lang);
    for (const value of ['id="arrival"',arrival.checkIn,arrival.checkOut,breakfast.start,breakfast.end]) {
      assert.ok(block.includes(value), route + " " + value);
    }
    const guides = [...block.matchAll(/href="(\/[^"]+)"/g)].map(m=>m[1]);
    assert.equal(guides.length, lang === "de" ? 0 : 2);
    for (const target of guides) assert.ok(languageForPath(target) === lang && pages.includes(BASE + target), target);
  } else {
    assert.ok(block.includes('href="' + home + '#arrival"'), route + " directions in the same language");
  }
}
assert.equal(homes.size, Object.keys(navigationLanguages).length);
console.log("Validated map links, phone, hotel data, unique search copy and arrival information on " + pages.length + " pages in " + homes.size + " languages.");
