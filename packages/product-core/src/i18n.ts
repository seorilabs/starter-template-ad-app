export const SUPPORTED_LOCALES = [
  "en",
  "ko",
  "ja",
  "de",
  "fr",
  "es",
  "pt-BR",
  "it",
  "nl",
  "pl",
  "tr",
  "id",
  "vi",
  "zh-Hans",
  "zh-Hant",
] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export type TranslationDict = Record<string, string>;
export type TranslationCatalog = Record<SupportedLocale, TranslationDict>;

const LOCALE_SET = new Set<string>(SUPPORTED_LOCALES);

export function resolveSupportedLocale(rawTag: string | null | undefined): SupportedLocale {
  if (!rawTag) {
    return "en";
  }
  const normalized = rawTag.trim().replace(/_/g, "-");
  if (LOCALE_SET.has(normalized)) {
    return normalized as SupportedLocale;
  }

  const lower = normalized.toLowerCase();
  if (lower.startsWith("pt")) {
    return "pt-BR";
  }
  if (lower.startsWith("zh")) {
    if (lower.includes("hant") || lower.includes("-tw") || lower.includes("-hk") || lower.includes("-mo")) {
      return "zh-Hant";
    }
    return "zh-Hans";
  }

  const base = lower.split("-")[0] ?? "en";
  if (LOCALE_SET.has(base)) {
    return base as SupportedLocale;
  }
  return "en";
}

export function formatMessage(
  catalog: TranslationCatalog,
  locale: SupportedLocale,
  key: string,
  params?: Record<string, string | number>,
): string {
  const template = catalog[locale]?.[key] ?? catalog.en[key] ?? key;
  if (!params) {
    return template;
  }
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    const value = params[name];
    return value === undefined ? `{{${name}}}` : String(value);
  });
}
