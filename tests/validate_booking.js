"use strict";
// All upstream calls are fakes. No credentials or live reservations involved.
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { validStay, hotelDay, offerFor, createProvider, rejectionInfo, matchesReservation } = require("../supabase/functions/_shared/elektra-booking.mjs");
const { validGuest, bookingService } = require("../supabase/functions/_shared/booking-service.mjs");
const { splitPayment, hostedGateway, paths } = require("../tools/lib/payment-gateway");
const { paymentOptions, reviewPlan } = require("../tools/lib/payment-options");
{
  const quote = { offer: { total: 8000, refundable: true }, nightlyNet: [2450.50, 2720.25, 2829.25] };
  const first = { plan: "first_night", currency: "TRY", total: 800000, now: 245050, atHotel: 554950 };
  const full = { plan: "full", currency: "TRY", total: 800000, now: 800000, atHotel: 0 };
  assert.deepEqual(paymentOptions(quote, 3, "TRY"), [first, full]);
  const strict = { ...quote, offer: { ...quote.offer, refundable: false } };
  assert.deepEqual(paymentOptions(strict, 3, "TRY"), [full]);
  assert.deepEqual(reviewPlan(strict, strict, 3, "TRY", "full"), full);
  assert.throws(() => reviewPlan(strict, strict, 3, "TRY", "first_night"), /Unavailable/);
  assert.throws(() => reviewPlan(quote, strict, 3, "TRY", "full"), /Rate changed/);
  assert.equal(splitPayment(strict, "arrival").now, 0);
  for (const refundable of [false, null, undefined, "true", 1]) {
    const unverified = { ...quote, offer: { ...quote.offer, refundable } };
    assert.deepEqual(paymentOptions(unverified, 3, "TRY"), [full]);
    assert.throws(() => splitPayment(unverified, "first_night"), /flexible rate/);
  }
  assert.deepEqual(paymentOptions({ offer: quote.offer, nightlyNet: [8000] }, 1, "TRY"), [full]);
  for (const nightlyNet of [null, [], [2450, 5550], [4000, , 4000], [2800, 3000, 3000],
    [1000, 7000, 0], [2450.501, 2720.249, 2829.25], [NaN, 3000, 5000], [-1, 7501, 500]]) {
    const unpriced = { ...quote, nightlyNet };
    assert.deepEqual(paymentOptions(unpriced, 3, "TRY"), [full]);
    assert.throws(() => reviewPlan(quote, unpriced, 3, "TRY", "first_night"));
  }
  for (const bad of [0, -1, 0.005, "1", NaN, Infinity]) {
    assert.throws(() => paymentOptions({ offer: { total: bad } }, 3, "TRY"));
  }
  assert.throws(() => paymentOptions(quote, 3, "EUR"));
  assert.throws(() => paymentOptions(quote, 0, "TRY"));
  assert.throws(() => reviewPlan(quote, quote, 3, "TRY", "arrival"));
  assert.throws(() => reviewPlan(quote, quote, 3, "TRY", { plan: "full", amount: 1 }));
  assert.throws(() => reviewPlan(quote, { offer: { total: 8200, refundable: true } }, 3, "TRY", "full"), /Price changed/);
  assert.throws(() => reviewPlan(quote, { ...quote, nightlyNet: [2500, 2500, 3000] }, 3, "TRY", "first_night"), /Price changed/);
  assert.deepEqual(reviewPlan(quote, quote, 3, "TRY", "first_night"), first);
  assert.deepEqual(reviewPlan(quote, quote, 3, "TRY", "full"), full);
}
const { normalizeProfile, profileRoutes } = require("../tools/lib/booking-profiles");
const { createServer } = require("../tools/booking-server");
const { codes, forLanguage } = require("../assets/stay/labels");
const { bookingLabels, marriageNote } = require("../assets/stay/booking-labels.js");
const { bookingDocument, documentMarkup } = require("../assets/stay/booking-document.js");
const date = (d) => new Date(hotelDay() + 86400000 * d).toISOString().slice(0, 10);
const stay = { from: date(12), to: date(14), adults: 2, ages: [3], lang: "tr" };
const profile = { first: "Test", last: "Guest", birthday: "1993-05-01", phone: "+1 202 555 0100" };
const guest = { ...profile, title: "mr" };
const companion = { title: "ms", first: "Second", last: "Adult" };
const child = age => ({ first: "Young", last: "Visitor", birthday: date(12 - Math.ceil((age + 0.5) * 365.25)) });
const party = { ...guest, childBirthdays: [child(3).birthday] };
const row = {
  "hotel-id": 30560, "room-type-id": 450806, "board-type": "RO", "board-type-id": 14,
  "rate-type-id": 2, "rate-code-id": 99, "price-agency-id": 123, "days-count": 2, "room-to-sell": 1,
  "availability-arr": [2, 1], "pax-count": { adult: 2, "younger-child-count": 1 },
  "rate-rules": { "min-los": 2 }, "cancellation-penalty": { "is-refundable": false },
  "discounted-price": 125.3, price: 155, "price-arr": [95, 60], currency: "TRY",
};
const rate = { offer: offerFor(row, stay, 30560), ids: { "rate-code-id": 99 } };

