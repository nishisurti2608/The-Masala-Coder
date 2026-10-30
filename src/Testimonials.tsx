// Owner approved Kinnari's supplied review; other slots deliberately contain no invented reviews.
export function Testimonials() {
  return <section className="testimonials-section" aria-labelledby="testimonials-heading">
    <div className="content-width">
      <div className="center-heading"><p className="testimonial-eyebrow"><span aria-hidden="true">♡</span> COMMUNITY LOVE · GUEST FEEDBACK</p><h2 id="testimonials-heading">What Our Guests Say</h2><p>A guest story from Mississauga, and space for more TMC favourites.</p></div>
      <div className="testimonial-grid">
        <article className="testimonial-card"><div className="testimonial-card-top"><span className="testimonial-label">Guest feedback · Vada Pav</span><span className="testimonial-quote" aria-hidden="true">❞</span></div><p className="testimonial-stars" aria-label="5 out of 5 stars">☆ ☆ ☆ ☆ ☆</p><blockquote>“I recently tried Vada Pav from at TMC, and it was fantastic! The spicy potato fritter was perfectly crispy, and the soft bun complemented it perfectly. The tangy chutneys added an extra burst of flavor that made every bite delicious It's definitely my new go-to snack!”</blockquote><footer><div><strong>Kinnari</strong><span>Mississauga</span></div><span className="testimonial-order">Ordered: Vada Pav</span></footer></article>
        <article className="testimonial-card testimonial-placeholder"><div className="testimonial-card-top"><span className="testimonial-label">Customer review slot · Paneer Royal Burger</span><span className="testimonial-quote" aria-hidden="true">❞</span></div><div className="testimonial-slot-copy"><h3>Your next favourite burger</h3><p>A space for an approved guest review of our Paneer Royal Burger.</p></div><footer><div><strong>Review Slot</strong><span>Awaiting guest feedback</span></div><span className="testimonial-order">Paneer Royal Burger</span></footer></article>
        <article className="testimonial-card testimonial-placeholder"><div className="testimonial-card-top"><span className="testimonial-label">Customer review slot · TMC favourites</span><span className="testimonial-quote" aria-hidden="true">❞</span></div><div className="testimonial-slot-copy"><h3>More guest stories to come</h3><p>A space for another approved TMC guest review.</p></div><footer><div><strong>Review Slot</strong><span>Awaiting guest feedback</span></div><span className="testimonial-order">TMC favourites</span></footer></article>
      </div>
    </div>
  </section>
}
