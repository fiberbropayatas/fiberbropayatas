function tagNames(tags) {
  var list = Array.isArray(tags) ? tags : (tags && tags.data) || [];
  if (typeof tags === "string") list = tags.split(",");
  return list.map(function (tag) {
    if (typeof tag === "string") return tag.trim();
    return tag && tag.name ? String(tag.name) : "";
  });
}

function isAutomatic(row) {
  var text = String(row && row.message || "").trim();
  var mark = "automatically created a transfer request.";
  if (text.length >= mark.length && text.slice(-mark.length) === mark) return true;
  return tagNames(row && row.tags).indexOf("admin_text") !== -1;
}

function attachmentList(message) {
  var raw = message && message.attachments;
  var list = Array.isArray(raw) ? raw : (raw && raw.data) || [];
  return list.filter(Boolean);
}

var LIKE_STICKER_ID = "369239263222822";

function stickerId(value) {
  if (value == null || value === "") return "";
  if (typeof value === "object") return String(value.id || value.sticker_id || "");
  return String(value);
}

function isStickerAttachment(att) {
  var type = String(att.type || "").toLowerCase();
  var mime = String(att.mime_type || "").toLowerCase();
  var name = String(att.name || "").toLowerCase();
  var id = stickerId(att.id || att.sticker_id);
  var url = String(attachmentUrl(att) || "").toLowerCase();
  if (type === "sticker" || att.sticker) return true;
  if (id === LIKE_STICKER_ID || url.indexOf(LIKE_STICKER_ID) !== -1) return true;
  if (url.indexOf("sticker") !== -1) return true;
  if (mime === "image/gif" || name.slice(-4) === ".gif") return true;
  return false;
}

function isRealPhoto(att) {
  if (!att || isStickerAttachment(att)) return false;
  var mime = String(att.mime_type || "").toLowerCase();
  var type = String(att.type || "").toLowerCase();
  if (mime === "image/gif") return false;
  if (mime.indexOf("image/") === 0) return true;
  if (type === "image") return true;
  var image = att.image_data || {};
  return !!(image.url || image.preview_url);
}

function isReceiptAttachment(att) {
  if (isStickerAttachment(att)) return false;
  var mime = String(att.mime_type || "").toLowerCase();
  var type = String(att.type || "").toLowerCase();
  var name = String(att.name || "").toLowerCase();
  if (mime === "application/pdf" || mime.indexOf("pdf") !== -1 || name.indexOf(".pdf") !== -1) return true;
  if (type === "file" && name.indexOf(".pdf") !== -1) return true;
  return isRealPhoto(att);
}

function attachmentUrl(att) {
  var image = att.image_data || {};
  return image.url || image.preview_url || att.file_url || "";
}

function isReceiptText(message) {
  return /receipt|resibo/i.test(String(message && message.message || ""));
}

function isReceiptMessage(message, pageId) {
  if (!message || !message.from || String(message.from.id) !== String(pageId)) return false;
  if (isReceiptText(message)) return true;
  return attachmentList(message).some(isReceiptAttachment);
}

function openScreenshot(messages, pageId) {
  var list = (messages || []).filter(function (row) {
    return row && row.from && row.from.id && row.created_time && !isAutomatic(row);
  });
  list.sort(function (a, b) { return String(a.created_time).localeCompare(String(b.created_time)); });
  var pending = null;
  list.forEach(function (row) {
    if (String(row.from.id) === String(pageId)) {
      if (pending && String(row.created_time) > String(pending.at) && isReceiptMessage(row, pageId)) pending = null;
      return;
    }
    var image = null;
    attachmentList(row).some(function (att) {
      if (!isRealPhoto(att)) return false;
      image = att;
      return true;
    });
    if (!image) return;
    pending = {
      messageId: String(row.id || ""),
      at: row.created_time,
      preview: String(row.message || ""),
      imageUrl: attachmentUrl(image)
    };
  });
  return pending;
}

function stillUnprocessed(shot, done, logbookAt) {
  if (!shot) return false;
  if (done) return false;
  if (logbookAt && String(logbookAt) >= String(shot.at)) return false;
  return true;
}

export { openScreenshot, stillUnprocessed, isRealPhoto, isReceiptMessage };
