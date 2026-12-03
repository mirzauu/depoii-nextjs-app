import { adminResponse } from "@/lib/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { adminUpsertPackage, listPackages, type SubscriptionTier } from "@/lib/coins";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin();
    const packages = await listPackages(true);
    return Response.json({ packages });
  } catch (error) {
    return adminResponse(error);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireSuperAdmin();
    const body = (await req.json()) as {
      id: string;
      name: string;
      tier: SubscriptionTier;
      description?: string;
      monthlyCoins: number;
      rolloverMultiplier?: number;
      maxActiveClaims: number;
      maxMonthlyClaims: number;
      priceUsdCents?: number;
      isTrial?: boolean;
      defaultTrialDays?: number;
      isActive?: boolean;
      sortOrder?: number;
    };
    const pkg = await adminUpsertPackage(actor.id, body);
    return Response.json({ package: pkg });
  } catch (error) {
    return adminResponse(error);
  }
}

export async function PATCH(req: Request) {
  return POST(req);
}
