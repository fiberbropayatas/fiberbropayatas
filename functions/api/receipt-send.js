import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { json, requireAdmin, restGet, rpc, SUPABASE_ANON_KEY, SUPABASE_URL } from "./soa/http.js";
import { graphSend, graphSendFile } from "./soa/deliver.js";
import { peso } from "./soa/rules.js";
import { receiptReplyText } from "./messenger/webhook-rule.js";

function uuidOk(value) {
  return /^[0-9a-f-]{36}$/i.test(String(value || ""));
}

function staffEmail(token) {
  try {
    var part = String(token || "").split(".")[1] || "";
    var json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return String(json.email || json.sub || "");
  } catch (error) {
    return "";
  }
}

async function logReceiptSend(access, row, status, message) {
  if (!row || !row.invoice_id) return;
  try {
    await rpc(access, "soa_log_attempt", {
      p_invoice: row.invoice_id,
      p_bill: row.receipt_no || "",
      p_psid: row.messenger_psid || "",
      p_mode: "manual",
      p_status: status,
      p_message: message
    });
  } catch (error) {}
}

function outsideWindow(lastInteraction, now) {
  var then = new Date(lastInteraction).getTime();
  var current = now instanceof Date ? now.getTime() : Date.now();
  return !lastInteraction || isNaN(then) || current - then < 0 || current - then > 24 * 60 * 60 * 1000;
}

async function proofBytes(access, paymentId) {
  if (!uuidOk(paymentId)) return null;
  var pay = await restGet(access, "payments?id=eq." + encodeURIComponent(paymentId) + "&select=proof_path");
  var path = pay.ok && pay.body && pay.body[0] ? String(pay.body[0].proof_path || "") : "";
  if (!path) return null;
  var fileMatch = path.match(/^proof-file:([0-9a-f-]{36})$/i);
  if (fileMatch) {
    var stored = await restGet(access, "payment_proof_files?id=eq." + encodeURIComponent(fileMatch[1]) + "&select=content_type,image_base64");
    var file = stored.ok && stored.body && stored.body[0];
    if (!file || !file.image_base64) return null;
    var raw = String(file.image_base64).replace(/\s+/g, "");
    var binary = Uint8Array.from(atob(raw), function (ch) { return ch.charCodeAt(0); });
    return { bytes: binary, type: String(file.content_type || "image/jpeg") };
  }
  if (!/^[A-Za-z0-9._/-]+$/.test(path) || path.indexOf("..") !== -1) return null;
  var response = await fetch(SUPABASE_URL + "/storage/v1/object/payment-proofs/" + path.split("/").map(encodeURIComponent).join("/"), {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + access }
  });
  if (!response.ok) return null;
  return { bytes: new Uint8Array(await response.arrayBuffer()), type: response.headers.get("content-type") || "image/jpeg" };
}

async function buildReceiptPdf(row, proof) {
  var doc = await PDFDocument.create();
  var page = doc.addPage([595.28, 841.89]);
  var font = await doc.embedFont(StandardFonts.Helvetica);
  var bold = await doc.embedFont(StandardFonts.HelveticaBold);
  var y = 790;
  function pdfText(value) {
    return String(value || "").replace(/[^\x20-\x7E]/g, "?");
  }
  function line(text, size, face) {
    page.drawText(pdfText(text), { x: 48, y: y, size: size || 12, font: face || font, color: rgb(0.11, 0.11, 0.11) });
    y -= (size || 12) + 8;
  }
  line("FiberBro", 18, bold);
  line("ACKNOWLEDGEMENT RECEIPT", 14, bold);
  line("Receipt Number: " + (row.receipt_no || ""), 12, bold);
  line("Customer: " + (row.name || "Customer"), 12);
  line("Account: " + (row.account || "-"), 12);
  line("Amount Paid: " + String(peso(row.amount)).replace("₱", "PHP "), 12);
  line("Reference: " + (row.reference_no || "-"), 12);
  line("Date: " + String(row.created_at || "").slice(0, 10), 12);
  line("VERIFIED AND PROCESSED", 12, bold);
  if (proof && proof.bytes && proof.bytes.length) {
    try {
      var image = String(proof.type || "").indexOf("png") !== -1 ? await doc.embedPng(proof.bytes) : await doc.embedJpg(proof.bytes);
      var width = 280;
      var height = Math.min(320, image.height * (width / image.width));
      page.drawImage(image, { x: 48, y: Math.max(48, y - height - 12), width: width, height: height });
    } catch (error) {}
  }
  return doc.save();
}

export async function onRequestPost(context) {
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var body = await context.request.json().catch(function () { return {}; });
  var receiptId = String(body.receiptId || body.receipt_id || "");
  var paymentId = String(body.paymentId || body.payment_id || "");
  var invoiceId = String(body.invoiceId || body.invoice_id || "");
  if (!uuidOk(receiptId) && !uuidOk(paymentId) && !uuidOk(invoiceId)) return json({ status: "not_found" }, 400);

  if (uuidOk(paymentId)) {
    var ensured = await rpc(admin.access, "ensure_payment_receipt", { p_payment: paymentId });
    if (ensured.ok && ensured.body && ensured.body.id) receiptId = String(ensured.body.id);
  }

  var loaded = await rpc(admin.access, "receipt_for_send", {
    p_receipt: uuidOk(receiptId) ? receiptId : null,
    p_payment: uuidOk(paymentId) ? paymentId : null,
    p_invoice: uuidOk(invoiceId) ? invoiceId : null
  });
  if (!loaded.ok || !loaded.body || !loaded.body.id) return json({ status: "not_found" }, 404);
  var row = loaded.body;
  var who = staffEmail(admin.access);
  var note = who ? "receipt by " + who : "receipt";
  if (!row.messenger_psid) {
    await logReceiptSend(admin.access, row, "no_match", note);
    return json({ status: "no_match" });
  }
  if (outsideWindow(row.messenger_last_interaction_at, new Date())) {
    await logReceiptSend(admin.access, row, "outside_24h_window", note);
    return json({ status: "outside_24h_window" });
  }
  var token = await rpc(admin.access, "issue_receipt_token", { p_receipt: row.id });
  var raw = token.ok ? String(token.body || "") : "";
  if (!/^[a-f0-9]{64}$/.test(raw)) return json({ status: "no_link" }, 502);
  var origin = new URL(context.request.url).origin;
  var text = receiptReplyText({
    receiptNo: row.receipt_no,
    account: row.account,
    amount: peso(row.amount),
    date: String(row.created_at || "").slice(0, 10)
  }, origin + "/receipt/" + raw);
  var env = context.env || {};
  var sent = await graphSend(env, row.messenger_psid, text);
  var pdf = sent.ok ? await buildReceiptPdf(row, await proofBytes(admin.access, row.payment_id || paymentId)) : null;
  var file = sent.ok && pdf ? await graphSendFile(env, row.messenger_psid, (row.receipt_no || "receipt") + ".pdf", pdf) : { ok: false };
  var ok = !!(sent.ok && file.ok);
  await logReceiptSend(admin.access, row, ok ? "receipt_sent" : "graph_error", ok ? note : (((file && file.message) || sent.message || "receipt") + (who ? " by " + who : "")));
  var graphMessage = String((file && file.message) || sent.message || "");
  if (!ok && /24 hour|outside the allowed window|messaging window/i.test(graphMessage)) {
    return json({ status: "outside_24h_window", receipt_no: row.receipt_no || "" });
  }
  return json({ status: ok ? "sent" : "graph_error", receipt_no: row.receipt_no || "" });
}
