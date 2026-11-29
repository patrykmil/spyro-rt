import { describe, expect, it } from "vitest";
import { generateClientId } from "@/lib/queries";

const UUID_V4 =
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

describe("anonymous client id", () => {
  it("uses crypto.randomUUID when available", () => {
    expect(generateClientId()).toMatch(UUID_V4);
  });

  it("works over plain HTTP where randomUUID is unavailable", () => {
    const webCrypto = globalThis.crypto;
    const descriptor = Object.getOwnPropertyDescriptor(webCrypto, "randomUUID");
    Object.defineProperty(webCrypto, "randomUUID", {
      configurable: true,
      value: undefined,
    });
    try {
      expect(generateClientId()).toMatch(UUID_V4);
    } finally {
      if (descriptor) {
        Object.defineProperty(webCrypto, "randomUUID", descriptor);
      } else {
        Reflect.deleteProperty(webCrypto, "randomUUID");
      }
    }
  });
});
