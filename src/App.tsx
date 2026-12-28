import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { AccountPage } from "@/components/account-page";
import { CartPage } from "@/components/cart-page";
import { CatalogBrowser } from "@/components/catalog-browser";
import { CheckoutPage } from "@/components/checkout-page";
import { CollectionsDirectory } from "@/components/collections-directory";
import { ControlRoom } from "@/components/control-room";
import { FavouritesPage } from "@/components/favourites-page";
import { ProductDetail } from "@/components/product-detail";
import { PaymentReturnPage } from "@/components/payment-return-page";
import { UnsubscribePage } from "@/components/unsubscribe-page";
import { getCatalog, type JamProduct } from "@/lib/catalog";
import HomePage from "@/app/page";

const collectionNames: Record<string, string> = {
  perfumes: "Perfumes",
  "body-mists": "Body mists",
  watches: "Watches",
  bags: "Bags",
  beauty: "Beauty",
  gifting: "Gifting"
};

function CollectionRoute() {
  const { slug = "" } = useParams();
  const categoryName = collectionNames[slug] ?? slug.replaceAll("-", " ");
  return <CatalogBrowser activeCategory={slug} heading={categoryName} description={`Explore the JAM edit of ${categoryName.toLowerCase()}, selected with care.`} />;
}

function ProductRoute() {
  const { slug = "" } = useParams();
  const [product, setProduct] = useState<JamProduct | null>(null);
  const [images, setImages] = useState<{ url: string; alt: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    getCatalog().then(async ({ products }) => {
      const match = products.find((item) => item.slug === slug) ?? null;
      if (!active) return;
      setProduct(match);
      if (!match) return;
      const base = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      if (!base || !key) return;
      const response = await fetch(`${base}/rest/v1/product_images?select=external_url,alt_text,is_primary,sort_order&product_id=eq.${match.id}&order=is_primary.desc,sort_order.asc`, {
        headers: { apikey: key }
      });
      if (!response.ok) return;
      const rows = await response.json() as { external_url: string | null; alt_text: string | null }[];
      if (active) setImages(rows.filter((row) => row.external_url).map((row) => ({ url: row.external_url as string, alt: row.alt_text || match.name })));
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "This product could not be loaded.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  if (loading) return <main id="main-content" className="product-detail-page"><p className="eyebrow">THE JAM EDIT</p><h1>Finding your piece…</h1></main>;
  if (error) return <main id="main-content" className="product-detail-page"><p className="catalog-message" role="alert">{error}</p></main>;
  if (!product) return <main id="main-content" className="product-detail-page"><p className="eyebrow">THE JAM EDIT</p><h1>We couldn’t find that piece.</h1><a className="primary-link" href="/shop">Return to the collection ↗</a></main>;
  return <ProductDetail product={product} images={images.length ? images : product.image_url ? [{ url: product.image_url, alt: product.image_alt || product.name }] : []} />;
}

function CollectionsRoute() {
  return <main id="main-content" className="collections-page">
    <section className="catalog-intro"><p className="eyebrow">DISCOVER JAM</p><h1>Made for your<br /><em>everyday.</em></h1><p>Explore the edits that bring the finishing touch to your world.</p></section>
    <CollectionsDirectory />
  </main>;
}

export function App() {
  useEffect(() => { window.dispatchEvent(new Event("jam:app-ready")); }, []);
  return <AppShell>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/shop" element={<CatalogBrowser heading="The JAM collection." description="A considered edit of fragrance, personal style and everyday luxuries." />} />
      <Route path="/collections" element={<CollectionsRoute />} />
      <Route path="/collections/:slug" element={<CollectionRoute />} />
      <Route path="/products/:slug" element={<ProductRoute />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/bag" element={<CartPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/payment/verify" element={<PaymentReturnPage />} />
      <Route path="/unsubscribe" element={<UnsubscribePage />} />
      <Route path="/control-room" element={<ControlRoom />} />
      <Route path="/favourites" element={<FavouritesPage />} />
      <Route path="/search" element={<CatalogBrowser searchMode heading="Find your something." description="Search the JAM edit by name, category or brand." />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </AppShell>;
}