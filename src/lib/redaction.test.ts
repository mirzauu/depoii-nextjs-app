import { describe, expect, test } from "vitest";
import type { UnlockScope } from "@/lib/coins";
import {
  maskEntityLabel,
  maskPersonName,
  redactBriefPayload,
  redactEvidenceCardPayload,
  redactLeadDossierPayload,
  redactOwnerProfilePayload,
  redactOwnersDirectoryPayload,
  redactParcelDetailPayload,
  redactParcelListPayload,
  redactPropertyCollectionPayload,
} from "@/lib/redaction";

const DEFAULT_COSTS: Record<string, number> = {
  owner_entity: 3,
  timeline_permits_aerial: 4,
  brief_playbook: 2,
  full_dossier: 8,
  contact_email: 2,
  contact_phone: 10,
  permit_contacts: 3,
  owner_portfolio: 10,
  claim_lock: 25,
  csv_export: 1,
};

function makeUnlockMap(entries: Array<[string, UnlockScope[]]>): Map<string, Set<UnlockScope>> {
  const map = new Map<string, Set<UnlockScope>>();
  for (const [id, scopes] of entries) {
    map.set(id, new Set(scopes));
  }
  return map;
}

describe("Server-side Redaction Helpers", () => {
  test("maskPersonName and maskEntityLabel obscure PII cleanly", () => {
    expect(maskPersonName("Jane Smith")).toBe("J*** S****");
    expect(maskPersonName("A B")).toBe("* *");
    expect(maskEntityLabel("reit", "Dallas", "TX")).toBe("Commercial REIT · Dallas, TX");
    expect(maskEntityLabel("private_operator", "Fort Worth", "TX")).toBe("Commercial Property Owner · Fort Worth, TX");
  });

  test("redactParcelListPayload keeps free physical property fields while stripping owner/CAD/Accela links", () => {
    const raw = {
      total: 1,
      parcels: [
        {
          id: "DCAD-PARCEL-101",
          address: "1500 Main St",
          city: "Dallas",
          state: "TX",
          zip_code: "75201",
          building_sqft: 85000,
          year_built: 1998,
          stories: 4,
          property_type: "Commercial Warehouse",
          total_valuation: 12500000,
          owner_name: "Secret Holding LLC",
          owner_address: "PO Box 9999",
          cad_url: "https://dallascad.org/AcctDetailRes.aspx?ID=101",
          accela_url: "https://dallascityhall.com/accela/101",
          source_links: { dcad: "https://dallascad.org/AcctDetailRes.aspx?ID=101", accela: "https://dallascityhall.com/accela/101" },
          has_contact: true,
        },
      ],
    };

    // Locked state
    const locked = redactParcelListPayload(raw, makeUnlockMap([]), DEFAULT_COSTS, false);
    const item = locked.parcels[0];
    expect(item.address).toBe("1500 Main St");
    expect(item.building_sqft).toBe(85000);
    expect(item.year_built).toBe(1998);
    expect(item.stories).toBe(4);
    expect(item.property_type).toBe("Commercial Warehouse");
    expect(item.total_valuation).toBe(12500000);
    expect(item.has_contact).toBe(true);
    expect(item.owner_name).toBe("");
    expect(item.owner_address).toBe("");
    expect(item.cad_url).toContain("dallascad");
    expect(item.accela_url).toContain("accela");
    expect(item.source_links).toEqual({
      dcad: "https://dallascad.org/AcctDetailRes.aspx?ID=101",
      accela: "https://dallascityhall.com/accela/101",
    });
    expect(item._unlock.availability.hasOwnerEntity).toBe(true);
    expect(item._unlock.availability.hasOwnerAddress).toBe(true);

    // Owner unlocked only -> owner visible
    const ownerUnlocked = redactParcelListPayload(
      raw,
      makeUnlockMap([["101", ["owner_entity"]]]),
      DEFAULT_COSTS,
      false
    );
    expect(ownerUnlocked.parcels[0].owner_name).toBe("Secret Holding LLC");
    expect(ownerUnlocked.parcels[0].owner_address).toBe("PO Box 9999");
    expect(ownerUnlocked.parcels[0].cad_url).toContain("dallascad");
    expect(ownerUnlocked.parcels[0].accela_url).toContain("accela");

    // Superadmin bypass sees all
    const adminView = redactParcelListPayload(raw, makeUnlockMap([]), DEFAULT_COSTS, true);
    expect(adminView.parcels[0].owner_name).toBe("Secret Holding LLC");
    expect(adminView.parcels[0].accela_url).toContain("accela");
  });

  test("redactParcelDetailPayload gates owner/officers/permits/timeline/emails/phones independently", () => {
    const rawDetail = {
      id: "P-202",
      address: "400 Commerce St",
      yearBuilt: 1995,
      sqft: 110000,
      ownerName: "Beacon Commercial Partners LLC",
      ownerAddress: "200 Park Ave",
      accountNumber: "ACCT-202",
      cadUrl: "https://dallascad.org/202",
      accelaUrl: "https://accela.org/202",
      officers: [{ name: "John Sponsor", title: "Managing Partner", role: "Manager", address: "200 Park Ave" }],
      entity: { legalName: "Beacon Commercial Partners LLC", sosFileNumber: "SOS-888" },
      permits: [{ id: "PERMIT-1", permitNumber: "BLD-1" }],
      timeline: { events: [{ date: "2020-01-01", title: "Permit issued" }], callouts: ["Hail impact"] },
      improvementSections: "Section A Warehouse",
      contact: {
        decisionMakerName: "Jane Doe",
        decisionMakerTitle: "VP Facilities",
        organizationName: "Beacon Partners",
        phoneNumber: "214-555-0199",
        emailAddress: "jane@beacon.test",
        websiteUrl: "https://beacon.test",
      },
      contacts: [
        { name: "John Sponsor", role: "TX SOS Manager", note: "Secretary of State", phone: "214-555-0100", email: "john@beacon.test" },
        { name: "Jane Doe", role: "VP Facilities", note: "Apollo", phone: "214-555-0199", email: "jane@beacon.test" },
      ],
    };

    const locked = redactParcelDetailPayload(rawDetail, makeUnlockMap([]), DEFAULT_COSTS, false);
    if (!locked) throw new Error("expected locked detail");
    expect(locked.address).toBe("400 Commerce St");
    expect(locked.ownerName).toBe("");
    expect(locked.accountNumber).toBe("ACCT-202");
    expect(locked.cadUrl).toBe("https://dallascad.org/202");
    expect(locked.accelaUrl).toBe("https://accela.org/202");
    expect(locked.officers).toEqual([]);
    expect(locked.entity).toBeNull();
    expect(locked.permits).toEqual([{ id: "PERMIT-1", permitNumber: "BLD-1" }]);
    expect(locked.permit_count).toBe(1);
    expect(locked.timeline.events).toEqual([]);
    expect(locked.improvementSections).toBe("Section A Warehouse");
    expect(locked.contact.decisionMakerName).toBe("J*** D**");
    expect(locked.contact.emailAddress).toBe("");
    expect(locked.contact.phoneNumber).toBe("");
    expect(locked.contact.hasEmail).toBe(true);
    expect(locked.contact.hasPhone).toBe(true);
    // Secretary of State rows filtered when owner_entity is locked
    expect(locked.contacts).toHaveLength(1);
    expect(locked.contacts[0].name).toBe("J*** D**");

    // Apollo email reveal grants email visibility without charging/exposing phone or owner entity
    const emailUnlocked = redactParcelDetailPayload(
      rawDetail,
      makeUnlockMap([]),
      DEFAULT_COSTS,
      false,
      { hasEmail: true, hasPhone: false }
    );
    if (!emailUnlocked) throw new Error("expected emailUnlocked");
    expect(emailUnlocked.contact.decisionMakerName).toBe("Jane Doe");
    expect(emailUnlocked.contact.emailAddress).toBe("jane@beacon.test");
    expect(emailUnlocked.contact.phoneNumber).toBe("");
    expect(emailUnlocked._unlock.unlockedScopes).toContain("contact_email");
  });

  test("redactBriefPayload keeps storm & building facts while gating owner/contacts", () => {
    const raw = {
      top_owner: { name: "Hidden Corp", parcel_id: "P-55" },
      opportunities: [
        {
          parcel_id: "P-55",
          address: "55 Industrial Blvd",
          city: "Dallas",
          year_built: 1990,
          roof_sqft: 90000,
          hail_inches: 2.0,
          score: 94,
          owner: "Hidden Corp",
          owner_mail: "PO Box 55",
          organization_name: "Hidden Holdings",
          website_url: "https://hidden.test",
          logo_url: "https://hidden.test/logo.png",
          decision_maker_name: "Marcus Vance",
          email_address: "mvance@hidden.test",
          phone_number: "214-555-0155",
        },
      ],
    };

    const locked = redactBriefPayload(raw, makeUnlockMap([]), DEFAULT_COSTS, false);
    const opp = locked.opportunities[0];
    expect(opp.address).toBe("55 Industrial Blvd");
    expect(opp.roof_sqft).toBe(90000);
    expect(opp.hail_inches).toBe(2.0);
    expect(opp.score).toBe(94);
    expect(opp.owner).toBe("");
    expect(opp.owner_mail).toBe("");
    expect(opp.organization_name).toBeNull();
    expect(opp.website_url).toBeNull();
    expect(opp.decision_maker_name).toBe("M***** V****");
    expect(opp.email_address).toBeNull();
    expect(opp.phone_number).toBeNull();
    expect(locked.top_owner.name).toBe("");
  });

  test("redactLeadDossierPayload, redactEvidenceCardPayload, and redactPropertyCollectionPayload gate sections cleanly", () => {
    const dossier = {
      parcel_id: "P-77",
      owner_name: "Secret Owner",
      owner_mail: "123 Secret Ln",
      why_strong_reasons: ["Large roof"],
      cold_call_opening_hook: "Call about hail",
      markdown_dossier: "# Full Pitch",
    };
    const lockedDossier = redactLeadDossierPayload(dossier, makeUnlockMap([]), DEFAULT_COSTS, false);
    if (!lockedDossier) throw new Error("expected lockedDossier");
    expect(lockedDossier.why_strong_reasons).toEqual([]);
    expect(lockedDossier.cold_call_opening_hook).toBe("");
    expect(lockedDossier.markdown_dossier).toBe("");

    const playbookOnly = redactLeadDossierPayload(
      dossier,
      makeUnlockMap([["P-77", ["brief_playbook"]]]),
      DEFAULT_COSTS,
      false
    );
    if (!playbookOnly) throw new Error("expected playbookOnly");
    expect(playbookOnly.why_strong_reasons).toEqual(["Large roof"]);
    expect(playbookOnly.cold_call_opening_hook).toBe("Call about hail");
    expect(playbookOnly.owner_name).toBe("");

    const evidence = {
      parcel_id: "P-77",
      cad_account_id: "ACCT-77",
      aerial_snapshot_url: "https://img/aerial.png",
      full_evidence: {
        cad: { owner: "Secret Owner", account: "ACCT-77", cad_url: "https://cad" },
        municipal_permits: { portal_url: "https://accela" },
      },
    };
    const lockedEvidence = redactEvidenceCardPayload(evidence, makeUnlockMap([]), DEFAULT_COSTS, false);
    if (!lockedEvidence) throw new Error("expected lockedEvidence");
    expect(lockedEvidence.cad_account_id).toBe("ACCT-77");
    expect(lockedEvidence.aerial_snapshot_url).toBe("");
    expect(lockedEvidence.full_evidence.cad.owner).toBe("");
    expect(lockedEvidence.full_evidence.cad.account).toBe("ACCT-77");
    expect(lockedEvidence.full_evidence.cad.cad_url).toBe("https://cad");
    expect(lockedEvidence.full_evidence.municipal_permits.portal_url).toBe("https://accela");

    const collection = {
      leads: [
        {
          parcel_id: "P-77",
          address: "77 Elm",
          owner_name: "Secret Owner",
          owner_mail: "PO 77",
          decision_maker_name: "Alice Cooper",
          email_address: "a@secret.test",
          phone_number: "972-555-7777",
          historical_contractor: "Rival Roof Co",
        },
      ],
    };
    const lockedCollection = redactPropertyCollectionPayload(collection, "leads", makeUnlockMap([]), DEFAULT_COSTS, false);
    expect(lockedCollection.leads[0].owner_name).toBe("");
    expect(lockedCollection.leads[0].decision_maker_name).toBe("A**** C*****");
    expect(lockedCollection.leads[0].email_address).toBe("");
    expect(lockedCollection.leads[0].phone_number).toBe("");
    expect(lockedCollection.leads[0].historical_contractor).toBe("Rival Roof Co");
  });

  test("redactOwnersDirectoryPayload and redactOwnerProfilePayload mask portfolios until owner_portfolio is unlocked", () => {
    const ownerRow = {
      id: "own-1",
      canonicalName: "Prologis REIT LP",
      normalizedName: "prologis reit lp",
      entityType: "reit",
      headquartersCity: "Dallas",
      headquartersState: "TX",
      headquartersAddress: "1800 McKinney Ave",
      websiteUrl: "https://prologis.test",
      managementFirm: "Prologis Mgmt",
      parcels: [{ id: "P-1", address: "1 Warehouse Way" }],
      contacts: [
        {
          id: "cnt-1",
          fullName: "Sarah Jenkins",
          firstName: "Sarah",
          lastName: "Jenkins",
          email: "sjenkins@prologis.test",
          phone: "214-555-0888",
          linkedinUrl: "https://linkedin.com/in/sjenkins",
        },
      ],
    };

    const dirLocked = redactOwnersDirectoryPayload(
      { owners: [ownerRow] },
      makeUnlockMap([]),
      makeUnlockMap([]),
      DEFAULT_COSTS,
      false
    );
    expect(dirLocked.owners[0].canonicalName).toBe("Commercial REIT · Dallas, TX");
    expect(dirLocked.owners[0].headquartersAddress).toBe("");
    expect(dirLocked.owners[0].contacts[0].fullName).toBe("S**** J*****");
    expect(dirLocked.owners[0].contacts[0].email).toBe("");
    expect(dirLocked.owners[0].contacts[0].phone).toBe("");
    expect(dirLocked.owners[0].contacts[0].hasEmail).toBe(true);
    expect(dirLocked.owners[0].contacts[0].hasPhone).toBe(true);

    const profileLocked = redactOwnerProfilePayload(
      { owner: ownerRow },
      makeUnlockMap([]),
      makeUnlockMap([["cnt-1", ["contact_email"]]]),
      DEFAULT_COSTS,
      false
    );
    expect(profileLocked.owner?.parcels).toEqual([]);
    expect(profileLocked.owner?.portfolioCount).toBe(1);
    expect(profileLocked.owner?.contacts[0].fullName).toBe("Sarah Jenkins");
    expect(profileLocked.owner?.contacts[0].email).toBe("sjenkins@prologis.test");
    expect(profileLocked.owner?.contacts[0].phone).toBe("");

    const profileUnlocked = redactOwnerProfilePayload(
      { owner: ownerRow },
      makeUnlockMap([["own-1", ["owner_portfolio"]]]),
      makeUnlockMap([]),
      DEFAULT_COSTS,
      false
    );
    expect(profileUnlocked.owner?.canonicalName).toBe("Prologis REIT LP");
    expect(profileUnlocked.owner?.parcels).toHaveLength(1);
  });
});
