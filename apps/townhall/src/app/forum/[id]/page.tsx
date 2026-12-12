"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  MessageSquare,
  ArrowLeft,
  ThumbsUp,
  HelpCircle,
  Lightbulb,
  CheckCircle2,
  Vote,
  Sparkles,
  Send,
  User,
  ShieldCheck,
  Share2,
  Check,
  AlertCircle
} from "lucide-react";

export default function ForumThreadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [thread, setThread] = useState<any>(null);
  const [linkedProposal, setLinkedProposal] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [replyContent, setReplyContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [submittingReply, setSubmittingReply] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const fetchThread = useCallback(() => {
    Promise.all([
      fetch(`/api/forum/threads/${id}`).then(r => r.json()),
      fetch("/api/auth/me").then(r => r.json()).catch(() => ({ authenticated: false, user: null }))
    ])
      .then(([threadData, authData]) => {
        if (threadData?.thread) {
          setThread(threadData.thread);
          setLinkedProposal(threadData.linkedProposal);
        }
        if (authData.authenticated) setUser(authData.user);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchThread();
  }, [fetchThread]);

  const handleThreadUpvote = async () => {
    try {
      const res = await fetch(`/api/forum/threads/${id}/upvote`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setThread((prev: any) => ({
          ...prev,
          upvotes: data.upvotes
        }));
      }
    } catch (err) {
      console.error("Failed to upvote thread:", err);
    }
  };

  const handleReplyUpvote = async (replyId: string) => {
    try {
      const res = await fetch(`/api/forum/threads/${id}/replies/${replyId}/upvote`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setThread((prev: any) => ({
          ...prev,
          replies: prev.replies.map((r: any) => r.id === replyId ? { ...r, upvotes: data.upvotes } : r)
        }));
      }
    } catch (err) {
      console.error("Failed to upvote reply:", err);
    }
  };

  const handleAcceptAnswer = async (replyId: string) => {
    try {
      const res = await fetch(`/api/forum/threads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accept_answer", replyId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to accept answer");

      setThread(data.thread);
      setMessage({ text: "Marked as accepted solution!", type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message, type: "error" });
    }
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyContent.trim()) return;

    if (!user) {
      router.push("/login");
      return;
    }

    setSubmittingReply(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/forum/threads/${id}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyContent })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to post reply");

      setReplyContent("");
      fetchThread();
      setMessage({ text: "Your reply has been posted!", type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message, type: "error" });
    } finally {
      setSubmittingReply(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-neutral-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600 mb-2"></div>
        <p className="text-sm">Loading discussion thread...</p>
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="bg-white p-8 rounded-xl border border-neutral-200 text-center space-y-4 max-w-md mx-auto my-12">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-neutral-800">Thread Not Found</h2>
        <p className="text-xs text-neutral-600">This discussion thread does not exist or has been removed.</p>
        <Link
          href="/forum"
          className="inline-flex items-center gap-1 text-xs font-semibold px-4 py-2 rounded bg-primary-800 hover:bg-primary-700 text-white transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Forum
        </Link>
      </div>
    );
  }

  const isIdea = thread.category === "proposal_idea";
  const isHelp = thread.category === "help";
  const isPromoted = thread.status === "promoted_to_proposal";
  const isAuthor = user && user.username === thread.author?.username;
  const hasUpvotedThread = user && thread.upvotes?.includes(user.username);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back button */}
      <Link
        href="/forum"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Forum Discussions</span>
      </Link>

      {/* Promoted to Blockchain Proposal Banner */}
      {isPromoted && (
        <div className="bg-gradient-to-r from-primary-800 to-primary-500 text-white rounded-xl p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0 border border-white/25">
              <Vote className="w-6 h-6 text-accent-300" />
            </div>
            <div>
              <div className="font-bold text-sm text-accent-300 flex items-center gap-1.5">
                <span>Promoted to Official LegitBlock Blockchain Proposal!</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary-500 text-white font-bold">
                  {linkedProposal ? linkedProposal.status : "ACTIVE"}
                </span>
              </div>
              <p className="text-xs text-primary-50 mt-0.5">
                This discussion reached community consensus and is now an active proposal on the cryptographic ledger.
              </p>
            </div>
          </div>

          <Link
            href={`/proposals/${thread.linkedProposalId}`}
            className="inline-flex items-center gap-1.5 bg-primary-400 hover:bg-primary-300 text-white font-bold px-4 py-2 rounded-lg text-xs transition shadow flex-shrink-0"
          >
            <span>Cast Your Vote on Ledger</span>
            <span>→</span>
          </Link>
        </div>
      )}

      {/* Alert Messages */}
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

      {/* Thread Content Card */}
      <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${
              isIdea
                ? "bg-amber-100 text-amber-900 border border-amber-200"
                : isHelp
                ? "bg-primary-100 text-primary-900 border border-primary-200"
                : "bg-neutral-100 text-neutral-800 border border-neutral-200"
            }`}>
              {isIdea ? "Proposal Idea" : isHelp ? "Help & Support" : "General"}
            </span>

            {thread.status === "solved" && (
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-primary-100 text-primary-800 border border-primary-200 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Solved
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 leading-snug">
            {thread.title}
          </h1>

          {/* Author Metadata */}
          <div className="flex items-center gap-3 pt-2 text-xs text-neutral-500">
            <div className="w-8 h-8 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-700 font-bold">
              {thread.author?.name ? thread.author.name[0] : "U"}
            </div>
            <div>
              <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <span>{thread.author?.name || thread.author?.username}</span>
                <span className="text-[11px] px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-600 font-normal">
                  {thread.author?.title || thread.author?.role || "Member"}
                </span>
              </div>
              <div className="text-[11px] text-neutral-400">
                Posted {new Date(thread.createdAt).toLocaleDateString()} at {new Date(thread.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="prose prose-slate max-w-none text-sm leading-relaxed text-neutral-800 whitespace-pre-wrap pt-2">
          {thread.content}
        </div>

        {/* Tags */}
        {thread.tags && thread.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2">
            {thread.tags.map((tg: string) => (
              <span
                key={tg}
                className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-xs font-medium"
              >
                #{tg}
              </span>
            ))}
          </div>
        )}

        {/* Action Bar: Upvote + Promote to Proposal */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-neutral-100">
          <button
            onClick={handleThreadUpvote}
            aria-pressed={Boolean(hasUpvotedThread)}
            aria-label="Upvote thread"
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition border ${
              hasUpvotedThread
                ? "bg-amber-50 text-amber-900 border-amber-300 shadow-sm"
                : "bg-white text-neutral-700 hover:bg-neutral-50 border-neutral-200"
            }`}
          >
            <ThumbsUp className={`w-4 h-4 ${hasUpvotedThread ? "text-amber-600 fill-amber-600" : "text-neutral-400"}`} />
            <span>Support This Discussion ({thread.upvotes?.length || 0})</span>
          </button>

          {/* Promotion Button for Ideas */}
          {!isPromoted && (
            <Link
              href={`/proposals/new?fromThreadId=${thread.id}`}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-primary-600 to-primary-600 hover:from-primary-500 hover:to-primary-500 text-white font-bold px-4 py-2 rounded-lg text-xs shadow transition"
            >
              <Vote className="w-4 h-4 text-primary-200" />
              <span>Promote to Formal Coop Proposal →</span>
            </Link>
          )}
        </div>
      </div>

      {/* Replies Section */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-neutral-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-amber-600" />
            <span>Community Replies & Debate ({thread.replies?.length || 0})</span>
          </h2>
        </div>

        {thread.replies?.length === 0 ? (
          <div className="bg-white rounded-xl border border-neutral-200 p-8 text-center text-neutral-500 text-xs italic">
            No replies yet. Be the first to share your perspective or offer help!
          </div>
        ) : (
          <div className="space-y-3">
            {thread.replies.map((reply: any) => {
              const hasUpvotedReply = user && reply.upvotes?.includes(user.username);
              const isAccepted = reply.isAcceptedAnswer;

              return (
                <div
                  key={reply.id}
                  className={`bg-white rounded-xl border p-5 space-y-3 transition ${
                    isAccepted ? "border-primary-500 ring-1 ring-primary-500 bg-primary-50/20" : "border-neutral-200 shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-700 text-xs font-bold">
                        {reply.author?.name ? reply.author.name[0] : "U"}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                          <span>{reply.author?.name || reply.author?.username}</span>
                          <span className="text-[10px] text-neutral-500 font-normal">
                            ({reply.author?.title || reply.author?.role || "Member"})
                          </span>
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          {new Date(reply.createdAt).toLocaleDateString()} at {new Date(reply.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>

                    {/* Accepted Answer Badge or Action */}
                    {isAccepted ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-primary-100 text-primary-800 border border-primary-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-primary-600" />
                        <span>Accepted Solution</span>
                      </span>
                    ) : isHelp && isAuthor ? (
                      <button
                        onClick={() => handleAcceptAnswer(reply.id)}
                        className="text-[11px] text-neutral-500 hover:text-primary-700 font-medium px-2 py-1 rounded border border-neutral-200 hover:border-primary-300 transition"
                      >
                        Mark as Solution
                      </button>
                    ) : null}
                  </div>

                  <div className="text-xs sm:text-sm text-neutral-800 leading-relaxed whitespace-pre-wrap">
                    {reply.content}
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                    <button
                      onClick={() => handleReplyUpvote(reply.id)}
                      aria-pressed={Boolean(hasUpvotedReply)}
                      aria-label="Upvote reply"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition ${
                        hasUpvotedReply
                          ? "text-amber-700 bg-amber-50"
                          : "text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100"
                      }`}
                    >
                      <ThumbsUp className={`w-3 h-3 ${hasUpvotedReply ? "fill-amber-600 text-amber-600" : ""}`} />
                      <span>{reply.upvotes?.length || 0} Helpful</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Reply Form */}
        <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 space-y-4">
          <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
            Add Your Reply / Perspective
          </h3>

          {!user ? (
            <div className="p-4 bg-neutral-50 rounded-lg border border-neutral-200 text-xs text-neutral-600 flex items-center justify-between">
              <span>Sign in with your LDAP account to reply and help out members.</span>
              <Link
                href="/login"
                className="bg-primary-600 hover:bg-primary-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition"
              >
                LDAP Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleReplySubmit} className="space-y-3">
              <div className="text-xs text-neutral-500 flex items-center gap-1">
                <span>Replying as:</span>
                <strong className="text-neutral-800">{user.name || user.username}</strong>
                <span className="text-[11px] text-neutral-400">({user.title || user.role})</span>
              </div>

              <textarea
                rows={4}
                required
                value={replyContent}
                onChange={e => setReplyContent(e.target.value)}
                placeholder="Share your thoughts, suggestions, or technical guidance..."
                className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingReply}
                  className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-4 py-2 rounded-lg text-xs transition flex items-center gap-1.5 shadow"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingReply ? "Posting Reply..." : "Post Reply"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
