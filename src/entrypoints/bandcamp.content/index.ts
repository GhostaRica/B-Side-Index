import { defineContentScript } from "wxt/utils/define-content-script";
import { ConfigService } from "@/core/config";
import { LibraryChecker } from "@/features/badge";
import { BandcampSite } from "@/features/sites";
import "@/shared/styles/theme.scss";

export default defineContentScript({
  matches: ["*://*.bandcamp.com/*"],
  cssInjectionMode: "ui",
  async main(context) {
    const config = new ConfigService();
    await config.start();
    context.onInvalidated(() => config.stop());
    await LibraryChecker.run(context, new BandcampSite(), config);
  },
});
