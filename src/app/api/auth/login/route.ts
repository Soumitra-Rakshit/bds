import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit,
  verifyServerCredentials,
  createSessionToken,
} from "@/lib/serverAuth";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    // 1. Check Rate Limit
    const rateCheck = checkRateLimit(ip);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Workstation IP ${ip} is locked out due to 5 consecutive failed attempts. Retry after ${rateCheck.retryAfterSeconds}s.`,
          isLocked: true,
          retryAfter: rateCheck.retryAfterSeconds,
        },
        { status: 429, headers: { "Retry-After": String(rateCheck.retryAfterSeconds || 900) } }
      );
    }

    const body = await req.json();
    const { identifier, password } = body;

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, error: "Username/email and password are required." },
        { status: 400 }
      );
    }

    // 2. Cryptographic Server Verification
    const authResult = verifyServerCredentials(identifier, password);

    if (!authResult.success || !authResult.user) {
      const failure = recordFailedAttempt(ip);
      return NextResponse.json(
        {
          success: false,
          error: failure.isBlocked
            ? `Account locked: 5 consecutive failed attempts. Workstation IP ${ip} has been blocked for 15 minutes.`
            : `Invalid username, email, or password. (${failure.remaining} attempt${failure.remaining === 1 ? "" : "s"} remaining before lockout)`,
          isLocked: failure.isBlocked,
          remainingAttempts: failure.remaining,
        },
        { status: 401 }
      );
    }

    // 3. Clear rate limit on successful authentication
    clearRateLimit(ip);

    // 4. Generate signed session token
    const token = createSessionToken(authResult.user);

    const response = NextResponse.json({
      success: true,
      user: authResult.user,
      message: "Authentication successful.",
    });

    // 5. Set HTTP-Only Secure Cookie
    response.cookies.set({
      name: "bds_session",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Authentication service temporarily unavailable." },
      { status: 500 }
    );
  }
}
