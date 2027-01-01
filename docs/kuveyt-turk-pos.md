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

## Verification and availability

Both domains keep the booking interface on the hotel site. An unavailable bank connection leaves the reservation on the pay-at-hotel path.

Direct mode requires a verified active reservation. A Teklif or legacy pending-room link cannot authorize a payment. The server checks bank TLS connectivity before displaying a new link. A successful TLS check alone cannot validate merchant credentials. An ambiguous provision response needs reconciliation in the bank portal before taking further payment.

## Read-only preflight

Run `node tools/check-kuveytturk.js --network` from the same account as the website. This sends a GET to the production payment host with no credentials. An HTTP response proves the TLS connection only. On the registered host, load the existing POS environment from the service's protected configuration and run `node tools/check-kuveytturk.js --verify-merchant`. It makes one signed GetTransactions query for a fresh synthetic merchant order ID, following [Kuveyt Türk’s Postman collection](https://github.com/KuveytTurk/ktpay-postman). It never sends a charge or logs transaction records. A merchant lookup cannot verify 3D Secure or provision. Some merchants may need separate rights to list transactions.

## Before going live

- Run a small payment with `KT_POS_ENV=TEST`, then one real low-value payment with `PROD`, and check it in the POS portal.
- Reception reconciles each captured order with the ElektraWeb reservation: the online amount is not yet written back to ElektraWeb. Refunds and cancellations are done in the POS portal.
- Card data passes through this server, so the hotel's card-security (PCI DSS) obligations for a merchant-hosted card form apply. Confirm the requirements with Kuveyt Türk.

## Setup on a DigitalOcean Droplet

The hotel chose DigitalOcean. Every step below is done by the hotel in its own account. Moving the domain (step 7) takes the whole site off GitHub Pages and onto this server, so do it only after the test in step 6 works.

1. **Create the Droplet.** In DigitalOcean choose Droplets > Create: Ubuntu 24.04 LTS, region Frankfurt (FRA1), Basic, Regular, 1 GB / 1 vCPU ($6/month on [the pricing page](https://digitalocean.com/pricing/droplets) on 31 Dec 2026), SSH key login. The public IPv4 is included and stays the same while the Droplet exists.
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
   BOOKING_ORIGIN=https://pelitparkhotel.com
   PORT=8787
   TRUST_PROXY=1
   KT_POS_ENV=TEST
   KT_MERCHANT_ID=...
   KT_CUSTOMER_ID=...
   KT_API_USERNAME=...
   KT_API_PASSWORD=...
   PAYMENT_DB=/var/lib/pelitpark/payments.db
   ```

   Type the values directly on the server. Don't send them in mail or chat.
5. **Run it as a service.** Create `/etc/systemd/system/pelitpark.service`:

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
   pelitparkhotel.com {
     reverse_proxy 127.0.0.1:8787
   }
   www.pelitparkhotel.com {
     redir https://pelitparkhotel.com{uri} permanent
   }
   ```

   Then `systemctl daemon-reload && systemctl enable --now pelitpark && systemctl reload caddy`. Check with `journalctl -u pelitpark -n 20`: the last line should say `Kuveyt Türk payments ON (TEST)`.
6. **Test before moving the domain.** Point a test name such as `test.pelitparkhotel.com` (A record) at the Droplet IP, put `test.pelitparkhotel.com` in the Caddyfile and `BOOKING_ORIGIN`, and restart. With `BOOKING_MODE=live` a test booking is a real ElektraWeb reservation, so cancel it in ElektraWeb afterwards. Use the bank's test card details for `KT_POS_ENV=TEST`; ask sanalposdestek@kuveytturk.com.tr whether the test environment uses your merchant numbers or separate test ones.
7. **Move the domain.** At the domain registrar, point the A records of `pelitparkhotel.com` and `www` to the Droplet IP. Caddy gets the HTTPS certificate by itself once DNS points to it. Set `BOOKING_ORIGIN` back to `https://pelitparkhotel.com`, set `KT_POS_ENV=PROD`, restart, and make one small real payment. Check it in the POS portal, then refund it there.
8. **Updates.** After a change is merged: `cd /opt/pelitparkhotel && git pull && systemctl restart pelitpark`. Back up `/var/lib/pelitpark/payments.db` (DigitalOcean's weekly backups cover the whole Droplet).
