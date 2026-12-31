"use strict";
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { bookingConfig } = require("./lib/booking-config");
const { createProvider } = require("../supabase/functions/_shared/elektra-booking.mjs");
const { bookingService, memoryStore } = require("../supabase/functions/_shared/booking-service.mjs");
const { profileRoutes } = require("./lib/booking-profiles");
const { paths: paymentPaths, kuveytTurkCheckout } = require("./lib/payment-gateway");
const { paymentOptions } = require("./lib/payment-options");
const { kuveytTurkConfig, kuveytTurkClient } = require("./lib/kuveytturk-pos");
const { payForm, resultPage } = require("./lib/payment-pages");

const root = path.resolve(__dirname, "..");
const types = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json",
  ".xml": "application/xml", ".txt": "text/plain",
};
// Public root files that GitHub Pages also serves: the reservation information page,
// search engine files and site verification pages.
const rootFiles = new Set(["/styles.css", "/main.js", "/language.js", "/rezervasyon-bilgileri.html", "/robots.txt",
  "/sitemap.xml", "/sitemap-guides.xml", "/google6071fe846796a234.html", "/yandex_7254ee40d342bb1b.html",
  "/sales/favicon.ico", "/sales/favicon.svg"]);

// Adds an online payment link to a verified confirmation. With payOffers the hotel also
// accepts payment for an ElektraWeb offer (Teklif) that reception still has to confirm. The amounts come from the
// server's own copy of the repriced stay, never from the browser.
function withPayments(service, store, checkout, { payOffers = false } = {}) {
  const nightsOf = (stay) => Math.round((Date.parse(stay.to) - Date.parse(stay.from)) / 86400000);
  async function confirm(input) {
    const result = await service.confirm(input);
    const booked = result?.status === "confirmed" && result.confirmation?.verified === true;
    const pending = payOffers && result?.status === "not_booked" && !!result.reference;
    if (!booked && !pending) return result;
    try {
      const quote = await store.load(input.ticket);
      const rate = quote?.rates?.[input.index];
      if (!rate) return result;
      const options = paymentOptions(rate, nightsOf(quote.stay), "TRY");
      const token = checkout.offer(result.reference, quote.stay.lang || "tr", options, pending);
      return token ? { ...result, onlinePayment: { url: paymentPaths.pay + "?token=" + token } } : result;
    } catch {
      // Payment is optional. The reservation stands with payment at the hotel.
      return result;
    }
  }
  return { ...service, confirm };
}

async function readForm(req, max = 8192) {
  let raw = "";
  req.setEncoding("utf8");
  for await (const part of req) {
    raw += part;
    if (raw.length > max) throw new Error("Body too large");
  }
  return Object.fromEntries(new URLSearchParams(raw));
}

