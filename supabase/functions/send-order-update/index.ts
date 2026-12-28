import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function keyMap(name: string): Record<string, string> { try { return JSON.parse(Deno.env.get(name) || "{}"); } catch { return {}; } }
function serverKey() { return keyMap("SUPABASE_SECRET_KEYS").default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""; }
function adminHeaders() {
  const key = serverKey();
  if (!key) throw new Error("Supabase server secret is not configured.");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
function allowedPublicKey(value: string | null) {
  return !!value && [...Object.values(keyMap("SUPABASE_PUBLISHABLE_KEYS")), Deno.env.get("SUPABASE_ANON_KEY") || ""].filter(Boolean).includes(value);
}
function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
}
async function rest(path: string) {
  const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/${path}`, { headers: adminHeaders() });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || "Order update could not be loaded.");
  return data;
}
function reply(req: Request, body: unknown, status = 200) {
  const origin = req.headers.get("origin") || "";
  const allowed = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app").split(",").map((x) => x.trim());
  const cors = allowed.includes(origin) ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {};
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" } });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, {}, 200);
  if (req.method !== "POST") return reply(req, { error: "Method not allowed." }, 405);
  const origin = req.headers.get("origin") || "";
  const allowed = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app").split(",").map((x) => x.trim());
  if (origin && !allowed.includes(origin)) return reply(req, { error: "This storefront origin is not allowed." }, 403);
  const publicKey = req.headers.get("apikey");
  if (!allowedPublicKey(publicKey)) return reply(req, { error: "Invalid storefront API key." }, 401);
  const authorization = req.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply(req, { error: "Administrator sign-in is required." }, 401);
  const base = Deno.env.get("SUPABASE_URL") || "";
  const auth = await fetch(`${base}/auth/v1/user`, { headers: { apikey: publicKey || "", Authorization: authorization } });
  if (!auth.ok) return reply(req, { error: "Your administrator session has expired." }, 401);
  const user = await auth.json();
  const admin = await rest(`admin_users?select=user_id&user_id=eq.${encodeURIComponent(user.id)}`);
  if (!admin?.length) return reply(req, { error: "JAM administrator access is required." }, 403);
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  if (!resendKey || !from) return reply(req, { sent: false, reason: "resend_not_configured" }, 202);

  try {
    const body = await req.json();
    const orderId = String(body.order_id || "");
    const eventId = String(body.event_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(orderId) || !/^[0-9a-f-]{36}$/i.test(eventId)) return reply(req, { error: "Invalid order update reference." }, 400);
    const orders = await rest(`orders?select=id,customer_id,order_number,customer_name,customer_email,status,tracking_carrier,tracking_number,tracking_url,estimated_delivery_at&id=eq.${orderId}`);
    const order = orders?.[0];
    if (!order || !order.customer_email) return reply(req, { sent: false, reason: "customer_email_missing" }, 202);
    const events = await rest(`order_status_events?select=id,status,title,message,location,estimated_delivery_at,visible_to_customer&id=eq.${eventId}&order_id=eq.${orderId}`);
    const event = events?.[0];
    if (!event || !event.visible_to_customer) return reply(req, { error: "This update is not visible to the customer." }, 409);

    const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#20211f;line-height:1.6"><main style="max-width:620px;margin:0 auto;padding:32px 20px"><p style="letter-spacing:.18em;font-size:11px">JAM / JOMI'S AURA & MART</p><h1 style="font-size:26px">An update on your order.</h1><p>Hello ${escapeHtml(order.customer_name)},</p><p><b>${escapeHtml(order.order_number)}</b> · ${escapeHtml(event.title)}</p><p>${escapeHtml(event.message || "Your order status has been updated.")}</p><p><b>Status:</b> ${escapeHtml(event.status.replaceAll("_"," "))}<br><b>Location:</b> ${escapeHtml(event.location || order.tracking_carrier || "JAM fulfilment")}<br>${event.estimated_delivery_at || order.estimated_delivery_at ? `<b>Estimated delivery:</b> ${escapeHtml(event.estimated_delivery_at || order.estimated_delivery_at)}<br>` : ""}${order.tracking_number ? `<b>Tracking number:</b> ${escapeHtml(order.tracking_number)}<br>` : ""}</p>${order.tracking_url ? `<p><a href="${escapeHtml(order.tracking_url)}">Track your delivery</a></p>` : ""}<p style="font-size:12px;color:#777">This is an order service email from JAM.</p></main></body></html>`;
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `jam-order-update-${event.id}` },
      body: JSON.stringify({ from, to: [order.customer_email], subject: `JAM order update · ${order.order_number}`, html }),
    });
    const result = await sent.json().catch(() => null);
    if (!sent.ok) throw new Error(result?.message || "Resend rejected the order update.");
    if (order.customer_id) {
      await fetch(`${base}/rest/v1/communication_logs`, {
        method: "POST",
        headers: { ...adminHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ customer_id: order.customer_id, channel: "email", direction: "outbound", subject: `JAM order update · ${order.order_number}`, summary: event.title, provider_reference: result?.id || null, created_by: user.id }),
      });
    }
    return reply(req, { sent: true, provider_reference: result?.id || null });
  } catch (error) {
    return reply(req, { sent: false, error: error instanceof Error ? error.message : "Order update email failed." }, 502);
  }
});
