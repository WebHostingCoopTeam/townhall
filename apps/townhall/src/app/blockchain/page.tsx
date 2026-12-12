"use client";

import React, { useEffect, useState } from "react";
import {
  Layers,
  ShieldCheck,
  CheckCircle2,
  Clock,
  User,
  Hash,
  Database,
  ArrowRight,
  AlertCircle
} from "lucide-react";

export default function BlockchainExplorerPage() {
  const [blocks, setBlocks] = useState<any[]>([]);
  const [validation, setValidation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [validating, setValidating] = useState(false);

  const fetchBlocks = () => {
    fetch("/api/blockchain/blocks")
      .then(r => r.json())
      .then(data => setBlocks(data.blocks || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchBlocks();
    // Validate on load
    fetch("/api/blockchain/validate")
      .then(r => r.json())
      .then(setValidation)
      .catch(() => {});
  }, []);

  const handleValidateChain = async () => {
    setValidating(true);
    try {
      const res = await fetch("/api/blockchain/validate");
      const data = await res.json();
      setValidation(data);
    } catch (err) {
      console.error(err);
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-primary-600" />
            <span>LegitBlock Cryptographic Ledger</span>
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            Immutable blockchain recording all ratified cooperative bylaws, charter changes, and certified vote outcomes.
          </p>
        </div>

        <button
          onClick={handleValidateChain}
          disabled={validating}
          className="inline-flex items-center gap-2 bg-primary-800 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-lg text-xs shadow-sm transition"
        >
          <ShieldCheck className="w-4 h-4 text-primary-400" />
          <span>{validating ? "Verifying Hashes..." : "Verify Chain Integrity"}</span>
        </button>
      </div>

      {/* Chain Validation Badge */}
      {validation && (
        <div className={`p-4 rounded-xl text-xs font-medium flex items-center justify-between gap-3 border ${
          validation.isValid
            ? "bg-primary-50 text-primary-900 border-primary-200"
            : "bg-rose-50 text-rose-900 border-rose-200"
        }`}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className={`w-4 h-4 ${validation.isValid ? "text-primary-600" : "text-rose-600"}`} />
            <span>
              Cryptographic chain audit: <strong>{validation.isValid ? "100% Valid & Untampered" : "TAMPER DETECTED"}</strong> across {blocks.length} blocks.
            </span>
          </div>
          <span className="text-[11px] text-neutral-500 font-mono">
            SHA-256 Merkle Verification
          </span>
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-neutral-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
          <p className="text-sm">Reading blocks from ledger...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {blocks.map(block => (
            <div
              key={block.hash}
              className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6 space-y-4 hover:border-primary-300 transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-primary-100 text-primary-800 font-bold text-xs flex items-center justify-center font-mono">
                    #{block.index}
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                      <span>Block #{block.index}</span>
                      {block.index === 0 && (
                        <span className="px-2 py-0.5 rounded bg-primary-100 text-primary-800 text-[10px] font-bold">
                          Genesis Block
                        </span>
                      )}
                    </h2>
                    <span className="text-[11px] text-neutral-400">
                      Minted: {new Date(block.timestamp).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-neutral-400" />
                  <span>Validator: <strong className="text-neutral-700">{block.validator || "Genesis Authority"}</strong></span>
                </div>
              </div>

              {/* Hashes Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-200/80 space-y-1">
                  <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider block">
                    Block Hash (SHA-256)
                  </span>
                  <div className="font-mono text-[11px] text-neutral-800 break-all select-all">
                    {block.hash}
                  </div>
                </div>

                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-200/80 space-y-1">
                  <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider block">
                    Previous Hash
                  </span>
                  <div className="font-mono text-[11px] text-neutral-500 break-all select-all">
                    {block.previousHash}
                  </div>
                </div>
              </div>

              {/* Transactions / Documents / Proposals in block */}
              <div className="space-y-2 pt-1">
                <span className="text-xs font-semibold text-neutral-700 uppercase tracking-wider block">
                  Block Payload & Ratifications
                </span>

                {block.data?.proposal && (
                  <div className="p-3 bg-purple-50 border border-purple-200/80 rounded-lg text-xs space-y-1">
                    <div className="font-bold text-purple-950 flex items-center gap-1.5">
                      <span>Proposal Ratified: {block.data.proposal.title}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-200 text-purple-900 font-mono">
                        {block.data.proposal.id}
                      </span>
                    </div>
                    <p className="text-purple-900 text-[11px] leading-relaxed">
                      {block.data.proposal.description}
                    </p>
                  </div>
                )}

                {block.data?.documents && block.data.documents.length > 0 && (
                  <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-xs space-y-1">
                    <span className="font-semibold text-neutral-700 block">
                      Documents Enacted ({block.data.documents.length}):
                    </span>
                    <ul className="list-disc list-inside space-y-0.5 text-neutral-600 text-[11px]">
                      {block.data.documents.map((d: any) => (
                        <li key={d.id}>
                          <strong>{d.title}</strong> (v{d.version} • {d.category})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
