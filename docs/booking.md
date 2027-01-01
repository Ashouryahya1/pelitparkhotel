# Pelit Park Hotel booking

GitHub Pages serves the website in eight languages. The hotel’s payment host forwards rates, confirmation and status to the hotel’s booking function. Both the primary and backup use the same short-lived quote and atomic claim. The payment host alone can issue a Kuveyt Türk checkout link. No ElektraWeb credentials reach the browser.

## Production

The public website completes checkout in its own form. Errors and empty results stay on the hotel domain. Never send a guest to a third-party booking page when direct confirmation fails.

- The function in `supabase/functions/pelit-web-booking` and the Node server import the same rate, validation and reservation code from `supabase/functions/_shared`. The production endpoints under `/functions/v1/pelit-web-booking/` accept POST requests for `rates`, `confirm` and `status`.
- Use the hotel's sales project. The private `pelit_booking` schema is already provisioned. The SQL file in `supabase/migrations` is for a fresh installation with pg_cron. Avoid pushing unrelated migrations or deploying all functions.
- Configure [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets) outside Git. `PP_WEB_ELEKTRA_KEY_B64` holds the base64-encoded ElektraWeb API key. Treat it like the original secret. `PP_WEB_LIMIT_SALT` is an independent random secret. Set `PP_WEB_MODE` to `live` for direct reservations. Setting it to `preview` disables direct writes. Deploy only `pelit-web-booking` after changing function code. Keep `ELEKTRA_SALES_CREDENTIALS` only in the sales project. The function checks both the operator and hotel before using the existing front-office permissions.
- The handler checks the site origin and [publishable API key](https://supabase.com/docs/guides/functions/auth), limits requests, and requires a short-lived server-issued ticket for confirmation. A single atomic update claims the ticket across workers. Temporary records include the stay, offer IDs, prices and result. Guest names, birth date and telephone are sent to ElektraWeb only for confirmation. They are excluded from the quote store and application logs. Request limits use keyed hashes that change every minute. Cleanup runs every five minutes.
- Verify rates from the Arabic and Turkish live pages after publishing. Avoid pressing the confirmation button during routine checks. Keep test bookings in local preview unless the hotel explicitly arranges a real test.

## Local preview

Use Node 24. Run `./tools/booking-setup.ps1` with PowerShell 7 on Windows to replace the protected credentials if necessary. The setup uses Windows DPAPI for the current account and writes to `%LOCALAPPDATA%\PelitParkHotel\booking.dat`. To revoke the key, use ElektraWeb. Remove this local file to remove the local copy. Do not run the setup on a shared account.

Run `npm run booking`. The default preview at [Turkish](http://127.0.0.1:8787/#booking), [Arabic](http://127.0.0.1:8787/ar/#booking) and [English](http://127.0.0.1:8787/en/#booking) reads live TRY prices. The test button revalidates the selected rate. The guest fields stay in the browser during preview and no reservation is sent.

Run `node tests/validate_booking.js` for isolated tests, or `npm test` for the site suite. The isolated tests use a simulated hotel, payment processor and OAuth server. No real booking, social account, money movement or credentials are required.

## Booking service

- The server normalizes the phone before claiming the quote and sends it in both the reservation contact field and the first guest’s phone field. Guests can enter an international number with + or 00, or use Turkish mobile format (5xx or 05xx). Other local numbers need a country code unless they are Turkish landlines with the national prefix. Never copy the number into companion records, notes, logs, stored quotes or confirmation documents.
- [ElektraWeb Booking API for hotels](https://hotel.docs.bookingapi.elektraweb.com/) supplies the hotel user session, rooms and prices. The property ID and room mappings in `supabase/functions/_shared/elektra-booking.mjs` are specific to Pelit Park. Economy and Family use the property's room images from its ElektraWeb catalog. The other three photos come from the existing site.
- The local endpoints accept JSON POST requests to `/api/booking/rates` and `/api/booking/confirm`. A 15-minute random ticket identifies the server copy of the stay and offers. The browser supplies the ticket and offer index. The server checks the current price, board, room, cancellation terms and occupancy again before sending an unpaid reservation. A changed quote needs another explicit decision.
- The form asks only for the lead guest's title, first name, last name, birthday and phone. The server uses the quoted occupancy to supply the remaining entries as `Misafir 2`, `Misafir 3` and so on. The required numeric title for provisional adults is `0` (Mr). The reservation note reminds reception to replace the provisional names and titles with each guest's actual details at check-in. Never copy the lead guest’s personal information to another record. Previously opened forms can still send named companions.
- For a direct booking with children the guest picker asks for each child's birth date once and calculates age on arrival. Only ages are included in price searches and session storage. A reloaded search needs the birth dates again. The server checks the arrival ages against the quote and includes the original dates and child or infant titles when booking. No nationality, country, gender field, email or identity number is sent.
- Provider rejections are logged with the HTTP status, a short error code when supplied, and allowlisted field names. The application discards free-text errors and guest values. A response containing a reservation ID without a clear confirmation requires manual reconciliation.
- ElektraWeb issues IDs for both offers and bookings. A successful create triggers a read of the **Reservation** list for the exact ID and dates, with one retry for delayed visibility. Verification checks hotel, original voucher, arrival, departure, room count and code, guest count, meal plan, rate type, TRY total within one kuruş and zero paid. Only an active match can issue a confirmation.
- When a successful create explicitly identifies an offer or two clean reads return no active record, the server checks the just-created card using the hotel, voucher and ID. Only an exact state 8 match for this stay, occupancy, room and meal can be promoted to Reservation (2). It updates only the status once during the claim, then rechecks the Booking API. A status request never writes to ElektraWeb. The browser cannot target an existing card. [ElektraWeb’s conversion instructions](https://support.elektraweb.com/faq/mod-1-front-office/sss-20261230-2925) describe this status change.
- A failed read or inconsistent reservation details produce `unknown`. If a reference is available the browser checks `/status` with the original ticket while the dialog remains open. The server uses the saved reference and selected rate. The first definitive result replaces the uncertain outcome atomically. Only the outcome status and reference are logged for follow-up. Never repeat creation in response to uncertainty.
- A failed conversion cannot unlock payment or a PDF. The private outcome can retain a short stage code, with no guest data or upstream response. Never repeat a create to recover a missing response.
- Only the Turkish page displays the marriage booklet notice. It is a property instruction, with no extra checkbox.
- Guests stay on the hotel website if a rate lookup or a confirmation fails. The backup client uses the same booking function and offers payment at arrival.

## Guest confirmation

- The Edge Function attaches the issue time, stay, guest counts, room, meal plan and cancellation terms to the successful ElektraWeb result. The price is the rechecked offer in TRY, with all amounts in integer kuruş in the payment object. Replaying a ticket returns its original terms and time.
- The browser adds the lead name from the submitted form while the confirmation is open. It omits birthdays, guest phone numbers, provisional guests and provider credentials. Closing the dialog clears the document. No guest document is hosted at a public URL or emailed.
- Only a confirmed booking with a valid reference receives a document. Guests can download a single A4 PDF generated locally, or print the text version. This is a booking confirmation with payment due at check-in. It does not certify a payment or a signature. The Turkish document includes the property's marriage booklet notice.
- Check the address, phone and arrival times against `data/hotel-facts.json` when property information changes. The tests check these fields and the terms for all eight languages. The browser loads the PDF renderer only when requested.

## Provider verification

On 1 January 2027 an authorized pay-at-hotel test appeared in the active Reservation list with the original voucher, zero paid and a one-kuruş provider rounding difference. The test was cancelled immediately. A separate read verified the cancellation. Run `node tests/validate_office.js` to check the status guard and server-side payment handoff offline.

### Earlier checks

On 30 December 2026 the hotel authorized a temporary, refundable Economy request for one adult, room only. ElektraWeb rejected the first request with HTTP 400 and error `1002-R` for a missing `guest-list[0].title-id`. No reservation was created by that request. With an adult title specified, the same stay received an ID without a nationality, country, gender field or email. The request used `payment-type=2` (documented unpaid value) and the pay-at-hotel note. No card data was used.

The hotel API returned a reservation ID. We cancelled that reservation immediately, verified the matching voucher in the cancelled list and its absence in the active list, and checked that room availability returned to the original count. The recorded paid amount was zero. The reservation total was one kuruş above the price endpoint's discounted amount, consistent with subtracting the separately rounded discount. No IP-based nationality lookup is needed.

For two adults ElektraWeb rejected a partial guest list with a guest count error. Omitting the list produced `1002-R` because an array was required. A complete two-adult list and a separate request with the second entry `{"title-id":0,"name":"Misafir","surname":"2"}` both received IDs. Both were cancelled immediately. We verified two guests in each cancelled record, zero paid, no matching active reservation and restored inventory. These tests established that ElektraWeb accepted the payloads. Active status was never verified before cancellation. Child and larger party scenarios have been simulated only.

A later unpaid website request appeared in **Teklif** with an ID. In a separately authorized trial, payment type 1 also returned an ID with no matching active entry in either read before immediate cancellation. Cancellation, zero paid and restored stock were checked. Production retains the documented unpaid value.

On 30 December 2026 the hotel set Şimdi Öde Oranı to 0% for Refundable and Non-Refundable. The definitions API returned 0 for both, with pay-at-hotel enabled. A separate refundable two-adult test after the change returned an ID but neither check found a matching active reservation before immediate cancellation. The site classified the result as `not_booked`. The cancelled row matched the voucher, the paid amount was zero and inventory returned to its initial level.

[ElektraWeb's payment guidance](https://support.elektraweb.com/faq/mod-2-channel-manager/elektra-faq-1511) covers the hosted checkout. Initially that page showed only bank transfer. A later check of the same stay showed the full amount due at the hotel and displayed fields for a guarantee card. The room request form collects no card details. The separate payment page is available only for verified reservations when bank TLS is reachable. The [Update Reservation example](https://hotel.docs.bookingapi.elektraweb.com/#e2e3af33-1a75-485b-976b-8dcfbc88aaf9) includes `is-offer` with a null value. The documentation does not establish that sending false activates a booking. The website never updates an existing offer.

## Operations and alternate Node hosting

1. Use a single Node process behind HTTPS. Provide `ELEKTRA_HOTEL_ID` and `ELEKTRA_API_KEY` through the server's secret manager. Set `BOOKING_ORIGIN` to the exact public HTTPS origin and `PORT` to the internal loopback port. Forward the original Host. Route the site and its API to the same process. Avoid logging request bodies or callback parameters. Apply per-client abuse controls at the proxy. The built-in limits apply to the connecting address. If scaling horizontally, move quotes and duplicate protection to shared storage.
2. Verify the untested plans and occupancies, including child bookings, with the provider. Confirm cancellation deadlines and the provider's rounding rule before collecting any online payment. The automated suite uses simulated reservations only.
3. Review the hotel's guest data notice, reservation and cancellation terms and contact workflow with the operator. Keep the preview setting while testing. For actual reservation writes the server requires `BOOKING_MODE=live`. Restart in preview to stop new writes. No bank collection is enabled in either mode.

## Optional profile import on Node

Configure only providers approved for the hotel's app. The manual form works without cookies or a social login. Provider buttons appear only when the corresponding app ID and secret are configured on the server. Register these exact callback paths on the chosen HTTPS origin.

| Provider | Callback | Server configuration |
| --- | --- | --- |
| Google | `/api/profile/google/callback` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Facebook | `/api/profile/facebook/callback` | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |

Default authorization asks only for the basic name. If the hotel enables the [Google People API](https://developers.google.com/people/api/rest/v1/people/get) and obtains approval for the [birthday and phone scopes](https://developers.google.com/identity/protocols/oauth2/scopes), set `GOOGLE_PEOPLE_EXTRAS=1`. For approved [Facebook birthday access](https://developers.facebook.com/docs/graph-api/reference/user/), set `FACEBOOK_BIRTHDAY=1`. Missing information remains editable. A partial birthday is ignored. [Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login) only supports professional accounts and does not provide a general-purpose personal profile import.

## Online payments

Kuveyt Türk Sanal POS (3D Secure) runs on the Node server only. See [Kuveyt Türk POS setup](kuveyt-turk-pos.md) for the hosting requirement, environment variables and the IP registration. The Supabase function has no payment routes, because Supabase Edge Functions have no fixed outbound IP and the bank accepts calls only from registered IPs.

Without the `KT_*` variables the payment routes return HTTP 503, as before. The older `hostedGateway` in `tools/lib/payment-gateway.js` stays for a hosted-page bank and is not used by Kuveyt Türk.

The preparation in `tools/lib/payment-options.js` decides which plans a verified stay allows. Non-refundable and one-night stays allow only full prepayment. A flexible multi-night stay can also use the actual first night when the entire nightly net breakdown matches. Paying online stays optional: the reservation is created first with payment at the hotel, exactly as before.

[Turkish bank handoff](sanal-pos-entegrasyonu.md) has the earlier questions to the bank. See [OWASP payment gateway integration guidance](https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Payment_Gateway_Integration_Cheat_Sheet.html).
