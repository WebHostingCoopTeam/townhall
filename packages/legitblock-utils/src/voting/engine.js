import { Proposal, ProposalStatus, ProposalType } from "./proposal.js";
import { DefaultVotingRules, VotingRuleType } from "./votingRules.js";

/**
 * VotingEngine orchestrates proposals, vote casting, tallying,
 * and automatic blockchain recording upon ratified execution.
 */
export class VotingEngine {
  /**
   * @param {object} [options={}]
   * @param {Proposal[]} [options.proposals=[]]
   */
  constructor({ proposals = [] } = {}) {
    this.proposals = new Map();
    for (const p of proposals) {
      const prop = p instanceof Proposal ? p : Proposal.fromJSON(p);
      this.proposals.set(prop.id, prop);
    }
  }

  /**
   * Create a new proposal
   * @param {object} params
   * @returns {Proposal}
   */
  createProposal(params) {
    const proposal = new Proposal(params);
    if (this.proposals.has(proposal.id)) {
      throw new Error("Proposal already exists: " + proposal.id);
    }
    this.proposals.set(proposal.id, proposal);
    return proposal;
  }

  /**
   * Get proposal by ID
   * @param {string} proposalId
   * @returns {Proposal|null}
   */
  getProposal(proposalId) {
    return this.proposals.get(proposalId) || null;
  }

