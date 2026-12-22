const fs = require("node:fs");
const path = require("node:path");
const { ROOT, languages } = require("./lib/site-languages");
const copy = require("../data/home-booking.json");
const e = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Run after locale generation: each homepage receives its own copy, including
// manually maintained EN/AR/KA pages. Preserve the hero slogan and About text.
for (const lang of Object.keys(languages)) {
  const d = copy[lang];
  if (!d) throw new Error(`Missing home booking copy: ${lang}`);
  const file = path.join(ROOT, languages[lang].home, "index.html");
  let html = fs.readFileSync(file, "utf8");
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${e(d.title)}</title>`);
  for (const [attribute, name, value] of [
    ["name", "description", d.description],
    ["property", "og:title", d.title],
    ["property", "og:description", d.description],
    ["name", "twitter:title", d.title],
    ["name", "twitter:description", d.description],
  ]) {
    const tag = `<meta ${attribute}="${name}" content="${e(value)}" />`;
    const pattern = new RegExp(`<meta\\b[^>]*${attribute}=["']${name}["'][^>]*>`, "i");
    html = pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `${tag}\n</head>`);
  }
  html = html.replace(/(<h1\b[^>]*>)[\s\S]*?<\/h1>/i, `$1${e(d.h1)}</h1>`);
  // Keep the Hotel summary aligned with the visible arrival and room details.
  if (["tr", "en", "ar"].includes(lang)) {
    html = html.replace(
      /(<script[^>]+type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/gi,
      (block, open, text, close) => {
        const json = JSON.parse(text);
        const hotel = (json["@graph"] || [json]).find((node) => node["@type"] === "Hotel");
        if (!hotel) return block;
        hotel.description = d.description;
        hotel.image = "https://pelitparkhotel.com/assets/room-1.webp";
        const features = hotel.amenityFeature || [];
        if (!features.some((f) => f.name === "24-hour front desk")) {
          features.push({ "@type": "LocationFeatureSpecification", name: "24-hour front desk", value: true });
        }
        hotel.amenityFeature = features;
        return open + "\n" + JSON.stringify(json, null, 2) + "\n    " + close;
      },
    );
  }
  // The shared room selector owns all home room details and rate links.
  // Keep a stable insertion point for the directions panel.
  const section = "<!-- HOME_BOOKING_START --><!-- HOME_BOOKING_END -->";
  if (html.includes("<!-- HOME_BOOKING_START -->")) {
    html = html.replace(/<!-- HOME_BOOKING_START -->[\s\S]*?<!-- HOME_BOOKING_END -->/, section);
  } else {
    const anchor = /<section\b[^>]*\bid="(?:about|why-us)"[^>]*>[\s\S]*?<\/section>/;
    if (!anchor.test(html)) throw new Error(`Missing home content anchor: ${lang}`);
    html = html.replace(anchor, (match) => match + "\n" + section);
  }
  fs.writeFileSync(file, html);
}
console.log("Updated search copy in seven languages and reserved the arrival panel position.");
