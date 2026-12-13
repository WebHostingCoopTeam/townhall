"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Vote,
  MessageSquare,
  Layers,
  Users,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Clock,
  ThumbsUp,
  PlusCircle,
  FileText,
  ShieldCheck,
  HelpCircle,
  Lightbulb
} from "lucide-react";
import { VotingProgressBar } from "@/components/VotingProgressBar";

export default function DashboardPage() {
  const [status, setStatus] = useState<any>(null);
  const [proposals, setProposals] = useState<any[]>([]);
  const [threads, setThreads] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/blockchain/status").then(r => r.json()),
      fetch("/api/proposals?status=ACTIVE").then(r => r.json()).catch(() => ({ proposals: [] })),
      fetch("/api/forum/threads").then(r => r.json()).catch(() => ({ threads: [] })),
      fetch("/api/auth/me").then(r => r.json()).catch(() => ({ authenticated: false, user: null }))
    ])
      .then(([statusData, propData, forumData, userData]) => {
        setStatus(statusData);
        setProposals(propData.proposals || []);
        setThreads(forumData.threads || []);
        if (userData.authenticated) setUser(userData.user);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-24 text-center text-neutral-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-3"></div>
        <p className="text-sm font-medium">Connecting to Cooperative LegitBlock ledger and forum...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Cooperative Hero Banner */}
      <div className="bg-gradient-to-br from-primary-800 to-primary-500 text-white p-6 sm:p-10 rounded shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-accent-300 text-xs font-semibold mb-4 border border-white/25">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Web Hosting Cooperative • Democratic Member Control</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Cooperative Governance & Community Townhall
          </h1>

          <p className="mt-3 text-primary-50 text-sm sm:text-base leading-relaxed">
            Welcome to the democratic hub for our Web Hosting Cooperative. Discuss ideas and help fellow members in the forum, then formally vote on proposed amendments and policies recorded permanently into our LegitBlock blockchain ledger.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            {!user && (
              <Link
                href="/signup"
                className="bg-accent-400 hover:bg-accent-200 text-primary-900 font-bold px-5 py-2.5 rounded text-xs sm:text-sm transition flex items-center gap-2 shadow-md"
              >
                <Sparkles className="w-4 h-4" />
                <span>Join the Beta</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            <Link
              href="/proposals"
              className={user
                ? "bg-accent-400 hover:bg-accent-200 text-primary-900 font-bold px-4 py-2.5 rounded text-xs sm:text-sm transition flex items-center gap-2 shadow-md"
                : "bg-white/10 hover:bg-white/20 text-white font-medium px-4 py-2.5 rounded text-xs sm:text-sm border border-white/25 transition flex items-center gap-2"}
            >
              <Vote className="w-4 h-4" />
              <span>Vote on Active Proposals ({proposals.length})</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href="/forum"
              className="bg-white/10 hover:bg-white/20 text-white font-medium px-4 py-2.5 rounded text-xs sm:text-sm border border-white/25 transition flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-accent-300" />
              <span>Explore Member Forum</span>
            </Link>

            {!user && (
              <Link
                href="/login"
                className="bg-white/10 hover:bg-white/20 text-white font-medium px-4 py-2.5 rounded text-xs sm:text-sm border border-white/25 transition flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-accent-300" />
                <span>LDAP Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Active Proposals</span>
            <Vote className="w-4 h-4 text-primary-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-neutral-900">{status?.activeProposalsCount ?? proposals.length}</span>
            <span className="text-xs text-primary-600 font-medium">Ready for Vote</span>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Blockchain Height</span>
            <Layers className="w-4 h-4 text-primary-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-neutral-900">{status?.blockHeight ?? 1}</span>
            <span className="text-xs text-neutral-500 font-mono">Blocks Valid</span>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Forum Discussions</span>
            <MessageSquare className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-neutral-900">{threads.length}</span>
            <span className="text-xs text-neutral-500">Topics Active</span>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Coop Members</span>
            <Users className="w-4 h-4 text-primary-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-neutral-900">{status?.totalMembersCount ?? 5}</span>
            <span className="text-xs text-primary-600 font-medium">1 Member = 1 Vote</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Active Proposals + Trending Forum */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Active Proposals to Vote on */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Vote className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-bold text-neutral-900">Active Proposals for Vote</h2>
            </div>
            <Link
              href="/proposals"
              className="text-xs font-semibold text-primary-700 hover:text-primary-800 flex items-center gap-1"
            >
              <span>View All Proposals</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {proposals.length === 0 ? (
            <div className="bg-white p-8 rounded-xl border border-neutral-200 text-center text-neutral-500 space-y-2">
              <CheckCircle2 className="w-8 h-8 text-primary-500 mx-auto" />
              <p className="font-medium text-neutral-800">All current proposals have concluded voting.</p>
              <p className="text-xs">Have an idea? Discuss it in the forum or draft a new proposal!</p>
              <div className="pt-2">
                <Link
                  href="/proposals/new"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-600 text-white font-medium text-xs shadow-sm hover:bg-primary-500"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Draft New Proposal</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {proposals.map(p => {
                const hasVoted = user && p.votes && p.votes[user.username];
                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-xl border border-neutral-200 shadow-sm p-5 space-y-4 hover:border-primary-300 transition"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-primary-100 text-primary-800 uppercase tracking-wide">
                            {p.status}
                          </span>
                          <span className="text-xs text-neutral-500 font-mono">
                            {p.votingRule?.name || "Simple Majority"}
                          </span>
                          {p.linkedForumThread && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/60 flex items-center gap-1">
                              <MessageSquare className="w-3 h-3" />
                              <span>From Forum</span>
                            </span>
                          )}
                        </div>

                        <Link
                          href={`/proposals/${p.id}`}
                          className="font-bold text-base text-neutral-900 hover:text-primary-700 transition"
                        >
                          {p.title}
                        </Link>
                        <p className="text-xs text-neutral-600 mt-1 line-clamp-2 leading-relaxed">
                          {p.description}
                        </p>
                      </div>

                      <div className="text-right flex-shrink-0">
                        {hasVoted ? (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 font-medium border border-primary-200">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Voted: {hasVoted.decision}
                          </span>
                        ) : (
                          <Link
                            href={`/proposals/${p.id}`}
                            className="inline-flex items-center gap-1 bg-primary-600 hover:bg-primary-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-sm transition"
                          >
                            <span>Cast Vote</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Progress Bar Component */}
                    {p.tally && <VotingProgressBar tally={p.tally} votingRule={p.votingRule} />}

                    <div className="flex items-center justify-between text-xs text-neutral-500 pt-1 border-t border-neutral-100">
                      <span>Proposer: <strong className="text-neutral-700">{p.proposer?.name || p.proposer?.id}</strong></span>
                      <Link
                        href={`/proposals/${p.id}`}
                        className="text-primary-600 hover:underline font-medium"
                      >
                        Inspect Full Proposed Text & Diff →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Member Forum & Suggestions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg font-bold text-neutral-900">Member Forum & Ideas</h2>
            </div>
            <Link
              href="/forum/new"
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Suggest Idea</span>
            </Link>
          </div>

          <div className="bg-white rounded-xl border border-neutral-200 shadow-sm divide-y divide-neutral-100">
            {threads.slice(0, 4).map(t => {
              const isIdea = t.category === "proposal_idea";
              const isHelp = t.category === "help";
              const isPromoted = t.status === "promoted_to_proposal";

              return (
                <div key={t.id} className="p-4 hover:bg-neutral-50/80 transition space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        isIdea
                          ? "bg-amber-100 text-amber-800"
                          : isHelp
                          ? "bg-primary-100 text-primary-800"
                          : "bg-neutral-100 text-neutral-700"
                      }`}>
                        {isIdea ? "Idea" : isHelp ? "Help Q&A" : "General"}
                      </span>

                      {isPromoted && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary-100 text-primary-800 flex items-center gap-1">
                          <Vote className="w-3 h-3" /> Promoted to Vote
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-neutral-500">
                      <span className="flex items-center gap-0.5">
                        <ThumbsUp className="w-3 h-3 text-neutral-400" /> {t.upvotes?.length || 0}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <MessageSquare className="w-3 h-3 text-neutral-400" /> {t.replies?.length || 0}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/forum/${t.id}`}
                    className="block font-semibold text-sm text-neutral-900 hover:text-primary-700 transition"
                  >
                    {t.title}
                  </Link>

                  <p className="text-xs text-neutral-500 line-clamp-2">
                    {t.content}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-neutral-400 pt-1">
                    <span>By {t.author?.name || t.author?.username}</span>
                    <Link
                      href={`/forum/${t.id}`}
                      className="text-amber-700 hover:underline font-medium"
                    >
                      Join Discussion →
                    </Link>
                  </div>
                </div>
              );
            })}

            <div className="p-3 bg-neutral-50 text-center rounded-b-xl">
              <Link
                href="/forum"
                className="text-xs font-semibold text-neutral-700 hover:text-primary-700 transition"
              >
                Explore All Community Discussions & Help Threads →
              </Link>
            </div>
          </div>

          {/* Quick Explainer Card */}
          <div className="p-4 bg-primary-50/70 border border-primary-200 rounded-xl space-y-2 text-xs text-primary-900">
            <div className="font-bold flex items-center gap-1.5 text-primary-900">
              <Lightbulb className="w-4 h-4 text-primary-700" />
              <span>How Ideas Become Blockchain Policy</span>
            </div>
            <p className="leading-relaxed text-primary-800">
              Have an idea for the web hosting cooperative? Post it in the forum under <strong>Proposal Brainstorming</strong>. Discuss with worker-owners and members. When refined, click <strong>&quot;Promote to Formal Proposal&quot;</strong> to launch an official LegitBlock vote!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
