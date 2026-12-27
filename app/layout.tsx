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
          <a className="brand" href="/">ENKORT<span>Get on court.</span></a>
          {children}
          <p className="foot">Melbourne trial. Prices come from each venue's public pages and can change. Enkort is not yet taking bookings: each venue links to its own booking page.</p>
        </main>
      </body>
    </html>
  );
}
