/**
 * The extension's config, kept in the extension's local storage (not sync: it holds credentials),
 * one storage key per value.
 *
 * Every part of the extension (background, content scripts, options page, popup) runs on its own
 * and creates its own ConfigService. They stay in step through the storage:
 */
import { browser } from "wxt/browser";
import { CONFIG } from "../config.schema";
import type { ChangeListener, ConfigDefinition, ConfigKey, ConfigValues, StorageChanges } from "../types/config.types";

const CONFIG_KEYS = Object.keys(CONFIG) as ConfigKey[];

const DEFAULT_VALUES = defaultValues();

export class ConfigService {
  /** Reactive and always current: the defaults until `start` has read the storage. */
  values = $state<ConfigValues>({ ...DEFAULT_VALUES });

  private changeListeners: ChangeListener[] = [];
  private storageListener: ((changes: StorageChanges, areaName: string) => void) | null = null;

  /** Reads the storage, then follows every later change to it, from any part of the extension. */
  async start() {
    this.storageListener = (changes, areaName) => this.applyStorageChanges(changes, areaName);
    browser.storage.onChanged.addListener(this.storageListener);

    const stored = await browser.storage.local.get(CONFIG_KEYS);
    for (const key of CONFIG_KEYS) {
      this.setValue(key, stored[key]);
    }
  }

  /** Stops following the storage and calling the change listeners. */
  stop() {
    if (this.storageListener) {
      browser.storage.onChanged.removeListener(this.storageListener);
      this.storageListener = null;
    }

    this.changeListeners = [];
  }

  /** Saves in one write, so no part of the extension ever sees only half of the changes. */
  async save(changes: Partial<ConfigValues>) {
    Object.assign(this.values, changes);
    await browser.storage.local.set(changes);
  }

  /**
   * Calls `callback` when a value whose key starts with `prefix` changes, e.g. "server." for
   * every server value. Returns a function that stops it.
   */
  onChange(prefix: string, callback: () => void) {
    const listener: ChangeListener = { prefix, callback };
    this.changeListeners.push(listener);
    return () => {
      this.changeListeners = this.changeListeners.filter((existing) => existing !== listener);
    };
  }

  /** Keeps the element's data-theme attribute, which theme.scss reads, in step with the theme. */
  applyTheme(element: HTMLElement) {
    element.dataset.theme = this.values["general.interface.theme"];
    this.onChange("general.interface.theme", () => {
      element.dataset.theme = this.values["general.interface.theme"];
    });
  }

  private applyStorageChanges(changes: StorageChanges, areaName: string) {
    if (areaName !== "local") {
      return;
    }

    const changedKeys = CONFIG_KEYS.filter((key) => key in changes);
    if (!changedKeys.length) {
      return;
    }

    for (const key of changedKeys) {
      this.setValue(key, changes[key]?.newValue);
    }

    for (const listener of this.changeListeners) {
      if (changedKeys.some((key) => key.startsWith(listener.prefix))) {
        listener.callback();
      }
    }
  }

  /** The stored value, or the default when it's missing or doesn't fit. */
  private setValue(key: ConfigKey, stored: unknown) {
    const value = isValid(CONFIG[key], stored) ? stored : DEFAULT_VALUES[key];
    Object.assign(this.values, { [key]: value });
  }
}

/** The schema defaults, with config.local.json on top during `npm run dev`. */
function defaultValues(): ConfigValues {
  const values: Record<string, unknown> = {};
  for (const key of CONFIG_KEYS) {
    values[key] = CONFIG[key].default;
  }

  const localConfig = import.meta.env.LOCAL_CONFIG ?? {};
  for (const [key, value] of Object.entries(localConfig)) {
    if (!(key in CONFIG)) {
      console.warn(`config.local.json: unknown key "${key}"`);
      continue;
    }

    if (!isValid(CONFIG[key as ConfigKey], value)) {
      console.warn(`config.local.json: "${key}" doesn't fit its type, so the default is used`);
      continue;
    }

    values[key] = value;
  }

  return values as unknown as ConfigValues;
}

function isValid(definition: ConfigDefinition, value: unknown) {
  if (definition.type === "array") {
    return Array.isArray(value);
  }

  if (typeof value !== definition.type) {
    return false;
  }

  if (definition.options) {
    return definition.options.includes(value as string);
  }

  return true;
}
