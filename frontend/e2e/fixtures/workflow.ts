import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test as base } from "./auth";

const BACKEND_DIR = path.resolve(process.cwd(), "..", "backend");

export const FIXTURE_KINDS = ["submitted", "reviewed", "assigned", "in-progress", "resolved"] as const;

export function readTestDatabaseUrl(): string {
  const line = fs
    .readFileSync(path.join(BACKEND_DIR, ".env.test"), "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("TEST_DATABASE_URL="));
  if (!line) throw new Error("TEST_DATABASE_URL is not configured in backend/.env.test");
  return line.split("=").slice(1).join("=").trim().replace(/^"|"$/g, "");
}

/** Runs the fixture CLI with the isolated database exported to the services. */
export function runFixtureCli(args: string[], overrides: Record<string, string> = {}): any {
  const command = `npx tsx scripts/e2e-fixtures.ts ${args.join(" ")}`;
  const output = execSync(command, {
    cwd: BACKEND_DIR,
    encoding: "utf8",
    env: { ...process.env, DATABASE_URL: readTestDatabaseUrl(), ...overrides },
  });
  const lastLine = output.trim().split(/\r?\n/).filter(Boolean).pop() ?? "{}";
  return JSON.parse(lastLine);
}

export interface WorkflowFixtureApi {
  runId: string;
  create: (kind: (typeof FIXTURE_KINDS)[number]) => any;
  cleanup: () => any;
}

/**
 * Creates workflow data for one test through the fixture CLI and always cleans
 * up that run's records afterwards - including when the test fails.
 */
export const test = base.extend<{ workflow: WorkflowFixtureApi }>({
  workflow: async ({}, use, testInfo) => {
    const runId = `E2E-${Date.now()}-${testInfo.workerIndex}-${Math.floor(Math.random() * 10000)}`;
    let created = false;
    const api: WorkflowFixtureApi = {
      runId,
      create: (kind) => {
        const result = runFixtureCli(["--kind", kind, "--run-id", runId]);
        created = true;
        return result;
      },
      cleanup: () => runFixtureCli(["--cleanup", "--run-id", runId]),
    };
    await use(api);
    if (created) {
      runFixtureCli(["--cleanup", "--run-id", runId]);
    }
  },
});

export { expect } from "./auth";
