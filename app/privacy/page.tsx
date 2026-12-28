import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy | Enkort",
  description: "What personal information Enkort collects, why, who sees it and the choices you have.",
};

export default function Privacy() {
  return (
    <div className="about legal">
      <div className="eyebrow brass">Privacy</div>
      <h1 className="title">Your information.</h1>
      <p className="lede lead">What we collect, why we collect it, who sees it, and the choices you have. Last updated 28 December 2026.</p>

      <div className="chapters">
        <section>
          <h2>1. Who we are</h2>
          <p>Enkort is operated by Emenell Pty Ltd (ABN 50 160 811 272) in Melbourne, Australia. We handle personal information in line with the Privacy Act 1988 and the Australian Privacy Principles. Questions go to <a href="mailto:info@enkort.com">info@enkort.com</a>.</p>
        </section>
        <section>
          <h2>2. What we collect</h2>
          <ul>
            <li><strong>Account details:</strong> your name, email address and password, and your phone number and address if you add them.</li>
            <li><strong>Bookings:</strong> the venues, dates, times and extras you book, and what you paid.</li>
            <li><strong>Where you are:</strong> the suburb or address you type to find courts near you. We use your device's location only if you choose "use my location", and only to sort the list.</li>
            <li><strong>How you like to play:</strong> any preferences you set, such as the days and times that suit you.</li>
            <li><strong>Messages:</strong> what you send us by email.</li>
            <li><strong>Technical records:</strong> standard server logs, such as your IP address, browser type and the pages requested.</li>
          </ul>
          <p>We do not collect or store your card number. Card details go straight to our payment provider, Stripe.</p>
        </section>
        <section>
          <h2>3. Why we use it</h2>
          <ul>
            <li>To show you the courts nearest you, take your booking and payment, and confirm it.</li>
            <li>To give the venue what it needs to honour your booking.</li>
            <li>To run your account, keep it secure and answer you when you write to us.</li>
            <li>To tell you about courts and offers that match how you play, if you have agreed to hear from us.</li>
            <li>To understand how Enkort is used so we can improve it, and to meet our legal obligations.</li>
          </ul>
        </section>
        <section>
          <h2>4. Marketing</h2>
          <p>We only send marketing emails or text messages if you have agreed to receive them. Every message has a way to opt out, and you can also email us to stop them. Booking confirmations and account messages are not marketing and will still be sent.</p>
        </section>
        <section>
          <h2>5. Who sees your information</h2>
          <p>We do not sell personal information. We share it only with:</p>
          <ul>
            <li><strong>The venue you book:</strong> your name, contact details and the booking.</li>
            <li><strong>Companies that run parts of Enkort for us:</strong> Stripe (payments), Supabase (accounts and database, hosted in Sydney), Vercel (website hosting), Resend (sign-in and booking emails), Google (maps, address lookup, our email and website analytics), Meta (advertising measurement).</li>
            <li><strong>Authorities,</strong> where the law requires it.</li>
          </ul>
          <p>Some of these companies are based in, or store information in, countries outside Australia, including the United States and Japan. We choose providers that protect information to a standard comparable to Australian law.</p>
        </section>
        <section>
          <h2>6. Cookies and similar storage</h2>
          <p>Enkort uses your browser's storage to keep you signed in. Stripe and Google Maps may set their own cookies when their features load. We use Google Analytics and Vercel Analytics to see how the site is used, and the Meta Pixel to measure and improve our advertising on Facebook and Instagram. These record the pages you visit and actions such as starting or completing a booking, and Google and Meta may set cookies to do so. They are not sent your name, email, phone number or payment details. You can block them in your browser's settings or with a content blocker and Enkort will still work.</p>
        </section>
        <section>
          <h2>7. How we look after it</h2>
          <p>Information is encrypted in transit, access is limited to the people and systems that need it, and passwords are stored in a form we cannot read. No system is perfectly secure. If a data breach is likely to cause you serious harm, we will tell you and the regulator, as the law requires.</p>
          <p>We keep booking and payment records for as long as tax and consumer law require, and other information for as long as your account is open.</p>
        </section>
        <section>
          <h2>8. Your choices</h2>
          <p>You can see and change your details on your <a href="/account">account page</a>. You can ask us for a copy of the information we hold about you, ask us to correct it, or ask us to close your account and delete it. Email <a href="mailto:info@enkort.com">info@enkort.com</a> and we will respond within 30 days. We may need to keep some records where the law requires it.</p>
        </section>
        <section>
          <h2>9. Players under 18</h2>
          <p>Enkort accounts are for adults. An adult can book for a player under 18. We do not knowingly collect information directly from children.</p>
        </section>
        <section>
          <h2>10. Complaints</h2>
          <p>If you think we have mishandled your information, email <a href="mailto:info@enkort.com">info@enkort.com</a> and we will look into it and reply within 30 days. If you are not satisfied, you can contact the Office of the Australian Information Commissioner at oaic.gov.au.</p>
        </section>
        <section>
          <h2>11. Changes</h2>
          <p>We will update this policy as Enkort changes. The date at the top shows the latest version.</p>
        </section>
      </div>
    </div>
  );
}
