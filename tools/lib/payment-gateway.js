"use strict";
// A bank-specific adapter and a verified nightly breakdown are not yet configured.
// Amounts are integer kuruş. Never accept a transaction amount from the browser.
const { randomUUID } = require("node:crypto");
const paths = Object.freeze({
  start: "/api/payments/start", success: "/api/payments/return/success",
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
module.exports = { paths, splitPayment, hostedGateway };
