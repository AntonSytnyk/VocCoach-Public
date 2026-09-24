import { describe, expect, it } from "vitest";
import { safeNext } from "../src/safeNext";

describe("safeNext", () => {
  it("allows only a 32-hex share path", () => {
    expect(safeNext("/share/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).toBe(
      "/share/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    );
    expect(safeNext("/share/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")).toBe(
      "/share/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    );
  });

  it("rejects open redirects and short tokens", () => {
    expect(safeNext("https://evil.example/share/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).toBe("");
    expect(safeNext("/practice")).toBe("");
    expect(safeNext("/share/abcd")).toBe("");
    expect(safeNext(null)).toBe("");
  });
});
