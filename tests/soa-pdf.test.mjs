import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { buildSoaPdf } from "../functions/api/soa/pdf.js";
import { onRequest as adminSoaPdf } from "../functions/api/admin/soa-pdf.js";
import { onRequestGet as publicSoa } from "../functions/soa/[token].js";

var require = createRequire(import.meta.url);
var soa = require("../assets/js/soa.js");
var failed = 0;

function check(name, ok) {
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name);
  } else console.log("ok " + name);
}

function pdfText(bytes, path) {
  writeFileSync(path, bytes);
  return execFileSync("pdftotext", ["-layout", path, "-"], { encoding: "utf8" });
}

var model = soa.build(
  { name: "Juan Dela Cruz", address: "12 Sample Street", area: "Payatas, Quezon City", account_number: "FB-1020", plan_speed: "50 Mbps", due_date_number: 20 },
  { id: "bill", period: "2026-12", due_date: "2026-12-20", amount: 1000, previous_balance: 0, status: "unpaid", bill_number: "20261215001411", created_at: "2026-12-01" },
  [{ id: "bill", period: "2026-12", amount: 1000, previous_balance: 0, status: "unpaid" }],
  []
);
var built = await buildSoaPdf(model);
check("pdf was built", !!built && built.bytes.length > 1000 && built.bytes.length < 300000);
check("filename uses the bill number", built.fileName === "SOA-20261215001411.pdf");
check("starts with the PDF marker", Buffer.from(built.bytes).subarray(0, 5).toString() === "%PDF-");
var doc = await PDFDocument.load(built.bytes);
check("one page", doc.getPageCount() === 1);
var outDir = process.env.SOA_PDF_OUT || "./tmp";
mkdirSync(outDir, { recursive: true });
var outPath = outDir.replace(/\/$/, "") + "/" + built.fileName;
var text = pdfText(built.bytes, outPath);
check("heading", text.indexOf("STATEMENT OF ACCOUNT") !== -1);
check("billing period label", text.indexOf("Billing Period") !== -1);
check("bill date label", text.indexOf("Bill Date") !== -1);
check("old invoice period label is gone", text.indexOf("Invoice Period") === -1);
check("old invoice date label is gone", text.indexOf("Invoice Date") === -1);
check("bill number label", text.indexOf("Bill number") !== -1);
check("bill number value", text.indexOf("20261215001411") !== -1);
check("period start", text.indexOf("November 21, 2026") !== -1);
check("due date", text.indexOf("December 20, 2026") !== -1);
check("invoice date", text.indexOf("December 10, 2026") !== -1);
check("grace end", text.indexOf("January 3, 2027") !== -1);
check("total due label", text.indexOf("TOTAL DUE (OVERDUE + CURRENT)") !== -1);
check("peso amount", text.indexOf("₱1,000.00") !== -1);
check("not a service invoice", text.indexOf("SERVICE INVOICE") === -1);
console.log("wrote " + outPath + " (" + built.bytes.length + " bytes)");

function jsonResponse(body, status) {
  return {
    ok: (status || 200) < 300,
    status: status || 200,
    json: async function () { return body; }
  };
}

var invoiceId = "11111111-1111-4111-8111-111111111111";
var sample = {
  id: invoiceId,
  bill_number: "20261215001411",
  amount: 1000,
  due_date: "2026-12-20",
  period: "2026-12",
  previous_balance: 0,
  status: "unpaid",
  name: "Juan Dela Cruz",
  address: "12 Sample Street",
  area: "Payatas, Quezon City",
  account_number: "FB-1020",
  plan_speed: "50 Mbps",
  due_date_number: 20
};
var calls = [];
var originalFetch = globalThis.fetch;
globalThis.fetch = async function (url) {
  var target = String(url);
  calls.push(target);
  if (target.indexOf("/is_admin") !== -1) return jsonResponse(true);
  if (target.indexOf("/soa_invoice_for_send") !== -1) return jsonResponse(sample);
  if (target.indexOf("/payments?") !== -1) return jsonResponse([]);
  if (target.indexOf("/invoices?") !== -1) return jsonResponse([{ id: invoiceId, period: sample.period, status: sample.status }]);
  if (target.indexOf("/soa_by_token") !== -1) {
    return jsonResponse({
      customer: {
        name: sample.name,
        account_number: sample.account_number,
        address: sample.address,
        area: sample.area,
        plan_speed: sample.plan_speed,
        due_date_number: sample.due_date_number
      },
      invoice: {
        id: sample.id,
        period: sample.period,
        due_date: sample.due_date,
        amount: sample.amount,
        previous_balance: sample.previous_balance,
        bill_number: sample.bill_number,
        status: sample.status
      }
    });
  }
  throw new Error("unexpected " + target);
};

var denied = await adminSoaPdf({
  request: new Request("https://fiberbro.pages.dev/api/admin/soa-pdf", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ invoice_id: invoiceId })
  })
});
check("endpoint rejects a request without an admin", denied.status === 401);
check("a rejected download does not call the database", calls.length === 0);

calls.length = 0;
var allowed = await adminSoaPdf({
  request: new Request("https://fiberbro.pages.dev/api/admin/soa-pdf", {
    method: "POST",
    headers: { Authorization: "Bearer admin-token", "content-type": "application/json" },
    body: JSON.stringify({ invoice_id: invoiceId })
  })
});
var pdfBytes = Buffer.from(await allowed.arrayBuffer());
check("admin download is a PDF", allowed.status === 200 && allowed.headers.get("content-type") === "application/pdf" && pdfBytes.subarray(0, 5).toString() === "%PDF-");
check("admin filename uses the 14-digit bill number", allowed.headers.get("content-disposition") === "attachment; filename=\"SOA-20261215001411.pdf\"");
check("admin download is not cached", allowed.headers.get("cache-control") === "no-store");
check("admin download does not send or log", calls.every(function (url) {
  return url.indexOf("soa_sends") === -1 && url.indexOf("graph.facebook.com") === -1 && url.indexOf("/messages") === -1;
}));

var token = "a".repeat(64);
var linked = await publicSoa({
  params: { token: token },
  request: new Request("https://fiberbro.pages.dev/soa/" + token + "?format=pdf")
});
var linkedBytes = Buffer.from(await linked.arrayBuffer());
check("statement link can download the same PDF", linked.status === 200 && linkedBytes.subarray(0, 5).toString() === "%PDF-" && linked.headers.get("content-disposition") === "attachment; filename=\"SOA-20261215001411.pdf\"");

globalThis.fetch = originalFetch;

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
