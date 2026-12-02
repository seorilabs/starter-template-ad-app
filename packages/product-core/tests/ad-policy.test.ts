import { describe, expect, it } from "vitest";
import { AdFrequencyGuard, createInitialAdFrequencyState } from "../src/ad-policy.js";

const BASE_MS = Date.parse("2026-12-02T09:00:00.000Z");

describe("AdFrequencyGuard", () => {
  it("blocks all formats when consent does not allow ad requests", () => {
    const guard = new AdFrequencyGuard(createInitialAdFrequencyState(BASE_MS));
    guard.startNewSession(BASE_MS);
    guard.recordCoreAction();
    guard.recordCoreAction();

    expect(guard.canShowInterstitial(BASE_MS, false)).toEqual({
      shown: false,
      rewarded: false,
      reason: "no_consent",
    });
    expect(guard.canShowRewarded(false)).toEqual({
      shown: false,
      rewarded: false,
      reason: "no_consent",
    });
    expect(guard.canShowAppOpen(BASE_MS, false)).toEqual({
      shown: false,
      rewarded: false,
      reason: "no_consent",
    });
  });

  it("exempts the first session from forced interstitials and app-open ads", () => {
    const guard = new AdFrequencyGuard(createInitialAdFrequencyState(BASE_MS));
    guard.recordCoreAction();
    guard.recordCoreAction();

    expect(guard.canShowInterstitial(BASE_MS, true).reason).toBe("first_session_exempt");
    expect(guard.canShowAppOpen(BASE_MS, true).reason).toBe("first_session_exempt");
    expect(guard.canShowRewarded(true).shown).toBe(true);
  });

  it("enforces action threshold, cooldown, and post-rewarded grace period", () => {
    const guard = new AdFrequencyGuard(createInitialAdFrequencyState(BASE_MS), {
      minActionsBeforeInterstitial: 2,
      interstitialCooldownMs: 120_000,
      postRewardedGraceMs: 180_000,
    });

    guard.startNewSession(BASE_MS);
    guard.recordCoreAction();
    expect(guard.canShowInterstitial(BASE_MS, true).reason).toBe("min_actions_not_met");

    guard.recordCoreAction();
    expect(guard.canShowInterstitial(BASE_MS, true).shown).toBe(true);
    guard.recordInterstitialShown(BASE_MS);

    // Action counter resets after interstitial
    guard.recordCoreAction();
    guard.recordCoreAction();
    expect(guard.canShowInterstitial(BASE_MS + 60_000, true).reason).toBe("cooldown");
    expect(guard.canShowInterstitial(BASE_MS + 120_000, true).shown).toBe(true);

    // Rewarded video suppresses forced interstitial for grace period
    guard.recordRewardedCompleted(BASE_MS + 130_000);
    expect(guard.canShowInterstitial(BASE_MS + 200_000, true).reason).toBe("cooldown");
    expect(guard.canShowInterstitial(BASE_MS + 310_000, true).shown).toBe(true);
  });

  it("caps app-open ads per UTC day and resets on the next day", () => {
    const guard = new AdFrequencyGuard(createInitialAdFrequencyState(BASE_MS), {
      maxAppOpenPerDay: 2,
      appOpenCooldownMs: 1_800_000,
    });
    guard.startNewSession(BASE_MS);

    expect(guard.canShowAppOpen(BASE_MS, true).shown).toBe(true);
    guard.recordAppOpenShown(BASE_MS);

    expect(guard.canShowAppOpen(BASE_MS + 600_000, true).reason).toBe("cooldown");
    expect(guard.canShowAppOpen(BASE_MS + 1_800_000, true).shown).toBe(true);
    guard.recordAppOpenShown(BASE_MS + 1_800_000);

    expect(guard.canShowAppOpen(BASE_MS + 7_200_000, true).reason).toBe("daily_cap");

    const nextDayMs = Date.parse("2026-12-03T01:00:00.000Z");
    expect(guard.canShowAppOpen(nextDayMs, true).shown).toBe(true);
  });
});
