"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Vote,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  MinusCircle,
  FileText,
  Layers,
  MessageSquare,
  AlertCircle,
  Check,
  Sparkles,
  ShieldCheck
} from "lucide-react";
import { VotingProgressBar } from "@/components/VotingProgressBar";
import { DiffViewer } from "@/components/DiffViewer";

export default function ProposalDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [data, setData] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const fetchProposal = useCallback(() => {
    Promise.all([
      fetch(`/api/proposals/${id}`).then(r => r.json()),
      fetch("/api/auth/me").then(r => r.json()).catch(() => ({ authenticated: false, user: null }))
    ])
      .then(([propData, authData]) => {
        setData(propData);
        if (authData.authenticated) setUser(authData.user);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchProposal();
  }, [fetchProposal]);

  const handleVote = async (decision: "APPROVE" | "REJECT" | "ABSTAIN") => {
    if (!user) {
      router.push("/login");
      return;
    }

    setVoting(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/proposals/${id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision })
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to submit vote");

      setMessage({ text: `Your vote of ${decision} was successfully recorded!`, type: "success" });
      fetchProposal();
    } catch (err: any) {
      setMessage({ text: err.message, type: "error" });
    } finally {
      setVoting(false);
    }
  };

  const handleExecute = async () => {
    setExecuting(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/proposals/${id}/execute`, {
        method: "POST"
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to execute proposal");

      setMessage({
        text: `Proposal ratified and successfully committed to Blockchain Block #${resData.blockHeight}!`,
        type: "success"
      });
      fetchProposal();
    } catch (err: any) {
      setMessage({ text: err.message, type: "error" });
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-neutral-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
        <p className="text-sm">Loading proposal and diff from ledger...</p>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="bg-white p-8 rounded-xl border border-neutral-200 text-center space-y-4 max-w-md mx-auto my-12">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-neutral-800">Proposal Not Found</h2>
        <p className="text-xs text-neutral-600">The requested proposal does not exist on this blockchain ledger.</p>
        <Link
          href="/proposals"
          className="inline-flex items-center gap-1 text-xs font-semibold px-4 py-2 rounded bg-primary-800 hover:bg-primary-700 text-white transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Proposals
        </Link>
      </div>
    );
  }

  const { proposal, tally, targetDocument, diff, linkedForumThread } = data;
  const userVote = user && proposal.votes && proposal.votes[user.username];
  const isExecuted = proposal.status === "EXECUTED";
  const canExecute = (proposal.status === "PASSED" || (tally?.isApproved && tally?.isQuorumMet)) && !isExecuted;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back button */}
      <Link
        href="/proposals"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to All Proposals</span>
      </Link>

      {/* Origin Forum Banner */}
      {linkedForumThread && (
        <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-200/60 flex items-center justify-center flex-shrink-0 text-amber-800">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold block text-amber-900">Originated in Member Forum Discussion</span>
              <span className="text-amber-800 line-clamp-1">{linkedForumThread.title}</span>
            </div>
          </div>
          <Link
            href={`/forum/${linkedForumThread.id}`}
            className="inline-flex items-center gap-1 font-bold text-amber-900 hover:text-amber-700 bg-amber-200/70 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition self-start sm:self-auto"
          >
            <span>View Member Debate</span>
            <span>→</span>
          </Link>
        </div>
      )}

      {/* Success/Error Alerts */}
      {message && (
        <div className={`p-4 rounded-xl text-xs font-medium flex items-center gap-2 ${
          message.type === "success"
            ? "bg-primary-50 text-primary-900 border border-primary-200"
            : "bg-rose-50 text-rose-900 border border-rose-200"
        }`}>
          {message.type === "success" ? <Check className="w-4 h-4 text-primary-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Main Proposal Header Card */}
      <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${
              proposal.status === "ACTIVE"
                ? "bg-primary-100 text-primary-800"
                : isExecuted
                ? "bg-purple-100 text-purple-800"
                : proposal.status === "PASSED"
                ? "bg-primary-100 text-primary-800"
                : "bg-neutral-100 text-neutral-700"
            }`}>
              {proposal.status}
            </span>

            <span className="text-xs text-neutral-500 font-mono">
              Voting Rule: {proposal.votingRule?.name || "Simple Majority"}
            </span>

            {isExecuted && proposal.executedBlockIndex !== undefined && (
              <span className="text-xs text-purple-700 font-mono flex items-center gap-1 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                <Layers className="w-3.5 h-3.5" /> Committed to Block #{proposal.executedBlockIndex}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
            {proposal.title}
          </h1>

          <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-3 pt-1">
            <span>Proposed by: <strong className="text-neutral-800">{proposal.proposer?.name || proposal.proposer?.id}</strong></span>
            <span>•</span>
            <span>Created: {new Date(proposal.createdAt).toLocaleDateString()}</span>
            {targetDocument && (
              <>
                <span>•</span>
                <span>Amends Document: <strong className="text-neutral-800">{targetDocument.title}</strong></span>
              </>
            )}
          </div>
        </div>

        {/* Description */}
        <div className="p-4 bg-neutral-50 rounded-xl border border-neutral-200/80 text-xs sm:text-sm text-neutral-700 leading-relaxed whitespace-pre-wrap">
          {proposal.description}
        </div>

        {/* Live Voting Progress */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">Democratic Voting Tally</h2>
          {tally && <VotingProgressBar tally={tally} votingRule={proposal.votingRule} />}
        </div>

        {/* Interactive Voting Actions */}
        <div className="p-5 bg-gradient-to-br from-neutral-900 to-neutral-800 text-white rounded-xl shadow space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Vote className="w-4 h-4 text-primary-400" />
                <span>Cast Your Democratic Cooperative Vote</span>
              </h3>
              <p className="text-xs text-neutral-300 mt-0.5">
                Every verified LDAP cooperative member holds exactly one voting share.
              </p>
            </div>

            {userVote && (
              <div className="text-xs px-3 py-1 rounded-full bg-primary-500/20 text-primary-300 font-medium border border-primary-500/30 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary-400" />
                <span>You Voted: <strong>{userVote.decision}</strong></span>
              </div>
            )}
          </div>

          {!user ? (
            <div className="flex items-center justify-between p-3 bg-neutral-800/80 rounded-lg text-xs text-neutral-300 border border-neutral-700">
              <span>Sign in with your LDAP account to participate in this vote.</span>
              <Link
                href="/login"
                className="bg-primary-500 hover:bg-primary-400 text-white font-bold px-3 py-1 rounded-md transition"
              >
                Sign In
              </Link>
            </div>
          ) : isExecuted ? (
            <div className="text-xs text-neutral-400 bg-neutral-800/50 p-3 rounded-lg border border-neutral-700/60">
              This proposal has been officially executed and ratified onto the LegitBlock blockchain. Voting is closed.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 pt-1">
              <button
                type="button"
                disabled={voting}
                onClick={() => handleVote("APPROVE")}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition shadow ${
                  userVote?.decision === "APPROVE"
                    ? "bg-primary-500 text-white ring-2 ring-primary-400 ring-offset-2 ring-offset-neutral-900"
                    : "bg-primary-600 hover:bg-primary-500 text-white"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Vote YES</span>
              </button>

              <button
                type="button"
                disabled={voting}
                onClick={() => handleVote("REJECT")}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition shadow ${
                  userVote?.decision === "REJECT"
                    ? "bg-rose-500 text-white ring-2 ring-rose-400 ring-offset-2 ring-offset-neutral-900"
                    : "bg-rose-600 hover:bg-rose-500 text-white"
                }`}
              >
                <XCircle className="w-4 h-4" />
                <span>Vote NO</span>
              </button>

              <button
                type="button"
                disabled={voting}
                onClick={() => handleVote("ABSTAIN")}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition shadow ${
                  userVote?.decision === "ABSTAIN"
                    ? "bg-neutral-600 text-white ring-2 ring-neutral-400 ring-offset-2 ring-offset-neutral-900"
                    : "bg-neutral-700 hover:bg-neutral-600 text-neutral-200"
                }`}
              >
                <MinusCircle className="w-4 h-4" />
                <span>Abstain</span>
              </button>
            </div>
          )}

          {/* Ratification Button (when passed) */}
          {canExecute && (
            <div className="pt-3 border-t border-neutral-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-primary-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary-400" />
                <span>Proposal has met quorum & passing threshold! Ready to ratify into blockchain.</span>
              </div>
              <button
                onClick={handleExecute}
                disabled={executing}
                className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2 rounded-lg text-xs transition flex items-center justify-center gap-1.5 shadow"
              >
                <Layers className="w-4 h-4" />
                <span>{executing ? "Minting Block..." : "Ratify & Commit to Blockchain"}</span>
              </button>
            </div>
          )}
        </div>

        {/* Proposed Document Text / Diff Viewer */}
        {(diff || proposal.documentData?.content) && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-neutral-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-neutral-500" />
                <span>Proposed Document Changes & Cryptographic Diff</span>
              </h2>
              {targetDocument && (
                <span className="text-xs text-neutral-500 font-mono">
                  Base: {targetDocument.title} (v{targetDocument.version})
                </span>
              )}
            </div>

            {diff ? (
              <DiffViewer diffLines={diff.lines} diffText={diff.unifiedDiff} />
            ) : (
              <div className="font-mono text-xs bg-neutral-900 text-neutral-100 rounded-lg p-4 overflow-x-auto border border-neutral-800">
                <pre>{proposal.documentData?.content}</pre>
              </div>
            )}
          </div>
        )}

        {/* Member Votes Breakdown Roster */}
        <div className="space-y-3 pt-2">
          <h2 className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">
            Cooperative Member Vote Audit Roster ({Object.keys(proposal.votes || {}).length} Cast)
          </h2>

          <div className="bg-neutral-50 rounded-xl border border-neutral-200 overflow-hidden divide-y divide-neutral-200 text-xs">
            {Object.values(proposal.votes || {}).length === 0 ? (
              <div className="p-4 text-center text-neutral-400 italic">No votes cast yet.</div>
            ) : (
              Object.values(proposal.votes as Record<string, any>).map(v => (
                <div key={v.voterId} className="p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-900">{v.voterName}</span>
                    <span className="text-[11px] text-neutral-400 font-mono">({v.voterId})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                      v.decision === "APPROVE"
                        ? "bg-primary-100 text-primary-800"
                        : v.decision === "REJECT"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-neutral-200 text-neutral-700"
                    }`}>
                      {v.decision}
                    </span>
                    <span className="text-[10px] text-neutral-400">
                      {new Date(v.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
