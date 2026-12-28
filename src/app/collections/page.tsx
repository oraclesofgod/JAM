import { CollectionsDirectory } from "@/components/collections-directory";

export default function CollectionsPage() {
  return <main id="main-content" className="collections-page">
    <section className="catalog-intro"><p className="eyebrow">DISCOVER JAM</p><h1>Made for your<br/><em>everyday.</em></h1><p>Explore the edits that bring the finishing touch to your world.</p></section>
    <CollectionsDirectory />
  </main>;
}
