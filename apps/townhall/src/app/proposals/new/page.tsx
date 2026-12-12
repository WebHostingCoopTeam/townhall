"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Vote, ArrowLeft, FileText, MessageSquare, AlertCircle, Sparkles } from "lucide-react";

function NewProposalForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromThreadId = searchParams.get("fromThreadId");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("AMENDMENT");
  const [targetDocumentId, setTargetDocumentId] = useState("");
  const [proposedContent, setProposedContent] = useState("");
  const [votingRuleType, setVotingRuleType] = useState("SIMPLE_MAJORITY");

  const [documents, setDocuments] = useState<any[]>([]);
  const [linkedThread, setLinkedThread] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/documents").then(r => r.json()).catch(() => ({ documents: [] })),
      fromThreadId ? fetch(`/api/forum/threads/${fromThreadId}`).then(r => r.json()).catch(() => null) : Promise.resolve(null)
    ])
      .then(([docsData, threadData]) => {
        const docs = docsData.documents || [];
        setDocuments(docs);
        if (docs.length > 0) {
          setTargetDocumentId(docs[0].id);
          setProposedContent(docs[0].content || "");
        }

        if (threadData?.thread) {
          const t = threadData.thread;
          setLinkedThread(t);
          setTitle(t.title.replace(/^Proposal Idea:\s*/i, ""));
          setDescription(
            `${t.content}\n\n---\n*Promoted from Member Forum Discussion: "${t.title}" by ${t.author?.name || t.author?.username}.*`
          );
        }
      })
      .finally(() => setLoading(false));
  }, [fromThreadId]);

  const handleDocChange = (docId: string) => {
    setTargetDocumentId(docId);
    const doc = documents.find(d => d.id === docId);
    if (doc) {
      setProposedContent(doc.content || "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const targetDoc = documents.find(d => d.id === targetDocumentId);

      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          type,
          targetDocumentId: type === "AMENDMENT" ? targetDocumentId : null,
          targetDocumentTitle: type === "AMENDMENT" && targetDoc ? targetDoc.title : null,
          documentData: {
            title: targetDoc ? targetDoc.title : title,
            category: targetDoc ? targetDoc.category : "governance",
            version: targetDoc ? `${(parseFloat(targetDoc.version || "1.0") + 0.1).toFixed(1)}` : "1.0",
            content: proposedContent
          },
          votingRuleType,
          fromThreadId: fromThreadId || null
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create proposal");

      router.push(`/proposals/${data.proposal.id}`);
    } catch (err: any) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-neutral-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
        <p className="text-sm">Preparing proposal form and loading cooperative documents...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/proposals"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Proposals</span>
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
          <Vote className="w-6 h-6 text-primary-600" />
          <span>Draft Cooperative Proposal</span>
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600">
          Submit a formal proposed change to the cooperative bylaws, policies, or operational decisions for member voting.
        </p>
      </div>

      {linkedThread && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-3">
          <MessageSquare className="w-4 h-4 text-amber-700 mt-0.5 flex-shrink-0" />
          <div>
            <span className="font-bold text-amber-900">Promoting Forum Discussion to Formal Proposal</span>
            <p className="text-amber-800 mt-0.5">
              This proposal will be automatically linked to forum thread <strong>&quot;{linkedThread.title}&quot;</strong>. Community members will be redirected from the discussion directly to cast their votes here once created!
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-6">
        {/* Proposal Title */}
        <div>
          <label htmlFor="proposal-field-1" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            Proposal Title *
          </label>
          <input id="proposal-field-1"
            type="text"
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Amendment 1.2: Green Hosting Server Standards"
            className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Proposal Type & Voting Rule */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="proposal-field-2" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
              Proposal Category
            </label>
            <select id="proposal-field-2"
              value={type}
              onChange={e => setType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
            >
              <option value="AMENDMENT">Amendment to Existing Bylaws</option>
              <option value="NEW_DOCUMENT">Enact New Policy / Agreement</option>
              <option value="MEMBER_ACTION">Cooperative Member Action / Budget</option>
              <option value="GOVERNANCE_RULE_CHANGE">Governance Rule Change</option>
            </select>
          </div>

          <div>
            <label htmlFor="proposal-field-3" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
              Voting Rule
            </label>
            <select id="proposal-field-3"
              value={votingRuleType}
              onChange={e => setVotingRuleType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
            >
              <option value="SIMPLE_MAJORITY">Simple Majority (&gt; 50% Approve, 50% Quorum)</option>
              <option value="SUPERMAJORITY_TWO_THIRDS">Two-Thirds Supermajority (66.7% Approve, 60% Quorum)</option>
              <option value="CONSENSUS">Consensus / Zero Objections</option>
              <option value="UNANIMOUS">Unanimous Consent (100% Approve)</option>
            </select>
          </div>
        </div>

        {/* Target Document (if amendment) */}
        {type === "AMENDMENT" && (
          <div>
            <label htmlFor="proposal-field-4" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
              Target Cooperative Document to Amend
            </label>
            <select id="proposal-field-4"
              value={targetDocumentId}
              onChange={e => handleDocChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
            >
              {documents.map(d => (
                <option key={d.id} value={d.id}>
                  {d.title} (v{d.version} • {d.category})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Rationale & Description */}
        <div>
          <label htmlFor="proposal-field-5" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            Rationale & Discussion Summary
          </label>
          <textarea id="proposal-field-5"
            rows={4}
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Explain why this change is necessary and summarize the community debate..."
            className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Proposed Document Text / Content */}
        <div>
          <label htmlFor="proposal-field-6" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-1">
            Full Proposed Document / Policy Content (Markdown)
          </label>
          <p className="text-[11px] text-neutral-500 mb-1.5">
            The LegitBlock blockchain diff engine will automatically calculate the exact line-by-line additions and deletions relative to the current version.
          </p>
          <textarea id="proposal-field-6"
            rows={10}
            value={proposedContent}
            onChange={e => setProposedContent(e.target.value)}
            className="w-full font-mono text-xs px-3.5 py-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-neutral-900 text-neutral-100"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-primary-600 hover:bg-primary-500 text-white font-bold py-3 rounded-lg text-sm transition flex items-center justify-center gap-2 shadow"
        >
          {submitting ? (
            <span>Publishing Proposal to LegitBlock Ledger...</span>
          ) : (
            <>
              <Vote className="w-4 h-4" />
              <span>Publish Proposal for Democratic Voting</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}

export default function NewProposalPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-neutral-500">Loading proposal form...</div>}>
      <NewProposalForm />
    </Suspense>
  );
}
