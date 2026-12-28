import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function keyMap(name: string): Record<string, string> { try { return JSON.parse(Deno.env.get(name) || "{}"); } catch { return {}; } }
function serverKey() { return keyMap("SUPABASE_SECRET_KEYS").default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""; }
function adminHeaders() {
  const key = serverKey();
  if (!key) throw new Error("Supabase server secret is not configured.");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
}
async function rest(path: string) {
  const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/${path}`, { headers: adminHeaders() });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || "Order details could not be loaded.");
  return data;
}
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const key = serverKey();
  if (!key || req.headers.get("apikey") !== key) return new Response("Internal service access required", { status: 401 });
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  if (!resendKey || !from) return Response.json({ sent: false, reason: "resend_not_configured" }, { status: 202 });

  try {
    const body = await req.json();
    const orderId = String(body.order_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) return Response.json({ error: "Invalid order." }, { status: 400 });
    const rows = await rest(`orders?select=id,customer_id,order_number,customer_name,customer_email,customer_phone,shipping_address,subtotal_kobo,delivery_fee_kobo,total_kobo,currency_code,payment_status,confirmation_email_sent_at,requires_manual_review&id=eq.${orderId}`);
    const order = rows?.[0];
    if (!order || order.payment_status !== "paid") return Response.json({ error: "Only paid orders receive a confirmation email." }, { status: 409 });
    if (order.confirmation_email_sent_at) return Response.json({ sent: false, reason: "already_sent" });
    if (!order.customer_email) return Response.json({ sent: false, reason: "customer_email_missing" }, { status: 202 });
    const items = await rest(`order_items?select=product_name,quantity,unit_price_kobo,line_total_kobo&order_id=eq.${orderId}&order=created_at.asc`);
    const currency = order.currency_code || "NGN";
    const money = (amount: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(amount || 0) / 100);
    const itemRows = (items || []).map((item: { product_name: string; quantity: number; line_total_kobo: number }) =>
      `<tr><td style="padding:10px 0;border-bottom:1px solid #eee">${escapeHtml(item.product_name)} × ${Number(item.quantity)}</td><td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right">${money(item.line_total_kobo)}</td></tr>`
    ).join("");
    const address = order.shipping_address || {};
    const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#20211f;line-height:1.6"><main style="max-width:620px;margin:0 auto;padding:32px 20px"><p style="letter-spacing:.18em;font-size:11px">JAM / JOMI'S AURA & MART</p><h1 style="font-size:28px">${order.requires_manual_review ? "Payment received." : `Thank you, ${escapeHtml(order.customer_name)}.`}</h1><p>${order.requires_manual_review ? "Your payment has been verified. The original stock reservation expired before confirmation, so JAM will check availability and contact you before dispatch. If an item cannot be fulfilled, JAM will arrange a refund." : "Your payment is confirmed and your JAM order is now with our team for fulfilment."}</p><p style="padding:14px;background:#f6f5f0"><b>Order reference</b><br>${escapeHtml(order.order_number)}</p><table style="width:100%;border-collapse:collapse">${itemRows}<tr><td style="padding:12px 0">Subtotal</td><td style="text-align:right">${money(order.subtotal_kobo)}</td></tr><tr><td style="padding:8px 0">Delivery</td><td style="text-align:right">${money(order.delivery_fee_kobo)}</td></tr><tr><td style="padding:14px 0;font-weight:bold">Total paid</td><td style="text-align:right;font-weight:bold">${money(order.total_kobo)}</td></tr></table><h2 style="font-size:16px;margin-top:28px">Delivery details</h2><p>${escapeHtml(address.address_line1)}${address.address_line2 ? ", " + escapeHtml(address.address_line2) : ""}<br>${escapeHtml(address.city)}, ${escapeHtml(address.state)}<br>${escapeHtml(order.customer_phone)}</p><p style="color:#777;font-size:12px">This is an order service email, not a marketing subscription. We’ll contact you if we need any delivery clarification.</p></main></body></html>`;
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `jam-order-confirmation-${order.id}` },
      body: JSON.stringify({ from, to: [order.customer_email], subject: `JAM ${order.requires_manual_review ? "payment received" : "order confirmed"} · ${order.order_number}`, html }),
    });
    const result = await sent.json().catch(() => null);
    if (!sent.ok) throw new Error(result?.message || "Resend rejected the order confirmation.");
    await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/orders?id=eq.${orderId}`, {
      method: "PATCH",
      headers: { ...adminHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ confirmation_email_sent_at: new Date().toISOString(), confirmation_email_provider_reference: result?.id || null }),
    }).catch(() => null);
    if (order.customer_id) {
      await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/communication_logs`, {
        method: "POST",
        headers: { ...adminHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ customer_id: order.customer_id, channel: "email", direction: "outbound", subject: `JAM ${order.requires_manual_review ? "payment received" : "order confirmed"} · ${order.order_number}`, summary: order.requires_manual_review ? "Payment received after stock reservation expiry; fulfilment review required." : "Transactional order confirmation.", provider_reference: result?.id || null }),
      });
    }
    return Response.json({ sent: true, provider_reference: result?.id || null });
  } catch (error) {
    console.error("Order confirmation email failed", error);
    return Response.json({ sent: false, error: error instanceof Error ? error.message : "Email delivery failed." }, { status: 502 });
  }
});
