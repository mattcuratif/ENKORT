import type { Metadata } from "next";
import venues from "@/data/venues.json";

export const metadata: Metadata = {
  title: "About Enkort: every court, one place",
  description: "Enkort puts every tennis court you can hire in one place. Find it, book it, play more. Melbourne trial.",
};

export default function About() {
  return (
    <div className="about">
      <div className="eyebrow brass">About Enkort</div>
      <h1 className="hero big">Play, more.</h1>
      <p className="lede lead">Tennis is the easiest game to love and the hardest to book. Enkort is here to fix the second part.</p>

      <div className="chapters">
        <section>
          <div className="eyebrow brass">The problem</div>
          <h2>Every court has its own front door.</h2>
          <p>Almost no two venues use the same booking system. Each one wants its own account, its own password and its own rules. Finding a free court for one o'clock on a Sunday can take longer than the first set.</p>
          <p>So people give up, and courts sit empty an hour's walk from players who wanted them.</p>
        </section>
        <section>
          <div className="eyebrow brass">What Enkort is</div>
          <h2>Every court. One place.</h2>
          <p>Enkort lists every court you can hire, with the price, nearest to you first. You will book and pay here, once, without being sent anywhere else.</p>
        </section>
        <section>
          <div className="eyebrow brass">More than the court</div>
          <h2>Arrive to a tube of fresh balls.</h2>
          <p>See what each venue offers before you leave home, and pre-book your essentials with the court: balls, a racquet, lights, a ball machine, a lesson. One booking, one payment.</p>
          <p>Save a stop on the way and walk on ready to play. Then stay a while, and unwind with a little après-serve.</p>
        </section>
        <section>
          <div className="eyebrow brass">Your game, your way</div>
          <h2>Book again at the touch of a button.</h2>
          <p>Same court, same time, next week? One tap and it is yours.</p>
          <p>Tell us your favourite courts and we will tell you the moment one comes free, or a cancellation opens the hour you wanted. Less hunting. More tennis.</p>
        </section>
        <section>
          <div className="eyebrow brass">Where we are</div>
          <h2>Melbourne first.</h2>
          <p>Enkort is in trial across Victoria. {venues.length} venues are listed today, with prices taken from each venue's own published rates. Booking on Enkort opens soon.</p>
          <a className="cta" href="/">Find a court</a>
        </section>
        <section id="venues">
          <div className="eyebrow brass">For venues</div>
          <h2>More players, more often.</h2>
          <p>Enkort is frictionless for the people who run courts. There is nothing to install and no system to replace. Players find you, book you and pay you, and add what you already sell to the court they book.</p>
          <p>More players, more often, means more of your court hours used. More funds to the club means better facilities, and a brighter future for the sport that we love.</p>
          <p>Every venue already has a page here.</p>
          <a className="cta" href="/claim">Claim your page</a>
        </section>
      </div>
    </div>
  );
}
