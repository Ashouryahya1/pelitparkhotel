"use strict";
// A bank-specific adapter and a verified nightly breakdown are not yet configured.
// Amounts are integer kuruş. Never accept a transaction amount from the browser.
const { randomUUID } = require("node:crypto");
const paths = Object.freeze({
  pay: "/api/payments/pay", start: "/api/payments/start", success: "/api/payments/return/success",
  failure: "/api/payments/return/failure", webhook: "/api/payments/webhook",
});

const { splitPayment } = require("../../supabase/functions/_shared/payment-amount.mjs");

// Inject a persistent node:sqlite DatabaseSync and the bank's server-side adapter
// only after contracting. No card details, bank secrets or guest fields in this ledger.
function hostedGateway(db, bank, origin) {
  if (new URL(origin).protocol !== "https:") throw new Error("HTTPS required");
  db.exec("CREATE TABLE IF NOT EXISTS payment_orders (" +
    "id TEXT PRIMARY KEY, booking_key TEXT UNIQUE NOT NULL, plan TEXT NOT NULL, amount INTEGER NOT NULL, " +
    "balance INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL, transaction_id TEXT UNIQUE, " +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);" +
    "CREATE TABLE IF NOT EXISTS payment_events (event_id TEXT PRIMARY KEY, order_id TEXT NOT NULL, " +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP)");
  const lookup = db.prepare("SELECT * FROM payment_orders WHERE id=?");
  async function start(bookingKey, rate, plan) {
    if (!bookingKey || !["first_night", "full"].includes(plan)) throw new Error("Invalid order");
    const amount = splitPayment(rate, plan);
    const id = randomUUID();
    db.prepare("INSERT INTO payment_orders(id,booking_key,plan,amount,balance,currency,status) VALUES(?,?,?,?,?,?,'pending')")
      .run(id, bookingKey, plan, amount.now, amount.atHotel, amount.currency);
    const checkout = await bank.createHostedCheckout({
      orderId: id, currency: amount.currency, amount: amount.now, idempotencyKey: id,
      successUrl: origin + paths.success, failureUrl: origin + paths.failure, webhookUrl: origin + paths.webhook,
    });
    const target = new URL(checkout.url);
    if (target.protocol !== "https:" || target.origin !== bank.checkoutOrigin || target.username || target.password) {
      throw new Error("Invalid bank redirect");
    }
    return { orderId: id, url: target.href };
  }

  async function webhook(raw, headers) {
    // The adapter must verify the bank-specific signature and timestamp against raw bytes.
    const event = await bank.verifyNotification(raw, headers);
    if (!event?.verified || !event.eventId || !event.orderId) throw new Error("Unverified notification");
    const order = lookup.get(event.orderId);
    if (!order) throw new Error("Unknown order");
    const paid = await bank.getTransaction(event.orderId);
    if (paid.status !== "captured" || paid.orderId !== order.id || paid.currency !== order.currency ||
        paid.amount !== order.amount || !paid.transactionId) throw new Error("Payment not verified");
    db.exec("BEGIN IMMEDIATE");
    try {
      const receipt = db.prepare("INSERT OR IGNORE INTO payment_events(event_id,order_id) VALUES(?,?)")
        .run(event.eventId, order.id);
      const changed = receipt.changes && db.prepare("UPDATE payment_orders SET status='captured', " +
        "transaction_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'")
        .run(paid.transactionId, order.id).changes;
      db.exec("COMMIT");
      return { recorded: !!changed };
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return { start, webhook };
}
// Kuveyt Türk 3D Secure for a confirmed hotel reservation. The guest types the card
// on our server-rendered page, the server passes it to the bank once and never keeps it.
// Only the server sets amounts: they come from the verified, repriced stay that
// produced the reservation. The browser sends a random token and a plan name.
const OFFER_TTL = 60 * 60000;
function kuveytTurkCheckout(db, client, origin, now = Date.now) {
  const base = new URL(origin);
  if (base.protocol !== "https:" && base.hostname !== "127.0.0.1") throw new Error("HTTPS required");
  const okUrl = base.origin + paths.success;
  const failUrl = base.origin + paths.failure;
  db.exec("CREATE TABLE IF NOT EXISTS kt_offers (token TEXT PRIMARY KEY, reference TEXT UNIQUE NOT NULL, " +
    "lang TEXT NOT NULL, options TEXT NOT NULL, room_pending INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL, " +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP);" +
    "CREATE TABLE IF NOT EXISTS kt_orders (id TEXT PRIMARY KEY, token TEXT NOT NULL, reference TEXT NOT NULL, " +
    "plan TEXT NOT NULL, amount INTEGER NOT NULL, balance INTEGER NOT NULL, currency TEXT NOT NULL, " +
    "status TEXT NOT NULL, bank_order_id TEXT, bank_code TEXT, bank_message TEXT, " +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);" +
    "CREATE INDEX IF NOT EXISTS kt_orders_token ON kt_orders (token)");
  const findOffer = db.prepare("SELECT * FROM kt_offers WHERE token=?");
  const findOrder = db.prepare("SELECT * FROM kt_orders WHERE id=?");
  const pendingOrder = db.prepare("SELECT id FROM kt_orders WHERE token=? AND status='pending' ORDER BY rowid DESC LIMIT 1");
  const settled = db.prepare("SELECT * FROM kt_orders WHERE token=? AND status IN ('captured','provisioning','unknown') LIMIT 1");
  const setStatus = db.prepare("UPDATE kt_orders SET status=?, bank_order_id=COALESCE(?, bank_order_id), " +
    "bank_code=?, bank_message=?, updated_at=CURRENT_TIMESTAMP WHERE id=?");

  // Only a verified booking may receive a link. Keep the database flag for
  // older links and for displaying an already captured historical payment.
  function offer(reference, lang, options, roomPending = false) {
    if (roomPending || !/^[1-9]\d{0,14}$/.test(reference) || !Array.isArray(options) || !options.length) return null;
    const plans = options.filter((o) => ["first_night", "full"].includes(o.plan) &&
      o.currency === "TRY" && Number.isSafeInteger(o.now) && o.now > 0);
    if (!plans.length) return null;
    db.prepare("INSERT OR IGNORE INTO kt_offers(token,reference,lang,options,room_pending,expires_at) VALUES(?,?,?,?,?,?)")
      .run(randomUUID(), reference, lang, JSON.stringify(plans), roomPending ? 1 : 0, now() + OFFER_TTL);
    return db.prepare("SELECT token FROM kt_offers WHERE reference=?").get(reference).token;
  }

  function view(token) {
    const row = typeof token === "string" && /^[\da-f-]{36}$/.test(token) ? findOffer.get(token) : null;
    if (!row) return { status: "missing" };
    const paid = settled.get(token);
    const result = { reference: row.reference, lang: row.lang, options: JSON.parse(row.options), roomPending: !!row.room_pending };
    if (paid) return { ...result, status: paid.status === "captured" ? "paid" : "processing", order: paid };
    if (row.room_pending || row.expires_at <= now()) return { ...result, status: "expired" };
    return { ...result, status: "open" };
  }

  // Returns the bank's 3D page, or a refusal. card is checked by validCard first.
  async function start(token, plan, card, ip) {
    const state = view(token);
    const about = { lang: state.lang, reference: state.reference, roomPending: state.roomPending };
    if (state.status !== "open") return { status: state.status, ...about };
    const option = state.options.find((o) => o.plan === plan);
    if (!option || !validCard(card)) return { status: "invalid", ...about };
    const attempt = db.prepare("SELECT count(*) AS n FROM kt_orders WHERE token=?").get(token).n + 1;
    if (attempt > 5) return { status: "limit", ...about };
    const id = "PP" + state.reference + "-" + attempt;
    db.exec("BEGIN IMMEDIATE");
    try {
      // An abandoned 3D page can never be provisioned after a newer attempt starts.
      db.prepare("UPDATE kt_orders SET status='superseded', updated_at=CURRENT_TIMESTAMP WHERE token=? AND status='pending'").run(token);
      db.prepare("INSERT INTO kt_orders(id,token,reference,plan,amount,balance,currency,status) VALUES(?,?,?,?,?,?,?,'pending')")
        .run(id, token, state.reference, plan, option.now, option.atHotel, option.currency);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    let answer;
    try {
      // The bank does not always post the order number back on a refusal.
      answer = await client.startPayment({ merchantOrderId: id, amount: option.now, okUrl, failUrl: failUrl + "?t=" + token, ip, card });
    } catch (error) {
      // No money moves before provision, so a lost answer is a plain failure.
      // Our own error text and the network code only, never the request.
      console.warn("NO BANK ANSWER at start", id, safeText(error?.message), safeText(error?.cause?.code));
      setStatus.run("failed", null, null, "no bank answer", id);
      return { status: "unavailable", ...about };
    }
    if (answer.status !== "redirect") {
      setStatus.run("failed", null, answer.code, answer.message, id);
      console.warn("PAYMENT REFUSED at start", id, answer.code, answer.message);
      return { status: "declined", ...about };
    }
    return { status: "redirect", html: answer.html };
  }

  // The bank posts the guest back here. Nothing in these fields is trusted on its own:
  // the sale happens only when our signed provision call for the stored amount is approved.
  async function complete(success, fields, token = null) {
    let id = fields.Result_MerchantOrderId ?? fields.MerchantOrderId;
    const reason = success ? null : refusal(fields);
    if (!success) {
      if (!id && /^[\da-f-]{36}$/.test(token || "")) id = pendingOrder.get(token)?.id;
      // Field names and the bank's short reason only. Never the posted values.
      console.warn("PAYMENT REFUSED on return", /^PP\d{1,15}-\d$/.test(id) ? id : "unmatched", reason.code, reason.message,
        "fields:", Object.keys(fields).filter((k) => /^\w{1,40}$/.test(k)).slice(0, 30).join(","));
    }
    const order = typeof id === "string" && /^PP\d{1,15}-\d$/.test(id) ? findOrder.get(id) : null;
    if (!order) return { status: "missing" };
    const offerRow = findOffer.get(order.token);
    const reply = (status) => ({ status, lang: offerRow.lang, reference: order.reference,
      roomPending: !!offerRow.room_pending, order: findOrder.get(id) });
    if (!success) {
      db.prepare("UPDATE kt_orders SET status='failed', bank_code=?, bank_message=?, updated_at=CURRENT_TIMESTAMP " +
        "WHERE id=? AND status='pending'").run(reason.code, reason.message, id);
      return reply(findOrder.get(id).status === "captured" ? "paid" : "failed");
    }
    if (order.status === "pending" && (offerRow.room_pending || offerRow.expires_at <= now())) {
      db.prepare("UPDATE kt_orders SET status='superseded', updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(id);
      return reply("expired");
    }
    const claimed = db.prepare("UPDATE kt_orders SET status='provisioning', updated_at=CURRENT_TIMESTAMP " +
      "WHERE id=? AND status='pending'").run(id).changes;
    if (!claimed) {
      const current = findOrder.get(id).status;
      return reply(current === "captured" ? "paid" : current === "failed" || current === "superseded" ? "failed" : "processing");
    }
    let result;
    try {
      result = await client.provision({
        merchantOrderId: id, amount: order.amount, orderId: String(fields.Result_OrderId ?? ""),
        md: fields.Result_MD, okUrl, failUrl,
      });
    } catch (error) {
      // The bank may or may not have taken the money. Reception checks the POS portal.
      console.warn("CHECK POS PORTAL, no provision answer", id, safeText(error?.message), safeText(error?.cause?.code));
      setStatus.run("unknown", null, null, "provision answer missing", id);
      return reply("processing");
    }
    setStatus.run(result.approved ? "captured" : "failed", result.approved ? String(fields.Result_OrderId) : null,
      result.code, result.message, id);
    return reply(result.approved ? "paid" : "failed");
  }
  return { offer, view, start, complete };
}

// Long digit runs are masked in case the bank echoes a card or account number.
const safeText = (text) => (typeof text === "string" && text
  ? text.replace(/[^\p{L}\p{N} .,:;()'/-]/gu, "").replace(/\d(?:[ -]?\d){7,}/g, "****").slice(0, 160) : null);

// The reason comes either as plain fields or inside a URL-encoded AuthenticationResponse XML.
function refusal(fields) {
  const plain = (name) => Object.entries(fields).find(([k]) => k.toLowerCase().replace(/^result_/, "") === name)?.[1];
  let xml = plain("authenticationresponse") || "";
  if (/%3c/i.test(xml)) { try { xml = decodeURIComponent(xml.replace(/\+/g, " ")); } catch { xml = ""; } }
  const tag = (name) => xml.match(new RegExp("<" + name + ">([^<]{1,300})</" + name + ">", "i"))?.[1];
  const code = plain("responsecode") || tag("ResponseCode");
  return {
    code: /^[\w-]{1,40}$/.test(code || "") ? code : null,
    message: safeText(plain("responsemessage") || plain("errormessage") || tag("ResponseMessage")),
  };
}

function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

// Checks shape only. The bank decides whether the card is good.
function validCard(card, today = new Date()) {
  if (!card || typeof card.number !== "string" || !/^\d{12,19}$/.test(card.number) || !luhn(card.number)) return false;
  if (typeof card.holder !== "string" || !/^[\p{L} .'-]{2,45}$/u.test(card.holder.trim())) return false;
  if (!/^(0[1-9]|1[0-2])$/.test(card.month || "") || !/^\d{2}$/.test(card.year || "")) return false;
  if (!/^\d{3,4}$/.test(card.cvv || "")) return false;
  const year = 2000 + Number(card.year), month = Number(card.month);
  const current = today.getUTCFullYear() * 12 + today.getUTCMonth() + 1;
  return year * 12 + month >= current && year <= today.getUTCFullYear() + 20;
}

module.exports = { paths, splitPayment, hostedGateway, kuveytTurkCheckout, validCard };
