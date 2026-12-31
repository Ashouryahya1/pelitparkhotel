"use strict";

// Server-only projection of a trusted, repriced stay. Never use a guest-supplied
// breakdown or an average. All returned amounts use integer kuruş.
const { splitPayment } = require("../../supabase/functions/_shared/payment-amount.mjs");

function paymentOptions(rate, nights, currency) {
  if (currency !== "TRY" || !Number.isSafeInteger(nights) || nights < 1 ||
      !rate?.offer || (rate.offer.currency != null && rate.offer.currency !== currency)) {
    throw new Error("Invalid stay or currency");
  }
  const full = { plan: "full", ...splitPayment(rate, "full") };
  const values = rate.nightlyNet;
  if (rate.offer.refundable !== true || nights === 1 || !Array.isArray(values) || values.length !== nights) return [full];
  try {
    const first = splitPayment(rate, "first_night");
    return [{ plan: "first_night", ...first }, full];
  } catch {
    // A malformed or gross breakdown cannot invalidate a valid stay total.
    return [full];
  }
}

// Pure preflight for a future server endpoint. The caller must resolve the
// same stay, rate, inventory, currency and owner independently before use.
// This does not create an order, admit a payment or authorize a reservation.
function reviewPlan(previous, refreshed, nights, currency, plan) {
  if (typeof previous?.offer?.refundable !== "boolean" ||
      previous.offer.refundable !== refreshed?.offer?.refundable) throw new Error("Rate changed");
  const find = rate => paymentOptions(rate, nights, currency).find(item => item.plan === plan);
  const offered = find(previous);
  const current = find(refreshed);
  if (!offered || !current) throw new Error("Unavailable plan");
  if (offered.total !== current.total || offered.now !== current.now ||
      offered.atHotel !== current.atHotel) throw new Error("Price changed");
  return current;
}

module.exports = { paymentOptions, reviewPlan };
