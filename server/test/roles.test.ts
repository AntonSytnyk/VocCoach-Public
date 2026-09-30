import { describe, expect, it } from "vitest";
import { parseRole, roleChangeError, roleForEmail } from "../src/roles.js";

describe("parseRole", () => {
  it("recognises teacher", () => {
    expect(parseRole("teacher")).toBe("teacher");
    expect(parseRole("admin")).toBe("admin");
    expect(parseRole("user")).toBe("user");
    expect(parseRole("other")).toBe("user");
  });
});

describe("roleForEmail", () => {
  it("grants admin to bootstrap addresses", () => {
    expect(roleForEmail("dima08.sytnyk@gmail.com")).toBe("user");
    expect(roleForEmail("anton.sytnyk@gmail.com")).toBe("admin");
    expect(roleForEmail("  ANTON.SYTNYK@Gmail.COM ")).toBe("admin");
  });

  it("defaults everyone else to user", () => {
    expect(roleForEmail("learner@example.com")).toBe("user");
  });
});

describe("roleChangeError", () => {
  it("blocks self-demotion and removing the last admin", () => {
    expect(roleChangeError(1, 1, "user", 2)).toMatch(/own admin/);
    expect(roleChangeError(1, 2, "user", 1)).toMatch(/At least one admin/);
    expect(roleChangeError(1, 2, "user", 2)).toBeNull();
    expect(roleChangeError(1, 2, "admin", 1)).toBeNull();
  });
});

describe("parseRole", () => {
  it("only accepts admin literally", () => {
    expect(parseRole("admin")).toBe("admin");
    expect(parseRole("user")).toBe("user");
    expect(parseRole(undefined)).toBe("user");
  });
});
