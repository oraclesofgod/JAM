import { useState } from "react";
import { AppLink as Link } from "@/components/app-link";
import { formatPrice,type JamProduct } from "@/lib/catalog";
import { ProductActions } from "@/components/shop-actions";

export function ProductDetail({product,images}:{product:JamProduct;images:{url:string;alt:string}[]}) {
 const [active,setActive]=useState(0);
 const [zoom,setZoom]=useState(false);
 const gallery=images.length?images:[{url:"",alt:product.name}];
 return <main id="main-content" className="product-detail-page">
  <div className="product-breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link><span>/</span><span>{product.name}</span></div>
  <section className="product-detail">
   <div className="product-gallery">
    <div className="product-main-image" onClick={()=>gallery[active].url&&setZoom(true)} role={gallery[active].url?"button":undefined} tabIndex={gallery[active].url?0:undefined} onKeyDown={(e)=>{if(e.key==="Enter"||e.key===" ")setZoom(true);}} style={gallery[active].url?{backgroundImage:`url("${gallery[active].url}")`}:undefined} aria-label={gallery[active].alt}>
      {!gallery[active].url&&<span className="product-image-fallback">JAM</span>}
      {product.is_featured&&<span className="product-tag">THE JAM EDIT</span>}
    </div>
    {gallery.length>1&&<div className="product-thumbnails">{gallery.map((image,index)=><button key={image.url+index} type="button" aria-label={`View product image ${index+1}`} aria-pressed={active===index} className={active===index?"active":""} onClick={()=>setActive(index)} style={image.url?{backgroundImage:`url("${image.url}")`}:undefined}/>)}</div>}
   </div>
   <div className="product-detail-copy">
    <p className="eyebrow">{product.brand_name||product.category_name||"JAM SELECTION"}</p>
    <h1>{product.name}</h1>
    {product.short_description&&<p className="product-lede">{product.short_description}</p>}
    <div className="product-detail-price"><strong>{formatPrice(product.price_kobo,product.currency_code)}</strong>{product.compare_at_price_kobo&&product.compare_at_price_kobo>product.price_kobo&&<del>{formatPrice(product.compare_at_price_kobo,product.currency_code)}</del>}</div>
    <p className={`product-availability ${product.stock_quantity>0?"in-stock":"out-stock"}`}>{product.stock_quantity>0?product.stock_quantity<=5?"Only a few left":"Available":"Currently unavailable"}</p>
    <ProductActions product={product}/>
    <div className="product-description-block"><p className="eyebrow">THE DETAILS</p><p>{product.description||product.short_description||"A considered selection from JAM."}</p></div>
    <div className="product-policies"><div><strong>Considered delivery</strong><span>Delivery options are confirmed at checkout.</span></div><div><strong>Need a hand?</strong><span>Contact the JAM team for product assistance.</span></div></div>
   </div>
  </section>
  {zoom&&<div className="image-lightbox" role="dialog" aria-modal="true" aria-label="Product image enlarged" onClick={()=>setZoom(false)}><button type="button" aria-label="Close enlarged image" onClick={()=>setZoom(false)}>×</button><div style={{backgroundImage:`url("${gallery[active].url}")`}}/></div>}
 </main>;
}
