"use strict";
// Server-rendered card page and result pages for Kuveyt Türk payments.
// No scripts: the card form is plain HTML posted to our own server, with a strict CSP.
const copy = {
  tr: {
    title: "Çevrim içi ödeme", reservation: "Rezervasyon no", choose: "Ödeme seçin",
    full: "Konaklamanın tamamı", first_night: "İlk gece", balance: "Kalan tutar otelde ödenir",
    holder: "Kart üzerindeki ad", number: "Kart numarası", expiry: "Son kullanma (AA / YY)", cvv: "Güvenlik kodu",
    pay: "Kuveyt Türk 3D Secure ile öde", secure: "Kart bilgileriniz saklanmaz. Onay için bankanızın 3D Secure ekranına yönlendirilirsiniz.",
    paid: "Ödemeniz alındı", failed: "Ödeme tamamlanmadı", retry: "Tekrar deneyin veya ödemeyi otelde yapın.",
    processing: "Ödemeniz kontrol ediliyor", processingHelp: "Tekrar ödeme yapmayın. Resepsiyon bankayla kontrol edip size dönecek.",
    expired: "Bu ödeme bağlantısının süresi doldu", expiredHelp: "Rezervasyonunuz geçerli. Ödemeyi otelde yapabilirsiniz.",
    invalid: "Kart bilgilerini kontrol edin", limit: "Çok fazla deneme yapıldı. Ödemeyi otelde yapabilirsiniz.",
    pendingNote: "Odanız henüz kesinleşmedi. Ödemenizden sonra resepsiyon rezervasyonunuzu onaylayıp size haber verir. Onaylayamazsak ödediğiniz tutarın tamamını iade ederiz.",
    pendingPaid: "Odanız henüz kesinleşmedi. Resepsiyon rezervasyonunuzu onaylayıp size haber verecek. Onaylayamazsak ödediğiniz tutarın tamamını iade ederiz.",
    pendingDesk: "Odanız henüz kesinleşmedi. Rezervasyonunuzu tamamlamak için resepsiyona yazın.",
    home: "Ana sayfaya dön", again: "Tekrar dene", reception: "Resepsiyon: +90 552 151 00 12",
  },
  en: {
    title: "Online payment", reservation: "Reservation no", choose: "Choose what to pay",
    full: "The whole stay", first_night: "The first night", balance: "The rest is paid at the hotel",
    holder: "Name on card", number: "Card number", expiry: "Expiry (MM / YY)", cvv: "Security code",
    pay: "Pay with Kuveyt Türk 3D Secure", secure: "We don't keep your card details. Your bank's 3D Secure screen opens next.",
    paid: "Your payment went through", failed: "The payment didn't go through", retry: "You can try again or pay at the hotel.",
    processing: "We're checking your payment", processingHelp: "Please don't pay again. Reception will check with the bank and get back to you.",
    expired: "This payment link has expired", expiredHelp: "Your reservation stands. You can pay at the hotel.",
    invalid: "Please check the card details", limit: "Too many tries. You can pay at the hotel.",
    pendingNote: "Your room isn't confirmed yet. After you pay, reception will confirm your booking and let you know. If we can't confirm it, we'll refund everything you paid.",
    pendingPaid: "Your room isn't confirmed yet. Reception will confirm your booking and let you know. If we can't confirm it, we'll refund everything you paid.",
    pendingDesk: "Your room isn't confirmed yet. Please message reception to complete your booking.",
    home: "Back to the home page", again: "Try again", reception: "Reception: +90 552 151 00 12",
  },
  ar: {
    title: "الدفع الإلكتروني", reservation: "رقم الحجز", choose: "اختر المبلغ",
    full: "كامل الإقامة", first_night: "الليلة الأولى", balance: "يُدفع الباقي في الفندق",
    holder: "الاسم على البطاقة", number: "رقم البطاقة", expiry: "تاريخ الانتهاء (شهر / سنة)", cvv: "رمز الأمان",
    pay: "ادفع عبر 3D Secure من كويت ترك", secure: "لا نحتفظ ببيانات بطاقتك. ستنتقل بعدها إلى شاشة 3D Secure الخاصة ببنكك.",
    paid: "تم استلام الدفع", failed: "لم يكتمل الدفع", retry: "يمكنك المحاولة مرة أخرى أو الدفع في الفندق.",
    processing: "نراجع عملية الدفع", processingHelp: "من فضلك لا تدفع مرة أخرى. سيتواصل معك الاستقبال بعد المراجعة مع البنك.",
    expired: "انتهت صلاحية رابط الدفع", expiredHelp: "حجزك قائم. يمكنك الدفع في الفندق.",
    invalid: "تحقق من بيانات البطاقة", limit: "محاولات كثيرة. يمكنك الدفع في الفندق.",
    pendingNote: "غرفتك لم تتأكد بعد. بعد الدفع سيؤكد الاستقبال حجزك ويبلغك. إذا تعذّر التأكيد، نعيد لك كامل المبلغ المدفوع.",
    pendingPaid: "غرفتك لم تتأكد بعد. سيؤكد الاستقبال حجزك ويبلغك. إذا تعذّر التأكيد، نعيد لك كامل المبلغ المدفوع.",
    pendingDesk: "غرفتك لم تتأكد بعد. راسل الاستقبال لإتمام الحجز.",
    home: "العودة للصفحة الرئيسية", again: "حاول مرة أخرى", reception: "الاستقبال: ‎+90 552 151 00 12",
  },
};
const words = (lang) => copy[lang] || copy.en;
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (kurus) => (kurus / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " TRY";

function shell(lang, body) {
  const w = words(lang);
  const dir = lang === "ar" || lang === "fa" ? "rtl" : "ltr";
  return `<!doctype html><html lang="${copy[lang] ? lang : "en"}" dir="${dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${w.title} · Pelit Park Hotel</title><style>
body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f6f3ee;color:#222}main{max-width:28rem;margin:2rem auto;padding:1.5rem;background:#fff;border-radius:12px}
h1{font-size:1.4rem;margin:0 0 .5rem}label{display:block;margin:.8rem 0 .2rem;font-weight:600}input[type=text]{box-sizing:border-box;width:100%;padding:.6rem;font:inherit;border:1px solid #bbb;border-radius:8px}
.row{display:flex;gap:.8rem}.row>div{flex:1}fieldset{border:1px solid #ddd;border-radius:8px;margin:1rem 0}.plan{font-weight:400}
button,.cta{display:block;box-sizing:border-box;width:100%;margin-top:1.2rem;padding:.8rem;font:inherit;font-weight:600;color:#fff;background:#1e5b3f;border:0;border-radius:8px;text-align:center;text-decoration:none}
.note{color:#555;font-size:.9rem}.pending{padding:.8rem;background:#fff4d6;border-radius:8px}.err{color:#a40000;font-weight:600}</style></head><body><main>${body}</main></body></html>`;
}

function payForm(state, { token, error } = {}) {
  const w = words(state.lang);
  const plans = state.options.map((o, i) => `<label class="plan"><input type="radio" name="plan" value="${escape(o.plan)}"${i === state.options.length - 1 ? " checked" : ""} required>
    ${w[o.plan]}: <bdi dir="ltr">${money(o.now)}</bdi>${o.atHotel ? ` · ${w.balance}: <bdi dir="ltr">${money(o.atHotel)}</bdi>` : ""}</label>`).join("");
  return shell(state.lang, `<h1>${w.title}</h1><p>${w.reservation} <bdi dir="ltr">${escape(state.reference)}</bdi></p>
${state.roomPending ? `<p class="pending">${w.pendingNote}</p>` : ""}
${error ? `<p class="err" role="alert">${w[error] || w.failed}</p>` : ""}
<form method="post" action="/api/payments/start" autocomplete="on">
<input type="hidden" name="token" value="${escape(token)}">
<fieldset><legend>${w.choose}</legend>${plans}</fieldset>
<label for="holder">${w.holder}</label><input type="text" id="holder" name="holder" autocomplete="cc-name" maxlength="45" required>
<label for="number">${w.number}</label><input type="text" id="number" name="number" inputmode="numeric" autocomplete="cc-number" maxlength="23" pattern="[0-9 ]{12,23}" required dir="ltr">
<div class="row"><div><label for="month">${w.expiry}</label><div class="row">
<input type="text" id="month" name="month" inputmode="numeric" autocomplete="cc-exp-month" maxlength="2" pattern="(0[1-9]|1[0-2])" placeholder="MM" required dir="ltr">
<input type="text" name="year" inputmode="numeric" autocomplete="cc-exp-year" maxlength="2" pattern="[0-9]{2}" placeholder="YY" aria-label="YY" required dir="ltr"></div></div>
<div><label for="cvv">${w.cvv}</label><input type="text" id="cvv" name="cvv" inputmode="numeric" autocomplete="cc-csc" maxlength="4" pattern="[0-9]{3,4}" required dir="ltr"></div></div>
<button type="submit">${w.pay}</button><p class="note">${w.secure}</p></form>`);
}

function resultPage(state) {
  const w = words(state.lang);
  const title = { paid: w.paid, processing: w.processing, expired: w.expired, limit: w.failed }[state.status] || w.failed;
  // An offer has no room and no pay-at-hotel fallback, so it never uses the usual wording.
  const help = state.roomPending
    ? { paid: w.pendingPaid, processing: w.processingHelp + " " + w.pendingPaid }[state.status] ?? w.pendingDesk
    : { paid: "", processing: w.processingHelp, expired: w.expiredHelp, limit: w.limit }[state.status] ?? w.retry;
  const home = state.lang && state.lang !== "tr" && copy[state.lang] ? "/" + state.lang + "/" : "/";
  const order = state.order;
  return shell(state.lang, `<h1>${title}</h1>
${state.reference ? `<p>${w.reservation} <bdi dir="ltr">${escape(state.reference)}</bdi></p>` : ""}
${state.status === "paid" && order ? `<p><bdi dir="ltr">${money(order.amount)}</bdi>${order.balance ? ` · ${w.balance}: <bdi dir="ltr">${money(order.balance)}</bdi>` : ""}</p>` : ""}
${help ? `<p>${help}</p>` : ""}<p class="note">${w.reception}</p>
${state.retry ? `<a class="cta" href="${escape(state.retry)}">${w.again}</a>` : ""}<a class="cta" href="${home}">${w.home}</a>`);
}

module.exports = { payForm, resultPage };
