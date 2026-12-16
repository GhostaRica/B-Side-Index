/** How each check status is shown, in the on-page badge and the popup. */
import CircleCheck from "@lucide/svelte/icons/circle-check";
import CircleDashed from "@lucide/svelte/icons/circle-dashed";
import CircleQuestionMark from "@lucide/svelte/icons/circle-question-mark";
import CircleSlash from "@lucide/svelte/icons/circle-slash";
import CircleX from "@lucide/svelte/icons/circle-x";
import EqualApproximately from "@lucide/svelte/icons/equal-approximately";
import LoaderCircle from "@lucide/svelte/icons/loader-circle";
import Settings from "@lucide/svelte/icons/settings";
import type { CheckStatus } from "@/core/messages";
import type { StatusDisplay } from "./types/badge.types";

export const STATUS_DISPLAY: Record<Exclude<CheckStatus, "idle">, StatusDisplay> = {
  checking: { icon: LoaderCircle, label: "Checking your library…" },
  found: { icon: CircleCheck, label: "In your library" },
  maybe: { icon: CircleQuestionMark, label: "Possibly in your library" },
  similar: { icon: EqualApproximately, label: "Same title in your library, other artist" },
  weak: { icon: CircleDashed, label: "Loose matches in your library, worth a look" },
  none: { icon: CircleX, label: "Not in your library" },
  error: { icon: CircleSlash, label: "Library check failed" },
  unconfigured: { icon: Settings, label: "Set up your music server" },
};
