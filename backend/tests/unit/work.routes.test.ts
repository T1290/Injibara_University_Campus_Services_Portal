import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";

const clarificationId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const resolutionId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

describe("clarification and resolution route protection", () => {
  const app = createApp();

  function call(method: "get" | "post", path: string) {
    return method === "get" ? request(app).get(path) : request(app).post(path);
  }

  it.each([
    ["post", `/api/v1/clarifications/${clarificationId}/respond`],
    ["post", `/api/v1/resolutions/${resolutionId}/approve`],
    ["post", `/api/v1/resolutions/${resolutionId}/reject`],
  ] as const)("rejects an unauthenticated %s %s", async (method, path) => {
    const response = await call(method, path);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      error: { code: "UNAUTHENTICATED", message: "Authentication is required" },
    });
  });
});
