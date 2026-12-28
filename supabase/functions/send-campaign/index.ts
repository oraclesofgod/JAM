import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function keyMap(name: string): Record<string, string> { try { return JSON.parse(Deno.env.get(name) || "{}"); } catch { return {}; } }
function adminHeaders(): Record<string, string> {
  const key = keyMap("SUPABASE_SECRET_KEYS").default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!key) throw new Error("Supabase server secret is not configured.");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
function publicKeyAllowed(value: string | null): boolean {
  if (!value) return false;
  return [...Object.values(keyMap("SUPABASE_PUBLISHABLE_KEYS")), Deno.env.get("SUPABASE_ANON_KEY") || ""].filter(Boolean).includes(value);
}
function json(body: unknown, status = 200, origin = "") {
  const allowed = (Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app").split(",").map((x) => x.trim());
  const cors = allowed.includes(origin) ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {};
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" } });
}
async function rest(path: string, init: RequestInit = {}) {
  const base = Deno.env.get("SUPABASE_URL");
  if (!base) throw new Error("Supabase URL is not configured.");
  const response = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    headers: { ...adminHeaders(), "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || data?.details || "Database request failed.");
  return data;
}
function b64url(bytes: Uint8Array) {
  let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function hmacToken(customerId: string, secret: string, expiresAt: number) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ cid: customerId, exp: expiresAt })));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
  return payload + "." + b64url(signature);
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return json({}, 200, origin);
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (origin && !(Deno.env.get("JAM_ALLOWED_ORIGINS") || Deno.env.get("JAM_SITE_URL") || "https://jam-preview.vercel.app").split(",").map((x) => x.trim()).includes(origin)) {
    return json({ error: "This storefront origin is not allowed." }, 403, origin);
  }
  const publicKey = req.headers.get("apikey");
  if (!publicKeyAllowed(publicKey)) return json({ error: "Invalid storefront API key." }, 401, origin);
  const authorization = req.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Administrator sign-in is required." }, 401, origin);

  const base = Deno.env.get("SUPABASE_URL") || "";
  const userResponse = await fetch(`${base}/auth/v1/user`, { headers: { apikey: publicKey || "", Authorization: authorization } });
  if (!userResponse.ok) return json({ error: "Your administrator session has expired." }, 401, origin);
  const user = await userResponse.json();
  const admin = await rest(`admin_users?select=user_id&user_id=eq.${encodeURIComponent(user.id)}`);
  if (!admin?.length) return json({ error: "JAM administrator access is required." }, 403, origin);

  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  const siteUrl = Deno.env.get("JAM_SITE_URL");
  const unsubscribeSecret = Deno.env.get("JAM_UNSUBSCRIBE_SECRET");
  if (!resendKey || !from || !siteUrl || !unsubscribeSecret) {
    return json({ error: "Resend delivery is not configured. Add the private Resend sender and unsubscribe secrets in Supabase Edge Function secrets." }, 503, origin);
  }

  let campaignId = "";
  try {
    const body = await req.json();
    campaignId = String(body.campaign_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(campaignId)) return json({ error: "Invalid campaign." }, 400, origin);
    const rows = await rest(`marketing_campaigns?select=id,name,channel,subject,preview_text,body_content,status&id=eq.${campaignId}`);
    const campaign = rows?.[0];
    if (!campaign) return json({ error: "Campaign not found." }, 404, origin);
    if (campaign.channel !== "email" || !["draft", "failed"].includes(campaign.status)) return json({ error: "Only draft or failed email campaigns can be sent." }, 409, origin);
    if (!campaign.subject?.trim() || !campaign.body_content?.trim()) return json({ error: "Campaign subject and message are required." }, 400, origin);

    const claimed = await rest(`marketing_campaigns?id=eq.${campaignId}&status=in.(draft,failed)`, { method: "PATCH", body: JSON.stringify({ status: "sending" }) });
    if (!claimed?.length) return json({ error: "This campaign is already being sent or has already been sent." }, 409, origin);
    const consentRows = await rest("marketing_consents?select=customer_id&channel=eq.email&is_subscribed=eq.true&limit=10000");
    const ids = [...new Set((consentRows || []).map((row: { customer_id: string }) => row.customer_id).filter(Boolean))];
    if (!ids.length) {
      await rest(`marketing_campaigns?id=eq.${campaignId}`, { method: "PATCH", body: JSON.stringify({ status: "draft" }) });
      return json({ error: "There are no customers with active email consent. No messages were sent.", sent: 0 }, 409, origin);
    }

    const recipients: { id: string; email: string; display_name: string | null }[] = [];
    for (let offset = 0; offset < ids.length; offset += 100) {
      const chunk = ids.slice(offset, offset + 100);
      const profiles = await rest(`customer_profiles?select=id,email,display_name&id=in.(${chunk.join(",")})`);
      for (const profile of profiles || []) if (profile.email) recipients.push(profile);
    }
    if (!recipients.length) {
      await rest(`marketing_campaigns?id=eq.${campaignId}`, { method: "PATCH", body: JSON.stringify({ status: "draft" }) });
      return json({ error: "No opted-in customer has a deliverable email address.", sent: 0 }, 409, origin);
    }

    const bodyHtml = escapeHtml(campaign.body_content).replace(/\r?\n/g, "<br>");
    const preview = escapeHtml(campaign.preview_text || "");
    const batchesSent: string[] = [];
    const baseUrl = siteUrl.replace(/\/$/, "");
    const unsubscribeEndpoint = `${base}/functions/v1/unsubscribe`;
    for (let offset = 0; offset < recipients.length; offset += 100) {
      const batch = recipients.slice(offset, offset + 100);
      const emails = await Promise.all(batch.map(async (recipient) => {
        const token = await hmacToken(recipient.id, unsubscribeSecret, Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 180);
        const visibleUnsubscribe = `${baseUrl}/unsubscribe?token=${encodeURIComponent(token)}`;
        const oneClickUnsubscribe = `${unsubscribeEndpoint}?token=${encodeURIComponent(token)}`;
        return {
          from, to: [recipient.email], subject: campaign.subject,
          html: `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#20211f;line-height:1.7"><div style="max-width:620px;margin:0 auto;padding:32px 20px"><p style="letter-spacing:.18em;font-size:11px">JAM / JOMI'S AURA & MART</p>${preview ? `<p style="color:#777;font-size:13px">${preview}</p>` : ""}<div style="font-size:15px">${bodyHtml}</div><hr style="border:0;border-top:1px solid #ddd;margin:32px 0"><p style="font-size:11px;color:#777">You received this email because you opted in to JAM updates. <a href="${visibleUnsubscribe}">Unsubscribe</a>.</p></div></body></html>`,
          text: `${campaign.body_content}\n\nUnsubscribe: ${visibleUnsubscribe}`,
          headers: { "List-Unsubscribe": `<${oneClickUnsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        };
      }));
      const idempotency = `jam-campaign/${campaignId}/batch-${Math.floor(offset / 100)}`;
      const sent = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotency },
        body: JSON.stringify(emails),
      });
      const result = await sent.json().catch(() => null);
      if (!sent.ok) throw new Error(result?.message || "Resend rejected a campaign batch.");
      for (const item of result?.data || []) if (item.id) batchesSent.push(item.id);
      const logs = batch.map((recipient, index) => ({
        customer_id: recipient.id, channel: "email", direction: "outbound",
        subject: campaign.subject, summary: `Marketing campaign: ${campaign.name}`,
        provider_reference: result?.data?.[index]?.id || null, created_by: user.id,
      }));
      await rest("communication_logs", { method: "POST", body: JSON.stringify(logs) });
    }

    await rest(`marketing_campaigns?id=eq.${campaignId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent", sent_at: new Date().toISOString(), provider_reference: batchesSent.join(",").slice(0, 1000) }),
    });
    return json({ ok: true, sent: recipients.length, batch_count: Math.ceil(recipients.length / 100) }, 200, origin);
  } catch (error) {
    if (campaignId) await rest(`marketing_campaigns?id=eq.${campaignId}`, { method: "PATCH", body: JSON.stringify({ status: "failed" }) }).catch(() => null);
    return json({ error: error instanceof Error ? error.message : "Campaign could not be sent." }, 502, origin);
  }
});
