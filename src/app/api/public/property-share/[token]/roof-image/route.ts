import { NextResponse } from "next/server";
import { getPropertyShareRoofImage } from "@/lib/property-share";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const result = await getPropertyShareRoofImage(token);
    if (result.status === "not_found") {
      return new NextResponse("Image not found", { status: 404 });
    }
    if (result.status === "revoked") {
      return new NextResponse("Link revoked", { status: 410 });
    }
    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Content-Length": String(result.buffer.byteLength),
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new NextResponse("Unable to load roof image", { status: 500 });
  }
}
