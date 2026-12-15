import { inflateSync } from "node:zlib";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { buildSoaPdf } from "../functions/api/soa/pdf.js";

var failed = 0;
function check(name, ok) {
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name);
  } else console.log("ok " + name);
}

function pdfText(bytes) {
  var raw = Buffer.from(bytes);
  var text = raw.toString("latin1");
  var parts = [];
  var start = 0;
  while (true) {
    var at = text.indexOf("stream", start);
    if (at < 0) break;
    var dataStart = at + 6;
    if (text.charAt(dataStart) === "\r") dataStart += 1;
    if (text.charAt(dataStart) === "\n") dataStart += 1;
    var end = text.indexOf("endstream", dataStart);
    if (end < 0) break;
    var slice = raw.subarray(dataStart, end);
    var out = slice;
    try { out = inflateSync(slice); } catch (err) {}
    parts.push(out.toString("latin1"));
    start = end + 9;
  }
  return parts.join("\n").replace(/<([0-9A-Fa-f]+)>/g, function (_, hex) {
    var chars = "";
    var i;
    for (i = 0; i + 1 < hex.length; i += 2) chars += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
    return chars;
  });
}

var logo = null;
try { logo = readFileSync(new URL("../assets/img/soa-logo.png", import.meta.url)); } catch (err) {}

var built = await buildSoaPdf({
  name: "Juan Dela Cruz",
  account_number: "FB-1020",
  bill_number: "20261215001411",
  amount: 1000,
  previous_balance: 0,
  due_date: "2026-12-20",
  period: "2026-12",
  due_date_number: 20
}, logo);

check("pdf was built", !!built && built.bytes.length > 500);
check("filename uses the bill number", built.fileName === "SOA-20261215001411.pdf");
check("starts with the PDF marker", Buffer.from(built.bytes).subarray(0, 5).toString() === "%PDF-");
var doc = await PDFDocument.load(built.bytes);
check("one page", doc.getPageCount() === 1);
var text = pdfText(built.bytes);
check("heading", text.indexOf("STATEMENT OF ACCOUNT") !== -1);
check("bill number", text.indexOf("20261215001411") !== -1);
check("period start", text.indexOf("November 21, 2026") !== -1);
check("due date", text.indexOf("December 20, 2026") !== -1);
check("invoice date", text.indexOf("December 10, 2026") !== -1);
check("grace end", text.indexOf("January 3, 2027") !== -1);
check("not a service invoice", text.indexOf("SERVICE INVOICE") === -1);

mkdirSync("/opt/cursor/artifacts", { recursive: true });
writeFileSync("/opt/cursor/artifacts/SOA-20261215001411.pdf", built.bytes);
console.log("wrote /opt/cursor/artifacts/SOA-20261215001411.pdf (" + built.bytes.length + " bytes)");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
