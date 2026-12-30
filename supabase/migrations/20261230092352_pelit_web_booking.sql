-- Only the booking function's pooled database connection can use these tables.
-- No guest identity, personal contact details, API keys or raw IP addresses.
create schema pelit_booking;
revoke all on schema pelit_booking from public, anon, authenticated;

create table pelit_booking.quotes (
  ticket uuid primary key,
  quote text not null,
  expires_at timestamptz not null default now() + interval '15 minutes',
  claimed_at timestamptz,
  outcome text
);
create index quotes_expiry on pelit_booking.quotes (expires_at);
create table pelit_booking.limits (
  bucket text primary key,
  hits integer not null default 1,
  expires_at timestamptz not null default now() + interval '1 minute'
);
alter table pelit_booking.quotes enable row level security;
alter table pelit_booking.limits enable row level security;
revoke all on all tables in schema pelit_booking from public, anon, authenticated;

select cron.schedule('pelit-web-booking-cleanup', '*/5 * * * *', $cleanup$
  delete from pelit_booking.quotes where expires_at < now();
  delete from pelit_booking.limits where expires_at < now();
$cleanup$);
