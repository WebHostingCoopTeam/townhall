import "./globals.css";
import type { Metadata } from "next";
import { Raleway } from "next/font/google";
import Link from "next/link";
import { Footer, Header, TopBar } from "@webhostingcoop/whc-theme/chrome";
import { ThemeProvider } from "@webhostingcoop/whc-theme/react";
import { themeInitScript } from "@webhostingcoop/whc-theme/presets";
import logo from "@webhostingcoop/whc-theme/assets/new-logo.svg";
import footerLogo from "@webhostingcoop/whc-theme/assets/new-footer-logo.svg";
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

/*
 * Cross-site chrome (TopBar + Header with the ThemeChooser, Footer)
 * comes from @webhostingcoop/whc-theme with site="townhall". The
 * townhall-local app navigation and LDAP auth state stay in Navbar,
 * rendered as the app bar directly under the shared header.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const footerLocalNav = (
    <>
      <Link href="/proposals">Proposals &amp; Voting</Link>
      <Link href="/forum">Member Forum</Link>
      <Link href="/documents">Bylaws &amp; Docs</Link>
      <Link href="/blockchain">Blockchain Ledger</Link>
      <Link href="/members">Coop Members</Link>
    </>
  );

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* No-FOUC: whc-theme stamps the resolved preset (data-theme,
            .dark class, --whc-* variables) on <html> before first
            paint; suppressHydrationWarning above covers those. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${raleway.variable} flex min-h-screen flex-col bg-bg font-sans text-body antialiased`}>
        <ThemeProvider>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:bg-accent-400 focus:px-4 focus:py-2 focus:font-bold focus:text-primary-900">Skip to content</a>
          <TopBar site="townhall" />
          <Header site="townhall" logoSrc={logo.src} />
          <Navbar />
          <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
            {children}
          </main>
          <Footer
            site="townhall"
            logoSrc={footerLogo.src}
            localNav={footerLocalNav}
            copyright="Web Hosting Cooperative Townhall • LegitBlock Cryptographic Ledger • LDAP Enterprise Authentication — One-Member One-Vote, Immutable Democratic Governance"
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
