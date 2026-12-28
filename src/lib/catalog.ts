export type JamCategory = { id: string; name: string; slug: string; description: string | null; image_url: string | null; sort_order: number };
export type JamProduct = {
  id: string; name: string; slug: string; short_description: string | null; description: string | null;
  price_kobo: number; compare_at_price_kobo: number | null; currency_code: string; stock_quantity: number;
  is_featured: boolean; brand_name: string | null; category_id: string | null; category_name: string | null;
  image_url: string | null; image_alt: string | null;
};

const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

async function rest<T>(path: string): Promise<T> {
  if (!baseUrl || !publishableKey) throw new Error("The JAM catalogue connection is not configured yet.");
  const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
    headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}` },
    cache: typeof window === "undefined" ? "force-cache" : "no-store"
  });
  if (!response.ok) throw new Error("We couldn't load the catalogue. Please try again.");
  return response.json() as Promise<T>;
}

export async function getCatalog(): Promise<{ categories: JamCategory[]; products: JamProduct[] }> {
  const [categories, products] = await Promise.all([
    rest<JamCategory[]>("categories?select=id,name,slug,description,image_url,sort_order&is_active=eq.true&order=sort_order.asc"),
    rest<Array<Omit<JamProduct, "image_url" | "image_alt" | "category_name">>>("products?select=id,name,slug,short_description,description,price_kobo,compare_at_price_kobo,currency_code,stock_quantity,is_featured,brand_name,category_id&is_published=eq.true&archived_at=is.null&order=is_featured.desc,created_at.desc")
  ]);
  const ids = products.map((product) => product.id);
  const images = ids.length
    ? await rest<Array<{ product_id: string; external_url: string | null; alt_text: string | null; is_primary: boolean; sort_order: number }>>(`product_images?select=product_id,external_url,alt_text,is_primary,sort_order&product_id=in.(${ids.join(",")})&order=is_primary.desc,sort_order.asc`)
    : [];
  const categoryById = new Map(categories.map((category) => [category.id, category.name]));
  const imageByProduct = new Map<string, { url: string | null; alt: string | null }>();
  for (const image of images) if (!imageByProduct.has(image.product_id)) imageByProduct.set(image.product_id, { url: image.external_url, alt: image.alt_text });
  return {
    categories,
    products: products.map((product) => ({
      ...product,
      category_name: product.category_id ? categoryById.get(product.category_id) ?? null : null,
      image_url: imageByProduct.get(product.id)?.url ?? null,
      image_alt: imageByProduct.get(product.id)?.alt ?? product.name
    }))
  };
}

export function formatPrice(priceKobo: number, currency = "NGN") {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(priceKobo / 100);
}
