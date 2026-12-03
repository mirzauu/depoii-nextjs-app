import { requireUser } from "@/lib/auth";
import { getCoinWallet, getOrgLedger, listPackages, listPricingRules } from "@/lib/coins";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 50), 1), 200);

    const [wallet, packages, pricingRules, ledger] = await Promise.all([
      getCoinWallet(user.orgId),
      listPackages(false),
      listPricingRules(),
      getOrgLedger(user.orgId, limit),
    ]);

    return Response.json({
      wallet,
      packages,
      pricingRules,
      ledger,
      isSuperAdmin: user.platformRole === "superadmin",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sign in required.";
    const status = message.toLowerCase().includes("sign in") ? 401 : 500;
    return Response.json({ error: message }, { status });
  }
}
