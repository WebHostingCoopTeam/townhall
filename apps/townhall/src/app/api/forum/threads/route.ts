export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import {
  getForumStore, saveAll, requireUser, assertSameOrigin, readJsonBody,
  requireString, errorResponse, HttpError
} from "@/lib/ledger";
import { ForumCategory } from "@townhall/forum-core";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const category = url.searchParams.get("category") || undefined;
    const tag = url.searchParams.get("tag") || undefined;
    const status = url.searchParams.get("status") || undefined;
    const search = (url.searchParams.get("search") || "").slice(0, 200) || undefined;

    const forum = getForumStore();
    const threads = forum.getThreads({ category, tag, status, search });
    return NextResponse.json({ threads, count: threads.length });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    const body = await readJsonBody(req);
    const title = requireString(body.title, "Title", 200);
    const content = requireString(body.content, "Content", 50000);
    const category = body.category ?? ForumCategory.GENERAL;
    if (!Object.values(ForumCategory).includes(category)) {
      throw new HttpError(400, "Invalid forum category");
    }
    // Author identity/role come from the session, never the body.
    const author = {
      id: user.username,
      username: user.username,
      name: user.name || user.username,
      email: user.email || "",
      role: user.role || "member",
      title: user.title || "Member"
    };
    const forum = getForumStore();
    const thread = forum.createThread({ title, content, category, author, tags: body.tags });
    saveAll();
    return NextResponse.json({ success: true, thread });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
