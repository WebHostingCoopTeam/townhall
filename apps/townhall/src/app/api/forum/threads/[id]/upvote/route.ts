import { NextResponse } from "next/server";
import { getForum, saveAll, requireUser, assertSameOrigin, errorResponse } from "@/lib/ledger";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    const forum = getForum();
    const result = await forum.toggleThreadUpvote(id, user.username);
    saveAll();
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
