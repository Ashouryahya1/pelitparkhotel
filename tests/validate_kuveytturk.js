"use strict";
// Kuveyt Türk 3D Secure flow against a simulated bank. No real card, money or credentials.
const assert = require("node:assert/strict");
const http = require("node:http");
const { DatabaseSync } = require("node:sqlite");
const { bankReachable, hashData, kuveytTurkConfig, kuveytTurkClient, endpoints } = require("../tools/lib/kuveytturk-pos");
const { kuveytTurkCheckout, validCard, paths } = require("../tools/lib/payment-gateway");
const { createServer, withPayments } = require("../tools/booking-server");
const { payForm, resultPage } = require("../tools/lib/payment-pages");

// Vectors produced by KTPayConfig::get_hash_data in the bank's own WooCommerce module.
assert.equal(hashData("496PP1-110000https://h/okhttps://h/failapitest", "api123"),
  "6QuIcNdoI0OEjt8FMMX8DpUY14y7cwATQg3NOZwu7yEDK87TzE2LwHL2irXOsMIL8m2daQ4uvZVarHdrECcORQ==");
assert.equal(hashData("1024PP7-2550apiuser", "Şifre!ğ1"),
  "78Nqd3r6Ov2/aSuKnaHkBku52TAQCKcIEOugTYqccRZbc+GczYDerHrr2a7L0nXs4DynOIOtBZpLm+RjrqHwoQ==");

assert.equal(kuveytTurkConfig({}), null);
assert.throws(() => kuveytTurkConfig({ KT_MERCHANT_ID: "1" }), /KT_POS_ENV/);
assert.throws(() => kuveytTurkConfig({ KT_POS_ENV: "LIVE", KT_MERCHANT_ID: "1", KT_CUSTOMER_ID: "2", KT_API_USERNAME: "u", KT_API_PASSWORD: "p" }));
const config = kuveytTurkConfig({ KT_POS_ENV: "TEST", KT_MERCHANT_ID: "496", KT_CUSTOMER_ID: "400235", KT_API_USERNAME: "apitest", KT_API_PASSWORD: "api123" });

const card = { holder: "Test Guest", number: "4111111111111111", month: "12", year: "30", cvv: "123" };
const today = new Date("2026-12-31T12:00:00Z");
assert(validCard(card, today));
assert(!validCard({ ...card, number: "4111111111111112" }, today));
assert(!validCard({ ...card, month: "13" }, today));
assert(!validCard({ ...card, year: "26", month: "11" }, today));
assert(validCard({ ...card, year: "26", month: "12" }, today));
assert(!validCard({ ...card, cvv: "12" }, today));
assert(!validCard({ ...card, holder: "<script>" }, today));

// Simulated KTPay endpoints. Records each call so the tests can check what reached the bank.
function fakeBank({ approve = true, refuse = false } = {}) {
  const calls = [];
  async function request(url, init) {
    const body = JSON.parse(init.body);
    calls.push({ url, body });
    if (url === endpoints.TEST.payment) {
      if (refuse) return new Response(JSON.stringify({ Success: false, ResponseCode: "MetaDataNotFound", ResponseMessage: "Kart <b>geçersiz</b>" }));
      return new Response('<html><body onload="document.forms[0].submit()"><form action="https://acs.invalid/3d" method="post"><input name="PaReq"></form></body></html>');
    }
    if (url === endpoints.TEST.provision) {
      return Response.json({ ResponseCode: approve ? "00" : "51", ResponseMessage: approve ? "Onaylandı" : "Yetersiz bakiye", MerchantOrderId: body.merchantOrderId });
    }
    throw new Error("unexpected " + url);
  }
  return { calls, request };
}

const options = [
  { plan: "first_night", currency: "TRY", total: 800000, now: 245050, atHotel: 554950 },
  { plan: "full", currency: "TRY", total: 800000, now: 800000, atHotel: 0 },
];