function createServer(service, origin, { checkout = null, trustProxy = false } = {}) {
  const allowed = new URL(origin);
  const local = allowed.hostname === "127.0.0.1";
  const profiles = profileRoutes(allowed.origin);
  if (!local && allowed.protocol !== "https:") throw new Error("Use HTTPS for public bookings.");
  const limits = new Map();
  // Behind Caddy every connection comes from 127.0.0.1, so limits need the forwarded guest IP.
  // Caddy replaces any X-Forwarded-For value that a visitor sends.
  const clientIp = (req) => ((trustProxy && (req.headers["x-forwarded-for"] || "").split(",")[0].trim()) ||
    req.socket.remoteAddress).replace(/^::ffff:/, "");
  return http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Cache-Control", "no-store");
    const fail = (code) => { res.writeHead(code); res.end(); };
    if (req.headers.host !== allowed.host || !/^\/(?!\/)/.test(req.url)) return fail(403);
    const url = new URL(req.url, allowed);
    if (url.pathname.startsWith("/api/profile/")) {
      try { await profiles.route(req, res, url); } catch { fail(502); }
      return;
    }
    // Without Kuveyt Türk settings the payment routes stay closed. A browser return
    // is never evidence of a payment: only an approved provision call is.
    if (Object.values(paymentPaths).includes(url.pathname)) {
      if (!checkout || url.pathname === paymentPaths.webhook) {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "online_payments_disabled" }));
        return;
      }
      const page = (code, html, csp = true) => {
        const headers = { "Content-Type": "text/html; charset=utf-8", "X-Frame-Options": "DENY",
          // no-referrer would make browsers send "Origin: null" with the card form, which start rejects.
          "Referrer-Policy": csp ? "same-origin" : "strict-origin" };
        if (csp) headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
        res.writeHead(code, headers);
        res.end(html);
      };
      const retry = (state) => state.order?.token ? paymentPaths.pay + "?token=" + state.order.token : null;
      try {
        if (url.pathname === paymentPaths.pay) {
          if (req.method !== "GET") return fail(405);
          const token = url.searchParams.get("token");
          const state = checkout.view(token);
          if (state.status === "missing") return page(404, resultPage({ status: "failed" }));
          if (state.status !== "open") return page(200, resultPage(state));
          return page(200, payForm(state, { token }));
        }
        if (req.method !== "POST") return fail(405);
        if (req.headers["content-type"]?.split(";")[0] !== "application/x-www-form-urlencoded") return fail(415);
        if (url.pathname === paymentPaths.start) {
          // Only our own card page may start a payment.
          if (req.headers.origin !== allowed.origin) return fail(403);
          const minute = Math.floor(Date.now() / 60000);
          const key = clientIp(req) + paymentPaths.start;
          const count = (limits.get(key)?.minute === minute ? limits.get(key).count : 0) + 1;
          if (count > 10) return fail(429);
          limits.set(key, { minute, count });
          const form = await readForm(req);
          const card = {
            holder: (form.holder || "").trim().replace(/\s+/g, " "), number: (form.number || "").replace(/[\s-]/g, ""),
            month: (form.month || "").trim(), year: (form.year || "").trim(), cvv: (form.cvv || "").trim(),
          };
          const answer = await checkout.start(form.token, form.plan, card, clientIp(req));
          if (answer.status === "redirect") return page(200, answer.html, false);
          if (answer.status === "invalid" || answer.status === "declined" || answer.status === "unavailable") {
            const state = checkout.view(form.token);
            if (state.status === "open") return page(200, payForm(state, { token: form.token, error: answer.status === "invalid" ? "invalid" : "failed" }));
          }
          return page(200, resultPage(answer));
        }
        // Return from the bank's 3D page. The guest's browser posts these fields.
        const state = await checkout.complete(url.pathname === paymentPaths.success, await readForm(req, 65536), url.searchParams.get("t"));
        return page(200, resultPage({ ...state, retry: state.status === "failed" ? retry(state) : null }));
      } catch {
        return page(502, resultPage({ status: "processing" }));
      }
    }
    if (url.pathname.startsWith("/api/booking/")) {
      if (req.method !== "POST" || req.headers.origin !== allowed.origin ||
          req.headers["content-type"]?.split(";")[0] !== "application/json") return fail(403);
      const action = {
        "/api/booking/rates": service.search, "/api/booking/confirm": service.confirm, "/api/booking/status": service.status,
      }[url.pathname];
      if (!action) return fail(404);
      const minute = Math.floor(Date.now() / 60000);
      for (const [id, entry] of limits) if (entry.minute !== minute) limits.delete(id);
      const id = clientIp(req) + url.pathname;
      const count = (limits.get(id)?.count || 0) + 1;
      if (count > (action === service.search ? 60 : 12)) return fail(429);
      limits.set(id, { minute, count });
      let input;
      try {
        let raw = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          raw += part;
          if (raw.length > 4096) return fail(413);
        }
        input = JSON.parse(raw);
      } catch { return fail(400); }
      try {
        const result = await action(input);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(result));
      } catch { fail(502); }
      return;
    }

    // Serve only public site assets and routes. No dotfiles, dev tools, tests,
    // outputs or settings. Local preview never loads advertising scripts.
    if (req.method !== "GET" && req.method !== "HEAD") return fail(405);
    let file = url.pathname;
    if (file.endsWith("/")) file += "index.html";
    if (!/^\/(?:[a-zA-Z0-9_-]+\/)*index\.html$/.test(file) &&
        !/^\/assets\/[\w./-]+$/.test(file) && !rootFiles.has(file)) return fail(404);
    const type = types[path.extname(file)];
    if (!type || file.includes("/.") || /^\/(tools|tests|outputs|docs|node_modules|data)\//.test(file)) return fail(404);
    try {
      const target = await fs.realpath(path.join(root, file));
      if (!target.startsWith(root + path.sep)) return fail(404);
      let content = await fs.readFile(target);
      if (type === "text/html") {
        content = content.toString().replace("</head>", '<meta name="pelit-booking" content="enabled">' +
          '<meta name="pelit-profiles" content="' + profiles.enabled.join(",") + '"></head>');
        if (local) content = content.replace(/<script\b[^>]*src=["']https:\/\/www\.googletagmanager\.com[^>]*><\/script>/gi, "");
      } else res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Content-Type", type + (type.startsWith("text/") ? "; charset=utf-8" : ""));
      res.end(content);
    } catch { fail(404); }
  });
}

if (require.main === module) {
  const config = bookingConfig();
  if (!config) throw new Error("Run tools/booking-setup.ps1 or set ELEKTRA_HOTEL_ID and ELEKTRA_API_KEY on the server.");
  const port = Number(process.env.PORT || 8787);
  const origin = process.env.BOOKING_ORIGIN || "http://127.0.0.1:" + port;
  const live = process.env.BOOKING_MODE === "live";
  const store = memoryStore();
  let service = bookingService(createProvider(config), live, store);
  let checkout = null;
  const pos = kuveytTurkConfig();
  if (pos) {
    // Online payments need live reservations, HTTPS and a ledger file outside the site folder.
    const file = process.env.PAYMENT_DB && path.resolve(process.env.PAYMENT_DB);
    if (!live || !file || file.startsWith(root + path.sep)) {
      throw new Error("Kuveyt Türk payments need BOOKING_MODE=live and PAYMENT_DB outside the website folder.");
    }
    const { DatabaseSync } = require("node:sqlite");
    checkout = kuveytTurkCheckout(new DatabaseSync(file), kuveytTurkClient(pos), origin);
    service = withPayments(service, store, checkout, { payOffers: process.env.PAY_OFFERS === "1" });
  }
  const server = createServer(service, origin, { checkout, trustProxy: process.env.TRUST_PROXY === "1" });
  server.listen(port, "127.0.0.1", () => {
    console.log(origin + "/#booking — " + (live ? "LIVE bookings" : "Live rates / preview only. No reservations sent.") +
      (checkout ? " Kuveyt Türk payments ON (" + pos.environment + ")." : " Online payments off."));
  });
}
module.exports = { createServer, withPayments };
