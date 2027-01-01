// Pelit Park's room-type IDs from /hotel-definitions. A new room needs a
// reviewed description and photograph before it can be offered on the site.
const rooms = new Map([
  [450804, "economy"],
  [450790, "standard"],
  [450805, "twin"],
  [450806, "deluxe"],
  [450952, "family"],
]);
// The list API returns room-code, whereas /price returns the room name.
const roomCodes = { economy: "EKO", standard: "STD", twin: "TWN", deluxe: "D-DBL", family: "AİLE" };
const api = "https://bookingapi.elektraweb.com";
const day = 86400000;

// ElektraWeb requires a numeric title for each guest. Zero is a valid choice.
function guestTitleId(title) {
  return title === "mr" ? 0 : title === "ms" ? 1 : title == null || title === "" || title === "na" ? 1 : null;
}

function hotelDay() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Istanbul",
  }).formatToParts();
  const get = (name) => parts.find((part) => part.type === name).value;
  return Date.parse([get("year"), get("month"), get("day")].join("-"));
}

const validName = (v) => typeof v === "string" && v.length <= 60 && /\p{L}/u.test(v) && !/[<>\p{C}]/u.test(v);
const validBirth = (v) => typeof v === "string" && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(v) &&
  Date.parse(v) <= hotelDay() && new Date(v).toISOString().slice(0, 10) === v;

// ElektraWeb needs the international number on the guest, independently
// of the reservation contact. Preserve foreign dial codes and trunk digits.
function guestPhone(value) {
  if (typeof value !== "string" || value.length > 25) return null;
  const input = value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
  if (!/^\+?[\d ()-]+$/.test(input)) return null;
  let number = input.replace(/[ ()-]/g, "").replace(/^00/, "+");
  // Local Turkish mobiles, and landlines with the national prefix.
  if (/^(?:5\d{9}|0[2-5]\d{9})$/.test(number)) number = "+90" + number.slice(-10);
  if (!number.startsWith("+")) number = "+" + number;
  number = number.replace(/^\+900(?=[2-5]\d{9}$)/, "+90");
  return /^\+[1-9]\d{6,14}$/.test(number) ? number : null;
}

// ElektraWeb requires one record per person. Only the contact is identified
// at booking. Reception replaces the numbered records at check-in.
function guestListFor(stay, rate, guest) {
  const phone = guestPhone(guest?.phone);
  if (!phone) return null;
  const count = stay.adults + stay.ages.length;
  // An already-open form can still send fully named companions.
  const named = guest?.companions;
  const birthdays = guest?.childBirthdays ?? [];
  if (named !== undefined) {
    if (!Array.isArray(named) || named.length !== count - 1 || guest.childBirthdays !== undefined) return null;
  } else if (!Array.isArray(birthdays) || birthdays.length !== stay.ages.length) return null;
  const list = [];
  const children = [];
  for (let i = 0; i < count; i++) {
    const provisional = i > 0 && !named;
    const person = i === 0 ? guest : named?.[i - 1];
    if (!provisional && (!validName(person?.first) || !validName(person?.last))) return null;
    const child = i >= stay.adults;
    // The API requires a numeric title even for provisional adults.
    const neutralLead=guest.title==null||guest.title===""||guest.title==="na";
    const title = child ? 2 : provisional ? (neutralLead?1:0) : guestTitleId(person.title);
    if (title === null) return null;
    const entry = provisional
      ? { "title-id": title, name: child || !neutralLead ? "Misafir" : "NONAME", surname: child || !neutralLead ? String(i + 1) : "NONAME" }
      : { "title-id": title, name: person.first.trim(), surname: person.last.trim() };
    if (i === 0) entry.phone = phone;
    if (i === 0 || child) {
      const birthday = provisional ? birthdays[i - stay.adults] : person.birthday;
      if (!validBirth(birthday)) return null;
      entry.birthday = birthday;
    }
    if (child) {
      const age = Number(stay.from.slice(0, 4)) - Number(entry.birthday.slice(0, 4)) -
        Number(entry.birthday.slice(5) > stay.from.slice(5));
      if (age !== stay.ages[i - stay.adults]) return null;
      children.push(entry);
    }
    list.push(entry);
  }
  const babies = rate.pax?.["baby-count"] ?? 0;
  if (!Number.isInteger(babies) || babies < 0 || babies > children.length) return null;
  children.sort((a, b) => b.birthday.localeCompare(a.birthday));
  for (const infant of children.slice(0, babies)) infant["title-id"] = 3;
  return list;
}

