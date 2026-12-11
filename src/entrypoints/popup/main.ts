import { mount } from "svelte";
import App from "./App.svelte";
import "@/styles/theme.scss";
import "@/styles/base.scss";

mount(App, { target: document.getElementById("app")! });