function savedRow(body, id) {
  return {
    "reservation-id": id, "voucher-no": body["voucher-no"], "hotel-id": 30560, "room-type": "D-DBL",
    "board-type": "RO", "rate-type": "Non-Refundable", "reservation-room-count": 1,
    "check-in-date": body["check-in"], "check-out-date": body["check-out"],
    "reservation-total-price": body["total-price"], "reservation-currency": "TRY", "reservation-paid-price": 0,
    "guest-list": body["guest-list"],
  };
}

async function testRates() {
  assert(validStay(stay));
  assert(validGuest(guest));
  assert(validGuest(profile));
  for (const title of ["", null, "na"]) assert(validGuest({ ...guest, title }));
  for (const title of [0, 1, "child", ["ms"]]) assert(!validGuest({ ...guest, title }));
  for (const invalid of [{ from: date(-1) }, { to: stay.from }, { adults: 0 }, { ages: [null] }, { ages: [13] }, { to: date(800) }]) {
    assert(!validStay({ ...stay, ...invalid }));
  }
  for (const invalid of [{ first: " " }, { last: "00" }, { birthday: "2023-02-29" }, { birthday: date(1) }, { phone: "1234" }]) {
    assert(!validGuest({ ...guest, ...invalid }));
  }
  for (const invalid of [{ "availability-arr": [1, 0] }, { "room-to-sell": 0 }, { "hotel-id": 99 }, { "discounted-price": 0 },
    { currency: "EUR" }, { "rate-rules": { "stop-sell": true } }, { "rate-rules": { "min-los": 3 } },
    { "rate-rules": { "stop-sell-closed-to-arrival": true } }, { "pax-count": { adult: 2 } }]) {
    assert.equal(offerFor({ ...row, ...invalid }, stay, 30560), null);
  }
  let logins = 0, writes = 0, posted;
  const sentGroups = [];
  const fake = async (url, opts) => {
    if (url.endsWith("/login")) {
      logins++;
      assert.equal(opts.headers.authorization, "Bearer example");
      return Response.json({ success: true, jwt: "temp-token" });
    }
    assert.equal(opts.headers.authorization, "Bearer temp-token");
    if (url.includes("/price/")) {
      assert.equal(new URL(url).searchParams.get("childage"), "3");
      return Response.json([row, { ...row, "cancellation-penalty": {
        "is-refundable": true, "period-in-days": 13, "penalty-percentage": 100,
      } }]);
    }
    if (url.includes("/reservation-list?")) return Response.json([savedRow(posted, 740)]);
    assert(url.endsWith("/createReservation"));
    writes++;
    const payload = posted = JSON.parse(opts.body);
    assert.equal(payload["payment-type"], 2);
    assert.equal(payload["total-price"], 125.3);
    assert.equal(payload["contact-phone"], "+12025550100");
    assert.equal(payload["guest-list"][0].phone, payload["contact-phone"]);
    assert.equal(payload["contact-first-name"], guest.first);
    assert.equal(payload["contact-last-name"], guest.last);
    assert.equal(payload["adult-count"], 2);
    assert.equal(payload["guest-list"].length, 3);
    assert.deepEqual(payload["guest-list"][1], { "title-id": 0, name: "Misafir", surname: "2" });
    assert.deepEqual(payload["guest-list"][2], { "title-id": 2, name: "Misafir", surname: "3", birthday: child(3).birthday });
    assert.match(payload["res-notes"], /Child ages: 3\. Additional guest details are provisional\. Update at check-in\./);
    sentGroups.push(payload["adult-count"]);
    assert.equal(payload["younger-child-count"], 1);
    assert(!("nationality" in payload || "contact-email" in payload));
    return Response.json({ success: true, "reservation-id": 740 });
  };
  const provider = createProvider({ hotel: "30560", mode: "key", secret: "example" }, fake);
  const preview = bookingService(provider);
  const test = await preview.search(stay);
  assert.equal(test.offers.length, 1);
  assert.equal(test.offers[0].room, "deluxe");
  assert(!/temp-token|example|price-agency-id/.test(JSON.stringify(test)));
  const previewResult = await preview.confirm({ ticket: test.ticket, index: 0, live: false });
  assert.equal(previewResult.status, "preview");
  assert(!previewResult.confirmation);
  assert.equal(writes, 0);
  const live = bookingService(provider, true);
  const { ticket } = await live.search(stay);
  const input = { ticket, index: 0, total: 0.01, live: true, guest: party };
  assert.equal((await live.confirm({ ...input, index: -1 })).status, "invalid");
  assert.equal((await live.confirm({ ...input, guest: {} })).status, "invalid");
  assert.equal((await live.confirm({ ...input, guest: profile })).status, "invalid");
  for (const companions of [[], [companion], [companion, child(5)], [null, child(3)]]) {
    assert.equal((await live.confirm({ ...input, guest: { ...guest, companions } })).status, "invalid");
  }
  for (const childBirthdays of [[], [null], ["2024-02-31"], [date(1)], [child(4).birthday], [child(3).birthday, child(3).birthday]]) {
    assert.equal((await live.confirm({ ...input, guest: { ...guest, childBirthdays } })).status, "invalid");
  }
  assert(!validGuest({ ...party, companions: [companion, child(3)] }, stay));
  assert.equal(writes, 0);
  const [a, b] = await Promise.all([live.confirm(input), live.confirm(input)]);
  assert.equal(a.reference, "740");
  assert.deepEqual(a, b);
  assert.equal(a.confirmation.children, 1);
  assert.equal(a.confirmation.from, stay.from);
  assert.equal(a.confirmation.to, stay.to);
  assert.equal(a.confirmation.room, "deluxe");
  assert.equal(a.confirmation.breakfast, false);
  assert.equal(a.confirmation.refundable, false);
  assert(Number.isFinite(Date.parse(a.confirmation.issuedAt)));
  for (const value of [...Object.values(profile), "+12025550100", ...party.childBirthdays]) assert(!JSON.stringify(a).includes(value));
  assert.equal(a.payment.now, 0);
  assert.equal(logins, 1);
  assert.equal(writes, 1);
  let searches = 0;
  const changed = bookingService({
    rates: async () => [searches++ ? { ...rate, offer: { ...rate.offer, total: 999 } } : rate],
    reserve: async () => { writes++; },
  }, true);
  const priceCheck = await changed.confirm({ ...input, ticket: (await changed.search(stay)).ticket });
  assert.equal(priceCheck.status, "changed");
  assert(!priceCheck.confirmation);
  assert.equal(priceCheck.replacement.offers[0].total, 999);
  assert.equal(writes, 1);
  const offline = bookingService({ rates: async () => [rate], reserve: async () => { writes++; throw Error(); } }, true);
  const saved = await offline.search(stay);
  for (let n = 0; n < 2; n++) assert.equal((await offline.confirm({ ...input, ticket: saved.ticket })).status, "unknown");
  assert.equal(writes, 2);
  const second = await live.search(stay);
  const ms = await live.confirm({ ...input, ticket: second.ticket, guest: { ...party, title: "ms" } });
  assert.equal(ms.status, "confirmed");
  assert.deepEqual(sentGroups, [2, 2]);
}

