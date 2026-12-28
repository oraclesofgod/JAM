import Link from "next/link";

const collections = [
  { number: "01", name: "Fragrance", detail: "Scents that stay with you", tone: "fragrance" },
  { number: "02", name: "Watches & jewellery", detail: "The finishing details", tone: "jewellery" },
  { number: "03", name: "Bags & accessories", detail: "Everyday, elevated", tone: "accessories" }
];

export default function HomePage() {
  return (
    <main>
      <div className="announcement">A considered edit of things worth keeping.</div>
      <header className="site-header">
        <Link className="wordmark" href="/" aria-label="JAM home">JAM<span>®</span></Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#collections">Discover</a>
          <a href="#story">Our point of view</a>
          <a href="#newsletter">Journal & updates</a>
        </nav>
        <div className="header-actions">
          <a href="#search" aria-label="Search">Search</a>
          <a href="#account" aria-label="Your account">Account</a>
          <a className="bag-link" href="#bag" aria-label="Shopping bag">Bag <span>0</span></a>
        </div>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">JOMI’S AURA & MART · EST. WITH INTENTION</p>
          <h1 id="hero-title">A little more<br /><em>you.</em></h1>
          <p className="hero-description">Personal style is in the details. Find the fragrance, finishing touch and everyday luxury that feels unmistakably yours.</p>
          <a className="primary-link" href="#collections">Explore the collection <span aria-hidden="true">↗</span></a>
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
            <a className={`collection-card ${item.tone}`} href="#shop" key={item.number}>
              <span className="collection-number">{item.number}</span>
              <span className="collection-visual" aria-hidden="true"><i /></span>
              <span className="collection-meta"><span><strong>{item.name}</strong><small>{item.detail}</small></span><b aria-hidden="true">↗</b></span>
            </a>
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
        <a className="primary-link" href="mailto:hello@jomi.example?subject=Keep%20me%20updated">Stay in the loop <span aria-hidden="true">↗</span></a>
      </section>

      <footer className="site-footer"><Link className="wordmark" href="/">JAM<span>®</span></Link><span>Jomi’s Aura & Mart</span><span>© {new Date().getFullYear()} JAM</span></footer>
    </main>
  );
}