async function testCheckout() {
  const bank = fakeBank();
  const db = new DatabaseSync(":memory:");
  let clock = Date.parse("2026-12-31T12:00:00Z");
  const checkout = kuveytTurkCheckout(db, kuveytTurkClient(config, bank.request), "https://hotel.invalid", () => clock);
  assert.throws(() => kuveytTurkCheckout(db, {}, "http://hotel.invalid"), /HTTPS/);
  assert.equal(checkout.offer("abc", "tr", options), null);
  const token = checkout.offer("123456", "en", options);
  assert.equal(checkout.offer("123456", "en", [options[1]]), token, "one offer per reservation");
  assert.equal(checkout.view(token).status, "open");
  assert.equal(checkout.view("nope").status, "missing");

  assert.equal((await checkout.start(token, "full", { ...card, number: "123" }, "203.0.113.5")).status, "invalid");
  assert.equal((await checkout.start(token, "deposit", card, "203.0.113.5")).status, "invalid");
  assert.equal(bank.calls.length, 0, "bad input never reaches the bank");

  const first = await checkout.start(token, "first_night", card, "203.0.113.5");
  assert.equal(first.status, "redirect");
  assert.match(first.html, /acs\.invalid/);
  const sent = bank.calls[0].body;
  assert.equal(sent.amount, "245050", "server-side amount in kuruş");
  assert.equal(sent.currency, "0949");
  assert.equal(sent.merchantId, 496);
  assert.equal(sent.merchantOrderId, "PP123456-1");
  assert.equal(sent.successUrl, "https://hotel.invalid" + paths.success);
  assert.equal(sent.hashData, hashData("496PP123456-1245050https://hotel.invalid" + paths.success +
    "https://hotel.invalid" + paths.failure + "?t=" + token + "apitest", "api123"));
  assert.equal(sent.card.cardNumber, card.number);
  assert(!JSON.stringify(db.prepare("SELECT * FROM kt_orders").all()).includes(card.number), "no card in the ledger");

  // A newer attempt makes the first 3D page unusable.
  const second = await checkout.start(token, "full", card, "203.0.113.5");
  assert.equal(second.status, "redirect");
  const stale = await checkout.complete(true, { Result_MerchantOrderId: "PP123456-1", Result_OrderId: "777", Result_MD: "md" });
  assert.equal(stale.status, "failed");
  assert.equal(bank.calls.filter((c) => c.url === endpoints.TEST.provision).length, 0);

  assert.equal((await checkout.complete(true, { Result_MerchantOrderId: "PP999-1" })).status, "missing");
  const paid = await checkout.complete(true, { Result_MerchantOrderId: "PP123456-2", Result_OrderId: "778", Result_MD: "md-2", Amount: "1" });
  assert.equal(paid.status, "paid");
  const provision = bank.calls.at(-1).body;
  assert.equal(provision.amount, "800000", "stored amount, never the posted one");
  assert.equal(provision.md, "md-2");
  assert.equal(provision.orderId, "778");
  assert.equal(provision.hashData, hashData("496PP123456-2800000apitest", "api123"));

  // Replays and later attempts never charge twice.
  const replay = await checkout.complete(true, { Result_MerchantOrderId: "PP123456-2", Result_OrderId: "778", Result_MD: "md-2" });
  assert.equal(replay.status, "paid");
  assert.equal(bank.calls.filter((c) => c.url === endpoints.TEST.provision).length, 1);
  assert.equal(checkout.view(token).status, "paid");
  assert.equal((await checkout.start(token, "full", card, "203.0.113.5")).status, "paid");

  // Expiry.
  const late = checkout.offer("222", "tr", options);
  clock += 61 * 60000;
  assert.equal(checkout.view(late).status, "expired");
  assert.equal((await checkout.start(late, "full", card, "203.0.113.5")).status, "expired");
}

