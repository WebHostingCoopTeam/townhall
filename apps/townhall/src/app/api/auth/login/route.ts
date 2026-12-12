import { NextResponse } from "next/server";
import {
  getAuthProvider, readJsonBody, errorResponse, HttpError,
  loginRateLimitKey, assertLoginNotRateLimited, recordLoginFailure, clearLoginFailures
} from "@/lib/ledger";

export async function POST(req: Request) {
  try {
    const body = await readJsonBody(req, 8192);
    const username = body.username;
    const credential = body.password;
    if (typeof username !== "string" || !username || typeof credential !== "string" || !credential) {
      throw new HttpError(400, "Username and password are required");
    }

    const rateKey = loginRateLimitKey(req, username);
    assertLoginNotRateLimited(rateKey);

    const auth = getAuthProvider();
    const result = await auth.authenticate(username, credential);

    if (!result.success || !result.token) {
      recordLoginFailure(rateKey);
      return NextResponse.json(
        { error: result.error || "Authentication failed" },
        { status: 401 }
      );
    }
    clearLoginFailures(rateKey);

    // Token is delivered only via the httpOnly cookie, never in the
    // response body where any script could read it.
    const response = NextResponse.json({ success: true, user: result.user });
    const secure = process.env.NODE_ENV === "production" ||
      req.headers.get("x-forwarded-proto") === "https";
    response.cookies.set("legitblock_token", result.token, {
      httpOnly: true,
      secure,
      path: "/",
      sameSite: "lax",
      maxAge: 24 * 60 * 60 // matches the 24h JWT expiry
    });
    return response;
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
