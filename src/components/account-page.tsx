"use client";
import { useEffect, useState } from "react";
import { api, getSession, refreshSession, signIn, signOut, signUp, type JamSession } from "@/lib/auth";
import { createJamId } from "@/lib/ids";

type Profile = { id: string; display_name: string | null; email: string | null; phone: string | null; avatar_path: string | null };
type Address = {
  id: string; label: string; recipient_name: string; phone: string; address_line1: string;
  address_line2: string | null; city: string; state: string; country_code: string; is_default: boolean;
};
type Order = {
  id: string; order_number: string; status: string; payment_status: string;
  total_kobo: number; currency_code: string; placed_at: string; tracking_number: string | null; tracking_carrier: string | null; tracking_url: string | null; estimated_delivery_at: string | null; requires_manual_review: boolean;
};
const blankAddress = () => ({
  label: "Home", recipient_name: "", phone: "", address_line1: "", address_line2: "",
  city: "", state: "", country_code: "NG", is_default: false,
});
function avatarUrl(path: string | null) {
  const base = import.meta.env.VITE_SUPABASE_URL;
  if (!base || !path) return "";
  return `${base}/storage/v1/object/public/jam-customer-media/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function AccountPage() {
  const [session, setSession] = useState<JamSession | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [emailSubscribed, setEmailSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [address, setAddress] = useState(blankAddress);

  async function load() {
    const current = getSession();
    setSession(current);
    if (!current) { setLoading(false); return; }
    setLoading(true);
    try {
      const [p, a, o, consent] = await Promise.all([
        api("customer_profiles?select=id,display_name,email,phone,avatar_path&id=eq." + current.user.id),
        api("customer_addresses?select=*&order=is_default.desc,created_at.desc"),
        api("orders?select=id,order_number,status,payment_status,total_kobo,currency_code,placed_at,tracking_number,tracking_carrier,tracking_url,estimated_delivery_at,requires_manual_review&order=placed_at.desc"),
        api("marketing_consents?select=is_subscribed&customer_id=eq." + current.user.id + "&channel=eq.email"),
      ]);
      setProfile(p?.[0] || null);
      setAddresses(a || []);
      setOrders(o || []);
      setEmailSubscribed(consent?.[0]?.is_subscribed === true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load your account.");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    void load();
    const onAuth = () => { setSession(getSession()); };
    window.addEventListener("jam-auth-updated", onAuth);
    return () => window.removeEventListener("jam-auth-updated", onAuth);
  }, []);

  async function submitAuth(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signup") {
        const result = await signUp(email, password, name);
        if (!result.access_token) {
          setNotice("Check your email to confirm your account, then sign in.");
          setMode("signin");
        } else setNotice("Your JAM account is ready.");
      } else {
        await signIn(email, password);
        setNotice("Welcome back.");
      }
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to continue.");
    } finally { setBusy(false); }
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api("customer_profiles?id=eq." + session.user.id, {
        method: "PATCH",
        body: JSON.stringify({ display_name: profile?.display_name || "", phone: profile?.phone || "" }),
      });
      setNotice("Profile updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Profile update failed.");
    } finally { setBusy(false); }
  }

  async function updateEmailConsent(enabled: boolean) {
    if (!session) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const existing = await api("marketing_consents?select=id,consented_at&customer_id=eq." + session.user.id + "&channel=eq.email");
      const now = new Date().toISOString();
      const values = {
        is_subscribed: enabled,
        consent_source: "account_settings",
        consented_at: enabled ? now : existing?.[0]?.consented_at || null,
        withdrawn_at: enabled ? null : now,
      };
      if (existing?.length) {
        await api("marketing_consents?customer_id=eq." + session.user.id + "&channel=eq.email", {
          method: "PATCH", body: JSON.stringify(values),
        });
      } else {
        await api("marketing_consents", {
          method: "POST", body: JSON.stringify({ ...values, customer_id: session.user.id, channel: "email" }),
        });
      }
      setEmailSubscribed(enabled);
      setNotice(enabled ? "You’re subscribed to JAM email updates." : "You’ve unsubscribed from JAM marketing emails.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your email preference could not be updated.");
    } finally { setBusy(false); }
  }

  async function uploadAvatar(file: File) {
    if (!session) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024) {
      setError("Choose a JPG, PNG or WebP image under 4 MB."); return;
    }
    const current = await refreshSession();
    const base = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!current || !base || !key) { setError("Please sign in again before changing your photo."); return; }
    setAvatarBusy(true); setError(""); setNotice("");
    const oldPath = profile?.avatar_path;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `${current.user.id}/${createJamId()}-${safeName}`;
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    try {
      const uploaded = await fetch(`${base}/storage/v1/object/jam-customer-media/${encodedPath}`, {
        method: "POST",
        headers: { apikey: key, Authorization: `Bearer ${current.access_token}`, "Content-Type": file.type, "x-upsert": "false" },
        body: file,
      });
      const uploadResult = await uploaded.json().catch(() => null);
      if (!uploaded.ok) throw new Error(uploadResult?.message || "Your photo could not be uploaded.");
      await api("customer_profiles?id=eq." + current.user.id, {
        method: "PATCH", body: JSON.stringify({ avatar_path: path }),
      });
      setProfile((previous) => previous ? { ...previous, avatar_path: path } : previous);
      setNotice("Profile photo updated.");
      if (oldPath) {
        const oldEncoded = oldPath.split("/").map(encodeURIComponent).join("/");
        void fetch(`${base}/storage/v1/object/jam-customer-media/${oldEncoded}`, {
          method: "DELETE", headers: { apikey: key, Authorization: `Bearer ${current.access_token}` },
        }).catch(() => undefined);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your photo could not be uploaded.");
    } finally { setAvatarBusy(false); }
  }

  async function saveAddress(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (address.is_default) {
        await api("customer_addresses?customer_id=eq." + session.user.id, {
          method: "PATCH", body: JSON.stringify({ is_default: false }),
        });
      }
      if (editingAddressId) {
        await api("customer_addresses?id=eq." + editingAddressId, {
          method: "PATCH", body: JSON.stringify(address),
        });
      } else {
        await api("customer_addresses", {
          method: "POST", body: JSON.stringify({ ...address, customer_id: session.user.id }),
        });
      }
      setAddress(blankAddress());
      setEditingAddressId(null);
      await load();
      setNotice("Delivery address saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Address could not be saved.");
    } finally { setBusy(false); }
  }

  async function removeAddress(id: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      await api("customer_addresses?id=eq." + id, { method: "DELETE" });
      if (editingAddressId === id) { setEditingAddressId(null); setAddress(blankAddress()); }
      await load();
      setNotice("Delivery address removed.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Address could not be removed.");
    } finally { setBusy(false); }
  }

  if (loading) return <main className="account-page"><p className="eyebrow">JAM ACCOUNT</p><h1>Your space.</h1><p>Loading your account…</p></main>;

  if (!session) return (
    <main className="account-page">
      <header className="account-heading"><p className="eyebrow">THE JAM EXPERIENCE</p><h1>Your space.</h1><p>Sign in to manage your details, delivery addresses and orders.</p></header>
      <form className="account-auth" onSubmit={submitAuth}>
        <div className="account-tabs">
          <button type="button" className={mode === "signin" ? "active" : ""} onClick={() => setMode("signin")}>Sign in</button>
          <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Create account</button>
        </div>
        {mode === "signup" && <label>Your name<input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></label>}
        <label>Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Password<input required type="password" minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {error && <p className="checkout-error" role="alert">{error}</p>}
        {notice && <p className="account-notice">{notice}</p>}
        <button className="jam-button jam-button--solid" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create my account"}</button>
        <p className="checkout-note">Your account is protected by JAM’s secure authentication provider.</p>
      </form>
    </main>
  );

  return (
    <main className="account-page">
      <header className="account-heading">
        <p className="eyebrow">WELCOME TO JAM</p><h1>Your space.</h1><p>{session.user.email}</p>
        <button className="account-signout" onClick={() => { signOut(); setProfile(null); setAddresses([]); setOrders([]); setSession(null); }}>Sign out</button>
      </header>
      {error && <p className="checkout-error" role="alert">{error}</p>}
      {notice && <p className="account-notice">{notice}</p>}
      <div className="account-grid">
        <section className="account-panel">
          <p className="eyebrow">01 / PROFILE</p><h2>Personal details</h2>
          <div className="account-avatar-row">
            {profile?.avatar_path
              ? <img className="account-avatar" src={avatarUrl(profile.avatar_path)} alt="Your JAM profile" />
              : <div className="account-avatar account-avatar--empty" aria-hidden="true">{(profile?.display_name || session.user.email || "J").slice(0, 1).toUpperCase()}</div>}
            <label className="jam-button jam-button--outline">{avatarBusy ? "Uploading…" : "Change photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={avatarBusy} onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadAvatar(file);
                event.currentTarget.value = "";
              }} />
            </label>
          </div>
          <form onSubmit={saveProfile}>
            <label>Display name<input value={profile?.display_name || ""} onChange={(event) => setProfile((p) => p ? { ...p, display_name: event.target.value } : { id: session.user.id, display_name: event.target.value, email: session.user.email || null, phone: null, avatar_path: null })} /></label>
            <label>Phone number<input type="tel" value={profile?.phone || ""} onChange={(event) => setProfile((p) => p ? { ...p, phone: event.target.value } : { id: session.user.id, display_name: null, email: session.user.email || null, phone: event.target.value, avatar_path: null })} /></label>
            <button className="jam-button jam-button--outline" disabled={busy}>Save details</button>
          </form>
          <label className="checkout-consent account-marketing-consent"><input type="checkbox" checked={emailSubscribed} disabled={busy} onChange={(event) => void updateEmailConsent(event.target.checked)} /> Receive occasional JAM offers and product updates by email. You can unsubscribe at any time.</label>
        </section>

        <section className="account-panel">
          <p className="eyebrow">02 / DELIVERY</p><h2>Saved addresses</h2>
          {addresses.map((item) => (
            <article className="saved-address" key={item.id}>
              <strong>{item.label}{item.is_default ? " · Default" : ""}</strong>
              <span>{item.recipient_name} · {item.phone}</span>
              <span>{item.address_line1}{item.address_line2 ? ", " + item.address_line2 : ""}, {item.city}, {item.state}</span>
              <div className="saved-address-actions">
                <button type="button" onClick={() => {
                  setEditingAddressId(item.id);
                  setAddress({ label: item.label, recipient_name: item.recipient_name, phone: item.phone, address_line1: item.address_line1, address_line2: item.address_line2 || "", city: item.city, state: item.state, country_code: item.country_code, is_default: item.is_default });
                }}>Edit</button>
                <button type="button" disabled={busy} onClick={() => void removeAddress(item.id)}>Remove</button>
              </div>
            </article>
          ))}
          {!addresses.length && <p className="checkout-note">Your saved delivery addresses will appear here.</p>}
          <form className="address-form" onSubmit={saveAddress}>
            <h3>{editingAddressId ? "Edit delivery address" : "Add a delivery address"}</h3>
            <label>Address label<input value={address.label} onChange={(event) => setAddress((a) => ({ ...a, label: event.target.value }))} /></label>
            <label>Recipient name<input required value={address.recipient_name} onChange={(event) => setAddress((a) => ({ ...a, recipient_name: event.target.value }))} /></label>
            <label>Phone<input required value={address.phone} onChange={(event) => setAddress((a) => ({ ...a, phone: event.target.value }))} /></label>
            <label>Street address<input required value={address.address_line1} onChange={(event) => setAddress((a) => ({ ...a, address_line1: event.target.value }))} /></label>
            <label>Landmark / apartment<input value={address.address_line2 || ""} onChange={(event) => setAddress((a) => ({ ...a, address_line2: event.target.value }))} /></label>
            <div className="checkout-two">
              <label>City<input required value={address.city} onChange={(event) => setAddress((a) => ({ ...a, city: event.target.value }))} /></label>
              <label>State<input required value={address.state} onChange={(event) => setAddress((a) => ({ ...a, state: event.target.value }))} /></label>
            </div>
            <label className="checkout-consent"><input type="checkbox" checked={address.is_default} onChange={(event) => setAddress((a) => ({ ...a, is_default: event.target.checked }))} /> Make default address</label>
            <div className="checkout-two">
              <button className="jam-button jam-button--outline" disabled={busy}>{busy ? "Saving…" : editingAddressId ? "Update address" : "Save address"}</button>
              {editingAddressId && <button className="jam-button jam-button--outline" type="button" onClick={() => { setEditingAddressId(null); setAddress(blankAddress()); }}>Cancel edit</button>}
            </div>
          </form>
        </section>

        <section id="orders" className="account-panel account-orders">
          <p className="eyebrow">03 / YOUR ORDERS</p><h2>Order history</h2>
          {orders.length ? orders.map((order) => (
            <article className="account-order" key={order.id}>
              <div><strong>{order.order_number}</strong><span>{new Date(order.placed_at).toLocaleDateString()}</span></div>
              <div><strong>{order.status.replaceAll("_", " ")}</strong><span>{order.payment_status.replaceAll("_", " ")}</span>{order.tracking_number&&<span>{order.tracking_carrier||"Tracking"} · {order.tracking_number}</span>}{order.estimated_delivery_at&&<span>Estimated {new Date(order.estimated_delivery_at).toLocaleDateString()}</span>}{order.requires_manual_review&&<span className="account-review-note">JAM is confirming fulfilment availability for this paid order.</span>}{order.tracking_url&&<a href={order.tracking_url} target="_blank" rel="noreferrer">Track delivery ↗</a>}</div>
              <strong>{new Intl.NumberFormat("en-NG", { style: "currency", currency: order.currency_code || "NGN", maximumFractionDigits: 0 }).format(order.total_kobo / 100)}</strong>
            </article>
          )) : <p className="checkout-note">Your orders will appear here after your first purchase.</p>}
        </section>
      </div>
    </main>
  );
}
