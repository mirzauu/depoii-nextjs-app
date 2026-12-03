import { requireUser } from "@/lib/auth";
import { getCoinWallet } from "@/lib/coins";
import { getUserEffectivePermissions } from "@/lib/roles";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const [permissions, wallet] = await Promise.all([
      getUserEffectivePermissions(user.id, user.orgId),
      getCoinWallet(user.orgId).catch(() => null),
    ]);
    return Response.json({
      id: user.id,
      email: user.email,
      name: user.name,
      orgId: user.orgId,
      orgName: user.orgName,
      role: user.role,
      platformRole: user.platformRole,
      contractorId: user.contractorId || null,
      permissions,
      wallet,
    });
  } catch {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }
}
