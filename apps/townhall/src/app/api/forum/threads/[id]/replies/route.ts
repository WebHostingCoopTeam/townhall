import { NextResponse } from "next/server";
import { getForumStore, getUserFromRequest, saveAll } from "@/lib/ledger";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const user = getUserFromRequest(req);
    const body = await req.json();
    const { content } = body;

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Reply content is required" }, { status: 400 });
    }

    const author = user
      ? {
          id: user.username,
          username: user.username,
          name: user.name || user.username,
          email: user.email || "",
          role: user.role || "member",
          title: user.title || "Member"
        }
      : body.author || {
          id: "member",
          username: "member",
          name: "Coop Member",
          email: "member@townhall.coop",
          role: "member",
          title: "Member"
        };

    const forum = getForumStore();
    const reply = forum.addReply({
      threadId: id,
      author,
      content
    });

    saveAll();

    return NextResponse.json({ success: true, reply });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
