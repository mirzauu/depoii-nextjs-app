import { requireUser } from "@/lib/auth";
import { getOrgUnlockSet, normalizeTargetId } from "@/lib/coins";
import { getLeadsForTerritory, hasActiveSubscription, getOrgTier } from "@/lib/territories";

export const dynamic = "force-dynamic";

/** GET /api/territories/[id]/leads — ranked leads for org's subscribed territory */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id: territoryId } = await params;
    const url = new URL(req.url);

    // Check org tier
    const orgTier = await getOrgTier(user.orgId);
    const isSubscribed = await hasActiveSubscription(user.orgId, territoryId);

    const isSuperAdmin = user.platformRole === "superadmin";
    if (!isSuperAdmin && !isSubscribed) {
      return Response.json(
        {
          error: "Your organization does not have an active subscription for this territory zone. Subscribe in Territories to access lead data.",
          territoryId,
          isSubscribed: false,
          total: 0,
          leads: [],
          no_active_territory: false,
          unauthorized_zone: true,
        },
        { status: 403 }
      );
    }

    const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
    const offset = parseInt(url.searchParams.get("offset") || "0");
    const search = url.searchParams.get("search") || undefined;

    const result = await getLeadsForTerritory(territoryId, user.orgId, {
      limit,
      offset,
      search,
      allowOwnerSearch: isSuperAdmin,
    });
    const parcelIds = result.leads.map((l) => l.parcelId).filter(Boolean);
    const unlockMap = isSuperAdmin
      ? new Map()
      : await getOrgUnlockSet(user.orgId, "parcel", parcelIds);

    const redactedLeads = result.leads.map((lead) => {
      if (isSuperAdmin) {
        return { ...lead, ownerEntityUnlocked: true };
      }
      const normId = normalizeTargetId("parcel", lead.parcelId);
      const scopes = unlockMap.get(lead.parcelId) || unlockMap.get(normId);
      const ownerUnlocked = Boolean(scopes?.has("owner_entity"));
      return {
        ...lead,
        ownerName: ownerUnlocked ? lead.ownerName : null,
        ownerEntityUnlocked: ownerUnlocked,
      };
    });

    return Response.json({
      territoryId,
      isSubscribed: Boolean(isSubscribed),
      tier: orgTier?.tier || "shared_intelligence",
      total: result.total,
      leads: redactedLeads,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load territory leads.";
    const isAuthError = message.toLowerCase().includes("sign in") || message.toLowerCase().includes("unauthorized");
    return Response.json({ error: message }, { status: isAuthError ? 401 : 500 });
  }
}
