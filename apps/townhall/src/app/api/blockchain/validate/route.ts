export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain } from "@/lib/ledger";

export async function GET() {
  try {
    const bc = getBlockchain();
    const result = bc.isChainValid();
    return NextResponse.json({
      ...result,
      isValid: result.valid,
      blockHeight: bc.chain.length
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
