"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  ArrowLeft,
  Lightbulb,
  HelpCircle,
  Sparkles,
  AlertCircle
} from "lucide-react";

export default function NewForumThreadPage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("proposal_idea");
  const [tags, setTags] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/forum/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          category,
          tags: tags.split(",").map(t => t.trim()).filter(Boolean)
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create thread");

      router.push(`/forum/${data.thread.id}`);
    } catch (err: any) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/forum"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Forum Discussions</span>
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-amber-600" />
          <span>Start New Discussion or Suggest Proposal</span>
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600">
          Share your question, offer technical assistance, or pitch an idea to gather feedback before formal LegitBlock voting.
        </p>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-6">
        {/* Category Selector */}
        <div>
          <span id="forum-category-label" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-2">
            Select Category
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setCategory("proposal_idea")}
              aria-pressed={category === "proposal_idea"}
              className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between space-y-2 ${
                category === "proposal_idea"
                  ? "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500"
                  : "border-neutral-200 hover:border-neutral-300"
              }`}
            >
              <Lightbulb className={`w-5 h-5 ${category === "proposal_idea" ? "text-amber-600" : "text-neutral-400"}`} />
              <div>
                <div className="font-bold text-xs text-neutral-900">Proposal Brainstorming</div>
                <div className="text-[11px] text-neutral-500 mt-0.5">Pitch an idea to promote later to LegitBlock</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCategory("help")}
              aria-pressed={category === "help"}
              className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between space-y-2 ${
                category === "help"
                  ? "border-primary-500 bg-primary-50/50 ring-1 ring-primary-500"
                  : "border-neutral-200 hover:border-neutral-300"
              }`}
            >
              <HelpCircle className={`w-5 h-5 ${category === "help" ? "text-primary-600" : "text-neutral-400"}`} />
              <div>
                <div className="font-bold text-xs text-neutral-900">Help & Support</div>
                <div className="text-[11px] text-neutral-500 mt-0.5">Ask questions and help fellow members out</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCategory("general")}
              aria-pressed={category === "general"}
              className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between space-y-2 ${
                category === "general"
                  ? "border-purple-500 bg-purple-50/50 ring-1 ring-purple-500"
                  : "border-neutral-200 hover:border-neutral-300"
              }`}
            >
              <Sparkles className={`w-5 h-5 ${category === "general" ? "text-purple-600" : "text-neutral-400"}`} />
              <div>
                <div className="font-bold text-xs text-neutral-900">General Discussion</div>
                <div className="text-[11px] text-neutral-500 mt-0.5">Community chat, updates, and events</div>
              </div>
            </button>
          </div>
        </div>

        {/* Title */}
        <div>
          <label htmlFor="forum-field-2" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            Topic Title *
          </label>
          <input id="forum-field-2"
            type="text"
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder={
              category === "proposal_idea"
                ? "e.g. Idea: Transition server colocation to green certified data center"
                : category === "help"
                ? "e.g. Help: How do I configure DNS records for my domain?"
                : "e.g. Cooperative update: Q3 infrastructure roadmap"
            }
            className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Content */}
        <div>
          <label htmlFor="forum-field-3" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            Discussion Content *
          </label>
          <textarea id="forum-field-3"
            rows={7}
            required
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Explain the background, proposal motivation, or technical question..."
            className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 leading-relaxed"
          />
        </div>

        {/* Tags */}
        <div>
          <label htmlFor="forum-field-4" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            Tags (comma separated)
          </label>
          <input id="forum-field-4"
            type="text"
            value={tags}
            onChange={e => setTags(e.target.value)}
            placeholder="e.g. infrastructure, dns, policy-idea, green-energy"
            className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-3 rounded-lg text-sm transition flex items-center justify-center gap-2 shadow"
        >
          {submitting ? (
            <span>Publishing Discussion...</span>
          ) : (
            <>
              <MessageSquare className="w-4 h-4" />
              <span>Publish Discussion to Forum</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
