export interface BackupEnvelope<T> {
  schemaVersion: 1;
  appSlug: string;
  exportedAtIso: string;
  payload: T;
}

export function createBackupEnvelope<T>(
  appSlug: string,
  payload: T,
  nowMs: number,
): BackupEnvelope<T> {
  return {
    schemaVersion: 1,
    appSlug,
    exportedAtIso: new Date(nowMs).toISOString(),
    payload,
  };
}

export function parseBackupEnvelope<T>(
  rawJson: string,
  expectedAppSlug: string,
): BackupEnvelope<T> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid backup JSON");
  }

  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Backup payload must be a JSON object");
  }

  const candidate = parsed as Partial<BackupEnvelope<T>>;
  if (candidate.schemaVersion !== 1) {
    throw new Error(`Unsupported backup schemaVersion: ${String(candidate.schemaVersion)}`);
  }
  if (candidate.appSlug !== expectedAppSlug) {
    throw new Error(`Backup belongs to another app: ${String(candidate.appSlug)}`);
  }
  if (typeof candidate.exportedAtIso !== "string" || candidate.payload === undefined) {
    throw new Error("Incomplete backup envelope");
  }

  return candidate as BackupEnvelope<T>;
}
