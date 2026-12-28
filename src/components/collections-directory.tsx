
import { useEffect, useState } from "react";
import { AppLink as Link } from "@/components/app-link";
import { getCatalog, type JamCategory } from "@/lib/catalog";

export function CollectionsDirectory() {
  const [categories, setCategories] = useState<JamCategory[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    getCatalog().then((data) => { if (live) setCategories(data.categories); })
      .catch((reason: unknown) => { if (live) setError(reason instanceof Error ? reason.message : "Collections are unavailable."); });
    return () => { live = false; };
  }, []);
  return <section className="collection-directory">
    {categories.map((category, index) => <Link className={`directory-card directory-card--${index % 4}`} href={`/collections/${category.slug}`} key={category.id}>
      <span className="directory-index">0{index + 1}</span><span className="directory-copy"><strong>{category.name}</strong><small>{category.description}</small></span><span className="directory-arrow">↗</span>
    </Link>)}
    {error && <p className="catalog-message">{error} The collection list will appear when the public catalogue connection is configured.</p>}
  </section>;
}
