(function () {
  "use strict";

  var formLoadedAt = Date.now();

  /* ============================================================
     PLANS CONFIG — edit here when plans/prices change
     Installation fee is one-time ₱1,000 (Nov 2026)
     ============================================================ */
  var PLANS = [
    {
      id: "basic",
      name: "Basic",
      speed: "75–150 Mbps",
      price: "₱1,000",
      priceNote: "/month",
      install: "₱1,000",
      popular: false,
      features: [
        "Fiber connection to your home",
        "Local Payatas support",
        "Ideal for browsing and light streaming",
        "Unlimited data"
      ]
    },
    {
      id: "plus",
      name: "Plus",
      speed: "150–200 Mbps",
      price: "₱1,200",
      priceNote: "/month",
      install: "₱1,000",
      popular: true,
      features: [
        "Fiber connection to your home",
        "Local Payatas support",
        "Good for work-from-home and HD streaming",
        "Unlimited data"
      ]
    },
    {
      id: "max",
      name: "Max",
      speed: "200–300 Mbps",
      price: "₱1,400",
      priceNote: "/month",
      install: "₱1,000",
      popular: false,
      features: [
        "Fiber connection to your home",
        "Local Payatas support",
        "Built for multi-device households",
        "Unlimited data"
      ]
    }
  ];
  var INSTALLATION_FEE = "₱1,000";

  // Mobile nav
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".site-nav");
  if (toggle && nav) {
    function setNavOpen(open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      nav.classList.toggle("is-open", open);
    }
    toggle.addEventListener("click", function () {
      setNavOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setNavOpen(false);
      });
    });
  }

  // The OSM embed uses MapLibre, which sizes its canvas once. Load the iframe
  // only after it has an explicit pixel size, or a left strip is all that paints.
  var mapFrame = document.querySelector(".coverage-map iframe");
  if (mapFrame) {
    var mapSrc = mapFrame.getAttribute("src");
    var mapWidth = 0;
    function showCoverageMap() {
      var holder = mapFrame.parentElement;
      if (!holder || !mapSrc) return;
      var w = Math.round(holder.getBoundingClientRect().width);
      if (w < 2) return;
      var h = Math.round(holder.getBoundingClientRect().height);
      if (h < 2) h = w >= 720 ? 280 : 240;
      if (w === mapWidth && mapFrame.getAttribute("src") === mapSrc) return;
      mapWidth = w;
      mapFrame.setAttribute("width", String(w));
      mapFrame.setAttribute("height", String(h));
      mapFrame.style.width = w + "px";
      mapFrame.style.height = h + "px";
      if (mapFrame.getAttribute("src") !== mapSrc) mapFrame.setAttribute("src", mapSrc);
    }
    mapFrame.removeAttribute("src");
    requestAnimationFrame(function () {
      requestAnimationFrame(showCoverageMap);
    });
    window.addEventListener("resize", function () {
      var holder = mapFrame.parentElement;
      if (!holder) return;
      var w = Math.round(holder.getBoundingClientRect().width);
      if (Math.abs(w - mapWidth) < 48) return;
      mapFrame.removeAttribute("src");
      requestAnimationFrame(showCoverageMap);
    });
  }

  // Render plan cards if container exists
  var plansGrid = document.getElementById("plans-grid");
  if (plansGrid) {
    plansGrid.innerHTML = PLANS.map(function (plan) {
      var features = plan.features
        .map(function (f) { return "<li>" + f + "</li>"; })
        .join("");
      var badge = plan.popular ? '<span class="plan-badge">Most Popular</span>' : "";
      var popularClass = plan.popular ? " popular" : "";
      return (
        '<article class="plan-card' + popularClass + '" data-plan="' + plan.id + '">' +
          badge +
          '<h3 class="plan-name">' + plan.name + "</h3>" +
          '<p class="plan-speed">' + plan.speed + '<span>download speed range</span></p>' +
          '<p class="plan-price">' + plan.price + "<small>" + plan.priceNote + "</small></p>" +
          '<p class="plan-install">' + plan.install + " one-time installation</p>" +
          '<ul class="plan-features">' + features + "</ul>" +
          '<a class="btn btn-primary btn-block plan-cta" href="#inquire" data-plan-id="' + plan.id + '">Inquire about ' + plan.name + "</a>" +
        "</article>"
      );
    }).join("");
  }

  // Plan-card CTA checks the matching registration radio.
  document.querySelectorAll("a.plan-cta[data-plan-id]").forEach(function (el) {
    el.addEventListener("click", function () {
      var id = el.getAttribute("data-plan-id");
      var radio = document.querySelector('#inquiry-form input[name="plan"][data-plan-id="' + id + '"]');
      if (radio) radio.checked = true;
    });
  });

  // Inquiry form → Google Apps Script (appends a row to Google Sheets).
  // Do not set Content-Type: a string body stays text/plain and skips the CORS preflight.
  var INQUIRY_ENDPOINT = "https://script.google.com/macros/s/AKfycbwY9a5oRCCG_ztClnLn6Ku4N1fawzALZQV2_Q4sDhUvzRsw-Ha6EFGnObvB1Zu9SpQLBA/exec";
  var form = document.getElementById("inquiry-form");
  if (form) {
    var installField = document.getElementById("installation_fee");
    if (installField) installField.value = INSTALLATION_FEE + " one-time";

    var installDateInput = document.getElementById("installDate");
    var birthDateInput = document.getElementById("birthDate");
    function isoDate(d) {
      var month = String(d.getMonth() + 1);
      var day = String(d.getDate());
      if (month.length < 2) month = "0" + month;
      if (day.length < 2) day = "0" + day;
      return d.getFullYear() + "-" + month + "-" + day;
    }
    function shiftYears(years) {
      var d = new Date();
      var month = d.getMonth();
      d.setFullYear(d.getFullYear() + years);
      if (d.getMonth() !== month) d.setDate(0);
      return isoDate(d);
    }
    if (installDateInput) installDateInput.min = isoDate(new Date());
    if (birthDateInput) {
      birthDateInput.min = shiftYears(-110);
      birthDateInput.max = shiftYears(-18);
    }

    function fieldValue(id) {
      var el = document.getElementById(id);
      return el && el.value ? el.value.trim() : "";
    }

    function canonicalPhone(raw) {
      var compact = String(raw || "").replace(/[\s\-().]/g, "");
      var match = compact.match(/^(?:\+639|639|09)(\d{9})$/);
      return match ? "09" + match[1] : "";
    }

    function selectedPlan() {
      var checked = form.querySelector('input[name="plan"]:checked');
      return checked ? checked.value : "";
    }

    var idInput = document.getElementById("idPhoto");
    var idDrop = document.getElementById("id-drop");
    var idPicked = document.getElementById("id-photo-picked");
    var idChange = document.getElementById("id-photo-change");
    var idPreviewUrl = "";
    var ID_PHOTO_MAX_BYTES = 10 * 1024 * 1024;

    function previewImage() {
      return idPicked ? idPicked.querySelector("img") : null;
    }

    function clearIdPreview() {
      if (idPreviewUrl) {
        URL.revokeObjectURL(idPreviewUrl);
        idPreviewUrl = "";
      }
      var img = previewImage();
      if (img) img.remove();
      if (idPicked) idPicked.hidden = true;
      if (idDrop) idDrop.classList.remove("has-file");
    }

    function validateIdFile(file) {
      if (!file) return "Please upload a photo of your valid ID.";
      var type = file.type || "";
      if (type.indexOf("image/") !== 0) return "Please choose an image file (JPG or PNG).";
      if (file.size > ID_PHOTO_MAX_BYTES) return "That photo is larger than 10 MB. Please choose a smaller one.";
      return "";
    }

    function showIdPreview(file) {
      if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
      idPreviewUrl = URL.createObjectURL(file);
      if (!idPicked) return;
      var img = previewImage();
      if (!img) {
        img = document.createElement("img");
        img.id = "id-photo-preview";
        img.alt = "Preview of your valid ID";
        img.width = 72;
        img.height = 72;
        idPicked.insertBefore(img, idPicked.firstChild);
      }
      img.src = idPreviewUrl;
      idPicked.hidden = false;
      if (idDrop) idDrop.classList.add("has-file");
    }

    function nameForFile(value) {
      var cleaned = value.replace(/[^A-Za-z0-9]+/g, "");
      return cleaned || "name";
    }

    function photoStamp(date) {
      function pad(n) { return (n < 10 ? "0" : "") + n; }
      return String(date.getFullYear()) + pad(date.getMonth() + 1) + pad(date.getDate()) + "-" + pad(date.getHours()) + pad(date.getMinutes());
    }

    function compressIdPhoto(file) {
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          var maxSide = 1600;
          var width = img.naturalWidth || img.width;
          var height = img.naturalHeight || img.height;
          var scale = Math.min(1, maxSide / Math.max(width, height));
          var canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          var dataUrl = canvas.toDataURL("image/jpeg", 0.8);
          var comma = dataUrl.indexOf(",");
          resolve(comma === -1 ? "" : dataUrl.slice(comma + 1));
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          reject(new Error("Could not read that photo. Please choose a JPG or PNG."));
        };
        img.src = url;
      });
    }

    if (idInput) {
      idInput.addEventListener("change", function () {
        var file = idInput.files && idInput.files[0];
        if (!file) {
          clearIdPreview();
          return;
        }
        var err = validateIdFile(file);
        if (err) {
          idInput.value = "";
          clearIdPreview();
          showStatus("error", err);
          return;
        }
        showIdPreview(file);
        clearOneMark(idInput);
      });
    }
    if (idChange && idInput) {
      idChange.addEventListener("click", function () {
        idInput.click();
      });
    }

    var SAVE_ERROR = "We could not save your inquiry. Please try again or message us on Messenger.";

    function inquiryClient() {
      var cfg = window.FIBERBRO_SUPABASE;
      if (!cfg || typeof cfg.isConfigured !== "function" || !cfg.isConfigured()) {
        return Promise.resolve(null);
      }
      return import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.48.1/+esm")
        .then(function (mod) {
          return mod.createClient(cfg.url, cfg.anonKey, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, lock: function (name, acquireTimeout, fn) { return fn(); } }
          });
        });
    }

    function base64ToBlob(base64) {
      var clean = String(base64 || "").replace(/[^A-Za-z0-9+/=]/g, "");
      var binary = atob(clean);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new Blob([bytes], { type: "image/jpeg" });
    }

    function idStoragePath(lastName, firstName) {
      function part(value) {
        var text = String(value || "").replace(/ñ/g, "n").replace(/Ñ/g, "N");
        if (text.normalize) text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        text = text.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
        return text || "NAME";
      }
      function pad(n) { return (n < 10 ? "0" : "") + n; }
      var now = new Date();
      var stamp = String(now.getFullYear()) + pad(now.getMonth() + 1) + pad(now.getDate()) + "-" + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
      var alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
      var rand = "";
      var bytes = null;
      if (window.crypto && window.crypto.getRandomValues) {
        bytes = new Uint8Array(6);
        window.crypto.getRandomValues(bytes);
      }
      for (var i = 0; i < 6; i++) {
        var n = bytes ? bytes[i] : Math.floor(Math.random() * alphabet.length);
        rand += alphabet.charAt(n % alphabet.length);
      }
      return "inquiries/" + part(lastName) + "_" + part(firstName) + "_" + stamp + "_" + rand + ".jpg";
    }

    function uploadValidId(client, base64, lastName, firstName) {
      var path = idStoragePath(lastName, firstName);
      return client.storage.from("valid-ids").upload(path, base64ToBlob(base64), {
        contentType: "image/jpeg",
        upsert: false
      }).then(function (result) {
        if (result && result.error) {
          console.error("Valid ID upload failed", result.error);
          return null;
        }
        return path;
      }).catch(function (err) {
        console.error("Valid ID upload failed", err);
        return null;
      });
    }

    function mirrorInquiry(row, base64, lastName, firstName) {
      return inquiryClient().then(function (client) {
        if (!client) return { ok: false };
        return uploadValidId(client, base64, lastName, firstName).then(function (path) {
          row.valid_id_path = path;
          return client.from("customers").insert(row, { returning: "minimal" });
        });
      }).then(function (result) {
        if (result && result.ok === false) return result;
        if (result && result.error) {
          console.error("Supabase inquiry insert failed", result.error);
          return { ok: false };
        }
        return { ok: true };
      }).catch(function (err) {
        console.error("Supabase inquiry insert failed", err);
        return { ok: false };
      });
    }

    function saveToSheet(payload) {
      return fetch(INQUIRY_ENDPOINT, {
        method: "POST",
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res.ok) throw new Error(SAVE_ERROR);
        return res.json();
      }).then(function (body) {
        if (!body || body.ok !== true) throw new Error(SAVE_ERROR);
        return { ok: true };
      });
    }

    var modal = document.getElementById("inquiry-modal");
    var modalTitle = document.getElementById("inquiry-modal-title");
    var modalBody = document.getElementById("inquiry-modal-body");
    var modalOk = document.getElementById("inquiry-modal-ok");
    var modalLink = document.getElementById("inquiry-modal-link");
    var modalMark = document.getElementById("inquiry-modal-mark");
    var pendingFocus = null;
    var pendingIssues = null;

    function clearFieldMarks() {
      form.querySelectorAll(".is-invalid").forEach(function (el) { el.classList.remove("is-invalid"); });
      form.querySelectorAll(".field-error").forEach(function (el) { el.remove(); });
    }

    function clearOneMark(target) {
      if (!target || !target.closest) return;
      var box = target.closest(".field") || target.closest(".plan-options") || target.closest(".consent") || target;
      box.classList.remove("is-invalid");
      var note = box.nextElementSibling;
      if (note && note.classList && note.classList.contains("field-error")) note.remove();
    }

    function markIssues(issues) {
      clearFieldMarks();
      issues.forEach(function (issue) {
        var el = issue.el;
        if (!el) return;
        var box = el.closest ? (el.closest(".field") || el.closest(".plan-options") || el.closest(".consent") || el) : el;
        box.classList.add("is-invalid");
        var note = document.createElement("p");
        note.className = "field-error";
        note.textContent = issue.message;
        if (box.nextSibling) box.parentNode.insertBefore(note, box.nextSibling);
        else box.parentNode.appendChild(note);
      });
    }

    function collectIssues() {
      var issues = [];
      function need(id, message) {
        var el = document.getElementById(id);
        if (el && !fieldValue(id)) issues.push({ el: el, message: message });
      }
      need("firstName", "First name is required.");
      need("lastName", "Last name is required.");
      var birthEl = document.getElementById("birthDate");
      var birth = fieldValue("birthDate");
      if (!birth) issues.push({ el: birthEl, message: "Date of birth is required." });
      else if ((birthEl && birthEl.min && birth < birthEl.min) || (birthEl && birthEl.max && birth > birthEl.max)) {
        issues.push({ el: birthEl, message: "Date of birth must be for someone 18 to 110 years old." });
      }
      var phoneEl = document.getElementById("phone");
      var phoneRaw = fieldValue("phone");
      var phoneNorm = canonicalPhone(phoneRaw);
      if (!phoneRaw) issues.push({ el: phoneEl, message: "Mobile number is required." });
      else if (!phoneNorm) issues.push({ el: phoneEl, message: "Enter a Philippine mobile number like 09XXXXXXXXX or +639XXXXXXXXX." });
      else if (phoneEl && phoneEl.value !== phoneNorm) phoneEl.value = phoneNorm;
      var emailEl = document.getElementById("email");
      if (emailEl && fieldValue("email") && emailEl.validity && emailEl.validity.typeMismatch) {
        issues.push({ el: emailEl, message: "Email address is not valid." });
      }
      need("facebookName", "Facebook name is required.");
      need("address", "Address is required.");
      need("landmark", "Landmark/directions is required.");
      need("validId", "Valid ID type is required.");
      var file = idInput && idInput.files ? idInput.files[0] : null;
      var fileError = validateIdFile(file);
      if (fileError) issues.push({ el: idInput || document.getElementById("id-drop"), message: fileError });
      if (!selectedPlan()) {
        issues.push({ el: form.querySelector(".plan-options") || form.querySelector('input[name="plan"]'), message: "Please choose a plan." });
      }
      var installEl = document.getElementById("installDate");
      if (!fieldValue("installDate")) issues.push({ el: installEl, message: "Preferred installation date is required." });
      else if (installEl && installEl.min && fieldValue("installDate") < installEl.min) {
        issues.push({ el: installEl, message: "Preferred installation date cannot be in the past." });
      }
      var consent = document.getElementById("consent");
      if (consent && !consent.checked) issues.push({ el: consent, message: "Please agree to the privacy notice." });
      return issues;
    }

    function focusables() {
      if (!modal) return [];
      return Array.prototype.filter.call(modal.querySelectorAll("a[href], button"), function (el) {
        return !el.hidden && el.offsetParent !== null;
      });
    }

    function onModalKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== "Tab") return;
      var items = focusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    function closeModal() {
      if (!modal) return;
      modal.hidden = true;
      document.removeEventListener("keydown", onModalKey);
      var issues = pendingIssues;
      var el = pendingFocus;
      pendingIssues = null;
      pendingFocus = null;
      if (issues && issues.length) markIssues(issues);
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el && el.focus) el.focus();
    }

    function openModal(opts) {
      if (!modal) return;
      modalTitle.textContent = opts.title;
      modalBody.textContent = "";
      (opts.nodes || []).forEach(function (node) { modalBody.appendChild(node); });
      if (modalMark) modalMark.hidden = !opts.success;
      if (modalLink) modalLink.hidden = !opts.facebook;
      if (modalOk) modalOk.textContent = opts.okLabel || "OK";
      pendingFocus = opts.focus || null;
      modal.hidden = false;
      document.addEventListener("keydown", onModalKey);
      if (modalOk) modalOk.focus();
    }

    function showProblems(issues) {
      var list = document.createElement("ul");
      issues.forEach(function (issue) {
        var item = document.createElement("li");
        item.textContent = issue.message;
        list.appendChild(item);
      });
      pendingIssues = issues;
      openModal({
        title: "Please complete the form",
        nodes: [list],
        focus: (function () {
          var el = issues[0] && issues[0].el;
          if (el && el.classList && el.classList.contains("plan-options")) return el.querySelector("input") || el;
          return el;
        })(),
        okLabel: "OK"
      });
    }

    function showStatus(type, message) {
      if (type === "success") {
        finishSuccess();
        return;
      }
      var p = document.createElement("p");
      p.textContent = message;
      openModal({ title: "Please complete the form", nodes: [p], okLabel: "OK" });
    }

    function finishSuccess() {
      form.reset();
      clearIdPreview();
      clearFieldMarks();
      if (installField) installField.value = INSTALLATION_FEE + " one-time";
      function para(text) {
        var p = document.createElement("p");
        p.textContent = text;
        return p;
      }
      openModal({
        title: "Your FiberBro registration form has been successfully submitted.",
        nodes: [
          para("Thank you for choosing FiberBro Payatas! We have received your registration form and are now processing your application."),
          para("Next step: To complete your application, please take a screenshot of this message and send it to our official Facebook Page:"),
          para("A representative will then be in touch with you within 2-3 business days."),
          para("We look forward to connecting you!")
        ],
        success: true,
        facebook: true,
        okLabel: "Close"
      });
    }

    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modalOk || event.target.getAttribute("data-inquiry-close") === "1") closeModal();
      });
    }
    form.addEventListener("input", function (event) { clearOneMark(event.target); });
    form.addEventListener("change", function (event) { clearOneMark(event.target); });

    form.addEventListener("submit", function (e) {
      if (!window.fetch) return; // native POST to the form action

      e.preventDefault();
      clearFieldMarks();
      if (Date.now() - formLoadedAt < 2000) {
        showStatus("error", "Please wait a moment and try again.");
        return;
      }
      var issues = collectIssues();
      if (issues.length) {
        showProblems(issues);
        return;
      }
      var file = idInput && idInput.files ? idInput.files[0] : null;

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Uploading…";
      }

      var firstName = fieldValue("firstName");
      var lastName = fieldValue("lastName");
      var middleInitial = fieldValue("middleInitial");
      var birthDate = fieldValue("birthDate");
      var facebookName = fieldValue("facebookName");
      var address = fieldValue("address");
      var landmark = fieldValue("landmark");
      var validId = fieldValue("validId");
      var installDate = fieldValue("installDate");
      var referredBy = fieldValue("referredBy");
      var phoneValue = fieldValue("phone");
      var nameParts = [];
      if (firstName) nameParts.push(firstName);
      if (middleInitial) nameParts.push(middleInitial);
      if (lastName) nameParts.push(lastName);

      compressIdPhoto(file).then(function (base64) {
        var payload = {
          name: nameParts.join(" "),
          email: fieldValue("email"),
          phone: "'" + phoneValue,
          plan: selectedPlan(),
          message: [
            "Date of Birth: " + birthDate,
            "Facebook Name: " + facebookName,
            "Address: " + address,
            "Landmark: " + landmark,
            "Valid ID: " + validId,
            "Preferred installation date: " + installDate,
            "Referred by: " + referredBy,
            "Installation fee acknowledged: " + INSTALLATION_FEE
          ].join("\n"),
          firstName: firstName,
          lastName: lastName,
          middleInitial: middleInitial,
          birthDate: birthDate,
          facebookName: facebookName,
          address: address,
          landmark: landmark,
          validId: validId,
          installDate: installDate,
          referredBy: referredBy,
          idFileName: nameForFile(lastName) + "_" + nameForFile(firstName) + "_" + photoStamp(new Date()) + ".jpg",
          idMimeType: "image/jpeg",
          idFile: base64
        };

        var inquiryRow = {
          first_name: firstName,
          last_name: lastName,
          middle_initial: middleInitial || null,
          birth_date: birthDate || null,
          mobile: phoneValue,
          contact_number: phoneValue,
          email: fieldValue("email") || null,
          facebook_name: facebookName || null,
          address: address,
          landmark: landmark || null,
          valid_id_type: validId,
          plan: selectedPlan(),
          preferred_install_date: installDate || null,
          referred_by: referredBy || null,
          name: nameParts.join(" "),
          source: "website"
        };

        return Promise.allSettled([
          saveToSheet(payload),
          mirrorInquiry(inquiryRow, base64, lastName, firstName)
        ]).then(function (results) {
          var sheetOk = results[0].status === "fulfilled" && results[0].value && results[0].value.ok === true;
          var supabaseOk = results[1].status === "fulfilled" && results[1].value && results[1].value.ok === true;
          if (sheetOk || supabaseOk) {
            finishSuccess();
            return;
          }
          showStatus("error", SAVE_ERROR);
        });
      })
        .catch(function (err) {
          var network = !err || err.name === "TypeError";
          showStatus("error", network
            ? "Network error. Please try again or email fiberbropayatas@gmail.com."
            : (err.message || "Could not read that photo. Please choose a JPG or PNG."));
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Send inquiry";
          }
        });
    });
  }

  // Year in footer if needed
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
