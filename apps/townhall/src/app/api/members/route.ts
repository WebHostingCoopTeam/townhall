export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain, getAuthProvider } from "@/lib/ledger";

export async function GET() {
  try {
    const bc = getBlockchain();
    const members = bc.getMembers();
    const auth = getAuthProvider();
    const directoryUsers = await auth.searchMembers("");

    return NextResponse.json({
      members,
      count: members.length,
      directoryUsers
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
