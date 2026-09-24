import { describe, expect, it } from "vitest";
import type { Request } from "express";
import { hashPassword, readCookie, verifyPassword } from "../src/guard.js";

describe("readCookie", () => {
  it("reads the named cookie and decodes the value", () => {
    const req = { headers: { cookie: "other=1; vc_session=abc%3Adef; extra=z" } } as Request;
    expect(readCookie(req, "vc_session")).toBe("abc:def");
    expect(readCookie(req, "missing")).toBe("");
  });
});

describe("password hash", () => {
  it("verifies a matching password and rejects a wrong one", async () => {
    const stored = await hashPassword("correct horse");
    expect(await verifyPassword("correct horse", stored)).toBe(true);
    expect(await verifyPassword("wrong", stored)).toBe(false);
    expect(await verifyPassword("correct horse", "")).toBe(false);
    expect(await verifyPassword("correct horse", "nocolon")).toBe(false);
  });
});