async function testGuestListCompleteness() {
  const payloads = [];
  const provider = createProvider({ hotel: "30560", mode: "key", secret: "example" }, async (url, opts) => {
    if (url.endsWith("/login")) return Response.json({ success: true, jwt: "temp" });
    if (url.includes("/reservation-list?")) return Response.json([savedRow(payloads.at(-1), 555)]);
    assert(url.endsWith("/createReservation"));
    const body = JSON.parse(opts.body);
    payloads.push(body);
    const totalGuests = body["adult-count"] + body["elder-child-count"] + body["younger-child-count"] + body["baby-count"];
    if (!Array.isArray(body["guest-list"]) || body["guest-list"].length !== totalGuests) {
      return Response.json({ success: false, message: "guest-list's (adults and children) count doesn't match" }, { status: 400 });
    }
    return Response.json({ success: true, "reservation-id": 555 });
  });
  for (const [adults, ages, title, pax] of [
    [1, [], "mr"], [1, [], "ms"], [2, [], "mr"], [3, [], "ms"], [4, [], "mr"],
    [1, [6], "ms", { "younger-child-count": 1 }],
    [2, [1, 10], "mr", { "baby-count": 1, "elder-child-count": 1 }],
    [1, [10, 1], "mr", { "baby-count": 1, "elder-child-count": 1 }],
  ]) {
    const contact = { ...guest, title };
    if (ages.length) contact.childBirthdays = ages.map(n => child(n).birthday);
    const result = await provider.reserve({ ...stay, adults, ages }, { ...rate, pax }, contact, "TEST");
    assert.equal(result.status, "confirmed");
    const body = payloads.at(-1);
    assert.equal(body["adult-count"], adults);
    assert.equal(body["contact-first-name"], guest.first);
    assert.equal(body["contact-last-name"], guest.last);
    assert.equal(body["contact-phone"], "+12025550100");
    assert.equal(body["payment-type"], 2);
    assert(!("nationality" in body || "contact-email" in body));
    for (const key of ["younger-child-count", "elder-child-count", "baby-count"]) {
      assert.equal(body[key], pax?.[key] ?? 0);
    }
    const guests = body["guest-list"];
    assert.equal(guests.length, adults + ages.length);
    assert.deepEqual(guests[0], { "title-id": title === "mr" ? 0 : 1, name: guest.first, surname: guest.last,
      birthday: guest.birthday, phone: body["contact-phone"] });
    assert.equal(body["res-notes"], "Pay at hotel" + (ages.length ? ". Child ages: " + ages.join(", ") : "") +
      (guests.length > 1 ? ". Additional guest details are provisional. Update at check-in." : ""));
    for (let i = 1; i < adults; i++) {
      assert.deepEqual(guests[i], { "title-id": 0, name: "Misafir", surname: String(i + 1) });
    }
    for (const [i, age] of ages.entries()) {
      assert.deepEqual(guests[adults + i], {
        "title-id": age === 1 ? 3 : 2, name: "Misafir", surname: String(adults + i + 1), birthday: child(age).birthday,
      });
    }
  }
  // Cached forms can finish the original flow without losing entered names.
  await provider.reserve(stay, { ...rate, pax: row["pax-count"] },
    { ...guest, companions: [{ ...companion, phone: "+12025550199" }, child(3)] }, "OLD");
  const previous = payloads.at(-1);
  assert.equal(previous["guest-list"][0].phone, "+12025550100");
  assert.deepEqual(previous["guest-list"][1], { "title-id": 1, name: companion.first, surname: companion.last });
  assert.equal(previous["guest-list"][2].name, child(3).first);
  assert.doesNotMatch(previous["res-notes"], /provisional/);

  for (const [phone, expected] of [
    ["0 (555) 000-00-00", "+905550000000"], ["5550000000", "+905550000000"],
    ["905550000000", "+905550000000"], ["0090 (0) 555 000 0000", "+905550000000"],
    ["+٢٠ ١٠٠ ١٢٣ ٤٥٦٧", "+201001234567"], ["۰۰۹۸ ۹۱۲ ۱۲۳ ۴۵۶۷", "+989121234567"],
    ["+995 (555) 00-00-00", "+995555000000"], ["+39 06 12345678", "+390612345678"],
    ["+966 50 123 4567", "+966501234567"], ["0044 7700 900123", "+447700900123"],
  ]) {
    const contact = { ...guest, phone };
    assert(validGuest(contact));
    const result = await provider.reserve({ ...stay, adults: 1, ages: [] }, rate, contact, "PHONE");
    assert.equal(result.status, "confirmed");
    const body = payloads.at(-1);
    assert.equal(body["contact-phone"], expected);
    assert.equal(body["guest-list"][0].phone, expected);
    assert(!body["res-notes"].includes(expected));
    assert(!JSON.stringify(result).includes(expected));
    assert.equal(contact.phone, phone);
  }
  const sentCount = payloads.length;
  for (const phone of [null, 5550000000, "", "+0000000000", "++905550000000", "0090 5", "0555abc1234567",
    "+1234567890123456", "01001234567", "+90 555 123 4567\ncomment"]) {
    assert(!validGuest({ ...guest, phone }));
    const result = await provider.reserve({ ...stay, adults: 1, ages: [] }, rate, { ...guest, phone }, "BAD");
    assert.equal(result.status, "invalid");
  }
  assert.equal(payloads.length, sentCount);
}

