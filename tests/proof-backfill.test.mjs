import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

var require = createRequire(import.meta.url);
var backfill = require("../admin/proof-backfill.js");
var fflate = require("../assets/js/vendor/fflate-0.8.2.min.js");
var failed = 0;

function check(name, ok) {
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name);
  } else console.log("ok " + name);
}

globalThis.fflate = fflate;

var mapping = backfill.parseMapping("filename,payment_id\nPayment Process_Images/Shot One.jpg,11111111-1111-4111-8111-111111111111\nshot-two.jpg,22222222-2222-4222-8222-222222222222\nshot-two.jpg,22222222-2222-4222-8222-222222222222\n");
check("mapping uses the basename and drops duplicate payment ids", mapping.length === 2 && mapping[0].filename === "Shot One.jpg" && mapping[1].payment_id === "22222222-2222-4222-8222-222222222222");
check("proof path uses the payment id", backfill.proofPathFor("11111111-1111-4111-8111-111111111111") === "pp/11111111-1111-4111-8111-111111111111.jpg");
check("existing proof paths are treated as done", backfill.hasProof("pp/abc.jpg") && !backfill.hasProof("") && !backfill.hasProof(null));
check("already exists upload errors are treated as done", backfill.alreadyExists({ message: "The resource already exists" }));
check("failures csv stays downloadable", backfill.failuresCsv([{ filename: "a.jpg", payment_id: "id", reason: "missing" }]).indexOf("filename,payment_id,reason") === 0);

var html = backfill.sectionHtml();
check("proof backfill section has stable picker ids", html.indexOf('id="proof-backfill"') !== -1 && html.indexOf('id="proof-backfill-zips"') !== -1 && html.indexOf('id="proof-backfill-csv"') !== -1 && html.indexOf('id="proof-backfill-start"') !== -1 && html.indexOf(">Proof Backfill</h2>") !== -1);

var zipped = fflate.zipSync({
  "Payment Process_Images/Shot One.jpg": fflate.strToU8("fake-image-bytes")
}, { level: 6 });
var file = new File([zipped], "part-1.zip", { type: "application/zip" });
var indexed = await backfill.indexZip(file);
var found = backfill.findEntry([indexed], "Shot One.jpg");
check("zip index finds a file under Payment Process_Images", !!(found && found.entry));
var extracted = found ? await backfill.extractEntry(found.index, found.entry) : new Uint8Array();
check("zip entry extracts without loading the rest of the archive", fflate.strFromU8(extracted) === "fake-image-bytes");

var adminHtml = readFileSync(new URL("../admin/index.html", import.meta.url), "utf8");
var adminJs = readFileSync(new URL("../admin/admin.js", import.meta.url), "utf8");
check("admin loads the vendored zip reader before the backfill tool", adminHtml.indexOf("/assets/js/vendor/fflate-0.8.2.min.js") !== -1 && adminHtml.indexOf("/admin/proof-backfill.js?v=20270101c") !== -1 && adminHtml.indexOf("/assets/js/vendor/fflate-0.8.2.min.js") < adminHtml.indexOf("/admin/proof-backfill.js?v=20270101c"));
check("settings mounts the proof backfill tool", adminJs.indexOf("settings-proof-backfill") !== -1 && adminJs.indexOf("FiberBroProofBackfill.mount") !== -1);
check("backfill updates proof_path only when it is empty", readFileSync(new URL("../admin/proof-backfill.js", import.meta.url), "utf8").indexOf(".is(\"proof_path\", null)") !== -1 && readFileSync(new URL("../admin/proof-backfill.js", import.meta.url), "utf8").indexOf("upsert: false") !== -1);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
