"use client";

import React from "react";
import { CheckCircle2, XCircle, MinusCircle, Users } from "lucide-react";

interface VotingProgressBarProps {
  tally: {
    totalEligible: number;
    total: number;
    approve: number;
    reject: number;
    abstain: number;
    quorumMet?: boolean;
    thresholdMet?: boolean;
    passed?: boolean;
    reason?: string;
  };
  votingRule?: {
    name?: string;
    quorumPercentage?: number;
    passingThresholdPercentage?: number;
  };
}

export function VotingProgressBar({ tally, votingRule }: VotingProgressBarProps) {
  const eligible = tally.totalEligible || 1;
  const quorumTarget = votingRule?.quorumPercentage ?? 50;
  const passingTarget = votingRule?.passingThresholdPercentage ?? 50.01;

  const participationPct = ((tally.total / eligible) * 100).toFixed(1);
  const decidingVotes = tally.approve + tally.reject;
  const approvalPct = decidingVotes > 0 ? ((tally.approve / decidingVotes) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-4 bg-neutral-50 border border-neutral-200 rounded-lg p-4">
      {/* Participation & Quorum */}
      <div>
        <div className="flex justify-between text-xs font-medium text-neutral-700 mb-1">
          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-neutral-500" />
            Coop Member Quorum: {tally.total} of {eligible} voted ({participationPct}%)
          </span>
          <span className={tally.quorumMet ? "text-primary-700 font-semibold" : "text-amber-700"}>
            Required: {quorumTarget}% {tally.quorumMet ? "✓ Met" : "Pending"}
          </span>
        </div>
        <div className="w-full bg-neutral-200 rounded-full h-2.5 overflow-hidden">
          <div
            className={`h-2.5 transition-all duration-500 ${tally.quorumMet ? "bg-primary-500" : "bg-amber-500"}`}
            style={{ width: `${Math.min(parseFloat(participationPct), 100)}%` }}
          />
        </div>
      </div>

      {/* Approval vs Rejection Bar */}
      <div>
        <div className="flex justify-between text-xs font-medium text-neutral-700 mb-1">
          <span>
            Approval Rate: <strong className="text-neutral-900">{approvalPct}%</strong>
          </span>
          <span className={tally.thresholdMet ? "text-primary-700 font-semibold" : "text-neutral-600"}>
            Passing Threshold: {passingTarget}%
          </span>
        </div>
        <div className="w-full bg-neutral-200 rounded-full h-3 overflow-hidden flex">
          <div
            className="bg-primary-500 h-3 transition-all duration-500"
            style={{ width: `${Math.min(parseFloat(approvalPct), 100)}%` }}
            title={`Approve: ${tally.approve}`}
          />
          <div
            className="bg-rose-500 h-3 transition-all duration-500"
            style={{ width: `${decidingVotes > 0 ? (tally.reject / decidingVotes) * 100 : 0}%` }}
            title={`Reject: ${tally.reject}`}
          />
        </div>
      </div>

      {/* Breakdown Badges */}
      <div className="flex items-center justify-between pt-2 border-t border-neutral-200 text-xs text-neutral-600">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1 text-primary-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" /> Approve (Yes): {tally.approve}
          </span>
          <span className="flex items-center gap-1 text-rose-700 font-medium">
            <XCircle className="w-3.5 h-3.5" /> Reject (No): {tally.reject}
          </span>
          <span className="flex items-center gap-1 text-neutral-500">
            <MinusCircle className="w-3.5 h-3.5" /> Abstain: {tally.abstain}
          </span>
        </div>
        {tally.reason && (
          <span className="italic text-neutral-500 max-w-xs truncate" title={tally.reason}>
            {tally.reason}
          </span>
        )}
      </div>
    </div>
  );
}
