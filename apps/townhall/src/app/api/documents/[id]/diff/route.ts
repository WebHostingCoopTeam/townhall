import { NextResponse } from "next/server";
import {
  getBlockchain, requireUser, assertSameOrigin, readJsonBody,
  optionalString, errorResponse, HttpError
} from "@/lib/ledger";
import { getDiffLines, computeUnifiedDiff } from "@legitblock/legitblock-utils";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(req);
    requireUser(req);
    const body = await readJsonBody(req);
    const newContent = optionalString(body.newContent, "newContent", 200000);
    const newTitle = optionalString(body.newTitle, "newTitle", 200);

    const bc = getBlockchain();
    const doc = bc.getAllDocuments().find((d: any) => d.id === id);
    if (!doc) throw new HttpError(404, "Document not found");

    const oldText = doc.content || "";
    const newText = newContent || doc.content || "";
    const lines = getDiffLines(oldText, newText);
    const unifiedDiff = computeUnifiedDiff(oldText, newText, newTitle || doc.title);
    return NextResponse.json({ diff: { lines, unifiedDiff }, original: doc });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
