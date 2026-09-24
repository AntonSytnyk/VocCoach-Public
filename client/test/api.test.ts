import { describe, expect, it } from "vitest";
import { isApiNetworkError } from "../src/api";

describe("isApiNetworkError", () => {
  it("treats Safari Load failed and fetch TypeErrors as network errors", () => {
    expect(isApiNetworkError(new TypeError("Load failed"))).toBe(true);
    expect(isApiNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    const abort = new Error("The operation was aborted.");
    abort.name = "AbortError";
    expect(isApiNetworkError(abort)).toBe(true);
  });

  it("leaves ordinary API errors alone", () => {
    expect(isApiNetworkError(new Error("Sign in required"))).toBe(false);
    expect(isApiNetworkError("Load failed")).toBe(false);
  });
});
