function kurus(value) {
  if (!Number.isFinite(value) || value <= 0 || !Number.isSafeInteger(Math.round(value * 100)) ||
      Math.abs(Math.round(value * 100) - value * 100) > 1e-6) throw new Error("Invalid TRY amount");
  return Math.round(value * 100);
}
function splitPayment(rate, plan) {
  const total = kurus(rate.offer.total);
  if (plan === "arrival") return { currency: "TRY", total, now: 0, atHotel: total };
  if (plan === "full") return { currency: "TRY", total, now: total, atHotel: 0 };
  if (plan !== "first_night") throw new Error("Unknown payment plan");
  if (rate.offer.refundable !== true) throw new Error("First night requires a flexible rate");
  if (!Array.isArray(rate.nightlyNet) || rate.nightlyNet.length < 2) throw new Error("Net nightly amounts required");
  const nights = Array.from(rate.nightlyNet, kurus);
  if (nights.reduce((a, n) => a + n, 0) !== total) throw new Error("Net nightly amounts required");
  return { currency: "TRY", total, now: nights[0], atHotel: total - nights[0] };
}

export { splitPayment };
