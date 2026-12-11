import { strings } from "../i18n/en";
import { CURRENT_DOC_VERSION } from "./types";

export type MigrateResult =
  | { ok: true; value: Record<string, unknown>; migratedFrom?: number }
  | { ok: false; error: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Migrates raw parsed JSON data to the current schema version keyed on `v`.
 */
export function migrate(raw: unknown): MigrateResult {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: strings.errors.notAnObject };
  }

  const version = raw.v;
  if (version === undefined) {
    return { ok: false, error: strings.errors.missingVersion };
  }
  if (
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < 1
  ) {
    return { ok: false, error: strings.errors.invalidVersion };
  }

  switch (version) {
    case CURRENT_DOC_VERSION:
      return { ok: true, value: raw };
    default:
      return {
        ok: false,
        error: strings.errors.unsupportedVersion(version),
      };
  }
}
