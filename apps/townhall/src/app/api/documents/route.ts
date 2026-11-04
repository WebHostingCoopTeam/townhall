export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain } from "@/lib/ledger";

export async function GET() {
  try {
    const bc = getBlockchain();
    const docs = bc.getAllDocuments();
    return NextResponse.json({
      documents: docs.map((d: any) => d.toJSON ? d.toJSON() : d),
      count: docs.length
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
