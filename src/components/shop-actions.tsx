"use client";
import { useEffect, useState } from "react";
import { addToCart, getFavourites, toggleFavourite } from "@/lib/shop-state";
import type { JamProduct } from "@/lib/catalog";

export function ProductActions({ product }: { product: JamProduct }) {
  const [quantity, setQuantity] = useState(1);
  const [favourite, setFavourite] = useState(false);
  const [added, setAdded] = useState(false);
  useEffect(() => { setFavourite(getFavourites().includes(product.id)); }, [product.id]);
  const unavailable = product.stock_quantity <= 0;
  return <div className="product-actions">
    <div className="product-action-row">
      <div className="quantity-control" aria-label="Quantity">
        <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
        <span aria-live="polite">{quantity}</span>
        <button type="button" aria-label="Increase quantity" disabled={quantity >= product.stock_quantity} onClick={() => setQuantity((value) => Math.min(product.stock_quantity, value + 1))}>+</button>
      </div>
      <button className="jam-button jam-button--solid add-to-bag" type="button" disabled={unavailable} onClick={() => { addToCart(product, quantity); setAdded(true); window.setTimeout(() => setAdded(false), 1800); }}>{unavailable ? "Currently unavailable" : added ? "Added to bag ✓" : "Add to bag — " + new Intl.NumberFormat("en-NG",{style:"currency",currency:product.currency_code,maximumFractionDigits:0}).format(product.price_kobo/100)}</button>
    </div>
    <button className={`favourite-action ${favourite ? "is-favourite" : ""}`} type="button" aria-pressed={favourite} onClick={() => setFavourite(toggleFavourite(product.id))}><span aria-hidden="true">{favourite ? "♥" : "♡"}</span> {favourite ? "Saved to favourites" : "Save to favourites"}</button>
  </div>;
}

export function FavouriteButton({ productId }: { productId: string }) {
  const [saved,setSaved]=useState(false);
  useEffect(()=>{setSaved(getFavourites().includes(productId));},[productId]);
  return <button className={`product-favourite ${saved?"is-favourite":""}`} type="button" aria-label={saved?"Remove from favourites":"Save to favourites"} aria-pressed={saved} onClick={(event)=>{event.preventDefault();event.stopPropagation();setSaved(toggleFavourite(productId));}}>{saved?"♥":"♡"}</button>;
}
