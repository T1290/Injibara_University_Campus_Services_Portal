import { describe, expect, it } from "vitest";
import {
  closeRequestSchema,
  createClarificationSchema,
  createWorkUpdateSchema,
  rejectResolutionSchema,
  reopenRequestSchema,
  respondClarificationSchema,
  submitResolutionSchema,
} from "../../src/validators/work.validator";

const requestStatuses = ["IN_PROGRESS", "ESCALATED"];

describe("work validators", () => {
  it("validates work updates", () => {
    expect(createWorkUpdateSchema.safeParse({ note: "Replaced the valve" }).success).toBe(true);
    expect(
      createWorkUpdateSchema.safeParse({
        note: "Replaced the valve",
        progressStatus: "IN_PROGRESS",
        isInternal: true,
        timeSpentMinutes: 45,
      }).success,
    ).toBe(true);
    expect(createWorkUpdateSchema.safeParse({ note: "no" }).success).toBe(false);
    expect(createWorkUpdateSchema.safeParse({ note: "x".repeat(4001) }).success).toBe(false);
    expect(createWorkUpdateSchema.safeParse({ note: "valid note", progressStatus: "RESOLVED" }).success).toBe(false);
    expect(createWorkUpdateSchema.safeParse({ note: "valid note", timeSpentMinutes: 0 }).success).toBe(false);
    for (const status of requestStatuses) {
      expect(createWorkUpdateSchema.safeParse({ note: "valid note", progressStatus: status }).success).toBe(true);
    }
  });

  it("validates clarification payloads", () => {
    expect(createClarificationSchema.safeParse({ question: "Which room?" }).success).toBe(true);
    expect(createClarificationSchema.safeParse({ question: "Hi" }).success).toBe(false);
    expect(respondClarificationSchema.safeParse({ response: "Room 204" }).success).toBe(true);
    expect(respondClarificationSchema.safeParse({ response: "" }).success).toBe(false);
  });

  it("validates resolution submission and review", () => {
    const valid = {
      problemIdentified: "Broken pipe under the sink",
      workCompleted: "Replaced the pipe section",
      outcome: "No further leak observed",
    };
    expect(submitResolutionSchema.safeParse(valid).success).toBe(true);
    expect(submitResolutionSchema.safeParse({ ...valid, notes: "Monitor for 24h" }).success).toBe(true);
    expect(submitResolutionSchema.safeParse({ ...valid, problemIdentified: "" }).success).toBe(false);
    expect(submitResolutionSchema.safeParse({ ...valid, workCompleted: "no" }).success).toBe(false);
    expect(rejectResolutionSchema.safeParse({ reason: "Insufficient evidence" }).success).toBe(true);
    expect(rejectResolutionSchema.safeParse({ reason: "no" }).success).toBe(false);
  });

  it("validates closure and reopening", () => {
    expect(closeRequestSchema.safeParse({}).success).toBe(true);
    expect(closeRequestSchema.safeParse({ closureNote: "Verified by supervisor" }).success).toBe(true);
    expect(reopenRequestSchema.safeParse({ reason: "The leak returned" }).success).toBe(true);
    expect(reopenRequestSchema.safeParse({ reason: "no" }).success).toBe(false);
  });
});
