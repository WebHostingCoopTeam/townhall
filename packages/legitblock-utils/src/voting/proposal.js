import { randomUUID } from "node:crypto";
import { DefaultVotingRules, VotingRuleType, evaluateVotingRule } from "./votingRules.js";

export const ProposalType = {
  INITIAL_DOCUMENT: "INITIAL_DOCUMENT",
  NEW_DOCUMENT: "NEW_DOCUMENT",
  AMENDMENT: "AMENDMENT",
  REMOVE_DOCUMENT: "REMOVE_DOCUMENT",
  MEMBER_ACTION: "MEMBER_ACTION",
  GOVERNANCE_RULE_CHANGE: "GOVERNANCE_RULE_CHANGE"
};

export const ProposalStatus = {
  ACTIVE: "ACTIVE",
  PASSED: "PASSED",
  REJECTED: "REJECTED",
  EXECUTED: "EXECUTED",
  CANCELLED: "CANCELLED"
};

export const VoteDecision = {
  APPROVE: "APPROVE",
  REJECT: "REJECT",
  ABSTAIN: "ABSTAIN"
};

export class Proposal {
  constructor({
    id,
    type = ProposalType.AMENDMENT,
    title,
    description = "",
    proposer = { id: "system", name: "System" },
    targetDocumentId = null,
    targetDocumentTitle = null,
    documentData = {},
    votingRule = DefaultVotingRules[VotingRuleType.SIMPLE_MAJORITY],
    votes = {},
    status = ProposalStatus.ACTIVE,
    tally = null,
    createdAt = null,
    expiresAt = null,
    executedBlockIndex = null
  }) {
    this.id = id || "prop-" + randomUUID();
    if (!Object.values(ProposalType).includes(type)) {
      throw new Error("Invalid proposal type: " + type);
    }
    if (!title || typeof title !== "string" || !title.trim()) {
      throw new Error("Proposal title is required");
    }
    if (!Object.values(ProposalStatus).includes(status)) {
      throw new Error("Invalid proposal status: " + status);
    }
    this.type = type;
    this.title = title;
    this.description = description;
    this.proposer = proposer;
    this.targetDocumentId = targetDocumentId;
    this.targetDocumentTitle = targetDocumentTitle;
    this.documentData = documentData;
    this.votingRule = votingRule;
    // Null-prototype: a voterId of "__proto__" must be a normal key,
    // not a prototype mutation that silently drops the vote.
    this.votes = Object.assign(Object.create(null), votes && typeof votes === "object" ? votes : {});
    for (const [voterId, v] of Object.entries(this.votes)) {
      if (!v || !Object.values(VoteDecision).includes(v.decision)) delete this.votes[voterId];
    }
    this.status = status;
    this.createdAt = createdAt || new Date().toISOString();
    this.expiresAt = expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    this.executedBlockIndex = executedBlockIndex;
    this.tally = tally || this.calculateTally(1);
  }

  isExpired(now = new Date()) {
    return this.expiresAt && new Date(this.expiresAt).getTime() <= now.getTime();
  }

  castVote({ voterId, voterName, decision, signature = null }) {
    if (!voterId || typeof voterId !== "string") {
      throw new Error("Voter id is required");
    }
    if (this.status === ProposalStatus.EXECUTED || this.status === ProposalStatus.CANCELLED) {
      throw new Error("Cannot vote on proposal with status: " + this.status);
    }
    if (this.isExpired()) {
      throw new Error("Voting has closed: proposal expired at " + this.expiresAt);
    }
    if (!Object.values(VoteDecision).includes(decision)) {
      throw new Error("Invalid vote decision: " + decision + ". Must be APPROVE, REJECT, or ABSTAIN");
    }

    this.votes[voterId] = {
      voterId,
      voterName: voterName || voterId,
      decision,
      timestamp: new Date().toISOString(),
      signature
    };
  }

  calculateTally(totalEligibleMembers = 1, eligibleVoterIds = null) {
    let approve = 0;
    let reject = 0;
    let abstain = 0;

    for (const v of Object.values(this.votes)) {
      // When the eligible roster is known, ballots from anyone else
      // (e.g. Sybil votes recorded before authz existed) do not count.
      if (eligibleVoterIds && !eligibleVoterIds.has(v.voterId)) continue;
      if (v.decision === VoteDecision.APPROVE) approve++;
      else if (v.decision === VoteDecision.REJECT) reject++;
      else if (v.decision === VoteDecision.ABSTAIN) abstain++;
    }

    const totalCast = approve + reject + abstain;
    const evaluation = evaluateVotingRule(
      { totalEligible: totalEligibleMembers, totalCast, approve, reject, abstain },
      this.votingRule
    );

    this.tally = {
      totalEligible: totalEligibleMembers,
      total: totalCast,
      approve,
      reject,
      abstain,
      quorumMet: evaluation.quorumMet,
      thresholdMet: evaluation.thresholdMet,
      passed: evaluation.passed,
      reason: evaluation.reason
    };

    return this.tally;
  }

  updateStatus(totalEligibleMembers = 1, eligibleVoterIds = null) {
    if (this.status === ProposalStatus.EXECUTED || this.status === ProposalStatus.CANCELLED) {
      return this.status;
    }

    const tally = this.calculateTally(totalEligibleMembers, eligibleVoterIds);
    if (tally.passed) {
      this.status = ProposalStatus.PASSED;
    } else if (tally.total >= totalEligibleMembers && !tally.passed) {
      this.status = ProposalStatus.REJECTED;
    } else {
      this.status = ProposalStatus.ACTIVE;
    }
    return this.status;
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      title: this.title,
      description: this.description,
      proposer: this.proposer,
      targetDocumentId: this.targetDocumentId,
      targetDocumentTitle: this.targetDocumentTitle,
      documentData: this.documentData,
      votingRule: this.votingRule,
      votes: this.votes,
      status: this.status,
      tally: this.tally,
      createdAt: this.createdAt,
      expiresAt: this.expiresAt,
      executedBlockIndex: this.executedBlockIndex
    };
  }

  static fromJSON(json) {
    // Tolerate legacy rows written before type/status validation existed
    // rather than making the whole proposals file unloadable.
    const safe = { ...json };
    if (!Object.values(ProposalType).includes(safe.type)) safe.type = ProposalType.AMENDMENT;
    if (!Object.values(ProposalStatus).includes(safe.status)) safe.status = ProposalStatus.ACTIVE;
    if (!safe.title) safe.title = "(untitled proposal)";
    return new Proposal(safe);
  }
}
