import React from "react";
import { StyleSheet, View } from "react-native";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import { resolveAdUnitIds } from "./ad-config";

interface AnchoredBannerProps {
  canRequestAds: boolean;
}

/**
 * Anchored adaptive banner placed at the bottom edge with a visual divider
 * and generous vertical spacing to prevent accidental clicks near action buttons.
 */
export function AnchoredBanner({ canRequestAds }: AnchoredBannerProps) {
  if (!canRequestAds) {
    return null;
  }

  const unitId = resolveAdUnitIds().banner;
  return (
    <View style={styles.container}>
      <BannerAd unitId={unitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#334155",
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: "#0F172A",
  },
});
