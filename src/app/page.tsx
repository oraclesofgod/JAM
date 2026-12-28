import { AppLink as Link } from "@/components/app-link";

const collections = [
  { number: "01", name: "Fragrance", detail: "Scents that stay with you", tone: "fragrance" },
  { number: "02", name: "Watches & jewellery", detail: "The finishing details", tone: "jewellery" },
  { number: "03", name: "Bags & accessories", detail: "Everyday, elevated", tone: "accessories" }
];

export default function HomePage() {
  return (
    <main id="main-content">

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">JOMI’S AURA & MART · EST. WITH INTENTION</p>
          <h1 id="hero-title">A little more<br /><em>you.</em></h1>
          <p className="hero-description">Personal style is in the details. Find the fragrance, finishing touch and everyday luxury that feels unmistakably yours.</p>
          <Link className="primary-link" href="/shop">Explore the collection <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="hero-art" aria-label="Editorial still life composition">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-plinth" />
          <div className="art-bottle"><span>JAM</span><i>EAU DE PARFUM</i></div>
          <div className="art-caption">THE ART OF<br />EVERYDAY LUXURY</div>
          <div className="art-index">01 / 03</div>
        </div>
        <div className="hero-foot"><span>CURATED FOR YOUR EVERY DAY</span><span>SCROLL TO DISCOVER ↓</span></div>
      </section>

      <section className="collections section-wrap" id="collections">
        <div className="section-heading">
          <div><p className="eyebrow">THE JAM EDIT</p><h2>Find your <em>feeling.</em></h2></div>
          <p>Thoughtfully selected. Made to be lived in.</p>
        </div>
        <div className="collection-grid">
          {collections.map((item) => (
            <Link className={`collection-card ${item.tone}`} href={item.tone === "fragrance" ? "/collections/perfumes" : item.tone === "jewellery" ? "/collections/watches" : "/collections/bags"} key={item.number}>
              <span className="collection-number">{item.number}</span>
              <span className="collection-visual" aria-hidden="true"><i /></span>
              <span className="collection-meta"><span><strong>{item.name}</strong><small>{item.detail}</small></span><b aria-hidden="true">↗</b></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="story" id="story">
        <p className="eyebrow">MORE THAN A MART</p>
        <h2>Good taste is<br /><em>personal.</em></h2>
        <p>JAM brings together the pieces that make an ordinary day feel considered — selected with curiosity, chosen with care.</p>
      </section>

      <section className="newsletter section-wrap" id="newsletter">
        <div><p className="eyebrow">THE GOOD THINGS FIRST</p><h2>A note from JAM.</h2><p>New arrivals, thoughtful finds and little moments of inspiration.</p></div>
        <Link className="primary-link" href="/account">Join JAM updates <span aria-hidden="true">↗</span></Link>
      </section>

    </main>
  );
}
