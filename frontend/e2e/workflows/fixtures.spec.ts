import { test, expect, runFixtureCli, readTestDatabaseUrl } from "../fixtures/workflow";

const EXPECTED_STATUS: Record<string, string> = {
  submitted: "SUBMITTED",
  reviewed: "UNDER_REVIEW",
  assigned: "ASSIGNED",
  "in-progress": "IN_PROGRESS",
  resolved: "RESOLVED",
};

test.describe("E2E workflow fixture integration", () => {
  test("creates every fixture kind tied to one unique run id", async ({ workflow }) => {
    const references = new Set<string>();
    for (const kind of ["submitted", "reviewed", "assigned", "in-progress", "resolved"] as const) {
      const result = workflow.create(kind);
      expect(result.runId).toBe(workflow.runId);
      expect(result.status).toBe(EXPECTED_STATUS[kind]);
      expect(result.requestId).toBeTruthy();
      references.add(result.referenceNumber);
    }
    expect(references.size).toBe(5);
  });

  test("cleanup removes only records of its own run", async ({ workflow }) => {
    workflow.create("submitted");

    const foreign = runFixtureCli(["--cleanup", "--run-id", "E2E-FOREIGN-RUN-DOES-NOT-EXIST"]);
    expect(foreign.cleaned).toBe(0);

    const own = workflow.cleanup();
    expect(own.cleaned).toBe(1);

    const again = workflow.cleanup();
    expect(again.cleaned).toBe(0);
  });

  test("development database targets are rejected", () => {
    const devUrl = readTestDatabaseUrl().replace("inu_campserve_test_ci", "inu_campserve");
    expect(() => runFixtureCli(["--kind", "submitted"], { E2E_FIXTURE_TARGET: devUrl })).toThrow();
  });

  test("an effective DATABASE_URL outside the isolated database is rejected", () => {
    const devUrl = readTestDatabaseUrl().replace("inu_campserve_test_ci", "inu_campserve");
    expect(() => runFixtureCli(["--kind", "submitted"], { DATABASE_URL: devUrl })).toThrow();
  });
});
