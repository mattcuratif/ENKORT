import type { Metadata } from "next";
import { Archivo, Instrument_Sans } from "next/font/google";
import "./globals.css";

const display = Archivo({ variable: "--font-display", subsets: ["latin"], axes: ["wdth"] });
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Enkort: find a tennis court in Melbourne",
  description: "Every court you can hire in inner Melbourne, in one place. Prices, what each venue offers, and where to book.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className={`${display.variable} ${body.variable}`}>
      <body>
        <main>
          <svg className="courtbg" viewBox="-4 -4 188 398" aria-hidden="true"><rect x="0" y="0" width="180" height="390" /><path d="M22.5 0v390M157.5 0v390M0 195h180M22.5 90h135M22.5 300h135M90 90v210" /></svg>
          <a className="brand" href="/" aria-label="Enkort. Get on court.">ENKORT<span>Get on court.</span></a>
          <div className="tram" aria-hidden="true" />
          {children}
          <div className="signoff" aria-hidden="true"><div className="so-mark">ENKORT</div><div className="so-tag">Play, more.</div></div>
          <p className="foot">Melbourne trial. Prices come from each venue's public pages and can change. Enkort is not yet taking bookings: each venue links to its own booking page.</p>
        </main>
      </body>
    </html>
  );
}
