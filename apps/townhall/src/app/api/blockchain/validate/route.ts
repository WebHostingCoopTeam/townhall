export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain, errorResponse } from "@/lib/ledger";

export async function GET() {
  try {
    const bc = getBlockchain();
    const result = bc.isChainValid();
    return NextResponse.json({
      ...result,
      isValid: result.valid,
      blockHeight: bc.chain.length
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
