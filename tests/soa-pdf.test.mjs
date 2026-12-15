import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { buildSoaPdf } from "../functions/api/soa/pdf.js";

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

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
