import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";

const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("request route protection", () => {
  const app = createApp();

  function call(method: "get" | "post" | "patch", path: string) {
    if (method === "get") return request(app).get(path);
    if (method === "post") return request(app).post(path);
    return request(app).patch(path);
  }

  it.each([
    ["get", "/api/v1/requests"],
    ["post", "/api/v1/requests"],
    ["get", `/api/v1/requests/${requestId}`],
    ["get", `/api/v1/requests/${requestId}/history`],
    ["patch", `/api/v1/requests/${requestId}`],
    ["post", `/api/v1/requests/${requestId}/cancel`],
    ["post", `/api/v1/requests/${requestId}/assignments`],
    ["post", `/api/v1/requests/${requestId}/assignments/reassign`],
    ["get", `/api/v1/requests/${requestId}/assignments`],
    ["post", `/api/v1/requests/${requestId}/work-updates`],
    ["get", `/api/v1/requests/${requestId}/work-updates`],
    ["post", `/api/v1/requests/${requestId}/clarifications`],
    ["get", `/api/v1/requests/${requestId}/clarifications`],
    ["post", `/api/v1/requests/${requestId}/resolutions`],
    ["get", `/api/v1/requests/${requestId}/resolutions`],
    ["post", `/api/v1/requests/${requestId}/close`],
    ["post", `/api/v1/requests/${requestId}/reopen`],
    ["get", `/api/v1/requests/${requestId}/work-history`],
  ] as const)("rejects an unauthenticated %s %s", async (method, path) => {
    const response = await call(method, path);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      error: { code: "UNAUTHENTICATED", message: "Authentication is required" },
    });
  });
});
