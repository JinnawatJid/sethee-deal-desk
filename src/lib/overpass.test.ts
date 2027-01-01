import { describe, expect, it } from "vitest";
import {
  buildOverpassQuery,
  classifyJobSource,
  parseOverpassResponse,
} from "./overpass";

describe("Overpass job-source suggestions", () => {
  it("builds a bounded query around the property", () => {
    const query = buildOverpassQuery(13.7563, 100.5018, 2000);
    expect(query).toContain("(around:2000,13.7563,100.5018)");
    expect(query).toContain('amenity"~"^(university|college)$"');
    expect(query).toContain("out center tags 300");
  });

  it("classifies the book's job-source categories from OSM tags", () => {
    expect(classifyJobSource({ amenity: "university", name: "X" })).toBe("university");
    expect(classifyJobSource({ amenity: "college", name: "X" })).toBe("university");
    expect(classifyJobSource({ office: "government", name: "X" })).toBe("government");
    expect(classifyJobSource({ amenity: "townhall", name: "X" })).toBe("government");
    expect(classifyJobSource({ landuse: "industrial", name: "X" })).toBe("industrial");
    expect(classifyJobSource({ man_made: "works", name: "X" })).toBe("industrial");
    expect(classifyJobSource({ office: "company", name: "X" })).toBe("business");
    expect(classifyJobSource({ building: "office", name: "X" })).toBe("business");
    expect(classifyJobSource({ landuse: "commercial", name: "X" })).toBe("business");
    expect(classifyJobSource({ amenity: "hospital", name: "X" })).toBeNull();
  });

  it("parses elements, sorts by distance and drops invalid entries", () => {
    const data = {
      elements: [
        { type: "node", id: 1, lat: 13.77, lon: 100.51, tags: { office: "company", name: "Far Office" } },
        { type: "node", id: 2, lat: 13.76, lon: 100.5, tags: { amenity: "university", name: "Near University" } },
        { type: "way", id: 3, center: { lat: 13.755, lon: 100.5 }, tags: { landuse: "industrial", name: "Estate" } },
        { type: "node", id: 4, lat: 13.755, lon: 100.5, tags: { amenity: "hospital", name: "Not a source category" } },
        { type: "node", id: 5, lat: "bad", lon: 100.5, tags: { office: "company", name: "Bad coords" } },
      ],
    };
    const result = parseOverpassResponse(data, 13.7563, 100.5018);
    expect(result.map((item) => item.name)).toEqual(["Estate", "Near University", "Far Office"]);
    expect(result[0].category).toBe("industrial");
    expect(result[0].osmId).toBe("way/3");
    expect(result[1].category).toBe("university");
    expect(result[1].osmId).toBe("node/2");
    expect(result[1].distanceKm).toBeGreaterThanOrEqual(0);
    expect(parseOverpassResponse({}, 13.7563, 100.5018)).toEqual([]);
    expect(parseOverpassResponse(null, 13.7563, 100.5018)).toEqual([]);
  });
});
