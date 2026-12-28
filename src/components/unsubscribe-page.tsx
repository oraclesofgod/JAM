"use client";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";

export function UnsubscribePage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<"ready" | "busy" | "done" | "error">("ready");
  const [message, setMessage] = useState("");

  async function confirmUnsubscribe() {
    if (!token) { setState("error"); setMessage("This unsubscribe link is incomplete."); return; }
    const base = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!base || !key) { setState("error"); setMessage("The unsubscribe service is temporarily unavailable."); return; }
    setState("busy"); setMessage("");
    try {
      const response = await fetch(`${base}/functions/v1/unsubscribe?token=${encodeURIComponent(token)}`, {
        method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: "{}",
      });
      if (!response.ok) throw new Error(await response.text() || "Your email preference could not be updated.");
      setState("done");
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Unsubscribe failed.");
    }
  }

  return (
    <main className="account-page unsubscribe-page">
      <header className="account-heading">
        <p className="eyebrow">JAM / EMAIL PREFERENCES</p>
        <h1>{state === "done" ? "You’re unsubscribed." : "Manage your emails."}</h1>
        <p>{state === "done" ? "You will no longer receive JAM marketing emails. Order and service messages may still be sent when necessary." : "You can stop receiving JAM promotional emails at any time."}</p>
      </header>
      {state === "ready" && <button className="jam-button jam-button--solid" onClick={() => void confirmUnsubscribe()}>Confirm unsubscribe</button>}
      {state === "busy" && <p role="status">Updating your email preference…</p>}
      {state === "done" && <p className="account-notice">Your marketing email preference has been updated.</p>}
      {state === "error" && <p className="checkout-error" role="alert">{message}</p>}
      {state === "error" && <button className="jam-button jam-button--outline" onClick={() => void confirmUnsubscribe()}>Try again</button>}
    </main>
  );
}
