import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "For coaches | Enkort",
  description: "Enkort puts your lessons in front of players at the moment they book a court. You set your rate and receive it in full.",
};

export default function Coaches() {
  return (
    <div className="about">
      <div className="eyebrow brass">For coaches</div>
      <h1 className="hero big">Be on the court they book.</h1>
      <p className="lede lead">The best moment to offer a lesson is when a player is booking a court. Enkort puts you there.</p>

      <div className="chapters">
        <section>
          <div className="eyebrow brass">New players</div>
          <h2>Court and coach, one booking.</h2>
          <p>A player picks an hour at your venue and adds a lesson, a hit with a coach or a clinic in the same step. No phone tag, no second payment.</p>
        </section>
        <section>
          <div className="eyebrow brass">What it costs</div>
          <h2>Your rate, in full.</h2>
          <p>You set your rate and you receive it in full. The player pays Enkort&apos;s booking fee on top.</p>
        </section>
        <section>
          <div className="eyebrow brass">Regulars</div>
          <h2>The same hour, next week.</h2>
          <p>Coaching works when it is regular. Enkort asks every player whether they want the same session again, and holds it for them when they say yes.</p>
        </section>
        <section>
          <div className="eyebrow brass">Start here</div>
          <h2>Tell us where you coach.</h2>
          <p>Email us with your name, your venue and what you offer. We add it to your venue&apos;s page with the venue&apos;s agreement.</p>
          <a className="cta" href="mailto:info@enkort.com?subject=Coaching%20on%20Enkort">Email info@enkort.com</a>
        </section>
      </div>
    </div>
  );
}
