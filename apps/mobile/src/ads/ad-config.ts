import { Platform } from "react-native";
import { TestIds } from "react-native-google-mobile-ads";

export interface AdUnitIds {
  banner: string;
  interstitial: string;
  rewarded: string;
  appOpen: string;
}

function selectUnitId(prodValue: string | undefined, testId: string): string {
  // Always force Google test unit IDs in dev builds to protect AdMob account from invalid traffic (IVT).
  if (__DEV__ || !prodValue || prodValue.trim().length === 0) {
    return testId;
  }
  return prodValue.trim();
}

export function resolveAdUnitIds(): AdUnitIds {
  if (Platform.OS === "ios") {
    return {
      banner: selectUnitId(process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID, TestIds.ADAPTIVE_BANNER),
      interstitial: selectUnitId(
        process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_ID,
        TestIds.INTERSTITIAL,
      ),
      rewarded: selectUnitId(process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED_ID, TestIds.REWARDED),
      appOpen: selectUnitId(process.env.EXPO_PUBLIC_ADMOB_IOS_APP_OPEN_ID, TestIds.APP_OPEN),
    };
  }

  return {
    banner: selectUnitId(process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID, TestIds.ADAPTIVE_BANNER),
    interstitial: selectUnitId(
      process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_ID,
      TestIds.INTERSTITIAL,
    ),
    rewarded: selectUnitId(process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED_ID, TestIds.REWARDED),
    appOpen: selectUnitId(process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_OPEN_ID, TestIds.APP_OPEN),
  };
}
