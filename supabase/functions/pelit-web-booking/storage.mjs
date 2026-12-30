// Shared across workers. A ticket can be claimed only once, even when the
// upstream POST times out or a worker dies before writing the final outcome.
function trace(outcome) {
  if (["confirmed", "not_booked", "unknown"].includes(outcome.status) && /^[1-9]\d{0,14}$/.test(outcome.reference)) {
    console.info("pelit-web-booking", outcome.status, outcome.reference);
  }
}

export function bookingStore(sql) {
  return {
    async save(ticket, { stay, rates }) {
      const quote = JSON.stringify({ stay, rates: rates.map(({ ids, offer }) => ({ ids, offer })) });
      await sql`insert into pelit_booking.quotes (ticket, quote) values (${ticket}, ${quote})`;
      return true;
    },
    async load(ticket) {
      const [row] = await sql`select quote, outcome from pelit_booking.quotes
        where ticket = ${ticket} and expires_at > now()`;
      return row ? { ...JSON.parse(row.quote), result: row.outcome ? JSON.parse(row.outcome) : null } : null;
    },
    async once(ticket, perform) {
      const claimed = await sql`update pelit_booking.quotes set claimed_at = now()
        where ticket = ${ticket} and claimed_at is null and expires_at > now() returning ticket`;
      if (!claimed.length) {
        const [row] = await sql`select outcome from pelit_booking.quotes where ticket = ${ticket} and expires_at > now()`;
        return row?.outcome ? JSON.parse(row.outcome) : { status: "unknown" };
      }
      const outcome = await perform();
      trace(outcome);
      try {
        await sql`update pelit_booking.quotes set outcome = ${JSON.stringify(outcome)} where ticket = ${ticket}`;
      } catch {
        // The claim is durable. Return the real response if the result cache is unavailable.
        console.error("Booking result cache unavailable");
      }
      return outcome;
    },
    async resolvePending(ticket, outcome, verified) {
      const updated = await sql`update pelit_booking.quotes set outcome = ${JSON.stringify(verified)}
        where ticket = ${ticket} and expires_at > now() and outcome = ${JSON.stringify(outcome)} returning ticket`;
      if (updated.length) {
        trace(verified);
        return verified;
      }
      // Another worker may have resolved this ticket first.
      return (await this.load(ticket))?.result ?? { status: "expired" };
    },
    async limit(bucket, maximum) {
      const accepted = await sql`insert into pelit_booking.limits as l (bucket) values (${bucket})
        on conflict (bucket) do update set hits = l.hits + 1
        where l.hits < ${maximum} returning hits`;
      return accepted.length === 1;
    },
  };
}