async function testLeadOnlyBooking() {
  const sent = [];
  const provider = createProvider({ hotel: "30560", mode: "key", secret: "example" }, async (url, opts) => {
    if (url.endsWith("/login")) return Response.json({ success: true, jwt: "fake" });
    if (url.includes("/price/")) {
      assert.equal(new URL(url).searchParams.get("adult"), "2");
      return Response.json([{ ...row, "pax-count": { adult: 2 } }]);
    }
    if (url.includes("/reservation-list?")) return Response.json([savedRow(sent.at(-1), 4321)]);
    assert(url.endsWith("/createReservation"));
    sent.push(JSON.parse(opts.body));
    return Response.json({ success: true, "reservation-id": 4321 });
  });
  const service = bookingService(provider, true);
  const { ticket } = await service.search({ ...stay, ages: [] });
  const input = { live: true, ticket, guest: { ...guest, title: "ms", phone: "+90 555 000 0000" }, index: 0 };
  assert.equal((await service.confirm({ ...input, guest: { ...input.guest, phone: "+00000000" } })).status, "invalid");
  assert.equal((await service.confirm({ ...input, guest: { ...input.guest, last: "2" } })).status, "invalid");
  const results = await Promise.all([service.confirm(input), service.confirm(input)]);
  assert(results.every(r => r.reference === "4321" && r.payment.now === 0));
  assert.deepEqual(results[0], results[1]);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0]["guest-list"], [
    { "title-id": 1, name: guest.first, surname: guest.last, birthday: guest.birthday, phone: "+905550000000" },
    { "title-id": 0, name: "Misafir", surname: "2" },
  ]);
  assert.equal(sent[0]["adult-count"], 2);
  assert.equal(sent[0]["contact-phone"], "+905550000000");
  assert.equal(sent[0]["payment-type"], 2);
  assert.equal(sent[0]["res-notes"], "Pay at hotel. Additional guest details are provisional. Update at check-in.");
}

async function testPhoneForwarding() {
  const { hotelBookings } = require("../tools/lib/hotel-bookings");
  const { bookingHandler } = require("../supabase/functions/pelit-web-booking/http.mjs");
  const { memoryStore } = require("../supabase/functions/_shared/booking-service.mjs");
  const store = memoryStore();
  const sent = [];
  const provider = createProvider({ hotel: "30560", mode: "key", secret: "example" }, async (url, opts) => {
    if (url.endsWith("/login")) return Response.json({ success: true, jwt: "fake" });
    if (url.includes("/price/")) return Response.json([row]);
    if (url.includes("/reservation-list?")) return Response.json([savedRow(sent.at(-1), 123)]);
    assert(url.endsWith("/createReservation"));
    sent.push(JSON.parse(opts.body));
    return Response.json({ success: true, "reservation-id": 123 });
  });
  const service = bookingService(provider, true, store);
  const proxy = hotelBookings({ request: (url, init) => {
    const handler = bookingHandler({ service, clientKey: init.headers.apikey, salt: "test", limit: async () => true });
    return handler(new Request(url, init));
  } });
  const { ticket } = await proxy.search(stay);
  const input = { ticket, live: true, index: 0, guest: { ...party, phone: "٠٥٥٥ ٠٠٠ ٠٠٠٠" } };
  const result = await proxy.confirm(input);
  assert.equal(result.status, "confirmed");
  assert.equal(sent[0]["contact-phone"], "+905550000000");
  assert.deepEqual(sent[0]["guest-list"].map(person => person.phone), ["+905550000000", undefined, undefined]);
  assert.deepEqual(await service.confirm(input), result);
  assert.equal(sent.length, 1);
  const quote = store.load(ticket);
  const saved = JSON.stringify([result, quote, await quote.result]);
  for (const value of [input.guest.phone, "905550000000"]) assert(!saved.includes(value));
}

