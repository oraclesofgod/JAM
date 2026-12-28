import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function keyMap(name: string): Record<string, string> {
  try { return JSON.parse(Deno.env.get(name) || "{}"); } catch { return {}; }
}
function allowedPublicKey(value: string | null): boolean {
  if (!value) return false;
  const keys = keyMap("SUPABASE_PUBLISHABLE_KEYS");
  const accepted = [...Object.values(keys), Deno.env.get("SUPABASE_ANON_KEY") || ""].filter(Boolean);
  return accepted.includes(value);
}
function adminHeaders(): Record<string, string> {
  const keys = keyMap("SUPABASE_SECRET_KEYS");
  const key = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!key) throw new Error("Supabase server secret is not configured.");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
function response(req: Request, body: unknown, status = 200) {
  const origin = req.headers.get("origin") || "";
  const allowed = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app")
    .split(",").map((x) => x.trim()).filter(Boolean);
  const cors = allowed.includes(origin) ? { ...corsHeaders, "Access-Control-Allow-Origin": origin } : corsHeaders;
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}
async function rpc(name: string, args: Record<string, unknown>) {
  const base = Deno.env.get("SUPABASE_URL");
  if (!base) throw new Error("Supabase URL is not configured.");
  const result = await fetch(`${base}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const data = await result.json().catch(() => null);
  if (!result.ok) throw new Error(data?.message || data?.details || `Database operation ${name} failed.`);
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, {});
  if (req.method !== "POST") return response(req, { error: "Method not allowed." }, 405);

  const origin = req.headers.get("origin") || "";
  const allowedOrigins = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app")
    .split(",").map((x) => x.trim()).filter(Boolean);
  if (origin && !allowedOrigins.includes(origin)) return response(req, { error: "This storefront origin is not allowed." }, 403);
  if (!allowedPublicKey(req.headers.get("apikey"))) return response(req, { error: "Invalid storefront API key." }, 401);

  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const siteUrl = Deno.env.get("JAM_SITE_URL");
  if (!paystackSecret || !siteUrl) {
    return response(req, { error: "Secure payment is not ready. JAM must finish its private payment and delivery configuration." }, 503);
  }
  try {
    let customerId: string | null = null;
    const authorization = req.headers.get("authorization");
    if (authorization) {
      const authCheck = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
        headers: { apikey: req.headers.get("apikey") || "", Authorization: authorization },
      });
      if (!authCheck.ok) return response(req, { error: "Your customer session is no longer valid. Sign in again or continue as a guest." }, 401);
      const authenticatedUser = await authCheck.json();
      customerId = authenticatedUser.id || null;
    }

    const body = await req.json();
    const idempotencyKey = String(body.idempotency_key || "");
    const customer = body.customer || {};
    const address = body.shipping_address || {};
    const items = body.items;
    if (!idempotencyKey || !Array.isArray(items)) return response(req, { error: "Checkout details are incomplete." }, 400);
    const deliveryState = String(address.state || "").trim();
    if (!deliveryState) return response(req, { error: "Enter your delivery state before continuing." }, 400);
    const zoneResponse = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/delivery_zones?select=fee_kobo&state=ilike.${encodeURIComponent(deliveryState)}&is_enabled=eq.true&limit=1`, {
      headers: adminHeaders(),
    });
    const zones = await zoneResponse.json().catch(() => null);
    if (!zoneResponse.ok) return response(req, { error: "Delivery rates could not be checked. Please try again." }, 502);
    if (!zones?.length) return response(req, { error: `JAM delivery is not configured for ${deliveryState} yet. Please contact the store before placing this order.` }, 422);
    const deliveryFee = Number(zones[0].fee_kobo);
    if (!Number.isSafeInteger(deliveryFee) || deliveryFee < 0) return response(req, { error: "The delivery rate for this state is invalid." }, 503);

    const created = await rpc("create_pending_order", {
      p_idempotency_key: idempotencyKey,
      p_customer: { name: String(customer.name || "").trim(), email: String(customer.email || "").trim(), phone: String(customer.phone || "").trim() },
      p_shipping_address: {
        address_line1: String(address.address_line1 || "").trim(),
        address_line2: String(address.address_line2 || "").trim(),
        city: String(address.city || "").trim(),
        state: String(address.state || "").trim(),
        country_code: "NG",
      },
      p_delivery_note: String(body.delivery_note || "").trim(),
      p_items: items.map((item: { product_id: unknown; quantity: unknown }) => ({
        product_id: String(item.product_id || ""),
        quantity: Number(item.quantity),
      })),
      p_delivery_fee_kobo: deliveryFee,
      p_customer_id: customerId,
    });
    const order = Array.isArray(created) ? created[0] : created;
    if (!order?.payment_reference || !order?.total_kobo) throw new Error("The order could not be prepared.");

    const callback = new URL("/payment/verify", siteUrl).toString();
    const initialized = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${paystackSecret}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(customer.email).trim(),
        amount: Number(order.total_kobo),
        currency: "NGN",
        reference: order.payment_reference,
        callback_url: callback,
        metadata: { order_id: order.order_id, order_number: order.order_number, source: "JAM storefront" },
      }),
    });
    const payment = await initialized.json().catch(() => null);
    if (!initialized.ok || !payment?.status || !payment?.data?.authorization_url) {
      await rpc("release_pending_checkout", { p_payment_reference: order.payment_reference, p_reason: "payment_failed" }).catch(() => null);
      return response(req, { error: payment?.message || "Paystack could not initialize this payment. Please try again." }, 502);
    }

    return response(req, {
      authorization_url: payment.data.authorization_url,
      reference: order.payment_reference,
      order_number: order.order_number,
      total_kobo: order.total_kobo,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout could not be started.";
    return response(req, { error: message }, 400);
  }
});
