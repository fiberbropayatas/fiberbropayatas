import {
  fallbackReply,
  faqFacts,
  portalAnswer,
  publicAnswer,
  validateInput
} from "../_lib/ai-assistant.js";
import { json, rpc } from "./soa/http.js";

var hits = new Map();

function rateLimited(ip) {
  var now = Date.now();
  var row = hits.get(ip) || { count: 0, start: now };
  if (now - row.start > 60000) row = { count: 0, start: now };
  row.count += 1;
  hits.set(ip, row);
  return row.count > 30;
}

async function portalMe(token) {
  if (!token || token.length > 200) return null;
  var loaded = await rpc("", "portal_me", { token: token });
  if (!loaded.ok || !loaded.body || !loaded.body.account) return null;
  return loaded.body;
}

async function maybeWorkersAi(env, message, mode) {
  if (!env || !env.AI || typeof env.AI.run !== "function") return null;
  var settings = await rpc("", "ai_assistant_public_settings", {});
  var enabled = settings.ok && settings.body && settings.body.enabled === true;
  var cap = settings.ok && settings.body ? Number(settings.body.daily_cap || 0) : 0;
  if (!enabled || cap <= 0) return null;
  var slot = await rpc("", "ai_assistant_take_slot", {});
  if (!slot.ok || !slot.body || slot.body.ok !== true) return null;
  try {
    var result = await env.AI.run("@cf/meta/llama-3.2-3b-instruct", {
      messages: [
        { role: "system", content: "You are the FiberBro assistant. Answer only from these facts: " + faqFacts() + " Reply in clear English. Never invent prices. Never claim to approve a payment, change a balance, or send a message. If the question needs a private account lookup, say the subscriber must use the Client Portal." },
        { role: "user", content: message }
      ]
    });
    var text = result && (result.response || result.result || "");
    if (!text) return null;
    var fallback = fallbackReply(mode);
    return { reply: String(text).slice(0, 800), quick_replies: fallback.quick_replies, source: "workers_ai" };
  } catch (err) {
    return null;
  }
}

export async function onRequestPost(context) {
  var ip = context.request.headers.get("CF-Connecting-IP") || "local";
  if (rateLimited(ip)) return json({ error: "Please wait a moment and try again." }, 429);
  var body = await context.request.json().catch(function () { return {}; });
  var input = validateInput(body);
  if (!input.ok) return json({ error: input.error }, 400);

  if (input.mode === "public" && wantsPrivateSafe(input.message)) {
    return json(publicAnswer(input.message));
  }

  if (input.mode === "portal") {
    var me = await portalMe(input.portalToken);
    if (!me) return json({ error: "Sign in to the Client Portal to ask about your account." }, 401);
    var portal = portalAnswer(input.message, me);
    if (portal && portal.create_ticket) {
      var created = await rpc("", "portal_support_ticket", { token: input.portalToken, p_details: input.message });
      if (created.ok && created.body && created.body.ok) {
        portal.reply = "I filed a support ticket for this account. FiberBro will review it.";
      }
      delete portal.create_ticket;
    }
    if (portal) return json(portal);
  } else {
    var open = publicAnswer(input.message);
    if (open) return json(open);
  }

  var ai = await maybeWorkersAi(context.env || {}, input.message, input.mode);
  if (ai) return json(ai);
  return json(fallbackReply(input.mode));
}

function wantsPrivateSafe(message) {
  var answer = publicAnswer(message);
  return !!(answer && answer.reply && answer.reply.indexOf("Client Portal") !== -1 && answer.reply.indexOf("cannot look up") !== -1);
}
