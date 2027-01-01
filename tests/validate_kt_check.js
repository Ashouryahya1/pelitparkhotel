"use strict";
const { checkBank } = require("../tools/check-kuveytturk");
const { hashData, endpoints } = require("../tools/lib/kuveytturk-pos");
const assert = require("node:assert/strict");

async function run() {
  const cfg = { environment: "TEST", merchantId: "496", customerId: "400235", username: "example", password: "dummy" };
  let calls = [], code = "Successfull";
  const bank = async (url, init) => {
    calls.push([url, init]);
    if (init.method === "GET") return new Response("POST required", { status: 405 });
    return Response.json({ ResponseCode: code, Transactions: [{ note: "private" }] });
  };
  assert.equal((await checkBank(null, bank)).stage, "https_only");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], endpoints.PROD.payment);
  assert.equal(calls[0][1].body, undefined);
  const check = await checkBank(cfg, bank);
  assert.equal(check.stage, "merchant_verified");
  assert.equal(calls.length, 3);
  assert.equal(calls[1][0], endpoints.TEST.payment);
  assert.equal(calls[2][0], endpoints.TEST.payment.replace(/Payment$/, "GetTransactions"));
  const req = calls[2][1], body = JSON.parse(req.body);
  assert.equal(req.redirect, "error");
  assert.match(body.merchantOrderId, /^PPREAD-[a-f0-9]{32}$/);
  assert.equal(body.hashData, hashData(cfg.merchantId + body.merchantOrderId + cfg.username, cfg.password));
  assert(!/card|amount|password|dummy/i.test(req.body));
  assert(!JSON.stringify(check).includes("private"));
  code = "00";
  assert.equal((await checkBank(cfg, bank)).stage, "merchant_unverified");
  code = "private bank text";
  assert.equal((await checkBank(cfg, bank)).code, null);
  let attempts = 0;
  const denied = await checkBank(cfg, async () => {
    attempts++;
    throw new Error("bank text", { cause: { code: "UND_ERR_CONNECT_TIMEOUT" } });
  });
  assert.equal(attempts, 1);
  assert.equal(denied.stage, "network");
  assert.equal(denied.reason, "connection");
  console.log("Verified network-only and read-only KTPay merchant checks.");
}
run().catch(e => { console.error(e); process.exitCode = 1; });
