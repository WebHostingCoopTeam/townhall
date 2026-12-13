"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, LogIn, Key, UserCheck, AlertCircle, Sparkles, ArrowRight } from "lucide-react";

// Demo quick-login buttons (known passwords) are shown only when the
// deployment explicitly opts in; never by default.
const SHOW_DEMO_LOGINS = process.env.NEXT_PUBLIC_SHOW_DEMO_LOGINS === "true";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (u = username, p = password) => {
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Authentication failed");
      }

      window.dispatchEvent(new Event("auth-change"));
      router.push("/");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const demoAccounts = [
    { username: "alice", name: "Alice Walker", role: "Board President / Worker-Owner", badge: "Chair" },
    { username: "bob", name: "Bob Chen", role: "Corporate Secretary & Tech Lead", badge: "Officer" },
    { username: "carol", name: "Carol Martinez", role: "Treasurer & CFO", badge: "Officer" },
    { username: "david", name: "David Kim", role: "Voting Member & Shareholder", badge: "Member" },
    { username: "elena", name: "Elena Rostova", role: "Operations Lead & Worker Member", badge: "Member" },
  ];

  return (
    <div className="max-w-md mx-auto py-10 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center mx-auto text-white shadow-md">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Cooperative LDAP Sign In</h1>
        <p className="text-sm text-neutral-600">
          Authenticate using your organization directory credentials to access democratic voting and discussion.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={e => {
          e.preventDefault();
          handleLogin();
        }}
        className="bg-white p-6 rounded-xl border border-neutral-200 shadow-sm space-y-4"
      >
        <div>
          <label htmlFor="login-field-1" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            LDAP Username or Email
          </label>
          <input id="login-field-1" name="username" autoComplete="username"
            type="text"
            required
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="e.g. alice, bob, or elena"
            className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label htmlFor="login-field-2" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            LDAP Password
          </label>
          <input id="login-field-2" name="password" autoComplete="current-password"
            type="password"
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary-600 hover:bg-primary-500 text-white font-bold py-2.5 rounded-lg text-sm transition flex items-center justify-center gap-2 shadow"
        >
          {loading ? (
            <span>Authenticating with LDAP...</span>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              <span>Sign In to Townhall</span>
            </>
          )}
        </button>
      </form>

      <div className="bg-accent-50 border border-accent-200 rounded-xl p-5 text-center space-y-3">
        <p className="text-sm font-semibold text-neutral-900">
          New to the cooperative?
        </p>
        <p className="text-xs text-neutral-600 leading-relaxed">
          Townhall is in beta. Request access and, once approved, we will
          create your LDAP account and email you sign-in details.
        </p>
        <Link
          href="/signup"
          className="inline-flex items-center gap-2 bg-accent-400 hover:bg-accent-200 text-primary-900 font-bold px-5 py-2.5 rounded-lg text-sm transition shadow"
        >
          <Sparkles className="w-4 h-4" />
          <span>Join the Beta</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Demo LDAP Directory Quick-Select (explicit opt-in only) */}
      {SHOW_DEMO_LOGINS && (
      <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-primary-600" />
          <span>Quick Demo LDAP Member Logins (Password: password123)</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {demoAccounts.map(acc => (
            <button
              key={acc.username}
              type="button"
              onClick={() => {
                setUsername(acc.username);
                setPassword("password123");
                handleLogin(acc.username, "password123");
              }}
              className="flex items-center justify-between p-2.5 bg-white hover:bg-primary-50/70 border border-neutral-200 rounded-lg text-left transition group text-xs"
            >
              <div>
                <div className="font-semibold text-neutral-900 group-hover:text-primary-800 flex items-center gap-1.5">
                  <span>{acc.name}</span>
                  <span className="text-[10px] text-neutral-400 font-mono">({acc.username})</span>
                </div>
                <div className="text-[11px] text-neutral-500">{acc.role}</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-neutral-100 group-hover:bg-primary-200/60 text-neutral-700 font-medium text-[10px]">
                {acc.badge}
              </span>
            </button>
          ))}
        </div>
      </div>
      )}
    </div>
  );
}
