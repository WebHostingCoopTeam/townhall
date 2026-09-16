export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain } from "@/lib/ledger";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const bc = getBlockchain();
    const doc = bc.getAllDocuments().find((d: any) => d.id === params.id);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    return NextResponse.json({ document: doc.toJSON ? doc.toJSON() : doc });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
