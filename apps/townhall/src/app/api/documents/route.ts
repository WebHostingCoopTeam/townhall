export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain, errorResponse } from "@/lib/ledger";

export async function GET() {
  try {
    const bc = getBlockchain();
    const docs = bc.getAllDocuments();
    return NextResponse.json({
      documents: docs.map((d: any) => d.toJSON ? d.toJSON() : d),
      count: docs.length
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
