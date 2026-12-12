import "./globals.css";
import type { Metadata } from "next";
import { Raleway } from "next/font/google";
import { Navbar } from "@/components/Navbar";

/* WHC brand typeface. Exposed as --font-raleway, which the whc-theme
   --whc-font-sans token reads, so font-sans resolves to the
   self-hosted Raleway instance. */
const raleway = Raleway({
  subsets: ["latin"],
  variable: "--font-raleway",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Townhall — Web Hosting Cooperative & LegitBlock Governance",
  description: "Democratic member voting, LDAP authentication, and community forum powered by LegitBlock blockchain.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${raleway.variable} flex flex-col min-h-screen antialiased bg-[#f8f7f4] font-sans text-[#333333]`}>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:bg-accent-400 focus:text-primary-900 focus:px-4 focus:py-2 focus:font-bold">Skip to content</a>
        <Navbar />
        <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
        <footer className="bg-gradient-to-r from-primary-800 to-primary-500 text-primary-100 text-xs py-8 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white">Web Hosting Cooperative Townhall</span>
              <span aria-hidden="true" className="text-accent-400">•</span>
              <span>LegitBlock Cryptographic Ledger</span>
              <span aria-hidden="true" className="text-accent-400">•</span>
              <span>LDAP Enterprise Authentication</span>
            </div>
            <div>
              One-Member One-Vote • Immutable Democratic Governance
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
