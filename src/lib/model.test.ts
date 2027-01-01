import { describe, expect, it } from "vitest";
import {
  createCandidateDraft,
  describeSelections,
  distanceKmBetween,
  formatThousands,
  isHttpUrl,
  JOB_SOURCE_OPTIONS,
  normalizeCandidate,
  normalizeState,
  parseStateJson,
  TRANSPORT_OPTIONS,
} from "./model";

describe("candidate model", () => {
  it("creates a blank candidate in the considering state", () => {
    const draft = createCandidateDraft();
    expect(draft.name).toBe("");
    expect(draft.status).toBe("considering");
    expect(draft.jobSources).toEqual([]);
    expect(draft.transport).toEqual([]);
    expect(draft.price).toBeNull();
    expect(draft.rent).toBeNull();
    expect(draft.latitude).toBeNull();
    expect(draft.longitude).toBeNull();
    expect(draft.jobSourcePins).toEqual([]);
    expect(draft.transportPins).toEqual([]);
    expect(draft.id).toBeTruthy();
  });

  it("keeps valid transport pins and preserves the SRT mode", () => {
    const normalized = normalizeCandidate({
      name: "ใกล้สถานี",
      transportPins: [
        {
          name: "ดอนเมือง",
          mode: "srt",
          latitude: 13.914688,
          longitude: 100.597869,
          osmId: "node/7787093478",
          network: "รถไฟฟ้าชานเมือง สายสีแดง",
        },
        { name: "ซ้ำ", mode: "bus", latitude: 13.9, longitude: 100.6, id: "dup" },
        { name: "ซ้ำอีก", mode: "bus", latitude: 13.9, longitude: 100.6, id: "dup" },
        { name: "ประเภทไม่รู้จัก", mode: "spaceship", latitude: 13.9, longitude: 100.6 },
        { name: "พิกัดเสีย", mode: "rail", latitude: 200, longitude: 100.6 },
      ],
    });
    expect(normalized?.transportPins).toHaveLength(3);
    expect(normalized?.transportPins[0]).toMatchObject({
      name: "ดอนเมือง",
      mode: "srt",
      osmId: "node/7787093478",
      source: "osm",
    });
    expect(normalized?.transportPins[1].mode).toBe("bus");
    expect(normalized?.transportPins[2].mode).toBe("other");
  });

  it("keeps valid job-source pins, dedupes ids and rejects invalid coordinates", () => {
    const normalized = normalizeCandidate({
      name: "มีแหล่งงาน",
      latitude: 13.75,
      longitude: 100.5,
      jobSourcePins: [
        { name: "มหาวิทยาลัย", category: "university", latitude: 13.74, longitude: 100.51, source: "osm", osmId: "node/1" },
        { name: "ซ้ำ", category: "business", latitude: 13.74, longitude: 100.51, id: "dup" },
        { name: "ซ้ำอีก", category: "business", latitude: 13.74, longitude: 100.51, id: "dup" },
        { name: "พิกัดเสีย", category: "business", latitude: 200, longitude: 100.51 },
        { name: "", category: "business", latitude: 13.74, longitude: 100.51 },
      ],
    });
    expect(normalized?.jobSourcePins).toHaveLength(2);
    expect(normalized?.jobSourcePins[0]).toMatchObject({ name: "มหาวิทยาลัย", category: "university", source: "osm", osmId: "node/1" });
    expect(normalized?.jobSourcePins[1].category).toBe("business");
    expect(normalized?.jobSourcePins[1].source).toBe("manual");
  });

  it("computes haversine distance in kilometres", () => {
    expect(distanceKmBetween(0, 0, 0, 1)).toBeCloseTo(111.195, 2);
    expect(distanceKmBetween(13.7563, 100.5018, 13.7563, 100.5018)).toBe(0);
  });

  it("keeps valid coordinates and rejects out-of-range ones", () => {
    const valid = normalizeCandidate({ name: "มีพิกัด", latitude: "13.7307", longitude: 100.5698 });
    expect(valid?.latitude).toBeCloseTo(13.7307, 4);
    expect(valid?.longitude).toBeCloseTo(100.5698, 4);

    const invalid = normalizeCandidate({ name: "พิกัดผิด", latitude: 95, longitude: -200 });
    expect(invalid?.latitude).toBeNull();
    expect(invalid?.longitude).toBeNull();

    const noPin = normalizeCandidate({ name: "ยังไม่มีหมุด" });
    expect(noPin?.latitude).toBeNull();
    expect(noPin?.longitude).toBeNull();
  });

  it("normalizes a candidate and keeps only the book's option ids", () => {
    const normalized = normalizeCandidate({
      name: "  คอนโดตัวอย่าง  ",
      area: "อ่อนนุช",
      price: "2900000",
      rent: 15500,
      status: "passed",
      jobSources: ["business", "university", "not-an-option", "business"],
      jobOther: "",
      transport: ["bts", "mrt", "spaceship"],
      transportOther: "",
      distanceKm: "1.4",
      evidence: "เดินจากสถานี 7 นาที",
    });
    expect(normalized).not.toBeNull();
    expect(normalized?.name).toBe("คอนโดตัวอย่าง");
    expect(normalized?.price).toBe(2_900_000);
    expect(normalized?.rent).toBe(15_500);
    expect(normalized?.distanceKm).toBe(1.4);
    expect(normalized?.jobSources).toEqual(["business", "university"]);
    expect(normalized?.transport).toEqual(["bts", "mrt"]);
    expect(normalized?.status).toBe("passed");
  });

  it("rejects records without a usable name", () => {
    expect(normalizeCandidate({ area: "อ่อนนุช" })).toBeNull();
    expect(normalizeCandidate({ name: "   " })).toBeNull();
    expect(normalizeCandidate(null)).toBeNull();
  });

  it("falls back to safe defaults for unknown status and bad numbers", () => {
    const normalized = normalizeCandidate({ name: "ทดสอบ", status: "maybe", price: -5, distanceKm: "abc" });
    expect(normalized?.status).toBe("considering");
    expect(normalized?.price).toBeNull();
    expect(normalized?.distanceKm).toBeNull();
  });

  it("normalizes a full state and tolerates legacy or broken data", () => {
    const state = normalizeState({
      version: 1,
      candidates: [{ name: "A" }, { name: "" }, { name: "B", status: "rejected" }],
    });
    expect(state?.candidates.map((candidate) => candidate.name)).toEqual(["A", "B"]);
    expect(state?.candidates[1].status).toBe("rejected");
    expect(normalizeState({ version: 1 })).toBeNull();
    expect(normalizeState("nope")).toBeNull();
  });

  it("parses exported JSON and rejects invalid JSON", () => {
    const json = JSON.stringify({ version: 1, candidates: [{ name: "A" }] });
    expect(parseStateJson(json)?.candidates).toHaveLength(1);
    expect(parseStateJson("{broken")).toBeNull();
  });
});

describe("display helpers", () => {
  it("formats whole baht with thousands separators", () => {
    expect(formatThousands(350000)).toBe("350,000");
    expect(formatThousands(3500)).toBe("3,500");
    expect(formatThousands(0)).toBe("0");
  });

  it("describes selected job sources including the free-text other option", () => {
    expect(describeSelections(["business", "other"], JOB_SOURCE_OPTIONS, "โรงพยาบาล")).toEqual([
      "ย่านธุรกิจ / สำนักงาน",
      "อื่น ๆ: โรงพยาบาล",
    ]);
    expect(describeSelections(["bts", "arl"], TRANSPORT_OPTIONS, "")).toEqual(["BTS", "Airport Rail Link"]);
    expect(describeSelections(["srt"], TRANSPORT_OPTIONS, "")).toEqual(["SRT Red Line"]);
  });

  it("only accepts http(s) listing links", () => {
    expect(isHttpUrl("https://example.com/listing/1")).toBe(true);
    expect(isHttpUrl("http://example.com")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("example.com")).toBe(false);
    expect(isHttpUrl("")).toBe(false);
  });
});
