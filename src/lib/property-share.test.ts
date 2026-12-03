import { afterAll, beforeEach, expect, test, vi } from "vitest";
import {
  createPropertyShareLink,
  getPropertyShareRoofImage,
  getSharedPropertyPayload,
  isValidShareTokenForParcel,
  listPropertyShareLinks,
  listPropertyShareViews,
  recordPropertyShareOpen,
  revokePropertyShareLink,
} from "@/lib/property-share";
import { closePool, query } from "@/lib/pg";
import * as wh from "@/lib/warehouse";
import * as intel from "@/lib/warehouse-intelligence";

beforeEach(async () => {
  await query(`delete from app.property_share_views`);
  await query(`delete from app.property_share_links`);
  await query(`delete from warehouse.parcels where id = 'TEST-PARCEL-SHARE-1'`);
  await query(
    `insert into warehouse.parcels (
       id, account_number, jurisdiction_id, jurisdiction, address, city, county, state,
       building_sqft, year_built, owner_name, owner_address, latitude, longitude, data_source, is_mock
     ) values (
       'TEST-PARCEL-SHARE-1', '1234567890', 'dallas', 'Dallas, TX', '500 Commerce St', 'Dallas', 'Dallas', 'TX',
       42000, 1998, 'Commerce Holdings LLC', '500 Commerce St, Dallas TX', 32.7767, -96.7970, 'dcad', false
     )`,
  );
});

afterAll(async () => {
  await query(`delete from app.property_share_views`);
  await query(`delete from app.property_share_links`);
  await query(`delete from warehouse.parcels where id = 'TEST-PARCEL-SHARE-1'`);
  await closePool();
});

test("admin can create a shareable property link, track unique visitors & opens, and revoke it", async () => {
  const created = await createPropertyShareLink("admin-user-1", {
    parcelId: "TEST-PARCEL-SHARE-1",
    label: "Prospect Demo",
  });

  expect(created.parcelId).toBe("TEST-PARCEL-SHARE-1");
  expect(created.propertyAddress).toBe("500 Commerce St");
  expect(created.isActive).toBe(true);
  expect(created.openCount).toBe(0);
  expect(created.uniqueVisitorCount).toBe(0);
  expect(created.token.length).toBeGreaterThan(10);
  expect(await isValidShareTokenForParcel(created.token, "TEST-PARCEL-SHARE-1")).toBe(true);
  expect(await isValidShareTokenForParcel(created.token, "OTHER-PARCEL")).toBe(false);

  // Anyone can open the shared property payload without authentication
  const permitsSpy = vi.spyOn(wh, "permitsParcel").mockResolvedValue({
    id: "TEST-PARCEL-SHARE-1",
    address: "500 Commerce St",
    city: "Dallas",
    state: "TX",
    permits: [],
  } as never);
  const dossierSpy = vi.spyOn(intel, "leadDossier").mockResolvedValue(null as never);

  const payload = await getSharedPropertyPayload(created.token);
  expect(payload.status).toBe("ok");
  if (payload.status !== "ok") throw new Error("Expected ok payload");
  expect(payload.share.label).toBe("Prospect Demo");
  expect((payload.parcel as { address?: string }).address).toBe("500 Commerce St");

  permitsSpy.mockRestore();
  dossierSpy.mockRestore();

  // Visitor A opens the link twice -> 1 unique person, 2 total opens
  const v1a = await recordPropertyShareOpen(created.token, "visitor-a", "Mozilla/5.0 Chrome");
  expect(v1a).toMatchObject({ status: "ok", openCount: 1, uniqueVisitorCount: 1 });

  const v1b = await recordPropertyShareOpen(created.token, "visitor-a", "Mozilla/5.0 Chrome");
  expect(v1b).toMatchObject({ status: "ok", openCount: 2, uniqueVisitorCount: 1 });

  // Visitor B opens the link once -> 2 unique people, 3 total opens
  const v2 = await recordPropertyShareOpen(created.token, "visitor-b", "Mozilla/5.0 Safari");
  expect(v2).toMatchObject({ status: "ok", openCount: 3, uniqueVisitorCount: 2 });

  // Admin can monitor links and view logs
  const links = await listPropertyShareLinks({ parcelId: "TEST-PARCEL-SHARE-1" });
  expect(links).toHaveLength(1);
  expect(links[0].openCount).toBe(3);
  expect(links[0].uniqueVisitorCount).toBe(2);
  expect(links[0].lastOpenedAt).toBeTruthy();

  const views = await listPropertyShareViews(created.id);
  expect(views).toHaveLength(3);

  // Only admin revokes the link -> subsequent opens & fetches are blocked
  const revoked = await revokePropertyShareLink("admin-user-1", created.id);
  expect(revoked.isActive).toBe(false);
  expect(revoked.revokedAt).toBeTruthy();
  expect(revoked.revokedBy).toBe("admin-user-1");

  const afterRevokePayload = await getSharedPropertyPayload(created.token);
  expect(afterRevokePayload.status).toBe("revoked");

  const afterRevokeOpen = await recordPropertyShareOpen(created.token, "visitor-c", "Mozilla/5.0");
  expect(afterRevokeOpen.status).toBe("revoked");
  expect(await isValidShareTokenForParcel(created.token, "TEST-PARCEL-SHARE-1")).toBe(false);
});

test("admin can upload a current roof condition image and revoke stops serving it", async () => {
  const pngBytes = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  const created = await createPropertyShareLink("admin-user-1", {
    parcelId: "TEST-PARCEL-SHARE-1",
    label: "Roof Inspection",
    roofImage: { buffer: pngBytes, contentType: "image/png" },
  });

  expect(created.hasRoofImage).toBe(true);
  expect(created.roofImageUrl).toBe(`/api/public/property-share/${encodeURIComponent(created.token)}/roof-image`);

  const img = await getPropertyShareRoofImage(created.token);
  expect(img.status).toBe("ok");
  if (img.status !== "ok") throw new Error("Expected roof image");
  expect(img.contentType).toBe("image/png");
  expect(Buffer.compare(img.buffer, pngBytes)).toBe(0);

  await revokePropertyShareLink("admin-user-1", created.id);
  const afterRevokeImg = await getPropertyShareRoofImage(created.token);
  expect(afterRevokeImg.status).toBe("revoked");
});
