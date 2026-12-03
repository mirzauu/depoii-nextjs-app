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
    const contentType = request.headers.get("content-type") || "";

    let parcelId = "";
    let label = "";
    let roofImage: { buffer: Buffer; contentType: string } | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      parcelId = String(form.get("parcelId") || "");
      label = typeof form.get("label") === "string" ? String(form.get("label")) : "";
      const file = form.get("roofImage");
      if (file instanceof File && file.size > 0) {
        const arrayBuf = await file.arrayBuffer();
        roofImage = {
          buffer: Buffer.from(arrayBuf),
          contentType: file.type || "image/jpeg",
        };
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as { parcelId?: string; label?: string };
      parcelId = String(body.parcelId || "");
      label = typeof body.label === "string" ? body.label : "";
    }

    const share = await createPropertyShareLink(actor.id, {
      parcelId,
      label,
      roofImage,
    });

    return Response.json(
      {
        share,
        path: `/share/property/${share.token}`,
      },
      { status: 201 },
    );
  } catch (error) {
    return adminResponse(error);
  }
}
