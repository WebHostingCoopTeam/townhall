import { NextResponse } from "next/server";
import {
  getVotingEngine, getBlockchain, saveAll, requireUser, requireMember,
  assertSameOrigin, readJsonBody, errorResponse, HttpError, getMemberIds
} from "@/lib/ledger";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    requireMember(user);
    const body = await readJsonBody(req, 8192);
    const { decision } = body;
    if (!["APPROVE", "REJECT", "ABSTAIN"].includes(decision)) {
      throw new HttpError(400, "Decision must be APPROVE, REJECT, or ABSTAIN");
    }
    // Voter identity comes from the session only. Any voterId/voterName
    // in the body is ignored: one member, one vote, no impersonation.
    const bc = getBlockchain();
    const members = bc.getMembers();
    const engine = getVotingEngine();
    const proposal = engine.castVote({
      proposalId: id,
      voterId: user.username,
      voterName: user.name || user.username,
      decision,
      signature: typeof body.signature === "string" ? body.signature.slice(0, 4096) : null,
      totalEligibleMembers: members.length,
      eligibleVoterIds: getMemberIds()
    });

    saveAll();
    return NextResponse.json({ success: true, proposal: proposal.toJSON(), tally: proposal.tally });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
