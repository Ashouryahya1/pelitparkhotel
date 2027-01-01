"use strict";
// Kuveyt Türk Sanal POS (KTPay) 3D Secure client for the Node server.
// Follows the bank's own published module (github.com/KuveytTurk/ktpay-woocommerce):
// 1. POST the card and order to KTPay/Payment. The bank answers with an HTML page
//    that sends the guest's browser to the card issuer's 3D Secure screen.
// 2. The bank posts the guest back to OkUrl or FailUrl with Result_MD and the order IDs.
// 3. POST KTPay/Provision with Result_MD. ResponseCode "00" means the sale went through.
// The bank accepts these calls only from server IPs registered in its POS portal
// (Sanal POS > IP Adresi Tanımlama), so run this from a host with a fixed outbound IP.
// Never log the request bodies: they hold the card number and the API hash.
const { createHash, createHmac } = require("node:crypto");

const endpoints = Object.freeze({
  TEST: Object.freeze({
    payment: "https://boatest.kuveytturk.com.tr/boa.virtualpos.services/KTPay/Payment",
    provision: "https://boatest.kuveytturk.com.tr/boa.virtualpos.services/KTPay/Provision",
  }),
  PROD: Object.freeze({
    payment: "https://sanalpos.kuveytturk.com.tr/ServiceGateWay/KTPay/Payment",
    provision: "https://sanalpos.kuveytturk.com.tr/ServiceGateWay/KTPay/Provision",
  }),
});

// Same construction as KTPayConfig::get_hash_data in the bank's module.
function hashData(text, password) {
  const hashedPassword = createHash("sha1").update(password, "utf8").digest("base64");
  return createHmac("sha512", Buffer.from(hashedPassword, "utf8"))
    .update(text + hashedPassword, "utf8").digest("base64");
}

// Reads the POS settings from the server environment. Returns null when online
// payments are not configured, so the routes stay disabled.
function kuveytTurkConfig(env = process.env) {
  const { KT_POS_ENV, KT_MERCHANT_ID, KT_CUSTOMER_ID, KT_API_USERNAME, KT_API_PASSWORD } = env;
  if (!KT_MERCHANT_ID && !KT_CUSTOMER_ID && !KT_API_USERNAME && !KT_API_PASSWORD) return null;
  if (!/^\d{1,12}$/.test(KT_MERCHANT_ID || "") || !/^\d{1,12}$/.test(KT_CUSTOMER_ID || "") ||
      !KT_API_USERNAME || !KT_API_PASSWORD || !["TEST", "PROD"].includes(KT_POS_ENV)) {
    throw new Error("Set KT_POS_ENV (TEST or PROD), KT_MERCHANT_ID, KT_CUSTOMER_ID, KT_API_USERNAME and KT_API_PASSWORD.");
  }
  return {
    environment: KT_POS_ENV, merchantId: KT_MERCHANT_ID, customerId: KT_CUSTOMER_ID,
    username: KT_API_USERNAME, password: KT_API_PASSWORD,
  };
}

const validOrderId = (id) => typeof id === "string" && /^[A-Za-z0-9-]{1,40}$/.test(id);
const validAmount = (amount) => Number.isSafeInteger(amount) && amount > 0;

// Establish TLS without transmitting an order, credentials or card data.
// Cache a short-lived result for concurrent checkouts. This is a connectivity
// gate only. Merchant approval is still determined by the signed bank calls.
function bankReachable(config, connect = require("node:tls").connect) {
  const host = new URL(endpoints[config.environment].payment).hostname;
  let probe, expires = 0;
  return () => {
    if (probe && expires > Date.now()) return probe;
    expires = Date.now() + 30000;
    probe = new Promise((resolve) => {
      const socket = connect({ host, servername: host, port: 443, rejectUnauthorized: true });
      const timer = setTimeout(() => finish(false), 2800);
      function finish(ok) {
        clearTimeout(timer);
        resolve(ok);
        socket.destroy();
      }
      socket.once("secureConnect", () => finish(socket.authorized === true));
      socket.once("error", () => finish(false));
      socket.once("close", () => { clearTimeout(timer); resolve(false); });
    });
    return probe;
  };
}

