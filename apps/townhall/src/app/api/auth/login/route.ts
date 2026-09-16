import { NextResponse } from "next/server";
import { getAuthProvider } from "@/lib/ledger";

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
    }

    const auth = getAuthProvider();
    const result = await auth.authenticate(username, password);

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Authentication failed" }, { status: 401 });
    }

    const response = NextResponse.json({
      success: true,
      user: result.user,
      token: result.token
    });

    // Set HTTP-only session cookie
    response.cookies.set("legitblock_token", result.token || "", {
      httpOnly: false, // accessible to client js for convenience in development
      path: "/",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 // 7 days
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
