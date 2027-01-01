import { frontOffice } from "../_shared/elektra-office.mjs";
import postgres from "npm:postgres@3.4.7";
import { createProvider } from "../_shared/elektra-booking.mjs";
import { bookingService } from "../_shared/booking-service.mjs";
import { bookingStore } from "./storage.mjs";
import { bookingHandler } from "./http.mjs";

const env = (name: string) => Deno.env.get(name) || "";
const store = bookingStore(postgres(env("SUPABASE_DB_URL"), {
  prepare: false, max: 1, idle_timeout: 10, connect_timeout: 5, fetch_types: false,
}));
const provider = createProvider({
  frontOffice: frontOffice(env("ELEKTRA_SALES_CREDENTIALS")),
  mode: "key", hotel: "30560", secret: atob(env("PP_WEB_ELEKTRA_KEY_B64")),
}, fetch, (info: unknown) => console.warn("pelit-web-booking: provider rejection", JSON.stringify(info)));
const service = bookingService(provider, env("PP_WEB_MODE") === "live", store);
const handler = bookingHandler({
  service, clientKey: JSON.parse(env("SUPABASE_PUBLISHABLE_KEYS") || "{}").default,
  salt: env("PP_WEB_LIMIT_SALT"), limit: store.limit,
});
Deno.serve(handler);