async function testConfirmationDocument() {
  assert.equal(typeof require("../assets/stay/booking.js").bookingPage, "function");
  assert.equal(typeof require("../assets/stay/booking-pdf.js").downloadConfirmation, "function");
  const { identity, arrival } = require("../data/hotel-facts.json");
  const service = bookingService({
    rates: async () => [{ ...rate, offer: { ...rate.offer, breakfast: true, refundable: true, days: 5, penalty: 100 } }],
    reserve: async () => ({ status: "confirmed", reference: "12345678" }),
  }, true);
  const quote = await service.search(stay);
  const response = await service.confirm({
    ticket: quote.ticket, index: 0, live: true, guest: party,
    total: 0.02, confirmation: { adults: 4, room: "family", refundable: false, days: 0 },
  });
  assert.equal(response.confirmation.adults, 2);
  assert.equal(response.confirmation.days, 5);
  assert.equal(response.payment.total, 12530);
  for (const lang of codes) {
    const b = bookingLabels(lang), labels = forLanguage(lang);
    const options = { b, t: k => labels[k], nights: n => n + " " + labels.night, locale: lang, lang, marriageNote };
    const doc = bookingDocument(response, party, options);
    assert.equal(doc.hotel.phone, identity.telephone);
    assert.equal(doc.hotel.email, identity.email);
    assert.equal(doc.hotel.map, identity.mapUrl);
    assert(doc.hotel.address.includes(identity.address.streetAddress));
    assert.deepEqual(doc.dates.map(d => d.time), [arrival.checkIn, arrival.checkOut]);
    assert.equal(doc.guest, guest.first + " " + guest.last);
    assert(doc.rows[0][1].includes(labels.deluxe));
    assert.equal(doc.rows[1][1], b.meal);
    assert(doc.terms.includes(b.completeAtDesk));
    assert(doc.terms.includes(b.cancelTerms.replaceAll("{d}", 5).replace("{p}", 100)));
    assert.equal(doc.terms.includes(marriageNote), lang === "tr");
    assert.equal(doc.rtl, ["ar", "fa"].includes(lang));
    assert(doc.total.endsWith(" TRY"));
    if (lang === "en") assert.equal(doc.total, "125.30 TRY");
    const html = documentMarkup(doc, b, labels.close, "");
    assert(!/undefined|\{[dp]\}|Misafir 2/.test(html));
    assert(html.includes(response.reference) && html.includes(b.printDocument) && html.includes(b.saveDocument));
    for (const value of [party.birthday, party.phone, ...party.childBirthdays]) assert(!html.includes(value));
    const badName = documentMarkup({ ...doc, guest: '<img src=x onerror="x"> & Guest' }, b, labels.close, "");
    assert(!badName.includes("<img") && badName.includes("&lt;img") && badName.includes("&amp; Guest"));
    const strict = bookingDocument({ ...response, confirmation: { ...response.confirmation,
      refundable: false, breakfast: false, adults: 1, children: 0, days: 0 } }, guest, options);
    assert.equal(strict.rows[1][1], b.none);
    assert(strict.terms.some(term => term.includes(b.noRefund)));
    assert(!strict.terms.includes(b.completeAtDesk));
    for (const status of ["not_booked", "pending", "unknown", "declined", "invalid", "preview", "expired", "changed", "unavailable"]) {
      assert.equal(bookingDocument({ ...response, status }, guest, options), null);
    }
    for (const invalid of [{ reference: "0" }, { reference: "<script>" }, { confirmation: undefined },
      { confirmation: { ...response.confirmation, verified: false } },
      { payment: { ...response.payment, now: 200 } }, { confirmation: { ...response.confirmation, days: null } }]) {
      assert.equal(bookingDocument({ ...response, ...invalid }, guest, options), null);
    }
  }
}