async function testRefusals() {
  const refused = fakeBank({ refuse: true });
  const db = new DatabaseSync(":memory:");
  const checkout = kuveytTurkCheckout(db, kuveytTurkClient(config, refused.request), "https://hotel.invalid");
  const token = checkout.offer("333", "tr", options);
  assert.equal((await checkout.start(token, "full", card, "203.0.113.5")).status, "declined");
  const row = db.prepare("SELECT status, bank_code, bank_message FROM kt_orders").get();
  assert.equal(row.status, "failed");
  assert.equal(row.bank_code, "MetaDataNotFound");
  assert.equal(row.bank_message, "payment refused");
  assert.equal(checkout.view(token).status, "open", "the guest can try again");

  const declined = fakeBank({ approve: false });
  const db2 = new DatabaseSync(":memory:");
  const second = kuveytTurkCheckout(db2, kuveytTurkClient(config, declined.request), "https://hotel.invalid");
  const t2 = second.offer("444", "ar", options);
  await second.start(t2, "full", card, "203.0.113.5");
  assert.equal((await second.complete(true, { Result_MerchantOrderId: "PP444-1", Result_OrderId: "9", Result_MD: "m" })).status, "failed");
  assert.equal(second.view(t2).status, "open");
  // A failure return never calls provision.
  await second.start(t2, "full", card, "203.0.113.5");
  assert.equal((await second.complete(false, { Result_MerchantOrderId: "PP444-2", ResponseMessage: "İptal" })).status, "failed");
  assert.equal(declined.calls.filter((c) => c.url === endpoints.TEST.provision).length, 1);

  // The bank may leave out the order number or wrap the reason in XML.
  const start4 = async () => { await second.start(t2, "full", card, "203.0.113.5"); };
  const row4 = (id) => db2.prepare("SELECT status, bank_code, bank_message FROM kt_orders WHERE id=?").get(id);
  const warn = console.warn, notes = [];
  console.warn = (...args) => notes.push(args.join(" "));
  try {
    await start4();
    const reply = await second.complete(false, { ResponseCode: "IPError", ResponseMessage: "Kart 4111 1111 1111 1111 red", Secret: "x9y8" }, t2);
    assert.equal(reply.reference, "444");
    assert.equal(row4("PP444-3").bank_code, "IPError");
    assert.equal(row4("PP444-3").bank_message, "3D Secure refused");
    await start4();
    await second.complete(false, { AuthenticationResponse: encodeURIComponent("<R><ResponseCode>HashDataError</ResponseCode><ResponseMessage>Hatalı</ResponseMessage></R>") }, t2);
    assert.equal(row4("PP444-4").bank_code, "HashDataError");
    assert.equal((await second.complete(false, { ResponseMessage: "x" }, null)).status, "missing");
  } finally { console.warn = warn; }
  assert.match(notes[0], /PP444-3 IPError$/);
  assert(!/4111|x9y8|Kart|Hatalı|Secret|ResponseMessage/.test(notes.join()), "no posted values in the log");

  // A lost provision answer is left for reception, never retried.
  const db3 = new DatabaseSync(":memory:");
  let provisions = 0;
  const flaky = kuveytTurkCheckout(db3, {
    startPayment: async () => ({ status: "redirect", html: "<form></form>" }),
    provision: async () => { provisions++; throw new Error("timeout"); },
  }, "https://hotel.invalid");
  const t3 = flaky.offer("555", "tr", options);
  await flaky.start(t3, "full", card, "203.0.113.5");
  assert.equal((await flaky.complete(true, { Result_MerchantOrderId: "PP555-1", Result_OrderId: "1", Result_MD: "m" })).status, "processing");
  assert.equal((await flaky.complete(true, { Result_MerchantOrderId: "PP555-1", Result_OrderId: "1", Result_MD: "m" })).status, "processing");
  assert.equal(provisions, 1);
  assert.equal(flaky.view(t3).status, "processing");
  assert.equal((await flaky.start(t3, "full", card, "203.0.113.5")).status, "processing");
}

