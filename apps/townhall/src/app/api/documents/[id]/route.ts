export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain, errorResponse } from "@/lib/ledger";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const bc = getBlockchain();
    const doc = bc.getAllDocuments().find((d: any) => d.id === id);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    return NextResponse.json({ document: doc.toJSON ? doc.toJSON() : doc });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
