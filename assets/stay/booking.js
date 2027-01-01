import { bookingLabels, marriageNote } from "./booking-labels.js?v=hosted27";
import { bookingDocument, documentMarkup } from "./booking-document.js?v=verified1";

const wa = "https://wa.me/905521510012";
const pictures = {
  economy: "/assets/stay/media/economy.webp", family: "/assets/stay/media/family.webp",
  deluxe: "/assets/room-1.webp", standard: "/assets/room-3.webp", twin: "/assets/room-2.webp",
};
const sizes = { economy: 15, standard: 20, deluxe: 35, twin: 40, family: 60 };
const notice = `<div class="bk-notice" lang="tr" dir="ltr" role="note"><strong>Önemli bilgi</strong> ${marriageNote}</div>`;

export function bookingPage({ stay, t, lang, locale, icon, dateLabel, nights, people, bookingUrl, iso, hasRates, production, today, guestPicker, enterBooking, leaveBooking }) {
  // Keep a ticket on the server that issued it. Only a read-only rate
  // lookup can fall back. Never resubmit a reservation across providers.
  const paymentOrigin = "https://pay.pelitparkhotel.com";
  const hotelSite = production || location.origin === paymentOrigin;
  const endpoint = production ? paymentOrigin + "/api/booking/" : "/api/booking/";
  const ratesBackup = "https://dhnstejoddejoyzhfkqi.supabase.co/functions/v1/pelit-web-booking/rates";
  async function post(action, input, signal, backup = false) {
    if (backup && action !== "rates") throw new Error("Rates only");
    const headers = { "Content-Type": "application/json" };
    if (backup) headers.apikey = "sb_publishable_SBLolV4sZX8WULS6zYCHzw_uhl2J-nw";
    const response = await fetch(backup ? ratesBackup : endpoint + action, {
      method: "POST", headers, body: JSON.stringify(input), cache: "no-store",
      credentials: "omit", referrerPolicy: "strict-origin", redirect: "error", signal,
    });
    if (!response.ok) throw new Error("Booking service unavailable");
    const data = await response.json();
    if (backup) data.checkout = "hosted";
    return data;
  }
  const b = bookingLabels(lang);
  const label = (key) => b[key] || t(key);
  const page = document.createElement("dialog");
  page.id = "pp-booking";
  page.setAttribute("aria-labelledby", "bk-title");
  page.setAttribute("data-nosnippet", "");
  document.querySelector("#picker").after(page);
  const get = (selector) => page.querySelector(selector);
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency: "TRY", currencyDisplay: "narrowSymbol" });
  const money = (n) => `<bdi dir="ltr">${formatter.format(n)}</bdi>`;
  const field = (key, auto, type = "text") => `<label class="bk-${key}">${b[key]}
    <input name="${key}" type="${type}" autocomplete="${auto}" required maxlength="${type === "tel" ? 25 : 60}"
      dir="${type === "text" ? "auto" : "ltr"}" ${type === "tel" ? 'placeholder="+90 …" inputmode="tel"' : type === "date" ? 'max="' + iso(today()) + '"' : ""}></label>`;
  const titles = `<div class="bk-titles" role="radiogroup" aria-label="${b.salutation}" aria-required="true">
    <label><input type="radio" name="title" value="mr" required><span>${b.mr}</span></label>
    <label><input type="radio" name="title" value="ms" required><span>${b.ms}</span></label>
  </div>`;
  const whatsapp = `<a href="${wa}" aria-label="WhatsApp" target="_blank" rel="noopener noreferrer">${icon("chat")}<span>WhatsApp</span></a>`;
  const mobile = matchMedia("(max-width: 850px)");
  const query = () => ({ from: iso(stay.start), to: iso(stay.end), adults: stay.adult, ages: stay.ages, lang });
  const dates = () => {
    const year = (day) => iso(day).slice(0, 4);
    const part = (day) => dateLabel(day) + (year(day) !== year(today()) &&
      (day === stay.end || year(stay.start) !== year(stay.end)) ? " " + year(day) : "");
    return `<bdi>${part(stay.start)}</bdi> – <bdi>${part(stay.end)}</bdi>`;
  };
  const duration = () => nights(stay.end - stay.start);
  const guestCount = () => people(stay.adult + stay.child);
  // Keep the booking and any unsent fields in this tab. No quote, dates,
  // personal data or payment choice crosses into the static example.
  const previewPath = (lang === "tr" ? "/" : "/" + lang + "/") + "booking/payment/";
  const previewLink = `<a class="bk-plan-link" href="${previewPath}"
    target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">
    <span>${t("previewPlans")}</span><bdi aria-hidden="true">↗</bdi></a>`;
  page.innerHTML = `
    <div class="bk-top"><div class="bk-wrap">
      <button type="button" data-do="close" aria-label="${t("close")}">${icon("close")}</button>
      <img src="/assets/logo.png" alt="Pelit Park Hotel" width="95" height="59">
      ${whatsapp}
    </div></div>
    <div class="bk-wrap bk-body">
      <div class="bk-head"><h2 id="bk-title" tabindex="-1" autofocus>${b.choose}</h2>
        <div class="bk-edits">
          <button data-do="in" aria-label="${t("dates")}"></button>
          <button data-do="guests" aria-label="${t("guests")}"></button>
        </div>
      </div>
      <div class="bk-feedback" role="status" hidden></div>
      <div class="bk-flow" hidden>
        <div class="bk-selection">
          <div class="bk-filters"></div>
          <div class="bk-list"></div>
        </div>
        <div class="bk-contact">
          <div class="bk-hosted" hidden>
            <div class="bk-contact-head">
              <button type="button" class="bk-change" data-bk="back">${icon("left")}${b.change}</button>
              <h3>${b.details}</h3>
            </div>
            <div class="bk-summary"></div>
            ${lang === "tr" ? notice : ""}
            <div class="bk-pay">
              <div class="bk-total" aria-live="polite"></div>
              <p class="bk-preview">${b.hostedNote}</p>
              <a class="bk-cta" rel="noreferrer">${b.engine}${icon("right")}</a>
            </div>
          </div>
          <form method="dialog" id="bk-form">
            <div class="bk-contact-head">
              <button type="button" class="bk-change" data-bk="back">${icon("left")}${b.change}</button>
              <h3>${b.details}</h3>
              ${titles}
            </div>
            <div class="bk-social" hidden></div>
            <div class="bk-fields">
              ${field("first", "given-name")}${field("last", "family-name")}
              ${field("birthday", "bday", "date")}${field("phone", "tel", "tel")}
            </div>
            <div class="bk-summary"></div>
            ${lang === "tr" ? notice : ""}
            <div class="bk-preview">${b.preview}</div>
            <div class="bk-error" role="alert" hidden></div>
            <div class="bk-pay">
              <div class="bk-total" aria-live="polite"></div>
              ${previewLink}
              <button type="submit" class="bk-cta"></button>
            </div>
          </form>
        </div>
        <div class="bk-continue">
          <div></div><button class="bk-cta" data-bk="continue">${b.nextStep}${icon("right")}</button>
        </div>
      </div>
    </div>`;

  let pending, selection, result, submitting = false, preferred, lastStay, completed = false, issued, statusTimer;
  const form = get("form");
  const flow = get(".bk-flow");
  const feedback = get(".bk-feedback");
  form.addEventListener("input", () => { get(".bk-error").hidden = true; });
  // Keep the selection and unsent fields in this tab when reading the information page.
  const infoLink = (section, key) =>
    `<a class="pp-info-link" href="/rezervasyon-bilgileri.html#${section}" hreflang="tr" target="_blank" rel="noopener noreferrer">${t(key)}${lang === "tr" ? "" : " (TR)"}</a>`;
  form.insertAdjacentHTML("afterbegin", infoLink("gizlilik", "privacyInfo"));
  get(".bk-pay button").insertAdjacentHTML("beforebegin",
    `<div class="pp-info-links">${infoLink("on-bilgilendirme", "preInfo")}${infoLink("mesafeli-satis", "saleTerms")}${infoLink("iptal", "cancellationInfo")}</div>
     <label class="bk-agreement"><input type="checkbox" required autocomplete="off"><span>${t("acceptTerms")}</span></label>`);
  // This control belongs to this offer only. No marketing consent or new guest fields.
  const agreement = get(".bk-agreement input");
  // A restored search may have ages only. Birth dates never go into browser storage.
  const needsBirthdays = () => hasRates && stay.child > stay.childBirthdays.length;
  function updateDates() {
    const range = get("[data-do=in]");
    range.innerHTML = `${icon("cal")}<span>${dates()}</span>${icon("down")}`;
    range.setAttribute("aria-label", t("dates") + " " + range.textContent);
    const party = get("[data-do=guests]");
    party.innerHTML = `${icon("people")}<span>${guestCount()}</span>${icon("down")}`;
    party.setAttribute("aria-label", t("guests") + " " + guestCount());
  }
  function step(details) {
    flow.classList.toggle("bk-details", details);
    get("#bk-title").textContent = details && mobile.matches ? b.details : b.choose;
    page.scrollTop = 0;
  }
  mobile.addEventListener("change", () => {
    if (!completed) step(false);
  });
  function message(html, blocking = true) {
    flow.hidden = blocking;
    feedback.hidden = !html;
    feedback.classList.toggle("bk-block", blocking);
    feedback.innerHTML = html;
  }
  function fallback(reason) {
    message(`<h3>${reason || t("book")}</h3>
      ${reason === b.empty ? `<button data-do="in">${icon("cal")}${t("dates")}</button>` : ""}
      ${reason === b.unavailable ? `<button data-bk="retry">${b.retry}</button>` : ""}
      ${lang === "tr" ? notice : ""}
      <a class="bk-cta" href="${bookingUrl(stay)}">${b.engine}${icon("right")}</a>
      ${previewLink}`);
  }
  function policy(offer) {
    return offer.refundable ? b.policy.replace("{d}", offer.days).replace("{p}", offer.penalty) : b.strict;
  }
  const find = (room, breakfast, refundable) => result.offers.find((o) =>
    o.room === room && o.breakfast === breakfast && o.refundable === refundable);
  function option(key, text, glyph) {
    const next = { ...selection, [key]: !selection[key] };
    const alt = find(next.room, next.breakfast, next.refundable);
    if (!alt && !selection[key]) return "";
    return `<button type="button" data-bk="${key}" aria-pressed="${selection[key]}" ${alt ? "" : "disabled"}>
      ${icon(glyph)}${text}<i class="bk-switch"></i></button>`;
  }
  function draw(focus) {
    agreement.checked = false;
    const { room, breakfast, refundable, total } = selection;
    // One comparable rate per room, cheapest first. Keep the chosen room on
    // screen even when another class has a lower price.
    const visible = new Map();
    for (const o of result.offers) {
      if (o.breakfast === breakfast && o.refundable === refundable && !visible.has(o.room)) visible.set(o.room, o);
    }
    get(".bk-filters").innerHTML = option("breakfast", b.meal, "coffee") + option("refundable", b.flex, "clock");
    const cheapest = Math.min(...Array.from(visible.values(), (o) => o.total));
    // A room chosen on the previous page should be visible straight away,
    // including on short mobile screens. Keep the other rooms in price order.
    const list = [...visible.values()];
    if (preferred?.room) list.sort((a, c) => Number(c.room === preferred.room) - Number(a.room === preferred.room));
    get(".bk-list").innerHTML = list.map((o) => {
      const key = o.room;
      const bed = key === "twin" ? b.singles : key === "family" ? b.suite : b.double;
      const best = visible.size > 1 && o.total === cheapest;
      return `<div class="bk-room ${key === room ? "bk-chosen" : ""}">
        <button class="bk-photo" data-photo="${key}" aria-label="${t("zoom")} · ${label(key)}">
          <img src="${pictures[key]}" alt="" decoding="async" width="180" height="124">
          ${icon("zoom")}
        </button>
        <button class="bk-select" data-room="${key}" aria-pressed="${key === room}">
          <span class="bk-name">${best ? `<small>${b.best}</small>` : ""}
            <strong>${label(key)}</strong>
            <span><bdi dir="ltr">${sizes[key]} m²</bdi> · ${bed}</span>
            ${key === "family" ? `<span>${b.stairs}</span>` : ""}
          </span>
          <span class="bk-rate">${money(o.total)}<span>${duration()}</span></span>
          <span class="bk-radio">${key === room ? icon("check") : ""}</span>
        </button>
      </div>`;
    }).join("");
    const hosted = hotelSite && result.checkout !== "direct";
    const panel = get(".bk-hosted");
    panel.hidden = !hosted;
    form.hidden = hosted;
    const summary = hosted ? panel : form;
    summary.querySelector(".bk-summary").innerHTML = `<div><strong>${label(room)}</strong><span>${duration()}</span></div>
      <p>${dates()} · ${guestCount()}</p>
      <p>${breakfast ? b.meal : b.none} · ${policy(selection)}</p>
      <p>${t("withdrawal")}</p>`;
    if (hosted) panel.querySelector("a").href = bookingUrl(stay);
    summary.querySelector(".bk-total").innerHTML = `<span>${t("dueNow")}</span><bdi dir="ltr">0 TRY</bdi>
      <span>${b.total} · ${t("dueArrival")}</span><strong>${money(total)}</strong>`;
    get(".bk-pay .bk-plan-link").href = previewPath + (refundable === true ? "" : "non-refundable/");
    get(".bk-continue div").innerHTML = `<span>${b.total} · ${duration()}</span><strong>${money(total)}</strong>
      <span>${b.arrivalPay}</span>`;
    form.querySelector(".bk-preview").hidden = result.live;
    get(".bk-pay button").textContent = result.live ? b.confirm : b.test;
    if (focus) get(focus)?.focus({ preventScroll: true });
  }
  function showRates(data, changed = false) {
    if (data.status !== "ready" || (production && data.live !== true)) return fallback(b.unavailable);
    if (!data.offers.length) return fallback(b.empty);
    result = data;
    const options = data.offers.filter((o) => !preferred?.room || o.room === preferred.room);
    const match = options.find((o) => o.breakfast === !!preferred?.breakfast && o.refundable === !!preferred?.refundable);
    selection = match || options[0] || data.offers[0];
    message(changed ? b.changed : options.length ? "" : b.other, false);
    draw();
  }
  async function refresh(force = false) {
    if (!page.open || submitting || completed) return;
    const input = query();
    if (!force && lastStay === JSON.stringify(input)) return;
    lastStay = JSON.stringify(input);
    if (selection) preferred = selection;
    pending?.abort();
    updateDates();
    step(false);
    get(".bk-error").hidden = true;
    if (!hasRates) return fallback();
    const request = pending = new AbortController();
    message(`<p class="bk-loading">${b.loading}</p>`);
    try {
      let data;
      try {
        data = await post("rates", input, AbortSignal.any([request.signal, AbortSignal.timeout(9000)]));
      } catch (error) {
        if (!production || request.signal.aborted) throw error;
        data = await post("rates", input, AbortSignal.any([request.signal, AbortSignal.timeout(10000)]), true);
      }
      if (!request.signal.aborted) showRates(data, force);
    } catch {
      if (!request.signal.aborted) fallback(b.unavailable);
    }
  }

  const social = get(".bk-social");
  let popup;
  function autofill() {
    const providers = document.querySelector('meta[name="pelit-profiles"]')?.content.split(",") || [];
    for (const service of ["Google", "Facebook"]) {
      if (providers.includes(service.toLowerCase())) {
        social.hidden = false;
        social.insertAdjacentHTML("beforeend", `<button type="button" data-profile="${service.toLowerCase()}">${b.fill} · ${service}</button>`);
      }
    }
    window.addEventListener("message", (event) => {
      if (!popup || event.origin !== location.origin || event.source !== popup ||
          event.data?.type !== "pelit-profile" || !page.open || submitting || completed) return;
      popup = null;
      const profile = event.data.profile || {};
      for (const field of ["first", "last", "birthday", "phone"]) {
        if (!form.elements[field].value && typeof profile[field] === "string") {
          form.elements[field].value = profile[field];
        }
      }
      get(".bk-error").textContent = b.manual;
      get(".bk-error").hidden = false;
      form.querySelector("input:invalid")?.focus();
    });
  }
  autofill();
  page.addEventListener("click", async (event) => {
    const btn = event.target.closest("button");
    if (!btn || btn.disabled || submitting) return;
    const { bk, room, photo, profile } = btn.dataset;
    if (bk === "print" && issued) {
      window.print();
    } else if (bk === "save" && issued) {
      const current = issued;
      btn.disabled = true;
      get(".bk-save-error").hidden = true;
      try {
        const { downloadConfirmation } = await import("./booking-pdf.js?v=1");
        if (issued === current) await downloadConfirmation(current, get(".bk-top img"), () => issued === current);
      } catch {
        if (issued === current) get(".bk-save-error").hidden = false;
      } finally {
        btn.disabled = false;
      }
    } else if (profile) {
      popup = window.open("/api/profile/" + profile + "/start", "_blank", "popup,width=520,height=660");
      if (!popup) form.elements.first.focus();
    } else if (photo) {
      const lightbox = document.createElement("dialog");
      lightbox.className = "bk-zoom";
      lightbox.innerHTML = `<img alt="${label(photo)}" src="${pictures[photo]}"><button aria-label="${t("close")}">${icon("close")}</button>`;
      lightbox.onclick = () => lightbox.close();
      lightbox.onclose = () => lightbox.remove();
      page.append(lightbox);
      lightbox.showModal();
    } else if (room) {
      selection = find(room, selection.breakfast, selection.refundable);
      draw('[data-room="' + room + '"]');
    } else if (bk === "breakfast" || bk === "refundable") {
      const next = { ...selection, [bk]: !selection[bk] };
      selection = find(next.room, next.breakfast, next.refundable);
      draw('[data-bk="' + bk + '"]');
    } else if (bk === "retry") {
      lastStay = null;
      refresh();
    } else if (bk === "continue") {
      step(true);
      (form.hidden ? get(".bk-hosted a") : form.querySelector("input:invalid"))?.focus({ preventScroll: true });
    } else if (bk === "back") {
      step(false);
      get(".bk-chosen .bk-select")?.focus();
    }
  });
  // Recover a failed read using only the expiring ticket. Never poll or
  // resubmit an offer that the server has classified as not booked.
  function watchRequest(ticket, reference, lead) {
    const end = Date.now() + 15 * 60000;
    const current = () => page.open && result?.ticket === ticket && !issued && Date.now() < end;
    let delay = 4000;
    async function check() {
      if (!current()) return;
      if (!document.hidden) {
        try {
          const data = await post("status", { ticket }, AbortSignal.timeout(10000));
          if (!current() || data.status === "expired") return;
          if (data.reference === reference && (data.status === "not_booked" ||
              (data.status === "confirmed" && data.confirmation?.verified === true))) {
            finish(data, lead);
            return;
          }
        } catch { /* Leave the request number and contact link visible. */ }
        delay = Math.min(delay * 2, 30000);
      }
      if (current()) statusTimer = setTimeout(check, delay);
    }
    statusTimer = setTimeout(check, delay);
  }
  function finish(data, guest) {
    completed = true;
    page.scrollTop = 0;
    get(".bk-edits").hidden = true;
    get("#bk-title").textContent = t("book");
    const numbered = result.live && /^[1-9]\d{0,14}$/.test(data.reference);
    const ok = numbered && data.status === "confirmed" && data.confirmation?.verified === true;
    form.reset();
    stay.childBirthdays = [];
    if (numbered && !ok) {
      const failed = data.status === "not_booked";
      const text = encodeURIComponent((failed ? b.completeRequest : b.inquiry).replace("{id}", data.reference));
      message(`<h3 tabindex="-1">${failed ? b.notBooked : b.unverified}</h3>
        <strong>${b.requestNo} <bdi dir="ltr">${data.reference}</bdi></strong>
        <p>${label(selection.room)} · ${guestCount()} · ${dates()}</p>
        <p>${failed ? b.notBookedHelp : b.checkFirst}</p>
        <a class="bk-cta" href="${wa}?text=${text}" target="_blank" rel="noopener noreferrer">${icon("chat")}${b.reception} · WhatsApp</a>`);
      feedback.querySelector("h3").focus({ preventScroll: true });
      if (!failed) watchRequest(result.ticket, data.reference, { first: guest.first, last: guest.last });
      return;
    }
    // Optional prepayment on the bank's 3D Secure page. Only a same-site link the server issued.
    const payUrl = ok && /^\/api\/payments\/pay\?token=[\da-f-]{36}$/.test(data.onlinePayment?.url || "") ? (production ? paymentOrigin : "") + data.onlinePayment.url : "";
    const payLink = payUrl ? `<a class="bk-cta bk-pay-online" href="${payUrl}">${icon("check")}${b.payOnline}</a>` : "";
    if (ok) {
      // Keep the verified reference visible even if document formatting fails.
      try {
        issued = bookingDocument(data, guest, { b, t, lang, locale, nights, marriageNote });
        if (issued) {
          const html = payLink + documentMarkup(issued, b, t("close"), icon("check"));
          get("#bk-title").textContent = b.document;
          page.classList.add("bk-issued");
          message(html);
          feedback.classList.remove("bk-block");
          get("#bk-doc-title").focus({ preventScroll: true });
          return;
        }
      } catch {
        page.classList.remove("bk-issued");
        issued = null;
      }
    }
    const test = data.status === "preview";
    const state = ok ? b.confirmed : test ? b.tested : data.status === "declined" ? b.declined : b.unknown;
    message(`${ok || test ? icon("check") : ""}<h3>${state}</h3>
      ${ok ? `<strong>${b.number} <bdi>${data.reference}</bdi></strong>` : ""}
      <p>${label(selection.room)} · ${guestCount()} · ${dates()}</p>
      <p>${selection.breakfast ? b.meal : b.none} · ${policy(selection)}</p>
      <p>${b.total} ${money(selection.total)} · ${b.arrivalPay}</p>
      ${payLink}${test || ok ? `<button class="bk-cta" data-do="close">${t("close")}</button>` : whatsapp}`);
    feedback.querySelector("button,a")?.focus({ preventScroll: true });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!result || !selection || form.hidden || submitting || completed || flow.hidden) return;
    if (!agreement.checked) return agreement.reportValidity();
    if (needsBirthdays()) return guestPicker();
    const guest = Object.fromEntries(new FormData(form));
    if (stay.child) guest.childBirthdays = stay.childBirthdays;
    guest.phone = guest.phone.trim().replace(/[٠-٩]/g, (v) => v.charCodeAt(0) - 1632)
      .replace(/[۰-۹]/g, (v) => v.charCodeAt(0) - 1776);
    const valid = ["mr", "ms"].includes(guest.title) &&
      [guest.first, guest.last].every((s) => /\p{L}/u.test(s) && !/[<>\p{C}]/u.test(s)) &&
      /^\+?[\d ()-]{7,25}$/.test(guest.phone) && /^\d{7,15}$/.test(guest.phone.replace(/\D/g, "")) &&
      guest.birthday <= iso(today());
    const error = get(".bk-error");
    if (!valid) {
      error.textContent = b.invalid;
      error.hidden = false;
      return;
    }
    submitting = true;
    error.hidden = true;
    const send = get(".bk-pay button");
    send.textContent = b.busy;
    page.querySelectorAll("button:enabled, input:enabled").forEach((el) => {
      el.dataset.locked = "";
      el.disabled = true;
    });
    let data;
    try {
      data = await post("confirm", {
        ticket: result.ticket, index: result.offers.indexOf(selection), live: result.live,
        ...(result.live ? { guest } : {}),
      }, AbortSignal.timeout(45000));
    } catch {
      data = { status: result.live ? "unknown" : "unavailable" };
    } finally {
      submitting = false;
      page.querySelectorAll("[data-locked]").forEach((el) => {
        el.disabled = false;
        delete el.dataset.locked;
      });
      send.textContent = result.live ? b.confirm : b.test;
    }
    if (data.status === "invalid") {
      error.textContent = b.invalid;
      error.hidden = false;
    } else if (data.status === "changed") {
      preferred = selection;
      step(false);
      showRates(data.replacement, true);
    } else if (["unavailable", "expired"].includes(data.status)) {
      refresh(true);
    } else finish(data, guest);
  });

  page.addEventListener("cancel", (event) => {
    if (submitting) event.preventDefault();
    else if (mobile.matches && flow.classList.contains("bk-details") && !completed) {
      event.preventDefault();
      step(false);
    }
  });
  page.addEventListener("close", () => {
    pending?.abort();
    clearTimeout(statusTimer);
    form.reset();
    issued = null;
    feedback.replaceChildren();
    page.classList.remove("bk-issued");
    stay.childBirthdays = [];
    leaveBooking();
  });
  function open(preference) {
    if (page.open) return;
    preferred = preference;
    result = selection = lastStay = null;
    completed = false;
    get(".bk-edits").hidden = false;
    page.showModal();
    refresh();
    if (needsBirthdays()) guestPicker();
  }
  function close() {
    if (submitting) {
      enterBooking();
    } else if (page.open) page.close();
  }
  return { open, close, refresh };
}
