import { requireUser } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import { listPackages } from "@/lib/coins";
import { sendMail, smtpConfigured } from "@/lib/mail";
import { computePackagePrice, formatPackageUsd, type BillingCycle } from "@/lib/packages";

export const dynamic = "force-dynamic";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: Request) {
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sign in required.";
    return Response.json({ error: message }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const packageId = typeof body.packageId === "string" ? body.packageId.trim() : "";
  const billingCycle: BillingCycle = body.billingCycle === "yearly" ? "yearly" : "monthly";

  if (!packageId) {
    return Response.json({ error: "Please select a package." }, { status: 400 });
  }

  const packages = await listPackages(false);
  const selected = packages.find((p) => p.id === packageId && !p.isTrial);
  if (!selected) {
    return Response.json({ error: "Selected package is not available." }, { status: 400 });
  }

  const pricing = computePackagePrice(selected.priceUsdCents, billingCycle);
  const customMonthlyCents =
    typeof body.monthlyPriceUsd === "number" && body.monthlyPriceUsd > 0
      ? Math.round(body.monthlyPriceUsd * 100)
      : pricing.monthlyEquivalentCents;
  const customBilledCents =
    typeof body.billedTotalUsd === "number" && body.billedTotalUsd > 0
      ? Math.round(body.billedTotalUsd * 100)
      : pricing.billedTotalCents;
  const displayPackageName =
    typeof body.planName === "string" && body.planName.trim() ? body.planName.trim() : selected.name;
  const monthlyFormatted = formatPackageUsd(customMonthlyCents);
  const billedFormatted = formatPackageUsd(customBilledCents);
  const billingLabel = billingCycle === "yearly" ? `Yearly (${billedFormatted}/yr · ${monthlyFormatted}/mo)` : `Monthly (${billedFormatted}/mo)`;

  await recordActivity({
    actorId: user.id,
    orgId: user.orgId,
    action: "package.upgrade_request",
    targetType: "org",
    targetId: user.orgId,
    detail: {
      packageId: selected.id,
      packageName: selected.name,
      tier: selected.tier,
      billingCycle,
      monthlyEquivalentCents: pricing.monthlyEquivalentCents,
      billedTotalCents: pricing.billedTotalCents,
      userEmail: user.email,
      userName: user.name,
      orgName: user.orgName,
    },
  });

  const notifyTo = process.env.PILOT_NOTIFY_EMAIL || "mirzamailbox0@gmail.com";
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://app.depoii.com").replace(/\/+$/, "");
  const adminOrgUrl = `${appUrl}/admin/organizations/${encodeURIComponent(user.orgId)}`;

  if (smtpConfigured() && notifyTo) {
    try {
      await sendMail({
        to: notifyTo,
        replyTo: user.email,
        fromName: "Depoii Billing Requests",
        subject: `[Upgrade Request] ${user.orgName} selected ${selected.name} (${billingCycle})`,
        text: [
          "A user requested a Depoii package upgrade.",
          "-----------------------------------------",
          `Organization: ${user.orgName} (${user.orgId})`,
          `User: ${user.name} <${user.email}>`,
          `Selected Package: ${selected.name} (${selected.id})`,
          `Billing Cycle: ${billingLabel}`,
          `Monthly Credits: ${selected.monthlyCoins.toLocaleString()}`,
          "",
          `Assign package & manage org: ${adminOrgUrl}`,
        ].join("\n"),
        html: `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px;">
            <h2 style="margin-top:0;color:#1d4ed8;">New Package Upgrade Request</h2>
            <p style="font-size:14px;color:#374151;line-height:1.5;">
              <strong>${escapeHtml(user.name)}</strong> (${escapeHtml(user.email)}) from <strong>${escapeHtml(user.orgName)}</strong> requested an upgrade and is expecting a payment link by email.
            </p>
            <table style="width:100%;border-collapse:collapse;font-size:13px;margin:16px 0;">
              <tr><td style="padding:6px 0;color:#6b7280;width:140px;">Organization</td><td style="padding:6px 0;font-weight:600;color:#111827;">${escapeHtml(user.orgName)} (${escapeHtml(user.orgId)})</td></tr>
              <tr><td style="padding:6px 0;color:#6b7280;">User Email</td><td style="padding:6px 0;font-weight:600;color:#111827;">${escapeHtml(user.email)}</td></tr>
              <tr><td style="padding:6px 0;color:#6b7280;">Package</td><td style="padding:6px 0;font-weight:600;color:#111827;">${escapeHtml(selected.name)}</td></tr>
              <tr><td style="padding:6px 0;color:#6b7280;">Billing Cycle</td><td style="padding:6px 0;font-weight:600;color:#111827;">${escapeHtml(billingLabel)}</td></tr>
              <tr><td style="padding:6px 0;color:#6b7280;">Monthly Credits</td><td style="padding:6px 0;font-weight:600;color:#111827;">${selected.monthlyCoins.toLocaleString()}</td></tr>
            </table>
            <div style="margin-top:20px;">
              <a href="${escapeHtml(adminOrgUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;font-size:13px;">
                Open Organization in Admin →
              </a>
            </div>
          </div>
        `,
      });
    } catch (err) {
      console.error("[upgrade-request] Admin notification email failed:", err);
    }
  } else {
    console.warn("[upgrade-request] SMTP not configured; request logged to app.activity without email.");
  }

  return Response.json({
    ok: true,
    request: {
      packageId: selected.id,
      packageName: displayPackageName,
      billingCycle,
      monthlyFormatted,
      billedFormatted,
      userEmail: user.email,
    },
  });
}
