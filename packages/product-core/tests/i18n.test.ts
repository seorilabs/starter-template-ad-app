import { describe, expect, it } from "vitest";
import { formatMessage, resolveSupportedLocale, SUPPORTED_LOCALES } from "../src/i18n.js";

describe("i18n core helpers", () => {
  it("resolves regional tags and falls back to English", () => {
    expect(SUPPORTED_LOCALES).toHaveLength(15);
    expect(resolveSupportedLocale("en-US")).toBe("en");
    expect(resolveSupportedLocale("ko_KR")).toBe("ko");
    expect(resolveSupportedLocale("pt-PT")).toBe("pt-BR");
    expect(resolveSupportedLocale("zh-TW")).toBe("zh-Hant");
    expect(resolveSupportedLocale("zh-CN")).toBe("zh-Hans");
    expect(resolveSupportedLocale("sv-SE")).toBe("en");
    expect(resolveSupportedLocale(undefined)).toBe("en");
  });

  it("formats interpolation tokens and falls back to en when a key is missing", () => {
    const catalog = Object.fromEntries(
      SUPPORTED_LOCALES.map((loc) => [loc, {}]),
    ) as Record<(typeof SUPPORTED_LOCALES)[number], Record<string, string>>;
    catalog.en = { greeting: "Saved {{count}} items", fallbackOnly: "Offline mode" };
    catalog.ko = { greeting: "{{count}}개 저장됨" };

    expect(formatMessage(catalog, "ko", "greeting", { count: 4 })).toBe("4개 저장됨");
    expect(formatMessage(catalog, "ko", "fallbackOnly")).toBe("Offline mode");
  });
});