function kuveytTurkClient(config, request = fetch) {
  const urls = endpoints[config?.environment];
  if (!urls) throw new Error("Unknown Kuveyt Türk environment");
  const merchantId = Number(config.merchantId);
  const customerId = Number(config.customerId);

  async function post(url, body) {
    const signal = AbortSignal.timeout(30000);
    let response = await request(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), redirect: "manual", signal,
    });
    // The bank's module follows redirects too. Stay on the bank's own HTTPS hosts and
    // never send the card again: the next request is always a plain GET.
    for (let hop = 0; hop < 3 && [301, 302, 303].includes(response.status); hop++) {
      const next = new URL(response.headers.get("location") || "", url);
      if (next.protocol !== "https:" || !/(^|\.)kuveytturk\.com\.tr$/.test(next.hostname)) {
        throw new Error("Bank redirect to " + next.hostname);
      }
      const cookie = (response.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
      console.warn("Bank redirect", response.status, next.hostname + next.pathname);
      response = await request(next.href, { redirect: "manual", signal, headers: cookie ? { cookie } : {} });
    }
    if (!response.ok) {
      const title = (await response.text().catch(() => "")).match(/<title>([^<]{1,120})/i)?.[1];
      throw new Error("Bank HTTP " + response.status + " " + (safeMessage(title) || ""));
    }
    return response.text();
  }

  // amount is integer kuruş. card = { holder, number, month, year, cvv }.
  async function startPayment({ merchantOrderId, amount, okUrl, failUrl, ip, card }) {
    if (!validOrderId(merchantOrderId) || !validAmount(amount)) throw new Error("Invalid order");
    const value = String(amount);
    const body = {
      paymentType: 1, language: 1, merchantOrderId, successUrl: okUrl, failUrl,
      merchantId, customerId, username: config.username,
      hashData: hashData(config.merchantId + merchantOrderId + value + okUrl + failUrl + config.username, config.password),
      amount: value, currency: "0949", installmentCount: 1, cardHolderIp: ip,
      customer: { ipAddress: ip },
      card: {
        cardNumber: card.number, cardHolderName: card.holder,
        expireMonth: card.month, expireYear: card.year, securityCode: card.cvv,
      },
    };
    const text = (await post(urls.payment, body)).trim();
    // The module treats a JSON answer as a refusal and anything else as the 3D page.
    if (text.startsWith("{")) {
      let data = {};
      try { data = JSON.parse(text); } catch { /* keep the generic refusal */ }
      return { status: "declined", code: safeCode(data.ResponseCode), message: safeMessage(data.ResponseMessage) };
    }
    if (!/<form[\s>]/i.test(text)) return { status: "declined", code: null, message: null };
    return { status: "redirect", html: text };
  }

  async function provision({ merchantOrderId, amount, orderId, md, okUrl, failUrl }) {
    if (!validOrderId(merchantOrderId) || !validAmount(amount) || !/^\d{1,20}$/.test(orderId || "") ||
        typeof md !== "string" || !md || md.length > 4096) throw new Error("Invalid provision");
    const value = String(amount);
    const body = {
      language: 1, merchantId: config.merchantId, customerId: config.customerId, username: config.username,
      hashData: hashData(config.merchantId + merchantOrderId + value + config.username, config.password),
      amount: value, orderId, merchantOrderId, successUrl: okUrl, failUrl, md,
    };
    const data = JSON.parse(await post(urls.provision, body));
    const sameOrder = String(data.MerchantOrderId) === merchantOrderId;
    if (!safeCode(data.ResponseCode) || (data.ResponseCode === "00" &&
        (!sameOrder || (data.Amount != null && String(data.Amount) !== value) ||
         (data.OrderId != null && String(data.OrderId) !== String(orderId))))) {
      throw new Error("Unverified bank provision response");
    }
    return {
      approved: data.ResponseCode === "00" && sameOrder,
      code: safeCode(data.ResponseCode), message: safeMessage(data.ResponseMessage),
    };
  }
  return { startPayment, provision };
}

// Bank text is shown to reception only. Keep it short and plain.
const safeCode = (code) => (typeof code === "string" && /^[\w-]{1,40}$/.test(code) ? code : null);
const safeMessage = (text) => (typeof text === "string" ? text.replace(/[^\p{L}\p{N} .,:;()'/-]/gu, "").slice(0, 160) : null);

module.exports = { bankReachable, endpoints, hashData, kuveytTurkConfig, kuveytTurkClient };
