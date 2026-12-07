// POST /api/portal-login  (DRAFT)
// Verifies Cloudflare Turnstile, then calls portal_login with the gate header.
// Env (Pages > Settings > Variables and Secrets, Production + Preview):
//   TURNSTILE_SECRET_KEY  (secret)   FIBERBRO_GATE_SECRET  (secret)
var SUPABASE_URL = "https://lrzfaxhaujrrxivvphls.supabase.co";
// anon key is public by design (same as admin/config.js); the gate secret is what this function adds
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyemZheGhhdWpycnhpdnZwaGxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDUwNjksImV4cCI6MjEwOTUyMTA2OX0.xU2bFJrz0PM_CY3z5N0otOCog4lwoP6Jg4Quwv3sXp0";
var ALLOWED_HOSTS = ["fiberbro.pages.dev"];

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function hostAllowed(host) {
  if (!host) return false;
  if (ALLOWED_HOSTS.indexOf(host) !== -1) return true;
  return /\.fiberbro\.pages\.dev$/.test(host); // preview deployments
}

async function verifyTurnstile(env, token, ip, action) {
  if (!env.TURNSTILE_SECRET_KEY || !token || token.length > 2048) return false;
  var form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET_KEY);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  var res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  var out = await res.json().catch(function () { return {}; });
  if (!out.success) return false;
  if (out.action && out.action !== action) return false;
  if (out.hostname && !hostAllowed(out.hostname) && out.hostname !== "example.com") return false; // example.com = CF test keys
  return true;
}

async function callRpc(env, name, args, ip) {
  return fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
      "content-type": "application/json",
      "x-fiberbro-gate": env.FIBERBRO_GATE_SECRET,
      "x-fiberbro-ip": ip || "unknown"
    },
    body: JSON.stringify(args)
  });
}

export async function onRequestPost(context) {
  var env = context.env || {};
  var req = context.request;
  if (!env.FIBERBRO_GATE_SECRET || !env.TURNSTILE_SECRET_KEY) return json({ ok: false, error: "Login is being set up. Please try again later." }, 503);
  var origin = req.headers.get("Origin") || "";
  try { if (origin && !hostAllowed(new URL(origin).hostname)) return json({ ok: false, error: "Bad origin." }, 403); } catch (e) { return json({ ok: false, error: "Bad origin." }, 403); }
  var body = await req.json().catch(function () { return null; });
  if (!body || typeof body.account !== "string" || typeof body.pin !== "string") return json({ ok: false, error: "Account number and PIN are required." }, 400);
  var ip = req.headers.get("CF-Connecting-IP") || "";
  var human = await verifyTurnstile(env, body.turnstile, ip, "login");
  if (!human) return json({ ok: false, error: "Please complete the security check and try again.", code: "turnstile" }, 400);
  var res = await callRpc(env, "portal_login", { account: body.account.slice(0, 40), pin: body.pin.slice(0, 12) }, ip);
  var out = await res.json().catch(function () { return null; });
  // Before the migration is applied, the old portal_login RAISEs (HTTP 400 + message): pass it through.
  if (!res.ok && out && out.message) return json({ ok: false, error: String(out.message).slice(0, 200) }, 401);
  if (!res.ok || !out) return json({ ok: false, error: "Cannot connect right now. Try again." }, 502);
  return json(out, out.ok ? 200 : (out.code === "wait" || out.code === "rate" ? 429 : 401));
}
