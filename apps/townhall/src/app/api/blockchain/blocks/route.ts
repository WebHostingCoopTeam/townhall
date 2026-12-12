export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain, errorResponse } from "@/lib/ledger";

export async function GET() {
  try {
    const bc = getBlockchain();
    const blocks = bc.chain.map(b => b.toJSON ? b.toJSON() : b);
    return NextResponse.json({
      blocks: blocks.reverse(), // latest first
      totalBlocks: blocks.length
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
