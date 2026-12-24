(function (root) {
  function normalizeRef(value) {
    var digits = String(value || "").replace(/\D/g, "");
    return digits || "";
  }

  function parseAmount(text) {
    var match = String(text || "").match(/(?:php|₱|amount)[^\d]{0,12}(\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2})/i);
    if (!match) match = String(text || "").match(/(\d{1,3}(?:,\d{3})*\.\d{2})/);
    if (!match) return null;
    var amount = Number(String(match[1]).replace(/,/g, ""));
    return isNaN(amount) ? null : amount;
  }

  function parseRef(text) {
    var labeled = String(text || "").match(/(?:ref(?:erence)?(?:\s*no\.?)?|reference number)[^\d]{0,16}(\d[\d\s-]{8,20}\d)/i);
    if (labeled) return normalizeRef(labeled[1]);
    var runs = String(text || "").match(/\d{10,16}/g) || [];
    runs.sort(function (a, b) { return b.length - a.length; });
    return runs[0] || "";
  }

  function parseDate(text) {
    var match = String(text || "").match(/((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}(?:[^\n]{0,16}\d{1,2}:\d{2}\s*(?:am|pm)?)?|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}(?:\s+\d{1,2}:\d{2}\s*(?:am|pm)?)?)/i);
    return match ? match[1].replace(/\s+/g, " ").trim() : "";
  }

  function parseReceiver(text) {
    var match = String(text || "").match(/(?:sent to|receiver|received by|to)\s*[:\-]?\s*([A-Za-z0-9 .,'-]{3,60})/i);
    return match ? match[1].replace(/\s+/g, " ").trim() : "";
  }

  function parseGcashReceipt(text, confidence) {
    var raw = String(text || "");
    var score = Number(confidence);
    if (isNaN(score)) score = 0;
    if (score > 1) score = score / 100;
    return {
      ref: parseRef(raw),
      amount: parseAmount(raw),
      date: parseDate(raw),
      receiver: parseReceiver(raw),
      confidence: Math.max(0, Math.min(1, score)),
      raw_text: raw.slice(0, 8000)
    };
  }

  root.FiberBroGcashOcr = { parseGcashReceipt: parseGcashReceipt, normalizeRef: normalizeRef };
  if (typeof module !== "undefined" && module.exports) module.exports = root.FiberBroGcashOcr;
})(typeof window !== "undefined" ? window : globalThis);