async function testReadback() {
  let posted, writes = 0, found = false;
  const reads = [];
  const provider = createProvider({ hotel: "30560", mode: "key", secret: "example" }, async (url, opts) => {
    if (url.endsWith("/login")) return Response.json({ success: true, jwt: "test" });
    if (url.includes("/price/")) return Response.json([row]);
    if (url.endsWith("/createReservation")) {
      writes++;
      posted = JSON.parse(opts.body);
      return Response.json({ success: true, "reservation-id": 743 });
    }
    reads.push([new URL(url).pathname, Object.fromEntries(new URL(url).searchParams), opts.method || "GET"]);
    if (reads.length === 2 || reads.length === 4) throw new Error("List timeout");
    return Response.json({ "reservation-list": found ? [savedRow(posted, 743)] : [] });
  });
  const service = bookingService(provider, true);
  const { ticket } = await service.search(stay);
  const input = { ticket, index: 0, guest: party, live: true };
  assert.equal((await service.status(input)).status, "unknown");
  assert.equal(writes, 0);
  const uncertain = { status: "unknown", reference: "743" };
  const [a, b] = await Promise.all([service.confirm(input), service.confirm(input)]);
  assert.deepEqual(a, uncertain);
  assert.deepEqual(b, uncertain);
  assert.equal(reads.length, 2);
  assert.equal(writes, 1);
  const baseline = savedRow(posted, 743);
  const matches = patch => matchesReservation({ ...baseline, ...patch }, "743", posted["voucher-no"], stay, rate, "30560");
  assert(matches({ "reservation-total-price": 125.31, "check-in-date": stay.from + "T14:00:00" }));
  for (const flag of [false, 0, "false", "0", null]) assert(matches({ "is-offer": flag }));
  for (const patch of [
    { "is-offer": true }, { "is-offer": 1 }, { "is-offer": "true" }, { "is-offer": "1" },
    { "reservation-status": "Reservation", status: "TEKLİF" }, { status: "Offer", "is-offer": false },
    { "reservation-status": "Teklif" }, { "reservation-status": "Cancelled" }, { "reservation-id": 999 },
    { "hotel-id": 1 }, { "voucher-no": "PP-wrong" }, { "check-in-date": stay.to }, { "check-out-date": date(15) },
    { "reservation-currency": "USD" }, { "reservation-total-price": 125.32 }, { "reservation-paid-price": 1 },
    { "reservation-room-count": 2 }, { "board-type": "BB" }, { "room-type": "EKO" }, { "rate-type": "Refundable" },
    { "guest-list": [] }, { "adult-count": 1 }, { "reservation-total-price": null },
  ]) assert(!matches(patch), JSON.stringify(patch));
  const check = { ticket, reference: "999", index: 99, payment: { now: 0 } };
  assert.deepEqual(await service.status(check), uncertain);
  found = true;
  const verified = await service.status(check);
  assert.equal(verified.status, "confirmed");
  assert.equal(verified.confirmation.verified, true);
  assert.equal(verified.reference, "743");
  assert.equal(verified.payment.now, 0);
  assert.deepEqual(await service.status(check), verified);
  assert.deepEqual(await service.confirm(input), verified);
  assert.equal(writes, 1);
  assert.equal(reads.length, 5);
  for (const read of reads) assert.deepEqual(read, ["/hotel/30560/reservation-list", {
    "from-check-in": stay.from, "to-check-in": stay.to, "reservation-status": "Reservation", "reservation-id": "743",
  }, "GET"]);
  const legacy = bookingService(provider, true, {
    load: () => ({ stay, rates: [rate] }),
    once: () => ({ status: "confirmed", reference: "743", confirmation: { room: "deluxe" } }),
  });
  assert.deepEqual(await legacy.confirm(input), uncertain);
  assert.equal(writes, 1);
}

async function testNotBooked() {
  const expectedReads = { explicit: 0, flagged: 0, listed: 1, flaggedRow: 1, conflicting: 1, empty: 2, timeoutThenEmpty: 4 };
  for (const [scenario, expected] of Object.entries(expectedReads)) {
    let writes = 0, reads = 0, posted, converted = false;
    const provider = createProvider({ hotel: "30560", mode: "key", secret: "test" }, async (url, opts) => {
      if (url.endsWith("/login")) return Response.json({ success: true, jwt: "test" });
      if (url.includes("/price/")) return Response.json([row]);
      if (url.endsWith("/createReservation")) {
        writes++;
        posted = JSON.parse(opts.body);
        return Response.json({ success: true, "reservation-id": 781,
          ...(scenario === "flagged" ? { "is-offer": true } : {}),
          ...(scenario === "empty" ? { "is-offer": false } : {}),
          ...(scenario === "explicit" ? { "reservation-status": "Teklif" } : {}) });
      }
      assert(url.includes("/reservation-list?"));
      reads++;
      if (converted) return Response.json([savedRow(posted, 781)]);
      if (scenario === "timeoutThenEmpty" && reads <= 2) throw new Error("timeout");
      if (scenario === "listed") return Response.json([{ ...savedRow(posted, 781), status: "Offer" }]);
      if (scenario === "flaggedRow") return Response.json([{ ...savedRow(posted, 781), "is-offer": true }]);
      if (scenario === "conflicting") return Response.json([{ ...savedRow(posted, 781), "reservation-status": "Reservation", status: "TEKLİF" }]);
      return Response.json([]);
    });
    const service = bookingService(provider, true);
    const { ticket } = await service.search(stay);
    const input = { ticket, index: 0, guest: party, live: true };
    const failure = { status: "not_booked", reference: "781" };
    const outcome = await service.confirm(input);
    if (scenario === "timeoutThenEmpty") {
      assert.deepEqual(outcome, { status: "unknown", reference: "781" });
    } else assert.deepEqual(outcome, failure);
    assert.deepEqual(await service.status({ ticket }), failure);
    assert.deepEqual(await service.confirm(input), failure);
    assert.deepEqual(await service.status({ ticket }), failure);
    assert.equal(writes, 1);
    assert.equal(reads, expected, scenario);
    assert.deepEqual(await service.status({ticket, recheck:true, reference:"910"}), failure);
    converted = true;
    const promoted = await service.status({ticket, recheck:true, reference:"910"});
    assert.equal(promoted.status, "confirmed");
    assert.equal(promoted.reference, "781");
    assert.equal(promoted.checkoutRate, undefined);
    assert.equal(promoted.confirmation.verified, true);
    assert.equal(writes, 1, "rechecking must never create a second request");
  }
  for (const lang of codes) {
    const b = bookingLabels(lang);
    assert.notEqual(b.notBooked, b.confirmed);
    assert.notEqual(b.requestNo, b.number);
    assert(b.completeRequest.includes("{id}") && b.inquiry.includes("{id}"));
  }
}

