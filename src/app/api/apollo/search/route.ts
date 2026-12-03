import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/pg";
import { searchApolloDecisionMakers } from "@/lib/apollo/client";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));

    const { domain, organizationName, parcelId, titles, seniorities, page, perPage } = body;

    if (!domain && !organizationName) {
      return NextResponse.json(
        { error: "At least a company domain or organization name is required to search decision makers." },
        { status: 400 }
      );
    }

    const isSuperAdmin = user.platformRole === "superadmin";
    let ownerUnlocked = isSuperAdmin;
    if (!isSuperAdmin && parcelId) {
      const { canOrgAccessParcel } = await import("@/lib/territories");
      const access = await canOrgAccessParcel(user.orgId, String(parcelId), false);
      if (!access.allowed) {
        return NextResponse.json(
          { error: access.reason || "This property is outside your subscribed territories." },
          { status: 403 }
        );
      }
      const { getOrgUnlockSet } = await import("@/lib/coins");
      const unlockMap = await getOrgUnlockSet(user.orgId, "parcel", [String(parcelId)]);
      ownerUnlocked = Boolean(unlockMap.get(String(parcelId))?.has("owner_entity"));
    }

    // Call Apollo Search API (0 credits consumed)
    const searchResult = await searchApolloDecisionMakers({
      domain,
      organizationName,
      titles,
      seniorities,
      page,
      perPage,
    });

    // Check which candidates have already been revealed by this organization in our DB
    const personIds = searchResult.candidates.map((c) => c.id).filter(Boolean);
    const revealedMap = new Map<string, { email: string | null; phone: string | null }>();

    if (personIds.length > 0) {
      const revealedRows = await query<{
        apollo_person_id: string;
        email: string | null;
        phone: string | null;
      }>(
        `select apollo_person_id, email, phone 
         from app.apollo_revealed_contacts 
         where org_id = $1 and apollo_person_id = any($2::text[])`,
        [user.orgId, personIds]
      );

      for (const r of revealedRows) {
        revealedMap.set(r.apollo_person_id, { email: r.email, phone: r.phone });
      }
    }

    const { maskPersonName } = await import("@/lib/redaction");
    searchResult.candidates = searchResult.candidates.map((candidate) => {
      const revealed = revealedMap.get(candidate.id);
      if (revealed) {
        return {
          ...candidate,
          isUnlocked: true,
          email: revealed.email || undefined,
          phone: revealed.phone || undefined,
        };
      }
      if (!ownerUnlocked) {
        return {
          ...candidate,
          name: maskPersonName(candidate.name),
          firstName: candidate.firstName ? maskPersonName(candidate.firstName) : undefined,
          lastName: candidate.lastName ? maskPersonName(candidate.lastName) : undefined,
          linkedinUrl: undefined,
          organizationName: undefined,
          organizationDomain: undefined,
        };
      }
      return candidate;
    });

    return NextResponse.json({
      success: true,
      creditsConsumed: 0,
      isDemoFallback: Boolean(searchResult.isDemoFallback),
      candidates: searchResult.candidates,
      pagination: searchResult.pagination,
    });
  } catch (error: unknown) {
    console.error("[Apollo Search Error]:", error);
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status?: unknown }).status) || 500 : 500;
    const message = error instanceof Error ? error.message : "Failed to search Apollo decision makers.";
    return NextResponse.json(
      { error: message },
      { status: status === 401 ? 401 : status === 403 ? 403 : 500 }
    );
  }
}

