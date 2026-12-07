// POST /api/inquiry  (DRAFT)
// Verifies Turnstile, calls submit_inquiry (gate header), then uploads the ID
// photo to the one-time path the database issued. Replaces the browser's
// direct anon insert into customers and anon upload into valid-ids.
// Env: TURNSTILE_SECRET_KEY, FIBERBRO_GATE_SECRET (secrets)
var SUPABASE_URL = "https://lrzfaxhaujrrxivvphls.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyemZheGhhdWpycnhpdnZwaGxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDUwNjksImV4cCI6MjEwOTUyMTA2OX0.xU2bFJrz0PM_CY3z5N0otOCog4lwoP6Jg4Quwv3sXp0";
var ALLOWED_HOSTS = ["fiberbro.pages.dev"];
var MAX_PHOTO_BYTES = 3 * 1024 * 1024;
var FIELDS = ["first_name", "last_name", "middle_initial", "birth_date", "mobile", "contact_number", "email",
  "facebook_name", "address", "landmark", "valid_id_type", "plan", "preferred_install_date", "referred_by", "name"];

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
function hostAllowed(host) {
  return !!host && (ALLOWED_HOSTS.indexOf(host) !== -1 || /\.fiberbro\.pages\.dev$/.test(host));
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
  if (out.hostname && !hostAllowed(out.hostname) && out.hostname !== "example.com") return false;
  return true;
}
function gateHeaders(env, ip) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: "Bearer " + SUPABASE_ANON_KEY,
    "x-fiberbro-gate": env.FIBERBRO_GATE_SECRET,
    "x-fiberbro-ip": ip || "unknown"
  };
}
function decodeJpeg(base64) {
  var clean = String(base64 || "").replace(/^data:image\/[a-z]+;base64,/i, "").replace(/\s/g, "");
  if (!clean || clean.length > Math.ceil(MAX_PHOTO_BYTES * 4 / 3) + 8) return null;
  var bin;
  try { bin = atob(clean); } catch (e) { return null; }
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null; // JPEG magic
  return bytes;
}

export async function onRequestPost(context) {
  var env = context.env || {};
  var req = context.request;
  if (!env.FIBERBRO_GATE_SECRET || !env.TURNSTILE_SECRET_KEY) return json({ ok: false, error: "not configured" }, 503);
  var origin = req.headers.get("Origin") || "";
  try { if (origin && !hostAllowed(new URL(origin).hostname)) return json({ ok: false, error: "Bad origin." }, 403); } catch (e) { return json({ ok: false }, 403); }
  var body = await req.json().catch(function () { return null; });
  if (!body || typeof body.row !== "object" || !body.row) return json({ ok: false, error: "Bad request." }, 400);
  var ip = req.headers.get("CF-Connecting-IP") || "";
  if (!(await verifyTurnstile(env, body.turnstile, ip, "inquiry"))) {
    return json({ ok: false, error: "Please complete the security check and try again.", code: "turnstile" }, 400);
  }
  var photo = body.idFile ? decodeJpeg(body.idFile) : null;
  if (body.idFile && !photo) return json({ ok: false, error: "The ID photo could not be read. Please choose a JPG or PNG." }, 400);

  var row = {};
  FIELDS.forEach(function (key) {
    var v = body.row[key];
    if (typeof v === "string") row[key] = v.slice(0, 2000);
    else if (v === null) row[key] = null;
  });
  var rpc = await fetch(SUPABASE_URL + "/rest/v1/rpc/submit_inquiry", {
    method: "POST",
    headers: Object.assign({ "content-type": "application/json" }, gateHeaders(env, ip)),
    body: JSON.stringify({ p_row: row })
  });
  var out = await rpc.json().catch(function () { return null; });
  if (!rpc.ok || !out) return json({ ok: false, error: "We could not save your inquiry." }, 502);
  if (!out.ok) return json(out, out.code === "rate" ? 429 : 400);

  var uploaded = false;
  if (photo && out.upload_path) {
    var up = await fetch(SUPABASE_URL + "/storage/v1/object/valid-ids/" + out.upload_path.split("/").map(encodeURIComponent).join("/"), {
      method: "POST",
      // Storage RLS authorises this by the one-time path the database issued; the gate secret is not sent here.
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY, "content-type": "image/jpeg", "x-upsert": "false" },
      body: photo
    });
    uploaded = up.ok;
  }
  // The inquiry row is saved either way; a missing photo shows up in admin_storage_orphans().
  return json({ ok: true, photo: uploaded });
}
