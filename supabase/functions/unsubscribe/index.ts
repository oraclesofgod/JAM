import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function keyMap(name: string): Record<string, string> { try { return JSON.parse(Deno.env.get(name) || "{}"); } catch { return {}; } }
function adminHeaders(): Record<string, string> {
  const key = keyMap("SUPABASE_SECRET_KEYS").default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!key) throw new Error("Supabase server secret is not configured.");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
async function verifyToken(token: string, secret: string) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("HMAC", key, decodeBase64Url(parts[1]), new TextEncoder().encode(parts[0]));
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    if (!payload.cid || !Number.isFinite(payload.exp) || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload as { cid: string; exp: number };
  } catch { return null; }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const allowed = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app").split(",").map((x) => x.trim());
  const cors = allowed.includes(origin) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" } : {};
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(req.url);
  const token = url.searchParams.get("token") || (req.method === "POST" ? new URLSearchParams(await req.text()).get("token") : null) || "";
  if (req.method !== "POST" && req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("JAM_UNSUBSCRIBE_SECRET");
  if (!secret) return new Response("Unsubscribe service is not configured", { status: 503 });
  const payload = await verifyToken(token, secret);
  if (!payload) return new Response("This unsubscribe link is invalid or has expired.", { status: 400 });
  if (req.method === "GET") {
    return new Response("This link is ready. Use the unsubscribe action on the JAM page or your email provider's one-click unsubscribe.", { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const base = Deno.env.get("SUPABASE_URL");
  const result = await fetch(`${base}/rest/v1/marketing_consents?customer_id=eq.${encodeURIComponent(payload.cid)}&channel=eq.email`, {
    method: "PATCH",
    headers: { ...adminHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ is_subscribed: false, withdrawn_at: new Date().toISOString() }),
  });
  if (!result.ok) return new Response("Unsubscribe could not be completed. Please contact JAM.", { status: 502 });
  return new Response(null, { status: 200, headers: cors });
});
