import { adminResponse } from "@/lib/admin";
import { requireSuperAdmin } from "@/lib/auth";
import {
  getPropertyShareLinkById,
  listPropertyShareViews,
  revokePropertyShareLink,
} from "@/lib/property-share";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireSuperAdmin();
    const { id } = await params;
    const share = await getPropertyShareLinkById(id);
    if (!share) {
      return Response.json({ error: "Shared link not found." }, { status: 404 });
    }
    const views = await listPropertyShareViews(id, 50);
    return Response.json({ share, views });
  } catch (error) {
    return adminResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSuperAdmin();
    const { id } = await params;
    const share = await revokePropertyShareLink(actor.id, id);
    return Response.json({ share });
  } catch (error) {
    return adminResponse(error);
  }
}
