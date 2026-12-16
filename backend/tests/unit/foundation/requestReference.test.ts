import { describe, expect, it, vi } from "vitest";
import {
  MAX_REFERENCE_GENERATION_ATTEMPTS,
  createWithUniqueReference,
  generateRequestReference,
  isReferenceCollision,
} from "../../../src/utils/requestReference";

function collisionError(target: unknown = ["reference_number"]) {
  return Object.assign(new Error("Unique constraint failed"), {
    code: "P2002",
    meta: { target },
  });
}

describe("request reference generation", () => {
  it("formats a human-readable reference with year and padded sequence", () => {
    const reference = generateRequestReference({
      now: new Date("2026-04-01T00:00:00Z"),
      randomInt: () => 42,
    });
    expect(reference).toBe("INU-2026-000042");
  });

  it("pads short sequences and handles the maximum sequence", () => {
    expect(generateRequestReference({ now: new Date("2026-01-01"), randomInt: () => 7 })).toBe(
      "INU-2026-000007",
    );
    expect(
      generateRequestReference({ now: new Date("2026-01-01"), randomInt: () => 999_999 }),
    ).toBe("INU-2026-999999");
  });

  it("uses the UTC year", () => {
    expect(
      generateRequestReference({
        now: new Date("2027-01-01T00:00:00Z"),
        randomInt: () => 1,
      }),
    ).toBe("INU-2027-000001");
  });
});

describe("reference collision detection", () => {
  it("recognises a reference unique-constraint error", () => {
    expect(isReferenceCollision(collisionError(["reference_number"]))).toBe(true);
    expect(isReferenceCollision(collisionError("reference_number"))).toBe(true);
    expect(isReferenceCollision(collisionError(["users_email_key"]))).toBe(false);
  });

  it("ignores unrelated errors", () => {
    expect(isReferenceCollision(Object.assign(new Error("x"), { code: "P2003" }))).toBe(false);
    expect(isReferenceCollision(new Error("network"))).toBe(false);
    expect(isReferenceCollision(null)).toBe(false);
  });
});

describe("createWithUniqueReference", () => {
  it("retries after a reference collision and returns the created record", async () => {
    const create = vi
      .fn()
      .mockRejectedValueOnce(collisionError())
      .mockResolvedValueOnce({ id: "request-1" });

    await expect(
      createWithUniqueReference(create, { randomInt: () => 1 }),
    ).resolves.toEqual({ id: "request-1" });
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0]).toMatch(/^INU-\d{4}-\d{6}$/);
  });

  it("does not retry unrelated errors", async () => {
    const failure = Object.assign(new Error("email exists"), {
      code: "P2002",
      meta: { target: ["email"] },
    });
    const create = vi.fn().mockRejectedValue(failure);

    await expect(createWithUniqueReference(create)).rejects.toBe(failure);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("stops after the maximum number of attempts", async () => {
    const create = vi.fn().mockRejectedValue(collisionError());

    await expect(createWithUniqueReference(create, { maxAttempts: 3 })).rejects.toBeTruthy();
    expect(create).toHaveBeenCalledTimes(3);
    expect(MAX_REFERENCE_GENERATION_ATTEMPTS).toBeGreaterThanOrEqual(3);
  });
});
