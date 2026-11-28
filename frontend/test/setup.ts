import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
import { resetState, TEST_CLIENT_ID } from "./handlers";
import { server } from "./server";

if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));

beforeEach(() => {
  resetState();
  window.localStorage.setItem("green-charging-client-id", TEST_CLIENT_ID);
  window.localStorage.setItem("green-charging-locale", "en");
  window.localStorage.removeItem("green-charging-calendar-preferences");
  window.localStorage.removeItem("green-charging-location");
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => server.close());
