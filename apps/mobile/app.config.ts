import type { ExpoConfig } from "expo/config";

// Public-repo safe defaults: official Google Mobile Ads test App IDs.
// Production App IDs are injected via GitHub Actions repository variables or local .env at release build time.
const TEST_ADMOB_ANDROID_APP_ID = "ca-app-pub-3940256099942544~3347511713";
const TEST_ADMOB_IOS_APP_ID = "ca-app-pub-3940256099942544~1458002511";

const APP_NAME = process.env.EXPO_PUBLIC_APP_NAME || "AdApp Starter";
const APP_SLUG = process.env.EXPO_PUBLIC_APP_SLUG || "ad-app-starter";
const ANDROID_PACKAGE = process.env.EXPO_PUBLIC_ANDROID_PACKAGE || "com.seorilabs.adappstarter";
const IOS_BUNDLE_ID = process.env.EXPO_PUBLIC_IOS_BUNDLE_ID || "com.seorilabs.adappstarter";

const ADMOB_ANDROID_APP_ID =
  process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID || TEST_ADMOB_ANDROID_APP_ID;
const ADMOB_IOS_APP_ID = process.env.EXPO_PUBLIC_ADMOB_IOS_APP_ID || TEST_ADMOB_IOS_APP_ID;

const config: ExpoConfig = {
  name: APP_NAME,
  slug: APP_SLUG,
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#0F172A",
    },
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.ACCESS_FINE_LOCATION",
      "android.permission.ACCESS_COARSE_LOCATION",
    ],
  },
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSUserTrackingUsageDescription:
        "This identifier will be used to deliver more relevant ads and keep the app free.",
    },
  },
  plugins: [
    [
      "expo-build-properties",
      {
        android: {
          compileSdkVersion: 36,
          targetSdkVersion: 36,
          minSdkVersion: 24,
        },
        ios: {
          deploymentTarget: "16.4",
        },
      },
    ],
    "expo-localization",
    "expo-sqlite",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#0F172A",
        image: "./assets/splash-icon.png",
        imageWidth: 160,
        resizeMode: "contain",
      },
    ],
    [
      "react-native-google-mobile-ads",
      {
        androidAppId: ADMOB_ANDROID_APP_ID,
        iosAppId: ADMOB_IOS_APP_ID,
        delayAppMeasurementInit: true,
        userTrackingUsageDescription:
          "This identifier will be used to deliver more relevant ads and keep the app free.",
      },
    ],
    "./plugins/with-seori-android-release",
  ],
  extra: {
    appSlug: APP_SLUG,
    privacyPolicyUrl:
      process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL || "https://www.seorilabs.com/privacy/",
    supportEmail: "cs@seorilabs.com",
  },
};

export default config;
