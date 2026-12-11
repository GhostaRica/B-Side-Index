/** How each check status is shown, in the on-page badge and the popup. */
import type { Component } from "svelte";
import type { LucideProps } from "@lucide/svelte";
import CircleCheck from "@lucide/svelte/icons/circle-check";
import CircleQuestionMark from "@lucide/svelte/icons/circle-question-mark";
import CircleSlash from "@lucide/svelte/icons/circle-slash";
import CircleX from "@lucide/svelte/icons/circle-x";
import EqualApproximately from "@lucide/svelte/icons/equal-approximately";
import LoaderCircle from "@lucide/svelte/icons/loader-circle";
import Settings from "@lucide/svelte/icons/settings";
import type { CheckStatus } from "./messages";

export interface StatusDisplay {
  icon: Component<LucideProps>;
  label: string;
}

export const STATUS_DISPLAY: Record<Exclude<CheckStatus, "idle">, StatusDisplay> = {
  checking: { icon: LoaderCircle, label: "Checking your library…" },
  found: { icon: CircleCheck, label: "In your library" },
  maybe: { icon: CircleQuestionMark, label: "Possibly in your library" },
  similar: { icon: EqualApproximately, label: "Same title in your library, other artist" },
  none: { icon: CircleX, label: "Not in your library" },
  error: { icon: CircleSlash, label: "Library check failed" },
  unconfigured: { icon: Settings, label: "Set up your music server" },
};
