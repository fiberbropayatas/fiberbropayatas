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

var like = {
  id: "m-like",
  created_time: "2026-12-07T01:10:00+0000",
  from: { id: customerId },
  sticker: "369239263222822",
  attachments: { data: [{ type: "sticker", id: "369239263222822", mime_type: "image/png", image_data: { url: "https://scontent.xx.fbcdn.net/sticker/369239263222822.png" } }] }
};
check("Like sticker only is not listed", openScreenshot([like], pageId), null);
check("sticker after a real screenshot stays listed", openScreenshot([shot, like], pageId) && openScreenshot([shot, like], pageId).messageId, "m-shot");

var gif = {
  id: "m-gif",
  created_time: "2026-12-07T01:20:00+0000",
  from: { id: customerId },
  message: "",
  attachments: { data: [{ type: "sticker", mime_type: "image/gif", name: "wow.gif", image_data: { url: "https://scontent.xx.fbcdn.net/sticker/wow.gif" } }] }
};
check("GIF sticker is not listed", openScreenshot([gif], pageId), null);

var ordered = [
  { at: "2026-12-08T01:00:00+0000" },
  { at: "2026-12-07T01:00:00+0000" }
];
ordered.sort(function (a, b) { return String(a.at || "").localeCompare(String(b.at || "")); });
check("oldest unprocessed payment is first", [ordered[0].at, ordered[1].at], ["2026-12-07T01:00:00+0000", "2026-12-08T01:00:00+0000"]);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
