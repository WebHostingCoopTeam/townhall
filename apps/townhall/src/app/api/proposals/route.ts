export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getVotingEngine, getBlockchain, getForumStore, saveAll, getUserFromRequest } from "@/lib/ledger";
import { ProposalType, DefaultVotingRules, VotingRuleType } from "@legitblock/legitblock-utils";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const status = url.searchParams.get("status") || undefined;
    const engine = getVotingEngine();
    const bc = getBlockchain();
    const forum = getForumStore();

    const members = bc.getMembers();
    const list = engine.listProposals({ status });

    // Enrich proposals with member count and linked forum discussion
    const enriched = list.map(p => {
      p.updateStatus(members.length || 1);
      const json = p.toJSON();
      const linkedThread = forum.getThreadByProposalId(p.id);
      return {
        ...json,
        linkedForumThread: linkedThread ? {
          id: linkedThread.id,
          title: linkedThread.title,
          category: linkedThread.category,
          author: linkedThread.author,
          repliesCount: linkedThread.replies?.length || 0
        } : null
      };
    });

    return NextResponse.json({ proposals: enriched, count: enriched.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = getUserFromRequest(req);
    const body = await req.json();
    const {
      title,
      description = "",
      type = ProposalType.AMENDMENT,
      targetDocumentId = null,
      targetDocumentTitle = null,
      documentData = {},
      votingRuleType = VotingRuleType.SIMPLE_MAJORITY,
      fromThreadId = null
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const proposer = user
      ? { id: user.username, name: user.name || user.username }
      : { id: "member", name: "Voting Member" };

    const rule = DefaultVotingRules[votingRuleType] || DefaultVotingRules[VotingRuleType.SIMPLE_MAJORITY];
    const engine = getVotingEngine();

    const proposal = engine.createProposal({
      type,
      title: title.trim(),
      description: description.trim(),
      proposer,
      targetDocumentId,
      targetDocumentTitle,
      documentData,
      votingRule: rule
    });

    // If originated from forum, link the forum thread to this new proposal!
    let linkedThread = null;
    if (fromThreadId) {
      const forum = getForumStore();
      try {
        linkedThread = forum.promoteThreadToProposal({
          threadId: fromThreadId,
          proposalId: proposal.id,
          promotedBy: proposer.name
        });
      } catch (fErr) {
        console.warn("Could not link forum thread to proposal:", fErr);
      }
    }

    saveAll();

    return NextResponse.json({
      success: true,
      proposal: proposal.toJSON(),
      linkedThread
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
