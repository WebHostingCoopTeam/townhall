import { NextResponse } from "next/server";
import { assertSameOrigin, errorResponse } from "@/lib/ledger";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const response = NextResponse.json({ success: true, message: "Logged out successfully" });
    response.cookies.set("legitblock_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      sameSite: "lax",
      maxAge: 0
    });
    return response;
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
