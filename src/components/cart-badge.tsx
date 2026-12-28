import { AppLink as Link } from "@/components/app-link";
import { useEffect,useState } from "react";
import { cartCount } from "@/lib/shop-state";
export function CartBadge(){const [count,setCount]=useState(0);useEffect(()=>{const sync=()=>setCount(cartCount());sync();window.addEventListener("jam-cart-updated",sync);return()=>window.removeEventListener("jam-cart-updated",sync);},[]);return <Link className="bag-link" href="/bag" aria-label={`Shopping bag, ${count} items`}><svg className="bag-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg><span className="bag-count">{count}</span></Link>}
