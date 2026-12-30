import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "For clubs and venues | Enkort",
  description: "Enkort fills empty court hours, brings players back and sells more with every booking. It costs a venue nothing: the player pays the booking fee.",
};

export default function Clubs() {
  return (
    <div className="about">
      <div className="eyebrow brass">For clubs and venues</div>
      <h1 className="hero big">Fuller courts. Bigger bookings.</h1>
      <p className="lede lead">Enkort brings you players, brings them back, and sells more than the court with every booking. It costs your venue nothing.</p>

      <div className="chapters">
        <section>
          <div className="eyebrow brass">What it costs</div>
          <h2>Nothing. The player pays.</h2>
          <p>You set your price and you receive it in full. Enkort adds a booking fee on top, paid by the player: 10% of your price, with a minimum of A$1.50.</p>
          <p>No subscription, no commission, no set-up charge.</p>
        </section>
        <section>
          <div className="eyebrow brass">Utilisation</div>
          <h2>An empty court earns nothing.</h2>
          <p>Enkort knows which of your hours are unsold and who plays near you. A cancellation, a quiet afternoon, a public holiday with no lessons: we put those hours in front of players who want them.</p>
        </section>
        <section>
          <div className="eyebrow brass">Frequency</div>
          <h2>One hit becomes a habit.</h2>
          <p>A player who enjoyed Tuesday at seven is asked if they want Tuesday at seven again. Same court, same time, one tap. Regulars are built one booking at a time.</p>
        </section>
        <section>
          <div className="eyebrow brass">Basket</div>
          <h2>Sell more than the hour.</h2>
          <p>Lights, balls, a racquet, the ball machine, a lesson, a drink after. Whatever you already sell on site goes in the same booking as the court, paid for before the player arrives.</p>
          <p>You choose what is offered and what it costs.</p>
        </section>
        <section>
          <div className="eyebrow brass">How it fits</div>
          <h2>Keep the system you have.</h2>
          <p>There is nothing to install. A venue can run its court hire on Enkort today, and we are connecting Enkort to the booking systems venues already use, so nothing has to be replaced.</p>
        </section>
        <section>
          <div className="eyebrow brass">Start here</div>
          <h2>Your page already exists.</h2>
          <p>Every venue in Victoria has a page on Enkort, built from what is public. Claim yours and it says what you want it to say.</p>
          <a className="cta" href="/claim">Claim your page</a>
        </section>
      </div>
    </div>
  );
}
