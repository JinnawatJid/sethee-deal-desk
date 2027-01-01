import { describe, expect, it } from "vitest";
import {
  INSPECTION_CHECK_OPTIONS,
  INSPECTION_SECTIONS,
  createEmptyInspection,
  createInspectionRoom,
  getCheckResult,
  normalizeInspection,
} from "./inspection";

describe("field inspection data", () => {
  it("starts empty", () => {
    const inspection = createEmptyInspection();
    expect(inspection.rooms).toEqual([]);
    expect(inspection.otherIncome).toEqual([]);
    expect(inspection.infoSources).toEqual([]);
    expect(inspection.checks).toEqual({});
    expect(inspection.updatedAt).toBeNull();
    const room = createInspectionRoom();
    expect(room.label).toBe("");
    expect(room.roomCount).toBeNull();
    expect(room.rentPerMonth).toBeNull();
    expect(room.occupiedRooms).toBeNull();
  });

  it("normalizes saved inspection data and drops unknown checklist ids", () => {
    const normalized = normalizeInspection({
      rooms: [
        { id: "r1", label: "สตูดิโอ", roomCount: "6", rentPerMonth: 8500, occupiedRooms: "5" },
        { id: "r2", label: "1 นอน", roomCount: -1, rentPerMonth: "abc", occupiedRooms: 2.9 },
      ],
      otherIncome: [{ id: "i1", label: "ตู้กดน้ำ", amountPerMonth: "1500", note: "จ่ายรายเดือน" }],
      infoSources: ["juristic", "listing", "unknown"],
      checks: {
        "me-bath-drainage": { status: "issue", note: "น้ำระบายช้า" },
        "me-bath-toilet": { status: "ok", note: "" },
        "invented-item": { status: "issue", note: "ignore me" },
      },
      updatedAt: "2027-01-01T12:00:00.000Z",
    });

    expect(normalized.rooms).toHaveLength(2);
    expect(normalized.rooms[0]).toMatchObject({ id: "r1", roomCount: 6, rentPerMonth: 8500, occupiedRooms: 5 });
    expect(normalized.rooms[1]).toMatchObject({ roomCount: null, rentPerMonth: null, occupiedRooms: 2 });
    expect(normalized.otherIncome[0]).toMatchObject({ label: "ตู้กดน้ำ", amountPerMonth: 1500, note: "จ่ายรายเดือน" });
    expect(normalized.infoSources).toEqual(["juristic", "listing"]);
    expect(normalized.checks["me-bath-drainage"]).toEqual({ status: "issue", note: "น้ำระบายช้า" });
    expect(normalized.checks["me-bath-toilet"]).toEqual({ status: "ok", note: "" });
    expect(normalized.checks["invented-item"]).toBeUndefined();
    expect(normalized.updatedAt).toBe("2027-01-01T12:00:00.000Z");
  });

  it("exposes a stable checklist with unknown items starting unchecked", () => {
    const ids = INSPECTION_SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.items.map((item) => item.id)));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(20);
    expect(INSPECTION_CHECK_OPTIONS.map((option) => option.value)).toEqual(["unchecked", "ok", "issue"]);
    expect(getCheckResult(createEmptyInspection(), ids[0])).toEqual({ status: "unchecked", note: "" });
  });
});
