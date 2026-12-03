import { adminResponse } from "@/lib/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { createPropertyShareLink, listPropertyShareLinks } from "@/lib/property-share";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const parcelId = searchParams.get("parcelId") || undefined;
    const statusParam = searchParams.get("status");
    const status = statusParam === "active" || statusParam === "revoked" ? statusParam : "all";
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? Number(limitParam) : undefined;
    const shares = await listPropertyShareLinks({ parcelId, status, limit });
    return Response.json({ shares });
  } catch (error) {
    return adminResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSuperAdmin();
    const body = (await request.json().catch(() => ({}))) as { parcelId?: string; label?: string };
    const share = await createPropertyShareLink(actor.id, {
      parcelId: String(body.parcelId || ""),
      label: typeof body.label === "string" ? body.label : "",
    });
    return Response.json({
      share,
      path: `/share/property/${share.token}`,
    }, { status: 201 });
  } catch (error) {
    return adminResponse(error);
  }
}
