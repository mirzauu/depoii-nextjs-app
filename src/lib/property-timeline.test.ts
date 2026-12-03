import { describe, expect, it } from "vitest";
import {
  buildPropertyTimeline,
  classifyPermitKind,
  deduplicateTimelinePermits,
  isRoofPermitForStats,
  pointInSwath,
} from "@/lib/property-timeline";

describe("property-timeline", () => {
  it("classifies roof-mounted solar permits as solar even when tagged roofing", () => {
    const solarPermit = {
      id: "p1",
      permitNumber: "COM-ELC-26-000863",
      issueDate: "2026-02-26",
      category: "Roofing",
      tradeCategory: "roofing",
      scopeDescription: "Roof mounted solar installation",
    };
    expect(classifyPermitKind(solarPermit)).toBe("solar");
    expect(isRoofPermitForStats(solarPermit)).toBe(false);

    const roofPermit = {
      id: "p2",
      permitNumber: "1906191127",
      issueDate: "2019-06-19",
      category: "Roofing",
      tradeCategory: "roofing",
      permitScope: "FULL_REPLACEMENT",
      scopeDescription: "Building (BU) REMOVE EXISTING ROOF AND INSTALL NEW ROOF",
    };
    expect(classifyPermitKind(roofPermit)).toBe("roof_replacement");
    expect(isRoofPermitForStats(roofPermit)).toBe(true);
  });

  it("deduplicates matching Socrata and ArcGIS permit rows for the same job", () => {
    const deduped = deduplicateTimelinePermits([
      {
        id: "a",
        permitNumber: "2403061036_188315464-001",
        issueDate: "2024-03-06",
        valuation: 23055,
        contractorName: "STRUCTURED FOUNDATION REPAIRS INC",
        scopeDescription: "8435 Directors Row install 12 concrete pilings to stabilize foundation",
      },
      {
        id: "b",
        permitNumber: "2403111036",
        issueDate: "2024-03-21",
        valuation: 23055,
        contractorName: "Structured Foundation Repairs Inc",
        scopeDescription: "(B) Alteration: OFFICE SHOWROOM/WAREHOUSE",
      },
      {
        id: "c",
        permitNumber: "2403111036_188315464-002",
        issueDate: "2024-03-21",
        valuation: 23055,
        contractorName: "STRUCTURED FOUNDATION REPAIRS INC",
        scopeDescription: "8435 Directors Row install 12 concrete pilings to stabilize foundation",
      },
    ]);

    expect(deduped).toHaveLength(1);
    expect(deduped[0].mergedNumbers).toEqual([
      "2403061036_188315464-001",
      "2403111036",
      "2403111036_188315464-002",
    ]);
    expect(deduped[0].cleanDesc).toContain("12 concrete pilings");
  });

  it("detects point-in-polygon intersection for storm swaths", () => {
    const squareSwath = [
      [-97.0, 32.7],
      [-96.7, 32.7],
      [-96.7, 32.9],
      [-97.0, 32.9],
      [-97.0, 32.7],
    ];
    expect(pointInSwath(32.814726, -96.885961, squareSwath)).toBe(true);
    expect(pointInSwath(32.5, -96.885961, squareSwath)).toBe(false);
  });

  it("builds a complete chronological property timeline for 8435 Directors Row", () => {
    const timeline = buildPropertyTimeline({
      parcel: {
        id: "DCAD-PARCEL-00000779314000100",
        address: "8435 DIRECTORS ROW",
        city: "Dallas",
        state: "TX",
        yearBuilt: 1974,
        sqft: 21633,
        landSqft: 44065,
        stories: 1,
        propertyType: "STORAGE WAREHOUSE",
        ownerName: "SHELBY FRANK INC",
        tenantName: "SealTex",
        totalValuation: 1895000,
      },
      permits: [
        {
          id: "1",
          permitNumber: "1906191127",
          issueDate: "2019-06-18",
          valuation: 86288,
          category: "Roofing",
          tradeCategory: "roofing",
          permitScope: "FULL_REPLACEMENT",
          contractorName: "SUN COMMERCIAL ROOFS, INC.",
          scopeDescription: "REMOVE EXISTING ROOF AND INSTALL NEW ROOF",
          squareFootage: 15536,
        },
        {
          id: "2",
          permitNumber: "1908132007",
          issueDate: "2019-08-12",
          valuation: 0,
          category: "Electrical",
          tradeCategory: "electrical_solar",
          contractorName: "ELECTRA PLUS",
          scopeDescription: "replace transformer & panel",
        },
        {
          id: "3",
          permitNumber: "2001133110",
          issueDate: "2020-01-12",
          valuation: 5102,
          category: "Plumbing",
          tradeCategory: "plumbing",
          contractorName: "ENVIRONMENTAL PLUMBING SOLUTIONS",
          scopeDescription: "REMODEL EXISTING PLUMBING",
        },
        {
          id: "4",
          permitNumber: "2403061036_188315464-001",
          issueDate: "2024-03-05",
          valuation: 23055,
          category: "Commercial Renovation",
          contractorName: "STRUCTURED FOUNDATION REPAIRS INC",
          scopeDescription: "install 12 concrete pilings to stabilize foundation",
        },
        {
          id: "5",
          permitNumber: "COM-SOLAR-26-000001",
          issueDate: "2026-02-24",
          category: "Roofing",
          tradeCategory: "roofing",
          scopeDescription: "MCR Roof mounted photovoltaic solar energy production system",
        },
        {
          id: "6",
          permitNumber: "COM-ELC-26-000863",
          issueDate: "2026-02-25",
          category: "Roofing",
          tradeCategory: "roofing",
          scopeDescription: "Roof mounted solar installation",
        },
      ],
      swaths: [
        {
          id: "STORM-2023-03-03-DFW",
          stormName: "March 03, 2023 Dallas-Fort Worth Wind Swath",
          eventDate: "2023-03-03",
          maxHailInches: 0,
          maxGustMph: 76,
        },
        {
          id: "STORM-2024-05-28-DFW",
          stormName: "May 28, 2024 Dallas-Fort Worth Severe Hail Core",
          eventDate: "2024-05-28",
          maxHailInches: 3.25,
          maxGustMph: 95,
        },
        {
          id: "STORM-2026-04-28-DFW",
          stormName: "April 28, 2026 Dallas-Fort Worth Severe Hail Core",
          eventDate: "2026-04-28",
          maxHailInches: 4.5,
          maxGustMph: 65,
        },
      ],
      nowYear: 2026,
    });

    expect(timeline.stats.roofPermitsCount).toBe(1);
    expect(timeline.stats.solarPermitsCount).toBe(2);
    expect(timeline.stats.lastRoofPermitDate).toBe("2019-06-18");
    expect(timeline.stats.lastRoofPermitAgeYears).toBe(7);
    expect(timeline.stats.postSolarStormCount).toBe(1);

    const kinds = timeline.events.map((e) => e.kind);
    expect(kinds).toEqual(["built", "roof", "capital", "storm", "capital", "storm", "solar", "storm"]);
    expect(timeline.events.at(-1)?.title).toBe("Post-solar hail & wind window");
    expect(timeline.callouts.length).toBeGreaterThanOrEqual(3);
    expect(timeline.callouts[0].label).toContain("solar");
  });
});
