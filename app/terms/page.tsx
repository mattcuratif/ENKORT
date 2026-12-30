import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms | Enkort",
  description: "The terms for using Enkort to find, book and pay for tennis courts.",
};

export default function Terms() {
  return (
    <div className="about legal">
      <div className="eyebrow brass">Terms</div>
      <h1 className="title">The rules of play.</h1>
      <p className="lede lead">These terms cover how Enkort works, what you can expect from us and what we ask of you. Last updated 28 December 2026.</p>

      <div className="chapters">
        <section>
          <h2>1. Who we are</h2>
          <p>Enkort is operated by Emenell Pty Ltd (ABN 50 160 811 272) in Melbourne, Australia. In these terms, "Enkort", "we" and "us" mean that company. You can reach us at <a href="mailto:info@enkort.com">info@enkort.com</a>.</p>
          <p>By using Enkort you agree to these terms. If you do not agree, please do not use the site.</p>
        </section>
        <section>
          <h2>2. What Enkort does</h2>
          <p>Enkort lists tennis courts you can hire, shows their prices, and lets you book and pay in one place. The court itself is provided by the venue. Each venue runs its own premises and sets its own house rules, and those rules apply when you are there.</p>
          <p>Enkort is in trial in Melbourne. Online booking is not open at every venue yet. Where it is not, the venue page will say so.</p>
        </section>
        <section>
          <h2>3. Your account</h2>
          <p>You need an account to book. You must be 18 or older to hold an account and to pay. An adult can book for a player under 18 and is responsible for them at the venue.</p>
          <p>Give us accurate details, keep your sign-in details to yourself, and tell us straight away if you think someone else has used your account.</p>
        </section>
        <section>
          <h2>4. Listings and prices</h2>
          <p>Until a venue claims its page, its details and prices come from the venue's own public pages. We work to keep them right, but a venue can change its prices or hours without telling us. If something on a page is wrong, tell us and we will fix it.</p>
          <p>All prices are in Australian dollars and include GST where it applies. The total you see before you pay is the total you are charged.</p>
          <p>Enkort adds a booking fee to each booking: 10% of the venue&apos;s price, with a minimum of A$1.50. The fee is shown before you pay and is included in the total. The venue receives its own price in full.</p>
        </section>
        <section>
          <h2>5. Booking and paying</h2>
          <p>You pay Enkort in full when you book. We pass the venue's price on to the venue and keep the booking fee. Payments are processed by Stripe. We do not see or store your card number.</p>
          <p>A booking is confirmed when you receive our confirmation. It is for the court, date and time shown on it. If you arrive late, your session still ends at the booked time.</p>
        </section>
        <section id="credit">
          <h2>6. Changes, cancellations and rain</h2>
          <p>If a booking does not go ahead, we give you Enkort credit to use on another booking. Here is how that works.</p>
          <ul>
            <li><strong>You cancel 24 hours or more before the start time:</strong> full credit for what you paid.</li>
            <li><strong>You cancel inside 24 hours, or do not turn up:</strong> no credit, because the venue has held the court for you.</li>
            <li><strong>Rain or unsafe conditions:</strong> if the court cannot be played on at your booked time, you receive full credit, whenever that becomes clear.</li>
            <li><strong>The venue cancels or cannot provide the court:</strong> full credit, or a refund to your original payment method if you ask for one.</li>
          </ul>
          <p>Credit can be used at any venue on Enkort for three years from the day it is issued. It cannot be exchanged for cash, except where the law says you are entitled to a refund.</p>
          <p>Nothing in this section limits your rights under the Australian Consumer Law.</p>
        </section>
        <section>
          <h2>7. Extras</h2>
          <p>Some venues offer extras with a court, such as lights, balls, racquet hire, coaching, food or drinks. Extras are supplied by the venue. Alcohol is only supplied by licensed venues to people aged 18 or older, and the venue may ask for proof of age.</p>
        </section>
        <section>
          <h2>8. At the venue</h2>
          <p>Follow the venue's rules and the directions of its staff, wear suitable shoes, and leave the court as you found it. You are responsible for damage you cause beyond normal play.</p>
          <p>Tennis is a physical activity and carries a risk of injury. You take part at your own risk, and you should not play if you are not fit to. The venue is responsible for the condition of its courts and premises.</p>
        </section>
        <section>
          <h2>9. Using the site fairly</h2>
          <p>Do not misuse Enkort. That includes making bookings you do not intend to use, copying or scraping the site in bulk, interfering with how it runs, or using it to break the law. We can suspend or close an account that does.</p>
          <p>The Enkort name, design and content belong to us or to the venues and are protected by law.</p>
        </section>
        <section>
          <h2>10. Our responsibility to you</h2>
          <p>You have rights under the Australian Consumer Law that cannot be excluded, and these terms do not try to. Where the law lets us limit what we owe you, our responsibility for a booking is limited to supplying the booking again or returning what you paid for it.</p>
          <p>Beyond that, and as far as the law allows, we are not responsible for loss that we could not reasonably have foreseen, or for what happens at a venue that is outside our control.</p>
        </section>
        <section>
          <h2>11. Your information</h2>
          <p>How we collect and use personal information is set out in our <a href="/privacy">privacy policy</a>.</p>
        </section>
        <section>
          <h2>12. Changes and the law that applies</h2>
          <p>We may update these terms as Enkort grows. The date at the top shows the latest version, and a booking is covered by the terms in place when you made it.</p>
          <p>These terms are governed by the law of Victoria, Australia.</p>
        </section>
        <section>
          <h2>13. If something goes wrong</h2>
          <p>Email <a href="mailto:info@enkort.com">info@enkort.com</a> with your booking details and what happened. We aim to reply within two business days.</p>
        </section>
      </div>
    </div>
  );
}
