(function (root) {
  var CONCURRENCY = 4;
  var MAX_EDGE = 800;
  var JPEG_QUALITY = 0.6;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function csvEscape(value) {
    var text = value == null ? "" : String(value);
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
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

  function basename(path) {
    var parts = String(path || "").replace(/\\/g, "/").split("/");
    return parts[parts.length - 1] || "";
  }

  function parseMapping(text) {
    var rows = parseCsv(text);
    if (!rows.length) return [];
    var header = rows[0].map(function (cell) { return String(cell || "").trim().toLowerCase(); });
    var fileAt = header.indexOf("filename");
    var idAt = header.indexOf("payment_id");
    if (fileAt === -1 || idAt === -1) throw new Error("Mapping CSV needs filename and payment_id columns.");
    var seen = {};
    var mapped = [];
    rows.slice(1).forEach(function (row) {
      var filename = basename(String(row[fileAt] || "").trim());
      var paymentId = String(row[idAt] || "").trim();
      if (!filename || !paymentId) return;
      if (seen[paymentId]) return;
      seen[paymentId] = true;
      mapped.push({ filename: filename, payment_id: paymentId });
    });
    return mapped;
  }

  function failuresCsv(rows) {
    var lines = ["filename,payment_id,reason"];
    (rows || []).forEach(function (row) {
      lines.push([csvEscape(row.filename), csvEscape(row.payment_id), csvEscape(row.reason)].join(","));
    });
    return lines.join("\r\n");
  }

  function proofPathFor(paymentId) {
    return "pp/" + paymentId + ".jpg";
  }

  function hasProof(path) {
    return String(path || "").trim() !== "";
  }

  function alreadyExists(error) {
    var text = String((error && (error.message || error.error || error.statusCode)) || error || "").toLowerCase();
    return text.indexOf("already exists") !== -1 || text.indexOf("duplicate") !== -1 || text.indexOf("409") !== -1;
  }

  function u16(view, offset) { return view.getUint16(offset, true); }
  function u32(view, offset) { return view.getUint32(offset, true); }
  function u64(view, offset) {
    var low = view.getUint32(offset, true);
    var high = view.getUint32(offset + 4, true);
    return high * 4294967296 + low;
  }

  function readSlice(file, start, length) {
    return file.slice(start, start + length).arrayBuffer();
  }

  function findEocd(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var i;
    for (i = bytes.byteLength - 22; i >= 0; i--) {
      if (u32(view, i) === 0x06054b50) return i;
    }
    return -1;
  }

  function zip64Extra(extra, needSize, needComp, needOffset) {
    var view = new DataView(extra.buffer, extra.byteOffset, extra.byteLength);
    var offset = 0;
    while (offset + 4 <= extra.byteLength) {
      var id = u16(view, offset);
      var size = u16(view, offset + 2);
      var cursor = offset + 4;
      if (id === 0x0001) {
        var out = {};
        if (needSize) { out.size = u64(view, cursor); cursor += 8; }
        if (needComp) { out.compressed = u64(view, cursor); cursor += 8; }
        if (needOffset) { out.offset = u64(view, cursor); }
        return out;
      }
      offset += 4 + size;
    }
    return {};
  }

  async function locateCentralDirectory(file) {
    var tailSize = Math.min(file.size, 65557);
    var tail = new Uint8Array(await readSlice(file, file.size - tailSize, tailSize));
    var eocdAt = findEocd(tail);
    if (eocdAt < 0) throw new Error("That ZIP file could not be read.");
    var view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
    var entries = u16(view, eocdAt + 10);
    var cdSize = u32(view, eocdAt + 12);
    var cdOffset = u32(view, eocdAt + 16);
    if (entries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
      var locatorAt = eocdAt - 20;
      if (locatorAt < 0 || u32(view, locatorAt) !== 0x07064b50) throw new Error("That ZIP64 file could not be read.");
      var zip64Offset = u64(view, locatorAt + 8);
      var zip64 = new DataView(await readSlice(file, zip64Offset, 56));
      if (u32(zip64, 0) !== 0x06064b50) throw new Error("That ZIP64 file could not be read.");
      entries = u64(zip64, 32);
      cdSize = u64(zip64, 40);
      cdOffset = u64(zip64, 48);
    }
    return { entries: entries, cdSize: cdSize, cdOffset: cdOffset };
  }

  async function indexZip(file) {
    var loc = await locateCentralDirectory(file);
    var cd = new Uint8Array(await readSlice(file, loc.cdOffset, loc.cdSize));
    var view = new DataView(cd.buffer, cd.byteOffset, cd.byteLength);
    var offset = 0;
    var byName = {};
    var i;
    for (i = 0; i < loc.entries && offset + 46 <= cd.byteLength; i++) {
      if (u32(view, offset) !== 0x02014b50) break;
      var method = u16(view, offset + 10);
      var flags = u16(view, offset + 8);
      var compressed = u32(view, offset + 20);
      var uncompressed = u32(view, offset + 24);
      var nameLen = u16(view, offset + 28);
      var extraLen = u16(view, offset + 30);
      var commentLen = u16(view, offset + 32);
      var localOffset = u32(view, offset + 42);
      var nameBytes = cd.subarray(offset + 46, offset + 46 + nameLen);
      var extra = cd.subarray(offset + 46 + nameLen, offset + 46 + nameLen + extraLen);
      var name = new TextDecoder("utf-8").decode(nameBytes);
      if (uncompressed === 0xffffffff || compressed === 0xffffffff || localOffset === 0xffffffff) {
        var z64 = zip64Extra(extra, uncompressed === 0xffffffff, compressed === 0xffffffff, localOffset === 0xffffffff);
        if (z64.size != null) uncompressed = z64.size;
        if (z64.compressed != null) compressed = z64.compressed;
        if (z64.offset != null) localOffset = z64.offset;
      }
      if (name && name.charAt(name.length - 1) !== "/") {
        var key = basename(name).toLowerCase();
        if (!byName[key] || /payment process_images/i.test(name)) {
          byName[key] = {
            name: name,
            method: method,
            flags: flags,
            compressed: compressed,
            uncompressed: uncompressed,
            localOffset: localOffset
          };
        }
      }
      offset += 46 + nameLen + extraLen + commentLen;
    }
    return { file: file, byName: byName };
  }

  async function extractEntry(index, entry) {
    var header = new DataView(await readSlice(index.file, entry.localOffset, 30));
    if (u32(header, 0) !== 0x04034b50) throw new Error("ZIP entry header is invalid.");
    var nameLen = u16(header, 26);
    var extraLen = u16(header, 28);
    var dataStart = entry.localOffset + 30 + nameLen + extraLen;
    var compressed = new Uint8Array(await readSlice(index.file, dataStart, entry.compressed));
    if (entry.method === 0) return compressed;
    if (entry.method !== 8) throw new Error("Unsupported ZIP compression.");
    var inflate = root.fflate && root.fflate.inflateSync;
    if (!inflate) throw new Error("ZIP reader is not loaded.");
    return inflate(compressed);
  }

  function findEntry(indexes, filename) {
    var key = basename(filename).toLowerCase();
    var i;
    for (i = 0; i < indexes.length; i++) {
      if (indexes[i].byName[key]) return { index: indexes[i], entry: indexes[i].byName[key] };
    }
    return null;
  }

  async function downscaleJpeg(bytes) {
    var blob = new Blob([bytes], { type: "image/jpeg" });
    var bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    var longEdge = Math.max(bitmap.width, bitmap.height) || 1;
    var scale = longEdge > MAX_EDGE ? MAX_EDGE / longEdge : 1;
    var width = Math.max(1, Math.round(bitmap.width * scale));
    var height = Math.max(1, Math.round(bitmap.height * scale));
    var canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    if (bitmap.close) bitmap.close();
    var out = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY); });
    canvas.width = 0;
    canvas.height = 0;
    if (!out) throw new Error("Could not compress the screenshot.");
    return out;
  }

  function sectionHtml() {
    return "<div id=\"proof-backfill\" class=\"proof-backfill\">" +
      "<h2>Proof Backfill</h2>" +
      "<p class=\"muted\">Upload historical payment screenshots into private storage. Choose the ZIP parts and the mapping CSV, then start. Existing proof paths are left unchanged.</p>" +
      "<div class=\"grid two\">" +
      "<div class=\"field\"><label for=\"proof-backfill-zips\">ZIP files</label><input id=\"proof-backfill-zips\" name=\"proof-backfill-zips\" type=\"file\" accept=\".zip,application/zip\" multiple></div>" +
      "<div class=\"field\"><label for=\"proof-backfill-csv\">Mapping CSV</label><input id=\"proof-backfill-csv\" name=\"proof-backfill-csv\" type=\"file\" accept=\".csv,text/csv\"></div>" +
      "</div>" +
      "<p class=\"proof-backfill-actions\">" +
      "<button type=\"button\" class=\"btn\" id=\"proof-backfill-start\">Start</button> " +
      "<button type=\"button\" class=\"btn secondary\" id=\"proof-backfill-pause\" disabled>Pause</button> " +
      "<button type=\"button\" class=\"btn secondary\" id=\"proof-backfill-resume\" disabled>Resume</button> " +
      "<button type=\"button\" class=\"btn secondary\" id=\"proof-backfill-failures\" disabled>Download failures CSV</button>" +
      "</p>" +
      "<progress id=\"proof-backfill-progress\" max=\"1\" value=\"0\"></progress>" +
      "<p id=\"proof-backfill-counts\" class=\"muted\">Done 0 · Skipped 0 · Failed 0 · Remaining 0</p>" +
      "<ul id=\"proof-backfill-fail-list\" class=\"proof-backfill-fails\"></ul>" +
      "</div>";
  }

  function mount(options) {
    var db = options && options.db;
    var rootEl = document.getElementById("proof-backfill");
    if (!rootEl || !db) return;
    var zipInput = document.getElementById("proof-backfill-zips");
    var csvInput = document.getElementById("proof-backfill-csv");
    var startBtn = document.getElementById("proof-backfill-start");
    var pauseBtn = document.getElementById("proof-backfill-pause");
    var resumeBtn = document.getElementById("proof-backfill-resume");
    var failBtn = document.getElementById("proof-backfill-failures");
    var bar = document.getElementById("proof-backfill-progress");
    var counts = document.getElementById("proof-backfill-counts");
    var failList = document.getElementById("proof-backfill-fail-list");
    var run = { paused: false, stopped: false, running: false, failures: [] };

    function setCounts(done, skipped, failed, remaining, total) {
      counts.textContent = "Done " + done + " · Skipped " + skipped + " · Failed " + failed + " · Remaining " + remaining;
      bar.max = Math.max(1, total);
      bar.value = done + skipped + failed;
    }

    function paintFailures() {
      failBtn.disabled = !run.failures.length;
      failList.innerHTML = run.failures.slice(-12).map(function (row) {
        return "<li>" + String(row.filename || "") + " · " + String(row.payment_id || "") + " · " + String(row.reason || "") + "</li>";
      }).join("");
    }

    function waitIfPaused() {
      return new Promise(function (resolve) {
        (function tick() {
          if (run.stopped || !run.paused) return resolve();
          setTimeout(tick, 150);
        })();
      });
    }

    async function loadExisting(ids) {
      var have = {};
      var i;
      for (i = 0; i < ids.length; i += 200) {
        var chunk = ids.slice(i, i + 200);
        var result = await db.from("payments").select("id, proof_path").in("id", chunk);
        if (result.error) throw result.error;
        (result.data || []).forEach(function (row) {
          if (hasProof(row.proof_path)) have[row.id] = true;
        });
      }
      return have;
    }

    async function savePath(paymentId, path) {
      var updated = await db.from("payments").update({ proof_path: path }).eq("id", paymentId).is("proof_path", null).select("id");
      if (updated.error) throw updated.error;
      if (updated.data && updated.data.length) return;
      var empty = await db.from("payments").update({ proof_path: path }).eq("id", paymentId).eq("proof_path", "").select("id");
      if (empty.error) throw empty.error;
    }

    async function processOne(row, indexes) {
      if (!UUID.test(row.payment_id)) throw new Error("payment_id is not a valid id.");
      var found = findEntry(indexes, row.filename);
      if (!found) throw new Error("File was not found in the ZIP.");
      var raw = await extractEntry(found.index, found.entry);
      var jpeg = await downscaleJpeg(raw);
      raw = null;
      var path = proofPathFor(row.payment_id);
      var uploaded = await db.storage.from("payment-proofs").upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
      if (uploaded.error && !alreadyExists(uploaded.error)) throw uploaded.error;
      await savePath(row.payment_id, path);
    }

    startBtn.onclick = async function () {
      if (run.running) return;
      var zipFiles = Array.prototype.slice.call(zipInput.files || []);
      var csvFile = csvInput.files && csvInput.files[0];
      if (!zipFiles.length || !csvFile) {
        if (options.flash) options.flash("Choose the ZIP files and the mapping CSV.");
        return;
      }
      run = { paused: false, stopped: false, running: true, failures: [] };
      startBtn.disabled = true;
      pauseBtn.disabled = false;
      resumeBtn.disabled = true;
      failBtn.disabled = true;
      failList.innerHTML = "";
      try {
        var mapping = parseMapping(await csvFile.text());
        var indexes = [];
        var z;
        for (z = 0; z < zipFiles.length; z++) indexes.push(await indexZip(zipFiles[z]));
        var existing = await loadExisting(mapping.map(function (row) { return row.payment_id; }));
        var done = 0;
        var skipped = 0;
        var failed = 0;
        var next = 0;
        setCounts(done, skipped, failed, mapping.length, mapping.length);

        async function worker() {
          while (!run.stopped) {
            await waitIfPaused();
            if (run.stopped) return;
            var index = next;
            next += 1;
            if (index >= mapping.length) return;
            var row = mapping[index];
            if (existing[row.payment_id]) {
              skipped += 1;
            } else {
              try {
                await processOne(row, indexes);
                done += 1;
              } catch (error) {
                failed += 1;
                run.failures.push({
                  filename: row.filename,
                  payment_id: row.payment_id,
                  reason: (error && error.message) || String(error || "Upload failed")
                });
                paintFailures();
              }
            }
            setCounts(done, skipped, failed, mapping.length - done - skipped - failed, mapping.length);
          }
        }

        var workers = [];
        var w;
        for (w = 0; w < CONCURRENCY; w++) workers.push(worker());
        await Promise.all(workers);
        if (options.flash) options.flash("Proof backfill finished. Done " + done + ", skipped " + skipped + ", failed " + failed + ".", failed === 0);
      } catch (error) {
        if (options.flash) options.flash((error && error.message) || "Proof backfill could not start.");
      }
      run.running = false;
      startBtn.disabled = false;
      pauseBtn.disabled = true;
      resumeBtn.disabled = true;
    };

    pauseBtn.onclick = function () {
      if (!run.running) return;
      run.paused = true;
      pauseBtn.disabled = true;
      resumeBtn.disabled = false;
    };
    resumeBtn.onclick = function () {
      if (!run.running) return;
      run.paused = false;
      pauseBtn.disabled = false;
      resumeBtn.disabled = true;
    };
    failBtn.onclick = function () {
      var blob = new Blob([failuresCsv(run.failures)], { type: "text/csv" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "proof-backfill-failures.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    };
    rootEl.addEventListener("proof-backfill-stop", function () { run.stopped = true; });
  }

  var api = {
    parseMapping: parseMapping,
    failuresCsv: failuresCsv,
    basename: basename,
    proofPathFor: proofPathFor,
    hasProof: hasProof,
    alreadyExists: alreadyExists,
    indexZip: indexZip,
    extractEntry: extractEntry,
    findEntry: findEntry,
    sectionHtml: sectionHtml,
    mount: mount
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.FiberBroProofBackfill = api;
})(typeof window !== "undefined" ? window : globalThis);
