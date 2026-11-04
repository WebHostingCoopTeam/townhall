export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getForumStore, getUserFromRequest, saveAll } from "@/lib/ledger";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const category = url.searchParams.get("category") || undefined;
    const tag = url.searchParams.get("tag") || undefined;
    const status = url.searchParams.get("status") || undefined;
    const search = url.searchParams.get("search") || undefined;

    const forum = getForumStore();
    const threads = forum.getThreads({ category, tag, status, search });

    return NextResponse.json({ threads, count: threads.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = getUserFromRequest(req);
    const body = await req.json();
    const { title, content, category, tags } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }
    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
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
    const thread = forum.createThread({
      title,
      content,
      category,
      author,
      tags
    });

    saveAll();

    return NextResponse.json({ success: true, thread });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
