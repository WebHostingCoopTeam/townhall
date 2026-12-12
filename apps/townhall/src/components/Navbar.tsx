"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Vote,
  FileText,
  Layers,
  Users,
  MessageSquare,
  ShieldCheck,
  LogIn,
  LogOut,
  Building2,
  ChevronDown
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const fetchUser = () => {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(data => {
        if (data.authenticated) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoadingUser(false));
  };

  useEffect(() => {
    fetchUser();
    const handleAuthChange = () => fetchUser();
    window.addEventListener("auth-change", handleAuthChange);
    return () => window.removeEventListener("auth-change", handleAuthChange);
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
  };

  const navItems = [
    { name: "Dashboard", href: "/", icon: Building2 },
    { name: "Proposals & Voting", href: "/proposals", icon: Vote },
    { name: "Member Forum", href: "/forum", icon: MessageSquare },
    { name: "Bylaws & Docs", href: "/documents", icon: FileText },
    { name: "Blockchain Ledger", href: "/blockchain", icon: Layers },
    { name: "Coop Members", href: "/members", icon: Users },
  ];

  return (
    <nav aria-label="Townhall" className="bg-gradient-to-r from-primary-800 to-primary-500 text-white shadow-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight hover:text-accent-300 transition">
              <div className="w-8 h-8 rounded bg-accent-400 flex items-center justify-center text-primary-900 shadow">
                <Vote className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="leading-none text-white font-extrabold flex items-center gap-1.5">
                  Townhall
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-accent-300 font-mono font-medium border border-white/25">
                    Coop
                  </span>
                </span>
                <span className="text-[11px] text-primary-100 font-normal leading-tight">Web Hosting Cooperative</span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center space-x-1">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${
                      isActive
                        ? "bg-white/15 text-white shadow-sm border border-white/25"
                        : "text-primary-50 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? "text-accent-300" : "text-primary-200"}`} />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* User Account / LDAP Status */}
          <div className="flex items-center gap-3">
            {loadingUser ? (
              <div className="w-24 h-8 bg-white/15 animate-pulse rounded"></div>
            ) : user ? (
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <div className="text-sm font-semibold text-white leading-none">{user.name || user.username}</div>
                  <div className="text-[11px] text-primary-100 font-medium mt-0.5 flex items-center justify-end gap-1">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent-400"></span>
                    <span className="capitalize">{user.title || user.role || "Member"}</span>
                  </div>
                </div>

                <div className="relative group">
                  <button
                    onClick={handleLogout}
                    title="Sign Out"
                    className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded text-xs font-medium border border-white/25 transition"
                  >
                    <LogOut className="w-3.5 h-3.5 text-rose-400" />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </div>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 bg-accent-400 hover:bg-accent-200 text-primary-900 font-bold px-3.5 py-1.5 rounded text-xs transition shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5 text-primary-900" />
                <span>LDAP Login</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Mobile nav row */}
      <div className="md:hidden border-t border-white/15 px-3 py-2 flex overflow-x-auto gap-2 text-xs scrollbar-none">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));
          return (
            <Link
              key={item.name}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-1 px-2.5 py-1 rounded whitespace-nowrap ${
                isActive ? "bg-white/15 text-white font-medium" : "text-primary-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
