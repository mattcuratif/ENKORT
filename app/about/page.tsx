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
          <p>Then the part that matters after the booking: lights, coaching, racquets, a ball machine, whatever the venue offers, in the same step as the court. Courts, and more.</p>
        </section>
        <section>
          <div className="eyebrow brass">Where we are</div>
          <h2>Melbourne first.</h2>
          <p>Enkort is in trial across Melbourne. {venues.length} venues are listed today, with prices taken from each venue's own published rates. Booking on Enkort opens soon.</p>
          <a className="cta" href="/">Find a court</a>
        </section>
        <section id="venues">
          <div className="eyebrow brass">For venues</div>
          <h2>More players on your courts, more often.</h2>
          <p>Enkort is built for the people who run courts. It brings you players who were not going to find you, brings them back at the time they like to play, and lets them add what you already sell to the court they book.</p>
          <p>There is nothing to install and no system to replace. Every venue already has a page here.</p>
          <a className="cta" href="/claim">Claim your page</a>
        </section>
      </div>
    </div>
  );
}
