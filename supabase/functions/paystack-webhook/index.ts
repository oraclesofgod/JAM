import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function adminHeaders(): Record<string, string> {
  let keys: Record<string, string> = {};
  try { keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); } catch { /* handled below */ }
  const key = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!key) throw new Error("Supabase server secret is not configured.");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
function fromHex(value: string): Uint8Array {
  if (!/^[0-9a-f]+$/i.test(value) || value.length % 2) throw new Error("Invalid signature encoding.");
  return new Uint8Array(value.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)));
}
async function validSignature(raw: string, signature: string, secret: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, fromHex(signature), new TextEncoder().encode(raw));
  } catch { return false; }
}
async function rpc(name: string, args: Record<string, unknown>) {
  const result = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { ...adminHeaders(), "Content-Type": "application/json" }, body: JSON.stringify(args),
  });
  const data = await result.json().catch(() => null);
  if (!result.ok) throw new Error(data?.message || data?.details || `Database operation ${name} failed.`);
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) return new Response("Webhook is not configured", { status: 503 });
  const raw = await req.text();
  const signature = req.headers.get("x-paystack-signature") || "";
  if (!await validSignature(raw, signature, secret)) return new Response("Invalid signature", { status: 401 });

  try {
    const event = JSON.parse(raw);
    const data = event.data || {};
    if (event.event === "charge.success" && data.reference) {
      const orderId = await rpc("mark_paystack_paid", {
        p_payment_reference: String(data.reference),
        p_provider_reference: String(data.id),
        p_amount_kobo: Number(data.amount),
        p_currency: String(data.currency || ""),
      });
      await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-order-confirmation`, { method: "POST", headers: { ...adminHeaders(), "Content-Type": "application/json" }, body: JSON.stringify({ order_id: orderId }) }).catch(() => null);
    } else if (event.event === "charge.failed" && data.reference) {
      await rpc("release_pending_checkout", { p_payment_reference: String(data.reference), p_reason: "payment_failed" });
    }
    return new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (error) {
    console.error("Paystack webhook processing failed", error);
    return new Response("Webhook processing failed", { status: 500 });
  }
});
