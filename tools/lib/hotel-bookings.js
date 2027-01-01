"use strict";
// One quote, one durable claim and one reservation writer for both origins.
// This is the site's existing public client key, never a service-role key.
const endpoint = "https://dhnstejoddejoyzhfkqi.supabase.co/functions/v1/pelit-web-booking/";
const apikey = "sb_publishable_SBLolV4sZX8WULS6zYCHzw_uhl2J-nw";
const { paths } = require("./payment-gateway");

function confirmedPlans(result) {
  const p = result?.payment;
  const c = result?.confirmation;
  if (result?.status !== "confirmed" || c?.verified !== true || !/^[1-9]\d{0,14}$/.test(result.reference) ||
      p?.currency !== "TRY" || !Number.isSafeInteger(p.total) || p.total <= 0 || p.atHotel !== p.total || p.now !== 0) return [];
  const nights = (Date.parse(c.to) - Date.parse(c.from)) / 86400000;
  if (!Number.isInteger(nights) || nights < 1) return [];
  const plans = [{ plan: "full", currency: "TRY", total: p.total, now: p.total, atHotel: 0 }];
  if (nights > 1 && c.refundable === true && Number.isSafeInteger(p.firstNight) &&
      p.firstNight > 0 && p.firstNight < p.total) {
    plans.unshift({ plan: "first_night", currency: "TRY", total: p.total, now: p.firstNight, atHotel: p.total - p.firstNight });
  }
  return plans;
}

function hotelBookings({ checkout, available, request = fetch } = {}) {
  async function call(action, data) {
    const response = await request(endpoint + action, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(action === "confirm" ? 41000 : 12500),
      headers: { Origin: "https://pelitparkhotel.com", apikey, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error("Booking API unavailable");
    const { onlinePayment: unused, ...result } = await response.json();
    // Payment stays on this host. Never accept client prices, links or IDs.
    if (action === "rates" || !checkout) return result;
    try {
      const plans = confirmedPlans(result);
      if (!plans.length || !await available()) return result;
      const token = checkout.offer(result.reference, result.language || "tr", plans);
      if (token) result.onlinePayment = { url: paths.pay + "?token=" + token };
    } catch { /* A verified reservation remains valid during a POS outage. */ }
    return result;
  }
  return {
    search: data => call("rates", data),
    confirm: data => call("confirm", { ticket: data?.ticket, index: data?.index, live: data?.live, guest: data?.guest }),
    status: data => call("status", { ticket: data?.ticket, recheck: data?.recheck === true }),
  };
}
module.exports = { hotelBookings, confirmedPlans };
