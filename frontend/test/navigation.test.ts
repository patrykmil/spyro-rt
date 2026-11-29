import { describe, expect, it } from "vitest";
import {
  appleMapsUrl,
  googleMapsUrl,
  wazeUrl,
} from "@/lib/navigation";

const place = { latitude: 51.5007, longitude: -0.1246 };

describe("navigation links", () => {
  it("builds a Google Maps directions link", () => {
    const url = new URL(googleMapsUrl(place));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("destination")).toBe("51.5007,-0.1246");
  });

  it("builds a Waze navigation link", () => {
    const url = new URL(wazeUrl(place));
    expect(url.origin + url.pathname).toBe("https://www.waze.com/ul");
    expect(url.searchParams.get("ll")).toBe("51.5007,-0.1246");
    expect(url.searchParams.get("navigate")).toBe("yes");
  });

  it("builds an Apple Maps destination link", () => {
    const url = new URL(appleMapsUrl(place));
    expect(url.origin + url.pathname).toBe("https://maps.apple.com/");
    expect(url.searchParams.get("daddr")).toBe("51.5007,-0.1246");
  });
});
