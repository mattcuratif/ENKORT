import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Claim your venue page | Enkort",
  description: "Run a tennis venue in Melbourne? Claim your Enkort page to set your own description, prices, hours and offers.",
};

export default function Claim() {
  return (
    <div className="about">
      <div className="eyebrow brass">For venues</div>
      <h1 className="hero big">Claim your page.</h1>
      <p className="lede lead">Every venue on Enkort already has a page, built from what is public. Claim yours and it says what you want it to say.</p>
      <div className="chapters">
        <section>
          <div className="eyebrow brass">What you get</div>
          <h2>Your page, in your words.</h2>
          <p>Write your own description. Set your prices and hours. List what you sell beyond the court, such as lights, coaching, racquets or a ball machine, so players can add it when they book.</p>
        </section>
        <section>
          <div className="eyebrow brass">How it works</div>
          <h2>One email to start.</h2>
          <p>Email us from an address at your venue with your name, your role and a phone number. We confirm you run the venue, then hand the page over. There is nothing to install and no system to replace, and it costs your venue nothing.</p>
          <a className="cta" href="mailto:info@enkort.com?subject=Claim%20our%20venue%20page">Email info@enkort.com</a>
        </section>
      </div>
    </div>
  );
}