async function testServer() {
  const bank = fakeBank();
  const db = new DatabaseSync(":memory:");
  const server0 = http.createServer();
  await new Promise((r) => server0.listen(0, "127.0.0.1", r));
  const port = server0.address().port;
  server0.close();
  const origin = "http://127.0.0.1:" + port;
  const checkout = kuveytTurkCheckout(db, kuveytTurkClient(config, bank.request), origin);
  const stay = { from: "2027-03-01", to: "2027-03-04", adults: 2, ages: [], lang: "tr" };
  const rate = { offer: { total: 8000, refundable: true }, nightlyNet: [2450.50, 2720.25, 2829.25] };
  const saved = { status: "confirmed", reference: "987654", confirmation: { verified: true }, checkoutRate: rate };
  const store = { load: async () => ({ stay, rates: [{ offer: { total: 7 } }, rate], result: Promise.resolve(saved) }) };
  const service = withPayments({
    search: async () => ({ status: "ready" }),
    confirm: async (input) => input.ticket === "bad" ? { status: "unknown" }
      : { status: "confirmed", reference: "987654", confirmation: { verified: true }, payment: { total: 800000 } },
    status: async () => ({ status: "confirmed", reference: "987654", confirmation: { verified: true }, payment: { total: 800000 } }),
  }, store, checkout);
  assert.equal((await service.confirm({ ticket: "bad", index: 0 })).onlinePayment, undefined);
  const confirmed = await service.confirm({ ticket: "t", index: 0 });
  assert.match(confirmed.onlinePayment.url, /^\/api\/payments\/pay\?token=[\da-f-]{36}$/);

  assert.deepEqual((await service.status({ ticket: "t" })).onlinePayment, confirmed.onlinePayment);
  assert.equal(checkout.view(confirmed.onlinePayment.url.split("=")[1]).options[0].total, 800000);
  const server = createServer(service, origin, { checkout });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  async function call(method, path, body, headers = {}) {
    return new Promise((resolve, reject) => {
      const request = http.request({ host: "127.0.0.1", port, path, method, agent: false,
        headers: { host: "127.0.0.1:" + port, ...headers } }, (res) => {
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (c) => { text += c; });
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
      });
      request.on("error", reject);
      request.end(body);
    });
  }
  const form = { "content-type": "application/x-www-form-urlencoded" };
  try {
    const page = await call("GET", confirmed.onlinePayment.url);
    assert.equal(page.status, 200);
    assert.match(page.headers["content-security-policy"], /default-src 'none'/);
    assert(!/<script/i.test(page.text), "card page runs no script");
    assert.equal(page.headers["referrer-policy"], "same-origin", "no-referrer makes browsers send Origin: null");
    assert.match(page.text, /2\.450,50 TRY/);
    const token = new URL(origin + confirmed.onlinePayment.url).searchParams.get("token");
    const fields = new URLSearchParams({ token, plan: "first_night", holder: "Test Guest",
      number: "4111 1111 1111 1111", month: "12", year: "30", cvv: "123" }).toString();
    assert.equal((await call("POST", paths.start, fields, { ...form, origin: "https://evil.invalid" })).status, 403);
    const redirect = await call("POST", paths.start, fields, { ...form, origin });
    assert.equal(redirect.status, 200);
    assert.match(redirect.text, /acs\.invalid/);
    const back = await call("POST", paths.success, new URLSearchParams({
      Result_MerchantOrderId: "PP987654-1", Result_OrderId: "42", Result_MD: "md" }).toString(),
    { ...form, origin: "https://sanalpos.kuveytturk.com.tr" });
    assert.equal(back.status, 200);
    assert.match(back.text, /Ödemeniz alındı/);
    assert.equal((await call("POST", paths.webhook, "", form)).status, 503);
    assert.equal((await call("GET", paths.pay + "?token=missing")).status, 404);
    const proxied = createServer(service, origin, { checkout, trustProxy: true });
    server.close();
    await new Promise((r) => proxied.listen(port, "127.0.0.1", r));
    try {
      const attempt = (ip) => call("POST", paths.start, "token=x", { ...form, origin, "x-forwarded-for": ip });
      for (let i = 0; i < 10; i++) await attempt("203.0.113.1");
      assert.equal((await attempt("203.0.113.1")).status, 429);
      assert.notEqual((await attempt("203.0.113.2")).status, 429, "one guest never blocks another");
    } finally { proxied.close(); }
  } finally {
    server.close();
  }
}

async function testRedirects() {
  const order = { merchantOrderId: "PP1-1", amount: 100, okUrl: "https://h/ok", failUrl: "https://h/f", ip: "203.0.113.5", card };
  const via = (location) => {
    const calls = [];
    return { calls, client: kuveytTurkClient(config, async (url, init) => {
      calls.push({ url, init });
      return calls.length === 1 ? new Response(null, { status: 302, headers: { location, "set-cookie": "s=1; Path=/" } })
        : new Response("<html><form action='https://acs.invalid'></form></html>");
    }) };
  };
  const warn = console.warn;
  console.warn = () => {};
  try {
    const good = via("/boa.virtualpos.services/ThreeD?id=1");
    assert.equal((await good.client.startPayment(order)).status, "redirect");
    assert.equal(good.calls[1].init.body, undefined, "the card is sent once only");
    assert.equal(good.calls[1].init.headers.cookie, "s=1");
    for (const bad of ["https://evil.invalid/", "http://boatest.kuveytturk.com.tr/", "https://evilkuveytturk.com.tr/"]) {
      const other = via(bad);
      await assert.rejects(other.client.startPayment(order), /Bank redirect/);
      assert.equal(other.calls.length, 1);
    }
  } finally { console.warn = warn; }
}

