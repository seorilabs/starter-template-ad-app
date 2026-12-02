import MobileAds, {
  AdEventType,
  AppOpenAd,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
} from "react-native-google-mobile-ads";
import type {
  AdConsentState,
  AdFrequencyGuard,
  AdPort,
  AdShowResult,
  AnalyticsPort,
  ClockPort,
} from "@seorilabs/product-core";
import { resolveAdUnitIds, type AdUnitIds } from "./ad-config";

export interface AdMobAdapterDeps {
  guard: AdFrequencyGuard;
  clock: ClockPort;
  analytics: AnalyticsPort;
  getConsent: () => AdConsentState;
  unitIds?: AdUnitIds;
}

export class AdMobAdapter implements AdPort {
  private readonly unitIds: AdUnitIds;
  private initialized = false;
  private interstitial: InterstitialAd | null = null;
  private interstitialLoaded = false;
  private rewarded: RewardedAd | null = null;
  private rewardedLoaded = false;
  private appOpen: AppOpenAd | null = null;
  private appOpenLoaded = false;

  constructor(private readonly deps: AdMobAdapterDeps) {
    this.unitIds = deps.unitIds ?? resolveAdUnitIds();
  }

  async ensureInitialized(): Promise<boolean> {
    if (!this.deps.getConsent().canRequestAds) {
      return false;
    }
    if (!this.initialized) {
      await MobileAds().initialize();
      this.initialized = true;
    }
    return true;
  }

  async preload(): Promise<void> {
    const ready = await this.ensureInitialized();
    if (!ready) {
      return;
    }
    this.loadInterstitial();
    this.loadRewarded();
    this.loadAppOpen();
  }

  async showInterstitial(placement: string): Promise<AdShowResult> {
    const now = this.deps.clock.nowMs();
    const check = this.deps.guard.canShowInterstitial(now, this.deps.getConsent().canRequestAds);
    if (!check.shown) {
      return check;
    }
    if (!this.interstitial || !this.interstitialLoaded) {
      this.loadInterstitial();
      return { shown: false, rewarded: false, reason: "not_loaded" };
    }

    const ad = this.interstitial;
    this.interstitialLoaded = false;
    return new Promise<AdShowResult>((resolve) => {
      const unsubClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
        unsubClosed();
        unsubError();
        this.deps.guard.recordInterstitialShown(this.deps.clock.nowMs());
        this.deps.analytics.track("ad_interstitial_shown", { placement });
        this.loadInterstitial();
        resolve({ shown: true, rewarded: false });
      });
      const unsubError = ad.addAdEventListener(AdEventType.ERROR, () => {
        unsubClosed();
        unsubError();
        this.loadInterstitial();
        resolve({ shown: false, rewarded: false, reason: "error" });
      });
      ad.show().catch(() => {
        unsubClosed();
        unsubError();
        this.loadInterstitial();
        resolve({ shown: false, rewarded: false, reason: "error" });
      });
    });
  }

  async showRewarded(placement: string): Promise<AdShowResult> {
    const check = this.deps.guard.canShowRewarded(this.deps.getConsent().canRequestAds);
    if (!check.shown) {
      return check;
    }
    if (!this.rewarded || !this.rewardedLoaded) {
      this.loadRewarded();
      return { shown: false, rewarded: false, reason: "not_loaded" };
    }

    const ad = this.rewarded;
    this.rewardedLoaded = false;
    let earnedReward = false;

    return new Promise<AdShowResult>((resolve) => {
      const unsubEarned = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earnedReward = true;
      });
      const unsubClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
        unsubEarned();
        unsubClosed();
        unsubError();
        if (earnedReward) {
          this.deps.guard.recordRewardedCompleted(this.deps.clock.nowMs());
          this.deps.analytics.track("ad_rewarded_completed", { placement });
        }
        this.loadRewarded();
        resolve({
          shown: true,
          rewarded: earnedReward,
          reason: earnedReward ? undefined : "dismissed",
        });
      });
      const unsubError = ad.addAdEventListener(AdEventType.ERROR, () => {
        unsubEarned();
        unsubClosed();
        unsubError();
        this.loadRewarded();
        resolve({ shown: false, rewarded: false, reason: "error" });
      });
      ad.show().catch(() => {
        unsubEarned();
        unsubClosed();
        unsubError();
        this.loadRewarded();
        resolve({ shown: false, rewarded: false, reason: "error" });
      });
    });
  }

  async showAppOpen(placement: string): Promise<AdShowResult> {
    const now = this.deps.clock.nowMs();
    const check = this.deps.guard.canShowAppOpen(now, this.deps.getConsent().canRequestAds);
    if (!check.shown) {
      return check;
    }
    if (!this.appOpen || !this.appOpenLoaded) {
      this.loadAppOpen();
      return { shown: false, rewarded: false, reason: "not_loaded" };
    }

    const ad = this.appOpen;
    this.appOpenLoaded = false;
    return new Promise<AdShowResult>((resolve) => {
      const unsubClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
        unsubClosed();
        unsubError();
        this.deps.guard.recordAppOpenShown(this.deps.clock.nowMs());
        this.deps.analytics.track("ad_app_open_shown", { placement });
        this.loadAppOpen();
        resolve({ shown: true, rewarded: false });
      });
      const unsubError = ad.addAdEventListener(AdEventType.ERROR, () => {
        unsubClosed();
        unsubError();
        this.loadAppOpen();
        resolve({ shown: false, rewarded: false, reason: "error" });
      });
      ad.show().catch(() => {
        unsubClosed();
        unsubError();
        this.loadAppOpen();
        resolve({ shown: false, rewarded: false, reason: "error" });
      });
    });
  }

  private loadInterstitial(): void {
    const ad = InterstitialAd.createForAdRequest(this.unitIds.interstitial);
    ad.addAdEventListener(AdEventType.LOADED, () => {
      this.interstitialLoaded = true;
    });
    ad.addAdEventListener(AdEventType.ERROR, () => {
      this.interstitialLoaded = false;
    });
    this.interstitial = ad;
    ad.load();
  }

  private loadRewarded(): void {
    const ad = RewardedAd.createForAdRequest(this.unitIds.rewarded);
    ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      this.rewardedLoaded = true;
    });
    ad.addAdEventListener(AdEventType.ERROR, () => {
      this.rewardedLoaded = false;
    });
    this.rewarded = ad;
    ad.load();
  }

  private loadAppOpen(): void {
    const ad = AppOpenAd.createForAdRequest(this.unitIds.appOpen);
    ad.addAdEventListener(AdEventType.LOADED, () => {
      this.appOpenLoaded = true;
    });
    ad.addAdEventListener(AdEventType.ERROR, () => {
      this.appOpenLoaded = false;
    });
    this.appOpen = ad;
    ad.load();
  }
}
