"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, LogIn, Send, Sparkles } from "lucide-react";

type FieldErrors = Record<string, string>;

const inputClass =
  "w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500";
const labelClass =
  "block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1";

export default function SignupPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    organization: "",
    desiredUsername: "",
    useCase: "",
    website: "", // honeypot: humans never see or fill this
    consent: false
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState("");

  useEffect(() => {
    fetch("/api/signup")
      .then(r => r.json())
      .then(data => {
        if (data && data.accepting === false) {
          setUnavailable(data.message || "Beta signup is not available yet.");
        }
      })
      .catch(() => {});
  }, []);

  const set = (key: string, value: string | boolean) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        if (data.fields) setFieldErrors(data.fields);
        throw new Error(data.error || "Beta signup failed. Please try again.");
      }
      setSuccess(data.message || "Your beta request is pending review.");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-xl mx-auto py-10 space-y-6">
        <div className="bg-white p-8 rounded-xl border border-neutral-200 shadow-sm text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-primary-600 mx-auto" />
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            You&apos;re on the beta list
          </h1>
          <p className="text-sm text-neutral-600 leading-relaxed">{success}</p>
          <p className="text-sm text-neutral-600 leading-relaxed">
            There is nothing else to do right now — no password to set and no
            account to activate. Watch your inbox for approval news.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-500 text-white font-bold px-4 py-2.5 rounded-lg text-sm transition shadow"
          >
            <LogIn className="w-4 h-4" />
            <span>Already approved? Sign in</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-10 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-xl bg-accent-400 flex items-center justify-center mx-auto text-primary-900 shadow-md">
          <Sparkles className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
          Join the Townhall Beta
        </h1>
        <p className="text-sm text-neutral-600 leading-relaxed">
          Request an invitation to the Web Hosting Cooperative Townhall beta.
          Requests are reviewed by cooperative administrators — if approved,
          we create your LDAP account and email you sign-in details. Signing
          up here does not create an account by itself.
        </p>
      </div>

      {unavailable && (
        <div role="alert" className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 text-sm rounded-lg flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
          <span>{unavailable}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white p-6 rounded-xl border border-neutral-200 shadow-sm space-y-4"
      >
        <div>
          <label htmlFor="signup-name" className={labelClass}>Your name *</label>
          <input
            id="signup-name"
            name="name"
            autoComplete="name"
            type="text"
            required
            maxLength={120}
            value={form.name}
            onChange={e => set("name", e.target.value)}
            placeholder="e.g. Alex Rivera"
            className={inputClass}
            aria-invalid={Boolean(fieldErrors.name)}
          />
          {fieldErrors.name && <p className="text-xs text-rose-700 mt-1">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor="signup-email" className={labelClass}>Email *</label>
          <input
            id="signup-email"
            name="email"
            autoComplete="email"
            type="email"
            required
            maxLength={254}
            value={form.email}
            onChange={e => set("email", e.target.value)}
            placeholder="you@example.org"
            className={inputClass}
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email && <p className="text-xs text-rose-700 mt-1">{fieldErrors.email}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="signup-org" className={labelClass}>Organization</label>
            <input
              id="signup-org"
              name="organization"
              autoComplete="organization"
              type="text"
              maxLength={160}
              value={form.organization}
              onChange={e => set("organization", e.target.value)}
              placeholder="Co-op, project, or independent"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="signup-username" className={labelClass}>Preferred username</label>
            <input
              id="signup-username"
              name="desiredUsername"
              autoComplete="off"
              type="text"
              maxLength={64}
              value={form.desiredUsername}
              onChange={e => set("desiredUsername", e.target.value)}
              placeholder="e.g. alex-rivera"
              className={inputClass}
              aria-invalid={Boolean(fieldErrors.desiredUsername)}
            />
            {fieldErrors.desiredUsername && (
              <p className="text-xs text-rose-700 mt-1">{fieldErrors.desiredUsername}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="signup-use-case" className={labelClass}>
            What would you host or build with the cooperative?
          </label>
          <textarea
            id="signup-use-case"
            name="useCase"
            rows={4}
            maxLength={2000}
            value={form.useCase}
            onChange={e => set("useCase", e.target.value)}
            placeholder="A sentence or two helps us review beta requests."
            className={inputClass}
            aria-invalid={Boolean(fieldErrors.useCase)}
          />
          {fieldErrors.useCase && <p className="text-xs text-rose-700 mt-1">{fieldErrors.useCase}</p>}
        </div>

        {/* Honeypot: hidden from people, tempting to form-filling bots. */}
        <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
          <label htmlFor="signup-website">Website</label>
          <input
            id="signup-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={e => set("website", e.target.value)}
          />
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={e => set("consent", e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-neutral-300 accent-primary-600"
              aria-invalid={Boolean(fieldErrors.consent)}
            />
            <span>
              The cooperative may email me about my beta request and, if
              approved, my LDAP account. *
            </span>
          </label>
          {fieldErrors.consent && <p className="text-xs text-rose-700 mt-1">{fieldErrors.consent}</p>}
        </div>

        <button
          type="submit"
          disabled={loading || Boolean(unavailable)}
          className="w-full bg-accent-400 hover:bg-accent-200 disabled:opacity-60 text-primary-900 font-bold py-2.5 rounded-lg text-sm transition flex items-center justify-center gap-2 shadow"
        >
          <Send className="w-4 h-4" />
          <span>{loading ? "Sending request..." : "Request beta access"}</span>
        </button>

        <p className="text-xs text-neutral-500 text-center leading-relaxed">
          Already a member?{" "}
          <Link href="/login" className="font-semibold text-primary-700 hover:text-primary-800">
            Sign in with LDAP
          </Link>
          . Beta requests are reviewed manually; approval creates your LDAP
          account — this form never sets a password.
        </p>
      </form>
    </div>
  );
}
