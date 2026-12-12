"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, ArrowRight, Clock, Layers, PlusCircle } from "lucide-react";

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/documents")
      .then(r => r.json())
      .then(data => setDocuments(data.documents || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-primary-600" />
            <span>Cooperative Bylaws & Governing Documents</span>
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            Reconstructed live from the LegitBlock blockchain history. Every clause is cryptographically audited.
          </p>
        </div>

        <Link
          href="/proposals/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-500 text-neutral-950 font-bold text-xs sm:text-sm shadow-sm transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Propose Bylaw Amendment</span>
        </Link>
      </div>

      {loading ? (
        <div className="py-20 text-center text-neutral-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
          <p className="text-sm">Reconstructing documents from ledger...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map(doc => (
            <div
              key={doc.id}
              className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 space-y-4 hover:border-primary-300 transition flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-700">
                    {doc.category}
                  </span>
                  <span className="text-xs text-neutral-400 font-mono">
                    Version {doc.version}
                  </span>
                </div>

                <Link
                  href={`/documents/${doc.id}`}
                  className="text-lg font-bold text-neutral-900 hover:text-primary-700 transition block"
                >
                  {doc.title}
                </Link>

                <p className="text-xs text-neutral-500 line-clamp-3 font-mono leading-relaxed bg-neutral-50 p-2.5 rounded-lg border border-neutral-100">
                  {doc.content}
                </p>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                <span className="text-neutral-400 font-mono text-[11px]">
                  Hash: {doc.hash ? `${doc.hash.substring(0, 10)}...` : "Genesis"}
                </span>

                <Link
                  href={`/documents/${doc.id}`}
                  className="font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1"
                >
                  <span>Read Document</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
