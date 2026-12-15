import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { billingDates, peso, soaFileName } from "./rules.js";

function money(amount) {
  return "PHP " + peso(amount).replace(/^₱/, "");
}

function soaModel(row) {
  var dates = row.dates || billingDates({
    due_date: row.due_date,
    period: row.period
  }, { due_date_number: row.due_date_number });
  if (!dates) return null;
  var amount = Number(row.amount) || 0;
  var previous = Number(row.previous_balance) || 0;
  return {
    name: row.name || "Customer",
    accountNumber: row.account_number || "—",
    billNumber: row.bill_number || "—",
    period: dates.periodStartLabel + " to " + dates.periodEndLabel,
    invoiceDate: dates.invoiceDateLabel,
    dueDate: dates.dueLabel,
    amount: money(amount),
    previous: money(previous),
    total: money(amount + previous),
    grace: "A 14-day grace period runs until " + dates.graceEndLabel + ". After that, service is temporarily disconnected if there is no payment and no promissory note.",
    fileName: soaFileName(row.bill_number)
  };
}

async function buildSoaPdf(row, logoPng) {
  var model = soaModel(row);
  if (!model) return null;
  var doc = await PDFDocument.create();
  var page = doc.addPage([595.28, 841.89]);
  var font = await doc.embedFont(StandardFonts.Helvetica);
  var bold = await doc.embedFont(StandardFonts.HelveticaBold);
  var red = rgb(0.89, 0.11, 0.14);
  var y = 790;
  if (logoPng) {
    try {
      var image = await doc.embedPng(logoPng);
      var scale = Math.min(160 / image.width, 52 / image.height);
      page.drawImage(image, { x: 48, y: y - 40, width: image.width * scale, height: image.height * scale });
      y = 730;
    } catch (err) {
      y = 780;
    }
  }
  page.drawText("FiberBro", { x: 48, y: y, size: 12, font: bold, color: red });
  y -= 28;
  page.drawText("STATEMENT OF ACCOUNT", { x: 48, y: y, size: 18, font: bold, color: red });
  y -= 36;
  var lines = [
    ["Name", model.name],
    ["Account number", model.accountNumber],
    ["Bill number", model.billNumber],
    ["Invoice period", model.period],
    ["Invoice date", model.invoiceDate],
    ["Due date", model.dueDate],
    ["Amount", model.amount],
    ["Previous balance", model.previous],
    ["Total due", model.total]
  ];
  lines.forEach(function (line) {
    page.drawText(line[0], { x: 48, y: y, size: 11, font: bold });
    page.drawText(String(line[1]), { x: 190, y: y, size: 11, font: font });
    y -= 22;
  });
  y -= 12;
  var words = model.grace.split(" ");
  var sentence = "";
  words.forEach(function (word) {
    var next = sentence ? sentence + " " + word : word;
    if (font.widthOfTextAtSize(next, 11) > 480) {
      page.drawText(sentence, { x: 48, y: y, size: 11, font: font });
      y -= 16;
      sentence = word;
    } else sentence = next;
  });
  if (sentence) page.drawText(sentence, { x: 48, y: y, size: 11, font: font });
  var bytes = await doc.save();
  return { bytes: bytes, fileName: model.fileName, model: model };
}

export { buildSoaPdf, soaModel };
