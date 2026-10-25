import { Icon } from './Icon'
import { menuPhoto } from './menuPresentation'
import './AboutPage.css'

export function AboutPage({ onBrowse }: { onBrowse: () => void }) {
  return <div className="about-page content-width" id="about">
    <section className="about-intro" aria-labelledby="about-heading">
      <p className="about-pill"><span /> INDIAN TAKEOUT · MISSISSAUGA</p>
      <h1 id="about-heading">About TMC</h1>
      <p className="about-subtitle">Delicious Indian Takeout</p>
      <span className="about-underline" aria-hidden="true" />
    </section>

    <section className="about-story" aria-labelledby="our-place-heading">
      <div className="about-story-copy">
        <p className="eyebrow">OUR PLACE</p>
        <h2 id="our-place-heading">Delicious Indian Takeout</h2>
        <p>Welcome to TMC in Mississauga. Our menu brings together Indian street food favourites, hearty burgers, snacks, and regional dishes for pickup from our Matheson Boulevard location.</p>
        <p>Whether you’re in the mood for Vada Pav, Pav Bhaji, a Paneer Royal Burger, or a comforting rice combo, explore the menu and find something for your next pickup. Add a drink or an extra on the side to make it your own.</p>
        <div className="about-highlights">
          <div><Icon name="bowl" /><span>Street food &amp; regional favourites</span></div>
          <div><Icon name="bag" /><span>Pickup from our Mississauga kitchen</span></div>
          <div><Icon name="book" /><span>Snacks, burgers, combos &amp; more</span></div>
        </div>
      </div>
      <figure className="about-photo">
        <img src={menuPhoto({ id: 'paneer-royal' })} alt="Paneer Royal Burger from the TMC pickup menu" fetchPriority="high" />
        <figcaption><span><i aria-hidden="true" /> FROM THE TMC PICKUP MENU</span><strong>Unit #3</strong></figcaption>
      </figure>
    </section>

    <section className="about-kitchen" aria-labelledby="our-kitchen-heading">
      <p className="eyebrow">● OUR KITCHEN</p>
      <h2 id="our-kitchen-heading">Street Food, Full of Flavour</h2>
      <div className="about-kitchen-copy">
        <p>There’s something for every kind of craving on the TMC menu. Explore snacks such as Dabeli and Samosa Chaat, choose from our paneer and veggie burgers, or discover Chinese favourites including Veg Schezwan Rice and Veg Noodles.</p>
        <p>Our combos bring together dishes such as Pav Bhaji and Tava Pulao, Chole with Kulcha, and TMC Special Paneer with Naan. Browse by category, take a look at the menu, and plan your next visit to our Mississauga pickup counter.</p>
      </div>
      <div className="about-values">
        <article><span className="value-icon"><Icon name="book" /></span><h3>A Menu to Explore</h3><p>Street snacks, burgers, Chinese favourites, and combos in one place.</p></article>
        <article><span className="value-icon"><Icon name="bag" /></span><h3>Made for Pickup</h3><p>Find us at 1725 Matheson Blvd Unit #3 in Mississauga.</p></article>
        <article><span className="value-icon"><Icon name="bowl" /></span><h3>Something on the Side</h3><p>Explore drinks and extras alongside your menu favourites.</p></article>
      </div>
    </section>

    <section className="about-cta" aria-labelledby="about-cta-heading">
      <p className="about-cta-label"><span /> PICKUP ONLY · MISSISSAUGA · UNIT #3</p>
      <h2 id="about-cta-heading">Ready to Explore the Flavours of TMC?</h2>
      <p>Discover street snacks, burgers, combos, and more on our pickup menu.</p>
      <div className="about-cta-actions">
        <a href="#menu" className="button-primary" onClick={onBrowse}>Explore the Pickup Menu <Icon name="arrow" /></a>
        <a href="#visit" className="about-location-link">View Pickup &amp; Location Details</a>
      </div>
      <a className="about-hotline" href="tel:+16478768813"><Icon name="phone" /><span>Kitchen Hotline: <strong>(647) 876-8813</strong></span></a>
      <small>Menu preview only. Online checkout is not enabled; no orders or payments are taken.</small>
    </section>
  </div>
}
