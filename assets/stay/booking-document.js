// The page and the downloadable copy use the same confirmed terms. Only
// the lead name is needed from the form. Keep it out of storage and URLs.
const hotel = {
  name: "Pelit Park Hotel",
  address: "Üniversite Mh. Akif Saruhan Cd. No:77/1, Ortahisar, Trabzon, Türkiye",
  phone: "+90 552 151 00 12", email: "info@pelitparkhotel.com",
  map: "https://maps.app.goo.gl/AkTMb2R6jq4rDqtZ6",
  checkIn: "14:00", checkOut: "12:00",
};

export function bookingDocument(response, guest, { b, t, lang, locale, nights, marriageNote }) {
  const { confirmation: c, status, reference, payment } = response;
  if (status !== "confirmed" || !/^[1-9]\d{0,14}$/.test(reference) || c?.verified !== true ||
      !["economy", "standard", "twin", "deluxe", "family"].includes(c.room) ||
      !Number.isInteger(c.adults) || c.adults < 1 || !Number.isInteger(c.children) || c.children < 0 ||
      typeof c.breakfast !== "boolean" || typeof c.refundable !== "boolean" ||
      payment?.currency !== "TRY" || !Number.isSafeInteger(payment.total) || payment.total <= 0 ||
      payment.now !== 0 || payment.atHotel !== payment.total) return null;
  const length = (Date.parse(c.to) - Date.parse(c.from)) / 86400000;
  if (!Number.isInteger(length) || length < 1 || !Number.isFinite(Date.parse(c.issuedAt))) return null;
  const day = new Intl.DateTimeFormat(locale, {
    day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul", calendar: "gregory",
  });
  const date = value => day.format(new Date(value));
  const amount = kurus => new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(kurus / 100) + " TRY";
  const fee = Number.isFinite(c.penalty) && c.penalty >= 0 && c.penalty <= 100;
  if (c.refundable && (!Number.isInteger(c.days) || c.days < 0 || !fee)) return null;
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });
  const cancellation = c.refundable
    ? b.cancelTerms.replaceAll("{d}", c.days).replace("{p}", c.penalty)
    : b.noRefund + (fee && c.penalty > 0 ? " " + b.fee + " " + percent.format(c.penalty / 100) : "");
  const terms = [b.payOnArrival, cancellation];
  if (c.adults + c.children > 1) terms.push(b.completeAtDesk);
  if (lang === "tr") terms.push(marriageNote);
  terms.push(b.contactDesk);
  return {
    hotel, lang, rtl: lang === "ar" || lang === "fa", title: b.document, status: b.confirmed,
    number: b.number, reference, issued: b.issued + " · " + date(c.issuedAt),
    guestLabel: b.bookedFor, guest: guest.first.trim() + " " + guest.last.trim(),
    localTime: b.localTime,
    dates: [
      { label: t("in"), value: date(c.from), time: hotel.checkIn },
      { label: t("out"), value: date(c.to), time: hotel.checkOut },
    ],
    rows: [
      [b.roomType, "1 × " + (b[c.room] || t(c.room))], [b.board, c.breakfast ? b.meal : b.none],
      [b.stayLength, nights(length)], [t("guests"), t("adults") + " " + c.adults + " · " + t("children") + " " + c.children],
    ],
    totalLabel: b.total, total: amount(payment.total), paidLabel: b.paidOnline, paid: amount(payment.now),
    payment: b.arrivalPay, conditions: b.conditions, terms,
  };
}

const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

export function documentMarkup(d, b, close, check) {
  const { hotel } = d;
  return `<div class="bk-actions">
      <button type="button" data-bk="save"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>${b.saveDocument}</button>
      <button type="button" data-bk="print"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z"/></svg>${b.printDocument}</button>
      <button type="button" data-do="close">${close}</button>
    </div>
    <p class="bk-save-error" role="alert" hidden>${b.saveError}</p>
    <article class="bk-paper" aria-labelledby="bk-doc-title">
      <header>
        <div><span class="bk-confirmed">${check}${d.status}</span>
          <h3 id="bk-doc-title" tabindex="-1">${d.title}</h3>
          <span class="bk-issued-on">${d.issued}</span></div>
        <div class="bk-stamp"><span>${d.number}</span><strong dir="ltr">${escape(d.reference)}</strong></div>
      </header>
      <div class="bk-paper-body">
        <div class="bk-booked-for"><span>${d.guestLabel}</span><strong><bdi>${escape(d.guest)}</bdi></strong></div>
        <div class="bk-doc-dates">
          ${d.dates.map(day => `<div><span>${day.label}</span><strong>${day.value}</strong><bdi dir="ltr">${day.time}</bdi></div>`).join("")}
          <small>${d.localTime}</small>
        </div>
        <dl class="bk-items">${d.rows.map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join("")}</dl>
        <div class="bk-due">
          <div><span>${d.totalLabel} · ${d.payment}</span><strong dir="ltr">${d.total}</strong></div>
          <div><span>${d.paidLabel}</span><bdi dir="ltr">${d.paid}</bdi></div>
        </div>
        <h4>${d.conditions}</h4>
        <ul>${d.terms.map(term => `<li>${escape(term)}</li>`).join("")}</ul>
      </div>
      <footer dir="ltr">
        <strong>${hotel.name}</strong>
        <a href="${hotel.map}" target="_blank" rel="noopener noreferrer">${hotel.address}</a>
        <div><a href="tel:${hotel.phone.replaceAll(" ", "")}">${hotel.phone}</a><a href="mailto:${hotel.email}">${hotel.email}</a></div>
      </footer>
    </article>`;
}
