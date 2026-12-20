import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";

const LOCAL_ORIGIN = "http://localhost:5173";
const PRODUCTION_ORIGIN = "https://inu-campserve-frontend.vercel.app";
const UNAPPROVED_ORIGIN = "https://unapproved.example.com";

/**
 * The allowlist is read when `src/config/env` is first imported, so the
 * environment is set before the application is dynamically imported.
 */
describe("CORS origin allowlist", () => {
  let app: Express;

  beforeAll(async () => {
    process.env.CORS_ORIGIN = `${LOCAL_ORIGIN}, ${PRODUCTION_ORIGIN}`;
    const { createApp } = await import("../../src/app");
    app = createApp();
  });

  it("accepts the local frontend origin", async () => {
    const response = await request(app).get("/health").set("Origin", LOCAL_ORIGIN);

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(LOCAL_ORIGIN);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("accepts the production Vercel origin", async () => {
    const response = await request(app).get("/health").set("Origin", PRODUCTION_ORIGIN);

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(PRODUCTION_ORIGIN);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("rejects an unapproved origin", async () => {
    const response = await request(app).get("/health").set("Origin", UNAPPROVED_ORIGIN);

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("answers OPTIONS preflight for an approved origin", async () => {
    const response = await request(app)
      .options("/api/v1/auth/login")
      .set("Origin", PRODUCTION_ORIGIN)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(PRODUCTION_ORIGIN);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
  });

  it("does not grant CORS headers on preflight for an unapproved origin", async () => {
    const response = await request(app)
      .options("/api/v1/auth/login")
      .set("Origin", UNAPPROVED_ORIGIN)
      .set("Access-Control-Request-Method", "POST");

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("keeps serving requests without an Origin header", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
  });
});
