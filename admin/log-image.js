(function (root) {
  var TYPES = {
    "image/png": "image/png",
    "image/jpeg": "image/jpeg",
    "image/jpg": "image/jpeg",
    "image/webp": "image/webp",
    "image/gif": "image/gif"
  };

  function logImageType(contentType) {
    return TYPES[String(contentType || "").trim().toLowerCase()] || "";
  }

  function logImageSrc(contentType, base64) {
    var type = logImageType(contentType);
    if (!type) return "";
    var raw = String(base64 || "").replace(/\s+/g, "");
    var prefixed = raw.match(/^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i);
    if (prefixed) {
      if (logImageType(prefixed[1]) !== type) return "";
      raw = prefixed[2];
    }
    if (!raw || raw.length < 8 || raw.length > 12000000) return "";
    if (raw.length % 4 !== 0) return "";
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return "";
    return "data:" + type + ";base64," + raw;
  }

  function logProofPath(path) {
    var value = String(path || "");
    if (!/^[A-Za-z0-9._/-]+$/.test(value)) return "";
    if (value.indexOf("..") !== -1 || value.charAt(0) === "/") return "";
    if (!/\.(png|jpe?g|webp|gif)$/i.test(value)) return "";
    return value;
  }

  root.FiberBroLogImage = { type: logImageType, src: logImageSrc, proofPath: logProofPath };
})(typeof window !== "undefined" ? window : this);
