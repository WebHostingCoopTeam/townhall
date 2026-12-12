export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getVotingEngine, getBlockchain, getForumStore, getMemberIds, errorResponse } from "@/lib/ledger";
import { getDiffLines, computeUnifiedDiff } from "@legitblock/legitblock-utils";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const engine = getVotingEngine();
    const bc = getBlockchain();
    const forum = getForumStore();
    const members = bc.getMembers();

    const proposal = engine.getProposal(id);
    if (!proposal) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    proposal.updateStatus(members.length, getMemberIds());

    // If this proposal targets an existing document, load its current state from the blockchain
    let targetDocument = null;
    let diff = null;

    const docData = proposal.documentData as any;
    if (proposal.targetDocumentId) {
      targetDocument = bc.getAllDocuments().find((d: any) => d.id === proposal.targetDocumentId);
      if (targetDocument && docData?.content) {
        const oldText = targetDocument.content || "";
        const newText = docData.content || "";
        const lines = getDiffLines(oldText, newText);
        const unifiedDiff = computeUnifiedDiff(oldText, newText, targetDocument.title);
        diff = { lines, unifiedDiff };
      }
    }

    // Check if there is a linked forum discussion thread
    const linkedForumThread = forum.getThreadByProposalId(proposal.id);

    return NextResponse.json({
      proposal: proposal.toJSON(),
      tally: proposal.tally,
      targetDocument,
      diff,
      linkedForumThread,
      totalEligibleMembers: members.length
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
