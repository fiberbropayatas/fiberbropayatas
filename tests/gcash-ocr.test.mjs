import { createRequire } from "module";

var require = createRequire(import.meta.url);
var ocr = require("../admin/gcash-ocr.js");
var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

var parsed = ocr.parseGcashReceipt(
  "GCash\nAmount PHP 1,200.00\nRef No. 1234 567 890123\nDec 24, 2026 8:15 AM\nSent to FIBERBRO PAYATAS",
  86
);
check("reference digits are normalized", parsed.ref, "1234567890123");
check("amount is read", parsed.amount, 1200);
check("receiver is read", parsed.receiver, "FIBERBRO PAYATAS");
check("confidence is stored as a fraction", parsed.confidence, 0.86);
check("a short note does not invent a reference", ocr.parseGcashReceipt("paid thanks", 0.2).ref, "");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
