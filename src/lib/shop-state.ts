import type { JamProduct } from "@/lib/catalog";

export type CartLine = { productId: string; slug: string; name: string; priceKobo: number; currency: string; imageUrl: string | null; quantity: number; stockQuantity: number };
const CART_KEY = "jam-cart-v1";
const FAVOURITES_KEY = "jam-favourites-v1";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { const value = window.localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; }
  catch { return fallback; }
}
function emit(name: string) { window.dispatchEvent(new Event(name)); }

export function getCart(): CartLine[] { return read<CartLine[]>(CART_KEY, []); }
export function saveCart(lines: CartLine[]) { window.localStorage.setItem(CART_KEY, JSON.stringify(lines)); emit("jam-cart-updated"); }
export function clearCart() { saveCart([]); }
export function addToCart(product: JamProduct, quantity = 1) {
  const lines = getCart(); const found = lines.find((line) => line.productId === product.id);
  if (found) found.quantity = Math.min(found.quantity + quantity, product.stock_quantity);
  else lines.push({ productId: product.id, slug: product.slug, name: product.name, priceKobo: product.price_kobo, currency: product.currency_code, imageUrl: product.image_url, quantity, stockQuantity: product.stock_quantity });
  saveCart(lines);
}
export function updateCartQuantity(productId: string, quantity: number) {
  saveCart(getCart().map((line) => line.productId === productId ? { ...line, quantity: Math.min(quantity, line.stockQuantity) } : line).filter((line) => line.quantity > 0));
}
export function removeFromCart(productId: string) { saveCart(getCart().filter((line) => line.productId !== productId)); }
export function getFavourites(): string[] { return read<string[]>(FAVOURITES_KEY, []); }
export function toggleFavourite(productId: string): boolean {
  const current = getFavourites(); const exists = current.includes(productId);
  window.localStorage.setItem(FAVOURITES_KEY, JSON.stringify(exists ? current.filter((id) => id !== productId) : [...current, productId]));
  emit("jam-favourites-updated"); return !exists;
}
export function cartCount() { return getCart().reduce((sum, line) => sum + line.quantity, 0); }
export function cartTotal() { return getCart().reduce((sum, line) => sum + line.priceKobo * line.quantity, 0); }
