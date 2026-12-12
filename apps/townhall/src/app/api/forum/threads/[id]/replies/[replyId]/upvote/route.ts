import { NextResponse } from "next/server";
import { getForumStore, getUserFromRequest, saveAll } from "@/lib/ledger";

export async function POST(req: Request, { params }: { params: Promise<{ id: string; replyId: string }> }) {
  const { id, replyId } = await params;
  try {
    const user = getUserFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const username = user ? user.username : (body.username || "anonymous-member");

    const forum = getForumStore();
    const result = forum.toggleReplyUpvote(id, replyId, username);
    saveAll();

    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
