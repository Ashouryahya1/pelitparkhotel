const origins = new Set(["https://pelitparkhotel.com", "https://www.pelitparkhotel.com"]);
const encoder = new TextEncoder();

async function readBody(req) {
  const parts = [];
  let size = 0;
  for await (const chunk of req.body) {
    size += chunk.byteLength;
    if (size > 4096) throw new Error("Body too large");
    parts.push(chunk);
  }
  return JSON.parse(await new Blob(parts).text());
}

export function bookingHandler({ service, clientKey, salt, limit }) {
  if (!clientKey?.startsWith("sb_publishable_") || !salt) throw new Error("Booking configuration missing");
  const signingKey = crypto.subtle.importKey("raw", encoder.encode(salt),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  async function bucket(value) {
    const data = encoder.encode(Math.floor(Date.now() / 60000) + "|" + value);
    const mac = await crypto.subtle.sign("HMAC", await signingKey, data);
    return Array.from(new Uint8Array(mac), b => b.toString(16).padStart(2, "0")).join("");
  }
  return async function handle(req) {
    const origin = req.headers.get("origin");
    if (!origins.has(origin)) return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin, "Vary": "Origin",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type, apikey",
      "Access-Control-Max-Age": "600", "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };
    const reply = (status, result) => Response.json(result, { status, headers });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST" || req.headers.get("apikey") !== clientKey ||
        req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return reply(403, { status: "invalid" });
    const path = new URL(req.url).pathname;
    const search = path.endsWith("/pelit-web-booking/rates");
    const status = path.endsWith("/pelit-web-booking/status");
    if (!search && !status && !path.endsWith("/pelit-web-booking/confirm")) return reply(404, { status: "invalid" });
    let data;
    try { data = await readBody(req); } catch { return reply(400, { status: "invalid" }); }
    // The publishable project key identifies the site client, not a guest.
    // Check limits server-side. Confirmation also requires a fresh random ticket.
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    try {
      if (!await limit(await bucket((search ? "rates:" : status ? "status:" : "confirm:") + ip), search ? 50 : status ? 20 : 8))
        return reply(429, { status: "busy" });
      const result = await (search ? service.search(data) : status ? service.status(data) : service.confirm(data));
      return reply(200, result);
    } catch {
      // Never echo or log upstream errors, guest fields, or credentials.
      return reply(503, { status: search ? "unavailable" : "unknown" });
    }
  };
}
