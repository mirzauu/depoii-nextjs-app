import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getOrgUnlockSet, getPricingMap } from "@/lib/coins";
import { redactOwnersDirectoryPayload } from "@/lib/redaction";
import { queryOwnersDirectory } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const q = req.nextUrl.searchParams;
    const data = await queryOwnersDirectory(q, user);
    const isSuperAdmin = user.platformRole === "superadmin";
    const ownerIds = (data.owners as Array<{ id?: unknown }>).map((o) => String(o.id || "")).filter(Boolean);
    const contactIds = (data.owners as Array<{ contacts?: Array<{ id?: unknown }> }>).flatMap((o) =>
      Array.isArray(o.contacts) ? o.contacts.map((c) => String(c.id || "")).filter(Boolean) : []
    );

    const [costs, ownerUnlockMap, contactUnlockMap] = await Promise.all([
      getPricingMap(),
      isSuperAdmin ? Promise.resolve(new Map()) : getOrgUnlockSet(user.orgId, "owner", ownerIds),
      isSuperAdmin ? Promise.resolve(new Map()) : getOrgUnlockSet(user.orgId, "owner_contact", contactIds),
    ]);

    return NextResponse.json(
      redactOwnersDirectoryPayload(data, ownerUnlockMap, contactUnlockMap, costs, isSuperAdmin)
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to query commercial owners directory";
    const status = msg.toLowerCase().includes("sign in") ? 401 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
