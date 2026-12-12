import { NextResponse } from "next/server";
import {
  getForumStore, saveAll, requireUser, assertSameOrigin, readJsonBody,
  requireString, errorResponse
} from "@/lib/ledger";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    const body = await readJsonBody(req);
    const content = requireString(body.content, "Reply content", 50000);
    const author = {
      id: user.username,
      username: user.username,
      name: user.name || user.username,
      email: user.email || "",
      role: user.role || "member",
      title: user.title || "Member"
    };
    const forum = getForumStore();
    const reply = forum.addReply({ threadId: id, author, content });
    saveAll();
    return NextResponse.json({ success: true, reply });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
