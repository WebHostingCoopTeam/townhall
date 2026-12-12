export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getForumStore, getVotingEngine, getUserFromRequest, saveAll } from "@/lib/ledger";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const forum = getForumStore();
    const thread = forum.getThreadById(id);

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    // If linked to a proposal, get proposal status
    let linkedProposal = null;
    if (thread.linkedProposalId) {
      const engine = getVotingEngine();
      const p = engine.getProposal(thread.linkedProposalId);
      if (p) {
        linkedProposal = p.toJSON();
      }
    }

    return NextResponse.json({ thread, linkedProposal });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const user = getUserFromRequest(req);
    const body = await req.json();
    const { action, replyId } = body;
    const forum = getForumStore();

    if (action === "accept_answer" && replyId) {
      const username = user ? user.username : body.username;
      if (!username) {
        return NextResponse.json({ error: "Authentication required to accept answer" }, { status: 401 });
      }
      const updated = forum.markAcceptedReply(id, replyId, username);
      saveAll();
      return NextResponse.json({ success: true, thread: updated });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
