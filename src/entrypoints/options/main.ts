import { mount } from "svelte";
import { ConfigService } from "@/core/config";
import { OptionsApp } from "@/features/settings";
import "@/shared/styles/theme.scss";
import "@/shared/styles/base.scss";

const config = new ConfigService();
await config.start();
config.applyTheme(document.documentElement);
mount(OptionsApp, { target: document.getElementById("app")!, props: { config } });