  /**
   * List all proposals
   * @param {object} [filter={}]
   * @returns {Proposal[]}
   */
  listProposals(filter = {}) {
    let list = Array.from(this.proposals.values());
    if (filter.status) {
      list = list.filter(p => p.status === filter.status);
    }
    if (filter.type) {
      list = list.filter(p => p.type === filter.type);
    }
    if (filter.targetDocumentId) {
      list = list.filter(p => p.targetDocumentId === filter.targetDocumentId);
    }
    // Return latest first
    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /**
   * Cast a vote on a proposal
   * @param {object} params
   * @param {string} params.proposalId
   * @param {string} params.voterId
   * @param {string} [params.voterName]
   * @param {"APPROVE"|"REJECT"|"ABSTAIN"} params.decision
   * @param {string} [params.signature]
   * @param {number} [params.totalEligibleMembers=1]
   * @param {Set<string>} [params.eligibleVoterIds] - when set, only these voters may vote/count
   * @returns {Proposal}
   */
  castVote({ proposalId, voterId, voterName, decision, signature = null, totalEligibleMembers = 1, eligibleVoterIds = null }) {
    const proposal = this.getProposal(proposalId);
    if (!proposal) {
      throw new Error("Proposal not found: " + proposalId);
    }
    if (eligibleVoterIds && !eligibleVoterIds.has(voterId)) {
      throw new Error("Voter is not an eligible cooperative member: " + voterId);
    }

    proposal.castVote({ voterId, voterName, decision, signature });
    proposal.updateStatus(totalEligibleMembers, eligibleVoterIds);
    return proposal;
  }

  /**
   * Execute an approved proposal and commit its ratified changes to the Blockchain!
   * @param {string} proposalId
   * @param {import("../blockchain/blockchain.js").Blockchain} blockchain
   * @param {string} [validator="system"]
   * @returns {{ proposal: Proposal, block: import("../blockchain/block.js").Block }}
   */
  executeProposal(proposalId, blockchain, validator = "system") {
    const proposal = this.getProposal(proposalId);
    if (!proposal) {
      throw new Error("Proposal not found: " + proposalId);
    }

    // Replay protection: if a vote-execution block for this proposal is
    // already on chain (e.g. a crash after minting but before the
    // proposals file was saved), do not mint a second time.
    const priorBlock = blockchain.chain.find(
      b => b.type === "VOTE_TALLY" && b.data && b.data.proposalId === proposal.id
    );
    if (priorBlock) {
      proposal.status = ProposalStatus.EXECUTED;
      if (proposal.executedBlockIndex == null) proposal.executedBlockIndex = priorBlock.index;
      return { proposal, block: priorBlock, alreadyExecuted: true };
    }

    const members = blockchain.getMembers();
    const eligibleVoterIds = new Set(members.map(m => m.id));
    proposal.updateStatus(members.length, eligibleVoterIds);

    if (proposal.status !== ProposalStatus.PASSED && proposal.status !== ProposalStatus.ACTIVE) {
      throw new Error("Cannot execute proposal with status: " + proposal.status + ". Must be PASSED or meeting threshold.");
    }
    if (proposal.isExpired()) {
      throw new Error("Cannot execute expired proposal (expired at " + proposal.expiresAt + ")");
    }

    // Force final tally check, counting only eligible members' ballots
    const tally = proposal.calculateTally(members.length, eligibleVoterIds);
    if (!tally.passed) {
      throw new Error("Proposal does not meet passing criteria: " + tally.reason);
    }

    // Snapshot for rollback: execution mints up to two blocks, and a
    // failure midway must not leave a half-executed proposal that a
    // retry would mint again.
    const chainLengthBefore = blockchain.chain.length;
    const statusBefore = proposal.status;
    try {
      let resultingBlock;

      if (proposal.type === ProposalType.INITIAL_DOCUMENT || proposal.type === ProposalType.NEW_DOCUMENT) {
        if (!proposal.documentData?.content) {
          throw new Error("New document proposal requires document content");
        }
        const doc = {
          id: proposal.targetDocumentId || "doc-" + proposal.id,
          title: proposal.targetDocumentTitle || proposal.title,
          category: proposal.documentData?.category || "governance",
          version: proposal.documentData?.proposedVersion || "1.0",
          content: proposal.documentData.content,
          effectiveDate: new Date().toISOString()
        };
        resultingBlock = blockchain.recordDocumentInsert({
          document: doc,
          proposalId: proposal.id,
          validator,
          notes: "Ratified through Proposal " + proposal.id + " (" + proposal.title + ")"
        });
      } else if (proposal.type === ProposalType.AMENDMENT) {
        if (!proposal.targetDocumentId) {
          throw new Error("Amendment proposal requires a target document");
        }
        if (!proposal.documentData?.content) {
          throw new Error("Amendment proposal requires new document content");
        }
        resultingBlock = blockchain.recordDocumentAmendment({
          documentId: proposal.targetDocumentId,
          title: proposal.targetDocumentTitle || proposal.title,
          newContent: proposal.documentData.content,
          newVersion: proposal.documentData?.proposedVersion || "1.1",
          diff: proposal.documentData?.diff || "",
          proposalId: proposal.id,
          validator,
          notes: "Ratified amendment via Proposal " + proposal.id
        });
      } else if (proposal.type === ProposalType.REMOVE_DOCUMENT) {
        if (!proposal.targetDocumentId) {
          throw new Error("Remove-document proposal requires a target document");
        }
        resultingBlock = blockchain.recordDocumentRemove({
          documentId: proposal.targetDocumentId,
          proposalId: proposal.id,
          validator,
          notes: "Removed through Proposal " + proposal.id
        });
      } else if (proposal.type === ProposalType.MEMBER_ACTION) {
        resultingBlock = blockchain.recordMemberUpdate(
          proposal.documentData?.member,
          proposal.documentData?.action || "ADD",
          validator
        );
      } else if (proposal.type === ProposalType.GOVERNANCE_RULE_CHANGE) {
        resultingBlock = null; // vote block below is the record
      } else {
        throw new Error("Unsupported proposal type: " + proposal.type);
      }

      // Mark executed before recording the vote block so the ledger
      // records result=EXECUTED, not the pre-execution PASSED/ACTIVE.
      proposal.status = ProposalStatus.EXECUTED;
      const voteBlock = blockchain.recordVoteExecution(proposal, validator);
      if (!resultingBlock) resultingBlock = voteBlock;
      proposal.executedBlockIndex = resultingBlock.index;

      return { proposal, block: resultingBlock };
    } catch (err) {
      blockchain.chain.length = chainLengthBefore;
      proposal.status = statusBefore;
      throw err;
    }
  }

  toJSON() {
    return Array.from(this.proposals.values()).map(p => p.toJSON());
  }

  static fromJSON(json) {
    if (!Array.isArray(json)) throw new Error("Proposals file must contain an array");
    const engine = new VotingEngine();
    for (const item of json) {
      const p = Proposal.fromJSON(item);
      engine.proposals.set(p.id, p);
    }
    return engine;
  }
}
