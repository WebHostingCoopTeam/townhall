import { NextResponse } from "next/server";
import {
  getForum, getVotingEngine, saveAll, requireUser, requireMember,
  assertSameOrigin, readJsonBody, optionalString, errorResponse, HttpError, OFFICER_ROLES
} from "@/lib/ledger";
import { ProposalType, DefaultVotingRules, VotingRuleType } from "@legitblock/legitblock-utils";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    requireMember(user);
    const body = await readJsonBody(req);

    const forum = getForum();
    const thread = await forum.getThreadById(id);
    if (!thread) throw new HttpError(404, "Thread not found");
    if (thread.linkedProposalId) {
      throw new HttpError(409, "Thread already promoted to proposal: " + thread.linkedProposalId);
    }
    // Governance docs: the author or an officer promotes an idea.
    if (thread.author.username !== user.username &&
        !OFFICER_ROLES.includes(user.role || "member")) {
      throw new HttpError(403, "Only the thread author or an officer may promote this thread");
    }

    const type = body.type ?? ProposalType.GOVERNANCE_RULE_CHANGE;
    if (!Object.values(ProposalType).includes(type) || type === ProposalType.INITIAL_DOCUMENT) {
      throw new HttpError(400, "Invalid proposal type");
    }
    const votingRuleType = body.votingRuleType ?? VotingRuleType.SIMPLE_MAJORITY;
    if (!Object.values(VotingRuleType).includes(votingRuleType)) {
      throw new HttpError(400, "Invalid voting rule type");
    }
    const documentData = body.documentData ?? {};
    if (!documentData || typeof documentData !== "object" || Array.isArray(documentData) ||
        JSON.stringify(documentData).length > 200000) {
      throw new HttpError(400, "Invalid documentData");
    }

    const proposer = { id: user.username, name: user.name || user.username };
    const proposalTitle = optionalString(body.title, "Title", 200) ||
      thread.title.replace(/^Proposal Idea:\s*/i, "");
    const proposalDesc = optionalString(body.description, "Description", 50000) ||
      `${thread.content}\n\n---\n*Promoted from Coop Member Forum Discussion by ${proposer.name}.*`;

    const engine = getVotingEngine();
    const proposal = engine.createProposal({
      type,
      title: proposalTitle,
      description: proposalDesc,
      proposer,
      targetDocumentId: typeof body.targetDocumentId === "string" ? body.targetDocumentId : null,
      documentData,
      votingRule: DefaultVotingRules[votingRuleType]
    });

    const promotedThread = await forum.promoteThreadToProposal({
      threadId: thread.id,
      proposalId: proposal.id,
      promotedBy: proposer.name
    });

    saveAll();
    return NextResponse.json({
      success: true,
      message: "Thread successfully promoted to official LegitBlock proposal!",
      proposal: proposal.toJSON(),
      thread: promotedThread
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
