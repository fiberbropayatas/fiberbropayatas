import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

var require = createRequire(import.meta.url);
var manual = require("../admin/manual-section.js");
var failed = 0;

function check(name, ok) {
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name);
  } else console.log("ok " + name);
}

var closed = manual.section("billing", "<form id=\"add-bill\"></form>", false);
check("closed label is Manual input", closed.indexOf(">Manual input</button>") !== -1);
check("closed body is a hidden modal", closed.indexOf("id=\"manual-billing\" hidden") !== -1 && closed.indexOf("class=\"modal form-modal\"") !== -1);
check("note is the popup description", closed.indexOf(manual.note) !== -1);
check("form id stays in the markup", closed.indexOf("id=\"add-bill\"") !== -1);
check("popup has a close button", closed.indexOf("data-manual-close=\"billing\"") !== -1 && closed.indexOf("aria-label=\"Close\"") !== -1);

var open = manual.section("payments", "<form id=\"cash-form\"></form>", true);
check("open popup is not hidden", open.indexOf("id=\"manual-payments\" hidden") === -1 && open.indexOf("id=\"manual-payments\"") !== -1);
check("unsafe key characters are dropped", manual.section("pay ments!", "", false).indexOf("data-manual=\"payments\"") !== -1);

var adminJs = readFileSync(new URL("../admin/admin.js", import.meta.url), "utf8");
var adminCss = readFileSync(new URL("../admin/admin.css", import.meta.url), "utf8");
var networkMapJs = readFileSync(new URL("../admin/network-map.js", import.meta.url), "utf8");
var popupForms = [
  "area-form", "com-build", "day-form", "done-form", "dtr-form", "face-form", "gcash-bulk",
  "intake-form", "lp-form", "master-note-form", "mat-form", "move-form", "nap-form", "node-form",
  "note-form", "ops-edit", "override-form", "party-form", "pay-form", "photo-form", "portal-form",
  "price-form", "pull-form", "resolve-form"
];
popupForms.forEach(function (id) {
  var needle = "id=\\\"" + id + "\\\"";
  var at = adminJs.indexOf(needle);
  var source = adminJs;
  if (at === -1) {
    source = networkMapJs;
    at = source.indexOf("id=\"" + id + "\"");
    if (at === -1) at = source.indexOf("id=\\\"" + id + "\\\"");
  }
  var near = at === -1 ? "" : source.slice(Math.max(0, at - 900), at);
  check(id + " opens in a form popup", at !== -1 && (near.indexOf("form-modal") !== -1 || near.indexOf("entryPopup") !== -1));
});
var modemAt = adminJs.indexOf("id=\\\"modem-form\\\"");
check("inventory modem form opens in a form popup", modemAt !== -1 && adminJs.slice(Math.max(0, modemAt - 900), modemAt).indexOf("entryPopup") !== -1);
["audit-filter", "exec-filter", "settings-form", "dtr-day"].forEach(function (id) {
  var needle = "id=\\\"" + id + "\\\"";
  var at = adminJs.indexOf(needle);
  var near = at === -1 ? "" : adminJs.slice(Math.max(0, at - 200), at);
  check(id + " stays on the page", at !== -1 && near.indexOf("entryPopup") === -1 && near.indexOf("form-modal") === -1);
});
check("table rows stay compact", adminCss.indexOf("font-size: 0.8rem;") !== -1 && adminCss.indexOf("padding: 0.32rem 0.45rem;") !== -1 && adminCss.indexOf("font-size: 13.5px;") === -1);
var rowActions = (adminCss.match(/\.fb-table \.row-actions \{[^}]+\}/) || [""])[0];
check("logbook actions stay on one line", adminJs.indexOf("aria-label=\\\"Download Receipt\\\"") !== -1 && adminJs.indexOf(">Review</button>") !== -1 && adminJs.indexOf(">Receipt</button>") !== -1 && adminJs.indexOf(">Download</button>") !== -1 && rowActions.indexOf("flex-direction: row") !== -1 && rowActions.indexOf("flex-direction: column") === -1 && rowActions.indexOf("justify-content: flex-end") !== -1 && adminCss.indexOf(".fb-table .row-actions .btn { padding: 0.18rem 0.4rem; font-size: 11px; }") !== -1);
check("popups move out of the page panel", adminJs.indexOf("function portalModals") !== -1 && adminJs.indexOf("document.body.appendChild(modal)") !== -1 && adminJs.indexOf("clearPortaledModals()") !== -1);
check("manual popups do not wrap the form in a panel", adminJs.indexOf("manualSection(\"gcash\", \"<section class=\\\"panel\\\"") === -1 && adminJs.indexOf("manualSection(\"logbook\", \"<section class=\\\"panel\\\"") === -1 && adminJs.indexOf("manualSection(\"commission\", \"<section class=\\\"panel\\\"") === -1);
check("popup panel chrome is stripped", adminCss.indexOf(".form-modal .panel") !== -1 && adminCss.indexOf("body > .modal { z-index: 90; }") !== -1);
check("admin theme is light", adminCss.indexOf("body.admin-app") !== -1 && adminCss.indexOf("color-scheme: light") !== -1 && adminCss.indexOf("background: #f4f5f7") !== -1);
check("billing still generates bills and sends SOA", adminJs.indexOf("Generate bills") !== -1 && adminJs.indexOf("Send SOA") !== -1);
check("sidebar leads with Dashboard above Masterlist", adminJs.indexOf("[\"dashboard\", \"Dashboard\"") !== -1 && adminJs.indexOf("[\"dashboard\", \"Dashboard\"") < adminJs.indexOf("[\"masterlist\", \"Masterlist\"") && adminJs.indexOf("[\"masterlist\", \"Masterlist\"") !== -1 && adminJs.indexOf("[\"payments\", \"Payments\"") !== -1 && adminJs.indexOf("[\"gcash\", \"GCash Ref\"") !== -1 && adminJs.indexOf("[\"logbook\", \"Virtual Logbook\"") !== -1);
check("sidebar has no step numbers", adminJs.indexOf("1, 2, 4. Billing") === -1 && adminJs.indexOf("3. Reminder") === -1 && adminJs.indexOf("5. Encode GCash refs") === -1 && adminJs.indexOf("6. Verify payment") === -1 && adminJs.indexOf("7, 8. Receipts") === -1 && adminJs.indexOf("Billing process") === -1 && adminJs.indexOf("function billingProcess") === -1);
check("secondary screens stay available", adminJs.indexOf("[\"billing\", \"Billing / SOA\"") !== -1 && adminJs.indexOf("[\"receipts\", \"Receipts\"") !== -1 && adminJs.indexOf("[\"reminders\", \"Reminders\"") !== -1 && adminJs.indexOf("[\"unprocessed\", \"Unprocessed Payments\"") !== -1 && adminJs.indexOf("[\"More\", [") < adminJs.indexOf("[\"billing\", \"Billing / SOA\""));
check("masterlist detail shows overview and histories", adminJs.indexOf("Account & Status") !== -1 && adminJs.indexOf("Billing History (Generated Bills)") !== -1 && adminJs.indexOf("Payment &amp; Promissory History") !== -1 && adminJs.indexOf("Copy connect link") !== -1 && adminJs.indexOf("data-master-soa") !== -1 && adminJs.indexOf("data-master-receipt") !== -1);
check("masterlist customer detail opens a centered profile modal", adminJs.indexOf("master-profile-modal") !== -1 && adminJs.indexOf("Subscriber Profile") !== -1 && adminJs.indexOf("masterProfileTabButton(\"profile\"") !== -1 && adminJs.indexOf("masterProfileTabButton(\"edit\"") !== -1 && adminJs.indexOf("master-split\" + (selected ? \" is-open\"") === -1 && adminCss.indexOf("width: min(94vw, 1040px)") !== -1 && adminCss.indexOf("max-width: 1040px") !== -1 && adminCss.indexOf("max-height: 90vh") !== -1 && adminCss.indexOf(".master-profile-grid") !== -1);
check("profile modal actions stay compact and Edit Profile is not repeated", adminJs.indexOf("id=\\\"master-edit-toggle\\\"") === -1 && adminJs.indexOf("[\"Edit Profile\", \"edit\"]") === -1 && adminJs.indexOf("masterProfileTabButton(\"edit\", \"Edit Profile\")") !== -1 && adminJs.indexOf("View SOA") === -1 && adminJs.indexOf("[\"View SOA\", \"soa\", \"\"]") === -1 && adminJs.indexOf("[\"Add bill\", \"bill\", \"\"]") === -1 && adminJs.indexOf("Archive Subscriber") !== -1 && adminCss.indexOf(".master-profile-actions {\n  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;") !== -1 && adminCss.indexOf("min-height: 28px") !== -1 && adminCss.indexOf("flex-direction: row") !== -1 && adminCss.indexOf("padding: 5px 12px; font: inherit; font-size: 12.5px;") !== -1);
var masterActionsStart = adminJs.indexOf("var actions = document.getElementById(\"master-actions\")");
var masterActionsEnd = adminJs.indexOf("var archive = document.getElementById(\"master-archive\")");
var masterActionsFn = masterActionsStart === -1 || masterActionsEnd === -1 ? "" : adminJs.slice(masterActionsStart, masterActionsEnd);
check("profile header actions drop View SOA and Add bill", masterActionsFn.indexOf("View SOA") === -1 && masterActionsFn.indexOf("Add bill") === -1 && masterActionsFn.indexOf("[\"Copy PPPoE\", \"pppoe\", \"\"]") !== -1 && masterActionsFn.indexOf("Mark for disconnection") !== -1 && masterActionsFn.indexOf("Archive Subscriber") !== -1 && adminJs.indexOf("Copy connect link") !== -1 && adminJs.indexOf("Add Promissory Note") !== -1);
check("billing history keeps Open SOA after the header View SOA and Add bill buttons are removed", adminJs.indexOf("View SOA") === -1 && adminJs.indexOf("[\"Add bill\", \"bill\", \"\"]") === -1 && adminJs.indexOf("data-master-soa") !== -1 && adminJs.indexOf(">Open SOA</button>") !== -1 && adminJs.indexOf("downloadSoa(button.getAttribute(\"data-customer\") || row.id, button.getAttribute(\"data-master-soa\"))") !== -1);
check("profile edit save reads the portaled modal form and refreshes the profile", adminJs.indexOf("function readForm(root)") !== -1 && adminJs.indexOf("function formRoot()") !== -1 && adminJs.indexOf("scope.querySelectorAll(\"[data-key]\")") !== -1 && adminJs.indexOf("app.querySelectorAll(\"[data-key]\")") === -1 && adminJs.indexOf("function wireCustomerPhotos(root)") !== -1 && adminJs.indexOf("wireCustomerPhotos(document.getElementById(\"master-detail\"))") !== -1 && adminJs.indexOf("withBusy(saveButton, function (done) { saveCustomer(masterEditCustomer, false, done); })") !== -1 && adminJs.indexOf("Could not read the customer form.") !== -1 && adminJs.indexOf("openMasterProfile(saved.id, mode)") !== -1 && adminCss.indexOf(".flash {\n  position: fixed;\n  top: 16px;\n  right: 16px;\n  z-index: 120;") !== -1);
var historiesStart = adminJs.indexOf("function loadMasterHistories");
var historiesEnd = adminJs.indexOf("function loadMasterBills");
var historiesFn = historiesStart === -1 || historiesEnd === -1 ? "" : adminJs.slice(historiesStart, historiesEnd);
var clearStart = adminJs.indexOf("function clearPortaledModals");
var clearEnd = adminJs.indexOf("function portalMasterNestedModals");
var clearFn = clearStart === -1 || clearEnd === -1 ? "" : adminJs.slice(clearStart, clearEnd);
check("opening the profile modal does not unmount #master-detail", historiesFn.indexOf("clearPortaledModals(\"page\")") === -1 && historiesFn.indexOf("if (modal.id === \"master-detail\") return;") !== -1 && clearFn.indexOf("master-detail") === -1 && clearFn.indexOf("modal.remove()") !== -1 && adminJs.indexOf("detailOpen = !!document.getElementById(\"master-detail\")") !== -1 && adminJs.indexOf("function portalMasterNestedModals") !== -1 && adminCss.indexOf("#master-promissory-modal.modal") !== -1 && adminCss.indexOf("z-index: 85") !== -1);
var openStart = adminJs.indexOf("function openMasterProfile");
var openEnd = adminJs.indexOf("function closeMasterProfile");
var openFn = openStart === -1 || openEnd === -1 ? "" : adminJs.slice(openStart, openEnd);
var closeStart = adminJs.indexOf("function closeMasterProfile");
var closeEnd = adminJs.indexOf("function showMasterProfileTab");
var closeFn = closeStart === -1 || closeEnd === -1 ? "" : adminJs.slice(closeStart, closeEnd);
check("clicking a masterlist row mounts the profile modal without rebuilding the table", adminJs.indexOf("function openMasterProfile") !== -1 && adminJs.indexOf("openMasterProfile(rowEl.getAttribute(\"data-master-id\") || \"\", mode)") !== -1 && openFn.indexOf("document.body.appendChild(modal)") !== -1 && openFn.indexOf("renderMasterlist") === -1 && adminJs.indexOf("masterDetailId = rowEl.getAttribute(\"data-master-id\")") === -1);
check("closing the profile modal removes the popup without rebuilding the masterlist", closeFn.indexOf("renderMasterlist") === -1 && closeFn.indexOf("unmountMasterProfileLayers()") !== -1 && closeFn.indexOf("markMasterSelectedRow(\"\")") !== -1 && adminJs.indexOf("function unmountMasterProfileLayers") !== -1 && adminJs.indexOf("\"master-note-modal\", \"master-promissory-modal\", \"master-detail\"") !== -1);
check("profile histories load in parallel after the modal is already visible", historiesFn.indexOf("loadMasterBills(row)") !== -1 && historiesFn.indexOf("loadMasterPays(row)") !== -1 && historiesFn.indexOf("loadMasterBills(row)") < historiesFn.indexOf("db.from(\"customers\")") && historiesFn.indexOf("refreshMasterProfilePanel") !== -1);
check("customer detail loads the mixed payment timeline and promissory modal", adminJs.indexOf("customer_payment_timeline") !== -1 && adminJs.indexOf("admin_add_promissory_note") !== -1 && adminJs.indexOf("Add Promissory Note") !== -1 && adminJs.indexOf("Original Due Day") !== -1 && adminJs.indexOf("master-promissory-form") !== -1 && adminJs.indexOf("Promissory Note") !== -1);
check("customer histories stay oldest first", adminJs.indexOf(".order(\"period\", { ascending: true }).order(\"created_at\", { ascending: true })") !== -1 && adminJs.indexOf(".order(\"event_at\", { ascending: true }).order(\"entry_id\", { ascending: true })") !== -1 && adminJs.indexOf("rows.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); })") === -1);
check("payments and verification expose a promissory process log", adminJs.indexOf("id=\\\"tab-process\\\"") !== -1 && adminJs.indexOf("chip(\"promissory\", \"Promissory\")") !== -1 && adminJs.indexOf("Processed By") !== -1 && adminJs.indexOf("processPaymentTotal") !== -1 && adminJs.indexOf("PROCESS_PAGE_SIZE") !== -1);
var formatStart = adminJs.indexOf("function formatShortDate");
var formatEnd = adminJs.indexOf("function historyValue");
var formatShortDate = new Function(adminJs.slice(formatStart, formatEnd) + "; return formatShortDate;")();
check("date-only values keep the calendar day", formatShortDate("2027-01-28") === "Jan 28, 2027");
var periodStart = adminJs.indexOf("function formatPeriodLabel");
var periodEnd = adminJs.indexOf("function historyValue");
var formatPeriodLabel = new Function(adminJs.slice(periodStart, periodEnd) + "; return formatPeriodLabel;")();
check("billing periods use a 3-letter month and year", formatPeriodLabel("2026-09") === "Sep 2026" && formatPeriodLabel("2027-01") === "Jan 2027");
check("non-matching period values stay unchanged", formatPeriodLabel("Dec_2026") === "Dec_2026" && formatPeriodLabel("") === "");
check("billing history shows the formatted period and keeps raw period sorting", adminJs.indexOf("formatPeriodLabel(bill.period)") !== -1 && adminJs.indexOf("data-period=\\\"\" + esc(row.period)") !== -1 && adminJs.indexOf(".order(\"period\", { ascending: true })") !== -1);
check("utc evening timestamps use the Manila calendar day", formatShortDate("2027-01-27T16:30:00.000Z") === "Jan 28, 2027");
check("billing history due dates use the short month helper", adminJs.indexOf("formatShortDate(bill.due_date)") !== -1 && adminJs.indexOf("function masterDate(value) {\n      return formatShortDate(value);") !== -1);
check("masterlist shows account status before due", adminJs.indexOf("<th>#</th><th>Status</th><th>Payment</th><th>Balance</th><th>DUE</th>") !== -1 && adminJs.indexOf("data-label=\\\"#\\\"") !== -1 && adminJs.indexOf("data-label=\\\"Status\\\"") !== -1 && adminJs.indexOf("data-label=\\\"Payment\\\"") !== -1 && adminJs.indexOf("data-label=\\\"Balance\\\"") !== -1 && adminJs.indexOf("account_status") !== -1 && adminJs.indexOf("colspan=\\\"14\\\"") !== -1 && adminJs.indexOf("groupOrder.push(\"Existing\")") !== -1 && adminJs.indexOf("master-badge is-free") !== -1 && adminJs.indexOf("<th>Total Balance</th>") === -1);
check("masterlist filter pills stay readable in the light theme", adminCss.indexOf("body.admin-app .account-card {") !== -1 && adminCss.indexOf("body.admin-app .account-card {\n  background: #ffffff;\n  color: #1f2937;\n  border: 1px solid #d1d5db;\n}") !== -1 && adminCss.indexOf("body.admin-app .account-card.is-on {\n  background: #d10000;\n  color: #ffffff;") !== -1);
check("masterlist can export, import, and archive", adminJs.indexOf("Export CSV") !== -1 && adminJs.indexOf("Confirm Import") !== -1 && adminJs.indexOf("Archive Subscriber") !== -1 && adminJs.indexOf("Communication History") !== -1 && adminJs.indexOf("Technical Service History") !== -1 && adminJs.indexOf("subscriber-photos") !== -1);
check("profile tab shows every subscriber photo as a clickable thumbnail", adminJs.indexOf("function isBrokenPhotoValue") !== -1 && adminJs.indexOf("Unable to load image data") !== -1 && adminJs.indexOf("[object Object]") !== -1 && adminJs.indexOf("Photo needs Drive sync") !== -1 && adminJs.indexOf("drive.google.com/thumbnail?id=") !== -1 && adminJs.indexOf("label: \"Valid ID\"") !== -1 && adminJs.indexOf("label: \"Modem Back / GUI\"") !== -1 && adminJs.indexOf("label: \"Acknowledgement Slip\"") !== -1 && adminJs.indexOf("valid_id_path") !== -1 && adminJs.indexOf("acknowledgement_slip_url") !== -1 && adminJs.indexOf("select(\"*\")") !== -1 && adminJs.indexOf("data-photo-label") !== -1 && adminCss.indexOf(".master-photo-grid") !== -1 && adminCss.indexOf("object-fit: cover") !== -1);
check("subscriber photo cards stay equal width and open above the profile modal", adminCss.indexOf(".master-info > div.master-photo-grid") !== -1 && adminCss.indexOf("grid-template-columns: repeat(4, minmax(0, 1fr));") !== -1 && adminCss.indexOf("grid-template-columns: repeat(2, minmax(0, 1fr));") !== -1 && adminCss.indexOf("height: 150px") !== -1 && adminCss.indexOf(".photo-lightbox {\n  position: fixed; inset: 0; z-index: 140;") !== -1 && adminCss.indexOf("cursor: zoom-in") !== -1 && adminJs.indexOf("photo-lightbox-close") !== -1 && adminJs.indexOf("aria-label=\\\"Close\\\"") !== -1);
var storagePathStart = adminJs.indexOf("function subscriberStoragePath");
var storagePathEnd = adminJs.indexOf("function photoUrl");
var subscriberStoragePath = storagePathStart === -1 || storagePathEnd === -1 ? function () { return ""; } : new Function(adminJs.slice(storagePathStart, storagePathEnd) + "; return subscriberStoragePath;")();
check("storage photo paths resolve for every subscriber photo column", subscriberStoragePath("storage://subscriber-photos/migrated/landmark/foo.jpg") === "migrated/landmark/foo.jpg" && subscriberStoragePath("https://example.com/a.jpg") === "" && adminJs.indexOf("function resolveEditStoragePhotos") !== -1 && adminJs.indexOf("data-storage-photo") !== -1 && adminJs.indexOf("resolveEditStoragePhotos(document.getElementById(\"master-detail\"))") !== -1 && adminJs.indexOf("resolveEditStoragePhotos(app)") !== -1 && adminJs.indexOf("if (subscriberStoragePath(value)) return \"\";") !== -1 && adminJs.indexOf("signSubscriberPhoto(slot, urlPath, urlValue, person)") !== -1);
check("masterlist chunks matching rows and keeps group labels", adminJs.indexOf("\"master-more\"") !== -1 && adminJs.indexOf("masterShown") !== -1 && adminJs.indexOf("discShown") !== -1 && adminJs.indexOf("groupOrder.push(\"Existing\")") !== -1 && adminJs.indexOf("New — ") !== -1 && adminJs.indexOf("masterExportRows = matched.slice()") !== -1);
check("admin lists paginate large windows without dropping audit paging", adminJs.indexOf(">Show more</button>") !== -1 && adminJs.indexOf("\"gcash-more\"") !== -1 && adminJs.indexOf("\"log-more\"") !== -1 && adminJs.indexOf("id=\\\"audit-next\\\"") === -1 && adminJs.indexOf("rows.slice(0, 40)") === -1 && adminJs.indexOf("rows.slice(0, 5)") === -1);
check("admin loaders share a Retry error helper", adminJs.indexOf("function showLoadError") !== -1 && adminJs.indexOf("id=\\\"load-retry\\\"") !== -1 && adminJs.indexOf("createSignedUrls") !== -1 && adminJs.indexOf("Load all history") !== -1);
check("billing totals treat paid bills as zero and newest open per customer", adminJs.indexOf("key === \"void\" || key === \"paid\"") !== -1 && adminJs.indexOf("FiberBroSoa.newestOpenId(invoices, bill.customer_id)") !== -1 && adminJs.indexOf("Math.max(0, (Number(row.amount) || 0) + old - (paidMap[row.id] || 0))") !== -1);
check("stale allRows stop and all-time totals stay on demand", adminJs.indexOf("aborted: true") !== -1 && adminJs.indexOf("function allRows(make, gen)") !== -1 && adminJs.indexOf("Load all-time totals") !== -1 && adminJs.indexOf("Could not load right now.") !== -1 && adminJs.indexOf("if (route().name === \"gcash\") renderGcash()") === -1 && adminJs.indexOf("if (route().name === \"logbook\") renderLogbook()") === -1);
var networkMap = readFileSync(new URL("../admin/network-map.js", import.meta.url), "utf8");
check("network map lazy loads MapLibre and keeps Payatas 3D defaults", adminJs.indexOf("FiberBroNetworkMap.mount") !== -1 && networkMap.indexOf("maplibre-gl@4.7.1") !== -1 && networkMap.indexOf("tiles.openfreemap.org/styles/positron") !== -1 && networkMap.indexOf("Missing Coordinates") !== -1 && networkMap.indexOf("Measure Distance") !== -1 && networkMap.indexOf("121.106, 14.714") !== -1);
check("network map fullscreen keeps the workspace and resizes MapLibre", networkMap.indexOf("id=\\\"netmap-fullscreen\\\"") !== -1 && networkMap.indexOf("Exit Fullscreen") !== -1 && networkMap.indexOf("requestFullscreen") !== -1 && networkMap.indexOf("webkitRequestFullscreen") !== -1 && networkMap.indexOf("is-map-fullscreen") !== -1 && networkMap.indexOf("map.resize()") !== -1 && adminCss.indexOf("z-index: 9999") !== -1 && adminCss.indexOf("100vw") !== -1);
check("network map color legend matches marker colors", networkMap.indexOf("Color Legend") !== -1 && networkMap.indexOf("Server / OLT") !== -1 && networkMap.indexOf("#1d4ed8") !== -1 && networkMap.indexOf("#7c3aed") !== -1 && networkMap.indexOf("#06b6d4") !== -1 && networkMap.indexOf("#10b981") !== -1 && networkMap.indexOf("#f59e0b") !== -1 && networkMap.indexOf("#ef4444") !== -1 && networkMap.indexOf("#38bdf8") !== -1 && networkMap.indexOf("#94a3b8") !== -1 && networkMap.indexOf("Fiber Lines") !== -1 && adminCss.indexOf(".netmap-legend") !== -1);
var mapMount = networkMap.slice(networkMap.indexOf("function mount(host)"), networkMap.indexOf("function startMap"));
check("map mount initializes state before binding controls", mapMount.indexOf("state = {") !== -1 && mapMount.indexOf("bindUi();") !== -1 && mapMount.indexOf("state = {") < mapMount.indexOf("bindUi();") && networkMap.indexOf("if (!state || state.uiBound) return;") !== -1);
check("map mode switches keep pins by toggling layers instead of replacing the style", networkMap.indexOf("function applyModeView") !== -1 && networkMap.indexOf("netmap-sat") !== -1 && networkMap.indexOf("map.setStyle(satelliteStyle())") === -1 && networkMap.indexOf("map.setStyle(STYLE_3D)") === -1 && adminCss.indexOf(".netmap-layers label { display: inline-flex;") !== -1);
check("admin and portal load self-hosted Supabase before CDN fallbacks", adminJs.indexOf("window.supabase.createClient") !== -1 && adminJs.indexOf("/assets/js/vendor/supabase-2.48.1.min.js") !== -1 && adminJs.indexOf("https://esm.sh/@supabase/supabase-js@2.48.1") !== -1 && adminJs.indexOf("id=\\\"boot-retry\\\"") !== -1 && networkMap.indexOf("cdn.jsdelivr.net/npm/maplibre-gl@4.7.1") !== -1);
check("map HUD cards can minimize and the inspector can close", networkMap.indexOf("data-minimize") !== -1 && networkMap.indexOf("netmap-inspector-close") !== -1 && networkMap.indexOf("function closeInspector") !== -1 && networkMap.indexOf("aria-label=\\\"Close\\\"") !== -1 && adminCss.indexOf(".netmap-card-btn") !== -1);
check("map search shows live client results and can fly to a pin", networkMap.indexOf("netmap-search-results") !== -1 && networkMap.indexOf("function paintSearchResults") !== -1 && networkMap.indexOf("function chooseSearchClient") !== -1 && networkMap.indexOf("map.flyTo") !== -1 && networkMap.indexOf("No GPS") !== -1 && adminCss.indexOf(".netmap-search-results") !== -1);
check("free and unbilled accounts show No Bill", adminJs.indexOf("master-pay-pill is-nobill") !== -1 && adminJs.indexOf(">No Bill</span>") !== -1 && adminJs.indexOf("acct === \"free\"") !== -1 && adminJs.indexOf("acct === \"newly installed\"") !== -1 && adminCss.indexOf(".master-pay-pill.is-nobill") !== -1 && adminCss.indexOf("background: #f3f4f6; color: #4b5563; border: 1px solid #d1d5db;") !== -1);
check("masterlist names turn red when owing and green when clear", adminJs.indexOf("master-name-owing") !== -1 && adminJs.indexOf("master-name-clear") !== -1 && adminJs.indexOf("Number(row.total_balance || 0) > 0") !== -1 && adminCss.indexOf(".master-name-owing { color: #c81e1e; }") !== -1 && adminCss.indexOf(".master-name-clear { color: #15803d; }") !== -1 && adminJs.indexOf("master-balance") !== -1 && adminCss.indexOf(".master-balance {") !== -1);
check("masterlist header filters include No Payment Yet", adminJs.indexOf("master-filter-row") !== -1 && adminJs.indexOf("master-col-filter") !== -1 && adminJs.indexOf("No Payment Yet") !== -1 && adminJs.indexOf("Clear filters") !== -1 && adminJs.indexOf("data-master-filter") !== -1 && adminCss.indexOf(".master-col-filter") !== -1 && adminCss.indexOf("background: #ffffff;") !== -1);
check("masterlist installation date uses a from-to range and sort toggle", adminJs.indexOf("data-master-date=\\\"installFrom\\\"") !== -1 && adminJs.indexOf("aria-label=\\\"Installation date from\\\"") !== -1 && adminJs.indexOf("aria-label=\\\"Installation date to\\\"") !== -1 && adminJs.indexOf("id=\\\"master-install-sort\\\"") !== -1 && adminJs.indexOf("installSort === \"desc\" ? \"asc\"") !== -1 && adminCss.indexOf(".master-date-range") !== -1 && adminCss.indexOf(".master-date-filter") !== -1);
check("masterlist keeps horizontal scroll after a filter redraw", adminJs.indexOf("prevScrollLeft = prevSheet ? prevSheet.scrollLeft : 0") !== -1 && adminJs.indexOf("nextSheet.scrollLeft = prevScrollLeft") !== -1 && adminJs.indexOf("focus({ preventScroll: true })") !== -1 && adminJs.indexOf("title=\\\"From date\\\"") !== -1 && adminJs.indexOf("title=\\\"To date\\\"") !== -1 && adminJs.indexOf("renderMasterlist(mode, true)") !== -1 && adminJs.indexOf("liveBody.innerHTML") !== -1 && adminJs.indexOf("requestAnimationFrame") !== -1);
check("Newly Installed always maps to the New group", adminJs.indexOf("function masterGroupName") !== -1 && adminJs.indexOf("status === \"newly installed\" || masterInstallMonthKey(row) === currentManilaMonthKey()") !== -1 && adminJs.indexOf("function currentManilaMonthKey") !== -1 && adminJs.indexOf("masterNewGroupTitle(row)") !== -1 && adminJs.indexOf("New — ") !== -1 && adminJs.indexOf("else if (hasMonthBill(row)) groups.Existing.push(row)") === -1 && adminJs.indexOf("return \"NEW\";") !== -1);
check("duplicate names are warned and can be filtered", adminJs.indexOf("function normalizeNameForDuplicateCheck") !== -1 && adminJs.indexOf("I confirm this is a separate account with the same name") !== -1 && adminJs.indexOf("master-dup-badge") !== -1 && adminJs.indexOf("Duplicates only") !== -1 && adminJs.indexOf("filters.name === \"duplicates\"") !== -1 && adminCss.indexOf(".master-dup-badge") !== -1);
check("billing row no longer opens the bill receipt", adminJs.indexOf("data-rcpt=") === -1);
check("generated receipts have their own page", adminJs.indexOf("function renderReceipts") !== -1 && adminJs.indexOf("Send receipt (off)") !== -1 && adminJs.indexOf("disabled>Send receipt (off)") !== -1);
check("receipts load every payment receipt", adminJs.indexOf(".eq(\"kind\", \"receipt\")") !== -1 && adminJs.indexOf(".limit(100)") === -1 && adminJs.indexOf("id=\\\"receipt-q\\\"") !== -1);
check("receipts without a logbook row can still open", adminJs.indexOf("function openSavedReceipt") !== -1 && adminJs.indexOf("data-receipt-open=\\\"\" + esc(row.id)") !== -1);
check("receipts prefer the private payment proof before the logbook screenshot", adminJs.indexOf("function resolveReceiptProof") !== -1 && adminJs.indexOf("payment-proofs") !== -1 && adminJs.indexOf("createSignedUrl(safe, 600)") !== -1 && adminJs.indexOf("function paintProcessProofs") !== -1 && adminJs.indexOf("openPhoto(src, \"Payment proof\")") !== -1);
check("confirmed profile payments can open and send an FB-RCPT receipt", adminJs.indexOf("data-master-pay-receipt") !== -1 && adminJs.indexOf("ensure_payment_receipt") !== -1 && adminJs.indexOf("data-master-pay-send") !== -1 && adminJs.indexOf("/api/receipt-send") !== -1 && adminJs.indexOf("No linked Messenger") !== -1 && adminJs.indexOf("Customer hasn't messaged the Page in the last 24 hours, so Messenger won't allow sending yet.") !== -1);
check("reminders do not send", adminJs.indexOf("Reminders are not sending yet") !== -1 && adminJs.indexOf("Send reminder (off)") !== -1);
check("outside 24h email fallback stays available", adminJs.indexOf(">Email SOA</a>") !== -1 && adminJs.indexOf("Copy connect link") !== -1 && adminJs.indexOf("disabled>Send receipt (off)") !== -1);
check("reminders list overdue and grace balances", adminJs.indexOf("row._bucket !== \"overdue\" && row._bucket !== \"grace\"") !== -1);
check("popups still move to the page body", adminJs.indexOf("function portalModals") !== -1 && adminJs.indexOf("document.body.appendChild(modal)") !== -1);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
