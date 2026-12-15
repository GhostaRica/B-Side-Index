import type { LucideProps } from "@lucide/svelte";
import type { Component } from "svelte";

/** How a check status is shown, in the on-page badge and the popup. */
export interface StatusDisplay {
  icon: Component<LucideProps>;
  label: string;
}
