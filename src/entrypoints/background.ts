import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { ConfigService, migrateOldSettings } from "@/core/config";
import { LibraryService } from "@/features/library";

export default defineBackground(() => {
  // Temporary: remove together with core/config/migrate-old-settings.ts
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === "update") {
      void migrateOldSettings();
    }
  });

  const library = new LibraryService(new ConfigService());
  library.start();
});
