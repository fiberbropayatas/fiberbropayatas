import { renderSoaPage, tokenShapeOk } from "../api/soa/rules.js";
import { rpc } from "../api/soa/http.js";

export async function onRequestGet(context) {
  var token = context.params && context.params.token;
  if (!tokenShapeOk(token)) {
    return new Response("This statement link is not valid.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  var loaded = await rpc("", "soa_by_token", { p_token: token });
  var html = loaded.ok ? renderSoaPage(loaded.body) : "";
  if (!html) {
    return new Response("This statement link is not valid.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
