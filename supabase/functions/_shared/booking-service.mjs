import { validStay, guestListFor } from "./elektra-booking.mjs";
import { splitPayment } from "./payment-amount.mjs";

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
      const response = await provider.reserve(stay, fresh, guest, "PP-" + ticket.replaceAll("-", "").slice(0, 16));
      if (response.status === "confirmed" && /^[1-9]\d{0,18}$/.test(response.reference)) {
        // Keep the terms of the revalidated offer with the original outcome.
        // Retrying a ticket must not reissue the document at a new price or time.
        // Names, phone numbers and birthdays are never cached with that outcome.
        const { room, breakfast, refundable, days, penalty } = fresh.offer;
        const confirmation = {
          issuedAt: new Date().toISOString(), from: stay.from, to: stay.to,
          adults: stay.adults, children: stay.ages.length, room, breakfast, refundable, days, penalty,
        };
        return { status: "confirmed", reference: String(response.reference), payment, confirmation };
      }
      return { ...response, payment };
    } catch {
      return { status: "unknown" };
    }
  }
  async function confirm(input) {
    const { ticket, index, guest } = input || {};
    if (typeof ticket !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(ticket) ||
        !Number.isSafeInteger(index) || index < 0 || input.live !== live) return { status: "invalid" };
    const quote = await store.load(ticket);
    if (!quote) return { status: "expired" };
    if (!quote.rates[index] || (live && !validGuest(guest, quote.stay, quote.rates[index]))) return { status: "invalid" };
    return store.once(ticket, () => complete(quote, index, guest, ticket));
  }
  return { search, confirm };
}
export { bookingService, validGuest, memoryStore };