function validStay(s, today = hotelDay()) {
  const validDate = (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  return !!s && validDate(s.from) && validDate(s.to) && Date.parse(s.from) >= today &&
    s.from < s.to && Date.parse(s.to) <= today + day * 730 &&
    Number.isInteger(s.adults) && s.adults >= 1 && s.adults <= 4 &&
    Array.isArray(s.ages) && s.ages.length <= 3 &&
    s.ages.every((v) => Number.isInteger(v) && v >= 0 && v <= 12) &&
    ["tr", "ar", "en", "de", "ka", "fa", "ru", "az"].includes(s.lang);
}

function offerFor(row, stay, hotel) {
  const room = rooms.get(row["room-type-id"]);
  const nights = (Date.parse(stay.to) - Date.parse(stay.from)) / day;
  const rules = row["rate-rules"] || row;
  const stock = row["room-to-sell"] ?? row["room-tosell"];
  const available = row["availability-arr"];
  const total = row["discounted-price"] ?? row.price;
  const penalty = row["cancellation-penalty"];
  const pax = row["pax-count"];
  const board = row["board-type"];
  if (!room || row["hotel-id"] !== Number(hotel) || !["BB", "RO"].includes(board) ||
      row.currency !== "TRY" || !Number.isFinite(total) || total <= 0 ||
      (row["days-count"] != null && row["days-count"] !== nights) ||
      !Number.isInteger(stock) || stock < 1 ||
      (available != null && (!Array.isArray(available) || available.length !== nights ||
        available.some((n) => !Number.isInteger(n) || n < 1))) ||
      rules["stop-sell"] || rules["stop-sell-closed-to-arrival"] || rules["stop-sell-closed-to-departure"] ||
      rules["min-los"] > nights || (rules["max-los"] > 0 && rules["max-los"] < nights) ||
      rules["bookable-after-days"] > (Date.parse(stay.from) - hotelDay()) / day ||
      typeof penalty?.["is-refundable"] !== "boolean") return null;
  if (pax && (pax.adult !== stay.adults ||
      (pax["elder-child-count"] || 0) + (pax["younger-child-count"] || 0) +
      (pax["baby-count"] || 0) !== stay.ages.length)) return null;
  return {
    room, total, breakfast: board === "BB", refundable: penalty["is-refundable"],
    days: Number.isInteger(penalty["period-in-days"]) ? penalty["period-in-days"] : null,
    penalty: Number.isFinite(penalty["penalty-percentage"]) ? penalty["penalty-percentage"] : null,
  };
}

// ElektraWeb can echo guest values in validation errors. Keep only known
// field names and the provider's short error code, never its free text.
function rejectionInfo(http, data) {
  const code = String(data?.errorCode ?? "");
  const details = data?.errorDetails;
  const fields = [];
  const allowed = new Set([
    "guest-list", "adult-count", "elder-child-count", "younger-child-count", "baby-count",
    "contact-first-name", "contact-last-name", "contact-phone", "contact-email",
    "title-id", "name", "surname", "birthday", "phone", "nationality", "country",
    "total-price", "payment-type", "rate-type-id", "rate-code-id", "board-type-id",
    "room-type-id", "check-in", "check-out", "room-count", "voucher-no",
  ]);
  function collect(value, depth = 0) {
    if (!value || typeof value !== "object" || depth > 5) return;
    for (const [key, nested] of Object.entries(value)) {
      if (allowed.has(key)) fields.push(key);
      collect(nested, depth + 1);
    }
  }
  try { collect(typeof details === "string" ? JSON.parse(details) : details); } catch {}
  if (typeof data?.message === "string" && data.message.startsWith("guest-list's (adults and children) count doesn't match")) {
    fields.push("guest-list", "adult-count");
  }
  return { http, code: /^\d{3,5}(-[A-Z]{1,3})?$/.test(code) ? code : null, fields: [...new Set(fields)] };
}

function isOffer(record) {
  // An explicit offer blocks confirmation even when another field disagrees.
  // A false flag alone never proves an active reservation.
  return /^(?:true|1)$/i.test(String(record?.["is-offer"] ?? "").trim()) ||
    [record?.["reservation-status"], record?.status].some(value =>
      /^(?:tekl[iİ]f|offer)$/i.test(String(value ?? "").trim()));
}

// createReservation also issues IDs for offers (Teklif). Only a matching
// row in the active Reservation list is evidence of a booked room.
function matchesReservation(row, reference, voucher, stay, rate, hotel) {
  const { room, total, breakfast, refundable } = rate.offer;
  const date = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(v) ? v.slice(0, 10) : null;
  const amount = row?.["reservation-total-price"];
  const guests = row?.["guest-list"];
  return !isOffer(row) && row?.["hotel-id"] === Number(hotel) && String(row["reservation-id"]) === reference &&
    row["voucher-no"] === voucher && (!("reservation-status" in row) || row["reservation-status"] === "Reservation") &&
    date(row["check-in-date"]) === stay.from && date(row["check-out-date"]) === stay.to &&
    row["reservation-room-count"] === 1 && row["room-type"] === roomCodes[room] &&
    row["board-type"] === (breakfast ? "BB" : "RO") &&
    row["rate-type"] === (refundable ? "Refundable" : "Non-Refundable") &&
    Array.isArray(guests) && guests.length === stay.adults + stay.ages.length &&
    (!("adult-count" in row) || row["adult-count"] === stay.adults) &&
    row["reservation-currency"] === "TRY" && row["reservation-paid-price"] === 0 &&
    // ElektraWeb can round the discount separately by one kuruş.
    Number.isFinite(amount) && amount > 0 && Math.abs(Math.round(amount * 100) - Math.round(total * 100)) <= 1;
}

// Only send display fields to the browser. Never forward login responses,
// upstream error messages, inventory, commissions or the hotel's credentials.
function createProvider(config, request = fetch, onReject = () => {}) {
  if (String(config.hotel) !== "30560" || !config.secret ||
      !["key", "user", "token"].includes(config.mode)) throw new Error("Check Pelit Park Booking API settings.");
  let pending, current;
  async function login() {
    const headers = { "content-type": "application/json" };
    let body = {};
    if (config.mode === "key") headers.authorization = "Bearer " + config.secret.replace(/^Bearer +/i, "");
    if (config.mode === "token") body = { "login-token": config.secret };
    if (config.mode === "user") {
      body = { "hotel-id": Number(config.hotel), usercode: config.code, password: config.secret };
    }
    const response = await request(api + "/login", {
      method: "POST", redirect: "error", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error("Login failed");
    const data = await response.json();
    if (!data.success || typeof data.jwt !== "string" || !data.jwt) throw new Error("Missing access token");
    current = { token: data.jwt, until: Date.now() + 15 * 60000 };
    return current;
  }
  async function getSession() {
    if (current && current.until > Date.now()) return current;
    pending ??= login().finally(() => { pending = null; });
    return pending;
  }
  async function get(path, retry = true, timeout = 8000) {
    const session = await getSession();
    const response = await request(api + "/hotel/" + config.hotel + "/" + path, {
      headers: { authorization: "Bearer " + session.token }, redirect: "error", signal: AbortSignal.timeout(timeout),
    });
    if (response.status === 401 && retry) {
      if (session === current) current = null;
      return get(path, false, timeout);
    }
    if (!response.ok) throw new Error("Rate service unavailable");
    return response.json();
  }
  async function rates(stay) {
    if (!validStay(stay)) throw new Error("Invalid stay");
    const params = new URLSearchParams({
      fromdate: stay.from, todate: stay.to, adult: stay.adults, childage: stay.ages.join(","),
      currency: "TRY", nationality: "", onlybestoffer: "false",
      language: ["tr", "ar"].includes(stay.lang) ? stay.lang : "en",
    });
    const rows = await get("price/?" + params);
    if (!Array.isArray(rows)) throw new Error("Unexpected rates");
    return rows.flatMap((row) => {
      const offer = offerFor(row, stay, config.hotel);
      if (!offer) return [];
      // Do not sell a more expensive cancellation option after its deadline.
      if (offer.refundable && (offer.days == null || offer.days < 0 || offer.penalty == null ||
          (Date.parse(stay.from) - hotelDay()) / day <= offer.days)) return [];
      const keys = ["room-type-id", "rate-type-id", "rate-code-id", "board-type-id", "price-agency-id"];
      if (!keys.every((key) => Number.isSafeInteger(row[key]))) return [];
      const ids = Object.fromEntries(keys.map((key) => [key, row[key]]));
      if (stay.ages.length && !row["pax-count"]) return [];
      const nights = (Date.parse(stay.to) - Date.parse(stay.from)) / day;
      // price-arr can contain gross nightly rates, with a stay-wide discount.
      // Do not silently allocate it or use an average to charge a deposit.
      const nightlyNet = nights === 1 ? [offer.total] :
        row.price === offer.total && row["price-arr"]?.length === nights ? row["price-arr"] : null;
      return [{ offer, ids, pax: row["pax-count"], nightlyNet }];
    }).sort((a, b) => a.offer.total - b.offer.total);
  }
  async function verify(reference, voucher, stay, rate, attempts = 2) {
    const query = new URLSearchParams({
      "from-check-in": stay.from, "to-check-in": stay.to,
      "reservation-status": "Reservation", "reservation-id": reference,
    });
    // Allow for replication lag. Retry only the scoped read, never creation.
    let empty = 0;
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 450));
      try {
        const data = await get("reservation-list?" + query, attempt > 0, 3000);
        if (data?.success === false || data?.error) continue;
        const rows = Array.isArray(data) ? data : data?.["reservation-list"];
        if (!Array.isArray(rows)) continue;
        if (rows.length === 0) empty++;
        if (rows.length !== 1) continue;
        const row = rows[0];
        if (matchesReservation(row, reference, voucher, stay, rate, config.hotel)) return "confirmed";
        if (isOffer(row) && row["hotel-id"] === Number(config.hotel) &&
            String(row["reservation-id"]) === reference && row["voucher-no"] === voucher) return "not_booked";
      } catch { /* Keep the original reference for reception, including on timeout. */ }
    }
    // An empty active list does not identify the exact PMS state. Require
    // two clean reads. Timeouts and mismatches need a separate status check.
    return empty >= 2 ? "not_booked" : "unknown";
  }
  // Do not retry this POST, even on timeout. A reservation may already exist.
  async function reserve(stay, rate, guest, voucher) {
    const guests = guestListFor(stay, rate, guest);
    if (!guests) return { status: "invalid" };
    const neutralIndices = Array.from({length:stay.adults},(_,i)=>i).filter(i=>{
      const title=i===0?guest.title:guest.companions ? guest.companions[i-1]?.title : guest.title;
      return title==null||title===""||title==="na";
    });
    if(neutralIndices.length&&!config.frontOffice)return {status:"invalid"};
    const session = await getSession();
    const response = await request(api + "/hotel/" + config.hotel + "/createReservation", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { authorization: "Bearer " + session.token, "content-type": "application/json" },
      body: JSON.stringify({
        "hotel-id": Number(config.hotel), ...rate.ids, "currency-code": "TRY",
        "total-price": rate.offer.total, "room-count": 1, "adult-count": stay.adults,
        "check-in": stay.from, "check-out": stay.to,
        "guest-list": guests,
        ...(neutralIndices.length ? {"send-notification":false} : {}),
        "elder-child-count": rate.pax?.["elder-child-count"] ?? 0,
        "younger-child-count": rate.pax?.["younger-child-count"] ?? 0,
        "baby-count": rate.pax?.["baby-count"] ?? 0,
        "contact-first-name": guest.first.trim(), "contact-last-name": guest.last.trim(),
        "contact-phone": guests[0].phone,
        "voucher-no": voucher, "payment-type": 2, // Hotel API's documented unpaid value.
        "res-notes": "Pay at hotel" + (stay.ages.length ? ". Child ages: " + stay.ages.join(", ") : "") +
          (guests.length > 1 && !guest.companions ? ". Additional guest details are provisional. Update at check-in." : ""),
      }),
    });
    const data = await response.json();
    const reference = String(data?.["reservation-id"]);
    if (/^[1-9]\d{0,14}$/.test(reference)) {
      const created = response.ok && data.success === true;
      if(neutralIndices.length){
        if(!created)return {status:"unknown",reference,neutralPending:true};
        const office=await config.frontOffice({reference,voucher,stay,rate,expectedGuests:guests,neutralIndices});
        if(!["updated","neutral_verified"].includes(office))return {status:"unknown",reference,office,neutralPending:true};
        return {status:await verify(reference,voucher,stay,rate),reference,office};
      }
      const status = isOffer(data) ? "not_booked" : created ? await verify(reference, voucher, stay, rate) : "unknown";
      if (created && status === "not_booked" && config.frontOffice) {
        // The PMS lookup must identify exactly one new offer before writing.
        // Never accept the update acknowledgement as a booking confirmation.
        const office = await config.frontOffice({ reference, voucher, stay, rate });
        return { status: await verify(reference, voucher, stay, rate), reference, office };
      }
      return { status, reference };
    }
    const info = rejectionInfo(response.status, data);
    onReject(info);
    if (data?.success !== false || response.status >= 500 || data?.["reservation-id"]) return { status: "unknown" };
    return { status: "declined" };
  }
  return { rates, reserve, verify };
}
export { createProvider, offerFor, validStay, hotelDay, guestListFor, rejectionInfo, matchesReservation };
