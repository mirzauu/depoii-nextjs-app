import { adminResponse, HttpError } from "@/lib/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { adminUpdatePricingRule, listPricingRules } from "@/lib/coins";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin();
    const rules = await listPricingRules();
    return Response.json({ rules });
  } catch (error) {
    return adminResponse(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireSuperAdmin();
    const body = (await req.json()) as {
      actionKey?: string;
      coinCost?: number;
      isActive?: boolean;
      label?: string;
      description?: string;
    };
    if (!body.actionKey) throw new HttpError(400, "actionKey is required.");
    const rule = await adminUpdatePricingRule(actor.id, body.actionKey, body);
    return Response.json({ rule });
  } catch (error) {
    return adminResponse(error);
  }
}
