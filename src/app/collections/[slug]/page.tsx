import { notFound } from "next/navigation";
import { CatalogBrowser } from "@/components/catalog-browser";
import { getCatalog } from "@/lib/catalog";

export const dynamic = "force-static";

export async function generateStaticParams() {
  try { return (await getCatalog()).categories.map((category) => ({ slug: category.slug })); }
  catch { return ["perfumes", "body-mists", "watches", "bags", "beauty", "gifting"].map((slug) => ({ slug })); }
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let categoryName = slug.replaceAll("-", " ");
  try {
    const data = await getCatalog();
    const category = data.categories.find((item) => item.slug === slug);
    if (!category) notFound();
    categoryName = category.name;
  } catch { /* Static collection route remains available until credentials are configured. */ }
  return <CatalogBrowser activeCategory={slug} heading={categoryName} description={`Explore the JAM edit of ${categoryName.toLowerCase()}, selected with care.`} />;
}
