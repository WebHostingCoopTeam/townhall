import { NextResponse } from "next/server";
import {
  getVotingEngine, getBlockchain, saveAll, requireUser, requireMember,
  assertSameOrigin, errorResponse, HttpError, OFFICER_ROLES
} from "@/lib/ledger";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    requireMember(user);
    const engine = getVotingEngine();
    const bc = getBlockchain();
    const proposal = engine.getProposal(id);
    if (!proposal) throw new HttpError(404, "Proposal not found: " + id);
    // Governance docs: Chair/Secretary (officer roles) or the proposer
    // triggers ratification. Not any passer-by, not any member.
    const isProposer = proposal.proposer?.id === user.username;
    if (!isProposer && !OFFICER_ROLES.includes(user.role || "member")) {
      throw new HttpError(403, "Only an officer/chair or the proposer may execute a proposal");
    }

    const result = engine.executeProposal(id, bc, user.username);
    saveAll();

    return NextResponse.json({
      success: true,
      alreadyExecuted: Boolean((result as any).alreadyExecuted),
      message: (result as any).alreadyExecuted
        ? "Proposal was already executed; no new block minted"
        : "Proposal successfully executed and ratified into the LegitBlock blockchain!",
      proposal: result.proposal.toJSON(),
      block: result.block.toJSON(),
      blockHeight: bc.chain.length
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
