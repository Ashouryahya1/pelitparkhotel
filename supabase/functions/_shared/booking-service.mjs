import { validStay, guestListFor } from "./elektra-booking.mjs";
import { splitPayment } from "./payment-amount.mjs";

const validTicket = ticket => typeof ticket === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(ticket);
const voucherFor = ticket => "PP-" + ticket.replaceAll("-", "").slice(0, 16);
const validReference = reference => /^[1-9]\d{0,14}$/.test(reference);

function confirmed(stay, rate, reference) {
  // Both immediate and delayed verification use the original accepted terms.
  const { room, breakfast, refundable, days, penalty } = rate.offer;
  const confirmation = {
    verified: true, issuedAt: new Date().toISOString(), from: stay.from, to: stay.to,
    adults: stay.adults, children: stay.ages.length, room, breakfast, refundable, days, penalty,
  };
  const checkoutRate = { offer: { total: rate.offer.total, refundable }, nightlyNet: rate.nightlyNet };
  const payment = splitPayment(rate, "arrival");
  // Send only the validated deposit amount to the payment host. Keep
  // the private rate breakdown and provider IDs in the quote store.
  const nights = (Date.parse(stay.to) - Date.parse(stay.from)) / 86400000;
  if (refundable === true && nights > 1 && rate.nightlyNet?.length === nights) {
    try { payment.firstNight = splitPayment(rate, "first_night").now; } catch { /* full amount only */ }
  }
  return { status: "confirmed", reference: String(reference), checkoutRate, payment, confirmation,
    language: stay.lang || "tr" };
}

function publicResult(result) {
  // An offer number is for reception only. Never expose payment, terms or
  // the private offer index on a failed, uncertain or legacy result.
  if (["not_booked", "unknown", "pending"].includes(result.status) ||
      (result.status === "confirmed" && result.confirmation?.verified !== true)) {
    const status = result.status === "not_booked" ? "not_booked" : "unknown";
    return validReference(result.reference) ? { status, reference: String(result.reference) } : { status };
  }
  const { checkoutRate, neutralPending, ...visible } = result;
  return visible;
}

function validGuest(guest, stay = { adults: 1, ages: [] }, rate = {}) {
  return !!guestListFor(stay, rate, guest);
}

// Local previews run in one process. Edge instances use a shared Postgres store.
function memoryStore() {
  const quotes = new Map();
  return {
    save(ticket, quote) {
      for (const [id, q] of quotes) if (q.expires < Date.now()) quotes.delete(id);
      if (quotes.size >= 2000) return false;
      quotes.set(ticket, { ...quote, expires: Date.now() + 15 * 60000 });
      return true;
    },
    load(ticket) {
      const quote = quotes.get(ticket);
      return quote?.expires > Date.now() ? quote : null;
    },
    once(ticket, perform) {
      const quote = this.load(ticket);
      if (!quote) return { status: "expired" };
      return quote.result ??= perform();
    },
    async resolvePending(ticket, outcome, verified) {
      const quote = this.load(ticket);
      if (!quote) return { status: "expired" };
      const saved = await quote.result;
      if (saved === outcome) quote.result = verified;
      return quote.result;
    },
  };
}

// Only the server can supply the price, rate IDs, stay or payment status.
function bookingService(provider, live = false, store = memoryStore()) {
  async function search(input) {
    if (!validStay(input)) return { status: "invalid" };
    const { from, to, adults, ages, lang } = input;
    const stay = { from, to, adults, ages, lang };
    const rates = await provider.rates(stay);
    const ticket = crypto.randomUUID();
    if (rates.length && !await store.save(ticket, { stay, rates })) return { status: "busy" };
    return { status: "ready", live, ticket, offers: rates.map((rate) => rate.offer) };
  }
  async function complete(quote, index, guest, ticket) {
    const { stay, rates } = quote;
    const rate = rates[index];
    let fresh;
    try {
      fresh = (await provider.rates(stay)).find((item) =>
        JSON.stringify(item.ids) === JSON.stringify(rate.ids) &&
        JSON.stringify(item.offer) === JSON.stringify(rate.offer));
      if (!fresh) return { status: "changed", replacement: await search(stay) };
    } catch {
      return { status: "unavailable" };
    }
    const payment = splitPayment(fresh, "arrival");
    if (!live) return { status: "preview", payment };
    try {
      const response = await provider.reserve(stay, fresh, guest, voucherFor(ticket));
      if (response.status === "not_booked" && validReference(response.reference)) {
        return { status: "not_booked", reference: String(response.reference), index, ...(response.office ? { office: response.office } : {}) };
      }
      if (response.status === "unknown" && validReference(response.reference)) {
        return { status: "unknown", reference: String(response.reference), index, ...(response.office ? { office: response.office } : {}), ...(response.neutralPending ? {neutralPending:true} : {}) };
      }
      if (response.status === "confirmed" && validReference(response.reference)) return confirmed(stay, fresh, response.reference);
      return { status: response.status === "declined" ? "declined" : "unknown" };
    } catch {
      return { status: "unknown" };
    }
  }
  async function confirm(input) {
    const { ticket, index, guest } = input || {};
    if (!validTicket(ticket) ||
        !Number.isSafeInteger(index) || index < 0 || input.live !== live) return { status: "invalid" };
    const quote = await store.load(ticket);
    if (!quote) return { status: "expired" };
    if (!quote.rates[index] || (live && !validGuest(guest, quote.stay, quote.rates[index]))) return { status: "invalid" };
    return publicResult(await store.once(ticket, () => complete(quote, index, guest, ticket)));
  }
  // The browser cannot choose an ElektraWeb ID, voucher, stay or price.
  // An explicit recheck may discover an offer converted at reception. Only
  // verify the original ID with its original voucher, room and amount.
  async function status(input) {
    const ticket = input?.ticket;
    if (!live || !validTicket(ticket)) return { status: "invalid" };
    const quote = await store.load(ticket);
    if (!quote) return { status: "expired" };
    const saved = await quote.result;
    if (saved?.status === "confirmed") return publicResult(saved);
    if(saved?.neutralPending===true)return publicResult(saved);
    if (saved?.status === "not_booked") {
      const rate = Number.isSafeInteger(saved.index) && quote.rates[saved.index];
      if (input.recheck !== true || !rate || !validReference(saved.reference)) return publicResult(saved);
      const state = await provider.verify(saved.reference, voucherFor(ticket), quote.stay, rate, 1);
      if (state !== "confirmed") return publicResult(saved);
      return publicResult(await store.resolvePending(ticket, saved, confirmed(quote.stay, rate, saved.reference)));
    }
    if (!["pending", "unknown"].includes(saved?.status) || !validReference(saved.reference) ||
        !Number.isSafeInteger(saved.index) || !quote.rates[saved.index]) return { status: "unknown" };
    const rate = quote.rates[saved.index];
    const state = await provider.verify(saved.reference, voucherFor(ticket), quote.stay, rate);
    if (state !== "confirmed" && state !== "not_booked") return publicResult(saved);
    const outcome = state === "confirmed" ? confirmed(quote.stay, rate, saved.reference)
      : { status: "not_booked", reference: saved.reference, index: saved.index };
    return publicResult(await store.resolvePending(ticket, saved, outcome));
  }
  return { search, confirm, status };
}
export { bookingService, validGuest, memoryStore };
