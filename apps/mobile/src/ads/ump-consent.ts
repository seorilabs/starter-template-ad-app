import {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  type AdsConsentInfo,
} from "react-native-google-mobile-ads";
import type { AdConsentPort, AdConsentState } from "@seorilabs/product-core";

function mapConsentInfo(info: AdsConsentInfo): AdConsentState {
  return {
    canRequestAds: Boolean(info.canRequestAds),
    isPrivacyOptionsRequired:
      info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  };
}

export class UmpConsentAdapter implements AdConsentPort {
  async syncConsent(): Promise<AdConsentState> {
    try {
      await AdsConsent.requestInfoUpdate();
      const info = await AdsConsent.loadAndShowConsentFormIfRequired();
      return mapConsentInfo(info);
    } catch {
      try {
        const cached = await AdsConsent.getConsentInfo();
        return mapConsentInfo(cached);
      } catch {
        return { canRequestAds: false, isPrivacyOptionsRequired: false };
      }
    }
  }

  async showPrivacyOptionsForm(): Promise<AdConsentState> {
    try {
      const info = await AdsConsent.showPrivacyOptionsForm();
      return mapConsentInfo(info);
    } catch {
      const cached = await AdsConsent.getConsentInfo();
      return mapConsentInfo(cached);
    }
  }
}
