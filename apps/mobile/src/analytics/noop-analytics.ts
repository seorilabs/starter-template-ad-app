import { NoopAnalyticsPort, type AnalyticsPort } from "@seorilabs/product-core";

/**
 * Zero-Firebase default analytics adapter.
 * When an app passes the 90-day validation threshold, replace only this factory
 * with a shared Firebase Analytics-Lite adapter without touching product-core or UI.
 */
export function createAnalyticsAdapter(): AnalyticsPort {
  return new NoopAnalyticsPort();
}
