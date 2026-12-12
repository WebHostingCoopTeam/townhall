import { NextResponse } from "next/server";
import { getForumStore, saveAll, requireUser, assertSameOrigin, errorResponse } from "@/lib/ledger";

export async function POST(req: Request, { params }: { params: Promise<{ id: string; replyId: string }> }) {
  const { id, replyId } = await params;
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    const forum = getForumStore();
    const result = forum.toggleReplyUpvote(id, replyId, user.username);
    saveAll();
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
