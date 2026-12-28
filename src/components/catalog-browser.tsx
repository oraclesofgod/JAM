"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatPrice, type JamCategory, type JamProduct } from "@/lib/catalog";

type Props = { initialCategories?: JamCategory[]; initialProducts?: JamProduct[]; activeCategory?: string; heading?: string; description?: string; searchMode?: boolean };

export function CatalogBrowser({ initialCategories = [], initialProducts = [], activeCategory, heading = "The collection", description = "Discover the pieces that make everyday feel considered.", searchMode = false }: Props) {
  const [categories, setCategories] = useState(initialCategories);
  const [products, setProducts] = useState(initialProducts);
  const [loading, setLoading] = useState(initialProducts.length === 0);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(activeCategory ?? "all");
  const [sort, setSort] = useState("featured");

  useEffect(() => {
    let live = true;
    import("@/lib/catalog").then(({ getCatalog }) => getCatalog())
      .then((data) => { if (live) { setCategories(data.categories); setProducts(data.products); setError(""); } })
      .catch((reason: unknown) => { if (live) setError(reason instanceof Error ? reason.message : "Catalogue unavailable."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const result = products.filter((product) => {
      const categoryMatch = category === "all" || product.category_id === category || categories.find((item) => item.slug === category)?.id === product.category_id;
      const searchMatch = !needle || [product.name, product.brand_name, product.short_description, product.category_name].some((value) => value?.toLowerCase().includes(needle));
      return categoryMatch && searchMatch;
    });
    if (sort === "price-low") result.sort((a, b) => a.price_kobo - b.price_kobo);
    if (sort === "price-high") result.sort((a, b) => b.price_kobo - a.price_kobo);
    if (sort === "name") result.sort((a, b) => a.name.localeCompare(b.name));
    return result;
  }, [products, categories, category, query, sort]);

  return (
    <main id="main-content" className="catalog-page">
      <section className="catalog-intro">
        <p className="eyebrow">THE JAM EDIT</p>
        <h1>{searchMode ? "Find your something." : heading}</h1>
        <p>{description}</p>
      </section>
      <section className="catalog-controls" aria-label="Catalogue filters">
        <label className="catalog-search">
          <span className="sr-only">Search products</span>
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search fragrances, bags, beauty…" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
        </label>
        <label className="catalog-sort"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured</option><option value="name">Name</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
      </section>
      <div className="catalog-layout">
        <aside className="catalog-sidebar" aria-label="Shop by category">
          <p className="eyebrow">CATEGORIES</p>
          <button className={category === "all" ? "active" : ""} onClick={() => setCategory("all")} type="button">Everything <span>{products.length}</span></button>
          {categories.map((item) => <button key={item.id} className={category === item.id || category === item.slug ? "active" : ""} onClick={() => setCategory(item.id)} type="button">{item.name}<span>{products.filter((product) => product.category_id === item.id).length}</span></button>)}
        </aside>
        <div className="catalog-results">
          <div className="catalog-result-heading"><span>{loading ? "Loading the edit…" : `${filtered.length} ${filtered.length === 1 ? "piece" : "pieces"}`}</span><span>CURATED BY JAM</span></div>
          {error && <div className="catalog-message" role="status"><strong>Catalogue connection needed</strong><p>{error}</p><span>Connect the public Supabase URL and publishable key in the deployment environment to load live products.</span></div>}
          {!loading && !error && filtered.length === 0 && <div className="catalog-empty"><h2>Nothing here just yet.</h2><p>Try another search or explore a different category.</p><button type="button" className="text-action" onClick={() => { setQuery(""); setCategory("all"); }}>Clear filters ↗</button></div>}
          <div className="product-grid">
            {filtered.map((product) => <article className="product-card" key={product.id}>
              <div className="product-image" role={product.image_url ? "img" : undefined} aria-label={product.image_alt ?? product.name} style={product.image_url ? { backgroundImage: `url("${product.image_url}")` } : undefined}>
                {!product.image_url && <span className="product-image-fallback">JAM</span>}
                {product.is_featured && <span className="product-tag">THE JAM EDIT</span>}
                {product.stock_quantity <= 0 && <span className="stock-tag">Currently unavailable</span>}
              </div>
              <div className="product-info"><div><p className="product-category">{product.category_name ?? "JAM SELECTION"}</p><h2>{product.name}</h2><p className="product-description">{product.short_description}</p></div><strong>{formatPrice(product.price_kobo, product.currency_code)}</strong></div>
            </article>)}
          </div>
        </div>
      </div>
    </main>
  );
}
