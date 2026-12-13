export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { assertSameOrigin, readJsonBody, errorResponse } from "@/lib/ledger";
import {
  betaSignupRateLimiter,
  betaSignupStatus,
  clientIpFromRequest,
  handleBetaSignup,
  resolveBetaSignupStore
} from "@/lib/beta-signup.js";

/**
 * Beta signup status for the signup page banner. Anonymous read of the
 * deployment mode only (no data, no secrets).
 */
export async function GET() {
  return NextResponse.json(betaSignupStatus());
}

/**
 * The ONLY anonymous write in Townhall. Stores a pending beta request
 * in Supabase `beta_signups` (honeypot + per-IP rate limit + strict
 * validation in the handler). It creates no account and sets no
 * session: an administrator reviews the request and, on approval,
 * creates the member's LDAP account. In production without Supabase
 * configured this fails closed with a clear 503.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = await readJsonBody(req, 16384);
    const store = resolveBetaSignupStore();
    const { status, body: responseBody } = await handleBetaSignup(body, {
      store,
      rateLimiter: betaSignupRateLimiter,
      ip: clientIpFromRequest(req)
    });
    return NextResponse.json(responseBody, { status });
  } catch (err: any) {
    if (err && typeof err.status === "number" && err.status >= 400 && err.status < 600) {
      return NextResponse.json(
        { error: err.message, ...(err.fields ? { fields: err.fields } : {}) },
        { status: err.status }
      );
    }
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
