import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { statementFromRow, soaFileName } from "./rules.js";
import { logoBytes, qrBytes, regularFontBytes, boldFontBytes } from "./brand.js";

var PAGE_W = 595.28;
var PAGE_H = 841.89;
var S = 72 / 96;
var RED = rgb(227 / 255, 27 / 255, 35 / 255);
var RED_SOFT = rgb(255 / 255, 77 / 255, 85 / 255);
var INK = rgb(28 / 255, 28 / 255, 28 / 255);
var BLACK = rgb(26 / 255, 26 / 255, 26 / 255);
var PINK = rgb(253 / 255, 232 / 255, 234 / 255);
var WHITE = rgb(1, 1, 1);

function xOf(px) { return px * S; }
function yOf(pxFromTop) { return PAGE_H - pxFromTop * S; }

function asStatement(input) {
  if (input && input.periodStart && input.totalDue != null && input.invoiceNumber != null) return input;
  return statementFromRow(input || {});
}

function money(amount) {
  var num = Number(amount);
  if (isNaN(num)) num = 0;
  var sign = num < 0 ? "-" : "";
  return sign + "₱" + Math.abs(num).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function drawTracked(page, text, x, y, size, font, color, tracking) {
  var cursor = x;
  var i;
  for (i = 0; i < text.length; i++) {
    var ch = text.charAt(i);
    page.drawText(ch, { x: cursor, y: y, size: size, font: font, color: color });
    cursor += font.widthOfTextAtSize(ch, size) + tracking;
  }
  return cursor - x;
}

function wrap(text, font, size, width) {
  var words = String(text || "").split(/\s+/);
  var lines = [];
  var line = "";
  words.forEach(function (word) {
    var next = line ? line + " " + word : word;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  });
  if (line) lines.push(line);
  return lines;
}

async function buildSoaPdf(input) {
  var model = asStatement(input);
  if (!model) return null;
  var doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  var page = doc.addPage([PAGE_W, PAGE_H]);
  var font = await doc.embedFont(regularFontBytes, { subset: true });
  var bold = await doc.embedFont(boldFontBytes, { subset: true });
  var logo = await doc.embedPng(logoBytes);
  var qr = await doc.embedPng(qrBytes);

  function path(d, color) {
    page.drawSvgPath(d, { x: 0, y: PAGE_H, scale: S, color: color });
  }
  path("M 470 0 L 794 0 L 794 210 Z", RED_SOFT);
  path("M 620 0 L 794 0 L 794 120 Z", BLACK);
  path("M 0 930 L 0 1123 L 240 1123 Z", RED_SOFT);
  path("M 0 1000 L 0 1123 L 150 1123 Z", BLACK);
  page.drawLine({ start: { x: xOf(430), y: yOf(0) }, end: { x: xOf(794), y: yOf(250) }, thickness: 3, color: BLACK });
  page.drawLine({ start: { x: xOf(520), y: yOf(0) }, end: { x: xOf(794), y: yOf(170) }, thickness: 7.5, color: RED });
  page.drawLine({ start: { x: xOf(0), y: yOf(860) }, end: { x: xOf(280), y: yOf(1123) }, thickness: 3, color: BLACK });
  page.drawLine({ start: { x: xOf(0), y: yOf(940) }, end: { x: xOf(180), y: yOf(1123) }, thickness: 6, color: RED });

  var left = xOf(53);
  var right = xOf(741);
  var logoH = xOf(78);
  var logoW = logoH * (logo.width / logo.height);
  page.drawImage(logo, { x: left, y: yOf(60 + 78), width: logoW, height: logoH });

  var dueLabel = "TOTAL DUE AMOUNT:";
  var dueAmount = money(model.totalDue);
  var dueSize = 21;
  var dueWidth = Math.max(bold.widthOfTextAtSize(dueLabel, 8), bold.widthOfTextAtSize(dueAmount, dueSize)) + 24;
  var dueX = right - dueWidth;
  var dueTop = 60;
  var dueH = 78;
  page.drawRectangle({ x: dueX, y: yOf(dueTop + dueH), width: dueWidth, height: xOf(dueH), color: PINK });
  page.drawText(dueLabel, { x: dueX + 10, y: yOf(dueTop + 22), size: 8, font: bold, color: INK });
  var amountWidth = bold.widthOfTextAtSize(dueAmount, dueSize);
  var amountX = dueX + dueWidth - 12 - amountWidth;
  var amountY = yOf(dueTop + 58);
  page.drawText(dueAmount, { x: amountX, y: amountY, size: dueSize, font: bold, color: RED });
  page.drawLine({
    start: { x: amountX, y: amountY - 3 },
    end: { x: amountX + amountWidth, y: amountY - 3 },
    thickness: 1.4,
    color: INK
  });

  var y = 156;
  function labeled(label, value, x, yy) {
    page.drawText(label, { x: x, y: yOf(yy), size: 10, font: bold, color: INK });
    page.drawText(value, { x: x + bold.widthOfTextAtSize(label, 10) + 4, y: yOf(yy), size: 10, font: font, color: INK });
  }
  labeled("Name:", model.name, left, y);
  labeled("Address:", model.address, left, y + 18);

  var metaY = y + 48;
  labeled("Billing Period:", model.periodStart + " to " + model.periodEnd, left, metaY);
  labeled("Bill Date:", model.invoiceDate, left, metaY + 18);
  var rightCol = xOf(470);
  labeled("Account number:", model.accountNumber, rightCol, metaY);
  labeled("Bill number:", model.invoiceNumber, rightCol, metaY + 18);
  labeled("Plan:", model.plan, rightCol, metaY + 36);

  var title = "STATEMENT OF ACCOUNT";
  var titleSize = 16;
  var tracking = titleSize * 0.14;
  var titleWidth = 0;
  var ti;
  for (ti = 0; ti < title.length; ti++) titleWidth += bold.widthOfTextAtSize(title.charAt(ti), titleSize) + tracking;
  titleWidth -= tracking;
  var titleY = metaY + 78;
  drawTracked(page, title, (PAGE_W - titleWidth) / 2, yOf(titleY), titleSize, bold, RED, tracking);

  var tableTop = titleY + 28;
  var tableRight = right;
  function rule(yy) {
    page.drawLine({ start: { x: left, y: yOf(yy) }, end: { x: tableRight, y: yOf(yy) }, thickness: 1.6, color: INK });
  }
  rule(tableTop);
  page.drawText("BILL SUMMARY", { x: left, y: yOf(tableTop + 16), size: 10, font: bold, color: RED });
  var amountHead = "AMOUNT";
  page.drawText(amountHead, {
    x: tableRight - bold.widthOfTextAtSize(amountHead, 10),
    y: yOf(tableTop + 16),
    size: 10,
    font: bold,
    color: RED
  });
  rule(tableTop + 22);

  var rowY = tableTop + 46;
  function section(text, yy) {
    page.drawText(text, { x: left, y: yOf(yy), size: 10, font: bold, color: RED });
  }
  function rowLine(label, value, yy, weight) {
    var face = weight === "bold" ? bold : font;
    var size = weight === "bold" ? 11 : 10;
    page.drawText(label, { x: left, y: yOf(yy), size: size, font: face, color: INK });
    if (value) {
      page.drawText(value, { x: tableRight - face.widthOfTextAtSize(value, size), y: yOf(yy), size: size, font: face, color: INK });
    }
  }
  section("PREVIOUS CHARGES", rowY);
  rowY += 20;
  rowLine("Your Previous Bill", money(model.previousBill), rowY);
  rowY += 16;
  rowLine("Total Payment Received - Thank You!", "(" + money(model.paymentsReceived) + ")", rowY);
  rowY += 16;
  rowLine("Previous Balance (Due Immediately)", money(model.previousBalance), rowY);
  rowY += 14;
  rule(rowY);
  rowY += 24;
  section("CURRENT CHARGES", rowY);
  rowY += 20;
  rowLine("TOTAL CURRENT CHARGES", money(model.currentCharges), rowY);
  rowY += 16;
  rowLine("Please pay on or before " + model.dueDate, "", rowY);
  if (model.paidOnInvoice) {
    rowY += 16;
    rowLine("Less: Payments", "(" + money(model.paidOnInvoice) + ")", rowY);
  }
  rowY += 22;
  rowLine("TOTAL DUE (OVERDUE + CURRENT)", money(model.totalDue) + (model.paid ? " Paid" : ""), rowY, "bold");

  var footTop = rowY + 48;
  var qrSize = xOf(128);
  page.drawImage(qr, { x: left, y: yOf(footTop + 128), width: qrSize, height: qrSize });
  var caption = wrap("Scan to pay via InstaPay / GCash", bold, 9, xOf(140));
  caption.forEach(function (line, index) {
    page.drawText(line, { x: left, y: yOf(footTop + 128 + 16 + index * 12), size: 9, font: bold, color: INK });
  });

  var remind = "Please pay the full balance on or before " + model.dueDate +
    ". A 14-day grace period runs until " + model.graceEnd +
    ". After that, service is temporarily disconnected if there is no payment and no promissory note. Check the charges in this invoice and message us on our Facebook Page about any discrepancies within 15 days of the invoice date. If no issue is raised, the charges in this invoice will be considered correct.";
  var boxW = xOf(348);
  var boxX = right - boxW;
  var remindLines = wrap(remind, font, 9, boxW - 20);
  var boxH = xOf(28 + remindLines.length * 13);
  var boxTop = footTop;
  page.drawRectangle({ x: boxX, y: yOf(boxTop + (boxH / S)), width: boxW, height: boxH, color: RED });
  page.drawText("IMPORTANT REMINDERS", { x: boxX + 10, y: yOf(boxTop + 18), size: 10, font: bold, color: WHITE });
  remindLines.forEach(function (line, index) {
    page.drawText(line, { x: boxX + 10, y: yOf(boxTop + 36 + index * 13), size: 9, font: font, color: WHITE });
  });

  var bytes = await doc.save();
  return { bytes: bytes, fileName: soaFileName(model.invoiceNumber), model: model };
}

function soaPdfResponse(built) {
  if (!built || !built.bytes) return null;
  return new Response(built.bytes, {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": "attachment; filename=\"" + built.fileName + "\"",
      "cache-control": "no-store"
    }
  });
}

export { buildSoaPdf, soaPdfResponse, money };