async function testOffers() {
  const bank = fakeBank();
  const db = new DatabaseSync(":memory:");
  let clock = Date.now();
  const checkout = kuveytTurkCheckout(db, kuveytTurkClient(config, bank.request), "https://hotel.invalid", () => clock);
  const service = { confirm: async ({ status }) => ({ status, reference: "4321" }) };
  const open = withPayments(service, {}, checkout, { payOffers: true });
  for (const status of ["unknown","declined","not_booked","confirmed"]) {
    assert.equal((await open.confirm({ status, index: 0 })).onlinePayment, undefined);
  }
  assert.equal(checkout.offer("4321","tr",options,true), null);
  for (const id of ["4322","4323"]) {
    const token = checkout.offer(id,"tr",options);
    assert.equal((await checkout.start(token,"full",card,"203.0.113.5")).status,"redirect");
    if (id === "4322") db.prepare("UPDATE kt_offers SET room_pending=1 WHERE token=?").run(token);
    else clock += 61 * 60000;
    assert.equal(checkout.view(token).status, "expired");
    assert.equal((await checkout.complete(true, { Result_MerchantOrderId: "PP" + id + "-1", Result_OrderId:"7", Result_MD:"m" })).status,"expired");
  }
  assert.equal(bank.calls.length,2,"no provision for an expired or pending room");
  const { EventEmitter } = require("node:events");
  const offline = bankReachable(config, () => {
    const sock = new EventEmitter();
    sock.destroy = () => {};
    queueMicrotask(() => sock.emit("error", new Error("timeout")));
    return sock;
  });
  assert.equal(await offline(),false);
  const uncertain = kuveytTurkClient(config, async () => Response.json({ResponseCode:"00", MerchantOrderId:"other"}));
  await assert.rejects(uncertain.provision({merchantOrderId:"PP123-1", amount:1200, orderId:"8", md:"abc"}),/Unverified/);
  db.close();
}

async function testBookingOrigins() {
  let creates = 0;
  const origin = "https://pay.pelitparkhotel.com";
  const server = createServer({ search:async()=>({status:"ready",live:true,ticket:"internal",offers:[]}),
    confirm:async()=>{creates++;return {status:"unknown"};} }, origin);
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const call = (action, site, method="POST") => new Promise((resolve,reject)=>{
    const req=http.request({agent:false,host:"127.0.0.1",port:server.address().port,path:"/api/booking/"+action,method,
      headers:{host:new URL(origin).host,origin:site,"content-type":"application/json"}}, res=>{
      let body=""; res.on("data",s=>body+=s); res.on("end",()=>resolve({code:res.statusCode,allow:res.headers["access-control-allow-origin"],body:body&&JSON.parse(body)}));
    });
    req.on("error",reject);req.end(method==="POST"?"{}":undefined);
  });
  try {
    const site="https://pelitparkhotel.com";
    assert.equal((await call("rates","https://bad.invalid")).code,403);
    assert.equal((await call("rates",site,"OPTIONS")).code,204);
    const result=await call("rates",site);
    assert.equal(result.allow,site);
    assert.equal(result.body.ticket,"internal");
    assert.equal((await call("confirm","https://bad.invalid")).code,403);
    assert.equal(creates,0);
    assert.equal((await call("confirm",site)).body.status,"unknown");
    assert.equal(creates,1);
  } finally {server.close()}
}

(async () => {
  await testCheckout();
  await testRedirects();
  await testOffers();
  await testBookingOrigins();
  await testRefusals();
  await testServer();
  console.log("Verified Kuveyt Türk hashes, 3D Secure start, provision, replays, refusals and the card page.");
})().catch((err) => { console.error(err); process.exitCode = 1; });
