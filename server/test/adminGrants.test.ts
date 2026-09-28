import { describe, expect, it } from "vitest";
import { parseAdminEmail } from "../src/adminGrants.js";

describe("parseAdminEmail", () => {
  it("normalizes valid addresses", () => {
    expect(parseAdminEmail("  Anton.Sytnyk@Gmail.COM ")).toBe("anton.sytnyk@gmail.com");
  });

  it("rejects invalid input", () => {
    expect(parseAdminEmail("not-an-email")).toBeNull();
    expect(parseAdminEmail("")).toBeNull();
  });
});
