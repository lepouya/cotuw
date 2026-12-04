import { isRecord } from "../simulation/validation";
import { devicePreferences } from "./device-preferences";

/** A type guard per setting; saved values failing it use the default. */
export type SettingsSchema<T> = {
  readonly [K in keyof T]-?: (value: unknown) => value is T[K];
};

export type SettingsStore<T extends object> = {
  settings: () => Readonly<T>;
  update: (patch: Partial<T>) => void;
  reset: () => void;
  /** Called after a change; returns an unsubscribe function. */
  onChange: (listener: (settings: Readonly<T>) => void) => () => void;
};

export const isBoolean = (value: unknown): value is boolean =>
  typeof value === "boolean";

/** Parses saved settings, keeping valid fields and defaulting the rest. */
export function readSettings<T extends object>(
  source: string | null,
  defaults: Readonly<T>,
  schema: SettingsSchema<T>,
): T {
  let saved: unknown;
  try {
    saved = JSON.parse(source ?? "null");
  } catch {
    saved = undefined;
  }
  const settings: Record<string, unknown> = { ...defaults };
  if (isRecord(saved))
    for (const key of Object.keys(schema) as (keyof T & string)[])
      if (schema[key](saved[key])) settings[key] = saved[key];
  return settings as T;
}

/** Observable settings that notify and persist only on actual changes. */
export function createSettingsStore<T extends object>(
  defaults: Readonly<T>,
  initial: Readonly<T> = defaults,
  persist?: (settings: Readonly<T>) => void,
): SettingsStore<T> {
  const keys = Object.keys(defaults) as (keyof T)[];
  let current = Object.freeze({ ...initial });
  const listeners = new Set<(settings: Readonly<T>) => void>();
  const apply = (next: Readonly<T>) => {
    if (keys.every((key) => next[key] === current[key])) return;
    current = Object.freeze({ ...next });
    persist?.(current);
    for (const listener of listeners) listener(current);
  };
  return {
    settings: () => current,
    update: (patch) => apply({ ...current, ...patch }),
    reset: () => apply(defaults),
    onChange: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** A settings store saved on this device under `key`. */
export function deviceSettingsStore<T extends object>(
  key: string,
  defaults: Readonly<T>,
  schema: SettingsSchema<T>,
): SettingsStore<T> {
  return createSettingsStore(
    defaults,
    readSettings(devicePreferences.read(key), defaults, schema),
    (settings) => devicePreferences.write(key, settings),
  );
}
