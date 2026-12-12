"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MessageSquare,
  PlusCircle,
  ThumbsUp,
  HelpCircle,
  Lightbulb,
  Search,
  Tag,
  CheckCircle2,
  Vote,
  Sparkles,
  ArrowRight
} from "lucide-react";

function ForumListContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") || "all";

  const [threads, setThreads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (category !== "all") params.set("category", category);
    if (submittedSearch) params.set("search", submittedSearch);
    if (selectedTag) params.set("tag", selectedTag);

    fetch(`/api/forum/threads?${params.toString()}`)
      .then(r => r.json())
      .then(data => {
        if (!cancelled) setThreads(data.threads || []);
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, selectedTag, submittedSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSubmittedSearch(search);
  };

  const categories = [
    { id: "all", label: "All Topics", icon: MessageSquare },
    { id: "proposal_idea", label: "Proposal Brainstorming", icon: Lightbulb, color: "text-amber-600" },
    { id: "help", label: "Help & Support", icon: HelpCircle, color: "text-primary-600" },
    { id: "general", label: "General Discussion", icon: Sparkles, color: "text-purple-600" },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-amber-600" />
            <span>Cooperative Community Forum</span>
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            Help fellow members out, discuss services, and incubate new proposals before formal blockchain voting.
          </p>
        </div>

        <Link
          href="/forum/new"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs sm:text-sm shadow-sm transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Discussion / Suggestion</span>
        </Link>
      </div>

      {/* Category Pills & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          {categories.map(c => {
            const Icon = c.icon;
            const isActive = category === c.id;
            return (
              <button
                key={c.id}
                onClick={() => {
                  setLoading(true);
                  setCategory(c.id);
                  setSelectedTag("");
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition whitespace-nowrap ${
                  isActive
                    ? "bg-primary-800 text-white shadow-sm"
                    : "bg-white text-neutral-700 hover:bg-neutral-100 border border-neutral-200"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-amber-400" : c.color || "text-neutral-500"}`} />
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="relative min-w-[240px]">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search discussions & tags..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
          />
          <Search className="w-4 h-4 text-neutral-400 absolute left-2.5 top-2" />
        </form>
      </div>

      {/* Selected Tag Clear Badge */}
      {selectedTag && (
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-500">Filtered by tag:</span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-medium">
            #{selectedTag}
            <button onClick={() => { setLoading(true); setSelectedTag(""); }} className="hover:text-rose-600 font-bold ml-1">×</button>
          </span>
        </div>
      )}

      {/* Discussions List */}
      {loading ? (
        <div className="py-20 text-center text-neutral-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600 mb-2"></div>
          <p className="text-sm">Loading community discussions...</p>
        </div>
      ) : threads.length === 0 ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-12 text-center text-neutral-500 space-y-3">
          <MessageSquare className="w-10 h-10 text-neutral-400 mx-auto" />
          <div className="font-semibold text-neutral-800">No discussions found in this category</div>
          <p className="text-xs max-w-sm mx-auto">
            Be the first to start a conversation or suggest a new proposal idea for the cooperative!
          </p>
          <div className="pt-2">
            <Link
              href="/forum/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-white font-bold text-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Start Discussion</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {threads.map(t => {
            const isIdea = t.category === "proposal_idea";
            const isHelp = t.category === "help";
            const isSolved = t.status === "solved";
            const isPromoted = t.status === "promoted_to_proposal";

            return (
              <div
                key={t.id}
                className="bg-white rounded-xl border border-neutral-200 shadow-sm p-5 space-y-3 hover:border-amber-400 transition"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        isIdea
                          ? "bg-amber-100 text-amber-900 border border-amber-200"
                          : isHelp
                          ? "bg-primary-100 text-primary-900 border border-primary-200"
                          : "bg-neutral-100 text-neutral-800 border border-neutral-200"
                      }`}>
                        {isIdea ? "Proposal Idea" : isHelp ? "Help & Support" : "General"}
                      </span>

                      {isSolved && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary-100 text-primary-800 border border-primary-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Solved
                        </span>
                      )}

                      {isPromoted && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1">
                          <Vote className="w-3 h-3 text-purple-600" /> Promoted to Blockchain Proposal
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/forum/${t.id}`}
                      className="text-base sm:text-lg font-bold text-neutral-900 hover:text-amber-800 transition block leading-snug"
                    >
                      {t.title}
                    </Link>

                    <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                      {t.content}
                    </p>
                  </div>

                  {/* Right side stats */}
                  <div className="flex items-center gap-3 text-xs text-neutral-500 flex-shrink-0">
                    <span className="flex items-center gap-1 bg-neutral-50 px-2.5 py-1 rounded-lg border border-neutral-200">
                      <ThumbsUp className="w-3.5 h-3.5 text-neutral-400" />
                      <strong>{t.upvotes?.length || 0}</strong>
                    </span>
                    <span className="flex items-center gap-1 bg-neutral-50 px-2.5 py-1 rounded-lg border border-neutral-200">
                      <MessageSquare className="w-3.5 h-3.5 text-neutral-400" />
                      <strong>{t.replies?.length || 0}</strong>
                    </span>
                  </div>
                </div>

                {/* Tags and Author footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {t.tags?.map((tg: string) => (
                      <button
                        key={tg}
                        onClick={() => { setLoading(true); setSelectedTag(tg); }}
                        className="px-2 py-0.5 rounded-full bg-neutral-100 hover:bg-amber-100 text-neutral-600 hover:text-amber-900 text-[11px] transition"
                      >
                        #{tg}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-neutral-400 text-[11px]">
                    <span>By <strong className="text-neutral-700">{t.author?.name || t.author?.username}</strong></span>
                    <span>•</span>
                    <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ForumPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-neutral-500">Loading forum...</div>}>
      <ForumListContent />
    </Suspense>
  );
}
