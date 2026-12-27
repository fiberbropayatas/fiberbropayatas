var SUPABASE_URL = "https://lrzfaxhaujrrxivvphls.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyemZheGhhdWpycnhpdnZwaGxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDUwNjksImV4cCI6MjEwOTUyMTA2OX0.xU2bFJrz0PM_CY3z5N0otOCog4lwoP6Jg4Quwv3sXp0";

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function clean(message, token) {
  var text = String(message || "");
  if (token) text = text.split(token).join("[redacted]");
  return text.slice(0, 300);
}

function secretsMatch(left, right) {
  var a = String(left || "");
  var b = String(right || "");
  if (a.length < 16 || a.length !== b.length) return false;
  var diff = 0;
  var i;
  for (i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function rpc(auth, name, args) {
  var response = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + (auth || SUPABASE_ANON_KEY),
      "content-type": "application/json"
    },
    body: JSON.stringify(args || {})
  });
  var body = await response.json().catch(function () { return null; });
  return { ok: response.ok, status: response.status, body: body };
}

async function restGet(auth, path) {
  var response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + (auth || SUPABASE_ANON_KEY)
    }
  });
  var body = await response.json().catch(function () { return null; });
  return { ok: response.ok, status: response.status, body: body };
}

async function enrichSoaBalance(auth, row) {
  if (!row || !row.id) return row;
  var next = Object.assign({}, row);
  try {
    var pays = await restGet(auth, "payments?invoice_id=eq." + encodeURIComponent(row.id) + "&status=eq.confirmed&select=amount,status,invoice_id,reversed_at");
    if (pays.ok && Array.isArray(pays.body)) {
      var paid = 0;
      pays.body.forEach(function (pay) {
        if (String(pay.status || "").toLowerCase() !== "confirmed" || pay.reversed_at) return;
        paid += Number(pay.amount) || 0;
      });
      next.paid_on_invoice = paid;
      next.paidAmount = paid;
    }
    if (row.customer_id) {
      var bills = await restGet(auth, "invoices?customer_id=eq." + encodeURIComponent(row.customer_id) + "&status=in.(unpaid,pending)&select=id,period,status&order=period.desc,id.desc&limit=1");
      if (bills.ok && Array.isArray(bills.body)) {
        var newest = !bills.body.length ? false : bills.body[0].id === row.id;
        next.is_newest_open = newest;
        next.isNewestOpen = newest;
      }
    }
  } catch (error) {}
  return next;
}

async function requireAdmin(request) {
  var header = request.headers.get("Authorization") || "";
  var match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match) return { ok: false, status: 401, error: "Sign in required." };
  var checked = await rpc(match[1], "is_admin", {});
  if (checked.status === 401 || checked.status === 403 || checked.body !== true) {
    return { ok: false, status: 401, error: "Sign in required." };
  }
  return { ok: true, access: match[1] };
}

export { json, clean, secretsMatch, rpc, restGet, enrichSoaBalance, requireAdmin, SUPABASE_URL, SUPABASE_ANON_KEY };
