import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  AdFrequencyGuard,
  createInitialAdFrequencyState,
  shouldRequestStoreReview,
  type AdConsentState,
  type AdFrequencyState,
  type ReviewPromptState,
} from "@seorilabs/product-core";
import { AdMobAdapter } from "./ads/admob-adapter";
import { AnchoredBanner } from "./ads/AnchoredBanner";
import { UmpConsentAdapter } from "./ads/ump-consent";
import { createAnalyticsAdapter } from "./analytics/noop-analytics";
import { createTranslator, detectDeviceLocale } from "./i18n";
import { ExpoStoreReviewAdapter } from "./review/store-review-adapter";
import { SqliteKvStorage } from "./storage/sqlite-kv-storage";

void SplashScreen.preventAutoHideAsync();

const STORAGE_KEYS = {
  adState: "meta.ad_frequency_state",
  reviewState: "meta.review_prompt_state",
  completedCount: "starter.completed_count",
} as const;

export function App() {
  const locale = useMemo(() => detectDeviceLocale(), []);
  const t = useMemo(() => createTranslator(locale), [locale]);

  const storageRef = useRef(new SqliteKvStorage());
  const consentAdapterRef = useRef(new UmpConsentAdapter());
  const reviewAdapterRef = useRef(new ExpoStoreReviewAdapter());
  const analyticsRef = useRef(createAnalyticsAdapter());
  const adGuardRef = useRef<AdFrequencyGuard>(
    new AdFrequencyGuard(createInitialAdFrequencyState(Date.now())),
  );
  const consentStateRef = useRef<AdConsentState>({
    canRequestAds: false,
    isPrivacyOptionsRequired: false,
  });
  const adAdapterRef = useRef<AdMobAdapter | null>(null);
  const reviewStateRef = useRef<ReviewPromptState>({
    firstOpenAtMs: Date.now(),
    completedJobs: 0,
    lastPromptedAtMs: null,
  });

  const [ready, setReady] = useState(false);
  const [consent, setConsent] = useState<AdConsentState>(consentStateRef.current);
  const [completedCount, setCompletedCount] = useState(0);
  const [bonusUnlocked, setBonusUnlocked] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const appSlug = process.env.EXPO_PUBLIC_APP_SLUG || "ad-app-starter";
  const privacyPolicyUrl =
    process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL || "https://www.seorilabs.com/privacy/";

  const persistAdState = useCallback(async () => {
    await storageRef.current.setString(
      STORAGE_KEYS.adState,
      JSON.stringify(adGuardRef.current.getState()),
    );
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const now = Date.now();
      const rawAd = await storageRef.current.getString(STORAGE_KEYS.adState);
      if (rawAd) {
        try {
          const parsed = JSON.parse(rawAd) as AdFrequencyState;
          adGuardRef.current = new AdFrequencyGuard(parsed);
          adGuardRef.current.startNewSession(now);
        } catch {
          adGuardRef.current = new AdFrequencyGuard(createInitialAdFrequencyState(now));
        }
      } else {
        adGuardRef.current = new AdFrequencyGuard(createInitialAdFrequencyState(now));
      }
      await persistAdState();

      const rawReview = await storageRef.current.getString(STORAGE_KEYS.reviewState);
      if (rawReview) {
        try {
          reviewStateRef.current = JSON.parse(rawReview) as ReviewPromptState;
        } catch {
          reviewStateRef.current = { firstOpenAtMs: now, completedJobs: 0, lastPromptedAtMs: null };
        }
      } else {
        reviewStateRef.current = { firstOpenAtMs: now, completedJobs: 0, lastPromptedAtMs: null };
        await storageRef.current.setString(
          STORAGE_KEYS.reviewState,
          JSON.stringify(reviewStateRef.current),
        );
      }

      const rawCount = await storageRef.current.getString(STORAGE_KEYS.completedCount);
      if (rawCount && active) {
        setCompletedCount(Number.parseInt(rawCount, 10) || 0);
      }

      const nextConsent = await consentAdapterRef.current.syncConsent();
      consentStateRef.current = nextConsent;
      if (active) {
        setConsent(nextConsent);
      }

      adAdapterRef.current = new AdMobAdapter({
        guard: adGuardRef.current,
        clock: { nowMs: () => Date.now() },
        analytics: analyticsRef.current,
        getConsent: () => consentStateRef.current,
      });

      if (nextConsent.canRequestAds) {
        await adAdapterRef.current.preload();
      }

      if (active) {
        setReady(true);
        await SplashScreen.hideAsync();
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [persistAdState]);

  useEffect(() => {
    let previous = AppState.currentState;
    const sub = AppState.addEventListener("change", (next) => {
      if (previous && /inactive|background/.test(previous) && next === "active") {
        void adAdapterRef.current?.showAppOpen("app_open_resume").then(() => persistAdState());
      }
      previous = next;
    });
    return () => sub.remove();
  }, [persistAdState]);

  const handlePrimaryAction = useCallback(async () => {
    const nextCount = completedCount + 1;
    setCompletedCount(nextCount);
    await storageRef.current.setString(STORAGE_KEYS.completedCount, String(nextCount));

    adGuardRef.current.recordCoreAction();
    await adAdapterRef.current?.showInterstitial("interstitial_task_complete");
    await persistAdState();

    const now = Date.now();
    reviewStateRef.current = {
      ...reviewStateRef.current,
      completedJobs: reviewStateRef.current.completedJobs + 1,
    };
    if (shouldRequestStoreReview(reviewStateRef.current, now)) {
      if (await reviewAdapterRef.current.isAvailable()) {
        await reviewAdapterRef.current.requestReview();
        reviewStateRef.current = { ...reviewStateRef.current, lastPromptedAtMs: now };
      }
    }
    await storageRef.current.setString(
      STORAGE_KEYS.reviewState,
      JSON.stringify(reviewStateRef.current),
    );
  }, [completedCount, persistAdState]);

  const handleRewardedUnlock = useCallback(async () => {
    const result = await adAdapterRef.current?.showRewarded("rewarded_unlock");
    await persistAdState();
    if (result?.rewarded) {
      setBonusUnlocked(true);
    }
  }, [persistAdState]);

  const handlePrivacyOptions = useCallback(async () => {
    const nextConsent = await consentAdapterRef.current.showPrivacyOptionsForm();
    consentStateRef.current = nextConsent;
    setConsent(nextConsent);
    if (nextConsent.canRequestAds) {
      await adAdapterRef.current?.preload();
    }
  }, []);

  const handleExportBackup = useCallback(async () => {
    await storageRef.current.exportBackupJson(appSlug);
  }, [appSlug]);

  const handleDeleteAll = useCallback(() => {
    Alert.alert(t("settings.deleteConfirmTitle"), t("settings.deleteConfirmBody"), [
      { text: t("settings.cancel"), style: "cancel" },
      {
        text: t("settings.deleteConfirmAction"),
        style: "destructive",
        onPress: async () => {
          await storageRef.current.clearAll();
          setCompletedCount(0);
          setBonusUnlocked(false);
          setSettingsOpen(false);
          Alert.alert(t("settings.deletedNotice"));
        },
      },
    ]);
  }, [t]);

  if (!ready) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{t("app.title")}</Text>
            <Text style={styles.subtitle}>{t("app.tagline")}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSettingsOpen(true)}
            style={styles.headerButton}
          >
            <Text style={styles.headerButtonText}>{t("home.settingsButton")}</Text>
          </Pressable>
        </View>

        {/* Replace this starter workspace per product. Keep each app's IA and UI distinct. */}
        <View style={styles.main}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t("home.offlineBadge")}</Text>
          </View>

          <Text style={styles.metricText}>
            {t("home.completedCount", { count: completedCount })}
          </Text>

          {bonusUnlocked ? (
            <Text style={styles.unlockedText}>{t("home.bonusUnlocked")}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => void handlePrimaryAction()}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>{t("home.primaryAction")}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => void handleRewardedUnlock()}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>{t("home.rewardedAction")}</Text>
          </Pressable>
        </View>

        <AnchoredBanner canRequestAds={consent.canRequestAds} />

        <Modal
          visible={settingsOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setSettingsOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{t("settings.title")}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSettingsOpen(false)}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>{t("settings.close")}</Text>
                </Pressable>
              </View>

              {consent.isPrivacyOptionsRequired ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handlePrivacyOptions()}
                  style={styles.menuButton}
                >
                  <Text style={styles.menuButtonText}>{t("settings.privacyOptions")}</Text>
                </Pressable>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => void handleExportBackup()}
                style={styles.menuButton}
              >
                <Text style={styles.menuButtonText}>{t("settings.exportBackup")}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => void Linking.openURL(privacyPolicyUrl)}
                style={styles.menuButton}
              >
                <Text style={styles.menuButtonText}>{t("settings.privacyPolicy")}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={handleDeleteAll}
                style={[styles.menuButton, styles.dangerButton]}
              >
                <Text style={styles.dangerButtonText}>{t("settings.deleteAll")}</Text>
              </Pressable>

              <Text style={styles.supportText}>{t("settings.support")}</Text>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#F8FAFC",
  },
  subtitle: {
    fontSize: 13,
    color: "#94A3B8",
    marginTop: 2,
  },
  headerButton: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: "#1E293B",
  },
  headerButtonText: {
    color: "#E2E8F0",
    fontSize: 14,
    fontWeight: "600",
  },
  main: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: "center",
    gap: 16,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#1E293B",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: {
    color: "#38BDF8",
    fontSize: 12,
    fontWeight: "600",
  },
  metricText: {
    color: "#F8FAFC",
    fontSize: 28,
    fontWeight: "700",
  },
  unlockedText: {
    color: "#4ADE80",
    fontSize: 14,
    fontWeight: "600",
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "#334155",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  secondaryButtonText: {
    color: "#E2E8F0",
    fontSize: 15,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(2, 6, 23, 0.7)",
  },
  modalCard: {
    backgroundColor: "#1E293B",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  modalTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "700",
  },
  closeButton: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  closeButtonText: {
    color: "#94A3B8",
    fontSize: 14,
    fontWeight: "600",
  },
  menuButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: "#0F172A",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  menuButtonText: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "500",
  },
  dangerButton: {
    borderWidth: 1,
    borderColor: "#EF4444",
  },
  dangerButtonText: {
    color: "#FCA5A5",
    fontSize: 15,
    fontWeight: "600",
  },
  supportText: {
    color: "#94A3B8",
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
});

export default App;
