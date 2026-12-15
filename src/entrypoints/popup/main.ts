import { mount } from "svelte";
import { ConfigService } from "@/core/config";
import { PopupApp } from "@/features/popup";
import "@/shared/styles/theme.scss";
import "@/shared/styles/base.scss";

const config = new ConfigService();
await config.start();
config.applyTheme(document.documentElement);
mount(PopupApp, { target: document.getElementById("app")! });
