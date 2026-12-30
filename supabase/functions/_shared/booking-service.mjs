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
  return { status: "confirmed", reference: String(reference), payment: splitPayment(rate, "arrival"), confirmation };
}

function publicResult(result) {
  // Never issue a PDF from a pre-verification result cached during rollout.
  if (result.status === "pending" || (result.status === "confirmed" && result.confirmation?.verified !== true)) {
    return validReference(result.reference) ? { status: "pending", reference: String(result.reference) } : { status: "unknown" };
  }
  return result;
}

function validGuest(guest, stay = { adults: 1, ages: [] }, rate = {}) {
  return typeof guest?.phone === "string" && /^\+?[\d ()-]{7,25}$/.test(guest.phone) &&
    /^\d{7,15}$/.test(guest.phone.replace(/\D/g, "")) && !!guestListFor(stay, rate, guest);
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
      if (response.status === "pending" && validReference(response.reference)) {
        return { status: "pending", reference: String(response.reference), index };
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
  // Rechecking a pending ticket only reads the hotel's active list.
  async function status(input) {
    const ticket = input?.ticket;
    if (!live || !validTicket(ticket)) return { status: "invalid" };
    const quote = await store.load(ticket);
    if (!quote) return { status: "expired" };
    const saved = await quote.result;
    if (saved?.status === "confirmed") return publicResult(saved);
    if (saved?.status !== "pending" || !validReference(saved.reference) ||
        !Number.isSafeInteger(saved.index) || !quote.rates[saved.index]) return { status: "unknown" };
    const rate = quote.rates[saved.index];
    if (!await provider.verify(saved.reference, voucherFor(ticket), quote.stay, rate, 1)) return publicResult(saved);
    const verified = confirmed(quote.stay, rate, saved.reference);
    return publicResult(await store.resolvePending(ticket, saved, verified));
  }
  return { search, confirm, status };
}
export { bookingService, validGuest, memoryStore };
