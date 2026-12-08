import { openScreenshot, stillUnprocessed } from "../functions/api/messenger/payment-rule.js";

var pageId = "721922910999905";
var customerId = "999";
var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else {
    console.log("ok " + name);
  }
}

var shot = {
  id: "m-shot",
  created_time: "2026-12-07T01:00:00+0000",
  from: { id: customerId },
  message: "",
  attachments: { data: [{ mime_type: "image/jpeg", image_data: { url: "https://scontent.xx.fbcdn.net/shot.jpg" } }] }
};

var kept = openScreenshot([shot], pageId);
check("screenshot with no reply is kept", kept && kept.messageId, "m-shot");
check("kept shot is unprocessed", stillUnprocessed(kept, false, ""), true);

var receipt = {
  id: "m-receipt",
  created_time: "2026-12-07T02:00:00+0000",
  from: { id: pageId },
  message: "Here is your Receipt"
};
check("screenshot then receipt is removed", openScreenshot([shot, receipt], pageId), null);

var resibo = {
  id: "m-resibo",
  created_time: "2026-12-07T02:00:00+0000",
  from: { id: pageId },
  message: "Resibo attached"
};
check("screenshot then resibo is removed", openScreenshot([shot, resibo], pageId), null);

var pdf = {
  id: "m-pdf",
  created_time: "2026-12-07T02:00:00+0000",
  from: { id: pageId },
  message: "",
  attachments: { data: [{ mime_type: "application/pdf", name: "receipt.pdf", file_url: "https://cdn.fbsbx.com/receipt.pdf" }] }
};
check("screenshot then page pdf is removed", openScreenshot([shot, pdf], pageId), null);

check("done removes the row", stillUnprocessed(kept, true, ""), false);
check("later logbook removes the row", stillUnprocessed(kept, false, "2026-12-07T03:00:00+0000"), false);
check("earlier logbook keeps the row", stillUnprocessed(kept, false, "2026-12-07T00:30:00+0000"), true);

var earlierPageImage = {
  id: "m-old",
  created_time: "2026-12-07T00:30:00+0000",
  from: { id: pageId },
  message: "photo",
  attachments: { data: [{ mime_type: "image/jpeg", image_data: { url: "https://scontent.xx.fbcdn.net/old.jpg" } }] }
};
check("page image before the screenshot does not clear it", openScreenshot([earlierPageImage, shot], pageId) && openScreenshot([earlierPageImage, shot], pageId).messageId, "m-shot");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
