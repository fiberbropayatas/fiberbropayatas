(function (root) {
  function csvEscape(value) {
    var text = value == null ? "" : String(value);
    if (/^[=+\-@]/.test(text)) text = "'" + text;
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function toCsv(rows, columns) {
    var lines = [columns.map(function (col) { return csvEscape(col.label); }).join(",")];
    (rows || []).forEach(function (row) {
      lines.push(columns.map(function (col) { return csvEscape(row[col.key]); }).join(","));
    });
    return lines.join("\r\n");
  }

  function parseCsv(text) {
    var rows = [];
    var row = [];
    var cell = "";
    var quoted = false;
    var source = String(text || "").replace(/^\uFEFF/, "");
    var i;
    for (i = 0; i < source.length; i++) {
      var ch = source.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (source.charAt(i + 1) === '"') { cell += '"'; i += 1; }
          else quoted = false;
        } else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (ch !== "\r") cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (item) { return item.some(function (value) { return String(value || "").trim(); }); });
  }

  function previewImport(text, existing) {
    var table = parseCsv(text);
    if (!table.length) return [];
    var headers = table[0].map(function (item) { return String(item || "").trim().toLowerCase().replace(/\s+/g, "_"); });
    var seen = {};
    var byAccount = {};
    (existing || []).forEach(function (row) {
      var key = String(row.account_number || "").trim().toUpperCase();
      if (!key) return;
      if (!byAccount[key]) byAccount[key] = [];
      byAccount[key].push(row);
    });
    return table.slice(1).map(function (cells, index) {
      var record = {};
      headers.forEach(function (header, col) { record[header] = String(cells[col] || "").trim(); });
      var account = String(record.account_number || "").trim();
      var name = record.name || [record.first_name, record.last_name].filter(Boolean).join(" ");
      var key = account.toUpperCase();
      var result = { line: index + 2, account_number: account, name: name, record: record, action: "new", error: "" };
      if (!account) result.error = "Account number is required.";
      else if (!name) result.error = "Name is required.";
      else if (seen[key]) result.error = "Duplicate account number in this file.";
      else if ((byAccount[key] || []).length > 1) result.error = "More than one existing customer uses this account number.";
      else if ((byAccount[key] || [])[0] && byAccount[key][0].stage === "archived") result.error = "Archived customers are not updated.";
      else if ((byAccount[key] || [])[0]) {
        result.action = "update";
        result.existing = byAccount[key][0];
      }
      if (key) seen[key] = true;
      if (result.error) result.action = "error";
      return result;
    });
  }

  var api = { csvEscape: csvEscape, toCsv: toCsv, parseCsv: parseCsv, previewImport: previewImport };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.FiberBroMasterCsv = api;
})(typeof window !== "undefined" ? window : globalThis);
