// Render local directions in the HTML. Keep every task available without JavaScript.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const {ROOT, BASE, guideGroups, navigationLanguages, languageForPath} = require("./lib/site-languages");
const {identity, arrival, breakfast} = require("../data/hotel-facts.json");
const messages = require("../data/local-arrival.json");
const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const style = "assets/css/arrival.css";
const version = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT,style))).digest("hex").slice(0,12);
const styleTag = '<link data-arrival-css rel="stylesheet" href="/'+style+'?v='+version+'" />';
function mapLink(url, label, icon) {
  const arrow = icon ? '<span aria-hidden="true">↗</span>' : '';
  return '<a dir="ltr" href="'+esc(url)+'" data-booking-event="directions_click" target="_blank" rel="noopener noreferrer">'+arrow+label+'</a>';
}
function maps(icons) {
  return mapLink(identity.mapUrl, "Google Maps", icons) + mapLink(identity.yandexMapUrl, "Yandex Maps", icons);
}
function panel(m, lang) {
  const guides = [["airport-arrival",m.airportGuide],["work-and-visits",m.visitGuide]]
    .filter(([key,label]) => label && guideGroups["guide:"+key]?.[lang])
    .map(([key,label]) => '<a href="'+guideGroups["guide:"+key][lang]+'">'+esc(label)+'</a>').join("");
  const localLinks = guides ? '<div class="arrival__guides">'+guides+'</div>' : "";
  const times = [[m.in,arrival.checkIn],[m.out,arrival.checkOut],[m.desk,arrival.receptionHours + "/7"],[m.meal,breakfast.start + "–" + breakfast.end]];
  const pairs = times.map(([key,value])=>'<div><dt>'+esc(key)+'</dt><dd dir="ltr">'+esc(value)+'</dd></div>').join("");
  return '<section class="arrival" id="arrival" aria-labelledby="arrival-heading"><div class="arrival__wrap"><div>'+
    '<h2 id="arrival-heading">'+esc(m.title)+'</h2><p>'+esc(m.street)+'</p><p>'+esc(m.bus)+'</p>'+
    '<div class="arrival__links">'+maps(true)+'</div>'+localLinks+'</div>'+
    '<div><dl>'+pairs+'</dl><p class="arrival__note">'+esc(m.tip)+'</p></div></div></section>';
}
function update(file) {
  const original = fs.readFileSync(file,"utf8");
  const canonical = original.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
  if (!canonical?.startsWith(BASE + "/") || /<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(original)) return;
  const route = new URL(canonical).pathname, lang = languageForPath(route);
  const home = navigationLanguages[lang].home, m = messages[lang];
  let html = original.replace(/<!-- ARRIVAL_START -->[\s\S]*?<!-- ARRIVAL_END -->/g, "")
    .replace(/<link data-arrival-css [^>]*>/g,"")
    .replace(/<link data-home-hero [^>]*>/g,"")
    .replace(/(<li\b[^>]*class="footer__phone"[^>]*>)\s*\+90 552 151 00 12\s*(<\/li>)/g,
      '$1<a href="tel:'+identity.telephone.replace(/ /g,"")+'" dir="ltr">'+identity.telephone+'</a>$2');
  html = html.replace(/(<img\b[^>]*\bsrc="\/?assets\/logo\.png"[^>]*\balt=)""/gi,'$1"Pelit Park Hotel"');
  const isHome = home === route;
  const links = '<div class="arrival-strip"><a href="'+home+'#arrival">'+esc(m.title)+'</a>'+maps(false)+'</div>';
  const block = "<!-- ARRIVAL_START -->" + (isHome ? panel(m,lang) : links) + "<!-- ARRIVAL_END -->";
  const anchor = isHome ? (lang === "de" ? /<section\b[^>]*id="lage"[^>]*>[\s\S]*?<\/section>/ : /<!-- HOME_BOOKING_END -->/) : /<footer\b/;
  if (!anchor.test(html)) throw Error("Missing directions insertion point in " + route);
  html = html.replace(anchor, s => isHome ? s + block : block + s);
  if (isHome) html = html.replace(/<meta\s+charset=[^>]+>/i, tag => tag + '<link data-home-hero rel="preload" href="/assets/room-1.webp" as="image" type="image/webp" fetchpriority="high" />');
  html = html.replace("</head>",styleTag+"</head>");
  if (html !== original) fs.writeFileSync(file,html);
}
function walk(folder) {
  for(const item of fs.readdirSync(folder,{withFileTypes:true})) {
    if ([".git","node_modules",".codex-tmp","sales","outputs"].includes(item.name)) continue;
    if(item.isDirectory())walk(path.join(folder,item.name));
    else if(item.name==="index.html")update(path.join(folder,item.name));
  }
}
walk(ROOT);
