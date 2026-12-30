"use strict";
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { bookingConfig } = require("./lib/booking-config");
const { createProvider } = require("../supabase/functions/_shared/elektra-booking.mjs");
const { bookingService } = require("../supabase/functions/_shared/booking-service.mjs");
const { profileRoutes } = require("./lib/booking-profiles");
const { paths: paymentPaths } = require("./lib/payment-gateway");

const root = path.resolve(__dirname, "..");
const types = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json",
};

function createServer(service, origin) {
  const allowed = new URL(origin);
  const local = allowed.hostname === "127.0.0.1";
  const profiles = profileRoutes(allowed.origin);
  if (!local && allowed.protocol !== "https:") throw new Error("Use HTTPS for public bookings.");
  const limits = new Map();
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
    // Reserved for the acquiring bank. Do not acknowledge callbacks or
    // interpret the browser return as evidence of a payment.
    if (Object.values(paymentPaths).includes(url.pathname)) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "online_payments_disabled" }));
      return;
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
      const id = req.socket.remoteAddress + url.pathname;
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
        !/^\/assets\/[\w./-]+$/.test(file) && !["/styles.css", "/main.js", "/language.js"].includes(file)) return fail(404);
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
  const server = createServer(bookingService(createProvider(config), live), origin);
  server.listen(port, "127.0.0.1", () => {
    console.log(origin + "/#booking — " + (live ? "LIVE bookings" : "Live rates / preview only. No reservations sent."));
  });
}
module.exports = { createServer };
