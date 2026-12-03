import { requireUser } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import {
  CoinConfigError,
  FULL_DOSSIER_SCOPES,
  InsufficientCoinsError,
  unlockWithCoins,
  type TargetType,
  type UnlockActionKey,
  type UnlockScope,
} from "@/lib/coins";
import { queryOne } from "@/lib/pg";
import { canOrgAccessParcel } from "@/lib/territories";

export const dynamic = "force-dynamic";

const ALLOWED_TARGETS = new Set<TargetType>(["parcel", "owner", "owner_contact", "permit", "export"]);
const ALLOWED_ACTIONS = new Set<UnlockActionKey>([
  "owner_entity",
  "timeline_permits_aerial",
  "brief_playbook",
  "full_dossier",
  "contact_email",
  "contact_phone",
  "permit_contacts",
  "owner_portfolio",
  "csv_export",
]);

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = (await req.json().catch(() => ({}))) as {
      targetType?: TargetType;
      targetId?: string;
      scope?: UnlockActionKey;
      actionKey?: UnlockActionKey;
      idempotencyKey?: string;
    };

    const targetType = body.targetType;
    const rawTargetId = String(body.targetId || "").trim();
    const actionKey = body.actionKey || body.scope;

    if (!targetType || !ALLOWED_TARGETS.has(targetType)) {
      return Response.json({ error: "Invalid targetType." }, { status: 400 });
    }
    if (!rawTargetId) {
      return Response.json({ error: "targetId is required." }, { status: 400 });
    }
    if (!actionKey || !ALLOWED_ACTIONS.has(actionKey)) {
      return Response.json({ error: "Invalid unlock scope." }, { status: 400 });
    }

    const isSuperAdmin = user.platformRole === "superadmin";
    let canonicalTargetId = rawTargetId;

    // Gate 1: Territory verification for parcel/permit targets
    if (!isSuperAdmin && targetType === "parcel") {
      const access = await canOrgAccessParcel(user.orgId, rawTargetId, false);
      if (!access.allowed) {
        return Response.json(
          { error: access.reason || "This property is outside your subscribed territories." },
          { status: 403 }
        );
      }
    } else if (!isSuperAdmin && targetType === "permit") {
      const permitRow = await queryOne<{ parcel_id: string | null; zip_code: string | null }>(
        `SELECT parcel_id, zip_code FROM warehouse.normalized_permits
         WHERE id = $1 OR raw_permit_number = $1 LIMIT 1`,
        [rawTargetId]
      );
      if (permitRow?.parcel_id) {
        const access = await canOrgAccessParcel(user.orgId, permitRow.parcel_id, false);
        if (!access.allowed) {
          return Response.json(
            { error: access.reason || "This permit belongs to a property outside your subscribed territories." },
            { status: 403 }
          );
        }
      } else if (permitRow?.zip_code) {
        const { getOrgTerritories } = await import("@/lib/territories");
        const subs = await getOrgTerritories(user.orgId);
        const allowedZips = new Set(subs.flatMap((s) => s.zipCodes || []));
        if (!allowedZips.has(permitRow.zip_code.slice(0, 5))) {
          return Response.json(
            { error: "This permit belongs to a property outside your subscribed territories." },
            { status: 403 }
          );
        }
      }
    } else if (targetType === "owner") {
      const ownerRow = await queryOne<{ id: string }>(
        `SELECT id FROM warehouse.canonical_owners
         WHERE id = $1 OR lower(canonical_name) = lower($1) LIMIT 1`,
        [rawTargetId]
      );
      if (!ownerRow) {
        return Response.json({ error: "Commercial owner record not found." }, { status: 404 });
      }
      canonicalTargetId = ownerRow.id;
    }

    const scopesToGrant: UnlockScope[] =
      actionKey === "full_dossier" ? FULL_DOSSIER_SCOPES : [actionKey as UnlockScope];

    const result = await unlockWithCoins({
      orgId: user.orgId,
      userId: user.id,
      isSuperAdmin,
      actionKey,
      targetType,
      targetId: canonicalTargetId,
      scopesToGrant,
      idempotencyKey: body.idempotencyKey,
    });

    if (!result.cached && result.coinsSpent > 0) {
      await recordActivity({
        actorId: user.id,
        orgId: user.orgId,
        action: "coin.unlock",
        targetType,
        targetId: canonicalTargetId,
        detail: {
          actionKey,
          coinsSpent: result.coinsSpent,
          scopes: result.unlockedScopes,
        },
      }).catch(() => {});
    }

    return Response.json(result);
  } catch (err) {
    if (err instanceof InsufficientCoinsError) {
      return Response.json(
        {
          error: err.message,
          code: err.code,
          requiredCoins: err.requiredCoins,
          availableCoins: err.availableCoins,
          actionKey: err.actionKey,
        },
        { status: 402 }
      );
    }
    if (err instanceof CoinConfigError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Failed to unlock.";
    const status = message.toLowerCase().includes("sign in") ? 401 : 500;
    return Response.json({ error: message }, { status });
  }
}
