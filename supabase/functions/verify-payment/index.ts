import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Headers": "apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
function keyMap(name: string): Record<string, string> { try { return JSON.parse(Deno.env.get(name) || "{}"); } catch { return {}; } }
function allowedPublicKey(value: string | null): boolean {
  if (!value) return false;
  return [...Object.values(keyMap("SUPABASE_PUBLISHABLE_KEYS")), Deno.env.get("SUPABASE_ANON_KEY") || ""].filter(Boolean).includes(value);
}
function adminHeaders(): Record<string, string> {
  const keys = keyMap("SUPABASE_SECRET_KEYS");
  const key = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!key) throw new Error("Supabase server secret is not configured.");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
function reply(req: Request, body: unknown, status = 200) {
  const origin = req.headers.get("origin") || "";
  const allowed = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app").split(",").map((x) => x.trim());
  const cors = allowed.includes(origin) ? { ...corsHeaders, "Access-Control-Allow-Origin": origin } : corsHeaders;
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}
async function rpc(name: string, args: Record<string, unknown>) {
  const result = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { ...adminHeaders(), "Content-Type": "application/json" }, body: JSON.stringify(args),
  });
  const data = await result.json().catch(() => null);
  if (!result.ok) throw new Error(data?.message || data?.details || "Payment status could not be saved.");
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, {});
  if (req.method !== "POST") return reply(req, { error: "Method not allowed." }, 405);
  const origin = req.headers.get("origin") || "";
  const allowed = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app").split(",").map((x) => x.trim());
  if (origin && !allowed.includes(origin)) return reply(req, { error: "This storefront origin is not allowed." }, 403);
  if (!allowedPublicKey(req.headers.get("apikey"))) return reply(req, { error: "Invalid storefront API key." }, 401);

  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!paystackSecret) return reply(req, { error: "Payment verification is not configured yet." }, 503);
  try {
    const { reference } = await req.json();
    if (typeof reference !== "string" || !/^JAM-[A-F0-9]{24}$/.test(reference)) return reply(req, { error: "Invalid payment reference." }, 400);
    const verified = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${paystackSecret}` },
    });
    const result = await verified.json().catch(() => null);
    if (!verified.ok || !result?.status) return reply(req, { error: result?.message || "Payment could not be verified." }, 502);
    const data = result.data;
    if (data.status === "success") {
      const orderId = await rpc("mark_paystack_paid", {
        p_payment_reference: reference,
        p_provider_reference: String(data.id),
        p_amount_kobo: Number(data.amount),
        p_currency: String(data.currency || ""),
      });
      await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-order-confirmation`, { method: "POST", headers: { ...adminHeaders(), "Content-Type": "application/json" }, body: JSON.stringify({ order_id: orderId }) }).catch(() => null);
      return reply(req, { status: "paid", order_id: orderId, reference, order_number: data.metadata?.order_number || null });
    }
    if (data.status === "failed" || data.status === "abandoned") {
      await rpc("release_pending_checkout", { p_payment_reference: reference, p_reason: "payment_failed" });
      return reply(req, { status: "failed", reference });
    }
    return reply(req, { status: "pending", reference });
  } catch (error) {
    return reply(req, { error: error instanceof Error ? error.message : "Payment verification failed." }, 400);
  }
});
