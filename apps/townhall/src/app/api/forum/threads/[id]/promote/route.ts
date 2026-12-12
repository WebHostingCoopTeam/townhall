import { NextResponse } from "next/server";
import { getForumStore, getVotingEngine, getUserFromRequest, saveAll } from "@/lib/ledger";
import { ProposalType, DefaultVotingRules, VotingRuleType } from "@legitblock/legitblock-utils";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const user = getUserFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const {
      title,
      description,
      type = ProposalType.GOVERNANCE_RULE_CHANGE,
      targetDocumentId = null,
      documentData = {},
      votingRuleType = VotingRuleType.SIMPLE_MAJORITY
    } = body;

    const forum = getForumStore();
    const thread = forum.getThreadById(id);
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    const proposer = user
      ? { id: user.username, name: user.name || user.username }
      : { id: thread.author.username, name: thread.author.name || thread.author.username };

    const proposalTitle = title || thread.title.replace(/^Proposal Idea:\s*/i, "");
    const proposalDesc = description || (
      `${thread.content}\n\n---\n*Promoted from Coop Member Forum Discussion by ${proposer.name}.*`
    );

    const rule = DefaultVotingRules[votingRuleType] || DefaultVotingRules[VotingRuleType.SIMPLE_MAJORITY];
    const engine = getVotingEngine();

    const proposal = engine.createProposal({
      type,
      title: proposalTitle,
      description: proposalDesc,
      proposer,
      targetDocumentId,
      documentData,
      votingRule: rule
    });

    // Mark thread as promoted and link to this proposal
    forum.promoteThreadToProposal({
      threadId: thread.id,
      proposalId: proposal.id,
      promotedBy: proposer.name
    });

    saveAll();

    return NextResponse.json({
      success: true,
      message: "Thread successfully promoted to official LegitBlock proposal!",
      proposal: proposal.toJSON(),
      thread
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
