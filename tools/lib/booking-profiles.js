"use strict";
// Optional, one-time profile import. No guest account, refresh token or profile storage.
const { randomBytes, createHash } = require("node:crypto");
const random = () => randomBytes(32).toString("base64url");
const pad = (n) => String(n).padStart(2, "0");

function normalizeProfile(service, data) {
  const fb = service === "facebook";
  const name = data.names?.[0];
  const dob = data.birthdays?.find((entry) => entry.date?.year)?.date;
  const birthday = fb ? data.birthday?.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$1-$2") :
    dob && [dob.year, pad(dob.month), pad(dob.day)].join("-");
  const phone = data.phoneNumbers?.[0];
  const fields = {
    first: fb ? data.first_name : name?.givenName || data.given_name,
    last: fb ? data.last_name : name?.familyName || data.family_name,
    birthday: /^\d{4}-\d{2}-\d{2}$/.test(birthday) ? birthday : "",
    phone: phone?.canonicalForm || phone?.value,
  };
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => typeof v === "string" && v.length <= 60));
}

function profileRoutes(origin, env = process.env, request = fetch) {
  const googleExtras = env.GOOGLE_PEOPLE_EXTRAS === "1";
  const fbBirthday = env.FACEBOOK_BIRTHDAY === "1";
  const providers = {
    google: {
      id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET,
      authorize: "https://accounts.google.com/o/oauth2/v2/auth",
      token: "https://oauth2.googleapis.com/token",
      scope: "openid profile" + (googleExtras ?
        " https://www.googleapis.com/auth/user.birthday.read https://www.googleapis.com/auth/user.phonenumbers.read" : ""),
      profile: "https://openidconnect.googleapis.com/v1/userinfo",
    },
    facebook: {
      id: env.FACEBOOK_APP_ID, secret: env.FACEBOOK_APP_SECRET,
      authorize: "https://www.facebook.com/v27.0/dialog/oauth",
      token: "https://graph.facebook.com/v27.0/oauth/access_token",
      scope: fbBirthday ? "public_profile,user_birthday" : "public_profile",
      profile: "https://graph.facebook.com/v27.0/me?fields=first_name,last_name" + (fbBirthday ? ",birthday" : ""),
    },
  };
  const enabled = Object.keys(providers).filter((name) => providers[name].id && providers[name].secret);
  const pending = new Map();
  async function json(url, options) {
    const res = await request(url, { ...options, redirect: "error", signal: AbortSignal.timeout(7000) });
    if (!res.ok) throw new Error("Profile unavailable");
    return res.json();
  }
  async function route(req, res, url) {
    const match = url.pathname.match(/^\/api\/profile\/(google|facebook)\/(start|callback)$/);
    if (req.method !== "GET" || !match || !enabled.includes(match[1])) {
      res.writeHead(404).end();
      return;
    }
    const [, service, action] = match;
    const provider = providers[service];
    const callback = origin + "/api/profile/" + service + "/callback";
    const secure = origin.startsWith("https://");
    const cookie = (secure ? "__Host-" : "") + "pp-" + service;
    const options = "; HttpOnly; SameSite=Lax; Path=/" + (secure ? "; Secure" : "");
    res.setHeader("Referrer-Policy", "no-referrer");
    for (const [k, v] of pending) if (v.until < Date.now()) pending.delete(k);
    if (action === "start") {
      if (pending.size >= 1000 || (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin")) {
        res.writeHead(403).end();
        return;
      }
      const state = random(), browser = random(), verifier = random();
      pending.set(state, { service, browser, verifier, until: Date.now() + 300000 });
      const params = new URLSearchParams({
        client_id: provider.id, redirect_uri: callback, response_type: "code", scope: provider.scope, state,
      });
      if (service === "google") {
        params.set("code_challenge_method", "S256");
        params.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
      }
      res.setHeader("Set-Cookie", cookie + "=" + browser + "; Max-Age=300" + options);
      res.writeHead(302, { location: provider.authorize + "?" + params }).end();
      return;
    }
    const state = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    const flow = pending.get(state);
    if (!flow || flow.service !== service || !req.headers.cookie?.split(/;\s*/).includes(cookie + "=" + flow.browser)) {
      res.writeHead(403).end();
      return;
    }
    pending.delete(state);
    res.setHeader("Set-Cookie", cookie + "=; Max-Age=0" + options);
    let profile = {};
    if (code) {
      try {
        const params = new URLSearchParams({
          code, client_id: provider.id, client_secret: provider.secret, redirect_uri: callback,
          grant_type: "authorization_code",
        });
        if (service === "google") params.set("code_verifier", flow.verifier);
        const token = await json(provider.token, { method: "POST", body: params });
        if (!token.access_token) throw new Error("No access");
        const headers = { authorization: "Bearer " + token.access_token };
        const basic = await json(provider.profile, { headers });
        if (service === "google" && googleExtras) {
          const extra = await json("https://people.googleapis.com/v1/people/me?personFields=birthdays,phoneNumbers",
            { headers }).catch(() => ({}));
          Object.assign(basic, extra);
        }
        profile = normalizeProfile(service, basic);
      } catch { /* The guest can fill in the same four fields manually. */ }
    }
    const payload = JSON.stringify({ type: "pelit-profile", profile }).replaceAll("<", "\\u003c");
    const nonce = random();
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; script-src 'nonce-" + nonce + "'",
    });
    res.end(`<!doctype html><title>Pelit Park Hotel</title><script nonce="${nonce}">window.opener?.postMessage(${payload},${JSON.stringify(origin)});window.close()</script>`);
  }
  return { enabled, route };
}
module.exports = { profileRoutes, normalizeProfile };
