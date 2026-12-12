export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain, errorResponse } from "@/lib/ledger";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const bc = getBlockchain();
    const history = bc.getDocumentHistory(id);
    return NextResponse.json({ history, count: history.length });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