async function testRejections() {
  const details = { "guest-list": [{ "title-id": ["invalid"], birthday: [guest.birthday] }], "contact-phone": [guest.phone] };
  const error = { success: false, errorCode: "1002-R", message: guest.first, errorDetails: JSON.stringify(details) };
  assert.deepEqual(rejectionInfo(400, error), { http: 400, code: "1002-R", fields: ["guest-list", "title-id", "birthday", "contact-phone"] });
  assert.deepEqual(rejectionInfo(400, { errorCode: guest.phone, errorDetails: guest.last }), { http: 400, code: null, fields: [] });
  assert.deepEqual(rejectionInfo(400, { message: "guest-list's (adults and children) count doesn't match with the filled guest-list's data" }),
    { http: 400, code: null, fields: ["guest-list", "adult-count"] });
  const logs = [];
  const provider = createProvider({ hotel: "30560", mode: "key", secret: "example" }, async url => {
    if (url.endsWith("/login")) return Response.json({ success: true, jwt: "fake" });
    assert(url.endsWith("/createReservation"));
    return Response.json(error, { status: 400 });
  }, info => logs.push(info));
  const refused = await provider.reserve(stay, rate, party, "TEST");
  assert.equal(refused.status, "declined");
  assert.equal(logs[0].code, "1002-R");
  for (const value of Object.values(profile)) assert(!JSON.stringify([logs, refused]).includes(value));
}

async function testWebBooking() {
  const { bookingHandler } = require("../supabase/functions/pelit-web-booking/http.mjs");
  const origin = "https://pelitparkhotel.com";
  const clientKey = "sb_publishable_test";
  let reservations = 0, limited = false;
  const service = bookingService({
    rates: async () => [rate],
    reserve: async () => { reservations++; return { status: "confirmed", reference: "505" }; },
  }, true);
  const handle = bookingHandler({
    service, clientKey, salt: "test only",
    async limit(bucket, max) {
      assert.match(bucket, /^[a-f0-9]{64}$/);
      assert([50, 20, 8].includes(max));
      return !limited;
    },
  });
  const send = (action, input, headers = {}, method = "POST") =>
    handle(new Request("https://example.invalid/pelit-web-booking/" + action, {
      method, headers: { origin, apikey: clientKey, "content-type": "application/json", ...headers },
      body: input ? JSON.stringify(input) : undefined,
    }));
  const pre = await send("rates", null, {}, "OPTIONS");
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), origin);
  assert.equal((await send("rates", stay, { origin: "https://example.invalid" })).status, 403);
  assert.equal((await send("rates", stay, { apikey: "wrong" })).status, 403);
  assert.equal((await send("rates", "x".repeat(4100))).status, 400);
  assert.equal((await send("payments", stay)).status, 404);
  const data = await (await send("rates", stay)).json();
  assert.equal(data.live, true);
  assert.deepEqual(data.offers, [rate.offer]);
  const input = { live: true, index: 0, guest: party, ticket: data.ticket };
  assert.equal((await (await send("confirm", { ...input, guest })).json()).status, "invalid");
  assert.equal((await (await send("confirm", { ...input, live: false })).json()).status, "invalid");
  assert.equal((await (await send("confirm", { ...input, ticket: crypto.randomUUID() })).json()).status, "expired");
  assert.equal(reservations, 0);
  for (let n = 0; n < 2; n++) {
    const result = await (await send("confirm", input)).json();
    assert.equal(result.reference, "505");
    assert.equal(result.payment.now, 0);
    assert(!JSON.stringify(result).includes(guest.phone));
  }
  assert.equal(reservations, 1);
  assert.equal((await (await send("status", { ticket: data.ticket })).json()).reference, "505");
  assert.equal((await (await send("status", { reference: "505" })).json()).status, "invalid");
  assert.equal(reservations, 1);
  limited = true;
  assert.equal((await send("rates", stay)).status, 429);
}

