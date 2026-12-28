import Link from "next/link";
import { getCatalog } from "@/lib/catalog";

export const dynamic = "force-static";

export default async function CollectionsPage() {
  let categories = [];
  try { categories = (await getCatalog()).categories; } catch { /* Categories appear once the public catalogue connection is configured. */ }
  return <main id="main-content" className="collections-page">
    <section className="catalog-intro"><p className="eyebrow">DISCOVER JAM</p><h1>Made for your<br/><em>everyday.</em></h1><p>Explore the edits that bring the finishing touch to your world.</p></section>
    <section className="collection-directory">
      {categories.map((category, index) => <Link className={`directory-card directory-card--${index % 4}`} href={`/collections/${category.slug}`} key={category.id}>
        <span className="directory-index">0{index + 1}</span><span className="directory-copy"><strong>{category.name}</strong><small>{category.description}</small></span><span className="directory-arrow">↗</span>
      </Link>)}
      {categories.length === 0 && <p className="catalog-message">Connect the public catalogue credentials to load JAM's live collections.</p>}
    </section>
  </main>;
}
