import { describe, expect, it } from "vitest";
import { shouldRequestStoreReview } from "../src/review-policy.js";

const DAY_MS = 86_400_000;
const BASE_MS = Date.parse("2026-12-01T00:00:00.000Z");

describe("shouldRequestStoreReview", () => {
  it("waits until user completes enough jobs and returns after minimum days", () => {
    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 2, lastPromptedAtMs: null },
        BASE_MS + 5 * DAY_MS,
      ),
    ).toBe(false);

    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 3, lastPromptedAtMs: null },
        BASE_MS + 1 * DAY_MS,
      ),
    ).toBe(false);

    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 3, lastPromptedAtMs: null },
        BASE_MS + 2 * DAY_MS,
      ),
    ).toBe(true);
  });

  it("enforces cooldown after a previous review prompt", () => {
    const promptedAt = BASE_MS + 3 * DAY_MS;
    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 10, lastPromptedAtMs: promptedAt },
        promptedAt + 59 * DAY_MS,
      ),
    ).toBe(false);

    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 10, lastPromptedAtMs: promptedAt },
        promptedAt + 60 * DAY_MS,
      ),
    ).toBe(true);
  });
});
