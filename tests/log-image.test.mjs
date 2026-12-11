import vm from "node:vm";
import { readFileSync } from "node:fs";

var sandbox = {};
vm.runInNewContext(readFileSync(new URL("../admin/log-image.js", import.meta.url), "utf8"), sandbox);
var image = sandbox.FiberBroLogImage;
var failed = 0;

function check(name, actual, expected) {
  var ok = actual === expected;
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + actual + "\n  want " + expected);
  } else console.log("ok " + name);
}

var jpeg = "aGVsbG8=";
check("jpeg data url", image.src("image/jpeg", jpeg), "data:image/jpeg;base64," + jpeg);
check("jpg maps to jpeg", image.src(" image/JPG ", jpeg), "data:image/jpeg;base64," + jpeg);
check("png", image.src("image/png", jpeg), "data:image/png;base64," + jpeg);
check("webp", image.src("image/webp", jpeg), "data:image/webp;base64," + jpeg);
check("gif", image.src("image/gif", jpeg), "data:image/gif;base64," + jpeg);
check("svg is rejected", image.src("image/svg+xml", jpeg), "");
check("html is rejected", image.src("text/html", jpeg), "");
check("empty base64 is rejected", image.src("image/png", ""), "");
check("markup in base64 is rejected", image.src("image/png", "<svg onload=alert(1)>"), "");
check("mismatched data prefix is rejected", image.src("image/png", "data:image/svg+xml;base64," + jpeg), "");
check("matching data prefix is kept", image.src("image/png", "data:image/png;base64," + jpeg), "data:image/png;base64," + jpeg);
check("proof path", image.proofPath("proofs/shot.jpg"), "proofs/shot.jpg");
check("proof traversal is rejected", image.proofPath("../secret.png"), "");
check("proof script path is rejected", image.proofPath("shot.svg"), "");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
