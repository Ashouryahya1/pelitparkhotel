"use strict";
const assert = require("node:assert/strict");
const { frontOffice } = require("../supabase/functions/_shared/elektra-office.mjs");
const sample = { reference: "42", voucher: "PP-1234567890abcdef", stay: { from: "2027-02-08", to: "2027-02-09", adults: 2, ages: [] },
  rate: { ids: { "room-type-id": 99, "board-type-id": 18 } } };
const row = { ID: 42, HOTELID: 30560, VOUCHERNO: sample.voucher, CHECKIN: sample.stay.from, CHECKOUT: sample.stay.to, RESSTATEID: 8,
  ROOMTYPEID: 99, ROOMCOUNT: 1, BOARDTYPEID: 18, ADULT: 2, BABY: 0, CHD1: 0, CHD2: 0 };
async function run() {
  const creds = JSON.stringify({ hotelId: 30560, username: "pelitsales", password: "test" });
  let current = row, updates = [], login = { HotelId: 30560, UserId: 357823, LoginToken: "session" };
  const check = frontOffice(creds, async (url, req) => {
    assert.equal(url, "https://api.s07.elektraweb.com/");
    const data = JSON.parse(req.body);
    if (data.Action === "Login") return Response.json(login);
    assert.equal(data.LoginToken, "session");
    assert.equal(data.Object, "HOTEL_RES");
    if (data.Action === "Select") {
      assert.deepEqual(data.Where.map(w => w.Value), [30560, 42, sample.voucher]);
      return Response.json({ ResultSets: [Array.isArray(current) ? current : [current]] });
    }
    updates.push(data);
    return Response.json({ Success: true, RowsAffected: 1 });
  });
  for (const invalid of [{ ID: 52 }, { HOTELID: 55 }, { VOUCHERNO: "different" }, { CHECKIN: "2027-02-07" }, { ROOMCOUNT: 2 },
    { ADULT: 1 }, { CHD2: 1 }, { ROOMTYPEID: 33 }, { BOARDTYPEID: 1 }, ...[1,2,3,4,5,6,7,9,null].map(RESSTATEID=>({RESSTATEID}))]) {
    current = { ...row, ...invalid };
    assert.notEqual(await check(sample), "updated");
  }
  for (current of [[], [row, row]]) assert.notEqual(await check(sample), "updated");
  current = row;
  assert.equal(await check({ ...sample, voucher: "other" }), "identity");
  assert.equal(updates.length, 0);
  assert.equal(await check(sample), "updated");
  assert.equal(updates.length, 1);
  assert.equal(updates[0].Action, "Update");
  assert.deepEqual(updates[0].Row, { ID: 42, RESSTATEID: 2 });
  login.UserId = 0;
  assert.equal(await check(sample), "wrong_operator");
  assert.equal(updates.length, 1);
  const { hotelBookings, confirmedPlans } = require("../tools/lib/hotel-bookings");
  const confirmation = { verified: true, from: "2027-04-12", to: "2027-04-14", refundable: true };
  const payment = { total: 401200, atHotel: 401200, now: 0, currency: "TRY", firstNight: 197500 };
  const result = { status: "confirmed", reference: "789", confirmation, payment, language: "ar" };
  for (const change of [{ status: "not_booked" }, { payment: { ...payment, now: 3 } }, { confirmation: {} }, { payment: { ...payment, currency: "EUR" } }]) {
    assert.deepEqual(confirmedPlans({ ...result, ...change }), []);
  }
  assert.deepEqual(confirmedPlans(result).map(p => p.now), [197500, 401200]);
  assert.deepEqual(confirmedPlans({ ...result, confirmation: { ...confirmation, refundable: false } }).map(p => p.now), [401200]);
  let sent = [], online = true, offers = 0;
  const api = hotelBookings({
    request: async (url, req) => {
      assert.equal(req.redirect, "error");
      assert.equal(new URL(url).origin, "https://dhnstejoddejoyzhfkqi.supabase.co");
      sent.push(JSON.parse(req.body));
      return Response.json({ ...result, onlinePayment: { url: "invalid" } });
    },
    checkout: { offer(ref, language, opts) {
      offers++;
      assert.equal(ref, "789");
      assert.equal(language, "ar");
      assert.equal(opts[0].now, 197500);
      return "verified-token";
    } },
    available: async () => online,
  });
  const input = { ticket: "ticket", index: 0, live: true, reference: "456", payment: { total: 1 } };
  assert.match((await api.confirm(input)).onlinePayment.url, /verified-token$/);
  assert.deepEqual(sent[0], { ticket: "ticket", index: 0, live: true });
  online = false;
  assert.deepEqual(await api.status(input), result);
  assert.deepEqual(sent[1], { ticket: "ticket", recheck: false });
  assert.equal(offers, 1);
  console.log("Front office identity, scope and state-transition checks passed.");
}
run().catch(e => { console.error(e); process.exitCode = 1; });
