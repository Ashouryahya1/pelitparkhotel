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

Kuveyt Türk accepts API calls only from server IPs registered in the POS portal. GitHub Pages cannot run the server and [Supabase Edge Functions cannot provide static egress IPs](https://supabase.com/docs/guides/troubleshooting/why-supabase-edge-functions-cannot-provide-static-egress-ips-for-whitelisting-3d78b0). GitHub Pages keeps serving the website at `pelitparkhotel.com`. The booking and payment API runs separately with `npm run booking` (Node 24) on a server with a fixed public IP, behind HTTPS, at `https://pay.pelitparkhotel.com`. Pages on `pelitparkhotel.com` and `www.pelitparkhotel.com` call `https://pay.pelitparkhotel.com/api/booking/`, and the server accepts cross-origin booking calls only from those two origins. The card form and the bank's return pages stay on `pay.pelitparkhotel.com`. While that host is not reachable, the site reads rates from the Supabase function and sends guests to the hotel's hosted booking page.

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
| `BOOKING_ORIGIN` | `https://pay.pelitparkhotel.com` |
| `TRUST_PROXY` | `1` when a reverse proxy sets `X-Forwarded-For` |
| `ELEKTRA_DIRECT_VERIFIED` | Leave unset for hosted checkout. Only set `1` after an unpaid website booking has been verified in the active hotel reservation list and the production POS connection has been validated. |

The ElektraWeb variables from [booking](booking.md) are still required.

## Verification and availability

The website and payment host use the same Node rates endpoint. The hotel’s hosted booking page handles completion while direct reservations are unavailable. The browser transfers dates and occupancy only. No guest is submitted by this handoff. Use the final price and cancellation conditions on the hotel’s booking page.

Direct mode requires a verified active reservation. A Teklif or legacy pending-room link cannot authorize a payment. The server checks bank TLS connectivity before displaying a new link. A successful TLS check alone cannot validate merchant credentials. An ambiguous provision response needs reconciliation in the bank portal before taking further payment.

## Before going live

- Run a small payment with `KT_POS_ENV=TEST`, then one real low-value payment with `PROD`, and check it in the POS portal.
- Reception reconciles each captured order with the ElektraWeb reservation: the online amount is not yet written back to ElektraWeb. Refunds and cancellations are done in the POS portal.
- Card data passes through this server, so the hotel's card-security (PCI DSS) obligations for a merchant-hosted card form apply. Confirm the requirements with Kuveyt Türk.

## Setup on a DigitalOcean Droplet

The hotel chose DigitalOcean. Every step below is done by the hotel in its own account. The website stays on GitHub Pages: nothing changes for `pelitparkhotel.com` or `www`. The Droplet only answers at `pay.pelitparkhotel.com`.

1. **Create the Droplet.** In DigitalOcean choose Droplets > Create: Ubuntu 24.04 LTS; region Frankfurt (FRA1), or London (LON1) if Frankfurt isn't offered; under the configuration type choose Bundled, then Shared CPU, Basic, Regular, 1 GB / 1 vCPU ($6/month on [the pricing page](https://digitalocean.com/pricing/droplets) on 31 Dec 2026); SSH key login. Leave the public IPv4 on. It is included and stays the same while the Droplet exists.
2. **Register the IP with the bank.** Copy the Droplet's IPv4 from its page. On the Droplet, `curl https://api.ipify.org` must print the same address. Add it in the POS portal under **Sanal POS > IP Adresi Tanımlama**.
3. **Install Node 24, Caddy and the site.** Log in with `ssh root@IP`, then:

   ```sh
   apt update && apt -y upgrade
   curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
   apt install -y nodejs git
   apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
   curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
   curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
   chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
   apt update && apt install -y caddy
   useradd --system --home /var/lib/pelitpark --create-home pelitpark
   git clone https://github.com/Ashouryahya1/pelitparkhotel /opt/pelitparkhotel
   ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
   ```

   Caddy's commands are from [its install page](https://caddyserver.com/docs/install). The server needs no `npm install`.
4. **Put the secrets on the server only.** Create `/etc/pelitpark/booking.env` with `mkdir -p /etc/pelitpark && nano /etc/pelitpark/booking.env`, then `chmod 600 /etc/pelitpark/booking.env`:

   ```sh
   ELEKTRA_HOTEL_ID=...
   ELEKTRA_API_KEY=...
   BOOKING_MODE=live
   BOOKING_ORIGIN=https://pay.pelitparkhotel.com
   PORT=8787
   TRUST_PROXY=1
   KT_POS_ENV=TEST
   KT_MERCHANT_ID=...
   KT_CUSTOMER_ID=...
   KT_API_USERNAME=...
   KT_API_PASSWORD=...
   PAYMENT_DB=/var/lib/pelitpark/payments.db
   ```

   Type the values directly on the server. Don't send them in mail or chat. Leave `ELEKTRA_DIRECT_VERIFIED` out for now (step 7).
5. **Point `pay.pelitparkhotel.com` at the Droplet.** Where the domain's DNS is managed, add one A record: name `pay`, value the Droplet IPv4. If the DNS is on Cloudflare, set that record to DNS only (grey cloud), so Caddy can get its certificate and the server sees the guest's real address. Don't change the records of `pelitparkhotel.com` or `www`: they keep pointing to GitHub Pages.
6. **Run it as a service.** Create `/etc/systemd/system/pelitpark.service`:

   ```ini
   [Unit]
   Description=Pelit Park website and payments
   After=network-online.target

   [Service]
   User=pelitpark
   WorkingDirectory=/opt/pelitparkhotel
   EnvironmentFile=/etc/pelitpark/booking.env
   ExecStart=/usr/bin/node tools/booking-server.js
   Restart=on-failure

   [Install]
   WantedBy=multi-user.target
   ```

   and `/etc/caddy/Caddyfile`:

   ```
   pay.pelitparkhotel.com {
     reverse_proxy 127.0.0.1:8787
   }
   ```

   Then `systemctl daemon-reload && systemctl enable --now pelitpark && systemctl reload caddy`. Check with `journalctl -u pelitpark -n 20`: the line should start with `https://pay.pelitparkhotel.com/#booking — Hosted ElektraWeb checkout`. Caddy gets the HTTPS certificate by itself once the A record from step 5 resolves. Then open `https://pelitparkhotel.com`, pick dates, and check that prices appear: they now come from the Droplet.
7. **Turn on payments only after a verified reservation.** Payments stay off while `ELEKTRA_DIRECT_VERIFIED` is unset, because website bookings have arrived in ElektraWeb as offers (Teklif), and an offer cannot be paid. To verify, add `ELEKTRA_DIRECT_VERIFIED=1`, restart with `systemctl restart pelitpark`, make one unpaid test booking on the website right away, and look for it in ElektraWeb's active reservation list. Guests booking on the website during this test also go through direct booking, so keep it short. If it shows as a Teklif, remove the line, restart, and cancel the offer. If it shows as a reservation, keep the line: the log then ends with `Kuveyt Türk configured (TEST)`. Make a test payment with the bank's test card details, then cancel the test reservation in ElektraWeb. Ask sanalposdestek@kuveytturk.com.tr whether the test environment uses your merchant numbers or separate test ones.
8. **Go live.** Set `KT_POS_ENV=PROD`, restart, and make one small real payment. Check it in the POS portal, then refund it there.
9. **Updates.** After a change is merged: `cd /opt/pelitparkhotel && git pull && systemctl restart pelitpark`. Back up `/var/lib/pelitpark/payments.db` (DigitalOcean's weekly backups cover the whole Droplet).
