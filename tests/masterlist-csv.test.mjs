import { createRequire } from "node:module";

var require = createRequire(import.meta.url);
var csv = require("../admin/masterlist-csv.js");
var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

check("formula cells are escaped", csv.csvEscape("=1+1"), "'=1+1");
check("quoted commas stay in one cell", csv.parseCsv('account_number,name\nFB1,"Reyes, Ana"')[1][1], "Reyes, Ana");
var preview = csv.previewImport(
  "account_number,name,account_status\nFB1,Ana Reyes,Active\nFB2,New Person,Active\nFB1,Again,Active\n,Missing,Active",
  [{ account_number: "FB1", name: "Ana Reyes", stage: "active", account_status: "Disconnected" }]
);
check("existing account is an update", preview[0].action, "update");
check("unknown account is new", preview[1].action, "new");
check("duplicate file account is an error", preview[2].action, "error");
check("missing account is an error", preview[3].action, "error");
var archived = csv.previewImport("account_number,name\nFB9,Old", [{ account_number: "FB9", stage: "archived" }]);
check("archived customers are not updated", archived[0].action, "error");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
