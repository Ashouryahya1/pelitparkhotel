"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { ROOT, navigationLanguages } = require("./lib/site-languages");
const { paymentCopy } = require("./lib/payment-copy");
const { paymentOptions } = require("./lib/payment-options");

// Fixed demonstration only. This page never receives any data from a visitor.
const example = { offer: { total: 8000 }, nightlyNet: [2450.50, 2720.25, 2829.25] };
const locales = { tr: "tr-TR", en: "en-GB", ar: "ar-EG", ru: "ru-RU", az: "az-AZ", ka: "ka-GE", fa: "fa-IR", de: "de-DE" };

function renderPreview(lang, css, refundable) {
  const plans = paymentOptions({ ...example, offer: { ...example.offer, refundable } }, 3, "TRY");
  const t = paymentCopy(lang);
  const rateName = refundable ? t.flexible : t.strict;
  const dir = ["ar", "fa"].includes(lang) ? "rtl" : "ltr";
  const number = new Intl.NumberFormat(locales[lang], { numberingSystem: "latn", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = minor => `<bdi dir="ltr">${number.format(minor / 100)} <small>₺</small></bdi>`;
  const options = plans.map(({ plan, now }, i) => `
        <input type="radio" name="example-plan" id="${plan}" value="${plan}" autocomplete="off"${i === 0 ? " checked" : ""}>
        <label for="${plan}">
          <span class="dot" aria-hidden="true"></span>
          <span class="name">${t[plan]}</span>${money(now)}
          <span class="hint">${t[plan + "_detail"]}</span>
        </label>`).join("");
  const amounts = plans.map(({ plan, total, now, atHotel }) => `
          <div class="split" data-plan="${plan}">
            <div><span>${t.upfront}</span>${money(now)}</div>
            <div><span>${t.remaining}</span>${money(atHotel)}</div>
            <meter aria-hidden="true" min="0" max="${total}" value="${now}"></meter>
          </div>`).join("");
  const rows = example.nightlyNet.map((value, i) => `<div><dt>${t.night.replace("{n}", i + 1)}</dt><dd>${money(Math.round(value * 100))}</dd></div>`).join("");
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow,noarchive">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; script-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'">
  <title>${rateName} · ${t.preview} | Pelit Park Hotel</title>
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
  <link rel="stylesheet" href="${css}">
</head>
<body data-payment-preview>
  <header><div class="wrap">
    <img src="/assets/logo.png" alt="Pelit Park Hotel" width="98" height="60">
    <span class="badge"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>${t.preview}</span>
  </div></header>
  <main class="wrap">
    <h1>${t.title}</h1>
    <p class="intro">${t.note}</p>
    <div class="layout">
      <section>
        <fieldset>
          <legend>${rateName}</legend>${options}
          <div class="results" aria-live="polite" aria-atomic="true">${amounts}
          </div>
        </fieldset>
        <p class="safe"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0110 0v3m-5 5v2"/></svg>${t.safety}</p>
      </section>
      <aside>
        <img class="room" src="/assets/room-1.webp" alt="" width="420" height="144">
        <div class="receipt">
          <h2>${t.stay}</h2>
          <dl>${rows}
            <div class="total"><dt>${t.total}</dt><dd>${money(plans[0].total)}</dd></div>
          </dl>
          <p>${refundable ? t.rule : t.strictRule}</p>
        </div>
      </aside>
    </div>
    <footer><span dir="ltr">Pelit Park Hotel · Trabzon</span><span>${t.back}</span></footer>
  </main>
</body>
</html>
`;
}

function buildPaymentPreviews(css) {
  for (const [lang, {home}] of Object.entries(navigationLanguages)) {
    for (const refundable of [true, false]) {
      const dir = path.join(ROOT, home, "booking", "payment", refundable ? "" : "non-refundable");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "index.html"), renderPreview(lang, css, refundable));
    }
  }
}
module.exports = { buildPaymentPreviews, renderPreview };
