import { buildSoaPdf, soaPdfResponse } from "../api/soa/pdf.js";
import { renderSoaPage, statementFromRow, tokenShapeOk } from "../api/soa/rules.js";
import { rpc } from "../api/soa/http.js";

function rowFromToken(body) {
  var customer = body && body.customer || {};
  var invoice = body && body.invoice || {};
  return Object.assign({}, customer, invoice);
}

export async function onRequestGet(context) {
  var token = context.params && context.params.token;
  if (!tokenShapeOk(token)) {
    return new Response("This statement link is not valid.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  var loaded = await rpc("", "soa_by_token", { p_token: token });
  var format = "";
  try { format = new URL(context.request.url).searchParams.get("format") || ""; } catch (error) { format = ""; }
  if (format === "pdf") {
    var model = loaded.ok ? statementFromRow(rowFromToken(loaded.body)) : null;
    var response = model ? soaPdfResponse(await buildSoaPdf(model)) : null;
    if (!response) {
      return new Response("This statement link is not valid.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
    }
    return response;
  }
  var html = loaded.ok ? renderSoaPage(loaded.body) : "";
  if (!html) {
    return new Response("This statement link is not valid.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
