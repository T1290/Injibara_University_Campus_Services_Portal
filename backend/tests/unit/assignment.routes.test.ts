import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";

const assignmentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("assignment route protection", () => {
  const app = createApp();

  function call(
    method: "get" | "post" | "patch",
    path: string,
  ) {
    if (method === "get") return request(app).get(path);
    if (method === "post") return request(app).post(path);
    return request(app).patch(path);
  }

  it.each([
    ["get", "/api/v1/assignments"],
    ["get", "/api/v1/assignments/my"],
    ["get", `/api/v1/assignments/${assignmentId}`],
    ["get", `/api/v1/assignments/${assignmentId}/history`],
    ["post", `/api/v1/assignments/${assignmentId}/reassign`],
    ["patch", `/api/v1/assignments/${assignmentId}/accept`],
    ["post", `/api/v1/assignments/${assignmentId}/accept`],
    ["patch", `/api/v1/assignments/${assignmentId}/decline`],
    ["post", `/api/v1/assignments/${assignmentId}/decline`],
    ["post", "/api/v1/assignments"],
  ] as const)("rejects an unauthenticated %s %s", async (method, path) => {
    const response = await call(method, path);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      error: { code: "UNAUTHENTICATED", message: "Authentication is required" },
    });
  });
});
