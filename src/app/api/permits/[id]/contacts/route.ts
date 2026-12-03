import { fetchPermitContactsOnDemand } from "@/lib/contacts/scraper";
import { readPermitContacts } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  getOrgUnlockSet,
  getPricingMap,
  InsufficientCoinsError,
  recordOrgUnlock,
  refundReservation,
  reserveCoins,
} from "@/lib/coins";
import { queryOne } from "@/lib/pg";
import { canOrgAccessParcel } from "@/lib/territories";

export const dynamic = "force-dynamic";

async function checkPermitTerritoryAccess(user: { orgId: string; platformRole?: string }, permitId: string) {
  if (user.platformRole === "superadmin") return { allowed: true as const };
  const pRow = await queryOne<{ parcel_id: string; zip_code: string }>(
    `SELECT parcel_id, zip_code FROM warehouse.normalized_permits WHERE id = $1 OR raw_permit_number = $1 LIMIT 1`,
    [permitId]
  );
  if (pRow?.parcel_id) {
    const access = await canOrgAccessParcel(user.orgId, pRow.parcel_id, false);
    if (!access.allowed) {
      return {
        allowed: false as const,
        reason: access.reason || "This permit belongs to a property outside your subscribed territories.",
      };
    }
  } else if (pRow?.zip_code) {
    const { getOrgTerritories } = await import("@/lib/territories");
    const subs = await getOrgTerritories(user.orgId);
    const allowedZips = new Set(subs.flatMap((s) => s.zipCodes || []));
    if (!allowedZips.has(pRow.zip_code.slice(0, 5))) {
      return {
        allowed: false as const,
        reason: "This permit belongs to a property outside your subscribed territories.",
      };
    }
  }
  return { allowed: true as const };
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const decodedId = decodeURIComponent(id);
    if (!decodedId) return Response.json({ error: "Permit ID is required." }, { status: 400 });

    const access = await checkPermitTerritoryAccess(user, decodedId);
    if (!access.allowed) {
      return Response.json({ error: access.reason }, { status: 403 });
    }

    const isSuperAdmin = user.platformRole === "superadmin";
    const [unlockMap, pricing] = await Promise.all([
      isSuperAdmin ? Promise.resolve(new Map()) : getOrgUnlockSet(user.orgId, "permit", [decodedId]),
      getPricingMap(),
    ]);
    const isUnlocked = isSuperAdmin || Boolean(unlockMap.get(decodedId)?.has("permit_contacts"));
    const cached = await readPermitContacts(decodedId);

    if (!isUnlocked) {
      return Response.json({
        permitId: decodedId,
        locked: true,
        requiredCoins: pricing.permit_contacts ?? 3,
        contactCount: cached.length,
        hasEmail: cached.some((c) => Boolean(c.email)),
        hasPhone: cached.some((c) => Boolean(c.phone || c.phoneFormatted)),
        contacts: [],
        source: "locked",
      });
    }

    if (cached.length > 0) {
      return Response.json({ permitId: decodedId, locked: false, contacts: cached, source: "cached" });
    }

    const recordUrl = new URL(req.url).searchParams.get("recordUrl");
    const contacts = await fetchPermitContactsOnDemand(decodedId, recordUrl);
    return Response.json({
      permitId: decodedId,
      locked: false,
      contacts,
      source: contacts.length > 0 ? "live-scraped" : "none",
    });
  } catch {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const decodedId = decodeURIComponent(id);
    if (!decodedId) return Response.json({ error: "Permit ID is required." }, { status: 400 });

    const access = await checkPermitTerritoryAccess(user, decodedId);
    if (!access.allowed) {
      return Response.json({ error: access.reason }, { status: 403 });
    }

    const isSuperAdmin = user.platformRole === "superadmin";
    const unlockMap = isSuperAdmin ? new Map() : await getOrgUnlockSet(user.orgId, "permit", [decodedId]);
    const alreadyUnlocked = isSuperAdmin || Boolean(unlockMap.get(decodedId)?.has("permit_contacts"));
    const body = (await req.json().catch(() => ({}))) as { recordUrl?: string | null };

    if (alreadyUnlocked) {
      const cached = await readPermitContacts(decodedId);
      const contacts =
        cached.length > 0 ? cached : await fetchPermitContactsOnDemand(decodedId, body.recordUrl || null);
      return Response.json({
        permitId: decodedId,
        locked: false,
        cached: true,
        coinsSpent: 0,
        contacts,
        source: cached.length > 0 ? "cached" : contacts.length > 0 ? "live-scraped" : "none",
      });
    }

    const reservation = await reserveCoins({
      orgId: user.orgId,
      userId: user.id,
      isSuperAdmin,
      actionKey: "permit_contacts",
      targetType: "permit",
      targetId: decodedId,
    });

    let contacts = await readPermitContacts(decodedId);
    let source: "cached" | "live-scraped" | "none" = "cached";
    if (contacts.length === 0) {
      try {
        contacts = await fetchPermitContactsOnDemand(decodedId, body.recordUrl || null);
        source = contacts.length > 0 ? "live-scraped" : "none";
      } catch (scrapeErr) {
        await refundReservation({
          orgId: user.orgId,
          actorUserId: user.id,
          ledgerId: reservation.ledgerId,
          deltaMonthly: reservation.deltaMonthly,
          deltaBonus: reservation.deltaBonus,
          reason: "permit_contacts_error_refund",
          actionKey: "permit_contacts",
          targetType: "permit",
          targetId: decodedId,
        }).catch(() => {});
        throw scrapeErr;
      }
    }

    if (contacts.length === 0) {
      const refundedWallet = await refundReservation({
        orgId: user.orgId,
        actorUserId: user.id,
        ledgerId: reservation.ledgerId,
        deltaMonthly: reservation.deltaMonthly,
        deltaBonus: reservation.deltaBonus,
        reason: "permit_contacts_empty_refund",
        actionKey: "permit_contacts",
        targetType: "permit",
        targetId: decodedId,
      }).catch(() => null);
      return Response.json({
        permitId: decodedId,
        locked: false,
        coinsSpent: 0,
        wallet: refundedWallet || reservation.wallet,
        contacts: [],
        source: "none",
      });
    }

    await recordOrgUnlock({
      orgId: user.orgId,
      userId: user.id,
      targetType: "permit",
      targetId: decodedId,
      scope: "permit_contacts",
      coinsSpent: reservation.coinsSpent,
    });

    return Response.json({
      permitId: decodedId,
      locked: false,
      coinsSpent: reservation.coinsSpent,
      wallet: reservation.wallet,
      contacts,
      source,
    });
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
    const msg = err instanceof Error ? err.message : "Failed to unlock permit contacts.";
    const status = msg.toLowerCase().includes("sign in") ? 401 : 500;
    return Response.json({ error: msg }, { status });
  }
}
