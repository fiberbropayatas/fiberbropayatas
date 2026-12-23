var PAGE_ID = "721922910999905";
var DEMO_ALLOWLIST = "24103220085954919";

function foldName(value) {
  var text = String(value || "").trim().toLowerCase();
  try { text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (err) {}
  return text.replace(/\s+/g, " ");
}

function facebookNameOf(row) {
  var primary = String(row && row.facebook_name || "").trim();
  if (primary) return primary;
  return String(row && row.fb_account || "").trim();
}

function accountCandidates(text, ref) {
  var found = [];
  function add(value) {
    var account = String(value || "").trim();
    if (!account || found.indexOf(account) !== -1) return;
    found.push(account);
  }
  var source = String(text || "");
  var fbro = source.match(/\bFBRO[A-Z0-9-]{2,32}\b/ig) || [];
  fbro.forEach(function (item) { add(item.toUpperCase()); });
  var digits = source.match(/\b\d{6,20}\b/g) || [];
  digits.forEach(add);
  var referral = String(ref || "").trim();
  if (/^[A-Za-z0-9-]{3,40}$/.test(referral)) add(referral.toUpperCase() === referral || /^FBRO/i.test(referral) ? referral.toUpperCase() : referral);
  return found;
}

function uniqueFacebookMatch(customers, profileName) {
  var key = foldName(profileName);
  if (!key) return { status: "no_match", customer: null };
  var hits = (customers || []).filter(function (row) {
    if (!row || row.stage === "archived") return false;
    return foldName(facebookNameOf(row)) === key;
  });
  if (hits.length === 1) return { status: "facebook_name", customer: hits[0] };
  if (hits.length > 1) return { status: "ambiguous", customer: null };
  return { status: "no_match", customer: null };
}

function accountMatch(customers, accounts) {
  var wanted = (accounts || []).map(function (item) { return String(item || "").trim().toUpperCase(); }).filter(Boolean);
  if (!wanted.length) return { status: "no_match", customer: null };
  var hits = (customers || []).filter(function (row) {
    if (!row || row.stage === "archived") return false;
    return wanted.indexOf(String(row.account_number || "").trim().toUpperCase()) !== -1;
  });
  if (hits.length === 1) return { status: "account_number", customer: hits[0] };
  if (hits.length > 1) return { status: "ambiguous", customer: null };
  return { status: "no_match", customer: null };
}

function psidDecision(existingPsid, inboundPsid) {
  var stored = String(existingPsid || "").trim();
  var inbound = String(inboundPsid || "").trim();
  if (!inbound) return "skip";
  if (!stored) return "save";
  if (stored === inbound) return "same";
  return "conflict";
}

function allowlistHas(list, psid) {
  var items = String(list || DEMO_ALLOWLIST).split(",").map(function (item) { return item.trim(); }).filter(Boolean);
  if (!items.length) items = [DEMO_ALLOWLIST];
  return items.indexOf(String(psid || "")) !== -1;
}

function isSoaKeyword(text) {
  var value = String(text || "").trim().toUpperCase();
  return value === "SOA" || value === "GET_SOA";
}

function sendMode(mode) {
  var value = String(mode || "allowlist").trim().toLowerCase();
  if (value === "off" || value === "dry_run" || value === "allowlist" || value === "live") return value;
  return "allowlist";
}

function keywordSendPlan(mode, allowlist, psid) {
  var normalized = sendMode(mode);
  if (normalized === "off" || normalized === "dry_run") return { send: false, status: normalized };
  if (!allowlistHas(allowlist, psid)) return { send: false, status: "not_allowlisted" };
  return { send: true, status: "allowlist", mode: normalized };
}

function receiptSendPlan(mode, allowlist, psid, lastInteraction, now) {
  var plan = keywordSendPlan(mode, allowlist, psid);
  if (!plan.send) return plan;
  var then = new Date(lastInteraction).getTime();
  var current = now instanceof Date ? now.getTime() : Date.now();
  if (!lastInteraction || isNaN(then) || current - then < 0 || current - then > 24 * 60 * 60 * 1000) {
    return { send: false, status: "outside_24h_window" };
  }
  return plan;
}

function soaReplyText(row, link) {
  return "FiberBro SOA\nAccount: " + (row.account || "—") +
    "\nBilling period: " + (row.period || "—") +
    "\nAmount due: " + (row.amount || "—") +
    "\nDue date: " + (row.due || "—") +
    "\nStatement: " + link;
}

function receiptReplyText(row, link) {
  return "FiberBro payment receipt\nReceipt: " + (row.receiptNo || "—") +
    "\nAccount: " + (row.account || "—") +
    "\nAmount paid: " + (row.amount || "—") +
    "\nDate: " + (row.date || "—") +
    "\nReceipt link: " + link;
}

function timingSafeEqual(left, right) {
  var a = String(left || "");
  var b = String(right || "");
  var len = Math.max(a.length, b.length);
  var diff = a.length === b.length ? 0 : 1;
  var i;
  for (i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0 && a.length > 0;
}

async function hmacHex(secret, bytes) {
  var key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  var signed = await crypto.subtle.sign("HMAC", key, bytes);
  return Array.from(new Uint8Array(signed)).map(function (byte) {
    return byte.toString(16).padStart(2, "0");
  }).join("");
}

function inboundEvents(payload) {
  var events = [];
  if (!payload || payload.object !== "page") return events;
  (payload.entry || []).forEach(function (entry) {
    if (!entry || String(entry.id) !== PAGE_ID) return;
    (entry.messaging || []).forEach(function (item) {
      if (!item || !item.sender || !item.sender.id) return;
      if (item.delivery || item.read) return;
      if (item.message && item.message.is_echo) return;
      var text = item.message && item.message.text ? String(item.message.text) : "";
      if (!text && item.postback && item.postback.payload) text = String(item.postback.payload);
      var ref = "";
      if (item.referral && item.referral.ref) ref = String(item.referral.ref);
      else if (item.postback && item.postback.referral && item.postback.referral.ref) ref = String(item.postback.referral.ref);
      else if (item.message && item.message.referral && item.message.referral.ref) ref = String(item.message.referral.ref);
      if (!item.message && !item.postback && !item.referral) return;
      events.push({
        psid: String(item.sender.id),
        text: text,
        ref: ref,
        at: item.timestamp ? new Date(Number(item.timestamp)).toISOString() : new Date().toISOString()
      });
    });
  });
  return events;
}

export {
  PAGE_ID,
  DEMO_ALLOWLIST,
  foldName,
  facebookNameOf,
  accountCandidates,
  uniqueFacebookMatch,
  accountMatch,
  psidDecision,
  allowlistHas,
  isSoaKeyword,
  sendMode,
  keywordSendPlan,
  receiptSendPlan,
  soaReplyText,
  receiptReplyText,
  timingSafeEqual,
  hmacHex,
  inboundEvents
};
