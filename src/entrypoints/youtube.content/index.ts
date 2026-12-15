import { defineContentScript } from "wxt/utils/define-content-script";
import { ConfigService } from "@/core/config";
import { LibraryChecker } from "@/features/badge";
import { YouTubeSite } from "@/features/sites";
import "@/shared/styles/theme.scss";

export default defineContentScript({
  matches: ["*://www.youtube.com/*", "*://music.youtube.com/*"],
  cssInjectionMode: "ui",
  async main(context) {
    const config = new ConfigService();
    await config.start();
    context.onInvalidated(() => config.stop());
    await LibraryChecker.run(context, new YouTubeSite(), config);
  },
});