async function testPayments() {
  const flex = { ...rate, offer: { ...rate.offer, refundable: true } };
  const priced = { ...flex, nightlyNet: [55.19, 70.11] };
  assert.throws(() => splitPayment(flex, "first_night"));
  assert.throws(() => splitPayment({ ...flex, nightlyNet: [95, 60] }, "first_night"));
  assert.throws(() => splitPayment({ ...flex, nightlyNet: [125.30] }, "first_night"));
  assert.deepEqual(splitPayment(priced, "first_night"), { currency: "TRY", total: 12530, now: 5519, atHotel: 7011 });
  assert.equal(splitPayment(rate, "full").now, 12530);
  const db = new DatabaseSync(":memory:");
  const bank = {
    checkoutOrigin: "https://example.invalid",
    createHostedCheckout: async () => ({ url: "https://example.invalid/pay" }),
    verifyNotification: async (event) => event,
    getTransaction: async (orderId) => ({ orderId, status: "captured", transactionId: "demo", currency: "TRY", amount: 5519 }),
  };
  const gateway = hostedGateway(db, bank, "https://hotel.invalid");
  await assert.rejects(gateway.start("strict", { ...rate, nightlyNet: priced.nightlyNet }, "first_night"), /flexible rate/);
  assert.equal(db.prepare("SELECT count(*) AS n FROM payment_orders").get().n, 0);
  const { orderId } = await gateway.start("key", priced, "first_night");
  await assert.rejects(gateway.start("key", priced, "first_night"));
  const event = { orderId, eventId: "once", verified: true };
  await assert.rejects(gateway.webhook({ ...event, verified: false }));
  assert.equal((await gateway.webhook(event)).recorded, true);
  assert.equal((await gateway.webhook(event)).recorded, false);
  assert.equal((await gateway.webhook({ ...event, eventId: "twice" })).recorded, false);
  const full = await gateway.start("key2", priced, "full");
  await assert.rejects(gateway.webhook({ ...event, orderId: full.orderId }));
  db.close();
}

async function testProfiles() {
  assert.deepEqual(normalizeProfile("facebook", { first_name: "Test", last_name: "Guest", birthday: "05/01" }),
    { first: "Test", last: "Guest", birthday: "" });
  assert.deepEqual(normalizeProfile("google", { given_name: "Test", family_name: "Guest",
    birthdays: [{ date: { year: 1993, month: 5, day: 1 } }], phoneNumbers: [{ value: guest.phone }] }), profile);
  const origin = "https://hotel.invalid";
  assert.deepEqual(profileRoutes(origin, {}).enabled, []);
  const routes = profileRoutes(origin, { GOOGLE_CLIENT_ID: "demo", GOOGLE_CLIENT_SECRET: "never-public" },
    async (url) => Response.json(url.endsWith("/token") ? { access_token: "user-token" } : { given_name: "Test" }));
  let headers = {}, status, body;
  const res = {
    setHeader: (name, value) => { headers[name] = value; },
    writeHead(code, h) { status = code; Object.assign(headers, h); return this; },
    end(text) { body = text; },
  };
  const req = { method: "GET", headers: {} };
  await routes.route(req, res, new URL(origin + "/api/profile/google/start"));
  const target = new URL(headers.location);
  assert.equal(target.searchParams.get("scope"), "openid profile");
  const callback = new URL(target.searchParams.get("redirect_uri"));
  callback.searchParams.set("state", target.searchParams.get("state"));
  callback.searchParams.set("code", "test");
  await routes.route(req, res, callback);
  assert.equal(status, 403);
  req.headers.cookie = headers["Set-Cookie"].split(";")[0];
  await routes.route(req, res, callback);
  assert.equal(status, 200);
  assert(body.includes("Test") && !/never-public|user-token/.test(body));
  await routes.route(req, res, callback);
  assert.equal(status, 403);
}

async function run() {
  for (const language of codes) assert(Object.values(bookingLabels(language)).every(Boolean));
  await testRates();
  await testGuestListCompleteness();
  await testLeadOnlyBooking();
  await testPhoneForwarding();
  await testReadback();
  await testNotBooked();
  await testConfirmationDocument();
  await testRejections();
  await testWebBooking();
  await testPayments();
  await testProfiles();
  const server = createServer(bookingService({ rates: async () => [rate] }), "http://127.0.0.1");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const http = require("node:http");
    async function check(path, status, origin = "http://127.0.0.1") {
      const actual = await new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port: server.address().port, path,
          headers: { host: "127.0.0.1", origin, "content-type": "application/json" },
          method: path.startsWith("/api") ? "POST" : "GET",
        }, (res) => { res.resume(); resolve(res.statusCode); });
        request.on("error", reject);
        request.end(path.startsWith("/api") ? JSON.stringify(stay) : undefined);
      });
      assert.equal(actual, status, path);
    }
    await check("/ar/", 200);
    await check("/tools/lib/booking-config.js", 404);
    for (const file of ["/rezervasyon-bilgileri.html", "/robots.txt", "/sitemap.xml"]) await check(file, 200);
    for (const file of ["/package.json", "/README.md", "/CNAME", "/seo.config.json"]) await check(file, 404);
    await check("/api/booking/rates", 403, "https://example.invalid");
    await check("/api/booking/rates", 200);
    for (const path of Object.values(paths)) await check(path, 503);
  } finally { server.close(); }
  console.log("Verified live-rate filtering, guest fields, rechecks, duplicate submissions, profile consent and disabled payment routes.");
}
run().catch((err) => { console.error(err); process.exitCode = 1; });
