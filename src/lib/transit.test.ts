import { describe, expect, it } from "vitest";
import { buildTransitQuery, classifyTransitMode, parseTransitResponse } from "./transit";

describe("nearby transit suggestions", () => {
  it("builds a bounded Overpass query for rail and bus stations", () => {
    const query = buildTransitQuery(13.9161875, 100.5821875, 2000);
    expect(query).toContain("(around:2000,13.9161875,100.5821875)");
    expect(query).toContain('railway"~"^(station|halt)$"');
    expect(query).toContain('public_transport"="station"');
    expect(query).toContain('amenity"="bus_station"');
    expect(query).toContain("out center tags 200");
  });

  it("maps OSM tags to transport modes, including SRT Red Line", () => {
    expect(classifyTransitMode({ amenity: "bus_station", name: "ท่ารถ" })).toBe("bus");
    expect(
      classifyTransitMode({
        railway: "station",
        public_transport: "station",
        name: "ดอนเมือง",
        network: "รถไฟฟ้าชานเมือง สายสีแดง;การรถไฟแห่งประเทศไทย",
        operator: "การรถไฟแห่งประเทศไทย",
      }),
    ).toBe("srt");
    expect(classifyTransitMode({ railway: "station", station: "subway", network: "BTS" })).toBe("bts");
    expect(classifyTransitMode({ railway: "station", network: "MRT", operator: "ทางด่วนและรถไฟฟ้ากรุงเทพ" })).toBe("mrt");
    expect(classifyTransitMode({ railway: "station", network: "Airport Rail Link" })).toBe("arl");
    expect(classifyTransitMode({ railway: "station", operator: "การรถไฟแห่งประเทศไทย" })).toBe("rail");
    expect(classifyTransitMode({ public_transport: "station", name: "สถานี" })).toBe("other");
  });

  it("parses stations, sorts by distance and drops non-station or invalid entries", () => {
    const data = {
      elements: [
        {
          type: "node",
          id: 2,
          lat: 13.914688,
          lon: 100.597869,
          tags: {
            name: "ดอนเมือง",
            railway: "station",
            public_transport: "station",
            network: "รถไฟฟ้าชานเมือง สายสีแดง;การรถไฟแห่งประเทศไทย",
            operator: "การรถไฟแห่งประเทศไทย",
          },
        },
        {
          type: "node",
          id: 3,
          lat: 13.902667,
          lon: 100.593392,
          tags: { name: "ท่ารถท่าอากาศยานดอนเมือง", amenity: "bus_station", public_transport: "station" },
        },
        { type: "node", id: 4, lat: 13.91, lon: 100.59, tags: { name: "สำนักงาน", office: "company" } },
        { type: "node", id: 5, lat: 13.91, lon: 100.59, tags: { name: "ชานชาลา", railway: "platform" } },
        { type: "node", id: 6, lat: "bad", lon: 100.59, tags: { name: "พิกัดเสีย", railway: "station" } },
        {
          type: "node",
          id: 2,
          lat: 13.914688,
          lon: 100.597869,
          tags: { name: "ดอนเมืองซ้ำ", railway: "station" },
        },
      ],
    };

    const result = parseTransitResponse(data, 13.9161875, 100.5821875);
    expect(result.map((item) => item.name)).toEqual(["ดอนเมือง", "ท่ารถท่าอากาศยานดอนเมือง"]);
    expect(result[0].mode).toBe("srt");
    expect(result[0].distanceKm).toBeCloseTo(1.7, 1);
    expect(result[1].mode).toBe("bus");
    expect(result[0].osmId).toBe("node/2");
    expect(parseTransitResponse({}, 13.9161875, 100.5821875)).toEqual([]);
    expect(parseTransitResponse(null, 13.9161875, 100.5821875)).toEqual([]);
  });
});
