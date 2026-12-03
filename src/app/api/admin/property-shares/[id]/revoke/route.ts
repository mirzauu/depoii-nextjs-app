import { adminResponse } from "@/lib/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { revokePropertyShareLink } from "@/lib/property-share";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSuperAdmin();
    const { id } = await params;
    const share = await revokePropertyShareLink(actor.id, id);
    return Response.json({ share });
  } catch (error) {
    return adminResponse(error);
  }
}
