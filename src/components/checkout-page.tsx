import { AppLink as Link } from "@/components/app-link";
import { useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { getCart, type CartLine } from "@/lib/shop-state";
import { refreshSession } from "@/lib/auth";
import { createJamId } from "@/lib/ids";

type DeliveryZone = { state: string; fee_kobo: number; eta_min_days: number; eta_max_days: number };

export function CheckoutPage() {
 const [lines,setLines]=useState<CartLine[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [form,setForm]=useState({name:"",phone:"",email:"",address:"",landmark:"",city:"",state:"",note:""});
 const [consent,setConsent]=useState(false);
 const [deliveryZones,setDeliveryZones]=useState<DeliveryZone[]>([]);
 const [zonesLoading,setZonesLoading]=useState(true);
 const [idempotencyKey,setIdempotencyKey]=useState(()=>createJamId());
 const subtotal=useMemo(()=>lines.reduce((sum,line)=>sum+line.priceKobo*line.quantity,0),[lines]);
 const selectedZone=deliveryZones.find(zone=>zone.state.toLowerCase()===form.state.toLowerCase());
 const deliveryFee=selectedZone?.fee_kobo||0;
 useEffect(()=>setLines(getCart()),[]);
 useEffect(()=>{let live=true;const base=import.meta.env.VITE_SUPABASE_URL;const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;if(!base||!key){setZonesLoading(false);return}fetch(base+"/rest/v1/delivery_zones?select=state,fee_kobo,eta_min_days,eta_max_days&is_enabled=eq.true&order=state.asc",{headers:{apikey:key}}).then(async response=>{if(!response.ok)throw new Error("Delivery rates are unavailable.");return response.json()}).then(rows=>{if(live)setDeliveryZones(rows||[])}).catch(()=>{if(live)setDeliveryZones([])}).finally(()=>{if(live)setZonesLoading(false)});return()=>{live=false}},[]);
 const set=(key:keyof typeof form,value:string)=>setForm(old=>({...old,[key]:value}));
 const valid=lines.length>0&&Object.values({...form,landmark:"",note:""}).every(v=>v.trim())&&/^\S+@\S+\.\S+$/.test(form.email)&&/^\+?[0-9\s()-]{7,18}$/.test(form.phone)&&!!selectedZone&&!zonesLoading&&consent;
 async function submit(e:React.FormEvent){e.preventDefault();setError("");setBusy(true);try{
  const base=import.meta.env.VITE_SUPABASE_URL;const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if(!base||!key)throw new Error("Secure checkout is not configured yet.");
  const session=await refreshSession();
  const headers:Record<string,string>={"Content-Type":"application/json",apikey:key};
  if(session?.access_token)headers.Authorization=`Bearer ${session.access_token}`;
  const response=await fetch(base+"/functions/v1/create-checkout",{method:"POST",headers,body:JSON.stringify({idempotency_key:idempotencyKey,customer:{name:form.name,phone:form.phone,email:form.email},shipping_address:{address_line1:form.address,address_line2:form.landmark,city:form.city,state:form.state,country_code:"NG"},delivery_note:form.note,items:lines.map(line=>({product_id:line.productId,quantity:line.quantity})),payment_provider:"paystack"})});
  const data=await response.json();if(!response.ok){if(response.status===400||response.status===502)setIdempotencyKey(createJamId());throw new Error(data.error||"Checkout could not be started.");}
  if(data.authorization_url){window.location.assign(data.authorization_url);return;}throw new Error("Payment provider did not return a checkout link.");
 }catch(err){setError(err instanceof Error?err.message:"Checkout could not be started.");setBusy(false);}}
 if(!lines.length)return <main className="checkout-page"><p className="eyebrow">SECURE CHECKOUT</p><h1>Your bag is empty.</h1><Link href="/shop" className="jam-button jam-button--solid">Explore the collection</Link></main>;
 return <main className="checkout-page"><header className="checkout-heading"><p className="eyebrow">A GOOD CHOICE, BEAUTIFULLY DELIVERED</p><h1>Checkout.</h1><p>Your details help us get your JAM edit to the right place.</p></header>
 <form className="checkout-layout" onSubmit={submit}><section className="checkout-form">
 <div className="checkout-section"><p className="eyebrow">01 / CONTACT</p><h2>Who’s receiving this order?</h2>
 <label>Full name<input required autoComplete="name" value={form.name} onChange={e=>set("name",e.target.value)}/></label>
 <div className="checkout-two"><label>Phone<input required type="tel" autoComplete="tel" value={form.phone} onChange={e=>set("phone",e.target.value)} placeholder="+234…"/></label><label>Email<input required type="email" autoComplete="email" value={form.email} onChange={e=>set("email",e.target.value)}/></label></div></div>
 <div className="checkout-section"><p className="eyebrow">02 / DELIVERY</p><h2>Where should we bring it?</h2>
 <label>Street address<input required autoComplete="address-line1" value={form.address} onChange={e=>set("address",e.target.value)} placeholder="House number, street and area"/></label>
 <label>Landmark or apartment <span>(optional)</span><input value={form.landmark} onChange={e=>set("landmark",e.target.value)}/></label>
 <div className="checkout-two"><label>City<input required autoComplete="address-level2" value={form.city} onChange={e=>set("city",e.target.value)}/></label><label>State<select required autoComplete="address-level1" value={form.state} onChange={e=>set("state",e.target.value)}><option value="">{zonesLoading?"Loading delivery areas…":"Choose your state"}</option>{deliveryZones.map(zone=><option key={zone.state} value={zone.state}>{zone.state==="FCT"?"FCT (Abuja)":zone.state}</option>)}</select></label></div>
 <label>Delivery instructions <span>(optional)</span><textarea rows={3} value={form.note} onChange={e=>set("note",e.target.value)} placeholder="Gate instructions or best time to reach you"/></label>
 <p className="checkout-note">{zonesLoading?"Loading current delivery rates…":selectedZone?`Delivery to ${selectedZone.state}: ${formatPrice(selectedZone.fee_kobo)} · Estimated ${selectedZone.eta_min_days}–${selectedZone.eta_max_days} days.`:deliveryZones.length?"Choose a state with an active JAM delivery rate.":"JAM delivery rates are not configured yet. Please contact the store before placing an order."} Rates are revalidated securely before payment.</p></div>
 <div className="checkout-section"><p className="eyebrow">03 / PAYMENT</p><h2>Secure online payment</h2><div className="payment-choice"><strong>Paystack</strong><span>Card, bank transfer and supported payment methods.</span></div><p className="checkout-note">Payment is completed on the provider’s secure page. JAM does not store card details.</p></div>
 <label className="checkout-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> <span>I confirm my details are correct and agree to be contacted about this order.</span></label>
 {error&&<p className="checkout-error" role="alert">{error}</p>}
 <button className="jam-button jam-button--solid checkout-submit" type="submit" disabled={busy||!valid}>{busy?"Preparing secure checkout…":"Continue to secure payment"}</button>
 <p className="checkout-secure">Secure checkout · Your information is used to fulfil your order.</p></section>
 <aside className="checkout-summary"><p className="eyebrow">YOUR JAM EDIT</p><h2>Order summary</h2>{lines.map(line=><div className="checkout-item" key={line.productId}><span>{line.name} <small>× {line.quantity}</small></span><strong>{formatPrice(line.priceKobo*line.quantity,line.currency)}</strong></div>)}<div className="checkout-total"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div><div className="checkout-total"><span>Delivery</span><strong>{zonesLoading?"Loading…":selectedZone?formatPrice(deliveryFee):"Choose a state"}</strong></div><div className="checkout-total"><span>Total</span><strong>{formatPrice(subtotal+deliveryFee)}</strong></div><p className="checkout-note">The delivery fee is set by JAM and checked again on the server before Paystack opens.</p><Link href="/bag" className="text-action">← Return to bag</Link></aside></form></main>;
}
