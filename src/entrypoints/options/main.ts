import { mount } from "svelte";
import { followThemeSetting } from "@/lib/settings";
import App from "./App.svelte";
import "@/styles/theme.scss";
import "@/styles/base.scss";

void followThemeSetting(document.documentElement);
mount(App, { target: document.getElementById("app")! });
