import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AppLink as Link } from "@/components/app-link";
import { clearCart } from "@/lib/shop-state";

type PaymentState = "checking" | "paid" | "pending" | "failed" | "error";

export function PaymentReturnPage() {
  const [params] = useSearchParams();
  const reference = params.get("reference") || params.get("trxref") || "";
  const [state, setState] = useState<PaymentState>("checking");
  const [orderNumber, setOrderNumber] = useState("");
  const [message, setMessage] = useState("");

  const verify = useCallback(async () => {
    if (!reference) {
      setState("error");
      setMessage("We couldn't find a payment reference. If you completed payment, contact JAM with your receipt.");
      return;
    }
    const base = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!base || !key) {
      setState("error");
      setMessage("Payment verification is temporarily unavailable. Your payment has not been assumed successful.");
      return;
    }
    setState("checking");
    setMessage("");
    try {
      const response = await fetch(`${base}/functions/v1/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key },
        body: JSON.stringify({ reference }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We couldn't verify this payment.");
      if (result.status === "paid") {
        clearCart();
        setOrderNumber(result.order_number || "");
        setState("paid");
      } else if (result.status === "pending") {
        setState("pending");
        setMessage("Paystack is still confirming this transaction. You can check again shortly.");
      } else {
        setState("failed");
        setMessage("The payment was not completed. Your items remain in your bag unless the checkout has expired.");
      }
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Payment verification failed.");
    }
  }, [reference]);

  useEffect(() => { void verify(); }, [verify]);

  return (
    <main className="checkout-page payment-return-page">
      <header className="checkout-heading">
        <p className="eyebrow">JAM / PAYMENT STATUS</p>
        {state === "checking" && <><h1>Confirming your payment.</h1><p>We’re checking the transaction directly with Paystack. Please keep this page open.</p></>}
        {state === "paid" && <><h1>Payment received.</h1><p>Your JAM order is confirmed. Thank you for shopping with us.</p></>}
        {state === "pending" && <><h1>Payment is processing.</h1><p>{message}</p></>}
        {state === "failed" && <><h1>Payment not completed.</h1><p>{message}</p></>}
        {state === "error" && <><h1>We need to verify this.</h1><p role="alert">{message}</p></>}
      </header>
      {state === "paid" && orderNumber && <section className="checkout-summary"><p className="eyebrow">ORDER REFERENCE</p><h2>{orderNumber}</h2><p className="checkout-note">Keep this reference for your records.</p></section>}
      {state === "checking" && <p className="checkout-note" role="status">Verifying transaction…</p>}
      {state === "pending" && <button className="jam-button jam-button--solid" type="button" onClick={() => void verify()}>Check payment again</button>}
      {(state === "failed" || state === "error") && <button className="jam-button jam-button--outline" type="button" onClick={() => void verify()}>Try verification again</button>}
      <div className="payment-return-actions">
        <Link className="jam-button jam-button--solid" href={state === "paid" ? "/shop" : "/bag"}>{state === "paid" ? "Continue exploring JAM" : "Return to your bag"}</Link>
      </div>
    </main>
  );
}
