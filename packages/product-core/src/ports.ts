export interface ClockPort {
  nowMs(): number;
}

export interface KeyValueStoragePort {
  getString(key: string): Promise<string | null>;
  setString(key: string, value: string): Promise<void>;
  deleteKey(key: string): Promise<void>;
  clearAll(): Promise<void>;
}

export type AnalyticsParams = Record<string, string | number | boolean | null | undefined>;

export interface AnalyticsPort {
  track(eventName: string, params?: AnalyticsParams): void;
  setUserProperty(key: string, value: string): void;
}

export class NoopAnalyticsPort implements AnalyticsPort {
  track(_eventName: string, _params?: AnalyticsParams): void {
    // Zero-Firebase default: rely on Play Console + AdMob Console until an app scales.
  }

  setUserProperty(_key: string, _value: string): void {
    // No-op by default.
  }
}

export type AdPlacement = "interstitial_task_complete" | "rewarded_unlock" | "app_open_resume";

export interface AdConsentState {
  canRequestAds: boolean;
  isPrivacyOptionsRequired: boolean;
}

export interface AdConsentPort {
  syncConsent(): Promise<AdConsentState>;
  showPrivacyOptionsForm(): Promise<AdConsentState>;
}

export interface AdShowResult {
  shown: boolean;
  rewarded: boolean;
  reason?:
    | "no_consent"
    | "first_session_exempt"
    | "cooldown"
    | "daily_cap"
    | "min_actions_not_met"
    | "not_loaded"
    | "dismissed"
    | "error";
}

export interface AdPort {
  preload(): Promise<void>;
  showInterstitial(placement: string): Promise<AdShowResult>;
  showRewarded(placement: string): Promise<AdShowResult>;
  showAppOpen(placement: string): Promise<AdShowResult>;
}

export interface ReviewPort {
  isAvailable(): Promise<boolean>;
  requestReview(): Promise<void>;
}
