const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {ROOT, languages, groups} = require('./lib/site-languages');
const facts = require('../data/hotel-facts.json');
const copy = require('../data/room-details.json');
const e = value => String(value).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const values = {
  regularBase: facts.rooms.regularOccupancy.baseGuests,
  regularMax: facts.rooms.regularOccupancy.withExtraBedGuests,
  suiteBase: facts.rooms.familySuite.baseGuests,
  suiteMax: facts.rooms.familySuite.withExtraBedGuests,
  suiteFloor: facts.rooms.familySuite.floor,
  liftFloor: facts.rooms.familySuite.liftTopFloor,
};
const localize = text => text.replace(/\{(\w+)\}/g, (_, key) => {
  if (!(key in values)) throw new Error('Missing stay option fact: '+key);
  return values[key];
});
const ids = ['room-deluxe','room-twin','room-standard','family-suite'];
const css = 'assets/css/stay-options.css';
const version = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,css))).digest('hex').slice(0,12);
// Reuse the reviewed room facts and translations. No extra landing-page URLs,
// invented rates, room photographs, or language-dependent availability claims.
for (const lang of Object.keys(languages)) {
  const d = copy[lang];
  const beds = [d.doubleBed,d.twinBeds,d.doubleBed,d.suiteBeds];
  const views = [d.seaView,d.unspecifiedView,d.unspecifiedView,d.suiteView];
  const block = `<!-- STAY_OPTIONS_START --><section class="section__container stay-options" aria-labelledby="stay-options-title"><h2 class="section__header" id="stay-options-title">${e(d.comparisonTitle)}</h2><div class="stay-options__grid">${ids.map((id,i) => `<article class="stay-options__card"><h3><a href="${groups.rooms[lang]}#${id}">${e(d.roomNames[i])}</a></h3><p>${e(beds[i])}</p><p><strong>${e(d.columns[2])}:</strong> ${e(localize(i===3?d.suiteCapacity:d.regularCapacity))}</p><p>${e(views[i])}</p></article>`).join('')}</div><p class="stay-options__note"><strong>${e(d.suiteAccessTitle)} · ${e(d.roomNames[3])}:</strong> ${e(localize(d.suiteAccess))}</p></section><!-- STAY_OPTIONS_END -->`;
  for (const key of ['home','airport','forum']) {
    const file = path.join(ROOT,groups[key][lang],'index.html');
    let html = fs.readFileSync(file,'utf8')
      .replace(/<!-- STAY_OPTIONS_START -->[\s\S]*?<!-- STAY_OPTIONS_END -->\s*/g,'')
      .replace(/<link data-stay-options-css[^>]*>/g,'');
    const anchor = key==='home'?'<!-- HOME_BOOKING_END -->':'<!-- PAGE_GUIDES_START -->';
    if (!html.includes(anchor)) throw new Error('Missing stay-options anchor: '+file);
    html = key==='home'?html.replace(anchor,anchor+block):html.replace(anchor,block+anchor);
    html = html.replace('</head>',`<link data-stay-options-css rel="stylesheet" href="/${css}?v=${version}" /></head>`);
    html = html.split('\n').map(line => /STAY_OPTIONS_|data-stay-options-css/.test(line)?line.replace(/\r$/, ''):line).join('\n');
    fs.writeFileSync(file,html);
  }
}
console.log('Added localized room-choice links and guest capacities to 21 existing pages.');
