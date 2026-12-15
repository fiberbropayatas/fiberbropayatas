import { createRequire } from "node:module";

var require = createRequire(import.meta.url);
var manual = require("../admin/manual-section.js");
var failed = 0;

function check(name, ok) {
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name);
  } else console.log("ok " + name);
}

var closed = manual.section("billing", "<form id=\"add-bill\"></form>", false);
check("closed label is Manual input", closed.indexOf(">Manual input</button>") !== -1);
check("closed body is hidden", closed.indexOf("id=\"manual-billing\" hidden") !== -1);
check("note is inside the section", closed.indexOf(manual.note) !== -1);
check("form id stays in the markup", closed.indexOf("id=\"add-bill\"") !== -1);

var open = manual.section("payments", "<form id=\"cash-form\"></form>", true);
check("open label is Hide manual input", open.indexOf(">Hide manual input</button>") !== -1);
check("open body is not hidden", open.indexOf("id=\"manual-payments\" hidden") === -1 && open.indexOf("id=\"manual-payments\"") !== -1);
check("unsafe key characters are dropped", manual.section("pay ments!", "", false).indexOf("data-manual=\"payments\"") !== -1);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
