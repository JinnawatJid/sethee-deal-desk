import { describe, expect, it } from "vitest";
import {
  classifyLocationSearchInput,
  extractPlusCode,
  parseCoordinateInput,
  parsePlusCodeInput,
  resolveLocationInput,
  resolvePlusCodeSearch,
} from "./geocode";

describe("parseCoordinateInput", () => {
  it("parses a plain coordinate pair", () => {
    expect(parseCoordinateInput("13.744127, 100.501556")).toEqual({ lat: 13.744127, lng: 100.501556 });
    expect(parseCoordinateInput(" (13.7563 , 100.5018) ")).toEqual({ lat: 13.7563, lng: 100.5018 });
  });

  it("prefers the Google place pin over the camera centre", () => {
    const url = "https://www.google.com/maps/place/Foo/@13.700,100.500,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d13.744127!4d100.501556!16s%2Fg%2F11";
    expect(parseCoordinateInput(url)).toEqual({ lat: 13.744127, lng: 100.501556 });
  });

  it("parses the @ camera centre and ?q= forms", () => {
    expect(parseCoordinateInput("https://www.google.com/maps/@13.744127,100.501556,17z")).toEqual({
      lat: 13.744127,
      lng: 100.501556,
    });
    expect(parseCoordinateInput("https://www.google.com/maps/search/?api=1&query=13.7563,100.5018")).toEqual({
      lat: 13.7563,
      lng: 100.5018,
    });
  });

  it("rejects invalid coordinates and short links without coordinates", () => {
    expect(parseCoordinateInput("95, 200")).toBeNull();
    expect(parseCoordinateInput("https://maps.app.goo.gl/abc123")).toBeNull();
    expect(parseCoordinateInput("")).toBeNull();
    expect(parseCoordinateInput("มหาวิทยาลัยเกษตรศาสตร์")).toBeNull();
  });

  it("parses the Google Maps Plus Code example WH8J+FV Bangkok", () => {
    expect(extractPlusCode("WH8J+FV Bangkok")).toEqual({ code: "WH8J+FV", locality: "Bangkok", short: true });
    const decoded = parsePlusCodeInput("WH8J+FV Bangkok", { lat: 13.7563, lng: 100.5018 });
    expect(decoded).not.toBeNull();
    expect(decoded?.lat).toBeCloseTo(13.9161875, 5);
    expect(decoded?.lng).toBeCloseTo(100.5821875, 5);
  });

  it("decodes a full plus code with or without a locality suffix", () => {
    const full = "7P52WH8J+FV";
    const a = parsePlusCodeInput(full, { lat: 0, lng: 0 });
    const b = parsePlusCodeInput(`${full}, Bangkok`, { lat: 0, lng: 0 });
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(a?.lat).toBeCloseTo(13.9161875, 5);
    expect(b?.lng).toBeCloseTo(100.5821875, 5);
  });

  it("resolves a plain coordinate directly and rejects arbitrary text", async () => {
    const direct = await resolveLocationInput("13.75,100.5", { lat: 13.0, lng: 100.0 });
    expect(direct).toEqual({ lat: 13.75, lng: 100.5 });
    expect(await resolveLocationInput("ไม่ใช่พิกัด", { lat: 13.0, lng: 100.0 })).toBeNull();
  });
});

describe("unified location search", () => {
  it("classifies place names, valid Plus Codes and malformed Plus Codes", () => {
    expect(classifyLocationSearchInput("มหาวิทยาลัยเกษตรศาสตร์")).toEqual({ kind: "place" });
    expect(classifyLocationSearchInput("13.7563, 100.5018")).toEqual({
      kind: "coordinates",
      coordinates: { lat: 13.7563, lng: 100.5018 },
    });
    expect(classifyLocationSearchInput("https://www.google.com/maps/@13.744127,100.501556,17z").kind).toBe(
      "coordinates",
    );
    const short = classifyLocationSearchInput("WH8J+FV Bangkok");
    expect(short.kind).toBe("plus_code");
    expect(short.parts?.code).toBe("WH8J+FV");
    expect(short.parts?.locality).toBe("Bangkok");
    expect(classifyLocationSearchInput("7P52WH8J+FV").kind).toBe("plus_code");
    expect(classifyLocationSearchInput("WH8J+ZZZ Bangkok").kind).toBe("invalid_plus_code");
  });

  it("resolves a full Plus Code for search without a reference", async () => {
    const resolved = await resolvePlusCodeSearch("7P52WH8J+FV", { lat: 0, lng: 0 });
    expect(resolved).not.toBeNull();
    expect(resolved?.fullCode).toBe("7P52WH8J+FV");
    expect(resolved?.reference).toBe("none");
    expect(resolved?.lat).toBeCloseTo(13.9161875, 5);
    expect(resolved?.lng).toBeCloseTo(100.5821875, 5);
  });

  it("recovers a short Plus Code from the map reference when no locality is given", async () => {
    const resolved = await resolvePlusCodeSearch("WH8J+FV", { lat: 13.7563, lng: 100.5018 });
    expect(resolved?.fullCode).toBe("7P52WH8J+FV");
    expect(resolved?.reference).toBe("map");
    expect(resolved?.lat).toBeCloseTo(13.9161875, 5);
  });
});
