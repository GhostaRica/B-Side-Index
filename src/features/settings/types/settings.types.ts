import type { LucideProps } from "@lucide/svelte";
import type { Component } from "svelte";
import type { ConfigService } from "@/core/config";

/** What every settings page gets. */
export interface SettingsPageProps {
  config: ConfigService;
}

/** One section of the options page's sidebar. */
export interface SettingsPage {
  /** Also the first part of the config keys saved on it, and the URL hash. */
  id: string;
  label: string;
  title: string;
  icon: Component<LucideProps>;
  page: Component<SettingsPageProps>;
}

/** One row of the artist aliases form: the aliases are edited as comma-separated text. */
export interface AliasRow {
  name: string;
  aliases: string;
}

/** One entry of the browser's user-agent brand list ("Google Chrome" 133). */
export interface BrandVersion {
  brand: string;
  version: string;
}

/** A message next to a page's buttons, e.g. after Save or Test connection. */
export interface StatusMessage {
  text: string;
  kind: "" | "ok" | "error";
}
