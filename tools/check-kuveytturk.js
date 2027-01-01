"use strict";
// Run from the same machine and Unix account as the website.
// No cards, provision requests, customer orders or bank response bodies in logs.
const { randomUUID } = require("node:crypto");
const { endpoints, kuveytTurkConfig, hashData } = require("./lib/kuveytturk-pos");

async function checkBank(config, request = fetch) {
  const payment = endpoints[config?.environment || "PROD"].payment;
  const host = new URL(payment).hostname;
  let stage = "network";
  try {
    // A GET can only check HTTPS. The payment action requires a POST.
    const probe = await request(payment, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(12000) });
    await probe.body?.cancel();
    const network = { host, http: probe.status };
    if (!config) return { ...network, stage: "https_only" };
    stage = "merchant";
    const merchantOrderId = "PPREAD-" + randomUUID().replaceAll("-", "");
    const { merchantId, customerId, username, password } = config;
    const response = await request(new URL("GetTransactions", payment).href, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        language: 1, merchantId, customerId, username, merchantOrderId,
        hashData: hashData(merchantId + merchantOrderId + username, password),
      }),
    });
    const reply = { ...network, queryHttp: response.status };
    if (!response.ok || !/^application\/json\b/i.test(response.headers.get("content-type") || "")) {
      await response.body?.cancel();
      return { ...reply, stage: "unexpected_response" };
    }
    const data = await response.json();
    // The bank uses a different success code for listing and for payment.
    if (data?.ResponseCode === "Successfull") return { ...reply, stage: "merchant_verified" };
    const code = data?.ResponseCode;
    return { ...reply, stage: "merchant_unverified", code:
      typeof code === "string" && /^[A-Za-z][A-Za-z_0-9-]{0,46}$|^\d{1,5}$/.test(code) ? code : null };
  } catch (e) {
    const code = e?.cause?.code || e?.code;
    const reason = ["EAI_AGAIN","ENOTFOUND"].includes(code) ? "dns" :
      /^(ERR_TLS_|CERT_|UNABLE_TO_VERIFY)/.test(code) ? "certificate" :
      ["UND_ERR_CONNECT_TIMEOUT","ETIMEDOUT","ECONNREFUSED","ENETUNREACH","EHOSTUNREACH"].includes(code) ? "connection" :
      e?.name === "TimeoutError" ? "timeout" : "unavailable";
    return { host, stage, reason };
  }
}

if (require.main === module) {
  const flag = process.argv[2];
  if (!["--network","--verify-merchant"].includes(flag)) throw new Error("Choose --network or --verify-merchant");
  const config = flag === "--verify-merchant" ? kuveytTurkConfig() : null;
  if (!config && flag === "--verify-merchant") throw new Error("POS environment missing");
  checkBank(config).then(result => {
    console.log(JSON.stringify(result));
    if (result.stage !== (config ? "merchant_verified" : "https_only")) process.exitCode = 1;
  });
}
module.exports = { checkBank };
