import { describe, expect, it } from "vitest";
import { parseCoordinateInput } from "./geocode";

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
});
