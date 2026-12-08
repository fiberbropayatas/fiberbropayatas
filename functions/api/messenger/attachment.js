var SUPABASE_URL = "https://lrzfaxhaujrrxivvphls.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyemZheGhhdWpycnhpdnZwaGxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDUwNjksImV4cCI6MjEwOTUyMTA2OX0.xU2bFJrz0PM_CY3z5N0otOCog4lwoP6Jg4Quwv3sXp0";
var IMAGE_TYPES = { "image/jpeg": true, "image/jpg": true, "image/png": true, "image/gif": true, "image/webp": true };

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function hostAllowed(hostname) {
  var host = String(hostname || "").toLowerCase();
  if (host === "facebook.com" || host === "www.facebook.com" || host === "fbcdn.net" || host === "fbsbx.com") return true;
  if (host.slice(-10) === ".fbcdn.net" || host.slice(-10) === ".fbsbx.com" || host.slice(-13) === ".facebook.com") return true;
  return false;
}

function safeImageUrl(value) {
  var text = String(value || "").trim();
  if (text.indexOf("https://") !== 0) return "";
  var url;
  try { url = new URL(text); } catch (err) { return ""; }
  ["access_token", "token", "accessToken"].forEach(function (key) { url.searchParams.delete(key); });
  if (!hostAllowed(url.hostname)) return "";
  return url.toString();
}

async function requireAdmin(request) {
  var header = request.headers.get("Authorization") || "";
  var match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match) return { ok: false, status: 401, error: "Sign in required." };
  var response = await fetch(SUPABASE_URL + "/rest/v1/rpc/is_admin", {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + match[1],
      "content-type": "application/json"
    },
    body: "{}"
  });
  if (response.status === 401 || response.status === 403) return { ok: false, status: 401, error: "Sign in required." };
  var body = await response.json().catch(function () { return null; });
  if (!response.ok || body !== true) return { ok: false, status: 403, error: "Only an admin can view payment screenshots." };
  return { ok: true };
}

async function fetchImage(url, token) {
  var response = await fetch(url, { redirect: "manual" });
  if (response.status >= 300 && response.status < 400) {
    var next = safeImageUrl(response.headers.get("location") || "");
    if (!next) return null;
    response = await fetch(next, { redirect: "manual" });
  }
  if (!response.ok && token) {
    response = await fetch(url, { redirect: "manual", headers: { Authorization: "Bearer " + token } });
  }
  return response;
}

export async function onRequestGet(context) {
  var env = context.env || {};
  var token = env.FACEBOOK_PAGE_TOKEN || "";
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var requested = "";
  try { requested = new URL(context.request.url).searchParams.get("src") || ""; } catch (err) { requested = ""; }
  var target = safeImageUrl(requested);
  if (!target) return json({ error: "That image address is not allowed." }, 400);
  var response = await fetchImage(target, token);
  if (!response || !response.ok) return json({ error: "The screenshot could not be loaded." }, 502);
  var type = String(response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!IMAGE_TYPES[type]) return json({ error: "The screenshot is not an image." }, 415);
  return new Response(response.body, {
    status: 200,
    headers: { "content-type": type, "cache-control": "no-store" }
  });
}
