import { NextResponse } from "next/server";
import { getBlockchain } from "@/lib/ledger";
import { getDiffLines, computeUnifiedDiff } from "@legitblock/legitblock-utils";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await req.json();
    const { newContent, newTitle } = body;

    const bc = getBlockchain();
    const doc = bc.getAllDocuments().find((d: any) => d.id === id);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const oldText = doc.content || "";
    const newText = newContent || doc.content || "";

    const lines = getDiffLines(oldText, newText);
    const unifiedDiff = computeUnifiedDiff(oldText, newText, newTitle || doc.title);

    return NextResponse.json({
      diff: { lines, unifiedDiff },
      original: doc
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
