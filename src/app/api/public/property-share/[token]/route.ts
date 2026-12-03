import { getSharedPropertyPayload } from "@/lib/property-share";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const payload = await getSharedPropertyPayload(token);
    if (payload.status === "not_found") {
      return Response.json({ error: "Shared property link not found." }, { status: 404 });
    }
    if (payload.status === "revoked") {
      return Response.json({ error: "This shared property link has been revoked." }, { status: 410 });
    }
    return Response.json(payload);
  } catch {
    return Response.json({ error: "Unable to load shared property." }, { status: 500 });
  }
}
