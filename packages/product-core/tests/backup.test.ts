import { describe, expect, it } from "vitest";
import { createBackupEnvelope, parseBackupEnvelope } from "../src/backup.js";
import { NoopAnalyticsPort } from "../src/ports.js";

describe("backup envelope", () => {
  it("round-trips a versioned backup envelope", () => {
    const now = Date.parse("2026-12-02T10:00:00.000Z");
    const env = createBackupEnvelope("sample-ad-app", { entries: [1, 2, 3] }, now);
    const parsed = parseBackupEnvelope<{ entries: number[] }>(
      JSON.stringify(env),
      "sample-ad-app",
    );

    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.exportedAtIso).toBe("2026-12-02T10:00:00.000Z");
    expect(parsed.payload.entries).toEqual([1, 2, 3]);
  });

  it("rejects mismatched app slugs and malformed json", () => {
    const env = createBackupEnvelope("other-app", {}, Date.now());
    expect(() => parseBackupEnvelope(JSON.stringify(env), "sample-ad-app")).toThrow(
      /another app/,
    );
    expect(() => parseBackupEnvelope("{bad json", "sample-ad-app")).toThrow(/Invalid backup/);
  });

  it("keeps NoopAnalyticsPort safe to call without side effects", () => {
    const analytics = new NoopAnalyticsPort();
    expect(() => analytics.track("app_open", { ok: true })).not.toThrow();
    expect(() => analytics.setUserProperty("tier", "free")).not.toThrow();
  });
});
