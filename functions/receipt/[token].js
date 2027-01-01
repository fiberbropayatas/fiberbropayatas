import { rpc } from "../api/soa/http.js";
import { tokenShapeOk } from "../api/soa/rules.js";

function proofHtml(row) {
  var type = String(row && row.content_type || "image/jpeg").toLowerCase();
  var raw = String(row && row.image_base64 || "").replace(/\s+/g, "");
  if (!/^image\/(png|jpeg|jpg|webp|gif)$/.test(type)) return "<p>No screenshot attached</p>";
  if (!raw || raw.length > 12000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return "<p>No screenshot attached</p>";
  var mime = type === "image/jpg" ? "image/jpeg" : type;
  return "<p>Proof of Payment</p><img alt=\"Proof of payment\" src=\"data:" + mime + ";base64," + raw + "\" style=\"max-width:100%;height:auto\">";
}

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function onRequestGet(context) {
  var token = context.params && context.params.token;
  if (!tokenShapeOk(token)) {
    return new Response("This receipt link is not valid.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  var loaded = await rpc("", "receipt_by_token", { p_token: token });
  var row = loaded.ok ? loaded.body : null;
  if (!row || !row.receipt_no) {
    return new Response("This receipt link is not valid.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  var html = "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex\"><title>FiberBro receipt</title></head><body>" +
    "<h1>FiberBro payment receipt</h1>" +
    "<p>Receipt: " + esc(row.receipt_no) + "</p>" +
    "<p>Account: " + esc(row.account || "—") + "</p>" +
    "<p>Amount paid: " + esc(row.amount) + "</p>" +
    "<p>Date: " + esc(String(row.created_at || "").slice(0, 10)) + "</p>" +
    "<p>Reference: " + esc(row.reference_no || "—") + "</p>" +
    proofHtml(row) +
    "</body></html>";
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
