import { adminResponse, HttpError } from "@/lib/admin";
import { requireSuperAdmin } from "@/lib/auth";
import {
  adminAdjustCoins,
  adminAssignPackageToOrg,
  getCoinWallet,
  getOrgLedger,
  listPackages,
} from "@/lib/coins";
import { query, queryOne } from "@/lib/pg";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireSuperAdmin();
    const { id } = await params;
    const [wallet, ledger, packages] = await Promise.all([
      getCoinWallet(id),
      getOrgLedger(id, 100),
      listPackages(true),
    ]);
    if (!wallet) throw new HttpError(404, "Organization not found.");
    return Response.json({ wallet, ledger, packages });
  } catch (error) {
    return adminResponse(error);
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSuperAdmin();
    const { id: orgId } = await params;
    const body = (await req.json().catch(() => ({}))) as {
      action?: "assign_package" | "adjust_coins";
      packageId?: string;
      resetMonthlyCoins?: boolean;
      customMonthlyCoins?: number;
      grantBonusCoins?: number;
      trialDays?: number;
      territoryId?: string;
      reason?: string;
      bucket?: "monthly" | "bonus";
      delta?: number;
    };

    if (body.action === "assign_package") {
      if (!body.packageId) throw new HttpError(400, "packageId is required.");
      const wallet = await adminAssignPackageToOrg({
        actorId: actor.id,
        orgId,
        packageId: body.packageId,
        resetMonthlyCoins: body.resetMonthlyCoins,
        customMonthlyCoins: body.customMonthlyCoins,
        grantBonusCoins: body.grantBonusCoins,
        trialDays: body.trialDays,
        reason: body.reason,
      });

      // Optionally assign territory subscription at the same time
      if (body.territoryId) {
        const pkg = await queryOne<{ tier: string; is_trial: boolean; default_trial_days: number }>(
          `SELECT tier, is_trial, default_trial_days FROM app.packages WHERE id = $1`,
          [body.packageId]
        );
        if (pkg && (pkg.tier === "pro_territory" || pkg.tier === "exclusive_zone")) {
          const days = pkg.is_trial
            ? Math.max(1, Math.min(Number(body.trialDays || pkg.default_trial_days || 14), 365))
            : null;
          if (days) {
            await query(
              `INSERT INTO app.territory_subscriptions (territory_id, org_id, tier, starts_at, ends_at, status)
               VALUES ($1, $2, $3, NOW(), NOW() + ($4 || ' days')::interval, 'active')
               ON CONFLICT (territory_id, org_id) DO UPDATE SET
                 tier = EXCLUDED.tier, status = 'active', starts_at = NOW(),
                 ends_at = NOW() + ($4 || ' days')::interval`,
              [body.territoryId, orgId, pkg.tier, days]
            );
          } else {
            await query(
              `INSERT INTO app.territory_subscriptions (territory_id, org_id, tier, starts_at, ends_at, status)
               VALUES ($1, $2, $3, NOW(), NULL, 'active')
               ON CONFLICT (territory_id, org_id) DO UPDATE SET
                 tier = EXCLUDED.tier, status = 'active', starts_at = NOW(), ends_at = NULL`,
              [body.territoryId, orgId, pkg.tier]
            );
          }
        }
      }

      const ledger = await getOrgLedger(orgId, 50);
      return Response.json({ wallet, ledger });
    }

    if (body.action === "adjust_coins") {
      const bucket = body.bucket === "monthly" ? "monthly" : "bonus";
      const delta = Number(body.delta);
      if (!Number.isFinite(delta) || Math.trunc(delta) === 0) {
        throw new HttpError(400, "delta must be a non-zero integer.");
      }
      const wallet = await adminAdjustCoins({
        actorId: actor.id,
        orgId,
        bucket,
        delta: Math.trunc(delta),
        reason: body.reason || "",
      });
      const ledger = await getOrgLedger(orgId, 50);
      return Response.json({ wallet, ledger });
    }

    throw new HttpError(400, "Invalid action. Expected 'assign_package' or 'adjust_coins'.");
  } catch (error) {
    return adminResponse(error);
  }
}
