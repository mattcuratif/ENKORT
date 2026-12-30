import type { Metadata } from "next";
import { Archivo, Instrument_Sans } from "next/font/google";
import "./globals.css";
import Analytics from "./analytics";
import Newsletter from "./newsletter";

const display = Archivo({ variable: "--font-display", subsets: ["latin"], axes: ["wdth"] });
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Enkort: find a tennis court in Melbourne",
  description: "Every court you can hire across Victoria, in one place. Prices, what each venue offers, and where to book.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className={`${display.variable} ${body.variable}`}>
      <body>
        <main>
          <svg className="courtbg" viewBox="-4 -4 188 398" aria-hidden="true"><rect x="0" y="0" width="180" height="390" /><path d="M22.5 0v390M157.5 0v390M0 195h180M22.5 90h135M22.5 300h135M90 90v210" /></svg>
          <div className="mast">
            <a className="brand" href="/" aria-label="Enkort. Get on court.">ENKORT<span>Get on court.</span></a>
            <nav className="nav" aria-label="Main"><a href="/">Courts</a><a className="wide" href="/about">About</a><a href="/clubs">Clubs</a><a href="/account">Account</a></nav>
          </div>
          <div className="tram" aria-hidden="true" />
          {children}
          <Newsletter />
          <div className="signoff" aria-hidden="true"><div className="so-mark">ENKORT</div><div className="so-tag">Play, more.</div></div>
          <p className="foot footnav"><a href="/">Courts</a> · <a href="/about">About Enkort</a> · <a href="/clubs">For clubs</a> · <a href="/coaches">For coaches</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
          <p className="foot footnav"><a href="https://www.instagram.com/getenkort" rel="noopener" target="_blank">Instagram @getenkort</a> · <a href="https://www.facebook.com/enkort" rel="noopener" target="_blank">Facebook @enkort</a></p>
          <p className="foot">Melbourne trial. Prices come from each venue's public pages and can change. Booking on Enkort opens soon.</p>
        </main>
        <Analytics />
      </body>
    </html>
  );
}
