import { AppLink as Link } from "@/components/app-link";
import { useEffect,useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { getCart,removeFromCart,updateCartQuantity,type CartLine,cartTotal } from "@/lib/shop-state";
export function CartPage(){
 const [lines,setLines]=useState<CartLine[]>([]);
 const sync=()=>setLines(getCart());
 useEffect(()=>{sync();window.addEventListener("jam-cart-updated",sync);return()=>window.removeEventListener("jam-cart-updated",sync);},[]);
 return <main id="main-content" className="cart-page">
  <p className="eyebrow">YOUR JAM EDIT</p><h1>Your bag.</h1>
  {lines.length===0
   ? <div className="cart-empty"><h2>A little space for something lovely.</h2><p>Your bag is waiting for its first find.</p><Link className="jam-button jam-button--solid" href="/shop">Explore the collection</Link></div>
   : <div className="cart-layout">
      <div className="cart-lines">{lines.map(line=><article className="cart-line" key={line.productId}>
       <Link href={`/products/${line.slug}`} className="cart-line-image" aria-label={`View ${line.name}`} style={line.imageUrl?{backgroundImage:`url("${line.imageUrl}")`}:undefined}/>
       <div className="cart-line-copy"><Link href={`/products/${line.slug}`}><strong>{line.name}</strong></Link><span>{formatPrice(line.priceKobo,line.currency)}</span>
        <div className="quantity-control"><button type="button" onClick={()=>updateCartQuantity(line.productId,line.quantity-1)} aria-label="Decrease quantity">−</button><span>{line.quantity}</span><button type="button" disabled={line.quantity>=line.stockQuantity} onClick={()=>updateCartQuantity(line.productId,line.quantity+1)} aria-label="Increase quantity">+</button></div>
       </div><button className="remove-line" type="button" onClick={()=>removeFromCart(line.productId)}>Remove</button>
      </article>)}</div>
      <aside className="cart-summary"><p className="eyebrow">ORDER SUMMARY</p><div><span>Subtotal</span><strong>{formatPrice(cartTotal())}</strong></div><small>Delivery and any applicable fees are confirmed during checkout.</small><Link className="jam-button jam-button--solid" href="/checkout">Continue to checkout</Link></aside>
     </div>}
 </main>;
}