import { afterEach, describe, expect, it } from "vitest";
import type { Request } from "express";
import { appUrl, googleEnabled } from "../src/google.js";

describe("googleEnabled", () => {
  afterEach(() => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.APP_URL;
  });

  it("needs both client id and secret", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    expect(googleEnabled()).toBe(false);
    process.env.GOOGLE_CLIENT_ID = "id";
    expect(googleEnabled()).toBe(false);
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    expect(googleEnabled()).toBe(true);
  });
});

describe("appUrl", () => {
  afterEach(() => {
    delete process.env.APP_URL;
    delete process.env.RENDER_EXTERNAL_URL;
  });

  it("prefers APP_URL and strips a trailing slash", () => {
    process.env.APP_URL = "https://voccoach.onrender.com/";
    expect(appUrl({} as Request)).toBe("https://voccoach.onrender.com");
  });

  it("builds a URL from forwarded headers", () => {
    delete process.env.APP_URL;
    delete process.env.RENDER_EXTERNAL_URL;
    const req = {
      headers: { "x-forwarded-proto": "https", "x-forwarded-host": "voccoach.onrender.com" },
      protocol: "http",
      get: () => "localhost:4000",
    } as unknown as Request;
    expect(appUrl(req)).toBe("https://voccoach.onrender.com");
  });
});
