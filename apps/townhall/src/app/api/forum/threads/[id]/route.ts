export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import {
  getForum, getVotingEngine, saveAll, requireUser,
  assertSameOrigin, readJsonBody, errorResponse, HttpError
} from "@/lib/ledger";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const forum = getForum();
    const thread = await forum.getThreadById(id);
    if (!thread) throw new HttpError(404, "Thread not found");

    let linkedProposal = null;
    if (thread.linkedProposalId) {
      const p = getVotingEngine().getProposal(thread.linkedProposalId);
      if (p) linkedProposal = p.toJSON();
    }
    return NextResponse.json({ thread, linkedProposal });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    const body = await readJsonBody(req, 8192);
    const { action, replyId } = body;
    if (action !== "accept_answer" || typeof replyId !== "string") {
      throw new HttpError(400, "Invalid action");
    }
    const forum = getForum();
    // Identity from session only; body.username is never trusted.
    const updated = await forum.markAcceptedReply(id, replyId, user.username, user.role || "member");
    saveAll();
    return NextResponse.json({ success: true, thread: updated });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
