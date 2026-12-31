# Kuveyt Türk Sanal POS (3D Secure)

The integration follows Kuveyt Türk's own published module ([ktpay-woocommerce](https://github.com/KuveytTurk/ktpay-woocommerce)): the `KTPay/Payment` and `KTPay/Provision` JSON endpoints and the same `hashData` (HMAC-SHA512 keyed with the base64 SHA-1 of the API password). The tests check the hash against vectors produced by the bank's PHP code.

## Flow

1. The guest books as before. ElektraWeb receives an unpaid, pay-at-hotel reservation.
2. When the reservation is verified, the server offers online payment for that reference: full stay, or the first night for a flexible multi-night rate. Amounts come from the server's repriced stay in kuruş. The link is valid for 60 minutes.
3. `GET /api/payments/pay?token=…` shows a server-rendered card form with no scripts and a strict Content-Security-Policy. The card is posted to `/api/payments/start` on our own server.
4. The server sends the card once to `KTPay/Payment` and returns the bank's page, which opens the card issuer's 3D Secure screen. The card number and security code are never stored or logged.
5. The bank posts the guest back to `/api/payments/return/success` or `/api/payments/return/failure`. On success the server calls `KTPay/Provision` with the stored amount and `Result_MD`. Only `ResponseCode` `00` records the payment as captured.
6. Each order can be provisioned once. A newer attempt makes earlier 3D pages unusable. A missing provision answer is marked `unknown` for reception and never retried automatically.

The payment ledger is a SQLite file (`kt_offers`, `kt_orders`) with reservation reference, plan, amounts, status and the bank's order ID. It holds no card data and no guest details.

## Hosting requirement

Kuveyt Türk accepts API calls only from server IPs registered in the POS portal. GitHub Pages cannot run the server and [Supabase Edge Functions cannot provide static egress IPs](https://supabase.com/docs/guides/troubleshooting/why-supabase-edge-functions-cannot-provide-static-egress-ips-for-whitelisting-3d78b0). Run `npm run booking` (Node 24) on a server with a fixed public IP, behind HTTPS, serving the whole site and API from one process, as described in [booking](booking.md#operations-and-alternate-node-hosting). Pages served by the Node server call its own `/api/booking/` instead of the Supabase function.

To see the outbound IP of the server, run `curl https://api.ipify.org` on it. Register that address in the POS portal under **Sanal POS > IP Adresi Tanımlama**, and remove addresses you no longer use.

## Server environment

Set these in the server's secret manager, never in Git:

| Variable | Value |
| --- | --- |
| `KT_POS_ENV` | `TEST` for `boatest.kuveytturk.com.tr`, `PROD` for live |
| `KT_MERCHANT_ID` | Mağaza No from the bank's mail |
| `KT_CUSTOMER_ID` | Müşteri No from the bank's mail |
| `KT_API_USERNAME` | The API user created in POS İşlemleri > Sanal POS İşlemleri > API Kullanıcı Ekle/Listele |
| `KT_API_PASSWORD` | That user's password |
| `PAYMENT_DB` | Absolute path of the SQLite ledger, outside the website folder, backed up |
| `BOOKING_MODE` | `live` (payments need real reservations) |
| `BOOKING_ORIGIN` | `https://pelitparkhotel.com` |
| `TRUST_PROXY` | `1` when a reverse proxy sets `X-Forwarded-For` |

The ElektraWeb variables from [booking](booking.md) are still required.

## Before going live

- Run a small payment with `KT_POS_ENV=TEST`, then one real low-value payment with `PROD`, and check it in the POS portal.
- Reception reconciles each captured order with the ElektraWeb reservation: the online amount is not yet written back to ElektraWeb. Refunds and cancellations are done in the POS portal.
- Card data passes through this server, so the hotel's card-security (PCI DSS) obligations for a merchant-hosted card form apply. Confirm the requirements with Kuveyt Türk.
