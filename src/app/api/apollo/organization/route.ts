import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { enrichApolloOrganization } from "@/lib/apollo/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const domain = searchParams.get("domain");
    const parcelId = searchParams.get("parcelId");

    if (!domain) {
      return NextResponse.json({ error: "Missing domain query parameter" }, { status: 400 });
    }

    if (user.platformRole !== "superadmin" && parcelId) {
      const { getOrgUnlockSet } = await import("@/lib/coins");
      const unlockMap = await getOrgUnlockSet(user.orgId, "parcel", [parcelId]);
      if (!unlockMap.get(parcelId)?.has("owner_entity")) {
        return NextResponse.json(
          { error: "Unlock Owner & Corporate Entity to view company intelligence.", code: "LOCKED" },
          { status: 402 }
        );
      }
    }

    const org = await enrichApolloOrganization(domain);

    if (!org) {
      return NextResponse.json({ success: false, message: "Organization not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      creditsConsumed: 0,
      organization: org,
    });
  } catch (error: unknown) {
    console.error("[Apollo Org Route Error]:", error);
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status?: unknown }).status) || 500 : 500;
    const message = error instanceof Error ? error.message : "Failed to fetch organization details";
    return NextResponse.json(
      { error: message },
      { status: status === 401 ? 401 : 500 }
    );
  }
}

