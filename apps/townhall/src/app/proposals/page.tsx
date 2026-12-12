"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Vote,
  PlusCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Layers,
  ArrowRight,
  Filter,
  MessageSquare
} from "lucide-react";
import { VotingProgressBar } from "@/components/VotingProgressBar";

export default function ProposalsListPage() {
  const [proposals, setProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(d => { if (d.authenticated) setUser(d.user); })
      .catch(() => {});

    fetch("/api/proposals")
      .then(r => r.json())
      .then(data => setProposals(data.proposals || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = proposals.filter(p => {
    if (filter === "ALL") return true;
    return p.status === filter;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
            <Vote className="w-6 h-6 text-primary-600" />
            <span>Cooperative Proposals & Voting</span>
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            Democratic, one-member-one-vote governance powered by the LegitBlock blockchain.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/forum?category=proposal_idea"
            className="text-xs font-medium px-3 py-2 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition flex items-center gap-1.5"
          >
            <MessageSquare className="w-4 h-4 text-amber-700" />
            <span>Forum Ideas</span>
          </Link>

          <Link
            href="/proposals/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-500 text-neutral-950 font-bold text-xs sm:text-sm shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Draft New Proposal</span>
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-2 overflow-x-auto text-xs">
        {["ALL", "ACTIVE", "PASSED", "EXECUTED", "REJECTED"].map(status => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-3 py-1.5 rounded-lg font-semibold transition whitespace-nowrap ${
              filter === status
                ? "bg-neutral-900 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            {status === "ALL" ? "All Proposals" : status} ({
              status === "ALL"
                ? proposals.length
                : proposals.filter(p => p.status === status).length
            })
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-20 text-center text-neutral-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
          <p className="text-sm">Loading proposals from ledger...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-12 text-center text-neutral-500 space-y-3">
          <Vote className="w-10 h-10 text-neutral-400 mx-auto" />
          <div className="font-semibold text-neutral-800">No {filter !== "ALL" ? filter.toLowerCase() : ""} proposals found</div>
          <p className="text-xs max-w-sm mx-auto">
            Propose changes to our cooperative bylaws, services, or budget to begin democratic member voting.
          </p>
          <div className="pt-2">
            <Link
              href="/proposals/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 text-neutral-950 font-bold text-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create Proposal</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map(p => {
            const hasVoted = user && p.votes && p.votes[user.username];
            const isExecuted = p.status === "EXECUTED";
            const isPassed = p.status === "PASSED";
            const isActive = p.status === "ACTIVE";

            return (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-neutral-200 shadow-sm p-5 space-y-4 hover:border-primary-300 transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${
                        isActive
                          ? "bg-primary-100 text-primary-800"
                          : isExecuted
                          ? "bg-purple-100 text-purple-800"
                          : isPassed
                          ? "bg-primary-100 text-primary-800"
                          : "bg-neutral-100 text-neutral-700"
                      }`}>
                        {p.status}
                      </span>

                      <span className="text-xs text-neutral-500 font-mono">
                        Rule: {p.votingRule?.name || "Simple Majority"}
                      </span>

                      {p.linkedForumThread && (
                        <Link
                          href={`/forum/${p.linkedForumThread.id}`}
                          className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition flex items-center gap-1"
                        >
                          <MessageSquare className="w-3 h-3 text-amber-600" />
                          <span>Origin Forum Thread ({p.linkedForumThread.repliesCount} comments)</span>
                        </Link>
                      )}

                      {isExecuted && p.executedBlockIndex !== undefined && (
                        <span className="text-[11px] text-purple-700 font-mono flex items-center gap-1">
                          <Layers className="w-3 h-3" /> Block #{p.executedBlockIndex}
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/proposals/${p.id}`}
                      className="text-lg font-bold text-neutral-900 hover:text-primary-700 transition block"
                    >
                      {p.title}
                    </Link>

                    <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                      {p.description}
                    </p>
                  </div>

                  <div className="text-right flex-shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    {hasVoted ? (
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 font-medium border border-primary-200">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Voted: {hasVoted.decision}
                      </span>
                    ) : isActive ? (
                      <Link
                        href={`/proposals/${p.id}`}
                        className="inline-flex items-center gap-1 bg-primary-600 hover:bg-primary-500 text-neutral-950 font-bold px-3.5 py-1.5 rounded-lg text-xs shadow-sm transition"
                      >
                        <span>Cast Vote</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : (
                      <span className="text-xs text-neutral-400 font-medium">Voting Concluded</span>
                    )}

                    <Link
                      href={`/proposals/${p.id}`}
                      className="text-xs text-neutral-500 hover:text-primary-700 font-medium sm:mt-1 flex items-center gap-1"
                    >
                      <span>Details & Diff</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>

                {/* Progress bar */}
                {p.tally && <VotingProgressBar tally={p.tally} votingRule={p.votingRule} />}

                <div className="flex items-center justify-between text-xs text-neutral-500 pt-2 border-t border-neutral-100">
                  <div className="flex items-center gap-3">
                    <span>Proposed by: <strong className="text-neutral-700">{p.proposer?.name || p.proposer?.id}</strong></span>
                    {p.targetDocumentTitle && (
                      <span className="hidden sm:inline text-neutral-400">
                        Amends: <em className="text-neutral-600">{p.targetDocumentTitle}</em>
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-neutral-400">
                    Created: {new Date(p.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
