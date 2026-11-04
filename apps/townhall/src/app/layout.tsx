import "./globals.css";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";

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
      <body className="flex flex-col min-h-screen antialiased bg-slate-50 text-slate-900">
        <Navbar />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
        <footer className="bg-slate-900 text-slate-400 text-xs py-8 border-t border-slate-800 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-200">Townhall Cooperative</span>
              <span>•</span>
              <span>LegitBlock Cryptographic Ledger</span>
              <span>•</span>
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
