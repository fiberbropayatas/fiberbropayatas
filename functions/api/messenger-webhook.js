import { json, rpc } from "./soa/http.js";
import {
  allowlistHas,
  hmacHex,
  inboundEvents,
  isSoaKeyword,
  timingSafeEqual
} from "./messenger/webhook-rule.js";

var GRAPH = "https://graph.facebook.com/v23.0/";

function plain(body, status) {
  return new Response(body, {
    status: status || 200,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
  });
}

async function profileName(token, psid) {
  if (!token || !/^[0-9]{5,40}$/.test(psid)) return "";
  var response = await fetch(GRAPH + encodeURIComponent(psid) + "?fields=name", {
    headers: { Authorization: "Bearer " + token }
  });
  var payload = await response.json().catch(function () { return {}; });
  if (!response.ok) return "";
  return String(payload.name || "").slice(0, 200);
}

export async function onRequestGet(context) {
  var env = context.env || {};
  var expected = String(env.META_WEBHOOK_VERIFY_TOKEN || "");
  if (!expected) return plain("Webhook verify token is not configured.", 503);
  var url = new URL(context.request.url);
  var mode = url.searchParams.get("hub.mode") || "";
  var token = url.searchParams.get("hub.verify_token") || "";
  var challenge = url.searchParams.get("hub.challenge") || "";
  if (mode === "subscribe" && timingSafeEqual(token, expected)) return plain(challenge, 200);
  return plain("Forbidden", 403);
}

export async function onRequestPost(context) {
  var env = context.env || {};
  var secret = String(env.META_APP_SECRET || "");
  if (!secret) return plain("Webhook app secret is not configured.", 503);
  var bytes = await context.request.arrayBuffer();
  var header = context.request.headers.get("X-Hub-Signature-256") || "";
  var given = header.indexOf("sha256=") === 0 ? header.slice(7) : "";
  var expected = await hmacHex(secret, bytes);
  if (!given || !timingSafeEqual(given, expected)) return plain("Forbidden", 403);

  var payload = {};
  try { payload = JSON.parse(new TextDecoder().decode(bytes)); } catch (err) { payload = {}; }
  var events = inboundEvents(payload);
  var cronSecret = String(env.SOA_CRON_SECRET || "");
  var pageToken = String(env.FACEBOOK_PAGE_TOKEN || "");
  var allowlist = env.SOA_SEND_ALLOWLIST || "";
  for (var i = 0; i < events.length; i++) {
    var event = events[i];
    var name = "";
    try { name = await profileName(pageToken, event.psid); } catch (err) { name = ""; }
    if (cronSecret) {
      await rpc("", "messenger_capture_inbound", {
        p_secret: cronSecret,
        p_psid: event.psid,
        p_name: name,
        p_text: event.text,
        p_ref: event.ref,
        p_at: event.at
      });
    }
    if (isSoaKeyword(event.text) && allowlistHas(allowlist, event.psid)) {
      console.log(JSON.stringify({ message: "soa keyword", psid: event.psid, send: false }));
    }
  }
  return plain("EVENT_RECEIVED", 200);
}
