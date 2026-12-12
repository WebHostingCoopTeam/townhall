"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FileText, ArrowLeft, Layers, PlusCircle, AlertCircle, Clock } from "lucide-react";

export default function DocumentDetailPage() {
  const params = useParams();
  const id = params?.id as string;

  const [document, setDocument] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/documents/${id}`).then(r => r.json()),
      fetch(`/api/documents/${id}/history`).then(r => r.json()).catch(() => ({ history: [] }))
    ])
      .then(([docData, histData]) => {
        if (docData.document) setDocument(docData.document);
        setHistory(histData.history || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="py-24 text-center text-neutral-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
        <p className="text-sm">Reconstructing document state from blockchain...</p>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="bg-white p-8 rounded-xl border border-neutral-200 text-center space-y-4 max-w-md mx-auto my-12">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-neutral-800">Document Not Found</h2>
        <Link
          href="/documents"
          className="inline-flex items-center gap-1 text-xs font-semibold px-4 py-2 rounded bg-primary-800 hover:bg-primary-700 text-white transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Documents
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Link
        href="/documents"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Documents</span>
      </Link>

      <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-100 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-700">
                {document.category}
              </span>
              <span className="text-xs text-neutral-500 font-mono">
                Version {document.version}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
              {document.title}
            </h1>
          </div>

          <Link
            href={`/proposals/new`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-500 text-neutral-950 font-bold text-xs shadow transition flex-shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Propose Amendment</span>
          </Link>
        </div>

        {/* Content Body */}
        <div className="font-mono text-xs sm:text-sm bg-neutral-900 text-neutral-100 p-6 rounded-xl border border-neutral-800 leading-relaxed overflow-x-auto whitespace-pre-wrap">
          {document.content}
        </div>

        {/* Blockchain History Audit */}
        <div className="space-y-3 pt-2">
          <h2 className="text-xs font-bold text-neutral-700 uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary-600" />
            <span>Blockchain Revision Audit Trail ({history.length} Revisions)</span>
          </h2>

          <div className="bg-neutral-50 rounded-xl border border-neutral-200 overflow-hidden divide-y divide-neutral-200 text-xs">
            {history.map((rev, idx) => (
              <div key={idx} className="p-3.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-neutral-900 flex items-center gap-2">
                    <span>Version {rev.version}</span>
                    <span className="text-[10px] text-neutral-500 font-mono">Block #{rev.blockIndex}</span>
                  </div>
                  <div className="text-[11px] text-neutral-400 font-mono mt-0.5">
                    Hash: {rev.hash ? rev.hash.substring(0, 16) : "Genesis"}...
                  </div>
                </div>

                <div className="text-[11px] text-neutral-500">
                  {new Date(rev.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
