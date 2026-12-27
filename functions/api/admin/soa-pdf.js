import { buildSoaPdf, soaPdfResponse } from "../soa/pdf.js";
import { enrichSoaBalance, json, requireAdmin, rpc } from "../soa/http.js";
import { statementFromRow } from "../soa/rules.js";

async function invoiceIdFrom(request) {
  var url = new URL(request.url);
  var fromQuery = url.searchParams.get("invoice_id") || "";
  if (request.method === "GET") return String(fromQuery);
  var body = await request.json().catch(function () { return {}; });
  return String((body && body.invoice_id) || fromQuery || "");
}

export async function onRequest(context) {
  var method = context.request.method;
  if (method !== "GET" && method !== "POST") return json({ error: "Not allowed." }, 405);
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var invoiceId = await invoiceIdFrom(context.request);
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) return json({ error: "Bill not found." }, 400);
  var loaded = await rpc(admin.access, "soa_invoice_for_send", { p_invoice: invoiceId });
  if (!loaded.ok || !loaded.body || !loaded.body.id) return json({ error: "Bill not found." }, 404);
  var model = statementFromRow(await enrichSoaBalance(admin.access, loaded.body));
  if (!model) return json({ error: "Bill not found." }, 404);
  var built = await buildSoaPdf(model);
  var response = soaPdfResponse(built);
  if (!response) return json({ error: "Could not build the PDF." }, 502);
  return response;
}
