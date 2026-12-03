import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { recordPropertyShareOpen } from "@/lib/property-share";

export const dynamic = "force-dynamic";

const VISITOR_COOKIE = "depoii_share_vid";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const cookieStore = await cookies();
    let visitorId = cookieStore.get(VISITOR_COOKIE)?.value || "";
    const isNewCookie = !visitorId;

    if (!visitorId) {
      // Combine random visitor id with request metadata so unique persons are counted accurately
      visitorId = randomBytes(16).toString("hex");
    }

    const ua = request.headers.get("user-agent") || "";
    const result = await recordPropertyShareOpen(token, visitorId, ua);

    if (result.status === "not_found") {
      return NextResponse.json({ error: "Shared property link not found." }, { status: 404 });
    }
    if (result.status === "revoked") {
      return NextResponse.json({ error: "This shared property link has been revoked." }, { status: 410 });
    }

    const res = NextResponse.json({
      ok: true,
      openCount: result.openCount,
      uniqueVisitorCount: result.uniqueVisitorCount,
      lastOpenedAt: result.lastOpenedAt,
    });

    if (isNewCookie) {
      res.cookies.set(VISITOR_COOKIE, visitorId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return res;
  } catch {
    return NextResponse.json({ error: "Unable to record view." }, { status: 500 });
  }
}
