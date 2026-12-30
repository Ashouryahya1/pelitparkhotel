// Shared across workers. A ticket can be claimed only once, even when the
// upstream POST times out or a worker dies before writing the final outcome.
export function bookingStore(sql) {
  return {
    async save(ticket, { stay, rates }) {
      const quote = JSON.stringify({ stay, rates: rates.map(({ ids, offer }) => ({ ids, offer })) });
      await sql`insert into pelit_booking.quotes (ticket, quote) values (${ticket}, ${quote})`;
      return true;
    },
    async load(ticket) {
      const [row] = await sql`select quote from pelit_booking.quotes
        where ticket = ${ticket} and expires_at > now()`;
      return row ? JSON.parse(row.quote) : null;
    },
    async once(ticket, perform) {
      const claimed = await sql`update pelit_booking.quotes set claimed_at = now()
        where ticket = ${ticket} and claimed_at is null and expires_at > now() returning ticket`;
      if (!claimed.length) {
        const [row] = await sql`select outcome from pelit_booking.quotes where ticket = ${ticket}`;
        return row?.outcome ? JSON.parse(row.outcome) : { status: "unknown" };
      }
      const outcome = await perform();
      try {
        await sql`update pelit_booking.quotes set outcome = ${JSON.stringify(outcome)} where ticket = ${ticket}`;
      } catch {
        // The claim is durable. Return the real response if the result cache is unavailable.
        console.error("Booking result cache unavailable");
      }
      return outcome;
    },
    async limit(bucket, maximum) {
      const accepted = await sql`insert into pelit_booking.limits as l (bucket) values (${bucket})
        on conflict (bucket) do update set hits = l.hits + 1
        where l.hits < ${maximum} returning hits`;
      return accepted.length === 1;
    },
  };
}
