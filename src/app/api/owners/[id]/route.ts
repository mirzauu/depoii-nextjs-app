import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getOrgUnlockSet, getPricingMap } from "@/lib/coins";
import { redactOwnerProfilePayload } from "@/lib/redaction";
import { ownerProfile } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const decodedId = decodeURIComponent(id);
    const data = await ownerProfile(decodedId, user);

    if (!data.owner) {
      return NextResponse.json({ error: "Commercial owner portfolio not found" }, { status: 404 });
    }

    const isSuperAdmin = user.platformRole === "superadmin";
    const ownerId = String(data.owner.id || "");
    const contactIds = Array.isArray(data.owner.contacts)
      ? (data.owner.contacts as Array<{ id?: unknown }>).map((c) => String(c.id || "")).filter(Boolean)
      : [];

    const [costs, ownerUnlockMap, contactUnlockMap] = await Promise.all([
      getPricingMap(),
      isSuperAdmin ? Promise.resolve(new Map()) : getOrgUnlockSet(user.orgId, "owner", [ownerId]),
      isSuperAdmin ? Promise.resolve(new Map()) : getOrgUnlockSet(user.orgId, "owner_contact", contactIds),
    ]);

    return NextResponse.json(
      redactOwnerProfilePayload(data, ownerUnlockMap, contactUnlockMap, costs, isSuperAdmin)
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to fetch owner profile";
    const status = msg.toLowerCase().includes("sign in") ? 401 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
