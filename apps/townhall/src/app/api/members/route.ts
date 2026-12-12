export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getBlockchain, getAuthProvider, requireUser, errorResponse } from "@/lib/ledger";

export async function GET(req: Request) {
  try {
    // Directory data (emails, group memberships) is members-only.
    requireUser(req);
    const bc = getBlockchain();
    const members = bc.getMembers();
    const auth = getAuthProvider();
    const directory = await auth.searchMembers("");
    // Strip DNs and raw group DNs from the API surface.
    const directoryUsers = directory.map((u: any) => ({
      username: u.username,
      name: u.name,
      email: u.email,
      title: u.title,
      role: u.role || "member"
    }));

    return NextResponse.json({ members, count: members.length, directoryUsers });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
