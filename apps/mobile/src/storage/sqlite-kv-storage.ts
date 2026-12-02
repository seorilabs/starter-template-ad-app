import * as SQLite from "expo-sqlite";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { createBackupEnvelope, type KeyValueStoragePort } from "@seorilabs/product-core";

const DB_NAME = "app-local.db";

export class SqliteKvStorage implements KeyValueStoragePort {
  private dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

  private async getDb(): Promise<SQLite.SQLiteDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        const db = await SQLite.openDatabaseAsync(DB_NAME);
        await db.execAsync(
          "CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);",
        );
        return db;
      })();
    }
    return this.dbPromise;
  }

  async getString(key: string): Promise<string | null> {
    const db = await this.getDb();
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM kv_store WHERE key = ?;",
      [key],
    );
    return row ? row.value : null;
  }

  async setString(key: string, value: string): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      "INSERT INTO kv_store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;",
      [key, value],
    );
  }

  async deleteKey(key: string): Promise<void> {
    const db = await this.getDb();
    await db.runAsync("DELETE FROM kv_store WHERE key = ?;", [key]);
  }

  async clearAll(): Promise<void> {
    const db = await this.getDb();
    await db.runAsync("DELETE FROM kv_store;");
  }

  async dumpAll(): Promise<Record<string, string>> {
    const db = await this.getDb();
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      "SELECT key, value FROM kv_store ORDER BY key ASC;",
    );
    const out: Record<string, string> = {};
    for (const row of rows) {
      out[row.key] = row.value;
    }
    return out;
  }

  async exportBackupJson(appSlug: string): Promise<string> {
    const payload = await this.dumpAll();
    const envelope = createBackupEnvelope(appSlug, payload, Date.now());
    const file = new File(Paths.cache, `${appSlug}-backup.json`);
    file.write(JSON.stringify(envelope, null, 2));
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: `${appSlug} backup`,
      });
    }
    return file.uri;
  }
}
