export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain } from "@/lib/ledger";

export async function GET() {
  try {
    const bc = getBlockchain();
    const blocks = bc.chain.map(b => b.toJSON ? b.toJSON() : b);
    return NextResponse.json({
      blocks: blocks.reverse(), // latest first
      totalBlocks: blocks.length
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
