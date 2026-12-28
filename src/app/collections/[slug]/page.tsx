import { CatalogBrowser } from "@/components/catalog-browser";

export function generateStaticParams() {
  return ["perfumes", "body-mists", "watches", "bags", "beauty", "gifting"].map((slug) => ({ slug }));
}

const collectionNames: Record<string, string> = {
  perfumes: "Perfumes",
  "body-mists": "Body mists",
  watches: "Watches",
  bags: "Bags",
  beauty: "Beauty",
  gifting: "Gifting"
};

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const categoryName = collectionNames[slug] ?? slug.replaceAll("-", " ");
  return <CatalogBrowser activeCategory={slug} heading={categoryName} description={`Explore the JAM edit of ${categoryName.toLowerCase()}, selected with care.`} />;
}
